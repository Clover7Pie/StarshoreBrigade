import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three';
import type { Air } from '../../air';
import { cutout } from './cards';

/** 火星和火山灰交錯排列，低畫質少畫後面一段時兩種都還有。 */
const count = 120;

/** 往上飄的火星和慢慢落下的火山灰，在鏡頭前的一個盒子裡循環，一次畫完。 */
export function embers(air: Air, look: ShaderMaterial['uniforms']): Mesh<BufferGeometry, ShaderMaterial> {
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
      attribute vec4 seed; uniform float time, flow, sparks, flakes; varying vec2 vAt; varying float vKind, vShow, vTone;
      void main() {
        vec3 p, box; vec2 size; float turn = 0.; vAt = position.xy; vKind = seed.w; vTone = seed.z;
        if (seed.w > .5) {
          // 火山灰：灰白的小薄片，斜斜往左落
          box = vec3(26., 7., 12.); p = vec3(seed.x * box.x - flow * (.18 + .2 * seed.z), seed.y * box.y - flow * (.20 + .16 * seed.x), seed.z * box.z);
          p = mod(p, box) + vec3(-13., .05, -9.); size = vec2(.040, .028) * (.6 + .8 * seed.y); turn = flow * (.5 + seed.x); vShow = step(seed.x, flakes) * .62;
        } else {
          // 火星：從地上冒出來，越高越小
          box = vec3(25., 6.2, 12.); p = vec3(seed.x * box.x - flow * .22 + .35 * sin(flow * (.6 + .5 * seed.y) + seed.z * 30.), seed.y * box.y + flow * (.34 + .5 * seed.z), seed.z * box.z);
          p = mod(p, box); float up = p.y / box.y; p += vec3(-12.5, .05, -9.); size = vec2(.030, .046) * (.6 + .9 * seed.y) * (1.15 - up);
          vShow = step(seed.z, sparks) * smoothstep(0., .06, up) * smoothstep(1., .55, up) * (.6 + .4 * sin(time * (3. + 4. * seed.x) + seed.y * 30.)); turn = .4 * sin(flow + seed.x * 20.);
        }
        vec4 view = viewMatrix * vec4(p, 1.); vec2 q = position.xy * size; view.xy += vec2(q.x * cos(turn) - q.y * sin(turn), q.x * sin(turn) + q.y * cos(turn));
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 light, ember; varying vec2 vAt; varying float vKind, vShow, vTone;
      void main() {
        float r = length(vAt), a = vKind > .5 ? smoothstep(1., .7, r) : pow(max(0., 1. - r), 2.) * .55 + smoothstep(.55, .40, abs(vAt.x) + abs(vAt.y) * .6);
        a *= vShow; if (a < .004) discard;
        gl_FragColor = vec4(vKind > .5 ? mix(light, vec3(.72, .70, .86), .5) : mix(vec3(1., .42, .06), vec3(1., .86, .38), smoothstep(.45, .12, r)), 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * min(a, 1.);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}
