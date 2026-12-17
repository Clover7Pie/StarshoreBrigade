import { cpuStyles } from './cpu-styles';
import { heroIds } from './heroes';
import { restoreProgress, type Progress } from './progress';
import { isHuntEffects, isSaveObject, normalizeBattlePreferences } from './progress-settings';
import { bossIds } from './roster';
import { skillIds } from './skills';

const format = 'starshore.hunt.progress';
const fileVersion = 1;

type Data = Record<string, unknown>;
type Check = (value: unknown) => boolean;
const text = (value: unknown) => typeof value === 'string';
const boolean = (value: unknown) => typeof value === 'boolean';
const count = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const teamSize = (value: unknown) => value === 2 || value === 3 || value === 4;
const oneOf = (values: readonly unknown[]): Check => value => values.includes(value);
const nullable = (check: Check): Check => value => value === null || check(value);
const arrayOf = (limit: number, check: Check): Check => value =>
  Array.isArray(value) && value.length <= limit && value.every(check);
const fields = (value: Data, checks: Record<string, Check>) =>
  Object.entries(checks).every(([key, check]) => !Object.hasOwn(value, key) || check(value[key]));

const boss = oneOf(bossIds);
const hero = oneOf(heroIds);
const weapon = oneOf(['basic', ...bossIds]);
const skill = oneOf(skillIds);
const cpuStyle = oneOf(Object.keys(cpuStyles));
const record: Check = value => isSaveObject(value) && fields(value, {
  ore: count, core: count, wins: count, skips: count, best: count,
  owned: boolean, seen: boolean, fastest: nullable(count), flawless: nullable(count),
});
const loadout: Check = value => isSaveObject(value) && fields(value, {
  weapon, passive: nullable(boss),
});
const seat: Check = value => isSaveObject(value) && Object.entries(value).every(([id, gear]) => hero(id) && loadout(gear));
const preference: Check = value => isSaveObject(value) && fields(value, {
  autoFollow: boolean, effects: nullable(isHuntEffects), questView: oneOf(['board', 'map']),
});

function validFormation(value: Data, legacy: boolean) {
  return fields(value, {
    team: teamSize,
    maxTeam: teamSize,
    manual: item => typeof item === 'string' && /^[234]*$/.test(item),
    party: arrayOf(4, legacy ? text : hero),
    cpuStyles: arrayOf(4, cpuStyle),
    loadouts: arrayOf(4, seat),
  });
}

function validProgress(value: Data) {
  if (![undefined, 20, 21, 24, 25].includes(value.version as number | undefined)) return false;
  if (!['team', 'party', 'loadouts', 'wear', ...bossIds].some(key => Object.hasOwn(value, key))) return false;
  const legacy = value.version !== 25;
  return validFormation(value, legacy) &&
    bossIds.every(id => !Object.hasOwn(value, id) || record(value[id])) &&
    fields(value, {
      wear: weapon, target: boss, skill, sound: boolean, preferences: preference,
      presets: arrayOf(5, nullable(item => isSaveObject(item) && fields(item, { name: text }) && validFormation(item, legacy))),
    });
}

export function exportProgress(progress: Progress) {
  return JSON.stringify({ format, version: fileVersion, progress }, null, 2);
}

export function importProgress(raw: string, bosses: readonly string[]) {
  if (!raw.trim()) throw Error('這是空白存檔。');
  let file: unknown;
  try {
    file = JSON.parse(raw);
  } catch {
    throw Error('無法讀取存檔，請選擇完整的 JSON 檔案。');
  }
  let source = file;
  if (isSaveObject(file) && Object.hasOwn(file, 'format')) {
    if (file.format !== format || file.version !== fileVersion) throw Error('這個存檔格式或版本不受支援。');
    source = file.progress;
  }
  if (!isSaveObject(source) || !validProgress(source)) throw Error('存檔內容無效，請檢查進度檔案。');
  const save = restoreProgress(source, bosses);
  save.preferences = { ...save.preferences, ...normalizeBattlePreferences(save.preferences) };
  return save;
}
