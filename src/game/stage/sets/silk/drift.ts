import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three';
import type { Air } from '../../air';
import { cutout } from './cards';

const quad = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const;
/** 孢子最多幾粒；遠近、快慢都是亂的，低畫質少畫後面一段。 */
export const sporeCount = 170;
/** 孢子：在鏡頭前的一個盒子裡慢慢往上飄，左右搖，一次畫完。 */
export function spores(air: Air, look: ShaderMaterial['uniforms']): Mesh<BufferGeometry, ShaderMaterial> {
  const corner: number[] = [], seed: number[] = [], geometry = new BufferGeometry(); let state = 19;
  const random = () => (state = state * 16807 % 2147483647) / 2147483647;
  for (let n = 0; n < sporeCount; n++) { const s = [random(), random(), random(), random()]; for (const [i, j] of quad) { corner.push(i, j, 0); seed.push(...s); } }
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corner), 3)); geometry.setAttribute('seed', new BufferAttribute(new Float32Array(seed), 4));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout, side: DoubleSide,
    vertexShader: `
      attribute vec4 seed; uniform float flow, time, spores; varying vec2 vAt; varying float vShow;
      void main() {
        vAt = position.xy;
        vec3 box = vec3(28., 6.6, 12.), p = vec3(seed.x * box.x + .5 * sin(flow * (.25 + .3 * seed.w) + seed.z * 30.) - flow * .07, seed.y * box.y + flow * (.10 + .16 * seed.w), seed.z * box.z);
        p = mod(p, box) + vec3(-14., -.1, -9.2);
        float near = smoothstep(-9., 3., p.z), size = .020 + .030 * seed.w * seed.w;
        // 飄到最上面和剛離地時淡掉，才不會突然出現；一粒一粒輪流亮暗
        vShow = step(fract(seed.x * 7.3 + seed.w * 3.1), spores) * smoothstep(0., .7, p.y) * smoothstep(6.4, 4.6, p.y) * (.55 + .45 * near) * (.62 + .38 * sin(time * (.8 + seed.w) + seed.y * 40.));
        vec4 view = viewMatrix * vec4(p, 1.); view.xy += position.xy * size * 2.2; gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 spore; varying vec2 vAt; varying float vShow;
      void main() {
        float r = length(vAt), a = (smoothstep(.46, .30, r) + .30 * smoothstep(1., .30, r)) * vShow * .9; if (a < .01) discard;
        gl_FragColor = vec4(spore, 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * a;
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 4;
  return mesh;
}

/** 從洞頂垂下來的細絲：[左右, 遠近, 尾端離地幾公尺, 粗幾公尺]。中央和首領的頭附近不放。 */
const lines = [[-11.6, -7.6, 2.9, .030], [-10.4, -6.8, 3.7, .026], [-7.6, -7.2, 4.1, .026], [-3.6, -8.2, 4.4, .024], [-1.2, -8.6, 4.7, .022], [9.8, -7.4, 4.0, .026], [11.2, -6.6, 3.1, .030], [12.6, -7.8, 3.7, .026]] as const, bends = 10, roof = 9;
/** 垂絲：越下面晃得越多，尾端一顆露珠，露珠會慢慢變大、亮一下。 */
export function strands(air: Air, look: ShaderMaterial['uniforms']): Mesh<BufferGeometry, ShaderMaterial> {
  const at: number[] = [], way: number[] = [], geometry = new BufferGeometry();
  lines.forEach(([x, z, low, thick], n) => {
    for (let k = 0; k < bends; k++) for (const [i, j] of quad) { const t = (k + (j + 1) / 2) / bends; at.push(x, roof + (low - roof) * t, z); way.push(i * thick / 2, 0, t, n); }
    for (const [i, j] of quad) { at.push(x, low, z); way.push(i * .10, j * .10, 1, n + 100); }
  });
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); geometry.setAttribute('way', new BufferAttribute(new Float32Array(way), 4));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout, side: DoubleSide,
    vertexShader: `
      attribute vec4 way; uniform float flow, swing; varying vec2 vAt; varying float vDrop, vSeed;
      void main() {
        vDrop = step(50., way.w); vSeed = mod(way.w, 100.); vAt = way.xy * mix(vec2(1. / .03, 1.), vec2(10.), vDrop);
        vec3 p = position; p.x += swing * .20 * way.z * way.z * sin(flow * (.6 + .08 * vSeed) + vSeed * 2.4);
        vec4 view = viewMatrix * vec4(p, 1.); view.xy += way.xy; gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 thread, spore; uniform float time; varying vec2 vAt; varying float vDrop, vSeed;
      void main() {
        float ripe = .5 + .5 * sin(time * .7 + vSeed * 1.9), r = length(vAt - vec2(0., -.15)), big = .50 + .20 * ripe;
        float a = vDrop > .5 ? smoothstep(big + .10, big - .06, r) * .92 : .62; if (a < .01) discard;
        vec3 c = vDrop > .5 ? mix(spore * .62, vec3(1.), smoothstep(.24, .10, length(vAt - vec2(-.18, .06))) + .35 * ripe * smoothstep(big, .1, r)) : thread * .92;
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * a;
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = -2.8;
  return mesh;
}
