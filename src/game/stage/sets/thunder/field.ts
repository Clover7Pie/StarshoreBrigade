import { DoubleSide, MathUtils, Mesh, MirroredRepeatWrapping, type PerspectiveCamera, PlaneGeometry, ShaderMaterial, type Texture, Vector3 } from 'three';
import { type Air, airy } from '../../air';
import { cutout } from './cards';
import { toned } from './moods';

/** 日蝕在正前方的方向和大小：[往右偏多少, 往上多少, 半徑]（都是正切）。在吊橋右邊的空天，離天鵬的喙有一段距離。 */
export const sunAt = new Vector3(-.008, .072, .030);
/** 鏡頭往下看幾弧度。 */
const pitch = -Math.atan(.0948);
/** 最窄的手機，「下一招」牌會伸到主將身邊，整個蓋住日蝕；手牌排成三排時場景還會往上移，血條底下看不到天。這兩種都把日蝕縮小，掛到首領名字右邊、血條上面那一條天空。 */
const perch = { x: .13, y: .046, size: .5, narrow: 760 };
export function lower(sun: Vector3, { projectionMatrix: { elements: p } }: PerspectiveCamera) {
  // 畫面上從上緣往下 share 的地方，在正前方往上多少
  const up = (share: number) => Math.tan(Math.atan((1 - 2 * share + p[9]!) / p[5]!) + pitch), moved = innerWidth < perch.narrow ? 1 : MathUtils.clamp((sunAt.y - up(.20) - .02) / .04, 0, 1);
  sun.set(MathUtils.lerp(sunAt.x, perch.x / p[0]!, moved), MathUtils.lerp(Math.min(sunAt.y, up(.285)), up(perch.y), moved), sunAt.z * MathUtils.lerp(1, perch.size, moved));
}
/** 主景圖怎麼對到鏡頭：每單位正切是圖高的幾倍、岩台邊緣在圖的多高（從下往上 0～1）、正中央在圖的多寬。鏡位的眼睛高 1.7 公尺。 */
const scale = 1 / (.00087 * 941), brink = 1 - 634 / 941, middle = .5, aspect = 1670 / 941, eye = 1.7, camera = 14;
/** 遠景壓矮多少：血條佔掉畫面上緣，壓過以後山尖和雷才露得出來。再高的天空壓得少一點。地面反過來拉長一點，圖的下緣才不會露出來。 */
const squash = .74, fold = .52, stretch = 1.12;
/** 岩台到哪裡為止（z）：後面就是雲海。 */
export const edgeZ = -9.4;
const edge = eye / (camera - edgeZ), f = (value: number, digits = 4) => value.toFixed(digits);

/** 遠方的雷打在哪裡：圖上的位置，和原圖那一道比起來的橫、直倍率（負的是翻面）。第一道就是原圖那道，打在山尖上。 */
export const bolts = [[.2467, .727, 1, 1], [.590, .502, -.62, 1.2], [.071, .734, .5, .82], [.949, .411, .7, 1.35]] as const;
const placed = `
  uniform sampler2D plate, mask; uniform vec3 sunAt; uniform vec4 zap;
  vec2 placed(vec2 way) { float up = way.y + ${f(edge)}, high = up * ${f(scale / squash)}; return vec2(${f(middle)} + way.x * ${f(scale / aspect)}, ${f(brink)} + (up < 0. ? up * ${f(scale / stretch)} : high < ${f(fold)} ? high : ${f(fold)} + (high - ${f(fold)}) * .62)); }`;

