import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial } from 'three';
import { cutout } from './cards';
import { buildings, type Lit, spotOn } from './layout';

type Look = ShaderMaterial['uniforms'];
const corners = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const;

/** 一群面向鏡頭的小片。每片四個亂數，位置由著色器決定。 */
function flock(count: number, uniforms: Look, vertexShader: string, fragmentShader: string, blend: object, fixed: readonly (readonly number[])[] = []) {
  const at: number[] = [], seed: number[] = [], corner: number[] = [], spot: number[] = [], trait: number[] = [];
  for (let i = 0; i < count; i++) {
    const s = [i * .6180339 % 1, i * .7548776 % 1, i * .5698402 % 1, (i * .3247179 + .37) % 1];
    for (const q of corners) { at.push(0, 0, 0); seed.push(...s); corner.push(...q); const own = fixed[i] ?? [0, 0, 0, 0, 0, 0]; spot.push(...own.slice(0, 4)); trait.push(...own.slice(4)); }
  }
  const geometry = new BufferGeometry();
  for (const [name, list, size] of [['position', at, 3], ['seed', seed, 4], ['corner', corner, 2], ['spot', spot, 4], ['trait', trait, 2]] as const) geometry.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  const mesh = new Mesh(geometry, new ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: DoubleSide, transparent: true, depthWrite: false, ...blend }));
  mesh.frustumCulled = false;
  return mesh;
}
const head = 'attribute vec4 seed, spot; attribute vec2 corner, trait; uniform float time;';

/** 窗戶、路燈和爐火的光暈。越暗的天色越明顯，爐火白天也看得到。 */
export function halos(lights: readonly Lit[], look: Look) {
  const spots = lights.map(({ on, at, size, power, kind }) => [...spotOn(on, ...at), size, power, kind === 'fire' ? 1 : kind === 'beacon' ? 2 : 0]);
  const mesh = flock(lights.length, look, `${head} uniform float lamps; varying vec2 vAt; varying float vPower;
    void main() {
      float kind = trait.y, size = spot.w, power = trait.x;
      float jump = .82 + .10 * sin(time * 9. + seed.x * 30.) + .08 * sin(time * 23. + seed.y * 40.), beat = .72 + .28 * sin(time * 1.5);
      vPower = power * (kind > 1.5 ? beat * (.30 + .75 * lamps) : kind > .5 ? jump * (.62 + .38 * lamps) : lamps * (.94 + .06 * sin(time * 2. + seed.z * 20.)));
      vAt = corner; vec4 view = viewMatrix * vec4(spot.xyz + vec3(0., 0., .12), 1.); view.xy += corner * size * (kind > .5 && kind < 1.5 ? .9 + .1 * jump : 1.); gl_Position = projectionMatrix * view;
    }`, `varying vec2 vAt; varying float vPower;
    void main() { float r = length(vAt), a = pow(max(0., 1. - r), 2.2); gl_FragColor = vec4(mix(vec3(1., .38, .07), vec3(1., .78, .36), a), a * vPower * .85);
      #include <colorspace_fragment>
    }`, { blending: AdditiveBlending }, spots);
  mesh.renderOrder = 0;
  return mesh;
}

