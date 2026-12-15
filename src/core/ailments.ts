import { elements, type BattleData, type ElementName } from '../data/balance';
import type { Card, OrdinaryCard } from './battle';

export function clearAilments(hand: Card[], stunOnly = false) {
  const cleared: number[] = [];
  for (const c of hand) {
    if (!c.ailment || (stunOnly && c.ailment !== '暈眩')) continue;
    cleared.push(c.id);
    delete c.ailment;
  }
  return cleared;
}

// 命中前決定重複張數。亂數按實付牌中每種屬性首次出現的順序取用。
export function rollAilments(hand: Card[], paid: OrdinaryCard[], data: BattleData, random: () => number) {
  const chances = {} as Record<ElementName, number>;
  for (const element of elements) {
    const n = paid.filter(c => c.element === element).length;
    chances[element] = Math.min(100, data.chanceFactor * n * (n + 3) / 2);
  }
  let bonus = 0;
  const rolls = [...new Set(paid.map(c => c.element))].map(element => {
    const name = data.conditions[element];
    const chance = chances[element];
    const roll = random() * 100;
    const success = roll < chance;
    const repeated = success ? hand.filter(c => c.ailment === name).map(c => c.id) : [];
    bonus += repeated.length;
    return { element, name, chance, roll, success, repeated, marked: [] as number[] };
  });
  return { chances, rolls, bonus };
}

export type Affliction = ReturnType<typeof rollAilments>;

export function markAilments(hand: Card[], result: Affliction) {
  for (const roll of result.rolls) {
    if (!roll.success) continue;
    for (const c of hand) {
      if (c.element !== roll.element || c.ailment) continue;
      c.ailment = roll.name;
      roll.marked.push(c.id);
    }
  }
}
