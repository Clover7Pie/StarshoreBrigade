import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three';
import type { Air } from '../../air';
import { cutout } from './cards';

/** 光點、草葉和沙粒交錯排列，低畫質少畫後面一段時每種都還有。 */
const count = 150;

/** 高台上的風：平時飄著光點和幾片草葉，起風後一道道沙塵橫著掃過去。在鏡頭前的一個盒子裡循環，一次畫完。 */
export function weather(air: Air, look: ShaderMaterial['uniforms']): Mesh<BufferGeometry, ShaderMaterial> {
  const corner: number[] = [], seed: number[] = [];
  let state = 7;
  const random = () => (state = state * 16807 % 2147483647) / 2147483647;
  for (let n = 0; n < count; n++) {
    // 0 光點、1 沙、2 草葉
    const s = [random(), random(), random(), n % 8 < 2 ? 0 : n % 8 === 2 ? 2 : 1];
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) { corner.push(i, j, 0); seed.push(...s); }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corner), 3));
  geometry.setAttribute('seed', new BufferAttribute(new Float32Array(seed), 4));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout, side: DoubleSide,
    vertexShader: `
      attribute vec4 seed; uniform float time, blow, grit, glint, eclipse, ember; varying vec2 vAt; varying float vKind, vShow;
      void main() {
        vec3 p, box; vec2 size; float turn = 0.; vAt = position.xy; vKind = seed.w;
        if (seed.w > 1.5) {
          box = vec3(26., 6.5, 13.); p = vec3(seed.x * box.x + blow * (.7 + .5 * seed.z), seed.y * box.y + .5 * sin(blow * .5 + seed.x * 30.), seed.z * box.z);
          p = mod(p, box) + vec3(-13., .1, -9.); size = vec2(.085, .030) * (.7 + .6 * seed.y); turn = blow * (.6 + seed.x) + sin(time * 2. + seed.y * 9.); vShow = .85;
        } else if (seed.w > .5) {
          box = vec3(30., 5.5, 14.); p = vec3(seed.x * box.x + blow * (2.6 + 1.8 * seed.z), seed.y * seed.y * box.y + .12 * sin(blow + seed.x * 40.), seed.z * box.z);
          p = mod(p, box) + vec3(-15., .05, -9.); size = vec2(.20 + .42 * seed.z, .010 + .008 * seed.x); turn = .05; vShow = grit * (.16 + .34 * seed.x);
        } else {
          box = vec3(24., 6., 13.); p = vec3(seed.x * box.x + blow * (.2 + seed.z) * .4, seed.y * box.y + time * (.10 + .5 * ember) * (.4 + seed.z) + .3 * sin(time * .9 + seed.x * 40.), seed.z * box.z);
          p = mod(p, box) + vec3(-12., .1, -9.); size = vec2(.020 + .028 * seed.y); vShow = max(.55 * glint, .9 * ember) * (.35 + .65 * abs(sin(time * (.7 + seed.x) + seed.y * 30.)));
        }
        vec4 view = viewMatrix * vec4(p, 1.); vec2 q = position.xy * size; view.xy += vec2(q.x * cos(turn) - q.y * sin(turn), q.x * sin(turn) + q.y * cos(turn));
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 slab, grass, amber, rim; uniform float ember; varying vec2 vAt; varying float vKind, vShow;
      void main() {
        float a = vKind > 1.5 ? step(length(vec2(vAt.x, vAt.y * (1.2 + .8 * abs(vAt.x)))), 1.) : vKind > .5 ? (1. - abs(vAt.x)) * (1. - vAt.y * vAt.y) : pow(max(0., 1. - length(vAt)), 1.4) * 1.3;
        a *= vShow; if (a < .004) discard;
        gl_FragColor = vec4(vKind > 1.5 ? grass : vKind > .5 ? slab * 1.12 : mix(vec3(1., .98, .90), amber, clamp(ember * 1.4, 0., 1.)), 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * a;
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}
