import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three';
import type { Air } from '../../air';
import { cutout } from './cards';

/** 光點和雨絲交錯排列，低畫質少畫後面一段時兩種都還有。 */
const count = 160;

/** 雨絲、飛沫和浮在空中的光點，在鏡頭前的一個盒子裡循環，一次畫完。 */
export function weather(air: Air, look: ShaderMaterial['uniforms']): Mesh<BufferGeometry, ShaderMaterial> {
  const corner: number[] = [], seed: number[] = [];
  let state = 7;
  const random = () => (state = state * 16807 % 2147483647) / 2147483647;
  for (let n = 0; n < count; n++) {
    const s = [random(), random(), random(), n * 7 % 16 < 7 ? 0 : 1];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) { corner.push(i, j, 0); seed.push(...s); }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corner), 3));
  geometry.setAttribute('seed', new BufferAttribute(new Float32Array(seed), 4));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout, side: DoubleSide,
    vertexShader: `
      attribute vec4 seed; uniform float time, flow, rain, spray, glint, eclipse; varying vec2 vAt; varying float vKind, vShow;
      void main() {
        vec3 p; vec2 size; float wet = seed.w; vAt = position.xy; vKind = wet;
        if (wet > .5) {
          vec3 box = vec3(26., 11., 14.);
          p = vec3(seed.x * box.x - time * 5., seed.y * box.y - time * (17. + 5. * seed.z), seed.z * box.z); p = mod(p, box) + vec3(-13., -.5, -8.);
          size = vec2(.011, .38 + .3 * seed.z); vShow = rain * (.30 + .30 * seed.x);
        } else {
          // 平時是慢慢飄的光點，起浪後變成被風吹起的飛沫
          vec3 box = vec3(24., 6., 13.); float gust = 1. + spray * 4.;
          p = vec3(seed.x * box.x + flow * (.5 + seed.z) * gust * .5, seed.y * box.y + flow * (.12 - .25 * spray) + .3 * sin(time * .9 + seed.x * 40.), seed.z * box.z); p = mod(p, box) + vec3(-12., .1, -9.);
          size = vec2(.020 + .030 * seed.y); vShow = max(spray * .75, .55 * max(glint, eclipse)) * (.35 + .65 * abs(sin(time * (.7 + seed.x) + seed.y * 30.)));
        }
        vec4 view = viewMatrix * vec4(p, 1.); view.xy += wet > .5 ? vec2(position.x * size.x - position.y * size.y * .26, position.y * size.y) : position.xy * size;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 foam, rim; uniform float eclipse; varying vec2 vAt; varying float vKind, vShow;
      void main() {
        float a = vKind > .5 ? (1. - abs(vAt.y)) * (1. - abs(vAt.x)) : pow(max(0., 1. - length(vAt)), 1.4) * 1.3; a *= vShow; if (a < .004) discard;
        gl_FragColor = vec4(vKind > .5 ? foam : mix(foam, rim, .7 * eclipse), 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * a;
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}
