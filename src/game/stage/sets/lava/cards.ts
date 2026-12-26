import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, Scene, ShaderMaterial, type Texture, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { type Air, airy } from '../../air';
import { type Piece, pieces } from './atlas';
import { toned } from './moods';

/** 一塊立在岩地上的手繪圖。 */
export interface Card { readonly piece: Piece; readonly x: number; readonly z: number; readonly wide: number; readonly flip?: boolean; /** 往地裡埋多深，公尺。 */ readonly sink?: number }

/** 直接輸出乘過透明度的顏色，手繪邊緣才不會有雜邊。 */
export const cutout = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;
/** 一批立牌合成一次繪製，由遠到近排好。 */
export function lavaCards(air: Air, look: ShaderMaterial['uniforms'], cards: readonly Card[], order: number): Mesh<BufferGeometry, ShaderMaterial> {
  const at: number[] = [], uv: number[] = [], foot: number[] = [];
  [...cards].sort((a, b) => a.z - b.z).forEach(({ piece, x, z, wide, flip, sink = wide / pieces[piece].ratio * .05 }) => {
    const { u, v, w, h, ratio } = pieces[piece], tall = wide / ratio;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      at.push(x + (i - .5) * wide, j * tall - sink, z);
      uv.push(u + (flip ? 1 - i : i) * w, v + j * h);
      foot.push(j * tall - sink, piece === 'shard' ? 1 : 0);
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
      uniform sampler2D rocks; uniform vec3 shadeTint, rim, ember; uniform float seam, halo, eclipse, flash, time; varying vec2 vUv, vFoot; varying float vFar, vX; ${toned} ${airy}
      void main() {
        vec4 t = texture2D(rocks, vUv); if (t.a < .004) discard;
        float hot = molten(t.rgb); vec3 s = sqrt(t.rgb), c = toned(t.rgb);
        // 圖上被熔岩照亮的那一側：換色以後也要留著暖光
        c = mix(c, mix(c, ember, .55), wash * smoothstep(.06, .34, s.r - s.b) * (1. - hot));
        // 腳邊暗一點，才像長在地上
        c = mix(c, c * mix(shadeTint, vec3(1.), .5), .45 * smoothstep(.42, .0, vFoot.x) * (1. - hot));
        c = mix(c, t.rgb * seam * (.92 + .12 * sin(time * 1.7 + vX)), hot);
        // 黑曜岩的稜線會閃一下
        c += vec3(.62, .56, 1.) * vFoot.y * smoothstep(.55, .75, s.b) * .3 * smoothstep(.86, 1., sin(time * .9 + vX * 2. + vFoot.x * 2.));
        // 日蝕時輪廓上緣映著光圈
        c = mix(c, rim, .40 * eclipse * (1. - texture2D(rocks, vUv + vec2(0., .006)).a));
        gl_FragColor = vec4(mix(airy(c, vFar * 1.10), c, hot) * (1. + flash * .25), 1.);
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
