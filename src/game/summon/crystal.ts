import { BufferAttribute, InstancedBufferGeometry, Vector3 } from 'three';

// 六角水晶的形狀和光澤。召喚演出和雪乃的戰鬥特效共用。

/** 一根六角水晶，底在原點，高 1、半徑 1。每個面各有自己的法線。 */
export function crystalShape() {
  const at: number[] = [], normal: number[] = [], edge: number[] = [], rows = [[.62, 0], [1, .16], [.86, .72], [0, 1]] as const;
  // edge：離三條邊多遠，用來描亮稜線；open 是四邊形中間那條對角線，不描。
  const tri = (a: Vector3, b: Vector3, c: Vector3, open = -1) => {
    for (let k = 0; k < 3; k++) edge.push(...[0, 1, 2].map(i => i === open || i === k ? 1 : 0));
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    for (const v of [a, b, c]) { at.push(v.x, v.y, v.z); normal.push(n.x, n.y, n.z); }
  };
  const spot = (row: number, side: number) => { const [r, y] = rows[row]!, a = side * Math.PI / 3 + .3; return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r); };
  for (let row = 0; row < 3; row++) for (let side = 0; side < 6; side++) {
    tri(spot(row, side), spot(row + 1, side), spot(row, side + 1), row < 2 ? 0 : -1);
    if (row < 2) tri(spot(row, side + 1), spot(row + 1, side), spot(row + 1, side + 1), 2);
  }
  const attribute = (list: number[]) => new BufferAttribute(new Float32Array(list), 3);
  return new InstancedBufferGeometry().setAttribute('position', attribute(at)).setAttribute('normal', attribute(normal)).setAttribute('edge', attribute(edge)) as InstancedBufferGeometry;
}

/** n 法線、v 往鏡頭的方向、y 高度 0～1、e 是 edge、shine 是滑過去的那道光在多高、foot 是根部被映亮多少。 */
export const crystalLight = `
  vec3 crystal(vec3 color, vec3 deep, vec3 n, vec3 v, float y, vec3 e, float shine, float foot, out float face) {
    n = normalize(n); face = max(0., dot(n, normalize(vec3(-.55, .45, .55)))); float rim = pow(1. - abs(dot(n, v)), 1.8);
    // 左上受光、右下偏深，尖端透亮，根部被地上的光映亮
    vec3 c = mix(deep * .42, color * .95, .10 + .80 * face); c = mix(c, vec3(.90, .97, 1.), smoothstep(.55, 1., face) * .45);
    c += color * (.42 * smoothstep(.45, 0., y) * foot + .30 * smoothstep(.55, 1., y)) + rim * .38 * mix(color, vec3(1.), .3);
    vec3 k = e / max(fwidth(e), vec3(1e-4)); float line = 1. - smoothstep(.6, 1.8, min(k.x, min(k.y, k.z)));
    return mix(c, vec3(.93, .98, 1.), line * .75) + vec3(1.) * smoothstep(.10, 0., abs(y - shine)) * .4;
  }`;
