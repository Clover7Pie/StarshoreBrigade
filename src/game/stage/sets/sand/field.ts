import { DoubleSide, MathUtils, Mesh, MirroredRepeatWrapping, type PerspectiveCamera, PlaneGeometry, ShaderMaterial, type Texture, Vector3 } from 'three';
import { type Air, airy } from '../../air';
import { cutout } from './cards';
import { toned } from './moods';

/** 日蝕在正前方的方向和大小：[往右偏多少, 往上多少, 半徑]（都是正切）。在神殿斜牆和尾針中間的空天。 */
export const sunAt = new Vector3(.030, .072, .031);
/** 鏡頭往下看幾弧度。 */
const pitch = -Math.atan(.0948);
/** 最窄的手機，「下一招」牌會伸到主將身邊，整個蓋住日蝕；手牌排成三排時場景還會往上移，血條底下看不到天。這兩種都把日蝕縮小，掛到首領名字右邊、血條上面那一條天空。 */
const perch = { x: .13, y: .046, size: .5, narrow: 760 };
export function lower(sun: Vector3, { projectionMatrix: { elements: p } }: PerspectiveCamera) {
  // 畫面上從上緣往下 share 的地方，在正前方往上多少
  const up = (share: number) => Math.tan(Math.atan((1 - 2 * share + p[9]!) / p[5]!) + pitch), moved = innerWidth < perch.narrow ? 1 : MathUtils.clamp((sunAt.y - up(.20) - .02) / .04, 0, 1);
  sun.set(MathUtils.lerp(sunAt.x, perch.x / p[0]!, moved), MathUtils.lerp(Math.min(sunAt.y, up(.20)), up(perch.y), moved), sunAt.z * MathUtils.lerp(1, perch.size, moved));
}
/** 遺跡那張圖怎麼對到鏡頭：每單位正切是圖高的幾倍、石板邊緣在圖的多高（從下往上 0～1）、正中央在圖的多寬。鏡位的眼睛高 1.7 公尺。 */
const scale = 1 / (.00087 * 941), brink = 1 - 594 / 941, middle = .54, aspect = 1672 / 941, eye = 1.7, camera = 14;
/** 遠景壓矮多少：血條佔掉畫面上緣，壓過以後柱頭和沙瀑的上緣才露得出來。再高的天空壓得少一點。地面反過來拉長一點，圖的下緣才不會露出來。 */
const squash = .72, fold = .49, stretch = 1.12;
/** 石板廣場到哪裡為止（z）：後面就是沙堆和神殿。 */
export const edgeZ = -9.4;
const edge = eye / (camera - edgeZ), f = (value: number, digits = 4) => value.toFixed(digits);

const placed = `
  uniform sampler2D plate, mask; uniform vec3 sunAt;
  vec2 placed(vec2 way) { float up = way.y + ${f(edge)}, high = up * ${f(scale / squash)}; return vec2(${f(middle)} + way.x * ${f(scale / aspect)}, ${f(brink)} + (up < 0. ? up * ${f(scale / stretch)} : high < ${f(fold)} ? high : ${f(fold)} + (high - ${f(fold)}) * .62)); }`;

