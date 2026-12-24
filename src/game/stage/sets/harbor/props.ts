import { BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, LatheGeometry, Mesh, PlaneGeometry, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { inkFill, InkKit, inkLeaf, inkLine } from '../../ink';

const wood = '#a9683c', woodLight = '#cf9058', iron = '#3d4468', stone = '#f0e2cc', brass = '#f2b637', glow = '#ffe9a0';
const rand = (seed: number) => { const x = Math.sin(seed * 127.1) * 43758.5453; return x - Math.floor(x); };

/** 一團樹葉：表面推出圓鼓鼓的葉叢，明暗由 `inkLeaf` 畫。 */
function leaves(kit: InkKit, x: number, y: number, z: number, r: number, seed: number, color: string, detail = 22) {
  const ball = new SphereGeometry(1, detail, Math.round(detail * .7)), position = ball.attributes.position as BufferAttribute, v = new Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const bump = 1 + .11 * Math.abs(Math.sin(v.x * 4.5 + seed) * Math.sin(v.y * 5 + seed * 2) * Math.sin(v.z * 4.5 + seed * 3)) + .045 * Math.sin(v.x * 13 + seed) * Math.sin(v.y * 12 + v.z * 11);
    position.setXYZ(i, v.x * bump, v.y * bump * .88, v.z * bump);
  }
  // 法線維持球面，整團的明暗才會柔順。
  kit.add(ball, color, { at: [x, y, z], size: r });
}
const green = '#6cc04f', blue = '#8fb4fa', pink = '#f9aecb';

/** 岸邊的木樁和垂下的鐵鍊。 */
function fence(kit: InkKit, from: number, to: number, z: number) {
  const n = Math.round((to - from) / 2.1), step = (to - from) / n;
  for (let i = 0; i <= n; i++) {
    const x = from + i * step;
    kit.add(new CylinderGeometry(.13, .16, .95, 8), '#b98256', { at: [x, .47, z] }).add(new CylinderGeometry(.17, .17, .1, 8), brass, { at: [x, .98, z] });
    if (i < n) for (let k = 0; k < 8; k++) {
      const t = (k + .5) / 8;
      kit.add(new BoxGeometry(step / 8 * .9, .06, .06), iron, { at: [x + t * step, .8 - .34 * 4 * t * (1 - t), z], turn: [0, 0, (t - .5) * .9] });
    }
  }
}

/** 碼頭邊的欄杆：會在地面投影。 */
export function railing(shoreZ: number): Group {
  const kit = new InkKit();
  fence(kit, -24, 7.2, shoreZ + .35); fence(kit, 15.8, 26, shoreZ + .35);
  return kit.build();
}

/** 露台的石階和花台，還有遠方的燈塔：不投影。 */
export function surroundings(edgeZ: number, terrace: number): Group {
  const kit = new InkKit(), leaf = new InkKit(), steps = 16, deep = .325;
  for (let i = 0; i < steps; i++) kit.add(new BoxGeometry(6.6, .2, deep + .02), i % 2 ? '#fbeacb' : '#f6dfbb', { at: [0, terrace - .1 - (i + 1) * terrace / steps, edgeZ - deep * (i + .5)] });
  for (const side of [-1, 1]) {
    for (let i = 0; i < steps; i += 2) kit.add(new BoxGeometry(.5, terrace - i * terrace / steps + .3, deep * 2 + .01), stone, { at: [side * 3.55, (terrace - i * terrace / steps + .3) / 2, edgeZ - deep * (i + 1)] });
    // 階梯頂端的花台，從標題往外看時當近景
    kit.add(new BoxGeometry(1.1, 3.62, 1.1), stone, { at: [side * 3.75, 1.81, edgeZ + .3] }).add(new BoxGeometry(1.3, .16, 1.3), '#fff4e0', { at: [side * 3.75, 3.66, edgeZ + .3] });
    for (let i = 0; i < 6; i++) leaves(leaf, side * 3.75 + (rand(i) - .5) * .8, 3.86 + .1 * rand(i + 3), edgeZ + .3 + (rand(i + 7) - .5) * .7, .3, i, green);
    for (let i = 0; i < 9; i++) leaves(leaf, side * 3.75 + (rand(i + 20) - .5) * 1.1, 4.02 + .18 * rand(i + 30), edgeZ + .45 + (rand(i + 40) - .3) * .5, .13, i, i % 3 ? blue : pink, 14);
  }
  // 遠方的燈塔和它的小島
  const lx = -2, lz = -118;
  kit.add(new IcosahedronGeometry(1, 3), point => point.y > .34 + .12 * Math.sin(point.x * 9) ? '#7cc27a' : '#c5a798', { at: [lx + 4, -1.4, lz - 4], size: [17, 4.6, 8] });
  kit.add(new CylinderGeometry(1.15, 1.7, 9, 14, 9), point => Math.abs(point.y - .9) < 1.1 ? '#f2705a' : '#fffaf0', { at: [lx, 4.6, lz] })
    .add(new CylinderGeometry(1.75, 1.75, .4, 14), iron, { at: [lx, 9.2, lz] }).add(new CylinderGeometry(.95, .95, 1.7, 10), glow, { at: [lx, 10.2, lz] }).add(new ConeGeometry(1.5, 1.5, 12), '#e0533f', { at: [lx, 11.8, lz] });
  return new Group().add(kit.build(), leaf.build(inkLeaf));
}

/** 隨風飄的三角旗。`time` 由場景每格更新。 */
export function pennant(color: string, length: number, tall: number): Mesh {
  const n = 12, at: number[] = [], y = (i: number) => tall / 2 * (1 - i / n);
  for (let i = 0; i < n; i++) { const a = i / n * length, b = (i + 1) / n * length; for (const p of [[a, -y(i)], [b, -y(i + 1)], [b, y(i + 1)], [a, -y(i)], [b, y(i + 1)], [a, y(i)]]) at.push(p[0]!, p[1]!, 0); }
  const flat = new BufferGeometry();
  flat.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  flat.computeVertexNormals();
  const kit = new InkKit().add(flat, color), group = kit.build(), mesh = group.children[0] as Mesh;
  (group.children[1] as Mesh<BufferGeometry, ReturnType<typeof inkLine>>).material.dispose();
  const material = mesh.material as ReturnType<typeof inkFill>;
  material.side = 2;
  material.uniforms.time = { value: 0 };
  material.vertexShader = material.vertexShader.replace('uniform float line;', 'uniform float line, time;')
    .replace('vec4 world = modelMatrix * vec4(position, 1.);', `vec3 moved = position; float k = position.x / ${length.toFixed(2)};
      moved.z += k * .32 * sin(position.x * 3.2 - time * 5.); moved.y += k * .16 * sin(position.x * 2.4 - time * 4.2); vec4 world = modelMatrix * vec4(moved, 1.);`);
  mesh.removeFromParent();
  mesh.frustumCulled = false;
  return mesh;
}
