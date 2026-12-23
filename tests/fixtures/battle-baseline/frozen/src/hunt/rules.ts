import { bosses, elements, type BossId } from './roster';

// 火、冰、雷、暗為一般牌，第五格留給各首領的終階屬性。
export const thunder = 2;
const normalColors = 4;
type Row = readonly number[];
type Pair = (row: Row, a: number, b: number) => boolean;
type Sword = { name: string; art: string; color: string; rule: string; pair: Pair };
const distance = (span: number): Pair => (_, a, b) => Math.abs(a - b) === span;

function sword(source: BossId, color: string, rule: string, pair: Pair) {
  const { blade: name, art } = bosses[source];
  return { name, art, color, rule: '第一對也能配' + rule, pair };
}

const fire = 0, ice = 1, dark = 3;
function elementalSword(source: BossId, color: string, first: number, second: number) {
  return sword(source, color, elements[first] + '＋' + elements[second], (row, a, b) =>
    (row[a] === first && row[b] === second) || (row[b] === first && row[a] === second));
}

export const swords = {
  basic: { name: '星岸旅劍', art: '同色配對', rule: '第一對選任意兩張同色牌', color: '#8ef5e6', pair: () => false },
  crab: sword('crab', '#ffb575', '相鄰的兩張異色牌', distance(1)),
  dragon: sword('dragon', '#d1b8ff', '隔一張的兩張異色牌', distance(2)),
  lava: elementalSword('lava', '#ff9475', fire, dark),
  frost: sword('frost', '#97deff', '從兩端數起位置相同的異色牌', (row, a, b) => a + b === row.length - 1),
  forest: elementalSword('forest', '#a1f0a8', ice, dark),
  thunder: elementalSword('thunder', '#ffe467', fire, thunder),
  sand: sword('sand', '#ffdb88', '隔兩張的兩張異色牌', distance(3)),
  silk: elementalSword('silk', '#e8a4ff', thunder, dark),
  stone: elementalSword('stone', '#8edcd9', ice, thunder),
  eclipse: elementalSword('eclipse', '#ff9aba', fire, ice),
} satisfies Record<BossId | 'basic', Sword>;
export type Weapon = keyof typeof swords;
export const recipe = { ore: 3, core: 1 };

export function deal(size: number) {
  return Array.from(crypto.getRandomValues(new Uint8Array(size)), value => value % normalColors);
}

// 劍技和引雷只改變起手資格。第二對可用引雷，此時不再套用劍技。
export function validPair(row: Row, a: number, b: number, surge = false, weapon: Weapon = 'basic') {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a === b ||
      a < 0 || b < 0 || a >= row.length || b >= row.length) return false;
  if (row[a] === row[b]) return true;
  if (surge) return row[a] === thunder || row[b] === thunder;
  return swords[weapon].pair(row, a, b);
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
