// 特寫的著色器。人和劍先畫到一張暫存圖（可以疊幾個時間點當動態模糊），再和背景、光一起合成到螢幕上。
// 顏色全程用圖檔原本的數值計算，和定稿看起來才會一樣。

const place = `
  uniform vec4 look; uniform float aspect;
  /** 定稿圖像素 → 畫面。 */
  vec4 toScreen(vec2 p) { vec2 q = p - look.xy; float c = cos(look.w), s = sin(look.w); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); return vec4(q.x * 2. / (look.z * aspect), -q.y * 2. / look.z, 0., 1.); }
  uniform vec2 pivot, drop; uniform float swing;
  /** 手和劍一起繞著 pivot 轉、跟著呼吸上下。 */
  vec2 turned(vec2 p) { vec2 q = p - pivot; float c = cos(swing), s = sin(swing); return pivot + vec2(c * q.x - s * q.y, s * q.x + c * q.y) + drop; }`;

const sword = `
  uniform sampler2D blade; uniform vec2 at, dir, bladeSize, ease; uniform vec4 span, slope; uniform vec4 flat_; uniform vec3 wide; uniform float bend;
  // span = 到護手、到柄頭、劍身起點、透視；slope = 柄頭、握柄、護手、劍身每像素多長；flat_ = 握柄起、握柄迄、劍身起、中心線
  /** 定稿圖上的一點是劍圖的哪裡。劍沿自己的軸線有真透視：軸上 a = t / (1 - persp·t)，粗細 ∝ 1 / (1 - persp·t)。 */
  vec2 onSword(vec2 p, float push) {
    vec2 q = p - at; float a = dot(q, dir), b = dot(q, vec2(dir.y, -dir.x)), w = 1. / max(.05, 1. + span.w * a), t = a * w - push;
    float u = t < -span.y ? flat_.x + (t + span.y) / slope.x : t < span.x ? flat_.x + (t + span.y) / slope.y : t < span.z ? flat_.y + (t - span.x) / slope.z : flat_.z + (t - span.z) / slope.w;
    float l = mix(mix(wide.x, wide.y, smoothstep(flat_.y - 12., flat_.y - 1., u)), wide.z, smoothstep(ease.x, ease.y, u));
    return vec2(u, flat_.w + (b * w - bend * max(0., span.x - t)) / l);
  }
  float within(vec2 q) { vec2 e = step(vec2(0.), q) * step(q, vec2(1.)); return e.x * e.y; }
  uniform sampler2D map; uniform vec2 sheet; uniform vec4 body, hand, faceAt; uniform vec2 handAt;
  /** 人。貼片塞在同一張圖的空白角落，那兩塊要挖掉。 */
  vec4 plate(vec2 p) { vec2 q = p - body.xy; return texture2D(map, q / sheet) * within(q / body.zw) * (1. - within((q - handAt + 6.) / (hand.zw + 12.))) * (1. - within((q - faceAt.xy + 6.) / (faceAt.zw + 12.))); }
  /** 這裡是不是在握柄前面的手指。 */
  float finger(vec2 p, float blur) { vec2 q = p - hand.xy; return textureLod(map, (q + handAt) / sheet, blur).r * within(q / hand.zw); }`;

export const figureVertex = `
  attribute float reach; attribute vec4 tugA; attribute vec3 tugB; uniform float time, wind, lift, breath, grow; uniform vec2 far, canvas; varying vec2 vAt; ${place}
  float whip(float start, float along) { float q = time - start - along * .07; return q <= 0. ? 0. : exp(-5.2 * q) * sin(min(q * 9., 60.)); }
  vec2 tug(vec4 a, vec3 b) {
    float wave = sin(time * a.z + a.w) + .35 * sin(time * a.z * 1.73 + a.w * 1.7), snap = whip(0., b.x) * .7 + whip(STRIKE, b.x) * 1.25 + whip(AGAIN, b.x) * .8;
    // 蓄力時整束往上揚，出手時往後甩。
    return a.xy * wave * wind + b.y * snap * vec2(1., -.35) + b.z * lift * vec2(.1, -.85 - .12 * sin(time * 9. + b.x * 5.));
  }
  void main() {
    vec2 p = position.xy; vAt = p;
    vec2 still = p + tug(tugA, tugB); still.y -= breath * (1. - p.y / canvas.y);
    vec2 held = turned(far + (p - far) * grow);
    gl_Position = toScreen(mix(still, held, reach));
  }`;
