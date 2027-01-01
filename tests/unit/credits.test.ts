import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import album from '../../src/assets/story/album/layout.json';
import { bosses } from '../../src/hunt/roster';
import { roadOrder } from '../../src/game/campaign/road';
import { newCampaign } from '../../src/game/campaign/save';
import type { AudioEntry } from '../../src/game/audio/registry';
import { brief, chapters, kinds, type Credit, type Package } from '../../src/game/screens/credits/data';
import packages from '../../src/game/screens/credits/packages.json';
import { photos } from '../../src/game/screens/credits/photos';
import { endingSeen, roleFor } from '../../src/game/screens/credits/spoilers';
import type { AssetEntry } from '../../src/game/shell/asset-rules';
import { assets, screens } from '../../src/game/shell/catalog';

// 直接讀磁碟上的登記，不經過名單用的那份彙整，才抓得到漏掉的。
const root = 'src/assets';
const registered = readdirSync(root).flatMap(kind => readdirSync(`${root}/${kind}`).map(name => JSON.parse(readFileSync(`${root}/${kind}/${name}/asset.json`, 'utf8')) as AssetEntry));
const list = chapters([...assets.values()], packages);
const part = (id: string) => list.find(chapter => chapter.id === id)!.credits;
const text = ({ role, name, by, license, note }: Credit) => [role, name, by, license, note].join(' ');

describe('製作名單', () => {
  it('登記的每一份素材都在名單上，各出現在一個段落，沒有多的', () => {
    const covered = ['music', 'sound', 'art', 'font'].map(id => new Set(part(id).flatMap(({ covers }) => covers)));
    expect(covered.flatMap(ids => [...ids]).sort()).toEqual(registered.map(({ id }) => id).sort());
  });
  it('每一首音樂、每一個音效的作品、作者、授權、網址和改動都照登記列出', () => {
    const sounds = registered.filter((entry): entry is AudioEntry => entry.kind === 'audio');
    expect(sounds.length).toBeGreaterThan(50);
    for (const { id, sound } of sounds) {
      const mine = part(id.startsWith('audio/music-') ? 'music' : 'sound').filter(({ covers }) => covers.includes(id)), works = sound.credit.split('；');
      expect(mine.map(({ name, by, license, licenseUrl, url, note }) => `${name} — ${by}，${license}（${licenseUrl}），${url}，${note}`).sort(), id).toEqual([...works].sort());
    }
    // 同一個作品只列一次。
    const names = part('sound').map(({ name, by }) => name + by); expect(new Set(names).size).toBe(names.length);
  });
  it('署名寫法不同時整段照抄，外部圖片和字型也會列出作者、網址', () => {
    const source = { kind: 'external', method: '下載', author: '某人', url: 'https://example.com/a' } as const, license = { name: 'CC BY 4.0', terms: '需署名' }, files = { full: { file: 'a' } };
    const odd = { id: 'audio/sfx-odd', use: '音效：怪聲', scene: 'battle', kind: 'audio', files, source, license, sound: { title: '怪聲', gainDb: 0, credit: '怪聲，某人做的', licenseUrl: 'https://example.com/l' } } satisfies AudioEntry;
    const extra = chapters([odd, { id: 'scenes/odd', use: '圖', scene: 'x', kind: 'image', files, source, license }, { id: 'fonts/odd', use: '內文', scene: 'x', kind: 'font', files, source, license }], []).flatMap(({ credits }) => credits);
    for (const id of ['audio/sfx-odd', 'scenes/odd', 'fonts/odd']) expect(extra.find(({ covers }) => covers.includes(id)), id).toMatchObject({ url: 'https://example.com/a', license: 'CC BY 4.0', by: id === 'scenes/odd' ? expect.any(String) : '某人' });
    expect(extra.find(({ covers }) => covers.includes('audio/sfx-odd'))!.name).toBe('怪聲，某人做的'); expect(extra.find(({ covers }) => covers.includes('scenes/odd'))!.name).toBe('某人');
  });
  it('打包時拿掉說明文字的登記，列出來的名單一模一樣，字少很多', () => {
    const slim = registered.map(brief), size = (list: readonly AssetEntry[]) => JSON.stringify(list).length;
    expect(chapters(slim, packages)).toEqual(chapters(registered, packages));
    expect(size(registered) - size(slim)).toBeGreaterThan(10_000);
    for (const [i, { id, use, files, scene }] of registered.entries()) expect(slim[i]).toMatchObject({ id, use, files, scene });
  });
  it('列出生圖工具、標題字型和程式套件；每一類圖片都有中文名稱', () => {
    expect(text(part('art')[0]!)).toMatch(/Codex 內建生圖 .*巨獸 \d+.* 專案自製/);
    expect(text(part('font')[0]!)).toMatch(/Noto Sans TC.* SIL OFL 1\.1/);
    for (const name of ['three', 'peerjs']) expect(part('program').some(credit => credit.name.startsWith(name + ' ') && credit.license === 'MIT' && credit.by)).toBe(true);
    for (const name of ['vite', 'vitest', 'typescript', '@playwright/test']) expect(part('tool').some(credit => credit.name.startsWith(name + ' '))).toBe(true);
    expect(part('program').length + part('tool').length).toBe((packages as Package[]).length);
    for (const { id, kind } of registered) if (kind !== 'audio') expect(Object.keys(kinds)).toContain(id.split('/')[0]);
  });
  it('名單上沒有電子郵件', () => expect(JSON.stringify([list, packages])).not.toMatch(/[\w.+-]+@[\w-]+\.\w/));
  it('正式的名單取代暫代的那一份', () => { expect(screens.get('credits')).toMatchObject({ kind: 'panel' }); expect(screens.get('credits')!.placeholder).toBeUndefined(); });
});

