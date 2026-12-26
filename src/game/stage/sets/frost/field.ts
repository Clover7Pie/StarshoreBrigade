import { DoubleSide, Mesh, MirroredRepeatWrapping, type PerspectiveCamera, PlaneGeometry, ShaderMaterial, type Texture, Vector2 } from 'three';
import { type Air, airy } from '../../air';
import { cutout } from './cards';
import { toned } from './moods';

/** 日蝕在正前方的方向：往右偏多少、往上多少（都是正切）。在隊伍和首領中間的空天，九尾狐的冰冠碰不到。 */
export const sunAt = new Vector2(-.052, .046);
const sunSize = .034;
/** 日蝕的中心最高可以在畫面的哪裡（0 是上緣）：再高就躲到血條後面。鏡頭往下看幾弧度。 */
const ceiling = .178, pitch = -Math.atan(.0948);
/** 手牌排成三排的矮手機，整個場景會往上移。日蝕跟著往下讓到血條下面，其他時候留在原位。 */
export function lower(sun: Vector2, { projectionMatrix: { elements: p } }: PerspectiveCamera) {
  sun.y = Math.min(sunAt.y, Math.tan(Math.atan((1 - 2 * ceiling + p[9]!) / p[5]!) + pitch));
}
/** 雪原那張圖怎麼對到鏡頭：每單位正切是圖高的幾倍、冰面邊緣在圖的多高（從下往上 0～1）、正中央在圖的多寬。鏡位的眼睛高 1.7 公尺。 */
const scale = 1 / (.00087 * 941), brink = 1 - 557 / 941, middle = .5, aspect = 1671 / 941, eye = 1.7, camera = 14;
/** 遠景壓矮多少：血條佔掉畫面上緣，壓過以後冰瀑和極光的下緣才露得出來。再高的天空壓得少一點，星星才不會變扁。冰面反過來拉長一點，圖的下緣才不會露出來。 */
const squash = .66, fold = .355, stretch = 1.12;
/** 冰面到哪裡為止（z）：後面就是岸邊的雪和冰瀑。 */
export const edgeZ = -9.4;
const edge = eye / (camera - edgeZ), f = (value: number, digits = 4) => value.toFixed(digits);

const placed = `
  uniform sampler2D plate; uniform vec2 sunAt;
  vec2 placed(vec2 way) { float up = way.y + ${f(edge)}, high = up * ${f(scale / squash)}; return vec2(${f(middle)} + way.x * ${f(scale / aspect)}, ${f(brink)} + (up < 0. ? up * ${f(scale / stretch)} : high < ${f(fold)} ? high : ${f(fold)} + (high - ${f(fold)}) * .62)); }
  // 冰瀑只在左邊那一塊，其他地方的青綠色都是極光
  float cascade(vec2 at) { return smoothstep(.150, .175, at.x) * smoothstep(.475, .450, at.x) * smoothstep(${f(brink + .225)}, ${f(brink + .205)}, at.y); }`;

