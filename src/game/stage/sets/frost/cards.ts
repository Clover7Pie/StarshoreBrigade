import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, Scene, ShaderMaterial, type Texture, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { type Air, airy } from '../../air';
import { type Piece, pieces } from './atlas';
import { toned } from './moods';

/** 一塊立在冰面上的手繪圖。 */
export interface Card { readonly piece: Piece; readonly x: number; readonly z: number; readonly wide: number; readonly flip?: boolean; /** 往雪裡埋多深，公尺。 */ readonly sink?: number }

/** 直接輸出乘過透明度的顏色，手繪邊緣才不會有雜邊。 */
export const cutout = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;
/** 一批立牌合成一次繪製，由遠到近排好。 */
export function frostCards(air: Air, look: ShaderMaterial['uniforms'], cards: readonly Card[], order: number): Mesh<BufferGeometry, ShaderMaterial> {
  const at: number[] = [], uv: number[] = [], foot: number[] = [];
  [...cards].sort((a, b) => a.z - b.z).forEach(({ piece, x, z, wide, flip, sink = wide / pieces[piece].ratio * .05 }) => {
    const { u, v, w, h, ratio } = pieces[piece], tall = wide / ratio;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      at.push(x + (i - .5) * wide, j * tall - sink, z);
      uv.push(u + (flip ? 1 - i : i) * w, v + j * h);
      foot.push(j * tall - sink, 0);
    }
  });
  const geometry = new BufferGeometry();
  for (const [name, list, size] of [['position', at, 3], ['uv', uv, 2], ['foot', foot, 2]] as const) geometry.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout,
    vertexShader: `
      attribute vec2 foot; varying vec2 vUv, vFoot; varying float vFar, vX;
      void main() { vUv = uv; vFoot = foot; vX = position.x; vec4 view = viewMatrix * vec4(position, 1.); vFar = -view.z; gl_Position = projectionMatrix * view; }`,
    fragmentShader: `
      uniform sampler2D rocks, brush; uniform vec3 shadeTint, rim, veilTint; uniform float eclipse, flash, time, flow, veil; varying vec2 vUv, vFoot; varying float vFar, vX; ${toned} ${airy}
      void main() {
        vec4 t = texture2D(rocks, vUv); if (t.a < .004) discard;
        vec3 s = sqrt(t.rgb); float ice = icy(s); vec3 c = toned(t.rgb, ice, 0.);
        // 腳邊暗一點，才像長在地上
        c = mix(c, c * mix(shadeTint, vec3(1.), .5), .35 * smoothstep(.42, .0, vFoot.x) * (1. - ice));
        // 冰裡的光往下流，稜線偶爾閃一下
        c += vec3(.10, .55, .60) * ice * smoothstep(.50, .66, texture2D(brush, vec2(vX * .31 + vUv.x * 3., vFoot.x * .22 + flow * .05)).g) * .42;
        c += vec3(.6, .9, 1.) * ice * smoothstep(.70, .86, s.g) * .35 * smoothstep(.88, 1., sin(time * .8 + vX * 2.3 + vFoot.x * 2.6));
        // 日蝕時輪廓上緣映著光圈
        c = mix(c, rim, .34 * eclipse * (1. - texture2D(rocks, vUv + vec2(0., .006)).a));
        c = mix(c, veilTint, veil * .30);
        gl_FragColor = vec4(airy(c, vFar * 1.10) * (1. + flash * .25), 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * t.a;
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  return mesh;
}

/** 立牌的影子印在一張俯視圖上：x -40～40、z -20～12。立牌不會動，進場印一次就好。 */
export const prints = () => new WebGLRenderTarget(512, 256, { depthBuffer: false });
export function print(renderer: WebGLRenderer, target: WebGLRenderTarget, rocks: Texture, cards: readonly Card[]) {
  const at: number[] = [], uv: number[] = [];
  for (const { piece, x, z, wide, flip } of cards) {
    const { u, v, w, h, ratio } = pieces[piece], tall = Math.min(wide / ratio, 7);
    // 高度沿著陽光往右後方倒下
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) { at.push(x + (i - .5) * wide + j * tall * .85, z - j * tall * .5 + .1, 0); uv.push(u + (flip ? 1 - i : i) * w, v + j * h); }
  }
  const geometry = new BufferGeometry(), scene = new Scene();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    // 影子往畫面上方倒，三角形的方向會相反，兩面都要畫。
    uniforms: { rocks: { value: rocks } }, side: DoubleSide, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4((position.x + 40.) / 40. - 1., (position.y + 20.) / 16. - 1., 0., 1.); }',
    fragmentShader: 'uniform sampler2D rocks; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(rocks, vUv).a * .8, 0., 0., 0.); }',
  }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene, new OrthographicCamera());
  renderer.setRenderTarget(before);
  geometry.dispose(); mesh.material.dispose();
}
