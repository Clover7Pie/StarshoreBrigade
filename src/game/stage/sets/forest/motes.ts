import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three';
import type { Air } from '../../air';
import { cutout } from './cards';

/** 光點和落葉交錯排列，低畫質少畫後面一段時兩種都還有。 */
const count = 120;

/** 林子裡飛的光點和落葉，在鏡頭前的一個盒子裡循環，一次畫完。夜裡光點變多、變亮，一明一暗。 */
export function motes(air: Air, look: ShaderMaterial['uniforms']): Mesh<BufferGeometry, ShaderMaterial> {
  const corner: number[] = [], seed: number[] = [];
  let state = 7;
  const random = () => (state = state * 16807 % 2147483647) / 2147483647;
  for (let n = 0; n < count; n++) {
    const s = [random(), random(), random(), n % 4 === 3 ? 1 : 0];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) { corner.push(i, j, 0); seed.push(...s); }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corner), 3));
  geometry.setAttribute('seed', new BufferAttribute(new Float32Array(seed), 4));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout, side: DoubleSide,
    vertexShader: `
      attribute vec4 seed; uniform float time, flow, motes, leaves, moss; varying vec2 vAt; varying float vKind, vShow, vTone;
      void main() {
        vec3 p, box; vec2 size; float turn = 0.; vAt = position.xy; vKind = seed.w; vTone = seed.z;
        if (seed.w > .5) {
          box = vec3(26., 7., 12.); p = vec3(seed.x * box.x - flow * (.35 + .4 * seed.z), seed.y * box.y - flow * (.30 + .22 * seed.x) + .3 * sin(flow * .8 + seed.x * 30.), seed.z * box.z);
          p = mod(p, box) + vec3(-13., .05, -9.); size = vec2(.10, .045) * (.7 + .6 * seed.y); turn = flow * (.7 + seed.x) + sin(time * 1.6 + seed.y * 9.); vShow = step(seed.x, leaves) * .9;
        } else {
          box = vec3(25., 5.6, 12.); p = vec3(seed.x * box.x + .7 * sin(time * (.25 + .3 * seed.y) + seed.z * 30.), seed.y * seed.y * box.y + time * .06 + .35 * sin(time * (.5 + .4 * seed.x) + seed.x * 40.), seed.z * box.z);
          p = mod(p, box) + vec3(-12.5, .15, -9.); size = vec2(.045 + .05 * moss) * (.6 + .8 * seed.y); vShow = step(seed.z, motes) * (.25 + .75 * pow(abs(sin(time * (.5 + .5 * seed.x) + seed.y * 30.)), 2.)) * (.5 + .5 * moss);
        }
        vec4 view = viewMatrix * vec4(p, 1.); vec2 q = position.xy * size; view.xy += vec2(q.x * cos(turn) - q.y * sin(turn), q.x * sin(turn) + q.y * cos(turn));
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 lume, mid, light; uniform float wash; varying vec2 vAt; varying float vKind, vShow, vTone;
      void main() {
        float r = length(vAt), a = vKind > .5 ? step(length(vec2(vAt.x, vAt.y * (1.2 + .8 * abs(vAt.x)))), 1.) : pow(max(0., 1. - r), 2.2) * .8 + smoothstep(.30, .16, r);
        a *= vShow; if (a < .004) discard;
        vec3 leaf = mix(vec3(.16, .36, .06), vec3(.46, .60, .08), vTone); leaf = mix(leaf, mix(mid, light, vTone * .5), wash * .75);
        gl_FragColor = vec4(vKind > .5 ? leaf : mix(lume, vec3(1.), smoothstep(.34, .10, r) * .7), 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * min(a, 1.);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}
