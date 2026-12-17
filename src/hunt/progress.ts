import { heroIds, partyFor } from './heroes';
import { equippedSkill, mastery } from './skills';

export const progressKey = 'starshore.hunt.port.25';
const backupKey = progressKey + '.backup';
const legacyKeys = ['starshore.hunt.port.21', 'starshore.hunt.port.20'];

type Data = Record<string, unknown>;
const isData = (value: unknown): value is Data => !!value && typeof value === 'object' && !Array.isArray(value);
const data = (value: unknown): Data => isData(value) ? value : {};
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const count = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : 0;
const size = (n: unknown, fallback: number) => n === 2 || n === 3 || n === 4 ? n : fallback;

function recordFor(value: unknown) {
  const entry = data(value);
  return {
    ore: count(entry.ore), core: count(entry.core), owned: entry.owned === true,
    wins: count(entry.wins), skips: count(entry.skips), best: count(entry.best),
    fastest: count(entry.fastest) || null,
    flawless: entry.flawless == null ? null : count(entry.flawless),
  };
}

type Records = Record<string, ReturnType<typeof recordFor>>;
const weapon = (value: unknown, records: Records) =>
  typeof value === 'string' && Object.hasOwn(records, value) && records[value].owned ? value : 'basic';

function formation(value: Data, records: Records) {
  const party = partyFor(value.party);
  const team = size(value.team, 3);
  const digits = value.manual;
  const manual = typeof digits === 'string' && /^[234]*$/.test(digits)
    ? [...'234'].filter(digit => digits.includes(digit)).join('') : '';
  const maxTeam = Math.max(size(value.maxTeam, team), Number(manual.at(-1) || 0));
  const loadouts = party.map((hero, seat) => {
    const choices = data(list(value.loadouts)[seat]);
    return Object.fromEntries(heroIds.map(id => {
      const item = data(choices[id]);
      const equipped = item.weapon ?? (seat === 0 && hero === id ? value.wear : null);
      const passive = typeof item.passive === 'string' && records[item.passive]?.wins >= 3 ? item.passive : null;
      return [id, { weapon: weapon(equipped, records), passive }];
    }));
  });
  return { team, maxTeam, manual, party, loadouts };
}

// 局部缺漏只補該欄。最初的編成另存一份，之後的選角不會改到已存預設。
export function restoreProgress(value: Data, bosses: readonly string[]) {
  const records: Records & { crab: ReturnType<typeof recordFor>; dragon: ReturnType<typeof recordFor> } = {
    crab: recordFor(value.crab), dragon: recordFor(value.dragon),
  };
  for (const id of bosses) records[id] ??= recordFor(value[id]);
  const active = formation(value, records);
  const presets = Array.from({ length: 5 }, (_, index) => {
    const entry = list(value.presets)[index];
    if (isData(entry)) return { name: typeof entry.name === 'string' ? entry.name : '', ...formation(entry, records) };
    return index === 0 && !Array.isArray(value.presets)
      ? { name: '隊伍 1', ...formation(value, records) } : null;
  });
  return {
    ...records, ...active, presets, version: 25,
    wear: weapon(value.wear, records), skill: equippedSkill(value.skill, mastery(records)),
    target: typeof value.target === 'string' && bosses.includes(value.target) ? value.target : 'crab',
    sound: value.sound !== false, preferences: data(value.preferences),
  };
}

function parse(raw: string) {
  try {
    const value: unknown = JSON.parse(raw);
    if (isData(value)) return value;
  } catch { /* 仍可嘗試前一版進度。 */ }
}

export function openProgress(bosses: readonly string[]) {
  let source: Data = { maxTeam: 2 };
  let writable = false;
  try {
    let damagedCurrent = false;
    for (const key of [progressKey, ...legacyKeys]) {
      const raw = localStorage.getItem(key);
      if (raw === null) continue;
      const value = parse(raw);
      if (!value) {
        if (key === progressKey) damagedCurrent = true;
        continue;
      }
      source = value;
      if (key !== progressKey && localStorage.getItem(backupKey) === null) {
        localStorage.setItem(backupKey, raw);
      }
      break;
    }
    // 本代檔案損毀時可由舊檔遊玩，但不能用較舊的內容覆蓋它。
    writable = !damagedCurrent;
  } catch { /* 備份或讀取遭拒時仍可使用已取得的進度。 */ }
  const save = restoreProgress(source, bosses);
  function persist() {
    if (!writable) return false;
    try {
      localStorage.setItem(progressKey, JSON.stringify(save));
      return true;
    } catch {
      return false;
    }
  }
  return { save, persist };
}
