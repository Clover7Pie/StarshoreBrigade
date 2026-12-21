import type { Encounter, HandCard } from './encounter';

type Position = readonly [seat: number, index: number];
const markers = ['①', '②', '③', '④'];

// 只有波初使用位置。兩端後續移位、合攏和待消都按牌身分。
export function bindWeb(ctx: Encounter, link: number, first: Position, second: Position) {
  const a = ctx.rows[first[0]]?.[first[1]], b = ctx.rows[second[0]]?.[second[1]];
  const icon = markers[link - 1];
  if (!icon || !a || !b || (first[0] === second[0] && ctx.rows.length > 1) || first[0] === second[0] && first[1] === second[1] || a.mark || b.mark ||
      ctx.rows.some(row => row.some(card => card.mark?.link === link))) {
    throw Error('蛛絲端點、排別或編號無效');
  }
  const label = '蛛絲 ' + link;
  a.mark = { icon, label, link };
  b.mark = { icon, label, link };
}

export function queueWebTargets(ctx: Encounter, removed: readonly HandCard[]) {
  for (const { mark } of removed) {
    if (mark?.link == null) continue;
    // 已同時移除的兩端在這時都不在牌列。原先的牌不補回，同一條絲只可能排入一次。
    const peer = ctx.rows.flat().find(card => card.mark?.link === mark.link);
    if (peer && !ctx.pending.includes(peer.id)) ctx.pending.push(peer.id);
  }
}
