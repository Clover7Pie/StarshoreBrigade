import { createHash } from 'node:crypto';
import { legalPairs } from './baseline-pilot.mjs';

// 基準檔的寫法。一局一行，每個事件一段文字，欄位以空白分隔。
const flag = value => String(Number(value));
const text = value => String(value).replace(/\s+/g, '_');
const spell = ({ form, size, bonus }) => form + ':' + size + (bonus === undefined ? '' : '+' + bonus);
// 結算時直接寫出來的欄位，不重跑也讀得懂。完整的規則狀態另存摘要。
const teamFields = [s => s.boss, s => s.total, s => s.rival, s => flag(s.aid), s => s.paid, s => flag(s.settled),
  s => flag(s.flawless), s => spell(s.attack), s => spell(s.next)];
const seatFields = [r => r.cards.join('') || '-',
  r => r.marks.flatMap((mark, i) => mark == null ? [] : [i + text(mark)]).join(',') || '-',
  r => r.health, r => r.charge, r => r.defense, r => r.power, r => r.counter ?? '-', r => flag(r.ward), r => r.pairs, r => r.loss];
const messageFields = [m => m.paid, m => flag(m.won), m => m.peak, m => flag(m.flawless), m => flag(m.skip), m => flag(m.dead)];
const values = (fields, source) => fields.map(read => read(source)).join(' ');

function sorted(value) {
  if (Array.isArray(value)) return value.map(sorted);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, sorted(value[key])]));
}
const digest = value => createHash('sha256').update(JSON.stringify(sorted(value))).digest('base64url').slice(0, 5);
// 誰正在播放出招屬於時間，已由事件相隔的毫秒比對。其餘欄位都算規則狀態。
const rules = ({ busySeats, ...state }) => state;
const digestState = state => digest(rules(state));

// 時間記與前一事件相隔的毫秒。出招前的戰況只存摘要，體積才壓得下來，對不上時重跑凍結版取得完整內容。
function packEvent(event, i, events) {
  const wait = event.at - (events[i - 1]?.at ?? 0), { type, wave } = event;
  if (type === 'control') return [wait, type, event.manual || '-'].join(' ');
  if (type === 'message') return [wait, event.message.event, values(messageFields, event.message), digest(event.message)].join(' ');
  if (type === 'act' || type === 'probe') {
    const command = [event.seat ?? '-', event.kind, event.indices.join(',') || '-', digestState(event.before)];
    if (type === 'act') return [wait, ...command].join(' ');
    // 拒絕後的戰況必須和之前一樣。
    const changed = digestState(event.before) !== digestState(event.after);
    return [wait, event.accepted ? '接受' : changed ? '拒絕但戰況改變' : '拒絕', ...command].join(' ');
  }
  const { state } = event;
  const shown = type === 'settled' ? [values(teamFields, state), ...state.rows.map(row => values(seatFields, row))]
    : state.rows.map(row => row.cards.join(''));
  return [[wait, type, wave].join(' '), ...shown, digestState(state)].join('|');
}

const seatText = seat => [seat.hero, seat.weapon, seat.passive ?? '-', seat.style, seat.control].join('/');
const readSeat = line => {
  const [hero, weapon, passive, style, control] = line.split('/');
  return { hero, weapon, passive: passive === '-' ? null : passive, style, control };
};
// 指令後面可以接時機與最早執行的毫秒，再接試錯的記號。
const actionText = action => [action.wave, action.seat, action.kind, action.indices.join(',') || '-',
  ...(action.when ? [action.when, action.at] : []), ...(action.probe ? ['?'] : [])].join(' ');
const readAction = line => {
  const [wave, seat, kind, indices, when, at, probe] = line.split(' ');
  return { wave: Number(wave), seat: Number(seat), kind, indices: indices === '-' ? [] : indices.split(',').map(Number),
    ...(when ? { when, at: Number(at) } : {}), ...(probe ? { probe: true } : {}) };
};

export function packResult(id, result) {
  const { boss, seed, effects, team, autoFollow, retryWaves, actions } = result.options;
  // 只寫出和預設不同的條件。
  const input = { boss, seed, effects, team: team.map(seatText), ...(autoFollow ? {} : { autoFollow }),
    ...(retryWaves.length ? { retryWaves } : {}), ...(actions.length ? { actions: actions.map(actionText) } : {}) };
  return {
    id, input,
    status: result.status, wave: result.wave, reward: result.reward, events: result.events.map(packEvent),
  };
}
export const inputOf = record => ({
  ...record.input, team: record.input.team.map(readSeat), actions: (record.input.actions ?? []).map(readAction),
});

// 傳回第一個不同的事件位置。事件全部相同才比最後的勝負與報酬，此時位置等於事件數。
export function firstDifference(expected, actual) {
  const length = Math.max(expected.events.length, actual.events.length);
  for (let i = 0; i < length; i++) if (expected.events[i] !== actual.events[i]) return i;
  const result = record => JSON.stringify([record.status, record.wave, record.reward]);
  return result(expected) === result(actual) ? -1 : length;
}