describe('名單不先說破', () => {
  const save = newCampaign(), beaten = (...ids: (typeof roadOrder)[number][]) => ({ ...save, ...Object.fromEntries(ids.map(id => [id, { ...save[id], wins: 1 }])) });
  const shown = (from: typeof save, ended: boolean) => chapters(registered, packages, roleFor(from, ended));
  const roles = (from: typeof save, ended = false) => shown(from, ended).flatMap(({ credits }) => credits.map(({ role }) => role ?? ''));
  it('新玩家：整份名單沒有任何首領的名字，也不提結局', () => {
    const page = JSON.stringify(shown(save, false).map(({ title, credits }) => [title, credits.map(({ role, name, by, note }) => [role, name, by, note])]));
    for (const id of roadOrder) expect(page).not.toContain(bosses[id].short);
    expect(page).not.toContain('結局'); expect(roles(save)).toContain('某一場大戰的音樂'); expect(roles(save)).toContain('製作名單音樂');
  });
  it('打贏哪一隻就寫哪一隻；結局看過才全部寫出來', () => {
    expect(roles(beaten('dragon'))).toContain('白龍戰音樂'); expect(roles(beaten('dragon')).join()).not.toMatch(/魔狼|結局/);
    expect(roles(beaten('eclipse'))).toContain('蝕日魔狼戰音樂'); expect(roles(beaten('eclipse')).join()).not.toMatch(/白龍|結局/);
    expect(shown(save, true)).toEqual(chapters(registered, packages));
  });
  it('只換用途：作品、作者、授權、網址、改動和涵蓋的登記一項都沒少', () => {
    const plain = (list: ReturnType<typeof chapters>) => list.map(({ credits, ...rest }) => ({ ...rest, credits: credits.map(credit => ({ ...credit, role: undefined })) }));
    expect(plain(shown(save, false))).toEqual(plain(chapters(registered, packages)));
  });
  it('打贏最後一戰、結局還等著演，不算看過', () => {
    expect(endingSeen(save)).toBe(false);
    expect(endingSeen({ ...beaten('eclipse'), pending: ['after:eclipse', 'ending'] })).toBe(false); expect(endingSeen(beaten('eclipse'))).toBe(true);
  });
});

describe('片尾的相片', () => {
  it('結局後十隻巨獸、四個人都有一張，最後停在四個人', () => {
    const list = photos(newCampaign(), true);
    expect(list).toHaveLength(14); expect(list.slice(-4).map(({ id }) => id)).toEqual(['chidori', 'homura', 'yukino', 'yozuki']);
    for (const { text } of list) { expect(text).toMatch(/。$/); expect([...text].length).toBeLessThanOrEqual(20); }
  });
  it('每張相片都有自己的背景；首領除了畫在背景裡的巨蟹，都用平靜的樣子', () => {
    const list = photos(newCampaign(), true);
    expect([...album.cells].sort()).toEqual(list.map(({ id }) => id).sort()); expect(album.cells.length).toBeLessThanOrEqual(album.across * album.down);
    for (const { boss } of list) if (boss && boss !== 'crab') expect(assets.has(`bosses/${boss}-calm`), boss).toBe(true);
  });
  it('還沒看到結局：只有認識的夥伴和打贏的首領，不寫之後的事', () => {
    const save = newCampaign();
    expect(photos(save, false).map(({ id }) => id)).toEqual(['chidori', 'homura']);
    const later = photos({ ...save, partners: ['chidori', 'homura', 'yukino'], crab: { ...save.crab, wins: 1 } }, false);
    expect(later.map(({ id, text }) => [id, text]).at(-1)).toEqual(['crab', '赤礁淺灘']); expect(later).toHaveLength(4);
    expect(JSON.stringify(later)).not.toMatch(/夜月|狼|海鷗/);
  });
});
