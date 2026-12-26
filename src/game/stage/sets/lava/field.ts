import { DoubleSide, Mesh, MirroredRepeatWrapping, PlaneGeometry, ShaderMaterial, type Texture, Vector2 } from 'three';
import { type Air, airy } from '../../air';
import { pieces } from './atlas';
import { cutout } from './cards';
import { toned } from './moods';

/** 日蝕在正前方的方向：往右偏多少、往上多少（都是正切）。在火山右肩上方的空天。 */
export const sunAt = new Vector2(.052, .070);
/** 火山那張圖怎麼對到鏡頭：每單位正切是圖高的幾倍、地面邊緣在圖的多高（從下往上 0～1）、正中央在圖的多寬。鏡位的眼睛高 1.7 公尺。 */
const scale = 1 / (.00087 * 941), brink = 1 - 586 / 941, middle = .5, aspect = 1672 / 941, eye = 1.7, camera = 14;
/** 遠景壓矮多少：血條佔掉畫面上緣，壓過以後火山口才露得出來。地面反過來拉長一點，圖的下緣才不會露出來。 */
const squash = .55, stretch = 1.15;
/** 地面到哪裡為止（z）：後面就是熔岩河。 */
export const edgeZ = -9.4;
const edge = eye / (camera - edgeZ);
/** 圖上的一點（0～1，y 從上往下）在鏡頭前方的哪個方向。 */
const toward = (x: number, y: number): readonly [number, number] => [(x - middle) * aspect / scale, ((1 - y) - brink) * squash / scale - edge];

const placed = `
  uniform sampler2D plate; uniform vec2 sunAt;
  vec2 placed(vec2 way) { float up = way.y + ${edge.toFixed(4)}; return vec2(${middle.toFixed(4)} + way.x * ${(scale / aspect).toFixed(4)}, ${brink.toFixed(4)} + up * (up > 0. ? ${(scale / squash).toFixed(4)} : ${(scale / stretch).toFixed(4)})); }
  // 熔岩暈開的光：直接拿縮小很多層的圖，不用另外備圖
  float spill(vec2 at) { vec3 far = sqrt(textureLod(plate, at, 5.).rgb), close = sqrt(textureLod(plate, at, 3.5).rgb); return clamp((far.r - far.b) * .9 + (close.r - close.b) * .7 + .02, 0., 1.); }`;

/** 遠景：天空、火山、熔岩河和熔岩瀑布，一大片跟著鏡頭走。日蝕也畫在這裡。 */
export function mountain(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  const map = look.plate!.value as Texture;
  map.wrapS = map.wrapT = MirroredRepeatWrapping;
  const far = 200, mesh = new Mesh(new PlaneGeometry(1400, 500), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look },
    vertexShader: `varying vec2 vWay; void main() { vWay = position.xy / ${far.toFixed(1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -${far.toFixed(1)}, 1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      ${placed} ${toned} uniform sampler2D brush; uniform vec3 haze, ember; uniform float halo, erupt, eclipse, flash, flow, time; varying vec2 vWay;
      void main() {
        // 地面邊緣以下用岩塊那一列補滿，鏡頭移動時看不到地面的尾端
        vec2 at = placed(vec2(vWay.x, max(vWay.y, -${edge.toFixed(4)} + .002)));
        vec3 raw = texture2D(plate, at).rgb; float hot = molten(raw), high = at.y - ${brink.toFixed(4)};
        // 熔岩在流：山上和瀑布往下，河往左；只推紋路，不推邊緣
        vec2 run = high > .064 ? vec2(.0, flow * .020) : vec2(flow * .010, 0.);
        vec2 warp = texture2D(brush, at * vec2(5., high > .064 ? 3.2 : 9.) + run * 3.).rg - .5; vec3 moved = texture2D(plate, at + warp * vec2(.007, .004)).rgb;
        raw = mix(raw, moved, hot * molten(moved)); vec3 c = toned(raw);
        float vein = texture2D(brush, at * vec2(9., high > .064 ? 4. : 26.) + run * 6.).b; c = mix(c, c * mix(.86, 1.10, smoothstep(.36, .62, vein)), hot);
        // 熔岩照亮旁邊的岩壁、煙底和霧
        c += ember * spill(at) * halo * (1. - hot) * (.52 + .06 * sin(time * 1.7)) * (.6 + .6 * erupt);
        c = mix(c, haze, .05 * (1. - hot));
        // 日蝕：黑色的圓盤，外面一圈光暈；被山擋住的地方不畫
        vec2 off = vWay - sunAt; vec2 p = off / .037; float r = length(p), w = fwidth(r) * 1.2, seen = smoothstep(0., .10, eclipse);
        if (eclipse > 0.) {
          float shift = 2.15 * (1. - eclipse), bite = length(p - vec2(.74, .67) * shift), total = smoothstep(.72, 1., eclipse), disc = smoothstep(1. + w, 1. - w, r), moon = smoothstep(1.03 - w, 1.03 + w, bite);
          float angle = atan(p.y, p.x), ray = textureLod(brush, vec2(angle * .1592 * 3., .37 + time * .006), 1.).r * .6 + textureLod(brush, vec2(angle * .1592 * 8., .81 - time * .009), 1.).r * .4;
          vec3 white = vec3(1., .97, .88), ring = mix(vec3(1., .86, .56) * .5, white, total) * exp(-max(r - 1., 0.) * mix(2., 1.4 + 2.2 * (1. - ray), total));
          c += seen * ring * .9 + seen * vec3(.52, .42, .80) * .20 * total * exp(-max(r - 1., 0.) * .30);
          c = mix(c, mix(white, vec3(1., .86, .56), .3) * 1.06, disc * moon * seen);
          c = mix(c, mix(c, vec3(.040, .030, .110), mix(.45, 1., total)), disc * (1. - moon) * seen);
          c += total * seen * white * (smoothstep(.10, .0, abs(r - 1.03)) * .8 + exp(-dot(p - vec2(-.70, .74), p - vec2(-.70, .74)) * 14.) * (1. + .15 * sin(time * 2.1)) * smoothstep(.93, 1.02, r));
        }
        gl_FragColor = vec4(c * (1. + flash * .25), 1.);
        #include <colorspace_fragment>
      }`,
    depthWrite: false,
  }));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

