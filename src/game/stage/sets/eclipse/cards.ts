import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, Scene, ShaderMaterial, type Texture, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { type Air, airy } from '../../air';
import { type Piece, pieces } from './atlas';
import { toned } from './moods';

/** 一塊立在石板地上的手繪圖。 */
export interface Card { readonly piece: Piece; readonly x: number; readonly z: number; readonly wide: number; readonly flip?: boolean; /** 往地裡埋多深，公尺。 */ readonly sink?: number; /** 黑日出來以後浮到多高，公尺。 */ readonly lift?: number }

/** 直接輸出乘過透明度的顏色，手繪邊緣才不會有雜邊。 */
export const cutout = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;
/** 一批立牌合成一次繪製，由遠到近排好。 */
export function moorCards(air: Air, look: ShaderMaterial['uniforms'], cards: readonly Card[], order: number): Mesh<BufferGeometry, ShaderMaterial> {
  const at: number[] = [], uv: number[] = [], foot: number[] = [];
  [...cards].sort((a, b) => a.z - b.z).forEach(({ piece, x, z, wide, flip, lift = 0, sink = wide / pieces[piece].ratio * .05 }) => {
    const { u, v, w, h, ratio } = pieces[piece], tall = wide / ratio;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      at.push(x + (i - .5) * wide, j * tall - sink, z);
      uv.push(u + (flip ? 1 - i : i) * w, v + j * h);
      foot.push(j * tall - sink, piece === 'grass' ? j * .4 * tall : 0, lift);
    }
  });
  const geometry = new BufferGeometry();
  for (const [name, list, size] of [['position', at, 3], ['uv', uv, 2], ['foot', foot, 3]] as const) geometry.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout,
    vertexShader: `
      attribute vec3 foot; varying vec2 vUv; varying vec3 vFoot; varying float vFar;
      uniform float flow, time, rise;
      void main() {
        // 草隨風晃，根部不動；石塊浮起來以後慢慢上下漂
        vec3 p = position; p.x -= foot.y * (.55 + .4 * sin(flow * 1.9 + position.z * 3. + floor(position.x)) + .16 * sin(flow * 4.1 + position.z));
        p.y += foot.z * rise * (1. + .10 * sin(time * .8 + foot.z * 9.));
        vUv = uv; vFoot = foot; vec4 view = viewMatrix * modelMatrix * vec4(p, 1.); vFar = -view.z; gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform sampler2D props; uniform vec3 shadeTint, rim, halo; uniform float flash, rise, glare; varying vec2 vUv; varying vec3 vFoot; varying float vFar; ${toned} ${airy}
      void main() {
        vec4 t = texture2D(props, vUv); if (t.a < .004) discard;
        vec3 s = screen(t.rgb), v = toned(s, 0.);
        // 草照到光，亮在尖端
        if (vFoot.y > 0.) v = mix(v, mix(warm1, warm2, clamp(dot(s, vec3(.3, .59, .11)) * 1.3, 0., 1.)), .72);
        vec3 c = linear(v);
        // 腳邊暗一點，才像陷在地裡；浮起來的不用
        c = mix(c, c * mix(shadeTint, vec3(1.), .5), .35 * smoothstep(.42, .0, vFoot.x) * (1. - step(.01, vFoot.z) * rise));
        // 輪廓上緣映著天體的光
        c = mix(c, rim, .42 * glare * (1. - texture2D(props, vUv + vec2(0., .018)).a));
        gl_FragColor = vec4(airy(c, vFar) * (1. + flash * .25), 1.);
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
export function print(renderer: WebGLRenderer, target: WebGLRenderTarget, props: Texture, cards: readonly Card[]) {
  const at: number[] = [], uv: number[] = [];
  for (const { piece, x, z, wide, flip } of cards) {
    const { u, v, w, h, ratio } = pieces[piece], tall = Math.min(wide / ratio, 7);
    // 天體在正後方偏左，影子往右前方倒
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) { at.push(x + (i - .5) * wide + j * tall * .35, z + j * tall * .7 - .1, 0); uv.push(u + (flip ? 1 - i : i) * w, v + j * h); }
  }
  const geometry = new BufferGeometry(), scene = new Scene();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { props: { value: props } }, side: DoubleSide, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4((position.x + 40.) / 40. - 1., (position.y + 20.) / 16. - 1., 0., 1.); }',
    fragmentShader: 'uniform sampler2D props; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(props, vUv).a * .8, 0., 0., 0.); }',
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
