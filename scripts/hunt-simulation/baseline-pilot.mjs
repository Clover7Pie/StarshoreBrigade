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

function choose(seat, state, chance, cascade, { keepPairing, saving }) {
  const row = state.rows[seat], others = state.rows.filter((_, i) => i !== seat);
  const over = row.cards.length - row.defense, options = [];
  const castable = !saving && row.charge === 20 && (row.state === 'offer' || chance('active') < .75);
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
  // 有人正在出招時配對不會成立，不必試算。
  if (state.busySeats.length) return options;
  return [...options, ...pairs(row.cards, cascade, chance), { kind: 'finish' }];
}

const thunder = 2;
// 這一席現在能選的配對。只用來挑選指令和統計，成立與否仍由戰鬥程式決定。
export function legalPairs(row, { hero, weapon }, swords) {
  const { cards, hand, pairs: left } = row, found = [];
  for (let a = 0; a < cards.length; a++) for (let b = a + 1; b < cards.length; b++) {
    if (hand[a].mark?.locked || hand[b].mark?.locked) continue;
    const surge = hero === 'chidori' && left === 1 && (cards[a] === thunder || cards[b] === thunder);
    if (cards[a] === cards[b] || surge || left === 2 && swords[weapon].pair(cards, a, b)) found.push([a, b]);
  }
  return found;
}

// 列出這一席此刻不該成立的指令。
function forbidden(seat, state, player, swords) {
  const row = state.rows[seat], { cards, hand } = row, over = cards.length - row.defense;
  const legal = legalPairs(row, player, swords), list = [];
  const add = (kind, ...indices) => list.push({ kind, indices });
  const same = legal[0] ?? [0, 1];
  if (state.phase === 'end' || state.busySeats.includes(seat) || row.state === 'ready' || !state.manualSeats.includes(seat)) {
    add('pair', ...same);
    for (const kind of ['finish', 'active', 'ward', 'continue', 'settle']) add(kind);
    // 電腦席位可以由玩家代為求援，所以不試。
    if (state.manualSeats.includes(seat)) add('aid', 0);
    return list;
  }
  const helped = state.aid && over > 0 &&
    state.rows.some((q, i) => i !== seat && q.state === 'ready' && q.cards.length <= q.defense);
  if (row.state !== 'offer' || !helped) add('aid', 0);
  if (row.state === 'offer' || row.pairs !== 1 || over > 0 || row.continuing) add('continue');
  if (row.state === 'free' && (row.pairs !== 1 || over > 0 || row.continuing)) add('finish');
  if (!row.ward || over <= 0 || row.pairs === 2 || row.pairs === 1 && over > 3) add('ward');
  if (row.charge < 20) add('active');
  if (row.state === 'offer' || legal.length) add('settle');
  if (row.state === 'offer') add('pair', ...same);
  else {
    const allowed = new Set(legal.map(String));
    let wrong, locked;
    for (let a = 0; a < cards.length; a++) for (let b = a + 1; b < cards.length; b++) {
      if (allowed.has(String([a, b]))) continue;
      if (hand[a].mark?.locked || hand[b].mark?.locked) { if (cards[a] === cards[b]) locked ??= [a, b]; }
      else wrong ??= [a, b];
    }
    if (wrong) add('pair', ...wrong);
    if (locked) add('pair', ...locked);
    add('pair', 0, 0);
    if (cards.length < 28) add('pair', 0, cards.length);
  }
  return list;
}

const momentOf = state => state.phase === 'end' ? 'end' : state.phase !== 'play' ? null : state.busySeats.length ? 'busy' : 'idle';

// 每種戰況各試幾道不該成立的指令。同一個戰況試過就不再試。
function* mistakes({ team, swords, chance, seen }, state) {
  const when = momentOf(state);
  if (!when) return;
  for (const [seat, player] of team.entries()) {
    if (when === 'busy' && !state.busySeats.includes(seat)) continue;
    const row = state.rows[seat];
    for (const { kind, indices } of forbidden(seat, state, player, swords)) {
      const key = [state.wave, when, seat, row.state, row.pairs, row.continuing, kind, indices.length ? indices[0] === indices[1] : ''].join();
      if (seen.has(key) || chance(key) >= (when === 'idle' ? .3 : .12)) continue;
      seen.add(key);
      yield { kind, indices, seat, when, probe: true };
    }
  }
}

// 每席每波最多換手兩次，有些在出招途中換。
function* swaps({ team, chance, seen }, state) {
  const now = momentOf(state);
  if (!['idle', 'busy'].includes(now)) return;
  for (let seat = 1; seat < team.length; seat++) {
    const row = state.rows[seat], manual = state.manualSeats.includes(seat);
    if (row.state !== 'free') continue;
    for (const turn of [0, 1]) {
      const key = ['swap', state.wave, seat, turn].join();
      if (seen.has(key)) continue;
      const when = chance(key, 'when') < .4 ? 'busy' : 'idle';
      if (when !== now || turn && row.pairs === 2 || chance(key, row.pairs) >= .7) break;
      seen.add(key);
      yield { kind: manual ? 'delegate' : 'takeover', seat, when, indices: [] };
      return;
    }
  }
}

// 重試後 attempt 不同，選法也不同，才能看出波初狀態有沒有完整還原。
// saving 充滿也不放主動技，沒有可配的牌時才會停下來等玩家收招。
// probing 會穿插不該成立的指令，swapping 會在戰鬥中換手。
export function createPilot({ seed, team, catalog, keepPairing = false, saving = false, probing = false, swapping = false }) {
  const { cascade, swords } = catalog, seen = new Set();
  const plan = { team, swords, seen, chance: (...keys) => mix(seed, ...keys) };
  const moves = (state, retries) => state.manualSeats.flatMap(seat => {
    const row = state.rows[seat];
    if (!['free', 'offer'].includes(row.state)) return [];
    const attempt = Number(retries.has(state.wave));
    const chance = (...keys) => mix(seed, state.wave, attempt, seat, row.state, row.pairs, row.cards.length, ...keys);
    return choose(seat, state, chance, cascade, { keepPairing, saving }).map(option => ({ indices: [], ...option, seat }));
  });
  return (state, retries) => {
    const aside = probing ? mistakes(plan, state).next().value : swapping ? swaps(plan, state).next().value : undefined;
    return [...(aside ? [aside] : []), ...moves(state, retries)];
  };
}
