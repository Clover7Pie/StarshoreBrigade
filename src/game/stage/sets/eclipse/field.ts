import { DoubleSide, Mesh, MirroredRepeatWrapping, PlaneGeometry, ShaderMaterial, type Texture } from 'three';
import { type Air, airy } from '../../air';
import { cutout } from './cards';
import { toned } from './moods';

/** 主景圖的大小；一像素在鏡頭前是多少正切；石板地的邊緣在圖的第幾列、長草到第幾列、地平線在第幾列；天體在圖的哪一行。 */
const wide = 1672, high = 941, pixel = .000825, brink = 598, foot = 500, far = 463, spot = 842;
/** 長草壓扁一半、石碑和天空壓成八成二，地平線往下移，天體才露得出血條下面。 */
const low = .5, up = .82, base = brink - (brink - foot) * low;
/** 壓扁以後的地平線。 */
export const horizon = base - (foot - far) * up;
/** 石板地到哪裡為止（z），後面是長草。鏡位的眼睛高、離原點多遠。 */
export const edgeZ = -9.4;
const eye = 1.7, camera = 14, edge = eye / (camera - edgeZ), f = (value: number, digits = 5) => value.toFixed(digits);

/** 四顆天體在圖集裡的 [中心橫, 中心直, 半徑, 光焰伸到半徑的幾倍]。 */
const faces = { sun: [407, 746, 97, 2.42], moon: [1130, 270, 190, 1.02], black: [418, 269, 133, 2.85], union: [1124, 752, 144, 2.62] } as const;
const shared = `
  uniform sampler2D plate, mask, brush; uniform vec3 halo, other, dusk; uniform float glare, orbX, orbUp, orbR, orbTurn, mark, sunny, half_, flow, time, pulse;
  /* 鏡頭方向 → 主景圖上的位置（還沒壓扁，往下是正的） */
  vec2 onPlate(vec2 way) { return vec2(${f(wide / 2, 1)} + way.x / ${f(pixel, 6)}, ${f(brink, 1)} - (way.y + ${f(edge)}) / ${f(pixel, 6)}); }
  float source(float y) { return y >= ${f(brink, 1)} ? ${f(brink, 1)} + (y - ${f(brink, 1)}) / 1.16 : y >= ${f(base, 1)} ? ${f(brink, 1)} - (${f(brink, 1)} - y) / ${f(low, 2)} : ${f(foot, 1)} - (${f(base, 1)} - y) / ${f(up, 2)}; }
  vec2 uvOf(vec2 p) { return vec2(p.x / ${f(wide, 1)}, 1. - p.y / ${f(high, 1)}); }
  vec2 sunAt() { return vec2(${f(spot, 1)} + orbX, ${f(horizon, 2)} - orbUp); }
  /* 天體的光照在地上和草上；換天象時一圈光從天體往外推開 */
  vec3 glowed(vec3 v, vec2 p, float soil) {
    float x = p.x - ${f(spot, 1)} - orbX, share = smoothstep(-.1, .6, x / 800.) * half_ * .5;
    v = mix(v, v * .45 + other * (.15 + .55 * dot(v, vec3(.3, .59, .11))), share);
    float near = soil > .5 ? .28 * exp(-pow(x / 470., 2.) - pow((p.y - ${f(brink, 1)}) / 190., 2.)) : .24 * exp(-length(vec2(x / 430., (p.y - ${f(horizon, 2)}) / 60.)));
    v += (1. - v) * halo * near * glare;
    float ring = pulse * 1500., d = length(vec2(x, (p.y - ${f(horizon, 2)}) * (soil > .5 ? 3.4 : 1.6)));
    return v + (1. - v) * halo * .75 * smoothstep(210., 0., abs(d - ring)) * step(.001, pulse) * (1. - pulse);
  }`;

