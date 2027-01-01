import { expect, it } from 'vitest';
import { attackPath } from '../../src/hunt/attack-path';
import { commissions } from '../../src/hunt/commissions';
import { elementHit, elementMove, waveDamage } from '../../src/hunt/damage';
import {
  applyHit, attackDamage, beginEncounter, canPair, completePair, formAt, formHP, handColors,
  pairChoices, planTurn, selectable, settleEncounter, takePending, type BossBattle,
} from '../../src/hunt/encounter';
import { activeReady, handMove, selectThunder, thunderTargets, wantsFlames } from '../../src/hunt/heroes';
import { bossIds, bosses } from '../../src/hunt/roster';
import { maxCharge } from '../../src/hunt/balance';

it('十隻首領的四招預告使用實際發牌路徑，補抽和追加都不重複使用牌位', () => {
  for (const id of bossIds) for (const crew of [1, 2, 3, 4]) {
    bosses[id].moves.forEach((move, form) => {
      const baseSize = [18, 20, 22, 24][form];
      for (const [bonus, available] of [[0, 1], [2, 40 * crew], [4, 70 * crew]]) {
        const size = baseSize + bonus;
        const { used, dest, batches } = attackPath({ ...move, baseSize, size, bonus }, crew, available);
        expect(dest.map(hand => hand.length)).toEqual(Array(crew).fill(size));
        expect(used.size).toBe(crew * size);
        expect(used).toEqual(new Set(dest.flat()));
        expect(used).toEqual(new Set(batches.flat()));
      }
    });
  }
});

it('起始生命、階段及追加量只取決於出招前牌局，20% 終階轉牌不改剩牌', () => {
  expect([0, 1, 2, 3].map(i => formHP(i, 2))).toEqual([408, 324, 228, 120]);
  expect([408, 325, 324, 228, 120].map(hp => formAt(hp, 2))).toEqual([0, 0, 1, 2, 3]);
  for (const id of bossIds) for (const crew of [1, 2, 3, 4]) {
    expect(formHP(4, crew, id)).toBe(0);
    for (const form of [1, 2, 3]) {
      const threshold = formHP(form, crew, id);
      expect(threshold).toBeGreaterThan(0);
      expect(formAt(threshold, crew, id)).toBe(form);
      expect(formAt(threshold + 1, crew, id)).toBe(form - 1);
    }
  }
  const saved = Array(150).fill(2);
  const first = planTurn('lava', 0, 2, saved, () => 0);
  expect(first.hands[0]).toEqual(Array(22).fill(2));
  const final = planTurn('lava', 3, 2, saved, () => .19999);
  expect(final.hands[1]).toEqual(Array(28).fill(4));
  expect(final.left).toEqual(Array(94).fill(2));
  expect(saved).toEqual(Array(150).fill(2));
  const empty = planTurn('dragon', 3, 2, [], () => .2, n => Array(n).fill(3));
  expect(empty.hands[0]).toEqual(Array(24).fill(3));
  expect(empty.topUp).toBe(48);
});

it('一個人打時，各階生命是兩人局每席的數值（蛛后另加），總量隨人數成比例', () => {
  for (const id of bossIds) {
    const [solo, duo] = [1, 2].map(crew => [0, 1, 2, 3].map(form => formHP(form, crew, id)));
    solo.forEach((hp, form) => {
      const extra = id === 'silk' ? 60 : 0;
      expect(hp).toBe(duo[form] / 2 + extra);
    });
  }
});

it('冰封後保留合法同色起手，迅雷斬從合法目標挑選，保留被凍結雷牌供連消和援護', () => {
  const frost: BossBattle = {
    setup(ctx) {
      for (const row of ctx.rows) for (const card of row.slice(0, ctx.form + 1)) {
        card.mark = { icon: '❄', label: '冰封', locked: true };
      }
    },
  };
  const row = [2, 2, 2, 2, 1, 1, 0];
  const state = beginEncounter(frost, 3, 1, [row, [...row, 2]]);
  const canPick = (index: number) => selectable(state, 0, index);
  expect(row.filter((_, i) => canPick(i))).toEqual([1, 1, 0]);
  expect(activeReady({ hero: 'chidori', row, charge: maxCharge, health: 12 }, [], canPick)).toBe(false);
  expect(selectThunder(row, () => 0, canPick)).toBe(-1);
  expect(thunderTargets([...row, 2], index => selectable(state, 1, index)).indices).toEqual([7]);
  // 小牌列刻意鎖到唯一的一對。仍保留四枚冰封且移到其他位置。
  const tiny = beginEncounter(frost, 3, 1, [[0, 1, 1, 2, 3, 4]]);
  expect(tiny.rows[0].filter((_, i) => selectable(tiny, 0, i)).map(c => c.color)).toEqual([1, 1]);
});

