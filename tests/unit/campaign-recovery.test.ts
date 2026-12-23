import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { beginHunt, keepWave, markPlayed, recordOutcome, type HuntResult } from '../../src/game/campaign/hunt';
import { isOpen } from '../../src/game/campaign/road';
import { newCampaign, restoreCampaign, type CampaignSave, type Trip } from '../../src/game/campaign/save';
import { campaignKey, openCampaign } from '../../src/game/campaign/store';
import { exportCampaign, importCampaign } from '../../src/game/campaign/transfer';
import type { BossId } from '../../src/hunt/roster';

const oldKey = 'starshore.hunt.port.25';
const backup = campaignKey + '.backup', damaged = campaignKey + '.damaged', rescue = campaignKey + '.rescue';
const veteran = JSON.parse(readFileSync(new URL('../fixtures/saves/v25.json', import.meta.url), 'utf8'))[oldKey] as string;

function browser(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  const disk = {
    refuse: (_key: string) => false,
    get: (key: string) => items.get(key),
    set: (key: string, value: unknown) => void items.set(key, typeof value === 'string' ? value : JSON.stringify(value)),
    values: () => [...items.values()],
    open: () => openCampaign(() => ({
      getItem: key => items.get(key) ?? null,
      setItem(key, value) {
        if (disk.refuse(key)) throw new DOMException('quota', 'QuotaExceededError');
        items.set(key, value);
      },
    })),
  };
  return disk;
}
const codes = (store: ReturnType<typeof openCampaign>) => store.issues.map(issue => issue.code);
const tokens = (n: number) => (save: CampaignSave) => ({ save: { ...save, gacha: { ...save.gacha, tokens: n } } });
const victory: HuntResult = { won: true, paid: 3, skip: false, wave: 6, peak: 5, flawless: false };
const partly = (paid: number): HuntResult => ({ ...victory, won: false, paid });
let trips = 0;
function win(save: CampaignSave, ...bosses: BossId[]) {
  for (const boss of bosses) {
    const begun = beginHunt(save, boss, 'win-' + ++trips);
    save = recordOutcome(begun.save, begun.trip, victory).save;
  }
  return save;
}
const older = win(newCampaign(), 'crab');
const newer = win(older, 'stone', 'crab');
const text = (value: unknown) => JSON.stringify(value);