const kinds = { pair: '配對', active: '主動技', ward: '護符', aid: '援護斬', continue: '繼續配對', follow: '追擊', finish: '收招',
  linked: '跨排連動', retry: '重試這波', settle: '無牌可配收招', takeover: '換成手動', delegate: '交給電腦' };
const moments = { ready: '開波', retry: '重試後的開波', settled: '收招結算' };
const actText = event => (event.seat === null ? '' : event.seat + 1 + 'P ') + (kinds[event.kind] ?? event.kind) +
  (event.indices.length ? ' [' + event.indices.join(',') + ']' : '');
const verdict = event => event?.type === 'probe' && !event.accepted ? '拒絕' : '接受';
function title(event) {
  if (!event) return '（沒有這個事件，對局已結束）';
  if (event.type === 'act') return actText(event);
  if (event.type === 'probe') return '試錯 ' + actText(event) + ' ' + verdict(event);
  if (event.type === 'message') return '回港訊息 ' + event.message.event;
  if (event.type === 'control') return '手動席位 ' + (event.manual || '無');
  return moments[event.type];
}

const names = {
  wave: '波次', phase: '階段', boss: '首領血量', total: '隊伍威力', aid: '援護可用', paid: '已得素材', settled: '已擊倒',
  flawless: '全程無傷', rival: '首領牌數', attack: '首領出招', next: '首領下招', manualSeats: '手動席位', best: '最高連數',
  brokenBy: '破月的人', moonHits: '命中月亮的席位', scattered: '震碎張數', burnt: '燒掉張數', teamHit: '合擊', roarLoss: '咆哮扣血',
  rivalCards: '首領牌堆', rivalKept: '首領原有牌數', drawn: '已補牌數', encounter: '首領機制', cards: '手牌', marks: '牌面標記',
  health: '血量', charge: '充能', defense: '防禦', power: '威力', counter: '反擊', ward: '護符', state: '席位狀態', pairs: '剩餘配對',
  loss: '失血', cpuStyle: '作戰風格', hand: '牌的身分與標記', continuing: '保留第二對', chain: '目前連數', peak: '本波最高連數',
  line: '出招說明', moves: '出招數', enraged: '狂暴', chances: '吸血次數', progress: '吸血累積', effective: '有效暗傷', healed: '回復',
  frostIce: '已消冰牌', fireRemoved: '已消火牌', broken: '震碎', extraLoss: '額外失血', blocked: '抵擋', shellUsed: '甲殼已用',
  blessingStreak: '連續無傷', blessingHealed: '祝福回復', resonanceGain: '共鳴充能', carry: '分色餘額',
};
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
// 攤平成一欄一值。陣列裡是單純的值就整串比，是牌就逐張比，才指得出哪一張的標記不同。
function flatten(value, name = '', fields = new Map()) {
  if (Array.isArray(value) && value.some(plain)) value.forEach((item, i) => flatten(item, name + ' 第 ' + (i + 1) + ' 張', fields));
  else if (plain(value)) {
    for (const [key, item] of Object.entries(value)) flatten(item, (name && name + ' ') + (names[key] ?? key), fields);
  } else fields.set(name, JSON.stringify(value) ?? '無');
  return fields;
}
function details(event) {
  if (event?.type === 'message') return flatten(event.message);
  const state = event?.before ?? event?.state;
  if (!state) return new Map();
  const { rows, ...team } = rules(state);
  const fields = flatten(team);
  rows.forEach((row, i) => flatten(row, i + 1 + 'P', fields));
  return fields;
}