export const figureFragment = `
  uniform float shut, push; uniform vec4 face; varying vec2 vAt; ${sword}
  void main() {
    vec4 c = plate(vAt);
    vec2 q = vAt - face.xy; vec4 lid = texture2D(map, (q + faceAt.xy) / sheet) * within(q / face.zw) * shut;
    c = lid * c.a + c * (1. - lid.a);
    // 劍落在手和衣服上的影子
    vec2 u = onSword(vAt - vec2(4., 7.), 0.);
    c.rgb *= 1. - textureLod(blade, u / bladeSize, 3.).a * within(u / bladeSize) * (1. - finger(vAt, 0.)) * .38 * vec3(.75, 1., .8);
    gl_FragColor = c;
  }`;

export const swordVertex = `
  attribute vec2 spot; uniform vec2 at, dir; uniform vec4 span; varying vec2 vAt; ${place}
  // 沿著劍的梯形：越靠近鏡頭越寬。
  void main() { float w = max(.2, 1. + span.w * spot.x); vAt = at + dir * spot.x + vec2(dir.y, -dir.x) * spot.y * w; gl_Position = toScreen(turned(vAt)); }`;
export const swordFragment = `
  uniform float push, grow, glint, charge, time, burn, tipX; uniform vec2 far; uniform vec3 glow; varying vec2 vAt; ${sword}
  void main() {
    vec2 u = onSword(vAt, push), hold = far + (vAt - far) / grow;
    // 火焰邊的劍：外圈一直在燒
    float edge = smoothstep(28., 42., abs(u.y - flat_.w)) * step(flat_.z + 40., u.x) * burn;
    u += edge * vec2(3. * sin(u.x * .08 + time * 17.), 3.5 * sin(u.x * .045 - time * 13.));
    vec4 c = texture2D(blade, u / bladeSize) * within(u / bladeSize);
    c.rgb *= 1. - min(1., finger(hold, 3.) * 1.5) * .6 * step(u.x, flat_.y) * vec3(1., 1., .85);
    float along = (u.x - flat_.z) / (tipX - flat_.z), steel = smoothstep(-.02, .05, along);
    float sweep = exp(-pow((along - glint + (u.y - flat_.w) * .0012) * 15., 2.));
    c.rgb += c.a * (vec3(.75) + glow * .35) * sweep * steel;
    float light = dot(c.rgb, vec3(.3, .6, .1));
    c.rgb += c.a * steel * charge * glow * (.06 + .26 * light * light);
    // 手指在握柄前面，不擋護手：護手永遠離鏡頭比較近。
    float cover = smoothstep(.04, .96, finger(hold, 0.)) * step(u.x, flat_.y) * plate(hold).a;
    gl_FragColor = clamp(c, 0., 1.) * (1. - cover);
  }`;

export const fullVertex = 'uniform float shown; varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); if (shown < .5) gl_Position = vec4(position.xy * .002 - .99, 0., 1.); }';
export const sumFragment = 'uniform sampler2D map; uniform float share; varying vec2 vUv; void main() { gl_FragColor = texture2D(map, vUv) * share; }';

