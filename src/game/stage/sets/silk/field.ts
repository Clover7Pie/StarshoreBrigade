import { DoubleSide, MathUtils, Mesh, MirroredRepeatWrapping, type PerspectiveCamera, PlaneGeometry, ShaderMaterial, type Texture, Vector3 } from 'three';
import { type Air, airy } from '../../air';
import { cutout } from './cards';
import { toned } from './moods';

/** 主景怎麼對到鏡頭：每單位正切是幾個圖上的像素、石板邊緣在圖上的第幾列、正中央在圖上的第幾行。鏡位的眼睛高 1.7 公尺。 */
const scale = 1 / .00087, brink = 562, middle = 903, size = [1670, 941] as const, eye = 1.7, camera = 14;
/** 遠景壓矮多少：血條佔掉畫面上緣，壓過以後菌傘才露得出來。地面反過來拉長一點，圖的下緣才不會露出來。 */
const squash = .74, stretch = 1.12;
/** 石板地到哪裡為止（z）：後面就是矮石脊和菌菇。 */
export const edgeZ = -9.4;
const edge = eye / (camera - edgeZ), f = (value: number, digits = 4) => value.toFixed(digits);
/** 洞頂破口裡的日蝕在主景的哪一點（和 make-textures.mjs 的 at 相同，左右差的 14 是洞口的中心），以及它的半徑，都是像素。 */
const spot = [862, 392] as const, radius = 29;
/** 日蝕在正前方的方向和大小：[往右偏多少, 往上多少, 半徑]（都是正切）。 */
export const sunAt = new Vector3((spot[0] - middle) / scale, (brink - spot[1]) / scale - edge, radius / scale);
/** 鏡頭往下看幾弧度。 */
const pitch = -Math.atan(.0948);
/** 最窄的手機，「下一招」牌和蛛后的頭冠會把日蝕蓋住；手牌排成三排時場景還會往上移。這兩種都把日蝕縮小，往上掛到血條上面的那一段破口裡。 */
const perch = { x: .02, y: .046, size: .5, narrow: 760 };
export function lower(sun: Vector3, { projectionMatrix: { elements: p } }: PerspectiveCamera) {
  // 畫面上從上緣往下 share 的地方，在正前方往上多少
  const up = (share: number) => Math.tan(Math.atan((1 - 2 * share + p[9]!) / p[5]!) + pitch), moved = innerWidth < perch.narrow ? 1 : MathUtils.clamp((sunAt.y - up(.20) - .02) / .04, 0, 1);
  sun.set(MathUtils.lerp(sunAt.x, perch.x / p[0]!, moved), MathUtils.lerp(Math.min(sunAt.y, up(.20)), up(perch.y), moved), sunAt.z * MathUtils.lerp(1, perch.size, moved));
}

/** `spotted` 把方向換成畫面上的像素位置，`plated` 再換成主景的取樣位置（遠景有壓矮）。 */
const placed = `
  uniform sampler2D plate, mask; uniform vec3 sunAt;
  vec2 spotted(vec2 way) { return vec2(${f(middle, 1)} + way.x * ${f(scale)}, ${f(brink, 1)} - (way.y + ${f(edge)}) * ${f(scale)}); }
  vec2 plated(vec2 at) { float up = ${f(brink, 1)} - at.y; return vec2(at.x / ${f(size[0], 1)}, 1. - (${f(brink, 1)} - (up < 0. ? up * ${f(1 / stretch)} : up * ${f(1 / squash)})) / ${f(size[1], 1)}); }`;

