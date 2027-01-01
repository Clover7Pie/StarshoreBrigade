import { describe, expect, it } from 'vitest';
import { heroes, heroIds, type Hero } from '../../src/hunt/heroes';
import { bossIds, type BossId } from '../../src/hunt/roster';
import { restoreCampaign, campaignVersion, type CampaignSave } from '../../src/game/campaign/save';
import { roadOrder } from '../../src/game/campaign/road';
import { createBattle } from '../../src/game/core';
import { chapterCard, expedition, quarry } from '../../src/game/port/depart';
import { afterword, chatter, crowd, outfitFor, sayings, spots } from '../../src/game/port/people';
import { digest, newsOf, noticed, places, skies, skyForm, skyOf } from '../../src/game/port/places';
import { whereabouts } from '../../src/game/screens/title/where';
import { moods } from '../../src/game/stage/sets/harbor/moods';
import { banned, voices } from '../../src/game/story/voices';

const nameOf = (hero: Hero) => heroes[hero].name;
const campaign = (value: object = {}) => restoreCampaign({ version: campaignVersion, team: 2, maxTeam: 4, ...value });
const won = (ids: readonly BossId[], more: object = {}) => Object.fromEntries(ids.map(id => [id, { seen: true, wins: 1, ore: 0, core: 0, ...more }]));
const texts = (save: CampaignSave) => newsOf(save, nameOf).map(({ place, text }) => `${place} ${text}`);

describe('港口的人', () => {
  it('每人至少三句，口吻照劇本，結局後第一句會換', () => {
    for (const hero of heroIds) for (const cleared of [false, true]) {
      const lines = sayings(hero, { boss: 'crab', cleared });
      expect(new Set(lines).size, hero).toBeGreaterThanOrEqual(3);
      expect(lines[0] === afterword[hero]).toBe(cleared);
      for (const line of lines) {
        expect(line).not.toMatch(/[{}]/);
        for (const word of banned) expect(line).not.toContain(word);
        for (const [who, { only, never, breath }] of Object.entries(voices)) {
          if (who !== hero) { for (const word of only) expect(line, `${who} 的口頭禪`).not.toContain(word); continue; }
          for (const word of never) expect(line).not.toContain(word);
          for (const piece of line.split(/[，。！？、…：]+/)) expect([...piece].length, piece).toBeLessThanOrEqual(breath);
        }
      }
    }
    // 首領名字最長時泡泡也放得下
    for (const hero of heroIds) for (const boss of bossIds) for (const line of sayings(hero, { boss, cleared: false })) expect([...line].length, line).toBeLessThanOrEqual(16);
    expect(Object.keys(chatter).sort()).toEqual([...heroIds].sort());
  });

  it('主將站中間，加入的夥伴在旁邊；還沒有小人的人略過', () => {
    const save = campaign({ team: 4, ...won(['crab', 'stone']) }), drawn = (hero: Hero) => hero === 'chidori' || hero === 'homura';
    expect(save.partners).toHaveLength(4);
    expect(crowd(save, drawn).map(({ hero }) => hero)).toEqual(['chidori', 'homura']);
    expect(crowd(save, () => true)).toHaveLength(4);
    expect(crowd(save, () => false)).toEqual([]);
    expect(crowd({ ...save, party: ['homura', 'chidori', 'yukino', 'yozuki'] }, () => true)[0]).toMatchObject({ hero: 'homura', spot: spots[0] });
    // 還沒加入的人不會先出現
    expect(crowd(campaign(), () => true).map(({ hero }) => hero)).toEqual(['chidori', 'homura']);
  });

  it('穿目前的造型、拿目前的劍，不認得的造型用第一套', () => {
    expect(outfitFor('default', ['courier', 'night'])).toBe('courier');
    expect(outfitFor('night', ['courier', 'night'])).toBe('night');
    expect(outfitFor('unknown', ['courier'])).toBe('courier');
    const save = campaign(), loadouts = structuredClone(save.loadouts);
    loadouts[0]!.chidori = { ...loadouts[0]!.chidori!, weapon: 'crab' } as never;
    expect(crowd({ ...save, loadouts }, () => true)[0]!.sword).toBe('crab');
  });
});

describe('新東西的記號', () => {
  it('材料夠、新夥伴、新劇情、新被動各亮在對的建築', () => {
    expect(newsOf(campaign(), nameOf)).toEqual([]);
    const save = campaign({ crab: { seen: true, wins: 3, ore: 3, core: 1 }, story: ['before:crab', 'after:crab'], pending: ['join:yukino'] });
    expect(texts(save)).toEqual([
      'forge 可以打造赤潮劍了', 'codex 學會新被動「堅硬甲殼」', 'guild 雪乃加入了', 'codex 有新的劇情可以重看', 'codex 有新的劇情可以重看',
    ]);
    // 差一個材料、差一勝都不亮
    expect(texts(campaign({ crab: { seen: true, wins: 2, ore: 2, core: 1 } }))).toEqual([]);
    expect(texts(campaign({ crab: { seen: true, wins: 1, ore: 9, core: 9, owned: true } }))).toEqual([]);
  });

  it('說明不重複，太多就收成一行', () => {
    const news = newsOf(campaign({ story: ['prologue', 'before:crab', 'after:crab'] }), nameOf);
    expect(news).toHaveLength(3);
    expect(digest(news)).toEqual(['有新的劇情可以重看']);
    const many = Array.from({ length: 9 }, (_, i) => ({ id: 'port:' + i, place: 'codex' as const, text: '新消息' + i }));
    expect(digest(many.slice(0, 3))).toEqual(['新消息0', '新消息1', '新消息2']);
    expect(digest(many)).toEqual(['新消息0', '新消息1', '還有 7 件新消息']);
  });

  it('看過就消失，存檔重新讀取後仍記得，其他建築不受影響', () => {
    const save = campaign({ crab: { seen: true, wins: 3, ore: 3, core: 1 } }), news = newsOf(save, nameOf);
    const after = restoreCampaign(JSON.parse(JSON.stringify(noticed(save, news.filter(({ place }) => place === 'forge')))));
    expect(texts(after)).toEqual(['codex 學會新被動「堅硬甲殼」']);
    expect(noticed(after, news.filter(({ place }) => place === 'forge'))).toBe(after);
  });
});

