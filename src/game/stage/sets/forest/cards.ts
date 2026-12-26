import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, Scene, ShaderMaterial, type Texture, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { type Air, airy } from '../../air';
import { type Piece, pieces } from './atlas';
import { toned } from './moods';

/** 一塊立在空地上的手繪圖。 */
export interface Card { readonly piece: Piece; readonly x: number; readonly z: number; readonly wide: number; readonly flip?: boolean; /** 往地裡埋多深，公尺。 */ readonly sink?: number; /** 從上面垂下來的枝葉：下緣離地幾公尺。 */ readonly hang?: number }

/** 直接輸出乘過透明度的顏色，手繪邊緣才不會有雜邊。 */
export const cutout = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;
/** 風吹得動的：上緣（枝葉是下緣）會左右搖幾公尺。 */
const loose: Partial<Record<Piece, number>> = { fern: .055, thicket: .03, bough: .10, fungi: .008 };

/** 一批立牌合成一次繪製，由遠到近排好。 */
export function forestCards(air: Air, look: ShaderMaterial['uniforms'], cards: readonly Card[], order: number): Mesh<BufferGeometry, ShaderMaterial> {
  const at: number[] = [], uv: number[] = [], foot: number[] = [], sway: number[] = [];
  [...cards].sort((a, b) => a.z - b.z).forEach(({ piece, x, z, wide, flip, hang, sink = hang === undefined ? wide / pieces[piece].ratio * .05 : 0 }, n) => {
    const { u, v, w, h, ratio } = pieces[piece], tall = wide / ratio;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      at.push(x + (i - .5) * wide, j * tall - sink + (hang ?? 0), z);
      uv.push(u + (flip ? 1 - i : i) * w, v + j * h);
      foot.push(hang === undefined ? j * tall - sink : 9, piece === 'fungi' ? 1 : 0);
      sway.push((loose[piece] ?? 0) * (hang === undefined ? j : 1 - j), n * 2.4);
    }
  });
  const geometry = new BufferGeometry();
  for (const [name, list, size] of [['position', at, 3], ['uv', uv, 2], ['foot', foot, 2], ['sway', sway, 2]] as const) geometry.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout,
    vertexShader: `
      attribute vec2 foot, sway; uniform float flow; varying vec2 vUv, vFoot; varying float vFar, vX;
      void main() {
        vec3 p = position; p.x += sway.x * (sin(flow * .9 + sway.y) + .4 * sin(flow * 2.3 + sway.y * 1.7)); vUv = uv; vFoot = foot; vX = position.x;
        vec4 view = viewMatrix * vec4(p, 1.); vFar = -view.z; gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform sampler2D trees; uniform vec3 shadeTint, rim; uniform float eclipse, flash, time; varying vec2 vUv, vFoot; varying float vFar, vX; ${toned} ${airy}
      void main() {
        vec4 t = texture2D(trees, vUv); if (t.a < .004) discard;
        // 比角色柔一階；腳邊暗一點，才像長在地上
        vec3 c = toned(t.rgb); c = mix(c, vec3(dot(c, vec3(.3, .55, .15))), .06); c = mix(c, c * mix(shadeTint, vec3(1.), .5), .5 * smoothstep(.42, .0, vFoot.x));
        // 青苔和蘑菇的光；蘑菇的傘偏藍綠
        float cap = vFoot.y * smoothstep(.50, .64, t.b) * smoothstep(.02, .10, t.g - t.r);
        c = mix(c, lume, moss * (mossy(t.rgb) * .26 + cap * .85) * (.8 + .2 * sin(time * 1.4 + vX)));
        // 日蝕時輪廓上緣映著光圈
        c = mix(c, rim, .45 * eclipse * (1. - texture2D(trees, vUv + vec2(0., .006)).a));
        gl_FragColor = vec4(airy(c, vFar * 1.15) * (1. + flash * .25), 1.);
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
export function print(renderer: WebGLRenderer, target: WebGLRenderTarget, trees: Texture, cards: readonly Card[]) {
  const at: number[] = [], uv: number[] = [];
  for (const { piece, x, z, wide, flip, hang } of cards) {
    if (hang !== undefined) continue;
    const { u, v, w, h, ratio } = pieces[piece], tall = Math.min(wide / ratio, 7);
    // 高度沿著陽光往右後方倒下
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) { at.push(x + (i - .5) * wide + j * tall * .85, z - j * tall * .5 + .1, 0); uv.push(u + (flip ? 1 - i : i) * w, v + j * h); }
  }
  const geometry = new BufferGeometry(), scene = new Scene();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    // 影子往畫面上方倒，三角形的方向會相反，兩面都要畫。
    uniforms: { trees: { value: trees } }, side: DoubleSide, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4((position.x + 40.) / 40. - 1., (position.y + 20.) / 16. - 1., 0., 1.); }',
    fragmentShader: 'uniform sampler2D trees; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(trees, vUv).a * .8, 0., 0., 0.); }',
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
