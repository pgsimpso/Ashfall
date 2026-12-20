import {
  Matrix4, ShaderMaterial, Vector2, Vector3, type DepthTexture, type DirectionalLight,
  type PerspectiveCamera,
} from 'three'
import { currents } from './turbulence.ts'

// Integrate in metres. The game keeps the hero at y = 0, so add back the
// current floor elevation before looking up currents, window and water heights.
const range = `
  uniform sampler2D sceneDepth;
  uniform vec2 clip;
  float depthAt(vec2 uv) {
    // The depth target has one level. Screen-space occlusion samples it
    // in a divergent loop, where implicit gradients are undefined.
    float raw = textureLod(sceneDepth, uv, 0.).r;
    return clip.x / (1. - raw * clip.y);
  }
`

const volume = `
  varying vec2 vUv;
  uniform highp sampler3D currents;
  uniform highp sampler2DShadow shade;
  uniform mat4 shadowView, cameraFrame;
  uniform vec2 lens;
  uniform vec3 eye;
  uniform float elevation, clock, flash;
  uniform bool district;
  uniform int samples;
  ${range}

  // Light streaming through the high three-part clerestories. Trace backwards
  // from a point in the spray to the nearest bank of windows on the end walls.
  float clerestory(vec3 p) {
    float span = 27. - abs(p.z + 30.);
    float x = mod(p.x - span * .225 - 15., 20.) - 10.;
    float y = p.y + span * .62 - 2.16;
    float slit = abs(mod(x + .97, 1.94) - .97);
    float band = abs(x) + .25 * abs(y);
    float open = (1. - smoothstep(.36, .83, slit)) * (1. - smoothstep(2.4, 3.35, band));
    return open * (1. - smoothstep(1.45, 2.78, abs(y))) * (1. - smoothstep(5., 25., span));
  }

  // The rear lancets and the west aisle face different directions. Filter
  // the red and amber bands separately to keep the mullions legible.
  vec3 stainedGlass(vec3 p) {
    float back = p.z + 36.5;
    float x = p.x - .41 * back;
    float y = p.y + .67 * back;
    float window = abs(mod(x + 2.05, 4.1) - 2.05);
    float amber = (1. - smoothstep(.45, 1.64, window)) * (1. - smoothstep(8.4, 10., abs(x)));
    amber *= smoothstep(2.56, 4.86, y) * (1. - smoothstep(9.1, 13., y + abs(x) * .36));
    float rose = 1. - smoothstep(1.2, 4.1, length(vec2(x, y - 17.04)));
    float west = p.x + 15.;
    float arch = mod(p.z - west * .41 + 24.5, 5.5) - 2.75;
    float red = 1. - smoothstep(.68, 2.05, abs(arch));
    red *= 1. - smoothstep(2.42, 5., abs(p.y + .55 * west - 7.75));
    return vec3(2.25,1.08,.38) * (amber + rose * .83) + red * vec3(.87,.21,.14);
  }

  float sunshine(vec3 p) {
    vec3 projected = (shadowView * vec4(p - vec3(0., elevation, 0.), 1.)).xyz;
    float margin = max(abs(projected.x - .5), abs(projected.y - .5));
    return mix(texture(shade, projected), .21, smoothstep(.39, .49, margin));
  }

  vec4 medium(vec3 p) {
    vec3 gust = vec3(.014, -.003, .005) * clock;
    vec3 q = p * vec3(.023, .083, .025);
    float slow = texture(currents, q - gust).r;
    float curl = texture(currents, q * 2.56 - gust * 1.81 + slow * .119).r;
    // Shear the low layer into thin, broken wisps. Carry the smaller eddies
    // with the advecting bank instead of moving separate sheets past it.
    float detail = texture(currents, q * vec3(6.1, 3.4, 5.2) - 4.2 * gust + .16 * curl).r;
    float cloud = smoothstep(.39, .66, slow * .53 + curl * .31 + detail * .16);
    float ground = 0.;
    vec3 light;
    float spray = 0.;
    if (!district) {
      float arch = 1. - smoothstep(1.4, 6.3, abs(p.x - (p.z + 16.) * .22));
      arch *= 1. - smoothstep(1.3, 6., abs(p.y + .37 * (p.z + 16.) - 5.));
      light = vec3(.057,.106,.18) + vec3(.19,.45,.84) * arch;
    } else if (p.x > 15. && p.x < 56. && p.z < -2.5 && p.z > -57.4 && p.y < 8.6) {
      ground = -9.;
      float low = 1. - smoothstep(-10., -7.6, p.y + slow);
      spray = (.022 + .155 * cloud) * low;
      vec3 fire = (p - vec3(25.,-2.,-42.)) * vec3(.21, .26, .21);
      light = vec3(.064,.139,.165) + vec3(.96,1.61,2.02) * clerestory(p);
      light += vec3(1.15,.41,.104) / (1. + dot(fire,fire));
    } else if (p.z < -8. && p.z > -36.6 && p.x > -15. && p.x < 14. && p.y > -.1) {
      light = vec3(.165,.095,.072) + stainedGlass(p);
    } else {
      ground = -3. * clamp((p.z - 4.) * .1, 0., 1.);
      if (abs(p.x - 25.) < 3.1 && p.z < 13. && p.z >= -2.5)
        ground = -9. + (p.z + 3.) * .375;
      if (p.y < -4. && p.z < -33.) ground = -9.;
      float sun = sunshine(p);
      light = mix(vec3(.072,.113,.17),vec3(.57,.398,.218),sun);
      light += vec3(.26,.43,.74) * flash;
    }
    float h = p.y - ground;
    float ankle = 1. - smoothstep(-.2, 1.45, h + 1.19 - 1.48 * slow - .84 * curl);
    float bank = .0035 + .0057 * cloud + .044 * cloud * cloud * ankle;
    float density = (bank * (1. - smoothstep(2., 13., h)) + spray);
    return vec4(light, density);
  }

  void main() {
    vec3 aim = vec3((2. * vUv - 1.) * lens, -1.);
    float limit = min(52., depthAt(vUv) * length(aim));
    vec3 ray = mat3(cameraFrame) * normalize(aim);
    float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    float stride = 1. / float(samples);
    vec4 air = vec4(0.);
    for (int i = 0; i < samples; ++i) {
      float u = (float(i) + .18 + grain * .64) * stride;
      float t = limit * u * (.63 + .37 * u);
      float dt = limit * stride * (.63 + .74 * u);
      vec3 p = eye + ray * t;
      if (p.y > 14. || p.y < -14.) break;
      vec4 fog = medium(p);
      float absorb = 1. - exp(-fog.a * dt * smoothstep(1.1, 5.2, t));
      air += (1. - air.a) * absorb * vec4(fog.rgb, 1.);
    }
    gl_FragColor = air;
  }
`

