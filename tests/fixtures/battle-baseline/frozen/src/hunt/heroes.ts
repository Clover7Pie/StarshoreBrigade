import { cascade, partition, resolveMove, thunder } from './rules';
import { maxCharge } from './balance';
import { elementHit, previewElement, type WaveDamage } from './damage';
import { passiveFor } from './passives';
import { healthLimit } from './guard-passives';
import { attackPercent, handAttackBonus } from './attack-passives';

export const heroes = {
  homura: {
    name: '焰華', job: '狂戰士', element: 0,
    active: '爆炎斬', activeEffect: '優先燒首領下招的火牌，最多 8 張。每張基礎火傷 2 點，首領抽 1 張',
    passive: '燃燒', passiveEffect: '手上每消 1 張火牌多打 1 點',
  },
  yukino: {
    name: '雪乃', job: '守護騎士', element: 1,
    active: '冰晶護盾', activeEffect: '每張冰牌本波防禦＋1，保留冰牌',
    passive: '冰晶反擊', passiveEffect: '扣血前每個防禦空格造成 1 點基礎冰傷',
  },
  chidori: {
    name: '千鳥', job: '疾風劍士', element: thunder,
    active: '迅雷斬', activeEffect: '隨機斬 1 張雷牌，優先接連消',
    passive: '引雷', passiveEffect: '每波第二對可用雷牌配任意牌',
  },
  yozuki: {
    name: '夜月', job: '血月魔劍士', element: 3,
    active: '狂暴', activeEffect: '花 2 血，本波後續暗傷加倍',
    passive: '吸血', passiveEffect: '每失 1 血可計一段暗傷，每 15 點回 1 血',
  },
} as const;

export type Hero = keyof typeof heroes;
export const heroIds = Object.keys(heroes) as Hero[];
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
export function thunderTargets(row: readonly number[], canPick?: (index: number) => boolean) {
  const all = row.flatMap((color, i) => color === thunder && (!canPick || canPick(i)) ? [i] : []);
  const chains = all.filter(i => cascade(row, i).length > 1);
  return chains.length ? { indices: chains, canChain: true } : { indices: all, canChain: false };
}

export function selectThunder(row: readonly number[], random = Math.random, canPick?: (index: number) => boolean) {
  const { indices } = thunderTargets(row, canPick);
  return indices.length ? indices[Math.floor(random() * indices.length)] : -1;
}

export { maxHealth } from './guard-passives';
export const rageCost = 2, drainThreshold = 15;
const dark = heroes.yozuki.element;
type Caster = { hero: Hero; row: readonly number[]; charge: number; health: number };

// 先檢查可用性，不消耗亂數或充能。夜月手動施放不需手上有暗牌。
export function activeReady({ hero, row, charge, health }: Caster, rival: readonly number[] = [],
    canPick?: (index: number) => boolean) {
  if (charge !== maxCharge) return false;
  if (hero === 'yozuki') return health > rageCost;
  if (hero === 'chidori') return row.some((color, index) => color === thunder && (!canPick || canPick(index)));
  const cards = hero === 'homura' ? rival : row;
  return cards.includes(heroes[hero].element);
}

export function wantsRage({ health, row }: Pick<Caster, 'health' | 'row'>) {
  return health >= 5 && row.includes(dark);
}

type Drain = { health: number; chances: number; progress: number; passive?: string | null };

export function payHealth({ hero, health, chances }: Omit<Drain, 'progress'> & { hero: Hero }, loss: number) {
  const paid = Math.min(health, loss);
  return { health: health - paid, chances: hero === 'yozuki' ? chances + paid : chances };
}

// 每次只結算一段，已達血量上限仍扣掉整份的有效暗傷。
export function absorbDark({ health, chances, progress, passive }: Drain, damage: number) {
  const effective = chances > 0 && damage > 0 ? damage : 0;
  const accumulated = progress + effective;
  const healed = Math.min(healthLimit(passive) - health, Math.floor(accumulated / drainThreshold));
  return {
    health: health + healed, chances: effective ? chances - 1 : chances,
    progress: accumulated % drainThreshold, effective, healed,
  };
}