it('同色牌按原牌身分消除，第一對連消後才移位。重試還原標記和待結算效果，致命一擊不回復', () => {
  const battle: BossBattle = {
    setup(ctx) {
      ctx.rows[0][2].mark = { icon: '芽', label: '種子' };
      ctx.rows[1][0].mark = { icon: '①', label: '牽絲', link: 1 };
    },
    hit(ctx, hit) {
      if (hit.cards.some(card => card.mark?.icon === '芽')) {
        ctx.pending.push(ctx.rows[1][0].id);
        return { heal: 2 };
      }
    },
    afterPair(ctx, seat) {
      const row = ctx.rows[seat];
      if (ctx.pairs[seat] === 1 && row.length > 1) row.unshift(row.pop()!);
    },
  };
  const start = beginEncounter(battle, 0, 1, [[1, 2, 1, 1, 3], [2, 3, 0]]);
  const play = structuredClone(start);
  const ids = start.rows[0].map(c => c.id);
  const event = { seat: 0, kind: 'first' as const, depth: 1, ids: [ids[0], ids[2]] };
  expect(applyHit(battle, play, event, 20)).toMatchObject({ heal: 2 });
  expect(play.pending).toEqual([start.rows[1][0].id]);
  expect(handColors(play, 0)).toEqual([2, 1, 3]);
  completePair(battle, play, 0);
  expect(handColors(play, 0)).toEqual([3, 2, 1]);
  expect(start.pending).toEqual([]);
  expect(start.rows[0][2].mark?.label).toBe('種子');
  expect(applyHit(battle, structuredClone(start), event, 0).heal).toBe(0);
});

it('巨蟹以單招第 4 連為起點逐排震碎，追擊不重算', () => {
  const battle = commissions.get('crab')!.battle;
  const ctx = beginEncounter(battle, 0, 1, [[1, 2, 2, 1, 0], [2, 2]]);
  const broken = [1, 2, 3, 4, 5].map(depth =>
    applyHit(battle, ctx, { seat: 0, ids: [ctx.rows[0][0].id], depth, kind: 'first' }, 30).scatter);
  expect(broken).toEqual([0, 0, 0, 10, 10]);
  expect(applyHit(battle, ctx, { seat: 0, ids: [], depth: 7, kind: 'follow' }, 20).scatter).toBe(0);
});

const team = [
  { hero: 'yukino' as const, row: [1, 1, 2, 2, 0], health: 4, defense: 6 },
  { hero: 'yozuki' as const, row: [3, 3], health: 4, defense: 6 },
];

it('白龍第三、四階要兩排各自破月，同排連消並追擊只算一次，反擊致命免咆哮', () => {
  const battle = commissions.get('dragon')!.battle;
  for (const form of [0, 1, 2, 3]) {
    const ctx = beginEncounter(battle, form, 1, team.map(p => p.row));
    const strike = (seat: number) => applyHit(battle, ctx, { seat, ids: [], depth: 7, kind: 'follow' }, 20);
    expect(applyHit(battle, ctx, { seat: 0, ids: [0], depth: 4, kind: 'second' }, 20).crack).toBe(form >= 2);
    expect(strike(0).crack).toBe(false);
    expect(settleEncounter(battle, ctx, team, 20).roar).toBe(form >= 2 ? 3 : 0);
    expect(settleEncounter(battle, ctx, team, 1).losses).toEqual([0, 0]);
    expect(strike(1).crack).toBe(form >= 2);
    expect(settleEncounter(battle, ctx, team, 20).losses).toEqual([0, 0]);
  }
});

it('一個人出戰白龍，打中一次就破月，不再扣咆哮的 3 血；隊伍出戰仍要兩排', () => {
  const battle = commissions.get('dragon')!.battle;
  for (const form of [2, 3]) for (const [kind, depth] of [['first', 4], ['second', 4], ['follow', 1]] as const) {
    const solo = beginEncounter(battle, form, 1, [team[0].row]), pair = beginEncounter(battle, form, 1, team.map(p => p.row));
    expect(settleEncounter(battle, solo, [team[0]], 20).roar).toBe(3);
    expect(applyHit(battle, solo, { seat: 0, ids: [0], depth: 3, kind: 'first' }, 20).crack).toBe(false);
    expect(settleEncounter(battle, solo, [team[0]], 20).roar).toBe(3);
    for (const ctx of [solo, pair]) expect(applyHit(battle, ctx, { seat: 0, ids: [1], depth, kind }, 20).crack).toBe(true);
    expect(settleEncounter(battle, solo, [team[0]], 20)).toMatchObject({ roar: 0, losses: [0] });
    expect(settleEncounter(battle, pair, team, 20).roar).toBe(3);
  }
});

