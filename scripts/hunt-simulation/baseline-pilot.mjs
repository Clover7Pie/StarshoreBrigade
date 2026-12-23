// 替手動席位選指令，讓基準涵蓋玩家的操作。只在編寫基準時使用，選定的指令會寫進基準檔。
export function mix(...keys) {
  let hash = 0x811C9DC5;
  for (const char of keys.join('|')) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  hash = Math.imul(hash ^ (hash >>> 15), 0x2C1B3C6D);
  hash = Math.imul(hash ^ (hash >>> 12), 0x297A2D39);
  return ((hash ^ (hash >>> 15)) >>> 0) / 0x100000000;
}

const cleared = steps => steps.reduce((n, step) => n + step.length, 0);

function pairs(cards, cascade, chance) {
  const longest = chance('longest') < .75;
  const options = [];
  for (let a = 0; a < cards.length; a++) for (let b = a + 1; b < cards.length; b++) {
    const steps = cascade(cards, a, b);
    options.push({ indices: [a, b], merit: longest ? steps.length * 100 + cleared(steps) : chance('pair', a, b) });
  }
  return options.sort((x, y) => y.merit - x.merit).map(({ indices }) => ({ kind: 'pair', indices }));
}

function choose(seat, state, chance, cascade, keepPairing) {
  const row = state.rows[seat], others = state.rows.filter((_, i) => i !== seat);
  const over = row.cards.length - row.defense, options = [];
  const castable = row.charge === 20 && (row.state === 'offer' || chance('active') < .75);
  if (castable) options.push({ kind: 'active' });
  if (row.state === 'offer') {
    if (over > 0 && state.aid) {
      if (others.some(q => q.state === 'ready' && q.cards.length <= q.defense)) {
        const sizes = row.cards.map((_, i) => cleared(cascade(row.cards, i)));
        options.push({ kind: 'aid', indices: [sizes.indexOf(Math.max(...sizes))] });
      } else if (others.some(q => q.state === 'free')) return options;
    }
    if (over > 0) options.push({ kind: 'ward' });
    return [...options, { kind: 'finish' }];
  }
  if (row.pairs === 1 && over <= 0) {
    if (keepPairing || chance('continue') < .5) options.push({ kind: 'continue' });
    else options.push({ kind: 'finish' });
  }
  if (row.pairs === 1 && over > 0 && chance('ward') < .4) options.push({ kind: 'ward' });
  return [...options, ...pairs(row.cards, cascade, chance), { kind: 'finish' }];
}

// 重試後 attempt 不同，選法也不同，才能看出波初狀態有沒有完整還原。
export function createPilot({ seed, team, cascade, keepPairing = false }) {
  const manual = team.flatMap((seat, i) => seat.control === 'manual' ? [i] : []);
  return (state, retries) => manual.flatMap(seat => {
    const row = state.rows[seat];
    if (!['free', 'offer'].includes(row.state)) return [];
    const attempt = Number(retries.has(state.wave));
    const chance = (...keys) => mix(seed, state.wave, attempt, seat, row.state, row.pairs, row.cards.length, ...keys);
    return choose(seat, state, chance, cascade, keepPairing).map(option => ({ indices: [], ...option, seat }));
  });
}
