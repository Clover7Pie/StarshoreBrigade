import { describe, expect, it } from 'vitest';
import { type AssetEntry, type AssetFolder, bossOf, budgets, registryProblems, releaseProblems, titleProblems } from '../../src/game/shell/asset-rules';
import { assets, assetUrl, screens, sets } from '../../src/game/shell/catalog';
import { bossIds } from '../../src/hunt/roster';
import { collect } from '../../src/game/shell/collect';

const entry: AssetEntry = {
  id: 'bosses/crab', use: '巨蟹', scene: 'crab', kind: 'image', files: { full: { file: 'a.webp' }, small: { file: 'b.webp' } },
  source: { kind: 'original', method: '生圖' }, license: { name: '專案自製', terms: '供本遊戲使用' },
};
const file = (name: string, bytes = 10) => ({ name, bytes, sha: 'sha-' + name });
const folder = (change: Partial<AssetEntry> = {}, files = [file('a.webp'), file('b.webp')]): AssetFolder => ({ folder: 'bosses/crab', entry: { ...entry, ...change }, files });

describe('素材登記', () => {
  it('資料齊全就沒有問題', () => expect(registryProblems([folder()])).toEqual([]));

  it.each<[string, AssetFolder, RegExp]>([
    ['沒有登記檔', { ...folder(), entry: null }, /沒有登記/],
    ['代號和資料夾不同', folder({ id: 'bosses/other' }), /代號/],
    ['沒有來源', folder({ source: { kind: 'original', method: '' } }), /沒有來源/],
    ['外部素材沒寫作者', folder({ source: { kind: 'external', method: '下載', url: 'https://example.com' } }), /作者和網址/],
    ['沒有授權', folder({ license: { name: '', terms: '' } }), /授權/],
    ['多出沒登記的檔案', folder({}, [file('a.webp'), file('b.webp'), file('c.webp')]), /c\.webp 沒有登記/],
    ['登記的檔案不存在', folder({}, [file('a.webp')]), /b\.webp 不存在/],
  ])('%s就停止發布', (_, item, reason) => expect(registryProblems([item]).join()).toMatch(reason));

  it('戰場換了名字也算在牠的首領那一份額度裡', () => {
    const half = Math.ceil(budgets.boss * .6), body = folder({}, [file('a.webp', half), file('b.webp')]);
    const field = (boss?: string): AssetFolder => ({ folder: 'scenes/reef-rocks', entry: { ...entry, id: 'scenes/reef-rocks', ...boss ? { boss } : {} }, files: [file('a.webp', half), file('b.webp')] });
    expect(registryProblems([body, field('crab')])).toEqual([expect.stringMatching(/^crab .*超過/)]);
    expect(registryProblems([body, field()])).toEqual([]);
  });
  it('首領本體和同名戰場合計超過上限就停止發布', () => {
    const half = Math.ceil(budgets.boss * .6);
    const body = folder({}, [file('a.webp', half), file('b.webp')]);
    const place: AssetFolder = { folder: 'scenes/crab', entry: { ...entry, id: 'scenes/crab' }, files: [file('a.webp', half), file('b.webp')] };
    expect(registryProblems([body])).toEqual([]);
    expect(registryProblems([body, place]).join()).toMatch(/超過 8\.00 MB/);
  });

  it('發布的檔案要對得上登記，程式檔除外；總量有上限', () => {
    const known = new Set(['sha-a.webp']);
    expect(releaseProblems([file('a.webp'), file('assets/app.js'), file('index.html'), file('.nojekyll')], known)).toEqual([]);
    expect(releaseProblems([file('b.webp')], known).join()).toMatch(/沒有登記/);
    expect(releaseProblems([file('a.webp', budgets.total + 1)], known).join()).toMatch(/超過/);
    expect(titleProblems(budgets.title)).toEqual([]);
    expect(titleProblems(budgets.title + 1)).toHaveLength(1);
  });
});

describe('自動彙整', () => {
  it('每份素材都有網址，手機版比較小', () => {
    expect(assets.size).toBeGreaterThan(0);
    for (const item of assets.values()) {
      expect(assetUrl(item, 'full')).toBeTruthy();
      if (item.files.small) expect(item.files.small.width!).toBeLessThan(item.files.full.width!);
    }
  });

  it('首領的每一份素材都算在牠自己的額度裡，不會因為名字多一截就漏算', () => {
    const owned = [...assets.values()].filter(item => item.id.startsWith('bosses/'));
    expect(owned.length).toBeGreaterThan(10);
    for (const item of owned) expect(bossIds, item.id).toContain(bossOf(item.id, item));
  });

  it('畫面要用的 3D 場景都存在', () => {
    expect([...screens.keys()]).toEqual(expect.arrayContaining(['title', 'port', 'settings', 'transfer', 'credits']));
    for (const { kind, view } of screens.values()) if (kind === 'scene') expect(sets.has(view!.set)).toBe(true);
  });

  it('正式版取代暫代的，順序不影響；撞號或名稱不符就報錯', () => {
    const real = { id: 'port' }, temporary = { id: 'port', placeholder: true };
    expect(collect('畫面', { './a/port/x.ts': real, './b/port/x.ts': temporary }).get('port')).toBe(real);
    expect(collect('畫面', { './b/port/x.ts': temporary, './a/port/x.ts': real }).get('port')).toBe(real);
    expect(() => collect('畫面', { './a/port/x.ts': real, './b/port/x.ts': { id: 'port' } })).toThrow(/重複/);
    expect(() => collect('畫面', { './a/dock/x.ts': real })).toThrow(/同名/);
  });
});
