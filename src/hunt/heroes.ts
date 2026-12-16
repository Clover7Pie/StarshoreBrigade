import { cascade, thunder } from './rules';
import { maxCharge } from './skills';

export const heroes = {
  homura: {
    name: '焰華', job: '狂戰士', element: 0,
    active: '爆炎斬', activeEffect: '燒掉首領最多 8 張火牌，每張打 2 點',
    passive: '燃燒', passiveEffect: '每消 1 張火牌多打 1 點',
  },
  yukino: {
    name: '雪乃', job: '守護騎士', element: 1,
    active: '冰晶護盾', activeEffect: '手上每張冰牌讓本波防禦加 1 格',
    passive: '冰晶反擊', passiveEffect: '收招時每個防禦空格反擊 1 點',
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
export function activeTarget({ hero, row, charge }: { hero: Hero; row: readonly number[]; charge: number }) {
  return charge === maxCharge ? row.indexOf(heroes[hero].element) : -1;
}
