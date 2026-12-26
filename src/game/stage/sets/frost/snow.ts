import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three';
import type { Air } from '../../air';
import { cutout } from './cards';

const quad = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const;
function batch(count: number, state: number, kinds: (n: number) => number) {
  const corner: number[] = [], seed: number[] = [], random = () => (state = state * 16807 % 2147483647) / 2147483647, geometry = new BufferGeometry();
  for (let n = 0; n < count; n++) { const s = [random(), random(), random(), kinds(n)]; for (const [i, j] of quad) { corner.push(i, j, 0); seed.push(...s); } }
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corner), 3));
  geometry.setAttribute('seed', new BufferAttribute(new Float32Array(seed), 4));
  return geometry;
}

/** 雪花最多幾片；大的六角雪花和小的圓點交錯排列，低畫質少畫後面一段時兩種都還有。 */
export const flakeCount = 260;
/** 飄雪：在鏡頭前的一個盒子裡循環，一次畫完。風大時變快、變斜、拉長。 */
export function flakes(air: Air, look: ShaderMaterial['uniforms']): Mesh<BufferGeometry, ShaderMaterial> {
  const mesh = new Mesh(batch(flakeCount, 11, n => n % 5 === 0 ? 1 : 0), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout, side: DoubleSide,
    vertexShader: `
      attribute vec4 seed; uniform float time, flow, flakes, gust; varying vec2 vAt; varying float vKind, vShow;
      void main() {
        vAt = position.xy; vKind = seed.w;
        vec3 box = vec3(28., 7.6, 13.), p = vec3(seed.x * box.x - flow * (.16 + .16 * seed.z + 2.1 * gust * (.6 + .8 * seed.y)) + .3 * sin(flow * (.5 + .4 * seed.y) + seed.z * 30.), seed.y * box.y - flow * (.26 + .20 * seed.x + .30 * gust), seed.z * box.z);
        p = mod(p, box) + vec3(-14., -.1, -9.2);
        float near = smoothstep(-9., 4., p.z), size = (seed.w > .5 ? .060 : .030) * (.55 + .9 * seed.x), turn = flow * (.5 - seed.x) * 1.4 + seed.y * 6.;
        vShow = step(seed.z * .5 + seed.y * .5, .12 + .88 * flakes) * step(fract(seed.x * 7.3 + seed.y * 3.1), .12 + .88 * flakes) * (.62 + .38 * near);
        vec2 q = seed.w > .5 ? mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy : position.xy;
        // 暴風雪裡的雪點順著風拉長
        vec4 view = viewMatrix * vec4(p, 1.); view.xy += size * (q + (seed.w > .5 ? vec2(0.) : vec2(position.x * 1.7, position.x * .34) * gust));
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec2 vAt; varying float vKind, vShow;
      void main() {
        float r = length(vAt), a = smoothstep(1., .55, r);
        if (vKind > .5) {
          // 六角雪花：六條細枝，中段各分兩叉
          float angle = mod(atan(vAt.y, vAt.x) + .5236, 1.0472) - .5236; vec2 q = r * vec2(cos(angle), abs(sin(angle)));
          a = max(smoothstep(.13, .06, q.y) * step(q.x, .92), smoothstep(.11, .05, abs(q.y - (q.x - .46) * .9) ) * step(.46, q.x) * step(q.x, .80)); a = max(a, smoothstep(.26, .20, r));
        }
        a *= vShow * .95; if (a < .01) discard;
        gl_FragColor = vec4(.93, .97, 1., 1.) * a;
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 4;
  return mesh;
}

/** 一道一道橫掃過去的雪風：細長、兩端變尖、中段拱起來，前後交錯。 */
export const gustCount = 16;
export function gusts(air: Air, look: ShaderMaterial['uniforms']): Mesh<BufferGeometry, ShaderMaterial> {
  const mesh = new Mesh(batch(gustCount, 29, n => n % 2), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout, side: DoubleSide,
    vertexShader: `
      attribute vec4 seed; uniform float flow, gust; varying vec2 vAt; varying float vShow, vSeed;
      void main() {
        vAt = position.xy; vSeed = seed.x;
        float span = 2.6 + 3.8 * seed.y, run = fract(seed.x + flow * (.055 + .050 * seed.z)), z = mix(-8.6, 1.8, seed.z);
        vShow = gust * smoothstep(0., .14, run) * smoothstep(1., .82, run) * mix(.75, .50, seed.z);
        vec3 p = vec3(mix(17., -17., run) + position.x * span, .35 + 4.1 * seed.y * seed.y + (1. - run) * .7 + position.y * (.34 + .34 * seed.x), z);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `
      uniform vec3 mistTint; varying vec2 vAt; varying float vShow, vSeed;
      void main() {
        // 兩股風：上面一股粗、下面一股細，頭尖尾巴散開
        float x = vAt.x * .5 + .5, bend = .34 * sin(x * 4.6 + vSeed * 9.), body = sin(3.1416 * pow(x, .72));
        float a = smoothstep(.30 * body, .06 * body, abs(vAt.y - bend)) + .7 * smoothstep(.13 * body, .02, abs(vAt.y + .46 - bend * .7)) * smoothstep(.1, .35, x) * smoothstep(.95, .7, x);
        a = min(a, 1.) * smoothstep(0., .18, body) * vShow; if (a < .01) discard;
        gl_FragColor = vec4(mix(mistTint, vec3(1.), .55), 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * a;
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 3.5;
  return mesh;
}