function doubleDark(hit: { damage: number[]; points: number }) {
  hit.points += hit.damage[dark];
  hit.damage[dark] *= 2;
}

export function followUp(hero: Hero, removed: readonly number[], enraged: boolean) {
  const hit = { removed, points: removed.length, depth: 7, damage: partition(removed, 1) };
  if (hero === 'yozuki' && enraged) doubleDark(hit);
  return hit;
}

const fire = heroes.homura.element;
const flameLimit = 8;

export function wantsFlames(cards: readonly number[], life: number, wave?: WaveDamage, percent = 0, hold = false) {
  const count = Math.min(flameLimit, cards.filter(color => color === fire).length);
  if (!hold && count === flameLimit) return true;
  const points = wave ? previewElement(wave, fire, count * 2, percent) : count * 2;
  return count > 0 && points >= life;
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
export function handMove(hero: Hero, row: readonly number[], steps: number[][], cut = false, chain = 0, enraged = false) {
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
  } else if (hero === 'yozuki' && enraged) {
    for (const hit of move.hits) doubleDark(hit);
    move.power = move.hits.reduce((sum, hit) => sum + hit.points, 0);
  }
  return { ...move, burn };
}

type Opening = Drain & {
  hero: Hero; enraged: boolean; passive?: string | null; fireRemoved: number; bossLife: number; damageWave: WaveDamage;
};

export function replayOpening(opening: Opening, row: readonly number[], steps: number[][]) {
  const move = handMove(opening.hero, row, steps, false, 0, opening.enraged);
  const wave = { ...opening.damageWave, carry: opening.damageWave.carry.slice() };
  const { passive } = opening;
  let drain = { health: opening.health, chances: opening.chances, progress: opening.progress };
  const hits = move.hits.map(raw => {
    const hit = elementHit(wave, raw, { percent: attackPercent({ passive, health: drain.health }) });
    if (opening.hero === 'yozuki' && hit.damage[dark]) drain = absorbDark({ ...drain, passive }, hit.damage[dark]);
    return hit;
  });
  const power = hits.reduce((sum, hit) => sum + hit.points, 0);
  const fixed = power < opening.bossLife
    ? handAttackBonus(opening.passive, opening.fireRemoved, hits.flatMap(hit => hit.removed), false).fixed : 0;
  return { ...move, hits, fixed, power: power + fixed };
}

type Defender = {
  damageWave?: WaveDamage; hero: Hero; row: readonly number[]; defense: number; health: number;
  passive?: string | null; shellUsed?: boolean;
};

export const iceShield = (row: readonly number[]) => row.filter(c => c === heroes.yukino.element).length;
export const outside = (p: Defender) => Math.max(0, p.row.length - p.defense);
// 甲殼只減輕承傷，不會增加防禦格、反擊或提前開放追擊。
export function outsideDamage(p: Defender) {
  const reduction = p.shellUsed ? 0 : passiveFor(p.passive)?.firstOutside ?? 0;
  return Math.max(0, outside(p) - reduction);
}
export function iceCounter(p: Defender) {
  if (p.hero !== 'yukino') return 0;
  const base = Math.max(0, p.defense - p.row.length);
  const percent = attackPercent(p);
  return p.damageWave ? previewElement(p.damageWave, heroes.yukino.element, base, percent)
    : Math.floor(base * (100 + percent) / 100);
}

// 以全員收招那刻的牌面一起算。出招中已勝利就不反擊，合力擊倒也免除框外與咆哮傷害。
export function defenseResult(players: readonly Defender[], boss: number, pendingRoar: number) {
  const counters = players.map(p => boss > 0 ? iceCounter(p) : 0);
  const defeated = boss <= counters.reduce((sum, points) => sum + points, 0);
  const roar = defeated ? 0 : pendingRoar;
  const losses = players.map(p => defeated ? 0 : Math.min(outsideDamage(p) + roar, p.health));
  return { counters, losses, roar };
}