describe('主檔部分損毀', () => {
  it('壞掉的欄位用備份補，完好的欄位維持主檔較新的內容', () => {
    const broken = text({ ...newer, crab: 'x' });
    const disk = browser({ [campaignKey]: broken, [backup]: text(older) }), store = disk.open();
    expect(codes(store)).toEqual(['repaired']);
    expect(store.save).toEqual({ ...newer, crab: older.crab });
    for (let n = 1; n < 5; n++) expect(store.update(tokens(n)).problem).toBeNull();
    expect(disk.open().save.crab).toEqual(older.crab);
    expect(disk.get(damaged)).toBe(broken);
    expect(disk.get(rescue)).toBe(text(older));
  });

  it.each([{ team: 2 }, { version: 26, team: 2 }, { version: 26, crab: {} }])('只剩 %j 時其餘由備份補回，並明確告知', stub => {
    const disk = browser({ [campaignKey]: text(stub), [backup]: text(newer) }), store = disk.open();
    expect(codes(store)).toEqual(['repaired']);
    expect(store.save).toEqual(newer);
    for (let n = 1; n < 5; n++) store.update(tokens(n));
    expect(disk.open().save.crab).toEqual(newer.crab);
    expect(disk.values()).toContain(text(newer));
  });

  it('只剩少數欄位又沒有備份時仍算缺損，原文留存', () => {
    const disk = browser({ [campaignKey]: '{"version":26,"team":2}' }), store = disk.open();
    expect(codes(store)).toEqual(['repaired']);
    store.update(tokens(1));
    expect(disk.get(damaged)).toBe('{"version":26,"team":2}');
  });

  it('還沒有備份時，用當初升級的舊版原文補', () => {
    const disk = browser({ [oldKey]: veteran });
    disk.open().update(tokens(7));
    const main = JSON.parse(disk.get(campaignKey)!);
    disk.set(campaignKey, { ...main, dragon: null });
    const store = disk.open();
    expect(codes(store)).toEqual(['repaired']);
    expect(store.save).toMatchObject({ dragon: { wins: 4, owned: true }, gacha: { tokens: 7 } });
    expect(store.save.partners).toHaveLength(4);
  });

  it('主檔和備份缺在不同欄位時互相補齊', () => {
    const main = { ...newer, crab: 7, story: 'x' };
    const spare = { ...older, story: ['prologue'], stone: [], partners: null };
    const store = browser({ [campaignKey]: text(main), [backup]: text(spare) }).open();
    expect(store.save).toEqual({ ...newer, crab: older.crab, story: ['prologue'] });
    expect(codes(store)).toEqual(['repaired']);
  });

  it('兩份都壞在同一欄時只有那一欄歸零，兩份原文都留存', () => {
    const main = text({ ...newer, crab: 7 }), spare = text({ ...older, crab: 'x' });
    const disk = browser({ [campaignKey]: main, [backup]: spare }), store = disk.open();
    expect(store.save).toMatchObject({ crab: { wins: 0 }, stone: newer.stone, partners: newer.partners });
    for (let n = 1; n < 4; n++) store.update(tokens(n));
    expect([disk.get(damaged), disk.get(rescue)]).toEqual([main, spare]);
  });

  it('備份較舊時，完好的新欄位不倒退', () => {
    const fresh: CampaignSave = {
      ...newer, story: ['prologue', 'after:crab'], pending: ['join:yukino'], dragon: { ...newer.dragon, seen: true, owned: true, wins: 3 },
      costumes: { owned: { ...newer.costumes.owned, chidori: ['default', 'festival'] }, worn: { ...newer.costumes.worn, chidori: 'festival' } },
      party: ['yukino', 'chidori', 'homura', 'yozuki'], cpuStyles: ['assault', 'guard', 'support', 'balanced'],
    };
    fresh.loadouts = fresh.loadouts.map(seat => ({ ...seat, chidori: { weapon: 'dragon', passive: 'dragon' } }));
    const spare = { ...older, dragon: { ...fresh.dragon, wins: 3 }, costumes: fresh.costumes };
    const broken = {
      ...fresh, dragon: { ...fresh.dragon, owned: 'yes', best: undefined }, sound: 0,
      costumes: { ...fresh.costumes, owned: 3 }, party: ['yukino', 'ghost', 'homura', 'yozuki'], pending: ['join:yukino', 4],
    };
    const { save } = browser({ [campaignKey]: text(broken), [backup]: text(spare) }).open();
    expect(save).toMatchObject({
      crab: fresh.crab, stone: fresh.stone, dragon: fresh.dragon, story: fresh.story, loadouts: fresh.loadouts,
      cpuStyles: fresh.cpuStyles, party: fresh.party, costumes: fresh.costumes, sound: true, notices: [],
    });
    expect(save.pending).toContain('join:yukino');
    expect(save.pending).not.toContain('after:crab');
  });

  it('逐一弄壞或刪掉每個欄位，備份完好就能全部救回', () => {
    const begun = beginHunt(restoreCampaign(JSON.parse(veteran)), 'crab', 'solo');
    const base = recordOutcome(begun.save, begun.trip, partly(1));
    const full: CampaignSave = {
      ...keepWave(base.save, base.trip, 2, 'wave-2'), story: ['prologue'], pending: ['unlock:stone'], hints: ['charge'],
      gacha: { tokens: 3, pity: { first: 4 } },
    };
    const good = text(full);
    const paths: (string | number)[][] = [];
    const walk = (value: unknown, path: (string | number)[]) => {
      if (path.length) paths.push(path);
      if (value && typeof value === 'object') for (const [key, item] of Object.entries(value)) {
        walk(item, [...path, Array.isArray(value) ? Number(key) : key]);
      }
    };
    walk(full, []);
    const lost: string[] = [];
    // 介面自訂的偏好不由這裡判斷對錯；version 由存放位置決定。
    for (const path of paths.filter(path => path[1] !== 'questView')) for (const junk of [{ junk: 1 }, -1.5, undefined]) {
      const broken = JSON.parse(good), last = path.at(-1)!;
      const parent = path.slice(0, -1).reduce((item, key) => item[key], broken);
      if (junk === undefined && Array.isArray(parent)) continue;
      if (junk === undefined) delete parent[last]; else parent[last] = junk;
      const store = browser({ [campaignKey]: text(broken), [backup]: good }).open();
      try {
        expect(store.save).toEqual(full);
        expect(codes(store)).toEqual(['repaired']);
      } catch { lost.push(path.join('.') + ' ← ' + text(junk)); }
    }
    expect(paths.length).toBeGreaterThan(300);
    // 前兩項把空的預設變成預設編成，最後一項只多出一個不認得的偏好，都沒有失去內容。
    // 保底次數的卡池名稱不固定，少一個或多一個看不出來，由抽卡的票決定怎麼檢查。
    expect(lost).toEqual([
      'presets.3 ← {"junk":1}', 'presets.4 ← {"junk":1}',
      'gacha.pity ← {"junk":1}', 'gacha.pity.first ← undefined', 'preferences ← {"junk":1}',
    ]);
  }, 20_000); // 要開上千份存檔，機器忙的時候會超過預設的 5 秒。

  it('備份原文留不下來時不寫入，主檔與備份都不變', () => {
    const disk = browser({ [campaignKey]: '{"team":2}', [backup]: text(newer) }), store = disk.open();
    disk.refuse = key => key.startsWith(rescue);
    expect(store.update(tokens(1)).problem?.code).toBe('unwritable');
    expect([disk.get(campaignKey), disk.get(backup)]).toEqual(['{"team":2}', text(newer)]);
  });

  it('整份損毀後改用備份時，備份原文同樣另外留存', () => {
    const disk = browser({ [campaignKey]: '{bad', [backup]: text(newer) }), store = disk.open();
    for (let n = 1; n < 4; n++) store.update(tokens(n));
    expect(disk.get(rescue)).toBe(text(newer));
  });

  it('玩到一半主檔才壞掉，使用中的進度不倒退', () => {
    for (const broken of ['{bad', '{"team":2}', text({ ...newer, crab: 'x' })]) {
      const disk = browser(), store = disk.open();
      store.update(() => ({ save: older }));
      store.update(() => ({ save: newer }));
      disk.set(campaignKey, broken);
      expect(store.update(tokens(3)).problem).toBeNull();
      expect(store.save).toEqual(tokens(3)(newer).save);
      expect(disk.get(damaged)).toBe(broken);
      expect(disk.get(rescue)).toBe(text(older));
    }
  });

  it('另一個分頁寫過之後主檔壞掉，接續它留下的備份', () => {
    const disk = browser(), mine = disk.open(), other = disk.open();
    mine.update(() => ({ save: older }));
    other.update(() => ({ save: newer }));
    other.update(tokens(1));
    disk.set(campaignKey, '{"team":2}');
    mine.update(tokens(2));
    expect(mine.save).toEqual(tokens(2)(newer).save);
  });

  it('完好的存檔不會誤報', () => {
    for (const save of [newCampaign(), newer, restoreCampaign(JSON.parse(veteran))]) {
      expect(codes(browser({ [campaignKey]: text(save), [backup]: text(older) }).open())).toEqual([]);
    }
  });

  it('第 26 版最初寫下的存檔一直都算完好', () => {
    const raw = readFileSync(new URL('../fixtures/saves/v26.json', import.meta.url), 'utf8');
    const store = browser(JSON.parse(raw)).open();
    expect(store.issues).toEqual([]);
    expect(store.save).toMatchObject(JSON.parse(JSON.parse(raw)[campaignKey]));
  });

  it('舊版存檔部分損毀時也會告知，原文不動', () => {
    const raw = text({ ...JSON.parse(veteran), crab: 'x' });
    const disk = browser({ [oldKey]: raw }), store = disk.open();
    expect(codes(store)).toEqual(['legacyRepaired']);
    expect(store.save.dragon.wins).toBe(4);
    store.update(tokens(1));
    expect(disk.get(oldKey)).toBe(raw);
    expect(disk.get(campaignKey + '.upgrade')).toBe(raw);
  });
});

