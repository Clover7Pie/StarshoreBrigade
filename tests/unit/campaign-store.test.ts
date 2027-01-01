import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { beginHunt, recordOutcome } from '../../src/game/campaign/hunt';
import { newCampaign, restoreCampaign, type CampaignSave } from '../../src/game/campaign/save';
import { campaignKey, openCampaign } from '../../src/game/campaign/store';
import { exportCampaign, importCampaign } from '../../src/game/campaign/transfer';

const oldKey = 'starshore.hunt.port.25';
const backup = campaignKey + '.backup', upgrade = campaignKey + '.upgrade', damaged = campaignKey + '.damaged';
const read = (name: string): Record<string, string> =>
  JSON.parse(readFileSync(new URL(`../fixtures/saves/${name}.json`, import.meta.url), 'utf8'));

// 只模擬瀏覽器儲存會用到的部分。refuse 決定哪些位置寫入時會被拒絕。
function browser(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  const disk = {
    refuse: (_key: string) => false,
    storage: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem(key: string, value: string) {
        if (disk.refuse(key)) throw new DOMException('quota', 'QuotaExceededError');
        items.set(key, value);
      },
    },
    get: (key: string) => items.get(key),
    set: (key: string, value: string) => void items.set(key, value),
    remove: (key: string) => void items.delete(key),
    all: () => Object.fromEntries(items),
    open: () => openCampaign(() => disk.storage),
  };
  return disk;
}
const codes = (store: ReturnType<typeof openCampaign>) => store.issues.map(issue => issue.code);
const mute = (save: CampaignSave) => ({ save: { ...save, sound: false } });
const tokens = (n: number) => (save: CampaignSave) => ({ save: { ...save, gacha: { ...save.gacha, tokens: n } } });
const winCrab = (save: CampaignSave) => {
  const begun = beginHunt(save, 'crab', 'a');
  return recordOutcome(begun.save, begun.trip, { won: true, paid: 3, skip: false, wave: 5, peak: 6, flawless: true });
};
const winner = winCrab(newCampaign()).save;

describe('開啟與寫入', () => {
  it('沒有任何存檔時是新的冒險，開啟本身不寫入', () => {
    const disk = browser(), store = disk.open();
    expect(store.save).toEqual(newCampaign());
    expect(store.issues).toEqual([]);
    expect(disk.all()).toEqual({});
  });

  it('更新後重開內容相同，並保留前一次的備份', () => {
    const disk = browser(), store = disk.open();
    const { result, problem } = store.update(winCrab);
    expect(problem).toBeNull();
    expect(result.events.map(event => event.id)).toEqual(['after:crab', 'join:yukino', 'unlock:stone']);
    expect(disk.open().save).toEqual(store.save);
    const before = disk.get(campaignKey);
    store.update(mute);
    expect(disk.get(backup)).toBe(before);
    // 內容沒變就不寫，備份仍是上一份不同的內容。
    store.update(mute);
    expect(disk.get(backup)).toBe(before);
  });

  it('寫入失敗保留原檔並回報，本次仍能繼續，恢復後一起寫入', () => {
    const disk = browser(), store = disk.open();
    store.update(winCrab);
    const original = disk.get(campaignKey);
    disk.refuse = () => true;
    const { problem } = store.update(tokens(5));
    expect(problem).toMatchObject({ code: 'unwritable', message: expect.stringContaining('之前存好的都還在') });
    expect(disk.get(campaignKey)).toBe(original);
    expect(store.save.gacha.tokens).toBe(5);
    disk.refuse = () => false;
    expect(store.update(mute).problem).toBeNull();
    expect(disk.open().save).toMatchObject({ sound: false, gacha: { tokens: 5 }, crab: { wins: 1 } });
  });

  it('只有備份寫不下時，仍優先保存最新進度', () => {
    const disk = browser(), store = disk.open();
    store.update(winCrab);
    disk.refuse = key => key === backup;
    expect(store.update(tokens(5)).problem).toBeNull();
    expect(disk.open().save.gacha.tokens).toBe(5);
  });

  it('瀏覽器完全不給讀寫時可以玩，但不覆寫任何內容', () => {
    const store = openCampaign(() => { throw new DOMException('denied', 'SecurityError'); });
    expect(codes(store)).toEqual(['unreadable']);
    expect(store.update(winCrab).problem?.code).toBe('unreadable');
    expect(store.save.crab.wins).toBe(1);
  });

  it('另一個分頁先寫入時接續它的進度；本頁有沒存到的變更就不覆蓋', () => {
    const disk = browser(), first = disk.open(), second = disk.open();
    first.update(winCrab);
    second.update(tokens(5));
    expect(second.save).toMatchObject({ crab: { wins: 1 }, gacha: { tokens: 5 } });
    disk.refuse = () => true;
    first.update(mute);
    disk.refuse = () => false;
    second.update(tokens(6));
    const saved = disk.get(campaignKey);
    // first 還沒看過 second 的內容，又有沒寫入的變更。
    expect(first.update(tokens(9)).problem?.code).toBe('conflict');
    expect(disk.get(campaignKey)).toBe(saved);
  });
});