/** 遠景：天空、神殿、沙瀑、金字塔和崖壁，一大片跟著鏡頭走。日蝕也畫在這裡，會被神殿和崖壁擋住。 */
export function vista(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  for (const map of [look.plate!.value, look.mask!.value] as Texture[]) map.wrapS = map.wrapT = MirroredRepeatWrapping;
  const far = 200, mesh = new Mesh(new PlaneGeometry(1400, 500), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look },
    vertexShader: `varying vec2 vWay; void main() { vWay = position.xy / ${f(far, 1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -${f(far, 1)}, 1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      ${placed} ${toned} uniform sampler2D brush; uniform vec3 veilTint, rim; uniform float glow, veil, eclipse, flash, flow, time; varying vec2 vWay;
      void main() {
        // 石板邊緣以下用邊上那一列補滿，鏡頭移動時看不到地面的尾端
        vec2 at = placed(vec2(vWay.x, max(vWay.y, -${f(edge)} + .002))); vec3 raw = texture2D(plate, at).rgb, area = texture2D(mask, at).rgb;
        float high = clamp((.468 - (vWay.y + ${f(edge)}) * ${f(scale)}) / .425, 0., 1.); vec3 heaven = skied(raw, high), c = toned(raw);
        // 沙瀑：順著往下流的亮紋和暗紋，兩層速度不同，才有一直倒下來的感覺
        float slant = at.x + (at.y - ${f(brink)}) * .16, line = texture2D(brush, vec2(slant * 26., at.y * 1.1 + flow * .075)).r * .55 + texture2D(brush, vec2(slant * 61., at.y * 2.3 + flow * .14)).r * .45;
        vec3 pour = poured(raw) * (.80 + .52 * smoothstep(.34, .66, line)) + vec3(.34, .22, .05) * smoothstep(.56, .70, line) * fall;
        c = mix(c, pour, area.g * .92);
        // 沙瀑的光照在旁邊的石頭上，明暗跟著沙一起晃
        c += (1. - c) * vec3(1., .52, .10) * area.b * glow * (1. - area.g) * (.82 + .30 * texture2D(brush, vec2(at.x * 1.4, flow * .03)).r);
        // 沙暴：沙塵一團一團從右邊湧過來，把崖壁和神殿蓋掉
        float drift = texture2D(brush, vec2(at.x * 1.3 + flow * .030, at.y * 2.2 - flow * .004)).r * .6 + texture2D(brush, vec2(at.x * 3.1 + flow * .055, at.y * 4.5)).r * .4;
        float dust = veil * clamp(.34 + 1.5 * (drift - .36) + .45 * smoothstep(.60, 1., high), 0., .92); c = mix(c, veilTint, dust * (1. - .55 * area.g)); heaven = mix(heaven, veilTint, dust);
        // 日蝕：黑色的圓盤，外面一圈光暈和一道細光環。畫在天上，石頭擋得住
        vec2 off = vWay - sunAt.xy; vec2 p = off / sunAt.z; float r = length(p), w = fwidth(r) * 1.2, seen = smoothstep(0., .10, eclipse);
        if (eclipse > 0.) {
          float shift = 2.15 * (1. - eclipse), bite = length(p - vec2(.74, .67) * shift), total = smoothstep(.72, 1., eclipse), disc = smoothstep(1. + w, 1. - w, r), moon = smoothstep(1.03 - w, 1.03 + w, bite);
          float angle = atan(p.y, p.x), beam = textureLod(brush, vec2(angle * .1592 * 3., .37 + time * .006), 1.).r * .6 + textureLod(brush, vec2(angle * .1592 * 8., .81 - time * .009), 1.).r * .4;
          vec3 white = vec3(1., .93, .74), gold = vec3(1., .70, .30), ring = mix(gold * .5, mix(white, gold, smoothstep(1., 1.9, r)), total) * exp(-max(r - 1., 0.) * mix(2., 1.1 + 2.0 * (1. - beam), total));
          heaven += seen * ring * 1.05 + seen * vec3(.62, .30, .62) * .30 * total * exp(-max(r - 1., 0.) * .34);
          heaven = mix(heaven, mix(white, gold, .3) * 1.06, disc * moon * seen);
          heaven = mix(heaven, mix(heaven, vec3(.012, .006, .040), mix(.45, 1., total)), disc * (1. - moon) * seen);
          heaven += total * seen * (white * smoothstep(.17, .0, abs(r - 1.05)) * 1.15 + gold * smoothstep(.055 + w, .0, abs(r - 1.52)) * .8);
          c += rim * total * seen * exp(-max(r - 1., 0.) * .9) * .16;
        }
        c = mix(c, heaven, area.r);
        gl_FragColor = vec4(c * (1. + flash * .25), 1.);
        #include <colorspace_fragment>
      }`,
    depthWrite: false,
  }));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

/** 石板廣場：把畫好的地面照鏡位投影到真正的平面上，鏡頭移動時遠近仍然對。沙瀑的光、影子和掃過去的沙另外加上去。 */
export function court(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(new PlaneGeometry(120, 26.4), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, depthWrite: true,
    vertexShader: 'varying vec3 vAt; varying float vFar; void main() { vec4 at = modelMatrix * vec4(position, 1.); vAt = at.xyz; vec4 view = viewMatrix * at; vFar = -view.z; gl_Position = projectionMatrix * view; }',
    fragmentShader: `
      ${placed} ${toned} ${airy} uniform sampler2D brush, prints; uniform vec3 shadeTint, rim, veilTint, mistTint; uniform float shadow, veil, gust, glow, flow, eclipse, flash; varying vec3 vAt; varying float vFar;
      void main() {
        // 定稿的鏡位看過去是圖上的哪裡；太靠近鏡頭的地方圖上沒有，停在最下緣
        float away = max(${f(camera, 1)} - vAt.z, 4.6); vec2 way = vec2(vAt.x, -${f(eye, 1)}) / away, at = placed(way);
        at.y = clamp(at.y, .004, ${f(brink - .004)});
        vec2 p = vAt.xz; vec3 raw = texture2D(plate, at).rgb, s = sqrt(raw), c = toned(raw); float sandy = smoothstep(.20, .42, s.g - s.b);
        vec4 mark = texture2D(prints, clamp(vec2(p.x + 40., p.y + 20.) / vec2(80., 32.), 0., 1.));
        c = mix(c, c * mix(shadeTint, vec3(1.), .34), mark.r * (.25 + shadow));
        // 沙瀑的光映在前面的石板上，隨著沙晃動
        c += vec3(1., .50, .10) * glow * .55 * smoothstep(9., 1., abs(p.x + 4.6)) * smoothstep(-2.5, -9.4, p.y) * (.7 + .6 * texture2D(brush, vec2(p.x * .10, p.y * .10 + flow * .03)).r);
        // 石板上的薄沙一直往左溜，風大時整片掃過去
        float sweep = texture2D(brush, vec2(p.x * .045 + flow * .060, p.y * .16)).r * .6 + texture2D(brush, vec2(p.x * .12 + flow * .115, p.y * .34)).r * .4;
        c = mix(c, mistTint, (.16 + gust * .46) * smoothstep(.50, .68, sweep) * (1. - .5 * sandy)); c = mix(c, veilTint, veil * .20);
        // 日蝕的光映在正前方的石板上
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

/** 貼著地的沙塵：[遠近, 下緣, 高, 濃度, 往旁邊飄多快]。 */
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