it('反擊與達標合擊先救援，首領仍存活才算不受護盾影響的額外承傷', () => {
  const battle: BossBattle = { finish: () => ({ teamHit: 2, losses: [1, 2] }) };
  const ctx = beginEncounter(battle, 3, 1, team.map(p => p.row));
  expect(settleEncounter(battle, ctx, team, 0)).toMatchObject({ teamHit: 0, losses: [0, 0] });
  expect(settleEncounter(battle, ctx, team, 1)).toMatchObject({ teamHit: 0, losses: [0, 0] });
  expect(settleEncounter(battle, ctx, team, 3)).toMatchObject({ teamHit: 2, losses: [0, 0] });
  expect(settleEncounter(battle, ctx, team, 4)).toMatchObject({ teamHit: 2, losses: [1, 2] });
  ctx.pending.push(0);
  expect(() => settleEncounter(battle, ctx, team, 4)).toThrow('跨排連動');
});

it('第一對和其連消共用修正，次對或追擊改用下一倍率，天象與其他百分比相加', () => {
  const battle: BossBattle = {
    bonus(_, seat, kind) {
      return { percent: kind === 'first' ? -40 : 40, elements: seat === 0 ? [] : [0, 0, 0, 25] };
    },
  };
  const ctx = beginEncounter(battle, 3, 2, [[0, 0, 0, 0], [3, 3]]);
  const base = waveDamage(bosses.stone);
  const move = handMove('chidori', handColors(ctx, 0), [[0, 1], [2, 3]]);
  const first = attackDamage(battle, ctx, 0, 'first', base);
  expect(elementMove(first, move).hits.map(h => h.points)).toEqual([1, 2]);
  const hit = { damage: [10, 0, 0, 0, 0] };
  for (const kind of ['second', 'follow'] as const) {
    expect(elementHit(attackDamage(battle, ctx, 0, kind, base), hit).points).toBe(14);
  }
  const weather = attackDamage(battle, ctx, 1, 'first', waveDamage(bosses.eclipse));
  expect(elementHit(weather, { damage: [0, 0, 0, 20, 0] }, { percent: 25 }).points).toBe(17);
});

it('雪乃冰晶反擊和焰華電腦的擊殺判定沿用當波技能加成', () => {
  const battle: BossBattle = {
    bonus: (_, __, kind) => ({ elements: kind === 'skill' ? [25, 25, 0, 0] : [] }),
  };
  const state = beginEncounter(battle, 3, 1, [[1, 1], [0, 0]]);
  const base = waveDamage(bosses.eclipse);
  const row = { ...team[0], row: [1, 1], damageWave: base };
  expect(settleEncounter(battle, state, [row, team[1]], 5).counters).toEqual([5, 0]);
  const spell = attackDamage(battle, state, 1, 'skill', base);
  expect(wantsFlames([0, 0, 0, 0], 10, spell)).toBe(true);
});

it('提示與電腦評分只比較合法配對，連消仍能帶走凍結牌', () => {
  const battle: BossBattle = {
    setup(ctx) { ctx.rows[0][3].mark = { icon: '❄', label: '冰封', locked: true }; },
    score: (_, __, steps) => steps.flat().includes(3) ? 5 : 0,
  };
  const state = beginEncounter(battle, 1, 1, [[2, 1, 1, 2, 3, 3]]);
  const choices = pairChoices(battle, state, 0, true);
  expect(choices[0]).toEqual([[1, 2], [0, 3]]);
  expect(choices.every(steps => !steps[0].includes(3))).toBe(true);
  expect(canPair(state, 0, 3, 4, true, 'crab')).toBe(false);
});

it('跨排待消只取可動排原來的牌，已消失的目標跳過，同格補位不受影響', () => {
  const ctx = beginEncounter({}, 0, 1, [[0, 0], [1, 1], [2, 2]]);
  const blocked = ctx.rows[1][0].id;
  const other = ctx.rows[2][1].id;
  ctx.pending.push(blocked, other);
  expect(takePending(ctx, seat => seat === 1)).toEqual({ seat: 2, index: 1 });
  expect(takePending(ctx, seat => seat === 1)).toBeUndefined();
  applyHit({}, ctx, { seat: 1, ids: [blocked], kind: 'skill', depth: 1 }, 10);
  expect(takePending(ctx)).toBeUndefined();
  expect(ctx.pending).toEqual([]);
  expect(ctx.rows[1][0].id).not.toBe(blocked);
});
