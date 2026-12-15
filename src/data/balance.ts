// 首戰資料版本與規則版本分開，讓同一套規則可重現舊數值。
export const balance = {
  version: 'shore-3',
  revives: 2,
  rotation: 'weighted' as 'weighted' | 'cycle',
  ailments: true,
  chanceFactor: 5,
  conditions: { 火:'灼燒', 冰:'凍結', 電:'麻痺', 暗:'詛咒', 物:'暈眩' } as const,
  burnDraw: 1,
  freezeTime: 1,
  paralysisPenalty: 1,
  thresholds: [45, 30, 15],
  phaseDelay: 1,
  offerCount: 3,
  rerolls: 1,
  passives: {
    烈火之心: { fireTime: 0 },
    鋼鐵意志: { capacity: 2 },
    極速思維: { faster: 1 },
    禍福相依: { attack: 2 },
  },
  specials: {
    淨化: { attack:0, time:0, shield:0 },
    爆發: { attack:3, time:0, shield:0 },
    加速: { attack:0, time:-2, shield:0 },
    守護: { attack:0, time:0, shield:3 },
  },
  player: { hp: 6, time: 0, shield: 0 },
  dragon: { hp: 60, time: 5 },
  startingCards: 2,
  capacity: 7,
  charge: { draw: 5, time: 3 },
  waitOffset: 1,
  heavyShield: 1,
  minimumAttack: 0,
  minimumTime: 1,
  combo: [
    { name: '迅斬', cost: 1, attack: 2, time: 2 },
    { name: '迴旋斬', cost: 2, attack: 3, time: 3 },
    { name: '破浪斬', cost: 3, attack: 5, time: 5 },
  ],
  elements: {
    火: { attack: 2, time: 1, shield: 0, self: 0 },
    冰: { attack: 0, time: 0, shield: 1, self: 0 },
    電: { attack: -1, time: -1, shield: 0, self: 0 },
    暗: { attack: 2, time: 0, shield: 0, self: 1 },
    物: { attack: 1, time: 0, shield: 0, self: 0 },
  },
  intent: [
    { name: '翼掃', cost: 2, attack: 5, time: 7, weights: [60, 20, 0, 0] },
    { name: '月牙龍爪', cost: 3, attack: 7, time: 8, weights: [40, 55, 45, 20] },
    { name: '星霜吐息', cost: 4, attack: 8, time: 9, weights: [0, 25, 45, 45] },
    { name: '滿月咆哮', cost: 5, attack: 9, time: 10, weights: [0, 0, 10, 35] },
  ],
};

export type BattleData = typeof balance;

export type ElementName = keyof typeof balance.elements;
export type Ailment = typeof balance.conditions[ElementName];
export type Passive = keyof typeof balance.passives;
export type Special = keyof typeof balance.specials;
export type Upgrade = Passive | Special;
export const isPassive = (name: Upgrade): name is Passive => Object.hasOwn(balance.passives, name);
export const isSpecial = (name: ElementName | Special): name is Special => Object.hasOwn(balance.specials, name);
export const elements = Object.keys(balance.elements) as ElementName[];
