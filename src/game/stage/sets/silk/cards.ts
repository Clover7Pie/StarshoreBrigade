import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, Scene, ShaderMaterial, type Texture, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { type Air, airy } from '../../air';
import { type Piece, pieces } from './atlas';
import { toned } from './moods';

/** 一塊立在石板上、或掛在洞頂的手繪圖。 */
export interface Card { readonly piece: Piece; readonly x: number; readonly z: number; readonly wide: number; readonly flip?: boolean; /** 往地裡埋多深，公尺。 */ readonly sink?: number; /** 掛著的：上緣離地幾公尺，下半截會輕輕晃。 */ readonly hang?: number }

/** 直接輸出乘過透明度的顏色，手繪邊緣才不會有雜邊。 */
export const cutout = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;
/** 一批立牌合成一次繪製，由遠到近排好。 */
export function caveCards(air: Air, look: ShaderMaterial['uniforms'], cards: readonly Card[], order: number): Mesh<BufferGeometry, ShaderMaterial> {
  const at: number[] = [], uv: number[] = [], foot: number[] = [];
  [...cards].sort((a, b) => a.z - b.z).forEach(({ piece, x, z, wide, flip, hang, sink = wide / pieces[piece].ratio * .05 }) => {
    const { u, v, w, h, ratio } = pieces[piece], tall = wide / ratio, low = hang === undefined ? -sink : hang - tall;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      at.push(x + (i - .5) * wide, low + j * tall, z);
      uv.push(u + (flip ? 1 - i : i) * w, v + j * h);
      // 離地多高（掛著的不算在地上）、會晃多少
      foot.push(hang === undefined ? low + j * tall : 9, piece === 'garland' ? 1 - j : 0);
    }
  });
  const geometry = new BufferGeometry();
  for (const [name, list, size] of [['position', at, 3], ['uv', uv, 2], ['foot', foot, 2]] as const) geometry.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout,
    vertexShader: `
      attribute vec2 foot; uniform float flow, swing; varying vec2 vUv, vFoot; varying float vFar, vX;
      void main() { vUv = uv; vFoot = foot; vX = position.x; vec3 p = position; p.x += foot.y * swing * .16 * sin(flow * .8 + position.z); vec4 view = viewMatrix * vec4(p, 1.); vFar = -view.z; gl_Position = projectionMatrix * view; }`,
    fragmentShader: `
      uniform sampler2D rocks; uniform vec3 shadeTint, rim; uniform float eclipse, flash, time; varying vec2 vUv, vFoot; varying float vFar, vX; ${toned} ${airy}
      void main() {
        vec4 t = texture2D(rocks, vUv); if (t.a < .004) discard;
        vec3 c = toned(t.rgb); c *= mix(1., breathe(vX, time), lush);
        // 腳邊暗一點，才像站在石板上
        c = mix(c, c * mix(shadeTint, vec3(1.), .5), .35 * smoothstep(.42, .0, vFoot.x));
        // 日蝕時輪廓上緣映著光圈
        c = mix(c, rim, .30 * eclipse * (1. - texture2D(rocks, vUv + vec2(0., .006)).a));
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
  for (const { piece, x, z, wide, flip, hang } of cards) {
    if (hang !== undefined) continue;
    const { u, v, w, h, ratio } = pieces[piece], tall = Math.min(wide / ratio, 7);
    // 光從後面的霧來，影子往前、往外短短地倒
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) { at.push(x + (i - .5) * wide + j * tall * Math.sign(x) * .25, z + j * tall * .45 - .1, 0); uv.push(u + (flip ? 1 - i : i) * w, v + j * h); }
  }
  const geometry = new BufferGeometry(), scene = new Scene();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  const mesh = new Mesh(geometry, new ShaderMaterial({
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