describe('匯入之後', () => {
  const imported = importCampaign(exportCampaign(restoreCampaign(JSON.parse(veteran))));

  it('缺損欄位由匯入的內容補，不混進匯入前的進度', () => {
    const disk = browser({ [campaignKey]: text(newer), [backup]: text(older) }), store = disk.open();
    expect(store.replace(imported)).toBeNull();
    disk.set(campaignKey, { ...imported, crab: 'x', stone: null });
    expect(disk.open().save).toEqual(imported);
    // 匯入前的進度另外留著。
    expect(disk.get(campaignKey + '.replaced')).toBe(text(newer));
  });

  it('備份寫不下時也不拿匯入前的備份來補', () => {
    const disk = browser({ [campaignKey]: text(newer), [backup]: text(older) }), store = disk.open();
    const whole = text(imported);
    let wrote = false;
    disk.refuse = key => key === backup && !wrote && (wrote = true);
    expect(store.replace(imported)).toBeNull();
    expect(disk.get(campaignKey)).toBe(whole);
    disk.set(campaignKey, { ...imported, crab: 'x' });
    const reopened = disk.open();
    expect(reopened.save.crab.wins).toBe(0);
    expect(codes(reopened)).toEqual(['repaired']);
  });

  it('缺了欄位的新版轉移檔拒絕匯入', () => {
    const file = JSON.parse(exportCampaign(newer));
    expect(() => importCampaign(text({ ...file, progress: { version: 26, team: 2 } }))).toThrow('存檔內容無效');
    delete file.progress.crab.wins;
    expect(() => importCampaign(text(file))).toThrow('存檔內容無效');
  });
});

