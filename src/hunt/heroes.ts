import { cascade, resolveMove, thunder } from './rules';
import { maxCharge } from './skills';

export const heroes = {
  homura: {
    name: '焰華', job: '狂戰士', element: 0,
    active: '爆炎斬', activeEffect: '優先燒首領下招的火牌，最多 8 張。每張打 2 點，首領抽 1 張',
    passive: '燃燒', passiveEffect: '手上每消 1 張火牌多打 1 點',
  },
  yukino: {
    name: '雪乃', job: '守護騎士', element: 1,
    active: '冰晶護盾', activeEffect: '每張冰牌本波防禦＋1，保留冰牌',
    passive: '冰晶反擊', passiveEffect: '扣血前每個防禦空格反擊 1 點',
  },
  chidori: {
    name: '千鳥', job: '疾風劍士', element: thunder,
    active: '迅雷斬', activeEffect: '隨機斬 1 張雷牌，優先接連消',
    passive: '引雷', passiveEffect: '每波第二對可用雷牌配任意牌',
  },
  yozuki: {
    name: '夜月', job: '血月魔劍士', element: 3,
    active: '狂暴', activeEffect: '花 2 血，本波後續暗傷加倍',
    passive: '吸血', passiveEffect: '每失 1 血可累計一段暗傷，滿 15 回 1 血',
  },
} as const;

export type Hero = keyof typeof heroes;
export const heroIds = Object.keys(heroes) as Hero[];
export const isPreview = (hero: Hero) => hero === 'yozuki';
const defaultParty: Hero[] = ['chidori', 'homura', 'yukino', 'yozuki'];

export function partyFor(choices?: unknown) {
  if (!Array.isArray(choices)) return defaultParty.slice();
  return defaultParty.map((fallback, seat) => heroIds.find(id => id === choices[seat]) ?? fallback);
}

export function chargeAfter(charge: number, removed: readonly number[], hero: Hero) {
  const gain = removed.filter(color => color === heroes[hero].element).length;
  return Math.min(maxCharge, charge + gain);
}

export const surgeAllowed = (hero: Hero, pairsLeft: number) => hero === 'chidori' && pairsLeft === 1;

// 只取決於能否連消。連數較長不增加中選機率，電腦評估時也不抽籤。
export function thunderTargets(row: readonly number[]) {
  const all = row.flatMap((color, i) => color === thunder ? [i] : []);
  const chains = all.filter(i => cascade(row, i).length > 1);
  return chains.length ? { indices: chains, canChain: true } : { indices: all, canChain: false };
}

export function selectThunder(row: readonly number[], random = Math.random) {
  const { indices } = thunderTargets(row);
  return indices.length ? indices[Math.floor(random() * indices.length)] : -1;
}

// 先檢查可用性，不消耗亂數或充能。迅雷斬等到實際出招時才從候選中抽選。
export function activeTarget({ hero, row, charge }: { hero: Hero; row: readonly number[]; charge: number }, rival: readonly number[] = []) {
  const cards = hero === 'homura' ? rival : row;
  return charge === maxCharge ? cards.indexOf(heroes[hero].element) : -1;
}

const fire = heroes.homura.element;
const flameLimit = 8;

export function wantsFlames(cards: readonly number[], life: number) {
  const count = cards.filter(color => color === fire).length;
  return count >= flameLimit || count > 0 && count * 2 >= life;
}

export function selectFlames(cards: readonly number[], path: ReadonlySet<number>, random = Math.random) {
  const inside: number[] = [], outside: number[] = [];
  cards.forEach((color, i) => {
    if (color === fire) (path.has(i) ? inside : outside).push(i);
  });
  const indices = new Set<number>();
  for (const pool of [inside, outside]) {
    while (pool.length && indices.size < flameLimit) {
      const [index] = pool.splice(Math.floor(random() * pool.length), 1);
      indices.add(index);
    }
  }
  return { indices, points: indices.size * 2, draws: indices.size };
}

// 只在手牌實際消除時附加燃燒。追擊和爆炎斬另計，不重算這些牌。
export function handMove(hero: Hero, row: readonly number[], steps: number[][], cut = false, chain = 0) {
  const move = resolveMove(row, steps, cut, chain);
  let burn = 0;
  if (hero === 'homura') {
    for (const hit of move.hits) {
      const extra = hit.removed.filter(color => color === fire).length;
      hit.damage[fire] += extra;
      hit.points += extra;
      burn += extra;
    }
    move.power += burn;
  }
  return { ...move, burn };
}

type Defender = { hero: Hero; row: readonly number[]; defense: number; health: number };

export const iceShield = (row: readonly number[]) => row.filter(c => c === heroes.yukino.element).length;
export const outside = (p: Defender) => Math.max(0, p.row.length - p.defense);
export const iceCounter = (p: Defender) => p.hero === 'yukino' ? Math.max(0, p.defense - p.row.length) : 0;

// 以全員收招那刻的牌面一起算。出招中已勝利就不反擊，合力擊倒也免除框外與咆哮傷害。
export function defenseResult(players: readonly Defender[], boss: number, pendingRoar: number) {
  const counters = players.map(p => boss > 0 ? iceCounter(p) : 0);
  const defeated = boss <= counters.reduce((sum, points) => sum + points, 0);
  const roar = defeated ? 0 : pendingRoar;
  const losses = players.map(p => defeated ? 0 : Math.min(outside(p) + roar, p.health));
  return { counters, losses, roar };
}