export const sceneFragment = `
  uniform sampler2D figure, noise; uniform vec2 size, heart, eyeA, eyeB, tip, fist; uniform vec3 deep, mid, high, accent, glow;
  uniform float shown, aspect, time, burst, gather, shade, rim, eye, star, flash, white, open, fade, charge; varying vec2 vUv;
  float dice(float n) { return fract(sin(n * 91.345) * 47453.5453); }
  vec4 grain(vec2 p) { return texture2D(noise, p); }
  /** 四芒星光。 */
  float flare(vec2 q, float size, float turn) { q /= size; float c = cos(turn), s = sin(turn); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); return exp(-dot(q, q) * 9.) + .9 * exp(-abs(q.y) * 34.) * exp(-abs(q.x) * 2.6) + .55 * exp(-abs(q.x) * 44.) * exp(-abs(q.y) * 4.2); }
  /** 放射的速度線，離中心越遠越粗，每秒換 18 次。 */
  float rays(float angle, float r, float count, float seed, float from) {
    float beat = floor(time * 18.), x = angle * count, id = floor(x), f = abs(fract(x) - .5) * 2., h = dice(id + beat * 7. + seed), w = (h - .55) * 2.2;
    return clamp(smoothstep(w, w - .25, f) * smoothstep(from + dice(id * 3. + beat) * .35, 1.2, r), 0., 1.);
  }
#if defined(THUNDER) || defined(SPARK)
  /** 一道閃電：從 a 到 b，粗折加細折，每秒跳 16 次。回傳 [亮芯, 外暈]。 */
  vec2 bolt(vec2 s, vec2 a, vec2 b, float seed, float wild) {
    float beat = floor(time * 16. + seed * 3.), len = length(b - a); vec2 d = (b - a) / len, q = vec2(dot(s - a, d), dot(s - a, vec2(-d.y, d.x)));
    float k = clamp(q.x / len, 0., 1.), pin = smoothstep(0., .12, k) * smoothstep(1.05, .7, k);
    float x = q.x * 5., i = floor(x), z = mix(dice(i + beat * 5. + seed), dice(i + 1. + beat * 5. + seed), fract(x)) - .5, x2 = q.x * 19., j = floor(x2), z2 = mix(dice(j + beat * 9. + seed), dice(j + 1. + beat * 9. + seed), fract(x2)) - .5;
    float on = step(.25, dice(beat + seed * 17.)), thin = .0085 * (1. - k * .65), off = length(vec2(q.y - (z * .24 + z2 * .055) * pin * wild, max(0., max(-q.x, q.x - len))));
    return vec2(smoothstep(thin, thin * .35, off), .75 * exp(-off * 30.) + .16 * exp(-off * 9.)) * on;
  }
#endif
  void main() {
    if (shown < .5) { gl_FragColor = vec4(0.); return; }
    vec2 s = (vUv - .5) * vec2(aspect, 1.), px = 1. / size; float unit = size.y / 720.;
    vec2 v = s - heart; float r = length(v), angle = atan(v.y, v.x) / 6.2831853 + .5;
    vec2 ray = normalize(tip - fist), across = vec2(-ray.y, ray.x);

    // ── 背景 ── 三層筆觸順著劍的方向流動，遠的慢、近的快
    vec2 flow = vec2(dot(s, ray), dot(s, across));
    float far = grain(vec2(flow.x * .10 - time * .12, flow.y * .55 + .2)).r, near = grain(vec2(flow.x * .16 - time * .42, flow.y * 1.35 + .6)).g;
    float tone = .52 + .5 * dot(s, normalize(vec2(.5, .8))) - r * .16 + (far - .5) * .75;
    vec3 back = mix(deep, mid, smoothstep(.25, .85, tone));
    back = mix(back, mix(mid, high, .42), smoothstep(.60, .66, tone + (near - .5) * .5) * .7);
    back = mix(back, deep * .8, smoothstep(.36, .30, tone + (near - .5) * .45) * .7);
    back += high * .5 * exp(-r * r * 3.4);
    // 蓄力：全暗，只有能量貼著人往上竄
    vec3 dark = mix(deep * .32, deep * .85, smoothstep(.9, .0, length(s - vec2(heart.x, -.55))));
    float column = grain(vec2(s.x * 1.1 + .13, s.y * .10 - time * 1.0)).r * .6 + grain(vec2(s.x * 3.1, s.y * .22 - time * 1.9)).g * .4;
    float climb = smoothstep(.56, .64, column + .10 * (1. - smoothstep(.0, .75, abs(s.x - heart.x))) - (s.y + .5) * .13);
    dark += (mix(mid, high, smoothstep(.62, .74, column)) * climb * .55 + mix(mid, high, .45) * exp(-(s.y + .5) * 3.2) * .5) * gather;
#ifdef FIRE
    // 火舌從下面竄上來，三階色塊
    vec2 heat = vec2(s.x * .62 + grain(vec2(s.x * .4, s.y * .35 - time * .7)).g * .16, s.y * .42 - time * .95);
    float tongue = grain(heat * .8).r * .62 + grain(heat * 1.9 + .37).g * .38, low = (s.y + .5) * 1.5 - .16 * smoothstep(.2, 1.2, abs(s.x - heart.x)) * burst;
    float fire = tongue + .22 - low; float hold = mix(gather * .5, 1., burst);
    vec3 flame = mix(vec3(.55, .07, .20), vec3(.93, .27, .12), smoothstep(.33, .37, fire)); flame = mix(flame, vec3(1., .60, .18), smoothstep(.49, .53, fire)); flame = mix(flame, vec3(1., .86, .48), smoothstep(.66, .71, fire));
    float lit = smoothstep(.21, .25, fire) * hold;
    back = mix(back + vec3(.5, .12, .02) * smoothstep(-.1, .3, fire) * .5, flame, lit * .92); dark = mix(dark, flame * .62, lit * .8);
#endif
    back = mix(dark, back, burst);
    float a = rays(angle, r, 70., 0., .34), b = rays(angle, r, 150., 31., .30);
    back = mix(back, mix(high, vec3(1.), .15), a * burst * .55); back = mix(back, vec3(1.), b * burst * .4);
#ifdef THUNDER
    float strike = mix(gather * .8, 1., burst);
    vec2 one = bolt(s, vec2(aspect * .52, .52), vec2(heart.x - .55, .12), 1., 1.), two = bolt(s, vec2(heart.x + .1, .56), vec2(aspect * .5, -.42), 2., 1.), three = bolt(s, vec2(-aspect * .42, .55), vec2(-.12, -.52), 4., 1.);
    vec2 all = one + two + three * burst; back += (accent * 1.15 * all.y * .55 + vec3(1., .97, .8) * all.x) * strike;
#endif
    // 劍身的光：貼著劍的亮帶，和兩側往劍尖拖的光絲
    vec2 blade = s - fist; float go = dot(blade, ray), off = dot(blade, across), whole = length(tip - fist), body = smoothstep(-.05, .25, go) * smoothstep(whole + .30, whole - .10, go), girth = .05 + .10 * clamp(go / whole, 0., 1.);
    back += glow * (exp(-abs(off) / girth) * .55 + smoothstep(.60, .72, grain(vec2(go * .12 - time * .8, off * 2.1)).g) * exp(-abs(off) / (girth * 2.4)) * .5) * body * charge * burst;
    back *= 1. - .35 * smoothstep(.55, 1.25, length(s * vec2(.82, 1.25)));

    // ── 人和劍 ──
    vec4 c = texture2D(figure, vUv); float around = 0., spin = dice(dot(gl_FragCoord.xy, vec2(.0671, .00584))) * 6.28;
    for (int i = 0; i < 12; i++) { float t = float(i) * 2.39996 + spin * .12; around += texture2D(figure, vUv + vec2(cos(t), sin(t)) * px * unit * 13. * sqrt((float(i) + .5) / 12.)).a; }
    around = smoothstep(0., 1., around / 12.);
    back = mix(back, mix(high, vec3(1.), .4), around * (1. - c.a) * .6 * (.3 + .7 * burst));
    vec3 who = c.rgb * mix(vec3(1.), deep * 1.1 + .24, shade);
    // 劍光打在朝劍的那一側
    vec2 side = normalize(ray + vec2(0., .35)); float lee = 0.; for (int i = 1; i < 7; i++) lee += texture2D(figure, vUv + side * (float(i) * 2.6 - 1.) * px * unit).a / 6.; float solid = texture2D(figure, vUv - side * 10. * px * unit).a;
    who += c.a * mix(glow, high, .35) * (1. - lee) * solid * rim * .85 * dot(c.rgb, vec3(.4, .8, .3));
    // 蓄力時從下面往上照
    who += c.a * glow * gather * .12 * smoothstep(.2, -.5, s.y) * dot(c.rgb, vec3(.4, .6, .3));
    vec3 color = back * (1. - c.a) + who;

    // ── 前景的光 ──
    vec3 hot = mix(glow, vec3(1.), .5);
    color += mix(accent, vec3(1.), .55) * (flare(s - eyeA, .13, .12) + flare(s - eyeB, .11, .12) + .9 * exp(-abs(s.y - (eyeA.y + eyeB.y) * .5 - (s.x - eyeA.x) * .02) * 90.) * exp(-abs(s.x - eyeA.x) * 1.5)) * eye;
    color += hot * (flare(s - tip, .21 * star + .0001, .35 + time * .5) + .5 * flare(s - tip, .11 * star + .0001, 1.1 + time * .5)) * min(1., star * 1.5);
#ifdef SPARK
    // 帶電的劍：兩道細電纏著劍身跳
    vec2 coil = bolt(s, fist + ray * whole * .27 + across * girth * .7, tip - across * girth * .25, 6., .42) + bolt(s, fist + ray * whole * .3 - across * girth * .6, tip + across * girth * .3, 9., .42);
    color += (hot * coil.x * .85 + glow * coil.y * .22) * charge * burst * .8;
#endif
    // 收尾：光沿著劍的軸線往外射，從劍尖漫開，不經過臉
    float lance = smoothstep(.1, .9, white); color += hot * exp(-abs(off) / (.03 + .12 * lance)) * smoothstep(-.05, .3, go) * lance * 1.6;
    color = mix(color, vec3(1.), clamp(max(flash, white * 1.75 - length(s - clamp(tip, vec2(-aspect * .5, -.5), vec2(aspect * .5, .5))) * .85), 0., 1.));

    // 斜切的窗口，窗外是戰場
    float m = abs(dot(s, vec2(-.13, .99))), soft = fwidth(m) + .0005, inside = smoothstep(open + soft, open - soft, m), line = smoothstep(.02, 0., abs(m - open)) * step(.002, open) * step(open, 1.3);
    float alpha = max(inside, line) * fade;
    gl_FragColor = vec4(clamp(mix(color, mix(accent, vec3(1.), .5), line), 0., 1.) * alpha, alpha);
  }`;