describe('同一場只領一次', () => {
  const paused = () => {
    const begun = beginHunt(newCampaign(), 'crab', 'solo');
    const { save, trip } = recordOutcome(begun.save, begun.trip, partly(1));
    return keepWave(save, trip, 3, 'wave-3');
  };

  it('兩個分頁續打同一場，素材、核心和勝場只算一次', () => {
    const disk = browser({ [campaignKey]: text(paused()) }), first = disk.open(), second = disk.open();
    const resume = (trip: Trip) => (save: CampaignSave) => recordOutcome(save, trip, victory);
    const mine = first.save.interrupted!.trip, stale = second.save.interrupted!.trip;
    first.update(resume(mine));
    const { result } = second.update(resume(stale));
    expect(result.events).toEqual([]);
    expect(result.trip).toMatchObject({ paid: 3, won: true });
    expect(disk.open().save).toMatchObject({ crab: { ore: 3, core: 1, wins: 1, flawless: 0 }, interrupted: null });
    // 已打贏的那一場不會被另一頁的波初快照重新掛回去。
    second.update(save => ({ save: keepWave(save, stale, 4, 'wave-4') }));
    expect(disk.open().save.interrupted).toBeNull();
  });

  it('先領 1 份再領到 3 份只補 2 份，順序顛倒或重送都一樣', () => {
    const { save: begun, trip } = beginHunt(newCampaign(), 'crab', 'online');
    let save = begun;
    for (const [paid, total] of [[1, 1], [1, 1], [3, 3], [2, 3], [3, 3]]) {
      save = recordOutcome(save, trip, partly(paid)).save;
      expect(save.crab).toMatchObject({ ore: total, wins: 0 });
    }
    save = restoreCampaign(JSON.parse(text(save)));
    save = recordOutcome(save, trip, victory).save;
    save = recordOutcome(save, trip, victory).save;
    expect(save.crab).toMatchObject({ ore: 3, core: 1, wins: 1 });
  });

  it('紀錄有上限，中斷的那一場不會被擠掉', () => {
    let save = paused();
    const { trip } = save.interrupted!;
    for (let i = 0; i < 200; i++) save = win(save, 'crab');
    expect(save.claims.length).toBeLessThanOrEqual(33);
    expect(restoreCampaign(JSON.parse(text(save)))).toEqual(save);
    const ore = save.crab.ore;
    save = recordOutcome(save, { ...trip, paid: 0 }, victory).save;
    expect(save.crab.ore).toBe(ore + 2);
  });

  it('從備份補回的中斷討伐若已打贏，不再提供續打', () => {
    const before = paused();
    const after = recordOutcome(before, before.interrupted!.trip, victory).save;
    const { save } = browser({ [campaignKey]: text({ ...after, interrupted: 'x' }), [backup]: text(before) }).open();
    expect(save.interrupted).toBeNull();
    expect(save.crab.wins).toBe(1);
  });
});

describe('還沒有存檔時的舊偏好', () => {
  it('帶入自動跟隨與特效，仍是新玩家', () => {
    const disk = browser({ 'starshore.hunt.autoFollow': 'false', 'starshore.hunt.effects': 'fast' }), store = disk.open();
    expect(store.save.preferences).toMatchObject({ autoFollow: false, effects: 'fast', speed: 2 });
    expect(store.save).toMatchObject({ partners: ['chidori', 'homura'], scene: 'prologue' });
    expect(isOpen(store.save, 'stone')).toBe(false);
    expect(store.issues).toEqual([]);
    store.update(save => ({ save: markPlayed(save, 'prologue') }));
    expect(disk.open().save.preferences).toMatchObject({ autoFollow: false, effects: 'fast' });
  });
});
