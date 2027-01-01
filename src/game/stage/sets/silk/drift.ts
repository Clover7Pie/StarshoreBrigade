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

/**
 * 從洞頂垂下來的細絲：[左右, 遠近, 尾端離地幾公尺, 粗幾公尺, 尾端往旁邊偏幾公尺, 中間鼓出去幾公尺, 露珠半徑]。露珠 0 是沒有。
 * 兩三條一叢、叢和叢之間空著，粗的長、細的短，才不會像柵欄。中央和首領的頭附近不放。
 */
const lines = [
  [-12.5, -7.9, 1.9, .046, .30, -.22, .13], [-12.1, -7.5, 4.9, .016, -.25, .10, 0], [-11.4, -7.0, 3.6, .024, .15, .12, .08],
  [-9.3, -6.7, 5.7, .014, .10, 0, .05], [-8.0, -7.5, 2.7, .038, -.35, .26, .12], [-7.7, -7.2, 4.8, .018, .30, -.08, 0],
  [-4.6, -8.5, 5.5, .014, -.10, .06, 0], [-2.5, -8.3, 4.1, .028, .22, -.14, .09], [-2.2, -8.7, 5.3, .014, -.18, .05, .05],
  [9.5, -7.7, 5.2, .016, .20, -.06, 0], [10.3, -7.2, 2.5, .042, -.28, .20, .12], [10.7, -7.5, 4.5, .018, .24, .05, .06],
  [13.0, -6.8, 3.4, .030, -.20, -.16, .10], [13.3, -7.9, 5.4, .014, .10, 0, 0],
] as const, bends = 10, roof = 9;
/** 垂絲：越下面晃得越多，尾端一顆露珠，露珠會慢慢變大、亮一下。 */
export function strands(air: Air, look: ShaderMaterial['uniforms']): Mesh<BufferGeometry, ShaderMaterial> {
  const at: number[] = [], way: number[] = [], geometry = new BufferGeometry();
  lines.forEach(([x, z, low, thick, lean, bow, drop], n) => {
    for (let k = 0; k < bends; k++) for (const [i, j] of quad) { const t = (k + (j + 1) / 2) / bends; at.push(x + lean * t * t + bow * Math.sin(t * Math.PI), roof + (low - roof) * t, z); way.push(i * thick / 2 * (1 - .45 * t), 0, t, n); }
    if (drop) for (const [i, j] of quad) { at.push(x + lean, low, z); way.push(i * drop, j * drop, 1, n + 100); }
  });
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); geometry.setAttribute('way', new BufferAttribute(new Float32Array(way), 4));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout, side: DoubleSide,
    vertexShader: `
      attribute vec4 way; uniform float flow, swing; varying vec2 vAt; varying float vDrop, vSeed;
      void main() {
        vDrop = step(50., way.w); vSeed = mod(way.w, 100.); vAt = sign(way.xy);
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
