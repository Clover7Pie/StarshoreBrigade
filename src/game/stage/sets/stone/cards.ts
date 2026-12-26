import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, Scene, ShaderMaterial, type Texture, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { type Air, airy } from '../../air';
import { type Piece, pieces } from './atlas';

/** 一塊立在場景裡的手繪圖。有 `lift` 的浮在半空（下緣離平台幾公尺），會慢慢上下漂；其他的立在平台上。 */
export interface Card { readonly piece: Piece; readonly x: number; readonly z: number; readonly wide: number; readonly flip?: boolean; /** 往地裡埋多深，公尺。 */ readonly sink?: number; readonly lift?: number; /** 融進空氣多少，0～1；只有浮島要寫，主構圖上已經畫了一層。 */ readonly far?: number }

/** 直接輸出乘過透明度的顏色，手繪邊緣才不會有雜邊。 */
export const cutout = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;

/** 一批立牌合成一次繪製，由遠到近排好。 */
export function stoneCards(air: Air, look: ShaderMaterial['uniforms'], cards: readonly Card[], order: number): Mesh<BufferGeometry, ShaderMaterial> {
  const at: number[] = [], uv: number[] = [], foot: number[] = [], drift: number[] = [];
  [...cards].sort((a, b) => a.z - b.z).forEach(({ piece, x, z, wide, flip, lift, far = 0, sink = lift === undefined ? wide / pieces[piece].ratio * .05 : 0 }, n) => {
    const { u, v, w, h, ratio } = pieces[piece], tall = wide / ratio;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      at.push(x + (i - .5) * wide, j * tall - sink + (lift ?? 0), z);
      uv.push(u + (flip ? 1 - i : i) * w, v + j * h);
      foot.push(j * tall - sink, j, far);
      // 漂多高（公尺）、從哪裡開始漂；立在地上的不動
      drift.push(lift === undefined ? 0 : tall * .035, n * 2.4);
    }
  });
  const geometry = new BufferGeometry();
  for (const [name, list, size] of [['position', at, 3], ['uv', uv, 2], ['foot', foot, 3], ['drift', drift, 2]] as const) geometry.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout,
    vertexShader: `
      attribute vec3 foot; attribute vec2 drift; uniform float flow, heave; varying vec2 vUv; varying vec3 vFoot; varying float vFar, vAloft, vX;
      void main() {
        vec3 p = position; p.y += drift.x * (.6 + heave) * sin(flow * .42 + drift.y); vUv = uv; vFoot = foot; vAloft = step(.0001, drift.x); vX = position.x;
        vec4 view = viewMatrix * vec4(p, 1.); vFar = -view.z; gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform sampler2D rocks, brush; uniform vec3 land, grassDark, shadeTint, rim, cloudLit, amber; uniform float flow, eclipse, flash, ember; varying vec2 vUv; varying vec3 vFoot; varying float vFar, vAloft, vX; ${airy}
      void main() {
        vec4 t = texture2D(rocks, vUv); if (t.a < .004) discard;
        // 瀑布：白裡透藍的那幾條，水紋往下流
        float water = vAloft * smoothstep(.62, .80, t.r) * smoothstep(-.02, .10, t.b - t.r) * smoothstep(.70, .55, vFoot.y);
        float run = texture2D(brush, vec2(vUv.x * 9., vUv.y * 1.6 + flow * .16)).b;
        // 比角色柔一階：壓低對比，再吃一層空氣
        vec3 c = t.rgb * land; float grey = dot(c, vec3(.3, .55, .15)); c = mix(c, vec3(grey), .12);
        c = mix(c, mix(cloudLit, c, .35), water * smoothstep(.48, .62, run) * .8);
        // 立在地上的：腳邊暗一點、帶一點草色，才像長在平台上
        c = mix(c, c * mix(shadeTint, vec3(1.), .55), (1. - vAloft) * .55 * smoothstep(.42, .0, vFoot.x));
        // 石燈籠的窗：後面的階段點起琥珀色的燈
        c = mix(c, amber * 1.25, ember * (1. - vAloft) * smoothstep(.80, .92, min(t.r, t.b)));
        // 日蝕時輪廓上緣映著光圈
        float above = texture2D(rocks, vUv + vec2(0., .006)).a; c = mix(c, rim, .55 * eclipse * (1. - above));
        c = mix(airy(c, vFar * 1.25), mix(c, haze, vFoot.z), vAloft) * (1. + flash * .25);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * t.a;
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  return mesh;
}

const rooted = new Set<Piece>(['lantern', 'shrine', 'wall']);
/** 立牌的影子（紅）和腳邊的草（綠）印在一張俯視圖上：x -40～40、z -20～12。立牌不會動，進場印一次就好。 */
export function prints() {
  return new WebGLRenderTarget(512, 256, { depthBuffer: false });
}
export function print(renderer: WebGLRenderer, target: WebGLRenderTarget, rocks: Texture, cards: readonly Card[]) {
  const at: number[] = [], uv: number[] = [], kind: number[] = [];
  for (const { piece, x, z, wide, flip, lift } of cards) {
    if (lift !== undefined) continue;
    const { u, v, w, h, ratio } = pieces[piece], tall = wide / ratio;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      // 影子：高度沿著陽光往右後方倒下
      at.push(x + (i - .5) * wide + j * tall * .85, z - j * tall * .62 + .1); uv.push(u + (flip ? 1 - i : i) * w, v + j * h); kind.push(0, 0, 0);
    }
    // 只有大件的腳邊長一圈草，草叢自己不用
    if (rooted.has(piece)) for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      at.push(x + (i * 2 - 1) * (wide * .5 + .9), z + (j * 2 - 1) * 1.1); uv.push(0, 0); kind.push(1, i * 2 - 1, j * 2 - 1);
    }
  }
  const geometry = new BufferGeometry(), scene = new Scene();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at.flatMap((value, i) => i % 2 ? [value, 0] : [value])), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geometry.setAttribute('kind', new BufferAttribute(new Float32Array(kind), 3));
  const material = new ShaderMaterial({
    // 影子往畫面上方倒，三角形的方向和草圈相反，兩面都要畫。
    uniforms: { rocks: { value: rocks } }, side: DoubleSide, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor,
    vertexShader: 'attribute vec3 kind; varying vec2 vUv; varying vec3 vKind; void main() { vUv = uv; vKind = kind; gl_Position = vec4((position.x + 40.) / 40. - 1., (position.y + 20.) / 16. - 1., 0., 1.); }',
    fragmentShader: `uniform sampler2D rocks; varying vec2 vUv; varying vec3 vKind; void main() {
      float ring = 1. - smoothstep(.35, 1., length(vec2(max(0., abs(vKind.y) - .45) / .55, vKind.z)));
      gl_FragColor = vKind.x > .5 ? vec4(0., ring, 0., 0.) : vec4(texture2D(rocks, vUv).a * .8, 0., 0., 0.); }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene, new OrthographicCamera());
  renderer.setRenderTarget(before);
  geometry.dispose(); material.dispose();
}