/** 光點：一半沿著劍身飛散，一半在人四周。全部在顯示卡上算，每格不用更新。 */
export const sparkVertex = `
  attribute vec4 seed; uniform vec2 at, dir; uniform vec4 span, slope; uniform vec3 wide; uniform float time, push, burst, gather, charge, white, tipT, shown; uniform vec2 heart; varying vec2 vQ; varying float vLife, vSeed, vKind; ${place}
  float dice(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  void main() {
    float mine = seed.w, period = mix(.34, .8, seed.x), clock = time / period + seed.y * 9., turn = floor(clock), life = clock - turn, key = seed.z * 57. + turn * 3.1;
    vec4 spot; float size, tilt = dice(key + 7.) * 6.28; vQ = position.xy; vSeed = dice(key + 5.); vKind = mine;
    if (mine < .5) {
      float t = mix(span.z + 6., tipT - 4., dice(key + 1.)) + push, w = max(.12, 1. - span.w * t), side = (dice(key + 2.) - .5) * 90. * wide.z;
      spot = toScreen(turned(at + (dir * t + vec2(dir.y, -dir.x) * side) / w));
      spot.xy += vec2((dice(key + 3.) - .35) * .22 / aspect, .06 + dice(key + 4.) * .30) * life;
      size = (.009 + .024 * dice(key + 6.) * dice(key + 8.)) / sqrt(w); vLife = sin(3.14159 * life) * charge * burst;
    } else if (mine < 1.5) {
      // 蓄力時從下面往上飄，出手後往畫面外飛
      vec2 rise = vec2(heart.x + (dice(key + 1.) - .5) * 1.7, -.6 + life * (.7 + dice(key + 2.) * .7)), fly = heart + normalize(vec2(dice(key + 1.) - .5, dice(key + 2.) - .5)) * (.35 + life * 1.4);
      vec2 p = mix(rise, fly, step(.5, burst)); spot = vec4(p.x * 2. / aspect, p.y * 2., 0., 1.);
      size = .008 + .02 * dice(key + 6.); vLife = sin(3.14159 * life) * max(gather, burst * .7);
    } else {
      // 近景：失焦的大光點，拉出前後
      vec2 p = vec2((dice(key + 1.) - .5) * aspect * 1.1, -.62 + life * (.5 + dice(key + 2.) * .5)); spot = vec4(p.x * 2. / aspect, p.y * 2., 0., 1.);
      size = .035 + .05 * dice(key + 6.); vLife = sin(3.14159 * life) * .32 * max(gather, burst); tilt = 0.;
    }
    vLife *= shown * (1. - min(1., white));
#ifdef DUST
    size *= .7;
#endif
    float c = cos(tilt), s = sin(tilt);
    // 出手後順著飛行方向拉長
    vec2 q = position.xy * size; spot.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y) * vec2(2. / aspect, 2.);
    gl_Position = vLife < .004 ? vec4(2.) : spot;
  }`;
