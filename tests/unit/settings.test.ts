import { describe, expect, it } from 'vitest';
import { comparison } from '../../src/game/screens/settings/compare';
import { reason } from '../../src/game/screens/settings/move';
import { campaignKey, openCampaign } from '../../src/game/campaign/store';
import { newCampaign, restoreCampaign } from '../../src/game/campaign/save';
import { importCampaign } from '../../src/game/campaign/transfer';
import { applySettings } from '../../src/game/shell/apply-settings';
import { watchDowngrade } from '../../src/game/shell/downgrade';
import { frameTimes, report } from '../../src/game/shell/perf-math';
import { createSettings, type Settings } from '../../src/game/shell/settings';

function disk(seed: Record<string, string> = {}) {
  const data = new Map(Object.entries(seed));
  return { data, getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
}
const open = (store: ReturnType<typeof disk>, reduced = false) => createSettings(() => openCampaign(() => store), () => reduced);
const all = ({ speed, calm, autoFollow, quality }: Settings) => ({ speed, calm, autoFollow, quality });

describe('偏好讀寫', () => {
  it('新玩家的預設值；只是讀不寫入', () => {
    const store = disk();
    expect(all(open(store))).toEqual({ speed: 1, calm: false, autoFollow: true, quality: 'auto' });
    expect(store.data.size).toBe(0);
  });

  it('改了立即通知並寫進戰役存檔，重新開啟還在', () => {
    const store = disk(), settings = open(store), heard: Settings[] = [];
    const off = settings.on(now => heard.push(now));
    expect(settings.set({ speed: 2, calm: true, autoFollow: false, quality: 'mid' })).toBeNull();
    const wanted = { speed: 2, calm: true, autoFollow: false, quality: 'mid' };
    expect(all(settings)).toEqual(wanted);
    expect(heard).toEqual([wanted]);
    expect(all(open(store))).toEqual(wanted);
    expect(JSON.parse(store.data.get(campaignKey)!).preferences).toMatchObject({ speed: 2, effects: 'simple', autoFollow: false, quality: 'mid' });
    off();
    settings.set({ speed: 1 });
    expect(heard).toHaveLength(1);
  });

  it('不蓋掉別處剛寫入的進度', () => {
    const store = disk(), settings = open(store);
    settings.set({ speed: 2 });
    openCampaign(() => store).update(save => ({ save: { ...save, crab: { ...save.crab, ore: 7 } } }));
    settings.set({ autoFollow: false });
    expect(openCampaign(() => store).save.crab.ore).toBe(7);
  });

  it('寫不進去時本次仍有效並回報原因', () => {
    const settings = createSettings(() => openCampaign(() => ({ getItem: () => null, setItem: () => { throw Error('滿了'); } })), () => false);
    expect(settings.set({ speed: 2 })?.code).toBe('unwritable');
    expect(settings.speed).toBe(2);
  });

  it('沒選過演出時跟著系統的減少動態，選了就照玩家的', () => {
    const store = disk(), settings = open(store, true);
    expect(settings.calm).toBe(true);
    // 改別的項目不能順便把演出定下來。
    settings.set({ speed: 2 });
    expect(open(store, false).calm).toBe(false);
    settings.set({ calm: false });
    expect(open(store, true).calm).toBe(false);
  });
});

describe('舊版偏好沿用', () => {
  const legacy = (preferences: object) => ({ 'starshore.hunt.port.25': JSON.stringify({ version: 25, team: 2, party: ['chidori', 'homura', 'yukino', 'yozuki'], preferences }) });
  it('存檔裡的自動追擊與簡化演出', () => {
    expect(all(open(disk(legacy({ autoFollow: false, effects: 'simple' }))))).toMatchObject({ autoFollow: false, calm: true, speed: 1 });
  });
  it('快速演出換成 2 倍', () => {
    expect(all(open(disk(legacy({ effects: 'fast' }))))).toMatchObject({ speed: 2, calm: false });
  });
  it('只有外部偏好、沒有存檔的舊玩家', () => {
    const settings = open(disk({ 'starshore.hunt.autoFollow': 'false', 'starshore.hunt.effects': 'simple' }));
    expect(all(settings)).toMatchObject({ autoFollow: false, calm: true });
  });
});

describe('套用到舞台', () => {
  it('改別的偏好不會把自動降下來的畫質拉回高', () => {
    const settings = open(disk()), sets: string[] = [], root = { dataset: {} as DOMStringMap };
    const stage = { calm: false, set quality(to: Settings['quality']) { sets.push(to); }, get quality() { return 'auto' as const; } };
    applySettings(settings, stage, root);
    settings.set({ speed: 2 });
    settings.set({ calm: true });
    expect(sets).toEqual(['auto']);
    expect(stage.calm).toBe(true);
    expect(root.dataset.calm).toBe('');
    settings.set({ quality: 'high', calm: false });
    expect(sets).toEqual(['auto', 'high']);
    expect(root.dataset.calm).toBeUndefined();
  });
});

describe('降畫質提示', () => {
  function rig() {
    let downgrade = () => {}, restore = () => {}, shown = 0, open = 0;
    const settings = open_(disk());
    const watch = watchDowngrade({
      stage: { onDowngrade: listener => { downgrade = () => listener('mid'); return () => {}; } },
      settings,
      show: back => { shown++; open++; restore = back; return () => { open--; }; },
    });
    return { settings, watch, downgrade: () => downgrade(), restore: () => restore(), get shown() { return shown; }, get open() { return open; } };
  }
  const open_ = open;

  it('同一場只出現一次，換場景才會再出現', () => {
    const it_ = rig();
    it_.downgrade(); it_.downgrade();
    expect([it_.shown, it_.open]).toEqual([1, 1]);
    it_.watch.nextScene();
    expect(it_.open).toBe(0);
    it_.downgrade();
    expect(it_.shown).toBe(2);
  });

  it('按改回高畫質就記住高畫質並收起', () => {
    const it_ = rig();
    it_.downgrade();
    it_.restore();
    expect(it_.settings.quality).toBe('high');
    expect(it_.open).toBe(0);
  });
});

describe('進度轉移', () => {
  const rich = restoreCampaign({ version: 25, team: 4, crab: { wins: 5, ore: 9, core: 2, owned: true, seen: true } });
  it('看得出哪邊比較多', () => {
    const { totals, verdict } = comparison(newCampaign(), rich);
    expect(verdict.tone).toBe('more');
    expect(totals.find(({ name }) => name === '討伐勝利')).toMatchObject({ now: '0 次', file: '5 次', more: 'file' });
    expect(comparison(rich, newCampaign()).verdict.tone).toBe('less');
    expect(comparison(rich, rich).verdict.tone).toBe('same');
  });
  it('各有多有少', () => {
    const other = restoreCampaign({ version: 25, team: 2, lava: { wins: 9, seen: true } });
    expect(comparison(rich, other).verdict.tone).toBe('mixed');
  });
  it('錯誤訊息不出現工程用語', () => {
    const why = (raw: string) => { try { importCampaign(raw); return ''; } catch (error) { return reason(error); } };
    expect(why('')).toContain('空的');
    expect(why('{壞')).toContain('讀不懂');
    expect(why('{"format":"starshore.hunt.progress","version":9,"progress":{}}')).toContain('更新版');
    expect(why('{"format":"starshore.hunt.progress","version":2,"progress":{"version":99}}')).toContain('更新版');
    expect(why('{"format":"別的","version":1}')).toContain('認得');
    expect(why('{"team":9}')).toContain('壞掉');
    for (const raw of ['', '{壞', '{"team":9}']) expect(why(raw)).not.toMatch(/JSON|格式|無效/);
  });
});

describe('測速的數字', () => {
  it('平均與最慢 5%', () => {
    const gaps = [...Array<number>(95).fill(10), ...Array<number>(5).fill(50)];
    expect(frameTimes(gaps)).toEqual({ average: 12, slowest: 50, count: 100 });
    expect(frameTimes([])).toEqual({ average: 0, slowest: 0, count: 0 });
  });
  it('複製的文字帶顯示卡和每個場景', () => {
    const text = report({ gpu: '某顯示卡', screen: '844×390', quality: '自動', browser: 'x' }, [{ scene: '港口', average: 20, slowest: 40, count: 3, level: '中', pixels: '844×390' }]);
    expect(text).toContain('某顯示卡');
    expect(text).toContain('港口｜平均 20.0 毫秒（50 格）｜最慢 5% 40.0 毫秒（25 格）｜畫質 中');
  });
});
