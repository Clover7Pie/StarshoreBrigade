import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three';
import type { Air } from '../../air';
import { cutout } from './cards';

const quad = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const;
/** 光點最多幾顆。大小交錯排列，低畫質少畫後面一段時兩種都還有。 */
export const moteCount = 170;
/** 飄在空中的光點：初月是螢火，霜月是六角霜花，滿月是往上飄的金粉，月蝕是往上竄的火星。在鏡頭前的一個盒子裡循環，一次畫完。 */
export function motes(air: Air, look: ShaderMaterial['uniforms']): Mesh<BufferGeometry, ShaderMaterial> {
  let state = 11;
  const corner: number[] = [], seed: number[] = [], random = () => (state = state * 16807 % 2147483647) / 2147483647, geometry = new BufferGeometry();
  for (let n = 0; n < moteCount; n++) { const s = [random(), random(), random(), n % 4 === 0 ? 1 : 0]; for (const [i, j] of quad) { corner.push(i, j, 0); seed.push(...s); } }
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corner), 3));
  geometry.setAttribute('seed', new BufferAttribute(new Float32Array(seed), 4));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout, side: DoubleSide,
    vertexShader: `
      attribute vec4 seed; uniform float time, flow, drop, motes, flake; varying vec2 vAt; varying float vBig, vShow;
      void main() {
        vAt = position.xy; vBig = seed.w;
        vec3 box = vec3(28., 7.6, 13.), p = vec3(seed.x * box.x - flow * (.10 + .16 * seed.z) + .4 * sin(flow * (.5 + .4 * seed.y) + seed.z * 30.), seed.y * box.y - drop * (.6 + .8 * seed.x), seed.z * box.z);
        p = mod(p, box) + vec3(-14., -.1, -9.2);
        float near = smoothstep(-9., 4., p.z), size = mix(.026, .052, seed.w) * (.6 + .8 * seed.x) * mix(1., 1.25, flake * seed.w), turn = flow * (.5 - seed.x) * 1.2 + seed.y * 6.;
        // 忽明忽暗；霜花比較穩定
        vShow = step(fract(seed.x * 7.3 + seed.y * 3.1), motes) * (.6 + .4 * near) * mix(.45 + .55 * sin(time * (.8 + seed.z) + seed.x * 40.), 1., flake * .8) * smoothstep(0., .8, p.y + .1) * smoothstep(7.5, 6.6, p.y);
        vec4 view = viewMatrix * vec4(p, 1.); view.xy += size * (mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 moteTint; uniform float flake; varying vec2 vAt; varying float vBig, vShow;
      void main() {
        float r = length(vAt), angle = mod(atan(vAt.y, vAt.x) + .5236, 1.0472) - .5236; vec2 q = r * vec2(cos(angle), abs(sin(angle)));
        float ball = smoothstep(1., .1, r) * .55 + smoothstep(.45, .25, r) * .6, star = max(smoothstep(.13, .06, q.y) * step(q.x, .92), smoothstep(.11, .05, abs(q.y - (q.x - .46) * .9)) * step(.46, q.x) * step(q.x, .80)); star = max(star, smoothstep(.26, .20, r));
        float a = mix(ball, mix(smoothstep(1., .55, r), star, vBig), flake) * clamp(vShow, 0., 1.); if (a < .01) discard;
        gl_FragColor = vec4(moteTint, 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * a;
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 4;
  return mesh;
}
