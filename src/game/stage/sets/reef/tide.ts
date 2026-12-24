import { BufferAttribute, BufferGeometry, Mesh, ShaderMaterial } from 'three';
import { type Air, airy } from '../../air';
import { skyLook } from './sky';

/** 平時的水線在哪（z）。角色站在 z=0，鏡頭在 z=14 往 -z 看。 */
export const shoreZ = -7.8;
/** 起伏的浪面：越靠岸越平，遠方也平，海平線才是直的。頂點和像素共用。 */
export const swellAt = `
  float swellAt(vec2 p, float bend) {
    float off = ${(shoreZ - 2).toFixed(1)} - p.y, on = smoothstep(0., 22., off) * smoothstep(260., 60., off);
    float a = pow(.5 + .5 * sin(p.y * .42 + bend * 5. - flow * 1.15), 2.4), b = pow(.5 + .5 * sin(p.y * .21 + p.x * .05 + bend * 7. - flow * .80), 2.);
    return (a * .55 + b * .75) * on;
  }`;

/** 橫排密度隨距離變：看得到浪形的地方密，近處的沙和遠處的海只要幾排。寬度隨距離張開，任何長寬比都蓋滿。 */
function flats(): BufferGeometry {
  const rows = [18, 10, 4, 0, -4, -8];
  for (let z = -10; z > -70; z -= 1.15) rows.push(z);
  for (let z = -72; z > -260; z *= 1.09) rows.push(z);
  rows.push(-420, -900);
  const cols = 56, at: number[] = [], index: number[] = [];
  rows.forEach((z, row) => {
    const half = 26 + Math.max(0, 14 - z) * 1.55;
    for (let i = 0; i <= cols; i++) at.push((i / cols * 2 - 1) * half, 0, z);
    if (row) for (let i = 0; i < cols; i++) { const a = (row - 1) * (cols + 1) + i, b = a + cols + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  geometry.setIndex(index);
  return geometry;
}

/** 一整片淺灘和海：沙、積水、岸邊白沫、透色的淺水到遠海，全部在同一個材質裡，之間沒有接縫。 */
export function tide(air: Air, look: ShaderMaterial['uniforms']): Mesh<BufferGeometry, ShaderMaterial> {
  const mesh = new Mesh(flats(), new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look },
    vertexShader: `
      uniform sampler2D brush; uniform float flow, swell; varying vec3 vAt; varying float vFar, vLift; ${swellAt}
      void main() {
        vec3 p = position; float bend = textureLod(brush, p.xz * .006, 3.).r;
        vLift = swellAt(p.xz, bend); p.y += vLift * swell; vAt = p;
        vec4 view = viewMatrix * vec4(p, 1.); vFar = -view.z; gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform sampler2D brush, prints; uniform float time, flow, swell, froth, surge, flood, glint, shadow, eclipse, flash;
      uniform vec3 sand, sandDark, shallow, mid, deep, crest, foam, shadeTint, rim; varying vec3 vAt; varying float vFar, vLift;
      ${airy} ${skyLook.replace('skyTop, haze;', 'skyTop;')}
      float cut(float v, float at) { float w = fwidth(v) * .8 + .012; return smoothstep(at - w, at + w, v); }
      void main() {
        vec2 p = vAt.xz; vec3 look = normalize(vAt - cameraPosition);
        vec4 wide = texture2D(brush, p * .021), near = texture2D(brush, p * vec2(.062, .085));
        // ── 水線：大彎小彎，加上一波波推上來又退回去 ──
        float bay = (texture2D(brush, vec2(p.x * .0105 + .3, .21)).r - .5) * 13. + (texture2D(brush, vec2(p.x * .031, .63)).r - .5) * 2.2;
        float wash = sin(flow * .62 + wide.r * 5. + p.x * .05), push = (.55 + .45 * froth) * wash;
        float line = ${shoreZ.toFixed(1)} + surge + bay * .8 + push, depth = line - p.y;
        // ── 沙：兩階色塊加上風吹的細紋 ──
        float grain = texture2D(brush, vec2(p.x * .075 + p.y * .02, p.y * .040 + near.r * .05)).b;
        vec3 c = mix(sand, sandDark, .55 * cut(wide.r * .7 + near.r * .3, .53));
        c = mix(c, sandDark, .30 * cut(grain, .60)); c = mix(c, sand * 1.05, .55 * cut(1. - grain, .60));
        #if LEVEL > 0
          c *= 1. - .07 * step(.80, texture2D(brush, p * .33).a) * smoothstep(26., 12., vFar);
        #endif
        // 剛退水的濕沙：暗一點，映著天色
        float reach = ${shoreZ.toFixed(1)} + surge + bay * .8 + (.55 + .45 * froth) * 1.15, damp = smoothstep(reach + 2.6 + flood * 3., reach - .4, p.y + near.r * 1.6);
        #if LEVEL > 1
          vec3 mirror = skyLook(atan(look.x, -look.z) + (near.r - .5) * .05, -look.y * 1.25 + .012 + (near.b - .5) * .05);
        #else
          vec3 mirror = mix(haze, skyTop * skyTint, .30);
        #endif
        vec3 wet = mix(sandDark * vec3(.80, .78, .86), mirror, .34); c = mix(c, wet, damp * .72);
        // ── 灘上的積水：邊緣俐落，靠近角色腳邊也有幾窪 ──
        float hollow = texture2D(brush, p * vec2(.040, .066) + vec2(.12, .37)).r + .10 * near.r - .02 * max(0., p.y);
        float brink = .70 - .14 * flood, pool = cut(hollow, brink);
        vec2 rippled = p * vec2(.11, .19) + vec2(time * .012, flow * .010);
        float net = texture2D(brush, rippled + (near.r - .5) * .06).g;
        vec3 water = mix(mix(shallow, wet, .22), mirror, .34); water = mix(water, foam, .26 * (1. - cut(net, .09)));
        c = mix(c, c * mix(shadeTint, vec3(1.), .70), .6 * cut(hollow, brink - .016)); c = mix(c, water, pool * .90);
        c = mix(c, mix(foam, sand, .25), .80 * (cut(hollow, brink - .003) - cut(hollow, brink + .005)));
        // ── 海：淺處透出沙色，往外一階一階變深 ──
        float wave = vLift, out1 = depth + (near.r - .5) * 3.;
        float strokes = texture2D(brush, p * vec2(.012, .050) + vec2(flow * .004, flow * .012)).b, fine = texture2D(brush, p * vec2(.035, .16) + vec2(-flow * .006, flow * .030)).b;
        vec3 sea = mix(shallow, mid, smoothstep(2., 17., out1 + 5. * (wide.r - .5))); sea = mix(sea, deep, smoothstep(20., 105., out1 + 26. * (strokes - .5)));
        sea = mix(sea, sea * vec3(.74, .84, .95), .50 * cut(strokes, .57) * smoothstep(3., 12., depth));
        sea = mix(sea, crest, .30 * cut(1. - fine, .60) * smoothstep(1., 7., depth) * smoothstep(170., 40., depth));
        // 浪頂透光、浪背偏深
        float slope = clamp(wave * 1.15 * (.35 + swell), 0., 1.);
        sea = mix(sea, crest, .62 * smoothstep(.42, .80, slope)); sea = mix(sea, deep * .92, .34 * smoothstep(.34, .06, slope) * smoothstep(8., 30., depth) * min(1., swell * 1.6));
        // 水底的光網，只在淺處
        #if LEVEL > 0
          float sun1 = texture2D(brush, p * vec2(.075, .13) + vec2(flow * .010, -flow * .013) + (near.r - .5) * .09).g;
          sea = mix(sea, foam, (.20 + .30 * glint) * (1. - cut(sun1, .10)) * smoothstep(.2, 1.6, depth) * smoothstep(13., 3., depth));
        #endif
        vec3 seen = mix(c * mix(vec3(1.), shallow, .55), sea, 1. - exp(-max(depth, 0.) * .62));
        // 遠海映著天的亮度
        seen = mix(seen, mix(haze, skyTop * skyTint, .35), .30 * smoothstep(30., 240., vFar));
        // ── 泡沫：水線白邊、後面跟著一兩道、浪頂碎浪 ──
        float lace = texture2D(brush, p * vec2(.085, .15) + vec2(flow * .004, -flow * .012)).g, rough = near.r * .6 + lace * .4;
        float rimline = smoothstep(-.02, .05, depth) * cut(1. - depth / (1.1 + 1.3 * rough + froth * .8), .28);
        float train = fract(depth * .155 + flow * .085 + (wide.r - .5) * 1.4 + (near.r - .5) * .35), rolling = smoothstep(.0, .10, train) * smoothstep(.34 + .30 * froth, .10, train);
        float trail = rolling * smoothstep(.4, 1.4, depth) * smoothstep(9. + 12. * froth, 4., depth) * cut(1. - lace, .60 - .22 * froth * rolling);
        float caps = cut(slope * (.50 + .75 * fine) , .86 - .34 * froth) * smoothstep(5., 14., depth) * smoothstep(210., 90., depth) * cut(froth, .2);
        float white = clamp(rimline + trail * (.55 + .4 * froth) + caps * .8, 0., 1.);
        c = mix(c, seen, smoothstep(-.02, .04, depth));
        // 水線外緣一道濕影，白沫才立得起來
        c = mix(c, c * mix(shadeTint, vec3(1.), .62), .5 * smoothstep(-.34, -.02, depth) * step(depth, 0.));
        // ── 礁石腳邊：影子和圍一圈的白沫（進場時先印好） ──
        vec2 at = vec2(p.x + 40., p.y + 52.) / vec2(80., 64.); vec4 mark = texture2D(prints, clamp(at, 0., 1.));
        c = mix(c, c * mix(shadeTint, vec3(1.), .34), mark.r * (.25 + shadow));
        float ring = mark.g + (rough - .5) * .34 + .06 * sin(flow * 1.7 + p.x * .9), sunk = max(smoothstep(-.1, .5, depth), pool);
        white = max(white, sunk * cut(ring, .52) * .95);
        #if LEVEL > 0
          white = max(white, sunk * .45 * (cut(ring, .30) - cut(ring, .37)));
        #endif
        c = mix(c, foam * mix(vec3(.80, .86, .97), vec3(1.), cut(lace + .3 * near.r, .34)), white);
        // ── 陽光：晴天是碎光點；日蝕時正下方有一道暖色光路 ──
        #if LEVEL > 0
          vec2 cell = p * vec2(.9, 1.5), id = floor(cell), q = fract(cell) - .5; float pick = texture2D(brush, (id + .5) / 96.).a;
          float star = smoothstep(.70, .72, pick) * smoothstep(.55, 1., sin(time * 2.6 + pick * 90.)) * smoothstep(.36, .05, abs(q.x) + abs(q.y) * 1.8);
          c = mix(c, vec3(1.), glint * star * smoothstep(1., 5., depth) * smoothstep(75., 30., vFar));
        #endif
        float path = exp(-pow((look.x / -look.z - sunAt.x) / (.050 + .05 * fine), 2.)) * cut(fine + .20 * wave, .50) * max(smoothstep(1., 6., depth), pool * .5);
        c += rim * path * .55 * smoothstep(.55, 1., eclipse);
        // 雲影
        float cloud = cut(texture2D(brush, p * vec2(.0050, .0100) + vec2(time * .0011, .4)).r, .56);
        c = mix(c, c * mix(shadeTint, vec3(1.), .72), cloud * shadow * .55);
        c = airy(c, vFar * .62); c = mix(c, haze, .55 * smoothstep(150., 620., vFar)) * (1. + flash * .22);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
    defines: { LEVEL: 2 },
  }));
  mesh.frustumCulled = false;
  return mesh;
}