// Bilateral reconstruction prevents background light bleeding through helmets,
// railings and weapons when the low resolution pixels straddle a silhouette.
export const gatherFog = `
  ${range}
  uniform sampler2D haze;
  uniform vec2 hazeSize;
  vec4 fogAt(vec2 uv) {
    float z = depthAt(uv);
    vec2 pos = uv * hazeSize - .5;
    vec2 base = floor(pos);
    vec2 f = fract(pos);
    float total = 0.;
    vec4 fog = vec4(0.);
    for (int i = 0; i < 4; i++) {
      vec2 corner = vec2(i % 2, i / 2);
      vec2 q = (base + corner + .5) / hazeSize;
      float delta = (depthAt(q) - z) / (z * .058 + .25);
      vec2 w = mix(1. - f, f, corner);
      float weight = w.x * w.y / (1. + delta * delta);
      fog += texture2D(haze, q) * weight;
      total += weight;
    }
    return fog / max(total, .005);
  }
`

export function fogMaterial(vertexShader: string, depth: DepthTexture, district: boolean) {
  return new ShaderMaterial({
    vertexShader, fragmentShader: volume, depthTest: false, depthWrite: false,
    uniforms: {
      currents, sceneDepth: { value: depth }, clip: { value: new Vector2() },
      cameraFrame: { value: new Matrix4() }, lens: { value: new Vector2() }, eye: { value: new Vector3() },
      elevation: { value: 0 }, district: { value: district }, flash: { value: 0 },
      clock: { value: 0 }, samples: { value: 22 }, shadowView: { value: new Matrix4() }, shade: { value: null },
    },
  })
}

export function updateFog(air: ShaderMaterial, camera: PerspectiveCamera, light: DirectionalLight,
  elevation: number, time: number, lightning: number) {
  const u = air.uniforms
  u.clock.value = time
  u.flash.value = lightning
  u.elevation.value = elevation
  u.eye.value.copy(camera.position)
  u.eye.value.y += elevation
  u.cameraFrame.value.copy(camera.matrixWorld)
  u.lens.value.set(1 / camera.projectionMatrix.elements[0], 1 / camera.projectionMatrix.elements[5])
  u.clip.value.set(camera.near, 1 - camera.near / camera.far)
  u.shadowView.value.copy(light.shadow.matrix)
  u.shade.value = light.shadow.map?.depthTexture
}
