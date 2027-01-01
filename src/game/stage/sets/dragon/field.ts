import { DoubleSide, Mesh, MirroredRepeatWrapping, type PerspectiveCamera, PlaneGeometry, ShaderMaterial, type Texture } from 'three';
import { type Air, airy } from '../../air';
import { cutout } from './cards';
import { type Mood, toned } from './moods';

/** 主景圖怎麼對到鏡頭：每單位正切是圖高的幾倍、平台邊緣在圖的多高（從下往上 0～1）、正中央在圖的多寬。鏡位的眼睛高 1.7 公尺。 */
const scale = 1 / (.00087 * 941), brink = 1 - 590 / 941, middle = .5, aspect = 1671 / 941, eye = 1.7, camera = 14;
/** 海面的地平線、圖上那條月光大道在哪裡。 */
const horizon = 1 - 443 / 941, painted = 935 / 1671;
/** 遠景壓矮多少：血條佔掉畫面上緣，壓過以後海崖才露得出來。再高的天空壓得少一點，星星才不會變扁。地面反過來拉長一點，圖的下緣才不會露出來。 */
const squash = .68, fold = .36, stretch = 1.2;
/** 平台到哪裡為止（z）：後面就是海。 */
export const edgeZ = -9.4;
const edge = eye / (camera - edgeZ), f = (value: number, digits = 4) => value.toFixed(digits);

/** 血條下緣在畫面的哪裡（0 是上緣）：月亮不能再高。鏡頭往下看幾弧度。 */
const ceiling = .152, pitch = -Math.atan(.0948);
/**
 * 月亮實際掛在哪裡、多大（都是正切）：主將的頭和龍頭中間的空天。越寬的螢幕兩邊隔得越開，月亮跟著往右一點。
 * 手牌排成三排的矮手機，血條離地面很近，月亮縮小、貼在血條下面，蓋到海面也沒關係，要整顆看得到。
 */
export function hang({ moonX, moonY, moonR }: Mood, { projectionMatrix: { elements: p } }: PerspectiveCamera) {
  const top = Math.tan(Math.atan((1 - 2 * ceiling + p[9]!) / p[5]!) + pitch), room = top + edge, size = Math.min(moonR, Math.max(.032, room * .43)), low = Math.min(1, Math.max(0, (.11 - room) / .03)), wide = Math.min(1, Math.max(0, (1 / p[0]! - .5) / .16));
  return { x: moonX * wide - .006 - .010 * low, y: Math.min(moonY, top - size * .97), size };
}

const placed = `
  uniform sampler2D plate; uniform vec2 moonAt; uniform float moonSize;
  vec2 placed(vec2 way) {
    float up = way.y + ${f(edge)}, high = up * ${f(scale / squash)}, u = ${f(middle)} + way.x * ${f(scale / aspect)}, m = ${f(middle)} + moonAt.x * ${f(scale / aspect)};
    // 月光大道永遠在月亮正下方：圖的左右兩半各自伸縮
    u = u < m ? u * ${f(painted)} / m : ${f(painted)} + (u - m) * ${f(1 - painted)} / (1. - m);
    return vec2(u, ${f(brink)} + (up < 0. ? up * ${f(scale / stretch)} : high < ${f(fold)} ? high : ${f(fold)} + (high - ${f(fold)}) * .70));
  }`;