export const sparkFragment = `
  uniform vec3 glow, accent, high; varying vec2 vQ; varying float vLife, vSeed, vKind;
  void main() {
    float r = length(vQ), a = 0.; vec3 c = mix(glow, vec3(1.), .45);
    if (vKind > 1.5) { a = smoothstep(1., .55, r) * (.55 + .45 * smoothstep(.5, .95, r)); c = mix(accent, high, vSeed); }
    else if (vKind > .5) { a = smoothstep(1., .0, r); a = a * a * a + .6 * smoothstep(.3, .1, r); c = mix(accent, high, vSeed * .8); }
    else {
#ifdef SPARK
      a = smoothstep(1., .1, abs(vQ.x) + abs(vQ.y) * 5.) + .5 * smoothstep(.6, .0, r); c = mix(glow, vec3(1.), smoothstep(.5, .0, abs(vQ.y) * 5.));
#endif
#ifdef BUBBLE
      a = smoothstep(.12, .03, abs(r - .7)) * .9 + .25 * smoothstep(.7, .2, r) + smoothstep(.2, .05, length(vQ - vec2(-.28, .3)));
#endif
#ifdef EMBER
      r = length(vQ * vec2(.75 + .25 * vQ.x, 1.6)); a = smoothstep(.75, .1, r); c = mix(glow, vec3(1., .95, .7), smoothstep(.5, .0, r));
#endif
#ifdef SHARD
      float k = abs(vQ.x) * .62 + abs(vQ.y) * 1.7; a = smoothstep(.72, .62, k) * (.45 + .55 * step(vQ.y, vQ.x * .2)); c = mix(glow, vec3(1.), .35 + .5 * step(vQ.y, vQ.x * .2));
#endif
#ifdef LEAF
      float k = abs(vQ.y) - .42 * (1. - vQ.x * vQ.x); a = smoothstep(.03, -.03, k) * step(abs(vQ.x), .98); c = mix(glow * .8, vec3(.95, 1., .7), smoothstep(.08, .02, abs(vQ.y)));
#endif
#ifdef DUST
      a = smoothstep(1., .2, r); a *= a;
#endif
    }
    gl_FragColor = vec4(clamp(c, 0., 1.) * a * vLife, 0.);
  }`;