/** 天上的東西：火山灰雲和火山口的噴發。和遠景一樣跟著鏡頭走，釘在圖上的位置。 */
export interface Aloft { readonly piece: 'cloud' | 'fountain'; /** 對準圖上的哪裡（0～1，y 從上往下）：雲是正中央，噴發是底部。 */ readonly at: readonly [number, number]; /** 多寬，正切。 */ readonly wide: number; readonly flip?: true; /** 雲往左飄多快。 */ readonly drift?: number; /** 多濃。 */ readonly thick?: number }
export function aloft(air: Air, look: ShaderMaterial['uniforms'], items: readonly Aloft[]): Mesh<PlaneGeometry, ShaderMaterial>[] {
  return items.map(({ piece, at, wide, flip, drift = 0, thick = 1 }, i) => {
    const { u, v, w, h, ratio } = pieces[piece], [x, y] = toward(...at), jet = piece === 'fountain', far = 190;
    const mesh = new Mesh(new PlaneGeometry(1, 1, 1, 1), new ShaderMaterial({
      uniforms: { ...air.uniforms, ...look, box: { value: [u, v, w, h] }, spot: { value: [x, y, wide, jet ? wide * .72 : wide / ratio * .72] }, drift: { value: drift }, thick: { value: thick } }, ...cutout,
      vertexShader: `
        uniform vec4 spot; uniform float drift, flow, erupt, time; varying vec2 vUv;
        void main() {
          vUv = uv${flip ? ' * vec2(-1., 1.) + vec2(1., 0.)' : ''};
          vec2 way = spot.xy + ${jet
            ? 'vec2(position.x * (.55 + 1.2 * erupt) * (1. + .03 * sin(time * 5.1)), (position.y + .5) * erupt * (1. + .045 * sin(time * 3.3) + .025 * sin(time * 7.9)) - .03) * spot.zw'
            : 'position.xy * spot.zw + vec2(-mod(flow * drift + .35, .7) + .35, 0.) * step(.0001, drift)'};
          gl_Position = projectionMatrix * modelViewMatrix * vec4(way * ${far.toFixed(1)}, -${far.toFixed(1)}, 1.); gl_Position.z = gl_Position.w;
        }`,
      fragmentShader: `
        uniform sampler2D rocks, brush; uniform vec4 box; uniform vec3 ember, haze; uniform float ash, erupt, flow, flash, thick, drift, time; varying vec2 vUv; ${toned}
        void main() {
          ${jet ? `
          // 往上衝的紋路；邊緣跟著抖
          float n = texture2D(brush, vec2(vUv.x * .9, vUv.y * .7 - flow * .16)).r - .5;
          // 原圖的水柱很高，會躲到血條後面：柱身縮短，只留底下的飛濺和上面張開的弧
          float tall = vUv.y < .10 ? vUv.y * 1.3 : vUv.y < .20 ? mix(.13, .40, (vUv.y - .10) / .10) : mix(.40, 1., (vUv.y - .20) / .80);
          vec2 q = clamp(vec2(vUv.x, tall) + vec2(n * .030 * vUv.y, n * .02), .002, .998); vec4 t = texture2D(rocks, box.xy + q * box.zw);
          float a = t.a * smoothstep(.02, .10, erupt); vec3 c = t.rgb * heat * (1. + .25 * (texture2D(brush, vec2(vUv.x * 2., vUv.y * 1.3 - flow * .34)).b - .5));`
          : `
          float n = texture2D(brush, vUv * vec2(1.4, .8) + flow * .006).r - .5; vec4 t = texture2D(rocks, box.xy + clamp(vUv + n * .018, .002, .998) * box.zw);
          float side = drift > 0. ? smoothstep(.0, .12, vUv.x) * smoothstep(1., .88, vUv.x) : 1., a = t.a * ash * thick * side;
          vec3 s = sqrt(t.rgb), c = toned(t.rgb); c = mix(c, mix(c * 1.1, ember, .72), smoothstep(.12, .42, s.r - s.b)); c = mix(c, haze, .12);`}
          if (a < .004) discard;
          gl_FragColor = vec4(c * (1. + flash * .3), 1.);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb, 1.) * a;
        }`,
    }));
    mesh.renderOrder = -9.8 + i * .01; mesh.frustumCulled = false;
    return mesh;
  });
}