/** 遠景：天空、尖峰、吊橋和雲海，一大片跟著鏡頭走。日蝕和遠方的雷也畫在這裡，會被山擋住。 */
export function vista(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  for (const map of [look.plate!.value, look.mask!.value] as Texture[]) map.wrapS = map.wrapT = MirroredRepeatWrapping;
  const far = 200, mesh = new Mesh(new PlaneGeometry(1400, 500), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look },
    vertexShader: `varying vec2 vWay; void main() { vWay = position.xy / ${f(far, 1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -${f(far, 1)}, 1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      ${placed} ${toned} uniform sampler2D brush; uniform vec3 veilTint, rim; uniform float veil, gust, eclipse, flash, flow, time; varying vec2 vWay;
      void main() {
        // 岩台邊緣以下用邊上那一列補滿，鏡頭移動時看不到地面的尾端
        vec2 at = placed(vec2(vWay.x, max(vWay.y, -${f(edge)} + .002)));
        // 吊橋兩頭綁著，中間上下晃，垂下來的紅布跟著飄
        float hang = smoothstep(.274, .325, at.x) * smoothstep(.414, .365, at.x) * smoothstep(.452, .475, at.y) * smoothstep(.572, .545, at.y), low = smoothstep(.54, .47, at.y);
        at += hang * (.5 + gust) * vec2(.0030 * low * sin(flow * 2.3 + at.x * 60.), .0068 * sin(flow * 1.15 + at.x * 16.) + .0022 * sin(flow * 2.7 + at.x * 44.));
        vec3 raw = texture2D(plate, at).rgb, area = texture2D(mask, at).rgb;
        // 雲慢慢往左流：兩份錯開的圖輪流淡入淡出，流不完也不會跳。越靠近雲海流得越快，左邊的崖頂不動
        float a = fract(flow * .022), b = fract(flow * .022 + .5), run = (.020 + .030 * smoothstep(.62, .34, at.y)) * smoothstep(.12, .22, at.x);
        vec2 wayA = at + vec2((a - .5) * run, 0.), wayB = at + vec2((b - .5) * run, 0.);
        vec3 drift = mix(mix(raw, texture2D(plate, wayA).rgb, texture2D(mask, wayA).r), mix(raw, texture2D(plate, wayB).rgb, texture2D(mask, wayB).r), abs(a - .5) * 2.);
        vec3 c = toned(mix(raw, drift, area.r));
        // 雨霧
        float fog = texture2D(brush, vec2(at.x * 1.2 + flow * .020, at.y * 2.0)).r * .6 + texture2D(brush, vec2(at.x * 2.7 + flow * .034, at.y * 3.6)).r * .4;
        c = mix(c, veilTint, veil * clamp(.4 + 1.6 * (fog - .4), 0., .9));
        // 日蝕：黑色的圓盤，外面一圈光暈和一道細光環。畫在天上，山擋得住
        vec2 off = vWay - sunAt.xy; vec2 p = off / sunAt.z; float r = length(p), w = fwidth(r) * 1.2, seen = smoothstep(0., .10, eclipse);
        if (eclipse > 0.) {
          float shift = 2.15 * (1. - eclipse), bite = length(p - vec2(.74, .67) * shift), total = smoothstep(.72, 1., eclipse), disc = smoothstep(1. + w, 1. - w, r), moon = smoothstep(1.03 - w, 1.03 + w, bite);
          float angle = atan(p.y, p.x), beam = textureLod(brush, vec2(angle * .1592 * 3., .37 + time * .006), 1.).r * .6 + textureLod(brush, vec2(angle * .1592 * 8., .81 - time * .009), 1.).r * .4;
          vec3 white = vec3(1., .96, .92), gold = vec3(1., .74, .62), ring = mix(gold * .5, mix(white, gold, smoothstep(1., 1.9, r)), total) * exp(-max(r - 1., 0.) * mix(2., 1.1 + 2.0 * (1. - beam), total)), heaven = c;
          heaven += seen * ring * 1.05 + seen * vec3(.52, .30, .72) * .30 * total * exp(-max(r - 1., 0.) * .34);
          heaven = mix(heaven, mix(white, gold, .3) * 1.06, disc * moon * seen);
          heaven = mix(heaven, mix(heaven, vec3(.012, .006, .040), mix(.45, 1., total)), disc * (1. - moon) * seen);
          heaven += total * seen * (white * smoothstep(.17, .0, abs(r - 1.05)) * 1.15 + gold * smoothstep(.055 + w, .0, abs(r - 1.52)) * .8);
          c = mix(c + rim * total * seen * exp(-max(r - 1., 0.) * .9) * .16, heaven, area.r);
        }
        // 遠方的雷：只照亮自己旁邊的雲，不會整個畫面一起閃
        ${bolts.map(([x, y, sx, sy], i) => `if (zap[${i}] > .004) { vec2 q = vec2(.2467, .727) + (at - vec2(${f(x)}, ${f(y)})) / vec2(${f(sx, 3)}, ${f(sy, 3)}); if (q.x > .10 && q.x < .50 && q.y < 1.04) { vec3 m = texture2D(mask, q).rgb; float top = smoothstep(1.03, .93, q.y), sky = ${i ? 'area.r' : 'max(area.r, .7)'}; c += (1. - min(c, 1.)) * vec3(.62, .55, 1.) * m.b * zap[${i}] * .8 * top * mix(.35, 1., sky); c = mix(c, vec3(1., .97, 1.) * 1.1, min(m.g * 1.5 * smoothstep(.10, .5, zap[${i}]), 1.) * top * sky); } }`).join('\n        ')}
        gl_FragColor = vec4(c * (1. + flash * .25), 1.);
        #include <colorspace_fragment>
      }`,
    depthWrite: false,
  }));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

