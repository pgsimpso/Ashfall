import { Path, ShaderMaterial, Shape, ShapeGeometry, type CylinderGeometry, type Group, type Mesh, type MeshBasicMaterial } from 'three'
import type { Materials } from './materials.ts'
import { mesh } from './model.ts'

// Leave a dry opening around the lift, underground vaults and descending steps.
// The rest of the water runs past the skyline in every direction.
export function floodwater(ground: Group, m: Materials, clock: { value: number }, sky: Mesh<CylinderGeometry, MeshBasicMaterial>) {
  const flood = new Shape()
  flood.moveTo(-165, -165)
  flood.lineTo(165, -165)
  flood.lineTo(165, 165)
  flood.lineTo(-165, 165)
  const dry = new Path()
  dry.moveTo(-10, 2)
  dry.lineTo(-10, 46)
  dry.lineTo(15, 46)
  dry.lineTo(15, 58)
  dry.lineTo(57, 58)
  dry.lineTo(57, 2)
  dry.lineTo(28, 2)
  dry.lineTo(28, -13)
  dry.lineTo(22, -13)
  dry.lineTo(22, 2)
  flood.holes.push(dry)

  const { radiusTop, height } = sky.geometry.parameters
  const panorama = m.map('houston')
  const surface = new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      clock, relief: { value: m.map('basalt-n') }, city: { value: panorama },
      skyColor: { value: sky.material.color }, skyCenter: { value: sky.position },
      rotation: { value: sky.rotation.y }, aspect: { value: radiusTop / height },
      tiling: { value: panorama.repeat.x }, height: { value: height },
    },
    vertexShader: `
      varying vec3 point;
      void main() {
        point = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.);
      }
    `,
    fragmentShader: `
      uniform float clock, rotation, aspect, tiling, height;
      uniform sampler2D relief, city;
      uniform vec3 skyCenter, skyColor;
      varying vec3 point;
      void main() {
        vec2 p = point.xz;
        vec2 a = texture2D(relief, p * vec2(.08,.21) + vec2(.018,.04) * clock).xy;
        vec2 b = texture2D(relief, p.yx * vec2(.13,.27) - vec2(.04,.022) * clock).xy;
        vec2 chop = a + b - 1.;
        chop.y += .08 * sin(dot(p, vec2(1.8,3.1)) + 1.7 * clock + chop.x);
        vec3 n = normalize(vec3(chop.x * .42, 1., chop.y * .46));
        vec3 ray = point - cameraPosition;
        float range = length(ray);
        vec3 reflected = reflect(normalize(ray), n);

        // Project the reflected ray onto the same cylindrical panorama.
        float u = (atan(reflected.x, reflected.z) - rotation) * tiling / 6.2831853;
        float v = .5 + (point.y - skyCenter.y) / height
                + aspect * abs(reflected.y) / max(.01, length(reflected.xz));
        vec3 sky = texture2D(city, vec2(u,v), 1.).rgb * skyColor;
        float grazing = 1. - abs(dot(n, normalize(ray)));
        vec3 water = mix(vec3(.018,.046,.052), sky, .19 + .55 * pow(grazing, 3.));

        // The pump house blocks the sky at the waterline. Intersect the
        // reflected ray with its south wall and break up the silhouette.
        if (ray.z < -.01 && p.y > -1.6) {
          float t = (-1.6 - p.y) / ray.z;
          float x = p.x + ray.x * t + chop.x * 4.;
          float y = -ray.y * t * (1. + chop.y * 2.);
          float wall = (1. - smoothstep(20., 23., abs(x - 36.))) * (1. - smoothstep(8., 15., y));
          water = mix(water, vec3(.028,.035,.039) + chop.x * .045, wall * .84);
        }
        // Blend into the painted mist before reaching the sky cylinder.
        gl_FragColor = vec4(water, 1. - smoothstep(15., 83., range + chop.x * 6.));
      }
    `,
  })
  const sheet = mesh(ground, new ShapeGeometry(flood), surface, [0, -3.18, 0])
  sheet.rotation.x = -Math.PI / 2
  sheet.castShadow = sheet.receiveShadow = false
  sheet.renderOrder = -1
}
