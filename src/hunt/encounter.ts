import { attackPath } from './attack-path';
import { bosses, type BossId } from './roster';
import type { DamageBonus, WaveDamage } from './damage';
import { defenseResult } from './heroes';
import { cascade, deal, validPair, type Weapon } from './rules';
import { queueWebTargets } from './web-links';

export const formHP = (form: number, crew: number) => [204, 162, 114, 60, 0][form] * crew;
export const formAt = (life: number, crew: number) =>
  life <= formHP(3, crew) ? 3 : life <= formHP(2, crew) ? 2 : life <= formHP(1, crew) ? 1 : 0;
export const bonusAt = (count: number, crew: number) => count >= 70 * crew ? 4 : count >= 40 * crew ? 2 : 0;

export function spellAt(id: BossId, form: number, crew: number, count: number) {
  const baseSize = 18 + 2 * form, bonus = bonusAt(count, crew);
  return { ...bosses[id].moves[form], form, baseSize, bonus, size: baseSize + bonus };
}

// 試招只預演路徑，傳入 null 不抽終階牌。蓄力看補抽前牌量，只有送入手牌的牌能轉屬。
export function planTurn(id: BossId, form: number, crew: number, saved: readonly number[],
    roll: (() => number) | null = Math.random, draw = deal) {
  const spell = spellAt(id, form, crew, saved.length);
  const { used, dest, batches } = attackPath(spell, crew, saved.length);
  const topUp = Math.max(0, spell.size * crew - saved.length);
  const source = topUp ? saved.concat(draw(topUp)) : saved.slice();
  if (form === 3 && roll) for (const i of used) if (roll() < .2) source[i] = 4;
  const left = source.filter((_, i) => !used.has(i));
  const hands = dest.map(ids => ids.map(i => source[i]));
  return { source, spell, dest, hands, left, batches, topUp };
}

// id 在整波所有排間唯一，合攏、移位和跨排連動都沿用原牌，不拿索引當身分。
export type HandCard = {
  id: number;
  color: number;
  mark?: { icon: string; label: string; locked?: boolean; link?: number };
};

// 可複製的波初快照。所有可變機制留在這裡，不寫入共用的首領定義。
export type Encounter = {
  form: number;
  wave: number;
  rows: HandCard[][];
  pairs: number[];
  counts: number[];
  pending: number[];
  flags: Record<string, number>;
};

export type AttackKind = 'first' | 'second' | 'follow' | 'skill';
export type HitEvent = {
  seat: number;
  kind: AttackKind;
  depth: number;
  ids: readonly number[];
  cut?: boolean;
};
type HitEffects = { heal?: number; scatter?: number; crack?: boolean };

export type TacticField = { rivalCount: number };

export type BossBattle = {
  mark?: string;
  bonus?(ctx: Encounter, seat: number, kind: AttackKind): Omit<DamageBonus, 'fixed'>;
  score?(ctx: Encounter, seat: number, steps: readonly (readonly number[])[], field?: TacticField): number;
  followScore?(ctx: Encounter, seat: number, field?: TacticField): number;
  danger?(remaining: readonly HandCard[]): number;
  stageState?(ctx: Encounter): string;
  forecast?(ctx: Encounter, nextForm: number): string;
  holdSkill?(ctx: Encounter, color: number): boolean;
  hint?(ctx: Encounter): string;
  lane?(ctx: Encounter, seat: number): string;
  finish?(ctx: Encounter): { roar?: number; teamHit?: number; losses?: readonly number[] };
  hit?(ctx: Encounter, hit: HitEvent & { cards: HandCard[]; follow: boolean }): HitEffects | void;
  afterPair?(ctx: Encounter, seat: number): void;
  setup?(ctx: Encounter, roll: () => number): void;
};

export function selectable(ctx: Encounter, seat: number, index: number) {
  const card = ctx.rows[seat][index];
  return !!card && !card.mark?.locked;
}

function keepOpening(cards: HandCard[]) {
  if (!cards.some(card => card.mark?.locked)) return;
  const free = cards.filter(card => !card.mark?.locked);
  if (new Set(free.map(c => c.color)).size < free.length) return;
  // 只調整冰封目標，不重抽屬性或擅自解凍。
  const pair = cards.find(a => cards.some(b => a !== b && a.color === b.color));
  if (!pair || free.length < 2) throw Error('冰封後無法保留同色起手');
  const targets = free.filter(c => c.color !== pair.color);
  const sameColor = cards.filter(c => c.color === pair.color);
  sameColor.sort((a, b) => Number(!!a.mark?.locked) - Number(!!b.mark?.locked));
  for (const card of sameColor.slice(0, 2)) {
    if (!card.mark?.locked) continue;
    const other = targets.pop()!;
    [card.mark, other.mark] = [other.mark, card.mark];
  }
}

export function beginEncounter(battle: BossBattle, form: number, wave: number,
    hands: readonly (readonly number[])[], roll = Math.random): Encounter {
  let id = 0;
  const rows = hands.map(hand => hand.map(color => ({ id: id++, color })));
  const ctx: Encounter = {
    form, wave, rows, pairs: rows.map(() => 0), counts: [0, 0, 0, 0, 0], pending: [], flags: {},
  };
  battle.setup?.(ctx, roll);
  rows.forEach(keepOpening);
  return ctx;
}

export const handColors = (ctx: Encounter, seat: number) => ctx.rows[seat].map(card => card.color);

