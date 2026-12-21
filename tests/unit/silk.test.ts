import { expect, it } from 'vitest';
import { silkBattle } from '../../src/hunt/bosses/silk/battle';
import { commissions } from '../../src/hunt/commissions';
import { applyHit, beginEncounter, planTurn, takePending } from '../../src/hunt/encounter';
import { chargeAfter } from '../../src/hunt/heroes';

it('蛛后依四階綁定一至四對原牌，每條跨排且不重疊，重試恢復原牌身分', () => {
  for (const crew of [2, 3, 4]) for (const form of [0, 1, 2, 3]) {
    const hands = Array.from({ length: crew }, () => Array<number>(18 + 2 * form).fill(1));
    const opening = beginEncounter(silkBattle, form, form + 1, hands, () => .1);
    const active = structuredClone(opening);
    const links = active.rows.flatMap((row, seat) =>
      row.flatMap(card => card.mark?.link ? [{ seat, id: card.id, link: card.mark.link }] : []));
    expect(links).toHaveLength(2 * (form + 1));
    for (let link = 1; link <= form + 1; link++) {
      const [a, b] = links.filter(end => end.link === link);
      expect(a.seat).not.toBe(b.seat);
      expect(a.id).not.toBe(b.id);
      expect(silkBattle.score!(active, a.seat, [[active.rows[a.seat].findIndex(card => card.id === a.id)]])).toBe(2);
      applyHit(silkBattle, active, { seat: a.seat, kind: 'first', depth: 1, ids: [a.id] }, 100);
      expect(active.pending).toEqual([b.id]);
      const target = takePending(active)!;
      const id = active.rows[target.seat][target.index].id;
      expect(id).toBe(b.id);
      applyHit(silkBattle, active, { seat: b.seat, kind: 'skill', depth: 1, ids: [id] }, 100);
      expect(active.pending).toHaveLength(0);
    }
    expect(active.rows.flat().every(card => !card.mark)).toBe(true);
    expect(opening.rows.flat().filter(card => card.mark)).toHaveLength(links.length);
    expect(opening.pending).toHaveLength(0);
  }
});

it('一個人打蛛后：每條蛛絲的兩端在同一排，消掉一端就帶動另一端，同時消掉兩端不算連動', () => {
  for (const form of [0, 1, 2, 3]) {
    const hands = [Array<number>(18 + 2 * form).fill(1)];
    const active = structuredClone(beginEncounter(silkBattle, form, form + 1, hands, () => .1));
    const ends = active.rows[0].flatMap(card => card.mark?.link ? [{ id: card.id, link: card.mark.link }] : []);
    expect(ends).toHaveLength(2 * (form + 1));
    for (let link = 1; link <= form + 1; link++) {
      const [a, b] = ends.filter(end => end.link === link);
      expect(a.id).not.toBe(b.id);
      // 消牌後位置會移動，每次都依牌身分重新找位置。
      const at = (id: number) => active.rows[0].findIndex(card => card.id === id);
      expect(silkBattle.score!(active, 0, [[at(a.id)]])).toBe(2);
      expect(silkBattle.score!(active, 0, [[at(a.id), at(b.id)]])).toBe(0);
      applyHit(silkBattle, active, { seat: 0, kind: 'first', depth: 1, ids: [a.id] }, 100);
      expect(active.pending).toEqual([b.id]);
      const target = takePending(active)!;
      expect(active.rows[0][target.index].id).toBe(b.id);
      applyHit(silkBattle, active, { seat: 0, kind: 'skill', depth: 1, ids: [b.id] }, 100);
      expect(active.pending).toHaveLength(0);
    }
    expect(active.rows[0].every(card => !card.mark)).toBe(true);
  }
});

it('正式首領資料與四階畫面可讀，終階絲牌按 20% 抽出且不補充能', () => {
  expect(commissions.get('silk')).toMatchObject({ place: '地底洞窟', weak: 0, resist: 3, fifth: '絲', blade: '幽蛛劍', passive: '命運共鳴' });
  expect(new Set([0, 1, 2, 3].map(form => commissions.bossPortrait('silk', form))).size).toBe(4);
  const reserve = Array<number>(100).fill(0);
  expect(planTurn('silk', 2, 2, reserve, () => 0).hands.flat()).not.toContain(4);
  expect(planTurn('silk', 3, 2, reserve, () => .2).hands.flat()).not.toContain(4);
  const final = planTurn('silk', 3, 2, reserve, () => .1999);
  expect(new Set(final.hands.flat())).toEqual(new Set([4]));
  expect(chargeAfter(12, final.hands[0], 'homura')).toBe(12);
});
