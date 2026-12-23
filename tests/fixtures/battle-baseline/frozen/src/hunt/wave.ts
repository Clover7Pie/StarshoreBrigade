import { waveDamage } from './damage';
import { beginEncounter, formAt, handColors, planTurn, type BossBattle } from './encounter';
import type { BossId } from './roster';
import { deal } from './rules';

export const baseDefense = 6;

type WaveSeat = {
  health: number;
  charge: number;
  ward: boolean;
  chances: number;
  progress: number;
  shellUsed: boolean;
  blessingStreak: number;
};

type HuntProgress<Opening> = {
  boss: number;
  aid: boolean;
  best: number;
  bestOpening: Opening;
  flawless: boolean;
};

type WaveBoss = { id: BossId; battle: BossBattle; weak: number; resist: number };

export function startHuntWave<Opening>(enemy: WaveBoss, wave: number, rivalCards: readonly number[],
    progress: HuntProgress<Opening>, seats: readonly WaveSeat[], { draw = deal, random = () => Math.random() } = {}) {
  const crew = seats.length;
  const form = formAt(progress.boss, crew, enemy.id);
  const plan = planTurn(enemy.id, form, crew, rivalCards, random, draw);
  const board = beginEncounter(enemy.battle, form, wave, plan.hands, random);
  const reserve = draw(plan.spell.size ** 2 * crew);
  const checkpoint = structuredClone(progress);
  const roster = seats.map(({ health, charge, ward, chances, progress, shellUsed, blessingStreak }) =>
    ({ health, charge, ward, chances, progress, shellUsed, blessingStreak }));
  const skillRolls: number[] = [];
  let drawIndex = 0;
  let skillIndex = 0;

  return {
    plan,
    restore() {
      drawIndex = 0;
      skillIndex = 0;
      const encounter = structuredClone(board);
      const seats = roster.map((seat, index) => ({
        ...seat,
        row: handColors(encounter, index),
        damageWave: waveDamage(enemy),
        defense: baseDefense,
        left: 2, continuing: false, chain: 0, power: 0, peak: 0, moves: [],
        frostIce: 0, blessingHealed: 0, counter: null, enraged: false, effective: 0, healed: 0,
        loss: 0, extraLoss: 0, blocked: 0, broken: 0, fireRemoved: 0, resonanceGain: null,
      }));
      return { ...structuredClone(checkpoint), encounter, seats, rivalCards: plan.left.slice() };
    },
    get drawn() { return drawIndex; },
    drawCards(count: number) {
      const cards = reserve.slice(drawIndex, drawIndex + count);
      drawIndex += count;
      return cards;
    },
    // 重播抽選值，技能仍以當時合法的目標判定。
    skillRoll() {
      return skillRolls[skillIndex++] ??= random();
    },
  };
}
