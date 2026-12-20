import {
  BackSide, BoxGeometry, ClampToEdgeWrapping, Mesh, MirroredRepeatWrapping, ShaderMaterial, type Scene,
} from 'three'
import type { Materials } from '../art/materials.ts'
import { currents } from './turbulence.ts'

// The skyline belongs to the horizon. Project the upper hemisphere onto a
// stereographic disk so the cloud field has neither a seam nor a pinched pole.
// Both the sky and the water sample this function in world space.
export const stormGLSL = `
  uniform sampler2D city, overcast;
  uniform highp sampler3D currents;
  uniform float altitude, lightning, clock;
  vec3 skyRadiance(vec3 ray, float y, float bias) {
    vec3 d = normalize(ray);
    float flatLength = max(.0001, length(d.xz));
    float bearing = atan(d.x, d.z + .00001);
    float u = (bearing - .67) * .63661977;
    float v = .5 + (y + altitude - 30.6) / 138. + .732 * d.y / flatLength;
    vec3 skyline = textureLod(city, vec2(u, v), bias).rgb;
    // One break in the clouds over the cathedral. Away from this opening,
    // keep the buildings but let the approaching storm cover the painted sun.
    float north = dot(d.xz / flatLength, vec2(-.183, -.983));
    float opening = smoothstep(.72, .967, north);
    float tower = smoothstep(.53, .67, abs(mod(u + 1., 2.) - 1.));
    float cutoff = .39 + .081 * tower + .30 * opening;
    vec2 uv = d.xz * (.5 / (1. + max(0., d.y))) + .5;
    // Low storm scud passes the upper layer in the direction of the rain.
    vec3 gust = vec3(.008, .0006, .0032) * clock;
    float wind = texture(currents, d * .49 + gust).r - .5;
    float wisp = texture(currents, d * 1.23 + gust * 1.7 + wind * .076).r - .5;
    float coverage = smoothstep(cutoff - .016, cutoff + .20, v + .072 * wind);
    uv += (.022 * vec2(wind, wisp) + .012 * vec2(sin(clock*.03), cos(clock*.03))) * smoothstep(.1, .72, d.y);
    vec3 clouds = textureLod(overcast, uv, bias).rgb;
    clouds *= vec3(.9, .985, 1.11) * (1. + .46 * wind + .24 * wisp);
    float horizon = 1. - smoothstep(.08, .34, d.y);
    clouds = mix(clouds, vec3(.28, .255, .217), horizon * .52);
    skyline *= mix(vec3(.87,.96,1.05), vec3(1.23), opening);
    vec3 light = mix(skyline, clouds, coverage);
    float fork = max(0., dot(d, vec3(.628,.692,-.356)));
    return light * (1. + .64 * lightning) + vec3(.37,.62,.92) * lightning * pow(fork, 5.);
  }
`

export function storm(scene: Scene, m: Materials, clock: { value: number }) {
  const city = m.map('houston')
  city.wrapS = MirroredRepeatWrapping
  city.wrapT = ClampToEdgeWrapping
  const uniforms = {
    city: { value: city }, overcast: { value: m.map('overcast') },
    currents, clock, altitude: { value: 0 }, lightning: { value: 0 },
  }
  const sky = new Mesh(new BoxGeometry(2, 2, 2), new ShaderMaterial({
    side: BackSide, depthWrite: false, uniforms,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: `
      varying vec3 direction;
      ${stormGLSL}
      void main() { gl_FragColor = vec4(skyRadiance(direction, cameraPosition.y, .0), 1.); }
    `,
  }))
  sky.frustumCulled = false
  sky.renderOrder = 10
  scene.add(sky)
  return uniforms
}