describe('從舊版升級', () => {
  it.each(['v20', 'v21-sword', 'v21-skill', 'v21-party', 'v25-skill', 'v25'])(
    '%s 寫到新位置，舊位置一字不動，原文另存一份', name => {
      const old = read(name), disk = browser(old), store = disk.open();
      const [key, raw] = Object.entries(old)[0];
      expect(store.save).toEqual(restoreCampaign(JSON.parse(raw)));
      expect(store.issues).toEqual([]);
      expect(disk.all()).toEqual(old);
      expect(store.update(mute).problem).toBeNull();
      expect(disk.all()).toMatchObject(old);
      expect(disk.get(upgrade)).toBe(raw);
      expect(disk.get(key)).toBe(raw);
      expect(disk.open().save).toEqual(store.save);
    });

  it('新位置已有存檔時不再讀舊檔', () => {
    const disk = browser({ ...read('v25'), [campaignKey]: JSON.stringify(winner) });
    expect(disk.open().save).toEqual(winner);
  });

  it('最新一代損毀時改用前一代，壞掉的原文留在原位', () => {
    const disk = browser({ [oldKey]: '{"team":', ...read('v21-party') }), store = disk.open();
    expect(codes(store)).toEqual(['legacyDamaged']);
    expect(store.save.crab.wins).toBe(3);
    store.update(mute);
    expect(disk.get(oldKey)).toBe('{"team":');
  });

  it('舊檔只剩舊版自己留的備份時也能救回', () => {
    const [raw] = Object.values(read('v21-party'));
    const store = browser({ [oldKey]: 'x', [oldKey + '.backup']: raw }).open();
    expect(store.save.crab).toMatchObject({ wins: 3, owned: true });
  });

  it('原文備份寫不下時不寫入新位置', () => {
    const old = read('v25'), disk = browser(old), store = disk.open();
    disk.refuse = key => key === upgrade;
    expect(store.update(mute).problem?.code).toBe('unwritable');
    expect(disk.all()).toEqual(old);
    disk.refuse = () => false;
    expect(store.update(tokens(1)).problem).toBeNull();
    expect(disk.open().save).toMatchObject({ sound: false, gacha: { tokens: 1 } });
  });

  it('第 21 版以前另外存放的戰鬥偏好一起帶過來', () => {
    const settings = { 'starshore.hunt.autoFollow': 'false', 'starshore.hunt.effects': 'simple' };
    expect(browser({ ...read('v21-party'), ...settings }).open().save.preferences)
      .toMatchObject({ autoFollow: false, effects: 'simple' });
    // 第 25 版存檔裡的設定較新，優先採用。
    expect(browser({ ...read('v25'), ...settings }).open().save.preferences).toMatchObject({ effects: 'fast' });
  });
});