/** 工坊煙囪的煙：一團一團往上飄、變大、散掉，和手繪雲一樣分亮暗兩階。 */
export function smoke(look: Look) {
  const [x, y, z] = spotOn(buildings.forge, .803, .965);
  const mesh = flock(11, look, `${head} uniform float wind; varying vec2 vAt; varying float vAge, vTone;
    void main() {
      float age = fract(time * .13 + seed.x), puff = (.20 + 1.05 * pow(age, .75)) * (.75 + .5 * seed.y); vAt = corner; vAge = age; vTone = seed.z;
      vec3 p = vec3(${x.toFixed(3)}, ${y.toFixed(3)}, ${(z - .05).toFixed(3)}) + vec3(wind * (1.9 * age * age + .5 * age) + .22 * sin(time * .8 + seed.w * 20.) * age, 3.6 * age + .05, seed.w * .04);
      float turn = seed.y * 6.28 + time * .25 * (seed.z - .5); vec2 q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * corner; vAt = q;
      vec4 view = viewMatrix * vec4(p, 1.); view.xy += corner * puff; gl_Position = projectionMatrix * view;
    }`, `uniform vec3 land, haze; uniform float lamps; varying vec2 vAt; varying float vAge, vTone;
    void main() {
      float r = length(vAt), lumps = .80 + .10 * sin(atan(vAt.y, vAt.x) * 5. + vTone * 20.), w = fwidth(r) + .02, a = smoothstep(lumps, lumps - w - .12 * vAge, r) * smoothstep(0., .05, vAge) * smoothstep(1., .42, vAge) * .82;
      if (a < .01) discard;
      vec3 c = mix(vec3(.80, .77, .90), vec3(1., .985, .96), smoothstep(-.12, -.02, dot(vAt, vec2(-.45, .75)))) * mix(land, vec3(1.), .25);
      c += vec3(.9, .36, .08) * smoothstep(.22, .0, vAge) * (.25 + .5 * lamps);
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb, 1.) * a;
    }`, cutout);
  mesh.renderOrder = -4;
  return mesh;
}

/** 爐口迸出的火星。 */
export function sparks(look: Look) {
  const [x, y, z] = spotOn(buildings.forge, .555, .27);
  const mesh = flock(16, look, `${head} varying vec2 vAt; varying float vAge;
    void main() {
      float age = fract(time * (.42 + .3 * seed.x) + seed.y); vAge = age; vAt = corner;
      vec3 p = vec3(${x.toFixed(3)}, ${y.toFixed(3)}, ${(z + .2).toFixed(3)}) + vec3((seed.z - .5) * (.7 + 1.5 * age) + .1 * sin(time * 5. + seed.w * 30.), 1.5 * age - .5 * age * age, 0.);
      vec4 view = viewMatrix * vec4(p, 1.); view.xy += corner * (.035 + .03 * seed.w) * (1. - age * .7); gl_Position = projectionMatrix * view;
    }`, `varying vec2 vAt; varying float vAge; void main() { float a = smoothstep(1., .5, abs(vAt.x) + abs(vAt.y)) * smoothstep(1., .5, vAge); gl_FragColor = vec4(mix(vec3(1., .62, .16), vec3(1., .22, .03), vAge), a);
      #include <colorspace_fragment>
    }`, { blending: AdditiveBlending });
  mesh.renderOrder = 0;
  return mesh;
}

/** 圖鑑館門前打轉的書頁。 */
export function pages(look: Look) {
  const [x, , z] = spotOn(buildings.codex, .6, 0);
  const mesh = flock(7, look, `${head} varying vec2 vAt; varying float vLit;
    void main() {
      float age = fract(time * .055 + seed.x), a = age * 11. + seed.y * 6.28, wide = 1.1 + 1.5 * age, flap = time * (1.6 + seed.z) + seed.w * 9.;
      vec3 p = vec3(${x.toFixed(3)} + cos(a) * wide, .7 + 5.6 * age, ${(z + .75).toFixed(3)} + sin(a) * .35);
      vec2 q = corner * vec2(.17 * (.25 + .75 * abs(cos(flap))), .22); float tilt = .5 * sin(flap * .7); q = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * q;
      q *= smoothstep(0., .08, age) * smoothstep(1., .86, age); vAt = corner; vLit = .82 + .18 * sign(cos(flap));
      vec4 view = viewMatrix * vec4(p, 1.); view.xy += q; gl_Position = projectionMatrix * view;
    }`, `uniform vec3 land; uniform float lamps; varying vec2 vAt; varying float vLit;
    void main() {
      vec3 c = vec3(1., .97, .88) * vLit; c = mix(c, vec3(.62, .50, .48), .55 * step(abs(vAt.x), .62) * step(abs(vAt.y), .7) * step(.5, fract(vAt.y * 3.2)));
      c = mix(c, vec3(.36, .22, .28), step(.84, max(abs(vAt.x), abs(vAt.y)))); gl_FragColor = vec4(c * mix(land, vec3(1.), .35 * lamps), 1.);
      #include <colorspace_fragment>
    }`, {});
  mesh.renderOrder = 0;
  return mesh;
}