/** 遠景：洞頂、菌菇、蛛網和亮霧，一大片跟著鏡頭走。洞頂的破口和日蝕也畫在這裡，會被菌菇擋住。 */
export function vista(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  for (const map of [look.plate!.value, look.mask!.value] as Texture[]) map.wrapS = map.wrapT = MirroredRepeatWrapping;
  const far = 200, mesh = new Mesh(new PlaneGeometry(1400, 500), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look },
    vertexShader: `varying vec2 vWay; void main() { vWay = position.xy / ${f(far, 1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -${f(far, 1)}, 1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      ${placed} ${toned} uniform sampler2D brush; uniform vec3 rim, thread; uniform float webs, eclipse, open, flash, flow, time, swing; varying vec2 vWay;
      // 新長出來的網：拿圖上那張網翻面、縮放。at 是網的中心，many 是長好多少，從中心往外長
      float web(vec2 p, vec2 at, vec2 big, float many) {
        vec2 off = (p - at) / big; off.x += swing * 2.6 * sin(time * .7 + at.x + off.y * .02) * smoothstep(-90., 60., off.y);
        vec2 from = vec2(955., 274.) + off; if (many <= 0. || abs(from.x - 938.) > 174. || from.y < 194. || from.y > 418.) return 0.;
        return texture2D(mask, plated(from)).r * smoothstep(many * 260., many * 260. - 60., length(off));
      }
      void main() {
        // 石板邊緣以下用邊上那一列補滿，鏡頭移動時看不到地面的尾端
        vec2 p = spotted(vec2(vWay.x, max(vWay.y, -${f(edge)} + .002))), at = plated(p); vec3 raw = texture2D(plate, at).rgb, c = toned(raw);
        float shine = lush, green = smoothstep(.0, .10, sqrt(raw.g) - sqrt(raw.r));
        // 左邊三朵大菌菇壓暗一點，角色的臉站在前面才看得清楚
        c *= 1. - .22 * green * smoothstep(900., 640., p.x);
        c *= mix(1., breathe(p.x * .012, time), shine);
        // 右邊的亮霧慢慢流動
        float drift = texture2D(brush, vec2(p.x * .0011 + flow * .006, p.y * .0024)).r * .6 + texture2D(brush, vec2(p.x * .0027 - flow * .009, p.y * .0052)).r * .4;
        c *= 1. + (drift - .5) * .34 * green * smoothstep(940., 1060., p.x);
        float net = max(max(web(p, vec2(470., 316.), vec2(.80, .72), clamp(webs, 0., 1.)), web(p, vec2(1200., 330.), vec2(-.95, .90), clamp(webs - .6, 0., 1.))), web(p, vec2(1430., 306.), vec2(.70, .80), clamp(webs - 2., 0., 1.)));
        c = mix(c, thread, net * .85);
        // 露珠輪流閃一下
        for (int i = 0; i < 3; i++) { vec2 d = p - (i == 0 ? vec2(786., 428.) : i == 1 ? vec2(710., 454.) : vec2(441., 503.)); float wink = pow(max(0., sin(time * .9 + float(i) * 2.1)), 12.); c += vec3(.95, 1., .92) * wink * (exp(-abs(d.x) * .9 - abs(d.y) * .13) + exp(-abs(d.y) * .9 - abs(d.x) * .13)) * .8; }
        if (open > 0.) {
          // 洞頂的破口。deep 是離破口邊緣幾個像素，正的是洞裡（貼圖讀進來是線性的，先換回存檔時的數字）；open 變大時從中間往外裂開
          vec2 m = vec2(p.x / ${f(size[0], 1)}, 1. - p.y / ${f(size[1], 1)}); float far = texture2D(mask, m).b, deep = ((far < .0031308 ? far * 12.92 : 1.055 * pow(far, .41667) - .055) * 255. - 128.) / 127. * 110. - (1. - open) * 105.;
          float front = p.y > 260. ? texture2D(mask, at).g : 0., soft = fwidth(deep) * .8 + .3; vec3 old = c;
          vec2 q = (vWay - sunAt.xy) / sunAt.z; float r = length(q), w = fwidth(r) * 1.2, total = smoothstep(.72, 1., eclipse), high = clamp(p.y / 430., 0., 1.);
          vec3 day = mix(vec3(.12, .42, .72), vec3(.62, .86, .92), high), night = mix(vec3(.010, .006, .070), vec3(.17, .055, .30), high), heaven = mix(day, night, eclipse);
          vec2 cell = floor(p / 13.), in13 = fract(p / 13.) - .5; float dice = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
          heaven += eclipse * step(.80, dice) * smoothstep(.13, .02, length(in13 - (vec2(fract(dice * 57.), fract(dice * 91.)) - .5) * .7)) * (.5 + .5 * sin(time * 1.4 + dice * 90.));
          vec3 white = vec3(1., .95, .90), blush = vec3(1., .62, .86);
          float shift = 2.15 * (1. - eclipse), bite = length(q - vec2(.74, .67) * shift), disc = smoothstep(1. + w, 1. - w, r), moon = smoothstep(1.03 - w, 1.03 + w, bite);
          heaven += mix(white * .5, mix(white, blush, smoothstep(1., 1.9, r)), total) * exp(-max(r - 1., 0.) * mix(1.3, 1.7, total)) * .95;
          heaven = mix(heaven, white * 1.04, disc * moon); heaven = mix(heaven, mix(heaven, vec3(.010, .004, .030), total), disc * (1. - moon));
          heaven += total * (white * smoothstep(.17, .0, abs(r - 1.05)) * 1.1 + blush * smoothstep(.06 + w, .0, abs(r - 1.50)) * .8);
          // 光從破口照下來：破口外圍的光暈，和往下散開的光柱
          c += (1. - c) * mix(vec3(.70, .80, .72), vec3(.62, .40, .86), eclipse) * smoothstep(-70., 0., deep) * .30 * open;
          float beam = smoothstep(1., .30, abs(p.x - 868.) / (70. + max(p.y - 380., 0.) * .5)) * smoothstep(300., 460., p.y); c += (1. - c) * mix(vec3(.66, .62, .44), vec3(.30, .36, .80), eclipse) * beam * .20 * open;
          // 石頭的斷面：亮的一圈，朝光的那邊更亮
          c = mix(c, mix(vec3(.52, .46, .44), vec3(.36, .22, .66), eclipse) * (p.x > 876. ? .72 : 1.05), smoothstep(-11. - soft, -11. + soft, deep) * min(open * 3., 1.));
          c = mix(c, heaven, smoothstep(-soft, soft, deep)); c = mix(c, old, front);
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

/** 石板地：把畫好的地面照鏡位投影到真正的平面上，鏡頭移動時遠近仍然對。菌菇的倒影和青苔跟著菌菇一起亮暗。 */
export function floor(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(new PlaneGeometry(120, 26.4), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, depthWrite: true,
    vertexShader: 'varying vec3 vAt; varying float vFar; void main() { vec4 at = modelMatrix * vec4(position, 1.); vAt = at.xyz; vec4 view = viewMatrix * at; vFar = -view.z; gl_Position = projectionMatrix * view; }',
    fragmentShader: `
      ${placed} ${toned} ${airy} uniform sampler2D brush, prints; uniform vec3 shadeTint, rim, mistTint; uniform float shadow, mist, flow, eclipse, open, flash, time; varying vec3 vAt; varying float vFar;
      void main() {
        // 定稿的鏡位看過去是圖上的哪裡；太靠近鏡頭的地方圖上沒有，停在最下緣
        float away = max(${f(camera, 1)} - vAt.z, 4.6); vec2 p = vAt.xz, at = plated(spotted(vec2(vAt.x, -${f(eye, 1)}) / away));
        at.y = clamp(at.y, .004, ${f(1 - (brink + 3) / size[1])});
        // 地上濕的地方，倒影輕輕搖
        float ripple = texture2D(brush, vec2(p.x * .10, p.y * .22 + flow * .02)).r - .5; at.x += ripple * .006 * smoothstep(1., -8., p.y);
        vec3 c = toned(texture2D(plate, at).rgb); c *= mix(1., breathe(p.x * .28, time) - .12, lush);
        vec4 mark = texture2D(prints, clamp(vec2(p.x + 40., p.y + 20.) / vec2(80., 32.), 0., 1.));
        c = mix(c, c * mix(shadeTint, vec3(1.), .34), mark.r * (.20 + shadow));
        // 貼地的薄霧一片一片慢慢流過去
        float sweep = texture2D(brush, vec2(p.x * .040 + flow * .016, p.y * .11)).r * .6 + texture2D(brush, vec2(p.x * .10 - flow * .022, p.y * .24)).r * .4;
        c = mix(c, mistTint, mist * .55 * smoothstep(.48, .72, sweep) * smoothstep(6., -6., p.y));
        // 破口的光落在正前方的石板上
        vec3 toward = vAt - cameraPosition; float aside = (toward.x / -toward.z - sunAt.x) / (.075 + .07 * sweep); c += rim * exp(-aside * aside) * (.05 + .06 * sweep) * open * smoothstep(5., -6., p.y);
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

/** 貼著地的薄霧：[遠近, 下緣, 高, 濃度, 往旁邊飄多快]。 */
const banks = [[-9.0, -.3, 1.6, .9, .010], [-5.4, -.3, 1.0, .5, .017]] as const;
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