/** 遠景：夜空、海崖、海和平台邊的花，一大片跟著鏡頭走。月亮四周的光也畫在這裡，月亮本身是另外一層。 */
export function vista(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  const map = look.plate!.value as Texture;
  map.wrapS = map.wrapT = MirroredRepeatWrapping;
  const far = 200, mesh = new Mesh(new PlaneGeometry(1400, 500), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look },
    vertexShader: `varying vec2 vWay; void main() { vWay = position.xy / ${f(far, 1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -${f(far, 1)}, 1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      ${placed} ${toned} uniform sampler2D brush; uniform vec3 halo; uniform float road, shine, seen, open, rays, rime, flash, flow, time; varying vec2 vWay;
      void main() {
        // 平台邊緣以下用邊上那一列補滿，鏡頭移動時看不到地面的尾端
        vec2 at = placed(vec2(vWay.x, max(vWay.y, -${f(edge)} + .002)));
        float sky = smoothstep(${f(horizon + .004)}, ${f(horizon + .03)}, at.y), sea = smoothstep(${f(horizon)}, ${f(horizon - .004)}, at.y) * smoothstep(${f(1 - 556 / 941)}, ${f(1 - 538 / 941)}, at.y) * smoothstep(.458, .475, at.x);
        // 海面一條一條左右晃，近的晃得多
        float near = clamp((${f(horizon)} - at.y) / .11, 0., 1.), wave = texture2D(brush, vec2(at.x * 2.4 + flow * .012, at.y * mix(26., 9., near) + flow * .020)).r - .5;
        vec3 raw = texture2D(plate, at + sea * vec2(wave * mix(.012, .034, near), wave * .006)).rgb, s = sqrt(raw); float lit = warmth(s) * mix(road, 1., sky); vec3 c = toned(raw, lit);
        // 月光大道上的碎光
        float glint = smoothstep(.60, .74, texture2D(brush, vec2(at.x * 7. - flow * .03, at.y * 40. + flow * .05)).r) * sea * lit; c += halo * glint * .55 * road;
        // 龍背後的天壓暗一點，白色的牠才跳得出來
        c *= 1. - .16 * smoothstep(.586, .694, at.x) * sky;
        // 星星眨眼
        c += vec3(.7, .8, 1.) * smoothstep(${f(horizon + .20)}, ${f(horizon + .26)}, at.y) * smoothstep(.62, .9, min(s.r, s.g)) * .8 * sin(time * 1.6 + at.x * 90.);
        c = mix(c, vec3(.82, .91, 1.), rime * .45 * smoothstep(.52, .74, dot(s, vec3(.3, .59, .11))) * smoothstep(${f(brink + .055)}, ${f(brink + .02)}, at.y));
        // 月亮四周的光；打碎的時候一道一道射出去，整片天跟著亮
        vec2 off = (vWay - moonAt) / moonSize; float d = length(off), out_ = max(0., d - 1.), beam = texture2D(brush, vec2(atan(off.y, off.x) * .1592 * 4., .37)).r * .6 + texture2D(brush, vec2(atan(off.y, off.x) * .1592 * 11., .81)).r * .4;
        float ring = (.62 * exp(-out_ * 1.7) + .28 * exp(-out_ * .55)) * shine * (.97 + .03 * sin(time * .9)) * seen + open * .16 * exp(-d * .16) + rays * smoothstep(.44, .60, beam) * exp(-d * .16) * 1.1 + rays * rays * exp(-d * .45) * 1.3;
        c *= 1. + open * .22; vec3 beamTint = mix(cool2, halo, exp(-out_ * .45)); c += (1. - min(c, 1.)) * beamTint * clamp(ring, 0., 1.) * mix(.55, 1., step(${f(brink + .02)}, at.y));
        gl_FragColor = vec4(c * (1. + flash * .25), 1.);
        #include <colorspace_fragment>
      }`,
    depthWrite: false,
  }));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

/** 平坦的石灰岩地：把畫好的地照鏡位投影到真正的平面上，鏡頭移動時遠近仍然對。月光、影子和霜另外加上去。 */
export function ground(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(new PlaneGeometry(120, 26.4), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, depthWrite: true,
    vertexShader: 'varying vec3 vAt; varying float vFar; void main() { vec4 at = modelMatrix * vec4(position, 1.); vAt = at.xyz; vec4 view = viewMatrix * at; vFar = -view.z; gl_Position = projectionMatrix * view; }',
    fragmentShader: `
      ${placed} ${toned} ${airy} uniform sampler2D brush, prints; uniform vec3 shadeTint, halo; uniform float shadow, road, shine, seen, open, rime, time, flow, flash; varying vec3 vAt; varying float vFar;
      void main() {
        // 定稿的鏡位看過去是圖上的哪裡；太靠近鏡頭的地方圖上沒有，停在最下緣
        float away = max(${f(camera, 1)} - vAt.z, 4.6); vec2 way = vec2(vAt.x, -${f(eye, 1)}) / away, at = placed(way);
        at.y = clamp(at.y, .004, ${f(brink - .010)});
        vec2 p = vAt.xz; vec3 raw = texture2D(plate, at).rgb, s = sqrt(raw); float moonlit = warmth(s); vec3 c = toned(raw, moonlit * road * mix(.55, 1., seen));
        float mark = texture2D(prints, clamp(vec2(p.x + 40., p.y + 20.) / vec2(80., 32.), 0., 1.)).r;
        c = mix(c, c * mix(shadeTint, vec3(1.), .34), mark * (.25 + shadow));
        // 雲影慢慢滑過去，月光照到的地方偶爾閃一下
        c *= 1. - .10 * smoothstep(.46, .62, texture2D(brush, vec2(p.x * .022 - flow * .006, p.y * .05)).r);
        vec2 cell = floor(p * vec2(3.2, 2.2)), spot = fract(p * vec2(3.2, 2.2)) - .5; float chance = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        c += mix(halo, vec3(.9, .97, 1.), rime) * step(mix(.965, .90, rime), chance) * smoothstep(.20, .0, abs(spot.x) * 1.6 + abs(spot.y)) * smoothstep(.86, 1., sin(time * (.7 + chance) + chance * 400.)) * (.45 * moonlit + .7 * rime);
        // 霜一片一片結在石板上，裂縫邊最厚
        float ice = texture2D(brush, p * vec2(.10, .17)).r * .6 + texture2D(brush, p * vec2(.31, .52) + .3).r * .4; c = mix(c, vec3(.80, .91, 1.), rime * .46 * smoothstep(.46, .60, ice + .22 * smoothstep(.55, .35, dot(s, vec3(.33)))));
        // 月亮正下方的地最亮；碎掉以後整片亮起來
        c += (1. - min(c, 1.)) * halo * halo * (.16 * shine * seen * exp(-abs(way.x - moonAt.x) * 5.) * smoothstep(-.35, -.08, way.y) + open * .14);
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

/** 海面漫上平台的薄霧：[遠近, 下緣, 高, 濃度, 往旁邊飄多快]。 */
const banks = [[-9.0, -.3, 1.4, .8, .014], [-5.0, -.3, .9, .4, .024]] as const;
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