/** 岩台：把畫好的地面照鏡位投影到真正的平面上，鏡頭移動時遠近仍然對。雨打出來的水光、影子和吹過去的霧另外加。 */
export function deck(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(new PlaneGeometry(120, 26.4), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, depthWrite: true,
    vertexShader: 'varying vec3 vAt; varying float vFar; void main() { vec4 at = modelMatrix * vec4(position, 1.); vAt = at.xyz; vec4 view = viewMatrix * at; vFar = -view.z; gl_Position = projectionMatrix * view; }',
    fragmentShader: `
      ${placed} ${toned} ${airy} uniform sampler2D brush, prints; uniform vec3 shadeTint, rim, veilTint, mistTint; uniform float shadow, veil, gust, rain, flow, time, eclipse, flash; varying vec3 vAt; varying float vFar;
      void main() {
        // 定稿的鏡位看過去是圖上的哪裡；太靠近鏡頭的地方圖上沒有，停在最下緣
        float away = max(${f(camera, 1)} - vAt.z, 4.6); vec2 way = vec2(vAt.x, -${f(eye, 1)}) / away, at = placed(way);
        at.y = clamp(at.y, .004, ${f(brink - .004)});
        vec2 p = vAt.xz; vec3 raw = texture2D(plate, at).rgb, c = toned(raw);
        vec4 mark = texture2D(prints, clamp(vec2(p.x + 40., p.y + 20.) / vec2(80., 32.), 0., 1.));
        c = mix(c, c * mix(shadeTint, vec3(1.), .34), mark.r * (.25 + shadow));
        // 雨水在岩面上的反光，一塊一塊慢慢晃
        float wet = texture2D(brush, vec2(p.x * .05, p.y * .22 + flow * .02)).r * .6 + texture2D(brush, vec2(p.x * .13 - flow * .015, p.y * .5)).r * .4;
        c += light * .20 * rain * smoothstep(.54, .70, wet);
        // 雨點落在地上的小圈
        vec2 cell = floor(p * vec2(1.7, 1.1)), in_ = fract(p * vec2(1.7, 1.1)) - .5; float dice = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5), beat = fract(time * .9 + dice), wide = length(in_ - (dice - .5) * .4);
        c += light * .34 * rain * step(dice, .55) * smoothstep(.05, .0, abs(wide - beat * .34)) * (1. - beat) * smoothstep(-9., -3., p.y);
        // 雷打在山尖時，左邊的岩面跟著亮一下
        c += vec3(.50, .42, 1.) * zap.x * .16 * exp(-pow((way.x + .26) / .07, 2.)) * smoothstep(.45, .65, wet + .15);
        // 薄霧順著風往左溜
        float sweep = texture2D(brush, vec2(p.x * .045 + flow * .050, p.y * .16)).r * .6 + texture2D(brush, vec2(p.x * .12 + flow * .090, p.y * .34)).r * .4;
        c = mix(c, mistTint, (.08 + gust * .20) * smoothstep(.52, .70, sweep)); c = mix(c, veilTint, veil * .20);
        // 日蝕的光映在正前方的岩面上
        vec3 toward = vAt - cameraPosition; float aside = (toward.x / -toward.z - sunAt.x) / (.075 + .09 * sweep); c += rim * exp(-aside * aside) * (.05 + .06 * sweep) * smoothstep(.55, 1., eclipse);
        gl_FragColor = vec4(airy(c, vFar * .62) * (1. + flash * .22), 1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = 1.2;
  mesh.frustumCulled = false;
  mesh.renderOrder = -5;
  return mesh;
}

/** 從岩台邊湧上來的雲霧：[遠近, 下緣, 高, 濃度, 往旁邊飄多快]。 */
const banks = [[-9.0, -.3, 1.7, .9, .020], [-5.4, -.3, 1.1, .5, .034]] as const;
export function mists(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial>[] {
  return banks.map(([z, low, tall, thick, speed], i) => {
    const mesh = new Mesh(new PlaneGeometry(70, tall), new ShaderMaterial({
      uniforms: { ...air.uniforms, ...look, thick: { value: thick }, speed: { value: speed } }, ...cutout, side: DoubleSide,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `
        uniform sampler2D brush; uniform vec3 mistTint; uniform float mist, thick, speed, flow; varying vec2 vUv;
        void main() {
          float puff = texture2D(brush, vec2(vUv.x * 1.7 + flow * speed, vUv.y * .10 + ${f(i * .31, 2)})).r * .65 + texture2D(brush, vec2(vUv.x * 4.3 + flow * speed * 1.8, vUv.y * .20 + .5)).r * .35;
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
