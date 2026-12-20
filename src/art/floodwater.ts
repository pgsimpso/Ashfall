import { Path, ShaderMaterial, Shape, ShapeGeometry, type Group } from 'three'
import { stormGLSL, type storm } from '../view/storm.ts'
import { noiseGLSL } from '../view/flame.ts'
import type { Materials } from './materials.ts'
import { mesh } from './model.ts'

// Leave a dry opening around the lift, underground vaults and descending steps.
// The rest of the water runs past the skyline in every direction.
export function floodwater(ground: Group, m: Materials, sky: ReturnType<typeof storm>) {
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

  const surface = new ShaderMaterial({
    uniforms: { ...sky, relief: { value: m.map('basalt-n') } },
    vertexShader: `
      varying vec3 point;
      void main() {
        point = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D relief;
      varying vec3 point;
      ${noiseGLSL}
      ${stormGLSL}

      // Rain impacts refract the sky. Stagger the drops and fade each ring
      // before it reaches the boundary of its patch or becomes sub-pixel.
      vec2 rain(vec2 p) {
        float seed = hash12(floor(p));
        vec2 d = fract(p) - .5 + (vec2(seed,fract(seed*17.))-.5) * .39;
        float age = fract(clock * (1.1 + seed * .66) + seed * 23.);
        float radius = length(d);
        float wave = (radius - age * .29) * 40.;
        return d * (sin(wave * 1.5) * exp(-wave*wave*.18) * (1.-age));
      }
      void main() {
        vec2 p = point.xz;
        vec3 ray = point - cameraPosition;
        float range = length(ray);
        vec2 a = texture2D(relief, p * vec2(.08,.21) + vec2(.018,.04) * clock).xy;
        vec2 b = texture2D(relief, p.yx * vec2(.13,.27) - vec2(.04,.022) * clock).xy;
        vec2 chop = a + b - 1.;
        chop += rain(p * .92) * (1. - smoothstep(6.,19.,range)) * 2.;
        chop.y += .08 * sin(dot(p, vec2(1.8,3.1)) + 1.7 * clock + chop.x);
        vec3 n = normalize(vec3(chop.x * .42, 1., chop.y * .46));
        vec3 reflected = reflect(normalize(ray), n);

        // Project the reflected ray onto the same sky as the main view.
        reflected.y = abs(reflected.y);
        vec3 sky = skyRadiance(reflected, point.y, 1.);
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
        // Match the skyline at the horizon while still writing accurate
        // depth for the volumetric fog pass, railings and rain.
        vec3 horizon = skyRadiance(ray, cameraPosition.y, 0.);
        gl_FragColor = vec4(mix(water, horizon, smoothstep(15.,83.,range + chop.x*6.)),1.);
      }
    `,
  })
  const sheet = mesh(ground, new ShapeGeometry(flood), surface, [0, -3.18, 0])
  sheet.rotation.x = -Math.PI / 2
  sheet.castShadow = sheet.receiveShadow = false
}
