import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, Scene, ShaderMaterial, type Texture, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { type Air, airy } from '../../air';
import { type Piece, pieces } from './atlas';

/** 一塊立在場景裡的手繪圖。z 小於水線的泡在水裡，其他的立在沙上。 */
export interface Card { readonly piece: Piece; readonly x: number; readonly z: number; readonly wide: number; readonly flip?: boolean; /** 往水或沙裡埋多深，公尺。 */ readonly sink?: number; /** 不印影子和白沫（太遠）。 */ readonly far?: boolean }

/** 直接輸出乘過透明度的顏色，手繪邊緣才不會有雜邊。 */
export const cutout = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;

/** 所有礁石合成一次繪製，由遠到近排好。`order` 決定畫在角色前面還是後面。 */
export function reefCards(air: Air, look: ShaderMaterial['uniforms'], cards: readonly Card[], order: number): Mesh<BufferGeometry, ShaderMaterial> {
  const at: number[] = [], uv: number[] = [], foot: number[] = [];
  for (const { piece, x, z, wide, flip, sink = wide / pieces[piece].ratio * .05 } of [...cards].sort((a, b) => a.z - b.z)) {
    const { u, v, w, h, ratio } = pieces[piece], tall = wide / ratio;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      at.push(x + (i - .5) * wide, j * tall - sink, z);
      uv.push(u + (flip ? 1 - i : i) * w, v + j * h);
      foot.push(j * tall, sink, z);
    }
  }
  const geometry = new BufferGeometry();
  for (const [name, list, size] of [['position', at, 3], ['uv', uv, 2], ['foot', foot, 3]] as const) geometry.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    // 寫入深度，捲過來的浪才知道該畫在礁石前面還是後面。
    uniforms: { ...air.uniforms, ...look }, ...cutout, depthWrite: true,
    vertexShader: `
      attribute vec3 foot; varying vec2 vUv; varying vec3 vFoot; varying float vFar, vX;
      void main() { vUv = uv; vFoot = foot; vX = position.x; vec4 view = viewMatrix * vec4(position, 1.); vFar = -view.z; gl_Position = projectionMatrix * view; }`,
    fragmentShader: `
      uniform sampler2D rocks, brush; uniform vec3 land, foam, shadeTint, rim, shallow; uniform float flow, eclipse, flash; varying vec2 vUv; varying vec3 vFoot; varying float vFar, vX; ${airy}
      void main() {
        vec4 t = texture2D(rocks, vUv); if (t.a < .004) discard;
        // 比角色柔一階：壓低對比，再吃一層空氣
        vec3 c = t.rgb * land; float grey = dot(c, vec3(.3, .55, .15)); c = mix(c, vec3(grey), .10);
        float up = vFoot.x - vFoot.y, inSea = step(vFoot.z, -9.);
        // 腳邊的濕痕、水面反光和一圈跳動的白沫
        float lap = .05 + .07 * sin(flow * 1.5 + vX * 1.3) + .16 * texture2D(brush, vec2(vX * .09, flow * .02)).r;
        c = mix(c, c * mix(shadeTint, vec3(1.), .45), .55 * smoothstep(.75, .1, up) * inSea);
        c = mix(c, shallow, .28 * smoothstep(.9, 0., up) * inSea);
        c = mix(c, foam, inSea * smoothstep(lap + .035, lap - .035, up));
        // 日蝕時輪廓上緣映著光圈
        float above = texture2D(rocks, vUv + vec2(0., .012)).a; c = mix(c, rim, .55 * eclipse * (1. - above));
        c = airy(c, vFar * 1.25) * (1. + flash * .25);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * t.a;
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  return mesh;
}

/** 礁石的影子（紅）和白沫範圍（綠）印在一張俯視圖上：x -40～40、z -52～12。礁石不會動，進場印一次就好。 */
export function prints() {
  return new WebGLRenderTarget(512, 512, { depthBuffer: false });
}
export function print(renderer: WebGLRenderer, target: WebGLRenderTarget, rocks: Texture, cards: readonly Card[]) {
  const at: number[] = [], uv: number[] = [], kind: number[] = [];
  for (const { piece, x, z, wide, flip, far } of cards) {
    if (far) continue;
    const { u, v, w, h, ratio } = pieces[piece], tall = wide / ratio;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      // 影子：高度沿著陽光往右後方倒下
      at.push(x + (i - .5) * wide + j * tall * .85, z - j * tall * .62 + .1); uv.push(u + (flip ? 1 - i : i) * w, v + j * h); kind.push(0, 0, 0);
    }
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      at.push(x + (i * 2 - 1) * (wide * .5 + 1.1), z + (j * 2 - 1) * 1.5); uv.push(0, 0); kind.push(1, i * 2 - 1, j * 2 - 1);
    }
  }
  const geometry = new BufferGeometry(), scene = new Scene();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at.flatMap((value, i) => i % 2 ? [value, 0] : [value])), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geometry.setAttribute('kind', new BufferAttribute(new Float32Array(kind), 3));
  const material = new ShaderMaterial({
    // 影子往畫面上方倒，三角形的方向和白沫圈相反，兩面都要畫。
    uniforms: { rocks: { value: rocks } }, side: DoubleSide, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor,
    vertexShader: 'attribute vec3 kind; varying vec2 vUv; varying vec3 vKind; void main() { vUv = uv; vKind = kind; gl_Position = vec4((position.x + 40.) / 40. - 1., (position.y + 52.) / 32. - 1., 0., 1.); }',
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