/** 遠景：天空、天體、石碑和長草，一大片跟著鏡頭走。 */
export function vista(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  for (const map of [look.plate!.value, look.mask!.value] as Texture[]) map.wrapS = map.wrapT = MirroredRepeatWrapping;
  const away = 200, mesh = new Mesh(new PlaneGeometry(1400, 500), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look },
    vertexShader: `varying vec2 vWay; void main() { vWay = position.xy / ${f(away, 1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, -${f(away, 1)}, 1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: `
      ${shared} ${toned} uniform sampler2D orbs; uniform vec3 sky0, sky1, sky2, cloud; uniform float spin, orbKind, orbCold, orbShow, flash; varying vec2 vWay;
      float clouds(vec2 p) {
        vec2 q = vec2(p.x, source(p.y));
        // 繞著轉的時候只用圖右半邊的雲，左右對稱才不會斷
        float side = min(1500., ${f(spot, 1)} + abs(p.x - ${f(spot, 1)}) * .98);
        return spin > .01 ? texture2D(mask, uvOf(vec2(mix(q.x, side, min(1., spin * 2.)), min(q.y, 448.)))).g * smoothstep(-10., 60., p.y) : texture2D(mask, uvOf(vec2(q.x, min(q.y, 455.)))).g;
      }
      vec2 whirl(vec2 d, float turn) { float c = cos(turn), s = sin(turn); return vec2(d.x * c - d.y * s, d.x * s + d.y * c); }
      vec4 face(vec2 p, vec4 disc, float reach) {
        float r = length(p); if (r > reach) return vec4(0.);
        vec2 at = disc.xy + p * disc.z; vec2 a = vec2(at.x / 1536., 1. - at.y / 1024.);
        // 旁邊那顆的光焰不能一起剪進來
        if ((disc.x < 768.) != (at.x < (disc.y < 512. ? 850. : 700.)) || (disc.y < 512.) != (at.y < 498.)) return vec4(0.);
        return texture2D(orbs, a);
      }
      /* p 以半徑為 1，往下是正的 */
      vec4 orb(vec2 p) {
        float r = length(p), angle = atan(p.y, p.x), lick = (texture2D(brush, vec2(angle * .955, time * .05)).r - .5) * smoothstep(1.05, 2.2, r);
        vec2 q = p * (1. + lick * .22); vec4 c;
        if (orbKind < 1.5) {
          c = face(whirl(q, time * .03), vec4(${faces.sun.slice(0, 3).map(v => f(v, 1)).join(', ')}, 0.), ${f(faces.sun[3], 2)}); c.rgb = screen(c.rgb);
          if (orbKind > .5) { float bite = smoothstep(.850, .825, length(p - vec2(.227, .060))); c.rgb = mix(c.rgb, vec3(.12, .05, .16), bite); c.a = max(c.a, bite * step(r, 1.)); }
        } else if (orbKind < 3.5) {
          c = face(p, vec4(${faces.moon.slice(0, 3).map(v => f(v, 1)).join(', ')}, 0.), ${f(faces.moon[3], 2)}); c.rgb = screen(c.rgb);
          c.rgb = orbKind < 2.5 ? 1. - pow(1. - c.rgb, vec3(1.7)) : ramp(vec3(.361, .071, .188), vec3(.824, .220, .235), vec3(1., .706, .549), smoothstep(.5, 1., dot(c.rgb, vec3(.3, .59, .11))));
        } else if (orbKind < 4.5) {
          c = face(q, vec4(${faces.black.slice(0, 3).map(v => f(v, 1)).join(', ')}, 0.), ${f(faces.black[3], 2)}); c.rgb = screen(c.rgb);
          float l = dot(c.rgb, vec3(.3, .59, .11)), on = smoothstep(.12, .3, max(c.r, max(c.g, c.b)));
          // 換天象時，冷光從圓盤的一側掃到另一側
          float cold = smoothstep(-.35, .35, orbCold * 5.4 - 2.7 - p.x);
          c.rgb = mix(c.rgb, mix(c.rgb, ramp(vec3(.235, .384, .675), vec3(.643, .816, .973), vec3(1.), smoothstep(.55, 1., l)), on), cold);
        } else {
          c = face(whirl(q, orbTurn), vec4(${faces.union.slice(0, 3).map(v => f(v, 1)).join(', ')}, 0.), ${f(faces.union[3], 2)}); c.rgb = screen(c.rgb);
        }
        return c;
      }
      void main() {
        vec2 p = onPlate(vec2(vWay.x, max(vWay.y, -${f(edge)} + .001))), c0 = sunAt(), d = p - c0; float r = length(d), near = r / orbR;
        // 天：上暗下亮，越靠近天體越亮
        float h = clamp(p.y / ${f(horizon, 2)}, 0., 1.), low = pow(h, 1.45), side = smoothstep(-.15, .5, d.x / 700.) * half_;
        vec3 v = ramp(sky0, sky1, sky2, low);
        // 雲慢慢流，後面兩階繞著天體轉：兩份錯開的輪流淡入淡出，流不完也不會跳
        float a = fract(flow * .012), b = fract(flow * .012 + .5), turn = spin * log((r + 60.) / 900.), run = mix(70., 0., min(1., spin * 2.));
        vec2 pa = c0 + whirl(d, turn + (a - .5) * .42 * spin) + vec2((a - .5) * run, 0.), pb = c0 + whirl(d, turn + (b - .5) * .42 * spin) + vec2((b - .5) * run, 0.);
        float wave = mix(clouds(pa), clouds(pb), abs(a - .5) * 2.) * smoothstep(1.0, 1.5, near) * smoothstep(${f(horizon + 4, 1)}, ${f(horizon - 26, 1)}, p.y);
        v = mix(v, mix(cloud, vec3(1.), .25 * smoothstep(500., 120., r)), wave * (.55 + .4 * smoothstep(900., 200., r)));
        v = mix(mix(v, mix(dusk, other, low * low * .8), side * .95), other, side * .7 * wave);
        // 天體四周的光；後面兩階有一道一道慢慢轉的光芒
        vec3 glow = mix(halo, other, smoothstep(-.6, .9, d.x / (orbR * 2.)) * .7 * step(.01, half_));
        float beam = texture2D(brush, vec2(atan(d.y, d.x) * .4775 + time * .004, .3)).r * .6 + texture2D(brush, vec2(atan(d.y, d.x) * 1.114 - time * .006, .7)).r * .4;
        v += (1. - v) * glow * clamp(glare * (.62 * exp(-max(0., near - 1.) * 1.6) + .3 * exp(-max(0., near - 1.) * .5)) + spin * .5 * smoothstep(.46, .72, beam) * exp(-max(0., near - 1.) * .55), 0., 1.) * orbShow;
        // 星星：天暗的地方才有
        vec2 cell = floor(p / 26.), in_ = fract(p / 26.) - .5; float dice = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5);
        v += vec3(1.) * step(.90, dice) * smoothstep(.10, .0, length(in_ - (vec2(dice, fract(dice * 17.)) - .5) * .7)) * (.35 + .65 * sin(time * (1. + dice) + dice * 40.) * .5 + .3) * smoothstep(.62, .30, dot(v, vec3(.3, .59, .11))) * .8;
        float ring = pulse * 1500.; v += (1. - v) * halo * .7 * smoothstep(190., 0., abs(r - ring)) * step(.001, pulse) * (1. - pulse);
        vec4 disc = orb(d / orbR); v = mix(v, disc.rgb, disc.a);
        // 石碑和長草
        float y = source(p.y), grass = smoothstep(${f(far - 8, 1)}, ${f(brink, 1)}, y) * smoothstep(${f(horizon - 6, 1)}, ${f(horizon + 8, 1)}, p.y), gust = texture2D(brush, vec2(p.x * .0010 - flow * .05, p.y * .006)).r;
        vec2 at = vec2(p.x + grass * (sin(flow * 1.9 + p.x * .021 + gust * 9.) * 2.6 + sin(flow * 3.7 + p.x * .06) * 1.1), y);
        vec3 raw = screen(texture2D(plate, uvOf(at)).rgb), area = texture2D(mask, uvOf(vec2(p.x, y))).rgb, land = toned(raw, 0.);
        float lit = smoothstep(-.16, .12, raw.r - raw.b);
        // 風吹過去，長草一陣一陣地亮
        land += (1. - land) * warm2 * .30 * smoothstep(.50, .68, gust) * lit * grass;
        float stone = step(y, 500.) * (step(p.x, 650.) + step(1505., p.x));
        land = mix(glowed(land, p, 0.), land, stone);
        // 刻紋：輪到日蝕時跑的狼發橘光，輪到月蝕時嚎叫的狼發藍光
        float which = p.x < 262. ? sunny : p.x < 460. ? 1. - sunny : -1.; vec3 paintOn = p.x < 262. ? vec3(1., .56, .10) : p.x < 460. ? vec3(.62, .88, 1.) : vec3(.9, .85, .9);
        land = mix(land, paintOn, area.b * mark * (which < 0. ? .3 : .12 + .82 * which) * (.86 + .14 * sin(time * 1.7)));
        v = mix(v, land, area.r);
        gl_FragColor = vec4(linear(v) * (1. + flash * .25), 1.);
        #include <colorspace_fragment>
      }`,
    depthWrite: false,
  }));
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

/** 石板地：把畫好的地面照鏡位投影到真正的平面上，鏡頭移動時遠近仍然對。影子、天體的反光和掃過去的風另外加。 */
export function deck(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(new PlaneGeometry(120, 26.4), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, depthWrite: true,
    vertexShader: 'varying vec3 vAt; varying float vFar; void main() { vec4 at = modelMatrix * vec4(position, 1.); vAt = at.xyz; vec4 view = viewMatrix * at; vFar = -view.z; gl_Position = projectionMatrix * view; }',
    fragmentShader: `
      ${shared} ${toned} ${airy} uniform sampler2D prints; uniform vec3 shadeTint; uniform float shadow, spin, flash; varying vec3 vAt; varying float vFar;
      void main() {
        // 打倒時鏡頭壓低，會看到圖下緣以外的地面：翻過來接著畫，停在最下緣會拉成一條一條
        float away = max(${f(camera, 1)} - vAt.z, 2.6), rim = ${f(brink + (high - brink) * 1.16 - 6, 1)}; vec2 p = onPlate(vec2(vAt.x, -${f(eye, 1)}) / away); p.y = min(p.y, 2. * rim - p.y);
        float y = source(p.y), gust = texture2D(brush, vec2(vAt.x * .045 + flow * .050, vAt.z * .16)).r * .6 + texture2D(brush, vec2(vAt.x * .12 + flow * .090, vAt.z * .34)).r * .4;
        vec3 raw = screen(texture2D(plate, uvOf(vec2(p.x, max(y, ${f(brink + 2, 1)})))).rgb), v = toned(raw, 1.);
        v = glowed(v, p, 1.);
        // 天體的光在石板上拉成一條，風過的時候一閃一閃
        float x = (p.x - sunAt().x) / (90. + 110. * gust); v += (1. - v) * halo * exp(-x * x) * (.05 + .10 * smoothstep(.45, .7, gust)) * glare;
        // 日月合一時，地上一圈一圈的光往外推
        float ring = fract(flow * .05); float d = length(vec2(vAt.x - 3.2, (vAt.z + .4) * 1.3)); v += (1. - v) * halo * .16 * smoothstep(.55, 1., spin) * smoothstep(.55, .0, abs(d - 2. - ring * 11.)) * (1. - ring);
        v = mix(v, halo, .07 * smoothstep(.54, .72, gust));
        vec4 shade = texture2D(prints, clamp(vec2(vAt.x + 40., vAt.z + 20.) / vec2(80., 32.), 0., 1.));
        vec3 c = linear(v); c = mix(c, c * mix(shadeTint, vec3(1.), .34), shade.r * (.25 + shadow));
        gl_FragColor = vec4(airy(c, vFar * .5) * (1. + flash * .22), 1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = 1.2;
  mesh.frustumCulled = false;
  mesh.renderOrder = -5;
  return mesh;
}

/** 石板地邊上長草的前面，貼著地飄過去的一層薄霧，把兩張圖的接縫蓋掉。 */
export function mist(air: Air, look: ShaderMaterial['uniforms']): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(new PlaneGeometry(70, 1.1), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout, side: DoubleSide,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      uniform sampler2D brush; uniform vec3 halo; uniform float flow; varying vec2 vUv;
      void main() {
        float puff = texture2D(brush, vec2(vUv.x * 1.7 + flow * .020, vUv.y * .10)).r * .65 + texture2D(brush, vec2(vUv.x * 4.3 + flow * .036, vUv.y * .20 + .5)).r * .35;
        float a = smoothstep(0., .30, vUv.y) * smoothstep(.35 + puff * .9, .10 + puff * .55, vUv.y) * .34 * (.35 + 1.1 * smoothstep(.36, .66, puff)); if (a < .004) discard;
        gl_FragColor = vec4(pow(halo, vec3(2.2)), 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * a;
      }`,
  }));
  mesh.position.set(0, .3, -9.1); mesh.renderOrder = -3.5; mesh.frustumCulled = false;
  return mesh;
}
