import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DynamicDrawUsage, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial } from 'three';
import type { Stream } from './types';

type Spot = readonly [number, number];
/** 折線照長度走，轉角抹圓。回傳某個比例的位置。 */
export function along(path: readonly Spot[]): (k: number) => [number, number] {
  const steps = [0];
  path.slice(1).forEach(([x, y], i) => steps.push(steps[i]! + Math.hypot(x - path[i]![0], y - path[i]![1])));
  const total = steps.at(-1)!;
  return k => {
    const far = Math.min(1, Math.max(0, k)) * total;
    let i = 1; while (i < path.length - 1 && steps[i]! < far) i++;
    const t = (far - steps[i - 1]!) / (steps[i]! - steps[i - 1]!), at = (n: number) => path[Math.min(path.length - 1, Math.max(0, n))]!;
    const [a, b, c, d] = [at(i - 2), at(i - 1), at(i), at(i + 1)];
    const bend = (n: 0 | 1) => .5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
    return [bend(0), bend(1)];
  };
}

/** 光點後面的拖尾分成幾節。 */
const joints = 18;

/** 沿著線流動的光點和它的拖尾，全部畫成一張網格，每格更新位置。 */
export class Sparks {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly runs: { readonly stream: Stream; readonly walk: (k: number) => [number, number]; readonly start: number }[] = [];
  private readonly data: Float32Array;

  constructor(streams: readonly Stream[], uniforms: Record<string, { value: unknown }>) {
    const corners: number[] = [], colors: number[] = [], index: number[] = [];
    const tile = ({ color }: Stream, spots: readonly number[], near: number, far: number) => {
      const n = corners.length / 2;
      corners.push(...spots);
      for (const lit of [near, near, far, far]) colors.push(...color, lit);
      index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
    };
    streams.forEach((stream, n) => {
      const walk = along(stream.path);
      for (let i = 0; i < stream.count; i++) {
        this.runs.push({ stream, walk, start: (i + (n * .618) % 1) / stream.count });
        tile(stream, [-1, -1, 1, -1, -1, 1, 1, 1], 1, 1);
        // 拖尾是一條越來越細、越來越淡的帶子。
        if (stream.tail) for (let j = 0; j < joints; j++) tile(stream, [0, -1, 0, 1, 0, -1, 0, 1], (1 - j / joints) ** 1.6 * .8, (1 - (j + 1) / joints) ** 1.6 * .8);
      }
    });
    this.data = new Float32Array(corners.length / 2 * 3);
    const geometry = new BufferGeometry(), spots = new BufferAttribute(this.data, 3);
    spots.setUsage(DynamicDrawUsage);
    geometry.setAttribute('position', spots);
    geometry.setAttribute('corner', new BufferAttribute(new Float32Array(corners), 2));
    geometry.setAttribute('hue', new BufferAttribute(new Float32Array(colors), 4));
    geometry.setIndex(index);
    this.mesh = new Mesh(geometry, new ShaderMaterial({ uniforms, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, side: 2, vertexShader, fragmentShader }));
  }

  /** x、y 是原圖像素，z 是大小；還沒出發或已經到了的大小是 0。拖尾的寬度直接算在 x、y 裡。 */
  advance(time: number) {
    let n = 0;
    const set = (x: number, y: number, z: number) => { this.data[n++] = x; this.data[n++] = y; this.data[n++] = z; };
    for (const { stream, walk, start } of this.runs) {
      // 尾巴比頭晚到，整顆走完才重來。
      const { size, tail = 0 } = stream, head = (time / stream.seconds + start) % 1 * (1 + tail), [x, y] = walk(head), big = head < 1 ? size * Math.min(1, head * 9, (1 - head) * 12 + .25) : 0;
      for (let i = 0; i < 4; i++) set(x, y, big);
      if (!tail) continue;
      const rib = (j: number) => {
        const k = Math.min(1, Math.max(0, head - tail * j / joints)), [x, y] = walk(k), [ax, ay] = walk(k - .01), [bx, by] = walk(k + .01), long = Math.hypot(bx - ax, by - ay) || 1, half = size * .55 * (1 - j / joints) * Math.min(1, .25 + k * 6);
        return [x - (by - ay) / long * half, y + (bx - ax) / long * half, x + (by - ay) / long * half, y - (bx - ax) / long * half] as const;
      };
      let before = rib(0);
      for (let j = 1; j <= joints; j++) { const now = rib(j); for (const [a, b, c, d] of [before, now]) { set(a, b, 0); set(c, d, 0); } before = now; }
    }
    this.mesh.geometry.attributes.position!.needsUpdate = true;
  }
}

const vertexShader = `
  attribute vec2 corner; attribute vec4 hue; uniform vec2 view; uniform vec3 camera; varying vec2 vAt; varying vec4 vHue;
  void main() {
    vAt = corner; vHue = hue;
    vec2 spot = (position.xy + corner * position.z - camera.xy) * camera.z / view;
    gl_Position = vec4(spot.x * 2. - 1., 1. - spot.y * 2., 0., 1.);
  }`;
// 一半疊加一半覆蓋：亮天空上也看得出是金色和藍綠色，不會全變白。
const fragmentShader = `
  uniform float fade; varying vec2 vAt; varying vec4 vHue;
  void main() {
    float far = length(vAt), a = min(1., smoothstep(1., 0., far) * .5 + smoothstep(.45, .1, far) * .8) * vHue.a * fade;
    if (a < .004) discard;
    gl_FragColor = vec4(mix(vHue.rgb, vec3(1.), smoothstep(.4, .0, far) * .7) * a, a * .6);
  }`;