describe('損毀與較新的版本', () => {
  const good = JSON.stringify(winner);
  it.each(['{"version":26,"cr', '', 'null', '[]', '{}', '"x"'])('主檔是 %j 時改用完好的備份，原文另外留存', broken => {
    const disk = browser({ [campaignKey]: broken, [backup]: good, ...read('v25') }), store = disk.open();
    expect(codes(store)).toEqual(['damaged', 'restored']);
    expect(store.save).toEqual(winner);
    expect(disk.get(campaignKey)).toBe(broken);
    expect(store.update(mute).problem).toBeNull();
    expect(disk.get(damaged)).toBe(broken);
    expect(disk.get(backup)).toBe(good);
    expect(disk.open().save).toEqual({ ...winner, sound: false });
    // 再壞一次也不蓋掉前一次留下的原文。
    disk.set(campaignKey, 'again');
    disk.open().update(tokens(2));
    expect(disk.get(damaged)).toBe(broken);
    expect(disk.get(damaged + '.2')).toBe('again');
  });

  it('壞檔的原文留不下來時，不覆寫主檔', () => {
    const disk = browser({ [campaignKey]: '{bad', [backup]: good }), store = disk.open();
    disk.refuse = key => key.startsWith(damaged);
    expect(store.update(mute).problem?.code).toBe('unwritable');
    expect(disk.get(campaignKey)).toBe('{bad');
  });

  it('主檔和備份都壞時退回舊版存檔', () => {
    const disk = browser({ [campaignKey]: '{bad', [backup]: '{bad', ...read('v25') }), store = disk.open();
    expect(store.save).toEqual(restoreCampaign(JSON.parse(read('v25')[oldKey])));
    expect(codes(store)).toContain('damaged');
  });

  it('主檔不見但備份還在時使用備份', () => {
    const store = browser({ [backup]: good }).open();
    expect(store.save).toEqual(winner);
    expect(codes(store)).toEqual(['restored']);
  });

  it('部分欄位壞掉時補上預設值，原文另外留存，不蓋掉完好的備份', () => {
    const broken = JSON.stringify({ ...winner, stone: { ...winner.stone, ore: 'many' } });
    const disk = browser({ [campaignKey]: broken, [backup]: good }), store = disk.open();
    expect(codes(store)).toEqual(['repaired']);
    expect(store.save).toEqual(winner);
    store.update(mute);
    expect(disk.get(damaged)).toBe(broken);
    expect(disk.get(backup)).toBe(good);
  });

  it('更新版本的存檔完全不動，匯入也不能蓋掉', () => {
    const newer = JSON.stringify({ ...winner, version: 27, extra: 1 });
    const disk = browser({ [campaignKey]: newer, [backup]: good, ...read('v25') }), store = disk.open();
    const before = disk.all();
    expect(codes(store)).toContain('newer');
    expect(store.update(mute).problem?.code).toBe('newer');
    expect(store.replace(newCampaign())?.code).toBe('newer');
    expect(disk.all()).toEqual(before);
  });

  it('玩到一半另一個分頁升到更新的版本，也不覆寫', () => {
    const disk = browser(), store = disk.open();
    store.update(winCrab);
    const newer = JSON.stringify({ ...winner, version: 27 });
    disk.set(campaignKey, newer);
    expect(store.update(mute).problem?.code).toBe('newer');
    expect(disk.get(campaignKey)).toBe(newer);
  });
});

describe('匯入取代', () => {
  it('搬到另一台裝置後逐項相同', () => {
    const from = browser(read('v25')).open();
    from.update(winCrab);
    const disk = browser({ [campaignKey]: JSON.stringify(winner) }), store = disk.open();
    expect(store.replace(importCampaign(exportCampaign(from.save)))).toBeNull();
    expect(store.save).toEqual(from.save);
    expect(disk.open().save).toEqual(from.save);
    expect(JSON.parse(disk.get(campaignKey + '.replaced')!)).toEqual(winner);
  });

  it('寫入失敗時本機進度與使用中的進度都不變', () => {
    const disk = browser({ [campaignKey]: JSON.stringify(winner) }), store = disk.open();
    disk.refuse = () => true;
    expect(store.replace(newCampaign())?.code).toBe('unwritable');
    expect(store.save).toEqual(winner);
    expect(disk.open().save).toEqual(winner);
  });
});
