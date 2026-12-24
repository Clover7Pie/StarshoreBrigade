import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type Texture } from 'three';
import { airy } from '../../air';
import { pieces } from './atlas';
import { buildingIds, type Card, tallOf, water } from './layout';

/** 直接輸出乘過透明度的顏色，手繪邊緣才不會有雜邊。 */
export const cutout = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;

/** 公會的兩面布幡：在圖集裡的範圍。只有這兩塊會隨風輕輕擺。 */
const cloths = [[.21, .165, .075, .245], [.594, .165, .08, .245]].map(([x, y, w, h]) => {
  const { u, v, w: W, h: H } = pieces.guild;
  return [u + x! * W, v + y! * H, w! * W, h! * H].map(value => value.toFixed(5));
});

/** 所有立著的圖合成一次繪製，由遠到近排好。 */
export function townCards(map: Texture, look: ShaderMaterial['uniforms'], cards: readonly Card[]): Mesh<BufferGeometry, ShaderMaterial> {
  const at: number[] = [], uv: number[] = [], extra: number[] = [], normal: number[] = [];
  for (const card of [...cards].sort((a, b) => a.z - b.z)) {
    const { u, v, w, h } = pieces[card.piece], tall = tallOf(card), { x, z, wide, flip, y = 0, bend = 0 } = card;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      at.push(x + (i - .5) * wide, y + j * tall, z);
      uv.push(u + (flip ? 1 - i : i) * w, v + j * h);
      extra.push(j * tall, bend * j, card.id ? buildingIds.indexOf(card.id) + 1 : 0);
      normal.push(0, 0, 1);
    }
  }
  const geometry = new BufferGeometry();
  for (const [name, list, size] of [['position', at, 3], ['normal', normal, 3], ['uv', uv, 2], ['extra', extra, 3]] as const) geometry.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    // 寫入深度，煙、海鷗和角色才知道該畫在前面還是後面。
    uniforms: { ...look, map: { value: map } }, ...cutout, depthWrite: true, side: DoubleSide,
    vertexShader: `
      attribute vec3 extra; uniform float time, wind; varying vec2 vUv; varying vec3 vExtra; varying float vFar, vHeight, vX;
      void main() {
        vUv = uv; vExtra = extra; vec4 w = modelMatrix * vec4(position, 1.);
        w.x += extra.y * wind * (sin(time * 1.1 + position.z * 2. + floor(position.x)) + .4 * sin(time * 2.7 + position.z));
        vHeight = w.y; vX = w.x; vec4 view = viewMatrix * w; vFar = -view.z; gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform sampler2D map; uniform vec3 land, shade, rim, light; uniform vec2 rimFrom; uniform float time, wind, lamps, rimPower; uniform vec4 hot; varying vec2 vUv; varying vec3 vExtra; varying float vFar, vHeight, vX; ${airy}
      void main() {
        vec2 at = vUv;
        ${cloths.map(([x, y, w, h]) => `{ vec2 q = (vUv - vec2(${x}, ${y})) / vec2(${w}, ${h}); float loose = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * smoothstep(.98, .1, q.y) * step(q.y, 1.);
          at.x += loose * wind * ${w} * .055 * sin(time * 2.1 + q.y * 5. + vX); }`).join('\n        ')}
        vec4 t = texture2D(map, at); if (t.a < .01) discard;
        // 窗光：圖上又亮又黃的地方。天色暗了也保持明亮。
        float pane = smoothstep(.42, .62, t.g) * smoothstep(.50, .24, t.b) * smoothstep(.72, .9, t.r);
        vec3 c = t.rgb; float grey = dot(c, vec3(.3, .55, .15)); c = mix(c, vec3(grey), .06);
        c = mix(c * land, c * 1.12 + vec3(.05, .03, 0.), pane * clamp(lamps, 0., 1.));
        // 牆腳暗一點，像真的踩在地上
        c = mix(c * mix(shade, vec3(1.), .45), c, smoothstep(-.1, .7, vExtra.x));
        // 迎光的那一側亮一條邊
        float open = 1. - texture2D(map, at + rimFrom * vec2(.0022, .0030)).a;
        c += rim * open * rimPower * (c * .9 + .05);
        // 泡在水裡的東西，水線有一圈跳動的白沫
        float lap = vHeight - (${water.toFixed(2)}) - .10 - .07 * sin(time * 1.4 + vX * 1.9);
        c = mix(c, light, smoothstep(.05, -.03, lap));
        // 手指或滑鼠指著的那一棟
        int who = int(vExtra.z + .5); float lifted = who == 0 ? 0. : hot[who - 1];
        c = c * (1. + .16 * lifted) + lifted * open * vec3(.9, .8, .4);
        c = airy(c, vFar * .8);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * t.a;
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -2;
  mesh.userData.cutout = map;
  return mesh;
}

/** 對岸的小鎮：左右兩段分開擺，中間露出海。圖在 `low` 那裡最矮，切開也看不出來。 */
export interface Bank { readonly from: number; readonly to: number; readonly x: number; readonly z: number; /** 圖從左到右整條有多寬，公尺。 */ readonly scale: number }
export function farShore(map: Texture, look: ShaderMaterial['uniforms'], banks: readonly Bank[]): Mesh<BufferGeometry, ShaderMaterial> {
  const { width, height } = map.image as { width: number; height: number }, geometry = new BufferGeometry(), at: number[] = [], uv: number[] = [];
  for (const { from, to, x, z, scale } of banks) for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
    const u = from + (to - from) * i, tall = scale * height / width;
    // 岸牆大半沉在水裡
    at.push(x + (u - from) * scale, water + (j - .085) * tall, z); uv.push(u, j);
  }
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...look, map: { value: map } }, ...cutout,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D map; uniform vec3 land, haze; uniform float lamps, fog; varying vec2 vUv;
      void main() {
        vec4 t = texture2D(map, vUv); if (t.a < .01) discard;
        vec3 c = mix(t.rgb * land, haze, clamp(.24 + fog * 22., 0., .72)); float pane = smoothstep(.4, .6, t.g) * smoothstep(.5, .2, t.b) * smoothstep(.7, .9, t.r);
        c += pane * lamps * vec3(.8, .5, .15) * .6;
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
        // 圖的兩端融進空氣裡，不會看到切口
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * t.a * smoothstep(0., .10, vUv.x) * smoothstep(1., .93, vUv.x);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -6;
  return mesh;
}