export const titleVertex = `
  attribute vec2 middle; attribute float order; uniform vec2 anchor; uniform float time, start, unit, aspect, white, still, shown; varying vec2 vUv; varying float vShow, vOrder, vX;
  void main() {
    vUv = uv; vOrder = order; vX = position.x;
    float k = mix(clamp((time - start - (order > 90. ? .16 : max(0., order) * .045)) / .13, 0., 1.), 1., still), back = 1. + 2.2 * pow(k - 1., 3.) + 1.2 * pow(k - 1., 2.);
    // 每個字從近處砸下來；底下的筆刷從左邊掃出來。
    vec2 p = order < 0. ? vec2(position.x * mix(k, 1., still), position.y) : middle + (position.xy - middle) * mix(2.6, 1., order > 90. ? 1. : back);
    p.x += p.y * .16; vShow = shown * smoothstep(0., .45, k) * (1. - smoothstep(.35, 1., white));
    // 畫面越方，字越小、越貼邊，才不會壓到手和臉。
    float fit = min(1., aspect / 1.95); vec2 spot = vec2(anchor.x * fit - aspect * .5, sign(anchor.y) * (.5 - (.5 - abs(anchor.y)) * fit));
    p = p * unit * fit * (1. + .25 * white) + spot + vec2((time - start) * .03 * (1. - still), 0.);
    gl_Position = vec4(p.x * 2. / aspect, p.y * 2., 0., 1.);
  }`;
export const titleFragment = `
  uniform sampler2D map, noise; uniform vec3 accent, deep; uniform float fade; varying vec2 vUv; varying float vShow, vOrder, vX;
  void main() {
    vec4 c;
    if (vOrder < 0.) {
      // 乾筆刷的橫條
      float bristle = texture2D(noise, vec2(vUv.x * .25, vUv.y * .9)).g, edge = smoothstep(0., .16, vUv.y + (bristle - .5) * .22) * smoothstep(1., .84, vUv.y + (bristle - .5) * .22) * smoothstep(1., .72, vUv.x + (bristle - .5) * .7) * smoothstep(0., .03, vUv.x);
      c = vec4(mix(deep * .75, accent, smoothstep(.16, .08, vUv.y)), 1.) * edge * .92;
    } else c = texture2D(map, vUv);
    gl_FragColor = c * vShow * fade;
  }`;