/** 地面：把畫好的岩地照鏡位投影到真正的平面上，鏡頭移動時遠近仍然對。裂縫的光、影子另外加上去。 */
export function ground(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(new PlaneGeometry(120, 26.4), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, depthWrite: true,
    vertexShader: 'varying vec3 vAt; varying float vFar; void main() { vec4 at = modelMatrix * vec4(position, 1.); vAt = at.xyz; vec4 view = viewMatrix * at; vFar = -view.z; gl_Position = projectionMatrix * view; }',
    fragmentShader: `
      ${placed} ${toned} ${airy} uniform sampler2D brush, prints; uniform vec3 shadeTint, rim, ember; uniform float seam, halo, shadow, time, flow, eclipse, flash; varying vec3 vAt; varying float vFar;
      void main() {
        // 定稿的鏡位看過去是圖上的哪裡；太靠近鏡頭的地方圖上沒有，停在最下緣
        float away = max(${camera.toFixed(1)} - vAt.z, 4.6); vec2 way = vec2(vAt.x, -${eye.toFixed(1)}) / away, at = placed(way);
        at.y = clamp(at.y, .004, ${(brink - .006).toFixed(4)});
        vec3 raw = texture2D(plate, at).rgb, rock = raw; float hot = molten(raw);
        vec2 p = vAt.xz; vec4 near = texture2D(brush, p * vec2(.062, .085)), mark = texture2D(prints, clamp(vec2(p.x + 40., p.y + 20.) / vec2(80., 32.), 0., 1.));
        vec3 c = toned(raw);
        c = mix(c, c * mix(shadeTint, vec3(1.), .34), mark.r * (.25 + shadow) * (1. - hot));
        // 裂縫裡的光：一明一暗，從首領腳下往外走
        float beat = .5 + .5 * sin(time * 1.5 - length(p - vec2(3.4, -3.4)) * .7), glow = seam * (.86 + .20 * beat);
        c = mix(c, raw * glow * mix(vec3(1., .72, .55), vec3(1.), clamp(glow, 0., 1.)), hot);
        c += ember * spill(at) * halo * (1. - hot) * (.55 + .30 * beat);
        // 黑曜岩的反光：順著暗的地方慢慢滑過去
        float glass = smoothstep(.36, .24, dot(sqrt(raw), vec3(.3, .59, .11))); c += vec3(.55, .50, .95) * glass * smoothstep(.55, .63, texture2D(brush, vec2(p.x * .10 - flow * .004, p.y * .05)).g) * .16;
        // 日蝕的光映在正前方的地上
        vec3 toward = vAt - cameraPosition; float aside = (toward.x / -toward.z - sunAt.x) / (.07 + .05 * near.r); c += rim * exp(-aside * aside) * .10 * smoothstep(.55, 1., eclipse);
        gl_FragColor = vec4(mix(airy(c, vFar * .62), c, hot) * (1. + flash * .22), 1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = 1.2;
  mesh.frustumCulled = false;
  mesh.renderOrder = -5;
  return mesh;
}

/** 貼著地的熱氣：[遠近, 下緣, 高, 濃度, 往旁邊飄多快]。 */
const banks = [[-9.0, -.3, 1.5, .9, .014], [-5.6, -.3, 1.0, .45, -.012]] as const;
export function mists(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial>[] {
  return banks.map(([z, low, tall, thick, speed], i) => {
    const mesh = new Mesh(new PlaneGeometry(70, tall), new ShaderMaterial({
      uniforms: { ...air.uniforms, ...look, thick: { value: thick }, speed: { value: speed } }, ...cutout, side: DoubleSide,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `
        uniform sampler2D brush; uniform vec3 mistTint; uniform float mist, thick, speed, flow; varying vec2 vUv;
        void main() {
          float puff = texture2D(brush, vec2(vUv.x * 1.7 + flow * speed, vUv.y * .10 + ${(i * .31).toFixed(2)})).r * .65 + texture2D(brush, vec2(vUv.x * 4.3 - flow * speed * .6, vUv.y * .20 + .5)).r * .35;
          float top = smoothstep(0., .30, vUv.y) * smoothstep(.35 + puff * .9, .10 + puff * .55, vUv.y), a = clamp(top * mist * thick * (.35 + 1.1 * smoothstep(.36, .66, puff)), 0., .8);
          if (a < .004) discard;
          gl_FragColor = vec4(mistTint, 1.);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb, 1.) * a;
        }`,
    }));
    mesh.position.set(0, low + tall / 2, z); mesh.renderOrder = [-3.5, -2.5][i]!; mesh.frustumCulled = false;
    return mesh;
  });
}