/** 海鷗：下雨和黑日時不出來。 */
export function gulls(look: Look) {
  const mesh = flock(6, look, `${head} uniform float rain, eclipse; varying vec2 vAt; varying float vWing;
    void main() {
      float t = time * (.045 + .02 * seed.x) + seed.y, a = t * 6.28; vec3 p = vec3(cos(a) * (17. + 12. * seed.z) + 3., 10.5 + 5. * seed.w + sin(a * 2.) * .8, -52. + sin(a) * 14.);
      vAt = corner; vWing = sin(time * (4.2 + seed.x * 2.) + seed.w * 9.) * step(.35, fract(time * .11 + seed.z)) + .25; float away = step(.4, max(rain, eclipse));
      vec4 view = viewMatrix * vec4(p, 1.); view.xy += corner * vec2(-sign(sin(a)) * 1.25, .8) * (1. - away); gl_Position = projectionMatrix * view;
    }`, `uniform vec3 land; varying vec2 vAt; varying float vWing;
    void main() {
      float x = abs(vAt.x), arch = vWing * (.75 * x - .55 * x * x) * 1.5 - .1, wing = smoothstep(.17 * (1. - x) + .05, .17 * (1. - x) + .01, abs(vAt.y - arch)) * step(x, .98), body = smoothstep(1., .8, length((vAt - vec2(.05, -.08)) * vec2(3., 6.5)));
      float a = max(wing, body); if (a < .3) discard; gl_FragColor = vec4(mix(vec3(1.), vec3(.42, .45, .62), step(.72, x)) * land, a);
      #include <colorspace_fragment>
    }`, {});
  mesh.renderOrder = -5;
  return mesh;
}

/** 隨海風飄過的花瓣，讓畫面前後有深度。放晴的早晨最多。 */
export function petals(look: Look) {
  return flock(70, { ...look, white: { value: new Color('#ffffff') }, rose: { value: new Color('#ffc4d6') } }, `${head} uniform float petals; varying float vTone; varying vec2 vAt;
    void main() {
      // 以鏡頭為中心的一個盒子裡循環，走到哪都有
      vec3 box = vec3(14., 6., 16.), p = seed.xyz * box + vec3(time * (.55 + seed.w * .5), -time * (.16 + .2 * seed.y), time * .1);
      p.y += .25 * sin(time * 1.3 + seed.w * 30.);
      p = mod(p - cameraPosition, box) - box * .5 + cameraPosition; p.z -= 11.;
      float a = time * (1.2 + seed.w) + seed.x * 9.; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * (corner * vec2(.22 + .4 * abs(sin(a * .8)), 1.));
      vec4 view = viewMatrix * vec4(p, 1.); view.xy += q * (.028 + .03 * seed.z) * step(seed.w, petals); vTone = seed.y; vAt = corner;
      gl_Position = projectionMatrix * view;
    }`, `uniform vec3 white, rose, land; varying float vTone; varying vec2 vAt; void main() { if (abs(vAt.x) + abs(vAt.y) > 1.) discard; gl_FragColor = vec4(mix(rose, white, step(.4, vTone)) * land, 1.);
      #include <colorspace_fragment>
    }`, {});
}

/** 雨絲。 */
export function rain(look: Look) {
  const mesh = flock(260, look, `${head} uniform float rain; varying float vFade;
    void main() {
      vec3 box = vec3(22., 11., 20.), p = seed.xyz * box + vec3(time * 3.2, -time * (15. + 5. * seed.w), 0.);
      p = mod(p - cameraPosition, box) - box * .5 + cameraPosition; p.z -= 13.5; vFade = corner.y;
      vec4 view = viewMatrix * vec4(p, 1.); view.xy += (vec2(.012, 0.) * corner.x + vec2(-.075, .38) * corner.y) * step(seed.w, rain); gl_Position = projectionMatrix * view;
    }`, `varying float vFade; void main() { gl_FragColor = vec4(.80, .90, 1., .38 * smoothstep(-1., .6, vFade));
      #include <colorspace_fragment>
    }`, {});
  mesh.renderOrder = 4;
  return mesh;
}
