import { bosses } from './roster';

// 火、冰、雷、暗為一般牌，第五格留給各首領的終階屬性。
export const thunder = 2;
const normalColors = 4;
export const swords = {
  basic: { name: '星岸旅劍', art: '同色配對', span: 0, rule: '第一對選任意兩張同色牌', color: '#8ef5e6' },
  crab: { name: bosses.crab.blade, art: bosses.crab.art, span: 1, rule: '第一對也能配相鄰的兩張異色牌', color: '#ffb575' },
  dragon: { name: bosses.dragon.blade, art: bosses.dragon.art, span: 2, rule: '第一對也能配隔一張的兩張異色牌', color: '#d1b8ff' },
} as const;
export type Weapon = keyof typeof swords;
type Row = readonly number[];

export function deal(size: number) {
  return Array.from(crypto.getRandomValues(new Uint8Array(size)), value => value % normalColors);
}

// 劍技和引雷只改變起手資格。第二對可用引雷，此時不再套用劍技。
export function validPair(row: Row, a: number, b: number, surge = false, weapon: Weapon = 'basic') {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a === b ||
      a < 0 || b < 0 || a >= row.length || b >= row.length) return false;
  if (row[a] === row[b]) return true;
  if (surge) return row[a] === thunder || row[b] === thunder;
  return Math.abs(a - b) === swords[weapon].span;
}

// 每步保留原手牌的索引，讓動畫、傷害、充能都能讀到同一張牌。
// 只在這次消牌造成的新接縫檢查同色。多處同時接起算同一連，重疊只消一次。
export function cascade(colors: Row, first: number, second?: number) {
  let row = colors.map((color, id) => ({ color, id }));
  let drop = new Set(second === undefined ? [first] : [first, second]);
  const steps: number[][] = [];
  while (drop.size) {
    steps.push(row.filter(card => drop.has(card.id)).map(card => card.id));
    const seams = new Set<number>();
    const next: typeof row = [];
    for (const card of row) {
      if (drop.has(card.id)) seams.add(next.length);
      else next.push(card);
    }
    row = next;
    drop = new Set<number>();
    for (const i of seams) {
      if (i === 0 || i === row.length || row[i - 1].color !== row[i].color) continue;
      const color = row[i].color;
      for (let j = i - 1; j >= 0 && row[j].color === color; j--) drop.add(row[j].id);
      for (let j = i; j < row.length && row[j].color === color; j++) drop.add(row[j].id);
    }
  }
  return steps;
}

export function partition(colors: Row, weight: number) {
  const values = new Array<number>(normalColors + 1).fill(0);
  for (const color of colors) values[color] += weight;
  return values;
}

export const skillName = (depth: number) => depth >= 5 ? '破浪斬' : depth >= 3 ? '迴旋斬' : '迅斬';

export function resolveMove(colors: Row, steps: number[][], skill = false, previous = 0) {
  const hits = steps.map((indices, i) => {
    const cut = skill && i === 0;
    const depth = skill ? previous + i : i + 1;
    const removed = indices.map(id => colors[id]);
    const damage = partition(removed, cut ? 1 : depth);
    return { cut, depth, removed, count: indices.length, damage, points: damage.reduce((a, b) => a + b, 0) };
  });
  const count = hits.reduce((sum, hit) => sum + hit.count, 0);
  const power = hits.reduce((sum, hit) => sum + hit.points, 0);
  return { hits, count, power, extra: 0, skill, name: skill ? '迅雷斬' : skillName(hits.length) };
}
