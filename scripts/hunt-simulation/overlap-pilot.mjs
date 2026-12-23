import { legalPairs, mix } from './baseline-pilot.mjs';

// 照玩家的實際操作亂打：隊友正在出招時也下指令，替電腦隊友求援，選到一半取消，保留援護，中途換手和切換自動追擊。
// 用來比對新舊戰鬥在基準沒錄到的操作順序。
export function createOverlapPilot({ seed, team, autoFollow, catalog: { cascade, swords } }) {
  let tick = 0, aiming = null;
  // 沒有人在出招時一定下指令，否則沒有排程可以推進。
  return state => {
    if (state.phase !== 'play' || state.boss === 0) { aiming = null; return []; }
    tick++;
    const chance = (...keys) => mix(seed, tick, ...keys);
    const when = state.busySeats.length ? 'busy' : 'idle', list = [];
    const add = (kind, seat = 0, ...indices) => list.push({ kind, seat, indices, when });
    const over = row => row.cards.length - row.defense;
    const aidable = seat => state.aid && state.rows[seat].state === 'offer' && over(state.rows[seat]) > 0 && !state.busySeats.includes(seat) &&
      state.rows.some((q, i) => i !== seat && q.state === 'ready' && over(q) <= 0);
    if (aiming !== null) {
      if (when === 'busy' && chance('hold') < .6) return [];
      const seat = aiming, sizes = state.rows[seat].cards.map((_, i) => cascade(state.rows[seat].cards, i).flat().length);
      aiming = null;
      add(...(chance('cancel') < .4 ? ['aim', seat] : ['aid', seat, sizes.indexOf(Math.max(...sizes))]));
      return list;
    }
    if (chance('setting') < .02) { add('auto-follow'); return list; }
    const cpu = seat => !state.manualSeats.includes(seat);
    for (const [seat, player] of team.entries()) {
      const row = state.rows[seat], roll = (...keys) => chance(seat, ...keys);
      if (aidable(seat) && roll('aim') < .3) { aiming = seat; add('aim', seat); return list; }
      if (seat && roll('swap') < .02) { add(cpu(seat) ? 'takeover' : 'delegate', seat); return list; }
      if (cpu(seat) || state.busySeats.includes(seat) || !['free', 'offer'].includes(row.state) || when === 'busy' && roll('act') > .5) continue;
      if (row.charge === 20 && roll('active') < .7) add('active', seat);
      if (over(row) > 0 && row.pairs < 2 && roll('ward') < .4) add('ward', seat);
      if (row.state === 'offer') { if (over(row) <= 0 || when === 'idle' || roll('give-up') < .3) add('finish', seat); continue; }
      if (row.pairs === 1 && over(row) <= 0) add(roll('keep') < .5 ? 'continue' : 'finish', seat);
      const pairs = legalPairs(row, player, swords)
        .map(indices => ({ indices, merit: cascade(row.cards, ...indices).length + roll(...indices) })).sort((a, b) => b.merit - a.merit);
      if (pairs.length) add('pair', seat, ...pairs[0].indices);
      else if (row.pairs && !(over(row) <= 0 && row.pairs === 1)) add('settle', seat);
    }
    const waiting = team.map((_, seat) => cpu(seat) && seat > 0 && aidable(seat));
    if (when === 'idle' && waiting.some(Boolean) && state.rows.every((row, i) => row.state === 'ready' || waiting[i]) && chance('decline') < .5) {
      list.unshift({ kind: 'keep-aid', seat: 0, indices: [], when });
    }
    return list;
  };
}
