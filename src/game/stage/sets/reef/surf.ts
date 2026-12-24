import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MirroredRepeatWrapping, ShaderMaterial, type Texture } from 'three';
import { type Air, airy } from '../../air';
import { strips } from './atlas';
import { cutout } from './cards';
import { shoreZ } from './tide';

/** 一種浪同時有幾道。 */
const each = 3;
/** 三種浪各從多遠出發、離水線多遠時碎掉，以及流動一單位走完全程的幾分之幾。 */
const far = [-34, -46, -58] as const, near = [1.2, 2.6, 5] as const, pace = .03;

const pick = (values: readonly number[]) => `lane.x < .5 ? ${values[0]!.toFixed(1)} : lane.x < 1.5 ? ${values[1]!.toFixed(1)} : ${values[2]!.toFixed(1)}`;

/** 一道道捲向岸邊的手繪浪：從遠處升起、變高、到岸前碎掉。三種浪依階段調配，全部一次畫完。 */
export function surf(air: Air, look: ShaderMaterial['uniforms']): { mesh: Mesh<BufferGeometry, ShaderMaterial>; sort(flow: number, surge: number): void } {
  const map = look.waves!.value as Texture;
  map.wrapS = MirroredRepeatWrapping;
  const corner: number[] = [], lane: number[] = [], band: number[] = [];
  // 遠的先畫：同一種浪裡，出發時間由著色器決定先後，三種浪錯開三分之一。
  for (let order = 0; order < each; order++) strips.forEach(({ v, h, ratio }, kind) => {
    for (const [i, j] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]] as const) { corner.push(i, j, 0); lane.push(kind, (order + kind / 3) / each, order * .37 + kind * .21); band.push(v, h, ratio); }
  });
  const geometry = new BufferGeometry(), index = new BufferAttribute(new Uint16Array(corner.length / 3), 1);
  geometry.setIndex(index);
  for (const [name, list] of [['position', corner], ['lane', lane], ['band', band]] as const) geometry.setAttribute(name, new BufferAttribute(new Float32Array(list), 3));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...air.uniforms, ...look }, ...cutout, side: DoubleSide,
    vertexShader: `
      attribute vec3 lane, band; uniform float flow, roll, breaker, surf, surge; varying vec2 vUv; varying float vFar, vFade, vHigh, vX;
      void main() {
        float amount = lane.x < .5 ? roll : lane.x < 1.5 ? breaker : surf, t = fract(lane.y + flow * ${pace.toFixed(3)}), go = 1. - pow(1. - t, 1.25);
        float from = ${pick(far)}, to = ${shoreZ.toFixed(1)} + surge - (${pick(near)});
        float z = mix(from, to, go), rise = smoothstep(0., .45, t) * (1. - .92 * smoothstep(.80, 1., t));
        // 浪的長度固定，遠處重複比較多次；高度隨靠岸長高
        float span = lane.x < .5 ? 26. : lane.x < 1.5 ? 21. : 19., tall = band.z * span * rise * (.45 + .55 * amount), half1 = 24. + (14. - z) * 1.5;
        vec3 p = vec3(position.x * half1, position.y * tall - .05, z);
        vUv = vec2(p.x / span + lane.z * 3. + sin(flow * .2 + lane.z * 20.) * .02 + flow * (lane.z - .35) * .01, band.x + position.y * band.y);
        vFade = smoothstep(0., .22, t) * smoothstep(1., .90, t) * smoothstep(0., .35, amount); vHigh = position.y; vX = p.x;
        vec4 view = viewMatrix * vec4(p, 1.); vFar = -view.z; gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform sampler2D waves, brush; uniform vec3 shallow, mid, crest, foam, rim; uniform float flow, eclipse, flash; varying vec2 vUv; varying float vFar, vFade, vHigh, vX; ${airy}
      void main() {
        vec4 t = texture2D(waves, vUv); float lace = texture2D(brush, vec2(vX * .10, vHigh * .5 + flow * .03)).g;
        // 出現與消失都從泡沫網破開，不是整片變透明
        float a = t.a * smoothstep(0., .25, vFade * 1.25 - lace * .5 * (1. - vFade)); if (a < .004) discard;
        // 原圖是青綠色：把亮度換成現在的海色，白沫維持泡沫色
        float white = smoothstep(.30, .72, t.r), bright = dot(t.rgb, vec3(.2, .5, .3));
        vec3 sea = mix(mid * .86, crest, smoothstep(.22, .66, bright)); sea = mix(sea, shallow, .30);
        vec3 c = mix(sea, foam * mix(vec3(.78, .84, .97), vec3(1.), smoothstep(.55, .85, t.r)), white);
        c = mix(c, rim, .40 * eclipse * smoothstep(.55, 1., vHigh) * white);
        c = airy(c, vFar * .9) * (1. + flash * .25);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.) * a;
      }`,
  }));
  mesh.frustumCulled = false;
  // 浪輪流從遠處出發，每格由遠到近重排，近的才會蓋住遠的。
  let last = '';
  const sort = (flow: number, surge: number) => {
    const z = (id: number) => { const kind = id % 3, t = ((Math.floor(id / 3) + kind / 3) / each + flow * pace) % 1, to = shoreZ + surge - near[kind]!; return far[kind]! + (to - far[kind]!) * (1 - (1 - t) ** 1.25); };
    const order = Array.from({ length: each * 3 }, (_, id) => id).sort((a, b) => z(a) - z(b)), key = order.join();
    if (key === last) return;
    last = key;
    order.forEach((id, slot) => { for (let i = 0; i < 6; i++) index.setX(slot * 6 + i, id * 6 + i); });
    index.needsUpdate = true;
  };
  sort(0, 0);
  return { mesh, sort };
}
