import { describe, expect, it } from 'vitest';
import { newCampaign } from '../../src/game/campaign/save';
import { backupDue, backupKey, browserKey, hasProgress, needsGuide, writeBackup } from '../../src/game/offline/install';
import { bossOrder, bossReady, downloadOrder, groups, musicOf, sizeOf, type OfflineFile, withNext } from '../../src/game/offline/plan';

const file = (url: string, more: Partial<OfflineFile> = {}): OfflineFile => ({ url, bytes: 10, ...more });
const music = (name: string) => file(name, { asset: 'audio/music-' + name });
const files = [
  music('battle'), music('battle-ch2'), music('battle-phase4'), music('battle-dragon'), music('port'),
  file('hit', { asset: 'audio/sfx-hurt' }), file('app.js'), file('reef', { asset: 'scenes/reef-rocks' }),
  file('crab.js', { boss: 'crab' }), file('crab.webp', { asset: 'bosses/crab', boss: 'crab' }), file('stone.webp', { boss: 'stone' }),
];
const names = (list: readonly OfflineFile[]) => list.map(item => item.url);
const disk = () => { const data = new Map<string, string>(); return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) }; };
const beaten = (...ids: ('crab' | 'stone')[]) => { const save = newCampaign(); for (const id of ids) save[id] = { ...save[id], seen: true, wins: 1 }; return save; };

describe('離線清單分組', () => {
  it('首領自己的檔案和戰鬥音樂不算本體', () => {
    const all = groups(files);
    expect(names(all.base)).toEqual(['port', 'hit', 'app.js', 'reef']);
    expect(names(all.bosses.crab)).toEqual(['battle', 'battle-phase4', 'crab.js', 'crab.webp']);
    expect(names(all.bosses.lava)).toEqual(['battle-ch2', 'battle-phase4']);
    // 第四階的變奏沿用原曲檔案。
    expect(musicOf('dragon')).toEqual(['audio/music-battle-dragon']);
  });

  it('先本體（音樂最後）、第一章，再來是下一隻首領', () => {
    expect(bossOrder(newCampaign()).slice(0, 3)).toEqual(['crab', 'stone', 'forest']);
    const save = beaten('crab', 'stone'); save.forest = { ...save.forest, wins: 1 };
    expect(bossOrder(save)[3]).toBe('lava');
    const order = names(downloadOrder(files, newCampaign()));
    expect(order.slice(0, 4)).toEqual(['app.js', 'reef', 'hit', 'port']);
    expect(order.indexOf('crab.webp')).toBeLessThan(order.indexOf('battle-ch2'));
    expect(new Set(order).size).toBe(files.length);
  });

  it('等著換上的新版也算進大小，沒變的檔案只算一次', () => {
    const all = withNext([file('a'), file('b')], [file('b'), file('b-v2')]);
    expect(names(all)).toEqual(['a', 'b', 'b-v2']);
    expect(sizeOf(all) - sizeOf(all, new Set(['a', 'b']))).toBe(10);
  });

  it('本體和那隻首領的檔案全在才算備妥', () => {
    const all = groups(files), have = new Set(['port', 'hit', 'app.js', 'reef', 'battle', 'battle-phase4', 'crab.js']);
    expect(bossReady(all, 'crab', have)).toBe(false);
    have.add('crab.webp');
    expect(bossReady(all, 'crab', have)).toBe(true);
    expect(bossReady(all, 'stone', have)).toBe(false);
    have.delete('reef');
    expect(bossReady(all, 'crab', have)).toBe(false);
  });
});

describe('加到主畫面與備份提醒', () => {
  it('只有還在瀏覽器裡的蘋果裝置要引導，選過瀏覽器就不再問', () => {
    const store = disk();
    expect(needsGuide(false, false, store)).toBe(false);
    expect(needsGuide(true, true, store)).toBe(false);
    expect(needsGuide(true, false, store)).toBe(true);
    store.setItem(browserKey, '1');
    expect(needsGuide(true, false, store)).toBe(false);
    expect(hasProgress(newCampaign())).toBe(false);
    expect(hasProgress(beaten('crab'))).toBe(true);
  });

  it('每打贏一隻新首領提醒一次，可以關掉', () => {
    const store = disk();
    expect(backupDue(true, false, newCampaign(), store)).toBe(false);
    expect(backupDue(true, false, beaten('crab'), store)).toBe(true);
    expect(backupDue(true, true, beaten('crab'), store)).toBe(false);
    expect(backupDue(false, false, beaten('crab'), store)).toBe(false);
    writeBackup(store, { count: 1 });
    expect(backupDue(true, false, beaten('crab'), store)).toBe(false);
    expect(backupDue(true, false, beaten('crab', 'stone'), store)).toBe(true);
    writeBackup(store, { off: true });
    expect(backupDue(true, false, beaten('crab', 'stone'), store)).toBe(false);
    expect(JSON.parse(store.getItem(backupKey)!)).toEqual({ count: 1, off: true });
  });
});
