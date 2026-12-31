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

/** 雨絲最多幾條；低畫質少畫後面一段。 */
export const dropCount = 260;
/** 雨：在鏡頭前的一個盒子裡循環，一次畫完。風大時斜得多。 */
export function drops(air: Air, look: ShaderMaterial['uniforms']): Mesh<BufferGeometry, ShaderMaterial> {
  const mesh = new Mesh(batch(dropCount, 11, n => n % 3), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout, side: DoubleSide,
    vertexShader: `
      attribute vec4 seed; uniform float flow, rain, gust; varying vec2 vAt; varying float vShow;
      void main() {
        vAt = position.xy;
        vec3 box = vec3(30., 9., 13.); float slant = .22 + .34 * gust, fall = flow * (3.6 + 1.6 * seed.y);
        vec3 p = mod(vec3(seed.x * box.x - fall * slant, seed.y * box.y * 3. - fall, seed.z * box.z), box) + vec3(-15., -.2, -9.2);
        vShow = step(fract(seed.x * 7.3 + seed.y * 3.1), rain) * (.45 + .55 * smoothstep(-9., 4., p.z));
        // 順著落下的方向拉長
        vec2 along = normalize(vec2(-slant, -1.)), across = vec2(-along.y, along.x); float size = .16 + .16 * seed.z;
        vec4 view = viewMatrix * vec4(p, 1.); view.xy += along * position.y * size + across * position.x * .010;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying vec2 vAt; varying float vShow;
      void main() {
        float a = smoothstep(1., .0, abs(vAt.y)) * smoothstep(1., .3, abs(vAt.x)) * vShow * .5; if (a < .01) discard;
        gl_FragColor = vec4(.80, .86, 1., 1.) * a;
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 4;
  return mesh;
}

/** 一道一道橫掃過去的風：細長、兩端變尖、中段拱起來，前後交錯。 */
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
        a = min(a, 1.) * smoothstep(0., .18, body) * vShow * .55; if (a < .01) discard;
        gl_FragColor = vec4(mix(mistTint, vec3(.92, .94, 1.), .5), 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * a;
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 3.5;
  return mesh;
}
