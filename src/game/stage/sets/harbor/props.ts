import { BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, LatheGeometry, Mesh, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { inkFill, inkLine, InkKit } from '../../ink';

const wood = '#a9683c', woodLight = '#cf9058', iron = '#3d4468', stone = '#f0e2cc', brass = '#f2b637', glow = '#ffe9a0';
const rand = (seed: number) => { const x = Math.sin(seed * 127.1) * 43758.5453; return x - Math.floor(x); };

function lamp(kit: InkKit, x: number, z: number, y = 0) {
  kit.add(new CylinderGeometry(.2, .26, .3, 8), stone, { at: [x, y + .15, z] })
    .add(new CylinderGeometry(.055, .08, 2.7, 8), iron, { at: [x, y + 1.6, z] })
    .add(new TorusGeometry(.09, .035, 6, 12), brass, { at: [x, y + 2.2, z], turn: [Math.PI / 2, 0, 0] })
    .add(new CylinderGeometry(.2, .13, .42, 6), glow, { at: [x, y + 3.16, z] })
    .add(new CylinderGeometry(.16, .1, .07, 6), brass, { at: [x, y + 2.92, z] })
    .add(new ConeGeometry(.31, .26, 6), iron, { at: [x, y + 3.5, z] })
    .add(new SphereGeometry(.06, 8, 6), brass, { at: [x, y + 3.67, z] });
}

/** 一團樹葉：表面推得凹凸不平，顏色上亮下暗。 */
function leaves(kit: InkKit, x: number, y: number, z: number, r: number, seed: number, tones: readonly [string, string, string]) {
  const ball = new IcosahedronGeometry(1, 3), position = ball.attributes.position as BufferAttribute, v = new Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const bump = 1 + .13 * Math.sin(v.x * 7 + seed) * Math.sin(v.y * 8 + seed * 2) * Math.sin(v.z * 7 + seed * 3) + .05 * Math.sin(v.x * 17 + v.z * 13 + seed);
    position.setXYZ(i, v.x * bump, v.y * bump * .86, v.z * bump);
  }
  ball.computeVertexNormals();
  kit.add(ball, point => point.y - point.x * .35 + .22 * Math.sin(point.x * 6 + seed) * Math.sin(point.z * 6) > .42 ? tones[0] : point.y - point.x * .3 > -.28 ? tones[1] : tones[2], { at: [x, y, z], size: r });
}
const green = ['#b4e26a', '#6cbf55', '#3d9360'] as const, blue = ['#dbe6ff', '#8fb0f7', '#6b84dd'] as const, pink = ['#fff0f4', '#f7b3cc', '#d985b4'] as const;

function tree(kit: InkKit, x: number, z: number, h: number, seed: number) {
  kit.add(new CylinderGeometry(.13 * h / 4, .24 * h / 4, h * .6, 8), '#94603f', { at: [x, h * .3, z] });
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + seed, d = i ? h * .23 : 0;
    leaves(kit, x + Math.cos(a) * d, h * (.72 + .16 * rand(seed + i)) + (i ? 0 : h * .12), z + Math.sin(a) * d, h * (.2 + .05 * rand(seed * 3 + i)), seed + i, green);
  }
}

function bed(kit: InkKit, x: number, z: number, w: number, d: number, seed: number) {
  kit.add(new BoxGeometry(w, .42, d), stone, { at: [x, .21, z] }).add(new BoxGeometry(w + .14, .12, d + .14), '#fff4e0', { at: [x, .45, z] });
  const n = Math.round(w * 1.5);
  for (let i = 0; i < n; i++) {
    const px = x - w / 2 + (i + .5) * w / n, r = .34 + .12 * rand(seed + i);
    leaves(kit, px, .66, z + (rand(seed * 2 + i) - .5) * d * .4, r, seed + i, green);
    for (let k = 0; k < 2; k++) leaves(kit, px + (rand(seed + i * 7 + k) - .5) * .5, .84 + .2 * rand(i + k), z + d * .22 + .1 * k, .13 + .05 * rand(i * 3 + k), i + k, (i + k + seed) % 2 ? blue : pink);
  }
}