/** 遠景：極光、冰瀑、雪山和松林，一大片跟著鏡頭走。日蝕也畫在這裡。 */
export function vista(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  const map = look.plate!.value as Texture;
  map.wrapS = map.wrapT = MirroredRepeatWrapping;
  const far = 200, mesh = new Mesh(new PlaneGeometry(1400, 500), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look },
    vertexShader: `varying vec2 vWay; void main() { vWay = position.xy / ${f(far, 1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -${f(far, 1)}, 1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      ${placed} ${toned} uniform sampler2D brush; uniform vec3 veilTint; uniform float dawn, veil, eclipse, flash, flow, time; varying vec2 vWay;
      // 天上發亮的顏色（綠和紫）有多少：山、樹和雪都不算
      float lights(vec3 s) { return max(curtain(s), smoothstep(.10, .26, s.b - s.g) * smoothstep(.62, .80, s.b)); }
      void main() {
        // 冰面邊緣以下用岸邊那一列補滿，鏡頭移動時看不到地面的尾端
        vec2 at = placed(vec2(vWay.x, max(vWay.y, -${f(edge)} + .002)));
        float high = at.y - ${f(brink)}, sky = smoothstep(.235, .30, high); vec3 raw = texture2D(plate, at).rgb, s = sqrt(raw);
        // 極光像布一樣慢慢飄：左右擺、上下起伏；只搬天上的光，不動山和樹
        vec2 warp = vec2(texture2D(brush, vec2(at.x * 1.1 + flow * .006, .21)).r - .5, texture2D(brush, vec2(at.x * .8 - flow * .008, .63)).r - .5);
        vec3 moved = texture2D(plate, at + warp * vec2(.075, .060)).rgb; raw = mix(raw, moved, sky * min(1., 2. * lights(s) + .15) * smoothstep(.04, .3, lights(sqrt(moved)) + .06)); s = sqrt(raw);
        float ice = icy(s) * cascade(at), green = curtain(s) * (1. - cascade(at)); vec3 c = toned(raw, ice, green);
        // 一條一條往上的光柱，明暗慢慢移過去
        float ray = texture2D(brush, vec2(at.x * 5.5 - flow * .012, at.y * .10)).b * .6 + texture2D(brush, vec2(at.x * 13. + flow * .018, .4)).r * .4, wave = .5 + .5 * sin(at.x * 9. - flow * .35);
        c *= 1. + sky * lights(s) * (smoothstep(.36, .66, ray) * .75 - .26 + .22 * wave);
        // 冰瀑裡的光往下流，流到底下把冰面照亮
        float stream = texture2D(brush, vec2(at.x * 17., at.y * 1.6 + flow * .035)).r * .55 + texture2D(brush, vec2(at.x * 34., at.y * 3.1 + flow * .062)).r * .45;
        c += vec3(.10, .62, .66) * ice * smoothstep(.46, .66, stream) * .55 * fall;
        c += vec3(.02, .26, .30) * cascade(at) * (1. - ice) * smoothstep(.17, .02, high) * (.30 + .10 * sin(flow * .5)) * fall;
        c = mix(c, vec3(1., .48, .70), dawn * .34 * smoothstep(.42, .52, at.x) * smoothstep(.80, .66, at.x) * exp(-pow((high - .02) / .085, 2.)) * smoothstep(.27, .10, dot(raw, vec3(.33))));
        // 星星眨眼
        c += vec3(.7, .8, 1.) * smoothstep(.30, .34, high) * smoothstep(.62, .9, min(s.r, s.g)) * .8 * sin(time * 1.6 + at.x * 90.);
        // 暴風雪：雪霧一團一團從右邊湧過來，把山蓋掉
        float drift = texture2D(brush, vec2(at.x * 1.3 + flow * .030, at.y * 2.2 - flow * .004)).r * .6 + texture2D(brush, vec2(at.x * 3.1 + flow * .055, at.y * 4.5)).r * .4;
        c = mix(c, veilTint, veil * clamp(.30 + 1.5 * (drift - .36) + .35 * smoothstep(.22, .0, high), 0., .92));
        // 日蝕：黑色的圓盤，外面一圈光暈
        vec2 off = vWay - sunAt; vec2 p = off / ${f(sunSize)}; float r = length(p), w = fwidth(r) * 1.2, seen = smoothstep(0., .10, eclipse);
        if (eclipse > 0.) {
          float shift = 2.15 * (1. - eclipse), bite = length(p - vec2(.74, .67) * shift), total = smoothstep(.72, 1., eclipse), disc = smoothstep(1. + w, 1. - w, r), moon = smoothstep(1.03 - w, 1.03 + w, bite);
          float angle = atan(p.y, p.x), beam = textureLod(brush, vec2(angle * .1592 * 3., .37 + time * .006), 1.).r * .6 + textureLod(brush, vec2(angle * .1592 * 8., .81 - time * .009), 1.).r * .4;
          vec3 white = vec3(.92, .98, 1.), ring = mix(vec3(.80, .92, 1.) * .5, white, total) * exp(-max(r - 1., 0.) * mix(2., 1.0 + 2.0 * (1. - beam), total));
          c += seen * ring * 1.05 + seen * vec3(.34, .40, .95) * .34 * total * exp(-max(r - 1., 0.) * .34);
          c = mix(c, mix(white, vec3(.86, .94, 1.), .3) * 1.06, disc * moon * seen);
          c = mix(c, mix(c, vec3(.012, .012, .060), mix(.45, 1., total)), disc * (1. - moon) * seen);
          // 緊貼圓盤的亮圈和一點鑽石光，畫面再小也看得出是日蝕
          c += total * seen * white * (smoothstep(.17, .0, abs(r - 1.05)) * 1.15 + exp(-dot(p - vec2(-.70, .74), p - vec2(-.70, .74)) * 9.) * (1.1 + .15 * sin(time * 2.1)) * smoothstep(.93, 1.02, r));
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

/** 冰面：把畫好的冰照鏡位投影到真正的平面上，鏡頭移動時遠近仍然對。極光的倒影、影子和冰裡的閃光另外加上去。 */
export function lake(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(new PlaneGeometry(120, 26.4), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, depthWrite: true,
    vertexShader: 'varying vec3 vAt; varying float vFar; void main() { vec4 at = modelMatrix * vec4(position, 1.); vAt = at.xyz; vec4 view = viewMatrix * at; vFar = -view.z; gl_Position = projectionMatrix * view; }',
    fragmentShader: `
      ${placed} ${toned} ${airy} uniform sampler2D brush, prints; uniform vec3 shadeTint, rim, veilTint; uniform float shadow, veil, gust, time, flow, eclipse, flash; varying vec3 vAt; varying float vFar;
      void main() {
        // 定稿的鏡位看過去是圖上的哪裡；太靠近鏡頭的地方圖上沒有，停在最下緣
        float away = max(${f(camera, 1)} - vAt.z, 4.6); vec2 way = vec2(vAt.x, -${f(eye, 1)}) / away, at = placed(way);
        at.y = clamp(at.y, .004, ${f(brink - .004)});
        vec2 p = vAt.xz; vec3 raw = texture2D(plate, at).rgb, s = sqrt(raw);
        // 倒影跟著天上的極光晃：只搬綠色和紫色的光斑，裂紋不動
        float tint = curtain(s) + smoothstep(.16, .30, s.b - s.g) * .8; vec2 warp = vec2(texture2D(brush, vec2(at.x * 2.2 - flow * .010, at.y * 1.4 + flow * .004)).r, texture2D(brush, vec2(at.x * 2.6 + flow * .007, at.y * 1.9 + .4)).r) - .5;
        vec3 moved = texture2D(plate, at + warp * vec2(.050, .012)).rgb; raw = mix(raw, moved, clamp(tint, 0., 1.) * .8 * smoothstep(.62, .50, dot(sqrt(moved), vec3(.3, .59, .11)))); s = sqrt(raw);
        float green = curtain(s) * smoothstep(.92, .74, dot(s, vec3(.3, .59, .11))); vec3 c = toned(raw, 0., green);
        vec4 near = texture2D(brush, p * vec2(.062, .085)), mark = texture2D(prints, clamp(vec2(p.x + 40., p.y + 20.) / vec2(80., 32.), 0., 1.));
        c *= 1. + green * (.55 * smoothstep(.38, .64, texture2D(brush, vec2(at.x * 5.5 - flow * .012, .1)).b) - .18);
        c = mix(c, c * mix(shadeTint, vec3(1.), .34), mark.r * (.25 + shadow));
        // 冰面的反光慢慢滑過去；偶爾一點一點地閃
        c += vec3(.45, .70, .95) * smoothstep(.54, .62, texture2D(brush, vec2(p.x * .018 - flow * .006, p.y * .06)).b) * .06;
        vec2 cell = floor(p * vec2(3.2, 2.2)), spot = fract(p * vec2(3.2, 2.2)) - .5; float chance = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        c += vec3(.8, .95, 1.) * step(.93, chance) * smoothstep(.20, .0, abs(spot.x) * 1.6 + abs(spot.y)) * smoothstep(.86, 1., sin(time * (.7 + chance) + chance * 400.)) * .8;
        // 貼著冰面掃過去的雪
        float sweep = texture2D(brush, vec2(p.x * .045 + flow * .060, p.y * .16)).r * .6 + texture2D(brush, vec2(p.x * .12 + flow * .115, p.y * .34)).r * .4;
        c = mix(c, veilTint * 1.25, gust * .62 * smoothstep(.47, .68, sweep)); c = mix(c, veilTint, veil * .20);
        // 日蝕的光映在正前方的冰上
        vec3 toward = vAt - cameraPosition; float aside = (toward.x / -toward.z - sunAt.x) / (.055 + .05 * near.r); c += rim * exp(-aside * aside) * .16 * smoothstep(.55, 1., eclipse);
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

/** 貼著冰面的雪霧：[遠近, 下緣, 高, 濃度, 往旁邊飄多快]。 */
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
