export const progressKey = 'starshore.hunt.port.25';
export const followKey = 'starshore.hunt.autoFollow';
export const effectsKey = 'starshore.hunt.effects';
const effectsModes = ['simple', 'fast', 'full'] as const;
export type HuntEffects = typeof effectsModes[number];

export const isHuntEffects = (value: unknown): value is HuntEffects =>
  effectsModes.some(mode => mode === value);
export const isSaveObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

export function parseSaveObject(raw: string | null) {
  if (raw === null) return;
  try {
    const value: unknown = JSON.parse(raw);
    if (isSaveObject(value)) return value;
  } catch { /* 上層可回退舊檔或顯示匯入錯誤。 */ }
}

type BattlePreferences = { autoFollow: boolean; effects: HuntEffects | null };
const defaults: BattlePreferences = { autoFollow: true, effects: null };

export function normalizeBattlePreferences(value: unknown, fallback = defaults): BattlePreferences {
  const chosen = isSaveObject(value) ? value : {};
  return {
    autoFollow: typeof chosen.autoFollow === 'boolean' ? chosen.autoFollow : fallback.autoFollow,
    effects: chosen.effects === null || isHuntEffects(chosen.effects) ? chosen.effects : fallback.effects,
  };
}

export function storedBattlePreferences(value?: unknown) {
  try {
    const saved = value ?? parseSaveObject(localStorage.getItem(progressKey))?.preferences;
    const effects = localStorage.getItem(effectsKey);
    return normalizeBattlePreferences(saved, {
      autoFollow: localStorage.getItem(followKey) !== 'false',
      effects: isHuntEffects(effects) ? effects : null,
    });
  } catch {
    return normalizeBattlePreferences(value);
  }
}

export function storeBattlePreferences(change: Partial<BattlePreferences>) {
  try {
    const save = parseSaveObject(localStorage.getItem(progressKey));
    if (save) {
      const preferences = isSaveObject(save.preferences) ? save.preferences : {};
      save.preferences = { ...preferences, ...storedBattlePreferences(preferences), ...change };
      localStorage.setItem(progressKey, JSON.stringify(save));
    } else if (change.autoFollow !== undefined) {
      localStorage.setItem(followKey, String(change.autoFollow));
    } else if (change.effects) {
      localStorage.setItem(effectsKey, change.effects);
    }
    return true;
  } catch {
    return false;
  }
}