function crate(kit: InkKit, x: number, y: number, z: number, s: number, turn: number) {
  kit.add(new BoxGeometry(s * .92, s * .92, s * .92), wood, { at: [x, y + s / 2, z], turn: [0, turn, 0] });
  for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    const cos = Math.cos(turn), sin = Math.sin(turn), ox = a * s * .44, oz = b * s * .44;
    for (const h of [.07, .93]) kit.add(new BoxGeometry(a ? s * .1 : s, s * .13, b ? s * .1 : s), woodLight, { at: [x + ox * cos + oz * sin, y + s * h, z - ox * sin + oz * cos], turn: [0, turn, 0] });
  }
}
function barrel(kit: InkKit, x: number, z: number, s = 1) {
  const profile = [[.0, 0], [.3, 0], [.37, .3], [.39, .45], [.37, .6], [.3, .9], [0, .9]].map(([a, b]) => new Vector2(a! * s, b! * s));
  kit.add(new LatheGeometry(profile, 14), wood, { at: [x, 0, z] });
  for (const h of [.2, .7]) kit.add(new TorusGeometry(.355 * s, .03 * s, 5, 16), iron, { at: [x, h * s, z], turn: [Math.PI / 2, 0, 0] });
}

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

/** 岸上的東西：會在地面投影。 */
export function quay(shoreZ: number): Group {
  const kit = new InkKit(), z = shoreZ + .35;
  fence(kit, -21, 5.6, z); fence(kit, 9.6, 21, z);
  for (const [x, at] of [[-5.9, -2.2], [5.9, -2.2], [-8.2, -9.6], [8.6, -9.6], [-3.9, 6.6], [3.9, 6.6]] as const) lamp(kit, x, at);
  bed(kit, -9.2, -4.6, 3.6, 1.1, 1); bed(kit, -11.6, -9.4, 4, 1.2, 4); bed(kit, 10.2, -4.4, 3, 1.1, 8);
  tree(kit, -11.6, -7.2, 6.6, 2); tree(kit, -15.8, -10.4, 7.6, 5); tree(kit, -8.9, -.6, 5.6, 9); tree(kit, 15.2, -6.6, 6.4, 13);
  crate(kit, 7.6, 0, -6.2, .95, .3); crate(kit, 8.7, 0, -6.7, .85, -.2); crate(kit, 8.1, .95, -6.4, .7, .7);
  barrel(kit, 6.7, -7.1); barrel(kit, -6.9, -5.4, .95); barrel(kit, -7.6, -6, .85);
  return kit.build();
}

/** 露台的石階，還有水邊的棧橋、遠方小島和燈塔：不投影。 */
export function surroundings(edgeZ: number, terrace: number, shoreZ: number): Group {
  const kit = new InkKit(), steps = 16, deep = .325;
  for (let i = 0; i < steps; i++) kit.add(new BoxGeometry(6.6, .2, deep + .02), i % 2 ? '#fbeacb' : '#f6dfbb', { at: [0, terrace - .1 - (i + 1) * terrace / steps + .2 * 0, edgeZ - deep * (i + .5)] });
  for (const side of [-1, 1]) {
    for (let i = 0; i < steps; i += 2) kit.add(new BoxGeometry(.5, terrace - i * terrace / steps + .5, deep * 2 + .01), stone, { at: [side * 3.55, (terrace - i * terrace / steps + .5) / 2, edgeZ - deep * (i + 1)] });
    kit.add(new BoxGeometry(.8, 4.4, .8), stone, { at: [side * 3.6, 2.2, edgeZ + .3] }).add(new BoxGeometry(1, .2, 1), '#fff4e0', { at: [side * 3.6, 4.4, edgeZ + .3] });
  }
  // 棧橋
  for (let i = 0; i < 16; i++) kit.add(new BoxGeometry(2.6, .14, .66), i % 3 ? woodLight : '#bf8350', { at: [7.6, -.06, shoreZ - .4 - i * .72] });
  for (let i = 0; i < 5; i++) for (const side of [-1, 1]) kit.add(new CylinderGeometry(.15, .17, 2.6, 8), wood, { at: [7.6 + side * 1.35, -.2, shoreZ - 1 - i * 2.5] });
  // 遠景：小島、岩岸、燈塔
  for (const [x, zz, w, h, seed] of [[-34, -118, 15, 5, 1], [-48, -128, 20, 8, 2], [-23, -112, 6, 2, 3], [62, -150, 26, 7, 4], [84, -156, 24, 11, 5]] as const) {
    kit.add(new IcosahedronGeometry(1, 3), point => point.y > .34 + .12 * Math.sin(point.x * 9 + seed) ? '#7cc27a' : '#c5a798', { at: [x, -1.4, zz], size: [w, h, w * .5] });
  }
  const lx = -25, lz = -112;
  kit.add(new CylinderGeometry(1.15, 1.7, 9, 14), point => Math.abs(point.y - .6) < 1.2 ? '#f2705a' : '#fffaf0', { at: [lx, 4.6, lz] })
    .add(new CylinderGeometry(1.75, 1.75, .4, 14), iron, { at: [lx, 9.2, lz] }).add(new CylinderGeometry(.95, .95, 1.7, 10), glow, { at: [lx, 10.2, lz] }).add(new ConeGeometry(1.5, 1.5, 12), '#e0533f', { at: [lx, 11.8, lz] });
  return kit.build();
}