// life 為本段傷害已扣完的生命。回復量留到整次行動和固定追加都完成後使用。
export function applyHit(battle: BossBattle, ctx: Encounter, event: HitEvent, life: number) {
  const { seat, ids, kind } = event;
  const row = ctx.rows[seat];
  const follow = kind === 'follow';
  const cards = follow ? [] : row.filter(card => ids.includes(card.id));
  if (cards.length) {
    ctx.rows[seat] = row.filter(card => !ids.includes(card.id));
    for (const card of cards) ctx.counts[card.color]++;
  }
  if (life <= 0) ctx.pending.length = 0;
  else queueWebTargets(ctx, cards);
  const effects = life > 0 && (cards.length || follow)
    ? battle.hit?.(ctx, { ...event, cards, follow }) : undefined;
  return { heal: effects?.heal ?? 0, scatter: effects?.scatter ?? 0, crack: !!effects?.crack };
}

export function bossHealing(ctx: Encounter, life: number, requested: number) {
  return life > 0 ? Math.min(requested, Math.max(0, formHP(0, ctx.rows.length) - life)) : 0;
}

// 只有一整對（含該次合攏）結束才計次和移位，主動技、援護及追擊都不經此處。
export function completePair(battle: BossBattle, ctx: Encounter, seat: number) {
  ctx.pairs[seat]++;
  battle.afterPair?.(ctx, seat);
}

type Defender = Parameters<typeof defenseResult>[0][number];

export function counterSeat(battle: BossBattle, ctx: Encounter, seat: number, p: Defender) {
  if (p.hero !== 'yukino' || !p.damageWave || !battle.bonus) return p;
  return { ...p, damageWave: attackDamage(battle, ctx, seat, 'skill', p.damageWave) };
}

export function settleEncounter(battle: BossBattle, ctx: Encounter,
    players: readonly Defender[], life: number) {
  if (life > 0 && ctx.pending.length) throw Error('跨排連動尚未結束');
  const effects = life > 0 ? battle.finish?.(ctx) : undefined;
  const defenders = players.map((p, i) => counterSeat(battle, ctx, i, p));
  const result = defenseResult(defenders, life, effects?.roar ?? 0);
  const remaining = life - result.counters.reduce((n, hit) => n + hit, 0);
  const teamHit = remaining > 0 ? effects?.teamHit ?? 0 : 0;
  const won = remaining <= teamHit;
  // 額外承傷接在原本的框外與咆哮之後，只顯示實際扣掉的血量。
  const extra = players.map((p, i) => won ? 0 : Math.min(p.health - result.losses[i], effects?.losses?.[i] ?? 0));
  const losses = result.losses.map((loss, i) => won ? 0 : loss + extra[i]);
  const dead = players.some((p, i) => p.health <= losses[i]);
  return { counters: result.counters, teamHit, roar: won ? 0 : result.roar, extra, losses, won, dead };
}

// 同一次行動（含整段合攏）只取一次倍率；共用原排的小數餘額，下一刀不繼承本刀倍率。
export function attackDamage(battle: BossBattle, ctx: Encounter, seat: number, kind: AttackKind,
    base: WaveDamage): WaveDamage {
  const bonus = battle.bonus?.(ctx, seat, kind);
  if (!bonus) return base;
  return {
    carry: base.carry,
    rates: base.rates.map((rate, c) => rate + (bonus.percent ?? 0) + (bonus.elements?.[c] ?? 0)),
  };
}

export function canPair(ctx: Encounter, seat: number, a: number, b: number, surge = false,
    weapon: Weapon = 'basic', colors = handColors(ctx, seat)) {
  return selectable(ctx, seat, a) && selectable(ctx, seat, b) && validPair(colors, a, b, surge, weapon);
}

export function legalPairs(ctx: Encounter, seat: number, surge = false, weapon: Weapon = 'basic') {
  const colors = handColors(ctx, seat);
  const steps = [];
  for (let i = 0; i < colors.length; i++) for (let j = i + 1; j < colors.length; j++) {
    if (!canPair(ctx, seat, i, j, surge, weapon, colors)) continue;
    steps.push(cascade(colors, i, j));
  }
  return steps;
}

// 玩家提示先套用直接選取限制，再按首領目標、連數和消牌量排序。
export function pairChoices(battle: BossBattle, ctx: Encounter, seat: number, surge = false,
    weapon: Weapon = 'basic') {
  const options = legalPairs(ctx, seat, surge, weapon).map(steps => ({
    steps, score: battle.score?.(ctx, seat, steps) ?? 0,
    count: steps.reduce((n, step) => n + step.length, 0),
  }));
  options.sort((a, b) => b.score - a.score || b.steps.length - a.steps.length || b.count - a.count);
  return options.map(choice => choice.steps);
}

// 只跳過正在操作的排，其他連動照常執行。已移除的目標不會轉移到補位者。
export function takePending(ctx: Encounter, busy: (seat: number) => boolean = () => false) {
  for (let k = 0; k < ctx.pending.length;) {
    const id = ctx.pending[k];
    const seat = ctx.rows.findIndex(row => row.some(card => card.id === id));
    if (seat >= 0 && busy(seat)) { k++; continue; }
    ctx.pending.splice(k, 1);
    if (seat >= 0) return { seat, index: ctx.rows[seat].findIndex(card => card.id === id) };
  }
}
