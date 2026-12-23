import { createHash } from 'node:crypto';

// 基準檔的寫法。一局一行，每個事件一段文字，欄位以空白分隔。
const flag = value => String(Number(value));
const text = value => String(value).replace(/\s+/g, '_');
const spell = ({ form, size, bonus }) => form + ':' + size + (bonus === undefined ? '' : '+' + bonus);
const teamFields = [
  ['首領血量', s => s.boss], ['隊伍威力', s => s.total], ['首領牌數', s => s.rival],
  ['援護可用', s => flag(s.aid)], ['已得素材', s => s.paid], ['已擊倒', s => flag(s.settled)], ['全程無傷', s => flag(s.flawless)],
  ['首領階段:每人牌數+追加', s => spell(s.attack)], ['下招階段:每人牌數', s => spell(s.next)],
];
const seatFields = [
  ['手牌', r => r.cards.join('') || '-'],
  ['牌面標記', r => r.marks.flatMap((mark, i) => mark == null ? [] : [i + text(mark)]).join(',') || '-'],
  ['血量', r => r.health], ['充能', r => r.charge], ['防禦', r => r.defense], ['威力', r => r.power],
  ['反擊', r => r.counter ?? '-'], ['護符', r => flag(r.ward)], ['剩餘配對', r => r.pairs], ['失血', r => r.loss],
];
const messageFields = [
  ['素材', m => m.paid], ['勝利', m => flag(m.won)], ['最高連數', m => m.peak], ['無傷', m => flag(m.flawless)],
  ['跳過終階', m => flag(m.skip)], ['有人倒下', m => flag(m.dead)],
];
const values = (fields, source) => fields.map(([, read]) => read(source)).join(' ');
const packState = state => [values(teamFields, state), ...state.rows.map(row => values(seatFields, row))].join('|');

function sorted(value) {
  if (Array.isArray(value)) return value.map(sorted);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, sorted(value[key])]));
}
const digest = content => createHash('sha256').update(content).digest('base64url').slice(0, 5);

// 時間記與前一事件相隔的毫秒。指令只存執行前戰況的摘要，體積才壓得下來，
// 對不上時重跑凍結版取得完整內容。
function packEvent(event, i, events) {
  const wait = event.at - (events[i - 1]?.at ?? 0);
  if (event.type === 'act') {
    return [wait, event.seat ?? '-', event.kind, event.indices.join(',') || '-', digest(packState(event.before))].join(' ');
  }
  if (event.type === 'message') {
    const { message } = event;
    return [wait, message.event, values(messageFields, message), digest(JSON.stringify(sorted(message)))].join(' ');
  }
  return [wait, event.type, event.wave].join(' ') + '|' + packState(event.state);
}

const seatText = seat => [seat.hero, seat.weapon, seat.passive ?? '-', seat.style, seat.control].join('/');
const readSeat = line => {
  const [hero, weapon, passive, style, control] = line.split('/');
  return { hero, weapon, passive: passive === '-' ? null : passive, style, control };
};
const actionText = action => [action.wave, action.seat, action.kind, action.indices.join(',') || '-'].join(' ');
const readAction = line => {
  const [wave, seat, kind, indices] = line.split(' ');
  return { wave: Number(wave), seat: Number(seat), kind, indices: indices === '-' ? [] : indices.split(',').map(Number) };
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
  linked: '跨排連動', retry: '重試這波' };
const moments = { ready: '開波', retry: '重試後的開波', settled: '收招結算' };
const actText = event => (event.seat === null ? '' : event.seat + 1 + 'P ') + (kinds[event.kind] ?? event.kind) +
  (event.indices.length ? ' [' + event.indices.join(',') + ']' : '');
function title(event) {
  if (!event) return '（沒有這個事件，對局已結束）';
  if (event.type === 'act') return actText(event);
  if (event.type === 'message') return '回港訊息 ' + event.message.event;
  return moments[event.type];
}

function details(event) {
  if (event?.type === 'message') {
    return Object.entries(sorted(event.message)).map(([key, value]) => [key, JSON.stringify(value)]);
  }
  const state = event?.before ?? event?.state;
  if (!state) return [];
  return [...teamFields.map(([name, read]) => [name, String(read(state))]),
    ...state.rows.flatMap((row, i) => seatFields.map(([name, read]) => [i + 1 + 'P ' + name, String(read(row))]))];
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
  const inAct = !sameAct && (want?.type === 'act' || got?.type === 'act');
  const command = acts.length + Number(inAct);
  const lines = ['第一個不同的局　' + id, '波次　第 ' + wave + ' 波'];
  if (inAct) lines.push('指令　第 ' + command + ' 道不同');
  else if (command) lines.push('指令　第 ' + command + ' 道（' + actText(acts.at(-1)) + '）之後的結果不同');
  else lines.push('指令　這一波出招前就不同');
  lines.push('發現於　基準 ' + title(want) + '　目前 ' + title(got));
  const rows = [];
  if (want && got && want.at !== got.at) rows.push(['時間（毫秒）', String(want.at), String(got.at)]);
  const [left, right] = [new Map(details(want)), new Map(details(got))];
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
export function tally(result) {
  const counts = {};
  const add = (key, n = 1) => { if (n) counts[key] = (counts[key] ?? 0) + n; };
  const waiting = new Set();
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
      const after = result.events.slice(i).find(item => item.type === 'settled').state.rows;
      add('重試 結果與前一次不同', JSON.stringify(rows) === JSON.stringify(after) ? 0 : 1);
      const dead = list => list.some(row => row.health === 0);
      add('重試 倒下後全員存活', dead(rows) && !dead(after) ? 1 : 0);
    }
    if (event.type !== 'act') continue;
    const { seat, kind, indices, before } = event, manual = result.options.team[seat]?.control === 'manual';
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
export function addTally(total, counts) {
  for (const [key, n] of Object.entries(counts)) total[key] = (total[key] ?? 0) + n;
  return total;
}