/** 停在棧橋旁的帆船。原點在水線中央，船頭朝 -x。 */
export function ship(): Group {
  const kit = new InkKit(), long = 6.4, rows = 7, cols = 22, points: Vector3[][] = [];
  for (let r = 0; r <= rows; r++) points.push(Array.from({ length: cols + 1 }, (_, c) => {
    const u = c / cols * 2 - 1, v = r / rows, sheer = 1.55 + .95 * u * u + (u < 0 ? .3 * u * u : 0);
    const rake = 1 + (u < 0 ? .13 : .05) * v, wide = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), u < 0 ? 2.1 : 5)), .7) * (.75 + 1.15 * Math.sqrt(v)) * .93;
    return new Vector3(u * long * rake * (.86 + .14 * v), -.6 + v * (sheer + .6), wide);
  }));
  const at: number[] = [], quad = (a: Vector3, b: Vector3, c: Vector3, d: Vector3) => { for (const p of [a, b, c, a, c, d]) at.push(p.x, p.y, p.z); };
  const flip = (p: Vector3) => new Vector3(p.x, p.y, -p.z);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const [a, b, d, e] = [points[r]![c]!, points[r]![c + 1]!, points[r + 1]![c + 1]!, points[r + 1]![c]!];
    quad(a, b, d, e); quad(flip(b), flip(a), flip(e), flip(d));
  }
  const surface = (list: number[]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(list), 3)); g.computeVertexNormals(); return g; };
  const bandOf = (x: number) => -.6 + (1.55 + .95 * (x / long) ** 2 + .6);
  kit.add(surface(at), p => { const v = p.y / bandOf(p.x); return v < .42 ? '#1d9c97' : v < .53 ? brass : '#fffaf0'; });
  // 甲板與船舷
  const deck: number[] = [], top = points[rows]!;
  for (let c = 0; c < cols; c++) { const a = top[c]!, b = top[c + 1]!, low = (p: Vector3) => new Vector3(p.x, p.y - .28, p.z * .97); const [p, q] = [low(a), low(b)]; for (const k of [p, q, flip(q), p, flip(q), flip(p)]) deck.push(k.x, k.y, k.z); }
  kit.add(surface(deck), woodLight);
  for (let c = 0; c < cols; c++) for (const side of [-1, 1]) {
    const a = top[c]!, b = top[c + 1]!, len = a.distanceTo(b);
    kit.add(new BoxGeometry(len * 1.06, .13, .16), wood, { at: [(a.x + b.x) / 2, (a.y + b.y) / 2, side * (a.z + b.z) / 2], turn: [0, -side * Math.atan2(b.z - a.z, b.x - a.x), Math.asin((b.y - a.y) / len)] });
  }
  kit.add(new BoxGeometry(2.3, .95, 1.9), '#fffaf0', { at: [4.4, 2.35, 0] }).add(new BoxGeometry(2.6, .16, 2.2), '#1d9c97', { at: [4.4, 2.9, 0] });
  for (const x of [3.75, 4.4, 5.05]) kit.add(new BoxGeometry(.36, .4, .06), '#7ec7f3', { at: [x, 2.45, .96] });
  kit.add(new CylinderGeometry(.07, .13, 3.4, 8), wood, { at: [-7.4, 3.3, 0], turn: [0, 0, Math.PI / 2 - .36] });
  // 桅杆、橫桁、收起一半的帆
  const mast = (x: number, h: number, w: number) => {
    kit.add(new CylinderGeometry(.08, .17, h, 8), wood, { at: [x, 1.2 + h / 2, 0] }).add(new SphereGeometry(.15, 8, 6), brass, { at: [x, 1.25 + h, 0] });
    for (const [t, s] of [[.52, 1], [.84, .72]] as const) {
      const y = 1.2 + h * t, half = w * s;
      kit.add(new CylinderGeometry(.06, .06, half * 2.1, 6), wood, { at: [x, y, 0], turn: [Math.PI / 2 - .0, .0, 0] });
      kit.add(new CylinderGeometry(.06, .06, half * 2.1, 6), wood, { at: [x, y + .01, 0], turn: [0, 0, Math.PI / 2] });
      for (let i = 0; i < 4; i++) kit.add(new SphereGeometry(1, 12, 8), i % 2 ? '#fff6df' : '#ffeecb', { at: [x + (i - 1.5) * half * .5, y - .34 * s, .1], size: [half * .3, .42 * s, .24] });
    }
  };
  mast(-2.4, 7.4, 2.1); mast(1.9, 8.4, 2.4);
  return kit.build();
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
