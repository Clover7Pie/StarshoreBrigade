import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three';
import type { Air } from '../../air';
import { cutout } from './cards';

/** 草屑和火星交錯排列，低畫質少畫後面一段時兩種都還有。 */
export const moteCount = 110;

/** 橫著飄過去的草屑，和從地上往上飄的火星，在鏡頭前的一個盒子裡循環，一次畫完。火星的顏色跟著天象。 */
export function motes(air: Air, look: ShaderMaterial['uniforms']): Mesh<BufferGeometry, ShaderMaterial> {
  const corner: number[] = [], seed: number[] = [];
  let state = 13;
  const random = () => (state = state * 16807 % 2147483647) / 2147483647;
  for (let n = 0; n < moteCount; n++) {
    const s = [random(), random(), random(), n % 5 < 2 ? 1 : 0];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) { corner.push(i, j, 0); seed.push(...s); }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corner), 3));
  geometry.setAttribute('seed', new BufferAttribute(new Float32Array(seed), 4));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout, side: DoubleSide,
    vertexShader: `
      attribute vec4 seed; uniform float time, flow, sparks, seeds; varying vec2 vAt; varying float vKind, vShow;
      void main() {
        vec3 p, box; vec2 size; float turn = 0.; vAt = position.xy; vKind = seed.w;
        if (seed.w > .5) {
          // 草屑：細長的一小截，順著風往左、上上下下
          box = vec3(28., 5., 12.); p = vec3(seed.x * box.x - flow * (.9 + .7 * seed.z), seed.y * box.y + .35 * sin(flow * (.7 + seed.x) + seed.z * 20.), seed.z * box.z);
          p = mod(p, box) + vec3(-14., .1, -9.); size = vec2(.085, .016) * (.6 + .8 * seed.y); turn = sin(flow * (1.1 + seed.x) + seed.y * 9.) * 1.1; vShow = step(seed.x, seeds) * .85;
        } else {
          box = vec3(26., 6.6, 12.); p = vec3(seed.x * box.x - flow * .16 + .35 * sin(flow * (.5 + .4 * seed.y) + seed.z * 30.), seed.y * box.y + flow * (.24 + .34 * seed.z), seed.z * box.z);
          p = mod(p, box); float up = p.y / box.y; p += vec3(-13., .05, -9.); size = vec2(.034, .052) * (.6 + .9 * seed.y) * (1.15 - up);
          vShow = step(seed.z, sparks) * smoothstep(0., .06, up) * smoothstep(1., .55, up) * (.6 + .4 * sin(time * (3. + 4. * seed.x) + seed.y * 30.)); turn = .4 * sin(flow + seed.x * 20.);
        }
        vec4 view = viewMatrix * vec4(p, 1.); vec2 q = position.xy * size; view.xy += vec2(q.x * cos(turn) - q.y * sin(turn), q.x * sin(turn) + q.y * cos(turn));
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 warm2, halo, rim; varying vec2 vAt; varying float vKind, vShow;
      void main() {
        float r = length(vAt), a = vKind > .5 ? smoothstep(1., .6, r) : pow(max(0., 1. - r), 2.) * .55 + smoothstep(.55, .40, abs(vAt.x) + abs(vAt.y) * .6);
        a *= vShow; if (a < .004) discard;
        gl_FragColor = vec4(vKind > .5 ? pow(warm2, vec3(2.2)) : mix(rim, pow(halo, vec3(2.2)), smoothstep(.45, .12, r)), 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * min(a, 1.);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}
