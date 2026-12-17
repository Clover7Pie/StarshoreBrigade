import { bossIds, type BossId } from './roster';
import { huntAccess } from './records';
import { heroIds, partyFor } from './heroes';
import { seatCpuStyles } from './cpu-styles';
import { equippedSkill, mastery } from './skills';
import { isSaveObject as isData, parseSaveObject, progressKey, storedBattlePreferences } from './progress-settings';

export { progressKey } from './progress-settings';
const backupKey = progressKey + '.backup';
const legacyKeys = ['starshore.hunt.port.21', 'starshore.hunt.port.20'];

type Data = Record<string, unknown>;
const data = (value: unknown): Data => isData(value) ? value : {};
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const count = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : 0;
const size = (n: unknown, fallback: number) => n === 2 || n === 3 || n === 4 ? n : fallback;

function recordFor(value: unknown) {
  const entry = data(value);
  const ore = count(entry.ore), core = count(entry.core), owned = entry.owned === true;
  const wins = count(entry.wins), skips = count(entry.skips), best = count(entry.best);
  return {
    ore, core, owned, wins, skips, best,
    seen: entry.seen === true || owned || ore + core + wins + skips + best > 0,
    fastest: count(entry.fastest) || null,
    flawless: entry.flawless == null ? null : count(entry.flawless),
  };
}

export type HuntRecord = ReturnType<typeof recordFor>;
type Records = Record<string, HuntRecord>;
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
      const passive = typeof item.passive === 'string' && Object.hasOwn(records, item.passive)
        && huntAccess(records[item.passive]).passive ? item.passive : null;
      return [id, { weapon: weapon(equipped, records), passive }];
    }));
  });
  return { team, maxTeam, manual, party, loadouts, cpuStyles: seatCpuStyles(value.cpuStyles) };
}

export type HuntFormation = ReturnType<typeof formation>;
export type TeamPreset = HuntFormation & { name: string };

// 局部缺漏只補該欄。最初的編成另存一份，之後的選角不會改到已存預設。
export function restoreProgress(value: Data, bosses: readonly string[]) {
  // 完整名冊保留每份進度，可出發的委託另由 bosses 篩選。
  const records = Object.fromEntries(bossIds.map(id => [id, recordFor(value[id])])) as
    Record<BossId, HuntRecord>;
  const active = formation(value, records);
  const presets = Array.from({ length: 5 }, (_, index): TeamPreset | null => {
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

export type Progress = ReturnType<typeof restoreProgress>;

export function openProgress(bosses: readonly string[]) {
  let source: Data = { maxTeam: 2 };
  let writable = false;
  try {
    let damagedCurrent = false;
    for (const key of [progressKey, ...legacyKeys]) {
      const raw = localStorage.getItem(key);
      if (raw === null) continue;
      const value = parseSaveObject(raw);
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
  Object.assign(save.preferences, storedBattlePreferences(save.preferences));
  function snapshot() {
    let latest = save.preferences;
    try {
      const stored = parseSaveObject(localStorage.getItem(progressKey))?.preferences;
      if (isData(stored)) latest = stored;
    } catch { /* 仍可匯出本次有效的進度。 */ }
    return { ...save, preferences: { ...save.preferences, ...storedBattlePreferences(latest) } };
  }
  function persist() {
    if (!writable) return false;
    try {
      const latest = snapshot();
      localStorage.setItem(progressKey, JSON.stringify(latest));
      save.preferences = latest.preferences;
      return true;
    } catch {
      return false;
    }
  }
  function replaceProgress(incoming: Progress) {
    try {
      // 記錄、配裝與偏好一同寫入。寫入完成前保留本機使用中的進度。
      localStorage.setItem(progressKey, JSON.stringify(incoming));
    } catch {
      return false;
    }
    Object.assign(save, incoming);
    writable = true;
    return true;
  }
  return { save, persist, snapshot, replaceProgress };
}
