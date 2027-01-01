import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DynamicDrawUsage, Mesh, OneFactor, ShaderMaterial } from 'three';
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

/** 一顆光點後面跟幾顆小的當尾巴。 */
const beads = 14;

/** 沿著線流動的光點，全部畫成一張網格，每格更新位置。 */
export class Sparks {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly grains: { readonly stream: Stream; readonly walk: (k: number) => [number, number]; readonly start: number; readonly back: number; readonly size: number }[] = [];
  private readonly data: Float32Array;

  constructor(streams: readonly Stream[], uniforms: Record<string, { value: unknown }>) {
    streams.forEach((stream, n) => {
      const walk = along(stream.path), { tail = 0 } = stream, many = tail ? beads : 1;
      for (let i = 0; i < stream.count; i++) for (let bead = 0; bead < many; bead++) this.grains.push({ stream, walk, start: (i + (n * .618) % 1) / stream.count, back: tail * bead / beads, size: stream.size * (1 - bead / many * .8) });
    });
    const corners: number[] = [], colors: number[] = [], index: number[] = [];
    this.grains.forEach(({ stream: { color } }, n) => {
      corners.push(-1, -1, 1, -1, -1, 1, 1, 1);
      for (let i = 0; i < 4; i++) colors.push(...color);
      index.push(n * 4, n * 4 + 2, n * 4 + 1, n * 4 + 1, n * 4 + 2, n * 4 + 3);
    });
    this.data = new Float32Array(this.grains.length * 12);
    const geometry = new BufferGeometry(), spots = new BufferAttribute(this.data, 3);
    spots.setUsage(DynamicDrawUsage);
    geometry.setAttribute('position', spots);
    geometry.setAttribute('corner', new BufferAttribute(new Float32Array(corners), 2));
    geometry.setAttribute('hue', new BufferAttribute(new Float32Array(colors), 3));
    geometry.setIndex(index);
    this.mesh = new Mesh(geometry, new ShaderMaterial({ uniforms, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, side: 2, vertexShader, fragmentShader }));
  }

  /** x、y 是原圖像素，z 是大小；還沒出發或已經到了的大小是 0。 */
  advance(time: number) {
    this.grains.forEach(({ stream, walk, start, back, size }, n) => {
      // 尾巴比頭晚到，整顆走完才重來。
      const long = 1 + (stream.tail ?? 0), k = (time / stream.seconds + start) % 1 * long - back, here = k > 0 && k < 1, [x, y] = walk(k), big = here ? size * Math.min(1, k * 9, (1 - k) * 12 + .25) : 0;
      for (let i = 0; i < 4; i++) this.data.set([x, y, big], n * 12 + i * 3);
    });
    this.mesh.geometry.attributes.position!.needsUpdate = true;
  }
}

const vertexShader = `
  attribute vec2 corner; attribute vec3 hue; uniform vec2 view; uniform vec3 camera; varying vec2 vAt; varying vec3 vHue;
  void main() {
    vAt = corner; vHue = hue;
    vec2 spot = (position.xy + corner * position.z - camera.xy) * camera.z / view;
    gl_Position = vec4(spot.x * 2. - 1., 1. - spot.y * 2., 0., 1.);
  }`;
const fragmentShader = `
  uniform float fade; varying vec2 vAt; varying vec3 vHue;
  void main() {
    float far = length(vAt), a = (smoothstep(1., 0., far) * .45 + smoothstep(.42, .1, far)) * fade;
    if (a < .004) discard;
    gl_FragColor = vec4(mix(vHue, vec3(1.), smoothstep(.4, .0, far) * .7) * a, 0.);
  }`;