// 把第一個不同的地方寫成人看得懂的對照。expected 是凍結版重跑的完整事件，actual 是受測版本的。
export function explain(id, index, expected, actual) {
  const [want, got] = [expected.events[index], actual.events[index]];
  const before = expected.events.slice(0, index);
  const start = before.findLastIndex(event => ['ready', 'retry'].includes(event.type));
  const wave = (want ?? got)?.wave ?? expected.wave;
  // 同一波內的第幾道指令。對不上的是指令本身時算它，否則算前一道。
  const acts = before.slice(start + 1).filter(event => event.type === 'act');
  const sameAct = want?.type === 'act' && got?.type === 'act' && actText(want) === actText(got);
  const inAct = !sameAct && ![want?.type, got?.type].includes('probe') && (want?.type === 'act' || got?.type === 'act');
  const command = acts.length + Number(inAct);
  const lines = ['第一個不同的局　' + id, '波次　第 ' + wave + ' 波'];
  const tried = [want, got].find(event => event?.type === 'probe');
  if (tried && verdict(want) !== verdict(got)) {
    lines.push('指令　第 ' + command + ' 道之後試「' + actText(tried) + '」，基準' + verdict(want) + '、目前' + verdict(got));
  } else if (inAct) lines.push('指令　第 ' + command + ' 道不同');
  else if (command) lines.push('指令　第 ' + command + ' 道（' + actText(acts.at(-1)) + '）之後的結果不同');
  else lines.push('指令　這一波出招前就不同');
  lines.push('發現於　基準 ' + title(want) + '　目前 ' + title(got));
  const rows = [];
  if (want && got && want.at !== got.at) rows.push(['時間（毫秒）', String(want.at), String(got.at)]);
  const [left, right] = [details(want), details(got)];
  if (want && got) for (const key of new Set([...left.keys(), ...right.keys()])) {
    if (left.get(key) !== right.get(key)) rows.push([key, left.get(key) ?? '無', right.get(key) ?? '無']);
  }
  if (!want && !got) for (const key of ['status', 'wave', 'reward']) {
    const pair = [expected[key], actual[key]].map(value => JSON.stringify(value));
    if (pair[0] !== pair[1]) rows.push([{ status: '勝負', wave: '波數', reward: '報酬' }[key], ...pair]);
  }
  lines.push(...rows.map(([name, a, b]) => '  ' + name + '　基準 ' + a + '　目前 ' + b));
  return { id, wave, command, fields: rows.map(([name]) => name), text: lines.join('\n') };
}

// 各種操作與機制實際發生的次數，證明基準真的有錄到。
export function tally(result, { swords }) {
  const counts = {};
  const add = (key, n = 1) => { if (n) counts[key] = (counts[key] ?? 0) + n; };
  const waiting = new Set(), swapped = new Map();
  let form = 0;
  add('局數');
  add('結局 ' + result.status);
  for (const [i, event] of result.events.entries()) {
    if (event.type === 'ready') {
      add('波次');
      if (event.state.attack.form !== form) add('換階');
      form = event.state.attack.form;
    }
    if (event.type === 'retry') {
      const { rows } = result.events.slice(0, i).findLast(item => item.type === 'settled').state;
      // 規則改壞時這一局可能卡住、沒有結算。統計不能中斷，才能回報哪裡不同。
      const after = result.events.slice(i).find(item => item.type === 'settled')?.state.rows;
      if (!after) continue;
      add('重試 結果與前一次不同', JSON.stringify(rows) === JSON.stringify(after) ? 0 : 1);
      const dead = list => list.some(row => row.health === 0);
      add('重試 倒下後全員存活', dead(rows) && !dead(after) ? 1 : 0);
    }
    if (event.type === 'probe') {
      const { seat, before, accepted } = event;
      const reason = before.phase === 'end' ? '波次已結算' : before.busySeats.includes(seat) ? '正在出招' :
        !before.manualSeats.includes(seat) ? '電腦席位' : before.rows[seat].state === 'ready' ? '已收招' : '條件不符';
      add('試錯 ' + reason + ' ' + (accepted ? '接受' : '拒絕'));
      add('試錯 ' + kinds[event.kind] + ' ' + (accepted ? '接受' : '拒絕'));
      if (digestState(before) !== digestState(event.after)) add('試錯 戰況改變');
    }
    if (event.type !== 'act') continue;
    const { seat, kind, indices, before } = event, manual = before.manualSeats.includes(seat);
    if (['takeover', 'delegate'].includes(kind)) {
      add('換手 ' + kinds[kind]);
      if (before.busySeats.length) add('換手 有人正在出招時');
      const turns = (swapped.get(seat)?.turns ?? 0) + 1;
      if (turns === 2) add('換手 同一席來回');
      swapped.set(seat, { turns, fresh: true });
      continue;
    }
    if (swapped.get(seat)?.fresh && (manual ? event.commanded : kind !== 'linked')) {
      swapped.get(seat).fresh = false;
      add('換手 之後由' + (manual ? '玩家' : '電腦') + '出招');
    }
    if (event.commanded && strandedFinish(event, result.options.team, swords)) add('無牌可配時手動收招');
    add((manual ? '手動 ' : seat === null ? '' : '電腦 ') + kinds[kind]);
    if (kind === 'continue') waiting.add(seat);
    else if (kind === 'pair' && waiting.delete(seat)) add('保留的第二對打出');
    const row = before.rows[seat];
    if (kind === 'pair' && row.cards[indices[0]] !== row.cards[indices[1]]) {
      add(row.pairs === 2 ? '劍技 ' + result.options.team[seat].weapon : '引雷');
    }
  }
  return counts;
}
// 還有配對次數，但手上沒有任何能配的牌，由玩家自己收招。
export function strandedFinish({ seat, kind, before }, team, swords) {
  return ['finish', 'follow', 'settle'].includes(kind) && before.rows[seat].pairs > 0 &&
    !legalPairs(before.rows[seat], team[seat], swords).length;
}
export function addTally(total, counts) {
  for (const [key, n] of Object.entries(counts)) total[key] = (total[key] ?? 0) + n;
  return total;
}