describe('天色和出發', () => {
  it('天色照章節走，結局後放晴，每一種都有對應的場景設定', () => {
    const at = (count: number) => skyOf(campaign(won(roadOrder.slice(0, count))));
    expect(roadOrder.map((_, i) => at(i))).toEqual(['clear', 'clear', 'clear', 'dusk', 'dusk', 'dusk', 'gloom', 'gloom', 'gloom', 'eclipse']);
    expect(at(roadOrder.length)).toBe('dawn');
    expect(skies.map(skyForm)).toEqual(moods.map((_, i) => i));
    // 建築和角色的光色每一種都不同
    for (const key of ['land', 'key', 'skyHigh'] as const) expect(new Set(moods.map(mood => mood[key].getHexString())).size, key).toBeGreaterThanOrEqual(4);
  });

  it('出發討伐帶目前編成打主線的下一隻，核心能直接開打', () => {
    const save = campaign({ team: 3, ...won(['crab']) }), setup = expedition(save, 7);
    expect(setup).toMatchObject({ boss: 'stone', seed: 7 });
    expect(setup.seats.map(({ hero, cpu }) => [hero, cpu])).toEqual([['chidori', false], ['homura', true], ['yukino', true]]);
    expect(() => createBattle(setup)).not.toThrow();
    expect(quarry(campaign({ ...won(roadOrder), target: 'silk' }))).toBe('silk');
  });

  it('結局後狼已經趴在夜月旁邊：出發討伐不放魔狼，改放打贏次數最少的那一隻', () => {
    const save = campaign({ ...won(roadOrder), target: 'eclipse' });
    expect(quarry(save)).toBe('crab');
    expect(expedition(save, 7).boss).toBe('crab');
    expect(quarry({ ...save, crab: { ...save.crab, wins: 2 }, stone: { ...save.stone, wins: 3 } })).toBe('forest');
    // 還沒打贏牠之前，牠就是下一站。
    expect(quarry(campaign({ ...won(roadOrder.slice(0, -1)), target: 'eclipse' }))).toBe('eclipse');
  });

  it('打贏魔狼、結局還沒演：章節牌、天色和下一站都還是最後一戰，和標題一致', () => {
    for (const pending of [['ending'], ['after:eclipse', 'ending']]) {
      const save = campaign({ ...won(roadOrder), target: 'eclipse', pending });
      expect(chapterCard(save)).toMatchObject({ title: '第三章', stops: [{ done: true }, { done: true }, { done: true }, { id: 'eclipse', done: false, now: true }] });
      expect(quarry(save)).toBe('eclipse');
      expect(skyOf(save)).toBe('eclipse');
      expect(whereabouts(save)).toBe('第三章　蝕日魔狼');
      expect(save.eclipse.wins).toBe(1);
    }
  });

  it('編成裡的劍、被動和作戰風格帶進戰鬥', () => {
    const save = campaign({
      team: 2, ...won(roadOrder, { wins: 3, owned: true }),
      loadouts: [{ chidori: { weapon: 'crab', passive: 'stone' } }, { homura: { weapon: 'basic', passive: 'crab' } }],
      cpuStyles: ['guard', 'assault'],
    });
    const setup = expedition(save, 7);
    expect(setup.seats).toMatchObject([
      { hero: 'chidori', weapon: 'crab', passive: 'stone', style: 'guard' },
      { hero: 'homura', weapon: 'basic', passive: 'crab', style: 'assault' },
    ]);
    expect(createBattle(setup).snapshot()).toMatchObject({ seats: [
      { passive: 'stone', cpuStyle: 'guard' },
      { passive: 'crab', cpuStyle: 'assault' },
    ] });
  });

  it('章節牌標出打贏的和現在這一站', () => {
    expect(chapterCard(campaign(won(['crab'])))).toEqual({ title: '第一章', stops: [{ id: 'crab', done: true, now: false }, { id: 'stone', done: false, now: true }, { id: 'forest', done: false, now: false }] });
    expect(chapterCard(campaign(won(roadOrder))).title).toBe('自由討伐');
  });

  it('四棟建築各有名稱和說明', () => {
    expect(places.map(({ name }) => name)).toEqual(['公會', '工坊', '圖鑑館', '碼頭']);
    for (const { about } of places) expect(about.length).toBeGreaterThan(4);
  });
});
