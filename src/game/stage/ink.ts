import { BackSide, BufferAttribute, BufferGeometry, Color, Euler, Group, Matrix4, Mesh, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise } from './noise';

/** 全場景共用的陽光方向：左上前方，和背景圖的打光一致。 */
export const sun = new Vector3(-.52, .78, .36).normalize();
export const haze = new Color('#d3e6fb');

type Triple = readonly [number, number, number];
export interface Place { readonly at?: Triple; readonly turn?: Triple; readonly size?: Triple | number }

/** 同一個位置的頂點取平均法線，描邊才不會在稜角裂開。 */
function smoothNormals(geometry: BufferGeometry) {
  const { position, normal } = geometry.attributes as Record<string, BufferAttribute>, sums = new Map<string, Vector3>(), keys: string[] = [];
  for (let i = 0; i < position!.count; i++) {
    const key = [position!.getX(i), position!.getY(i), position!.getZ(i)].map(value => value.toFixed(3)).join();
    keys.push(key);
    const sum = sums.get(key) ?? new Vector3();
    sum.x += normal!.getX(i); sum.y += normal!.getY(i); sum.z += normal!.getZ(i);
    sums.set(key, sum);
  }
  const out = new Float32Array(keys.length * 3);
  keys.forEach((key, i) => sums.get(key)!.clone().normalize().toArray(out, i * 3));
  geometry.setAttribute('hull', new BufferAttribute(out, 3));
}

const vertex = `
  attribute vec3 hull; attribute vec3 color; uniform float line;
  varying vec3 vColor, vNormal2; varying float vFar;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.);
    vFar = distance(world.xyz, cameraPosition);
    world.xyz += normalize(mat3(modelMatrix) * hull) * line * min(vFar, 90.);
    vColor = color; vNormal2 = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;
const fog = `vec3 airy(vec3 c, float far) { return mix(c, haze, .62 * (1. - exp(-max(0., far - 14.) * .011))); }`;

/** 分成亮、暗兩階的平塗材質，暗面偏紫。 */
export const inkFill = () => new ShaderMaterial({
  uniforms: { line: { value: 0 }, sun: { value: sun }, haze: { value: haze } },
  vertexShader: vertex,
  fragmentShader: `
    uniform vec3 sun, haze; varying vec3 vColor, vNormal2; varying float vFar; ${fog}
    void main() {
      float lit = dot(normalize(vNormal2), sun);
      vec3 c = vColor * mix(vec3(.50, .42, .70), vec3(1.), smoothstep(.0, .05, lit));
      c = mix(c, vColor * 1.12 + .02, smoothstep(.80, .84, lit));
      gl_FragColor = vec4(airy(c, vFar), 1.);
      #include <colorspace_fragment>
    }`,
});

/** 樹葉和花：顏色一樣分階，但交界用雜訊打散成一筆一筆的葉叢。 */
export const inkLeaf = () => {
  const material = inkFill();
  material.vertexShader = material.vertexShader.replace('varying float vFar;', 'varying float vFar; varying vec3 vAt;').replace('vColor = color;', 'vColor = color; vAt = position;');
  material.fragmentShader = `
    uniform vec3 sun, haze; varying vec3 vColor, vNormal2, vAt; varying float vFar; ${noise} ${fog}
    void main() {
      vec2 p = vec2(vAt.x + vAt.z * .7, vAt.y + vAt.z * .4);
      float dab = noise(p * 3.2) * .5 + noise(p * 8.5 + 4.) * .5 - .5, lit = dot(normalize(vNormal2), sun) + dab * 1.25, w = fwidth(lit) + .015;
      vec3 c = mix(vColor * vec3(.42, .55, .66), vColor, smoothstep(.10 - w, .10 + w, lit));
      c = mix(c, vColor * vec3(1.36, 1.22, .92) + vec3(.05, .05, .0), smoothstep(.50 - w, .50 + w, lit));
      gl_FragColor = vec4(airy(c, vFar), 1.);
      #include <colorspace_fragment>
    }`;
  return material;
};

/** 描邊：把外殼往外推一點，只畫背面。顏色取自物件本身，不用全黑。 */
export const inkLine = () => new ShaderMaterial({
  uniforms: { line: { value: .0021 }, haze: { value: haze } },
  side: BackSide,
  vertexShader: vertex,
  fragmentShader: `
    uniform vec3 haze; varying vec3 vColor; varying float vFar; ${fog}
    void main() {
      gl_FragColor = vec4(airy(mix(vColor * .22, vec3(.10, .045, .10), .45), vFar), 1.);
      #include <colorspace_fragment>
    }`,
});

/** 收集許多小零件，最後合併成兩次繪製（填色與描邊）。不會動的東西都用這個。 */
export class InkKit {
  private readonly parts: BufferGeometry[] = [];

  add(source: BufferGeometry, color: string | ((point: Vector3) => string), { at = [0, 0, 0], turn = [0, 0, 0], size = 1 }: Place = {}): this {
    const part = source.index ? source.toNonIndexed() : source.clone();
    source.dispose();
    for (const name of Object.keys(part.attributes)) if (name !== 'position' && name !== 'normal') part.deleteAttribute(name);
    const count = part.attributes.position!.count, colors = new Float32Array(count * 3), point = new Vector3();
    for (let i = 0; i < count; i++) {
      // 同一個三角形用同一色，色塊邊界才會俐落。
      if (typeof color === 'function') point.fromBufferAttribute(part.attributes.position as BufferAttribute, i - i % 3);
      new Color(typeof color === 'string' ? color : color(point)).toArray(colors, i * 3);
    }
    part.setAttribute('color', new BufferAttribute(colors, 3));
    smoothNormals(part);
    const scale = typeof size === 'number' ? new Vector3(size, size, size) : new Vector3(...size);
    part.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), scale));
    this.parts.push(part);
    return this;
  }

  build(fillWith = inkFill): Group {
    const geometry = mergeGeometries(this.parts), group = new Group();
    if (!geometry) throw Error('零件無法合併');
    for (const part of this.parts) part.dispose();
    this.parts.length = 0;
    const fill = new Mesh(geometry, fillWith()), line = new Mesh(geometry, inkLine());
    group.add(fill, line);
    return group;
  }
}
