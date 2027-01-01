import { beforeEach, describe, expect, it } from 'vitest';
import { bossIds, type BossId } from '../../src/hunt/roster';
import { beginHunt, markPlayed, recordOutcome } from '../../src/game/campaign/hunt';
import { roadOrder } from '../../src/game/campaign/road';
import { type CampaignSave, newCampaign, restoreCampaign } from '../../src/game/campaign/save';
import { memories, type Tale } from '../../src/game/screens/codex/data';
import { bookedCard, goForge, goHome, playEvents, upNext } from '../../src/game/screens/results/flow';
import { takeForgePick } from '../../src/game/screens/trial/request';
import type { Navigator } from '../../src/game/shell/navigator';
import { booked } from '../../src/game/story/flow';
import type { Script } from '../../src/game/story/types';

// 打完之後接什麼：劇情演哪一版、章節開場還演不演、公告卡疊在哪個畫面上。真的換畫面在 after-hunt.spec.ts。

/** 照真的導覽走，退回去和瀏覽器一樣要等一下才會到。 */
function device(...start: string[]) {
  let path = start;
  const listeners = new Set<() => void>(), been: string[] = [];
  const go = (next: string[]) => { path = next; been.push(path.join('/')); for (const listener of [...listeners]) listener(); };
  const nav = {
    get path() { return path; }, has: () => true,
    open(id: string) { if (path.at(-1) !== id) go([...path, id]); },
    replace(id: string) { go([...path.slice(0, -1), id]); },
    back() { queueMicrotask(() => go(path.slice(0, -1))); },
    backTo(id: string) { const at = path.lastIndexOf(id); if (at < 0) nav.replace(id); else if (at < path.length - 1) queueMicrotask(() => go(path.slice(0, at + 1))); },
    onChange(listener: () => void) { listeners.add(listener); return () => listeners.delete(listener); },
  };
  return { nav: nav as unknown as Navigator, been, listeners };
}
function book(save: CampaignSave) {
  const campaign = { save, detached: true, update(change: (now: CampaignSave) => { save: CampaignSave }) { const result = change(campaign.save); campaign.save = result.save; return { result, problem: null }; } };
  return campaign as typeof campaign & Parameters<typeof playEvents>[2] & {};
}
const settle = () => new Promise(done => setTimeout(done));
let trips = 0;
const win = (save: CampaignSave, boss: BossId) => {
  const begun = beginHunt(save, boss, 'after-hunt-' + ++trips);
  return recordOutcome(begun.save, begun.trip, { won: true, paid: 3, skip: false, wave: 4, peak: 5, flawless: false }).save;
};
const play = (save: CampaignSave, ...ids: string[]) => ids.reduce(markPlayed, save);
const playAll = (save: CampaignSave) => { const told: string[] = []; for (let next; next = upNext({ save });) { told.push(next.id); save = markPlayed(save, next.id); } return { save, told }; };
const beaten = (ids: readonly BossId[]) => Object.fromEntries(ids.map(id => [id, { seen: true, wins: 1 }]));
/** 第 25 版的存檔：四位夥伴都在，劇情都沒看過。 */
const veteran = (ids: readonly BossId[], more: object = {}) => restoreCampaign({ version: 25, team: 4, maxTeam: 4, ...beaten(ids), ...more });
const modern = (more: object) => restoreCampaign({ version: 26, scene: 'port', team: 2, maxTeam: 2, ...more });

describe('玄龜戰後：夜月是不是第一次見面', () => {
  const told = async (save: CampaignSave) => {
    await playEvents(device('title', 'port', 'battle').nav, goHome, book(save));
    const { id, lines, recap } = booked()!.script;
    expect(id).toBe('after-stone');
    return lines.map(({ text }) => text).join('') + recap;
  };
  it('新的冒險：第一次見面，接著召喚和自我介紹', async () => {
    const save = win(modern(beaten(['crab'])), 'stone');
    expect(await told(play(save))).toMatch(/妳是誰.*陌生/);
    expect(playAll(save).told).toEqual(['after:stone', 'join:yozuki', 'unlock:forest']);
  });
  it.each<[string, CampaignSave]>([
    ['四個人都出戰', veteran(['crab'])], ['只帶兩個人出戰，夜月站在港口', veteran(['crab'], { team: 2 })],
    ['以前就打贏過玄龜', veteran(['crab', 'stone'])], ['先看過結局', play(win(veteran(['crab', 'dragon']), 'eclipse'), 'after:eclipse', 'ending')],
  ])('舊玩家本來就有夜月（%s）：不問她是誰，碎片照樣說到', async (_, old) => {
    const save = win(old, 'stone'), said = await told(save);
    expect(said).not.toMatch(/妳是誰|陌生/);
    expect(said).toContain('……果然。這裡也有。');
    expect(playAll(save).told).not.toContain('join:yozuki');
    // 演完一樣記成看過，不會再演。
    expect(playAll(save).save.story).toContain('after:stone');
  });
});

describe('看過結局之後不再演章節開場', () => {
  const two: BossId[] = ['lava', 'frost', 'sand'];
  const scripts = Object.values(import.meta.glob<Script>('../../src/game/story/scripts/*/index.ts', { eager: true, import: 'default' })) as Tale[];
  const memory = (save: CampaignSave, event: string) => memories(save, scripts).find(tale => tale.event === event)!;
  const clear = (save: CampaignSave, ids: readonly BossId[]) => { const told: string[] = []; for (const id of ids) { const done = playAll(win(save, id)); save = done.save; told.push(...done.told); } return { save, told }; };

  it('舊玩家先打魔狼看結局，再打完第二章：不說太陽缺了一角，劇情回顧看得到', () => {
    const start = veteran(['crab', 'stone', 'forest', 'dragon']);
    const ended = clear(start, ['eclipse']);
    expect(ended.told).toContain('ending');
    const { save, told } = clear(ended.save, two);
    expect(told).toEqual(['after:lava', 'after:frost', 'after:sand']);
    expect(save.pending).toEqual([]);
    expect(save.story).toContain('chapter:3');
    expect(memory(save, 'chapter:3')).toMatchObject({ unlocked: true, state: 'skipped' });
    // 之前看過的都還在。
    for (const event of ended.save.story) expect(save.story).toContain(event);
  });
  it('第二章開場也一樣：三隻巨獸的事都解決了', () => {
    const { save } = clear(veteran(['dragon']), ['eclipse']), next = clear(save, ['crab', 'stone', 'forest']);
    expect(next.told).toEqual(['after:crab', 'after:stone', 'after:forest']);
    expect(memory(next.save, 'chapter:2')).toMatchObject({ unlocked: true, state: 'skipped' });
  });
  it('打倒魔狼、結局還沒看，又打完第二章：先演結局，章節開場就不演了', () => {
    const waiting = win(veteran(['crab', 'stone', 'forest', 'dragon']), 'eclipse');
    const full = two.reduce(win, waiting);
    expect(full.pending).toContain('chapter:3');
    const { save, told } = playAll(full);
    expect(told).toContain('ending');
    expect(told).not.toContain('chapter:3');
    expect(save).toMatchObject({ pending: [] });
    expect(save.story).toContain('chapter:3');
  });
  it('還沒看過結局的照常演：全新的冒險，和以前全部打贏過的舊玩家', () => {
    const fresh = clear(newCampaign(), roadOrder);
    expect(fresh.told.filter(id => /chapter|ending/.test(id))).toEqual(['chapter:2', 'chapter:3', 'ending']);
    expect(fresh.save.hints.filter(id => id.startsWith('story:'))).toEqual([]);
    expect(clear(veteran(bossIds), roadOrder).told.filter(id => /chapter|ending/.test(id))).toEqual(['chapter:2', 'chapter:3', 'ending']);
  });
  it('真的看過章節開場的，不會被改成略過', () => {
    const { save } = clear(newCampaign(), roadOrder), again = clear(save, roadOrder);
    expect(again.told).toEqual([]);
    expect(memory(again.save, 'chapter:3').state).toBe('seen');
    expect(again.save.story).toEqual(save.story);
  });
});

describe('公告卡疊在港口上', () => {
  const pending = { ...beaten(['crab', 'stone', 'forest']), pending: ['unlock:lava', 'unlock:frost', 'unlock:sand'] };
  const from: [string, string[]][] = [
    ['港口', ['title', 'port', 'battle']], ['地圖', ['title', 'port', 'map', 'battle']], ['地圖→編成', ['title', 'port', 'map', 'formation', 'battle']],
    ['港口→編成', ['title', 'port', 'formation', 'battle']], ['工坊', ['title', 'port', 'forge', 'battle']], ['圖鑑館', ['title', 'port', 'codex', 'story']],
    ['試劍', ['title', 'port', 'forge', 'trial', 'battle']], ['標題直接開打', ['title', 'battle']],
  ];
  it.each(from)('從%s出發', async (_, path) => {
    const { nav, been, listeners } = device(...path), campaign = book(modern(pending));
    await playEvents(nav, goHome, campaign);
    await settle();
    expect(nav.path).toEqual(['title', 'port', 'results']);
    // 中間沒有停在地圖或編成上，也沒有留下還在等的東西。
    expect(been.filter(one => /(map|formation|forge|trial|codex)(\/results)?$/.test(one))).toEqual([]);
    expect(listeners.size).toBe(0);
    bookedCard()!.then(nav);
    await settle();
    expect(nav.path).toEqual(['title', 'port']);
  });
  it('沒有要公告的：照玩家按的走', async () => {
    const { nav } = device('title', 'port', 'map', 'battle');
    await playEvents(nav, goHome, book(modern(beaten(['crab']))));
    await settle();
    expect(nav.path).toEqual(['title', 'port']);
  });
  it('退回港口的途中又去了別處，卡片就不再跳出來', async () => {
    const { nav, listeners } = device('title', 'port', 'map', 'battle');
    await playEvents(nav, goHome, book(modern(pending)));
    nav.replace('title');
    await settle();
    expect(nav.path).not.toContain('results');
    expect(listeners.size).toBe(0);
  });
});

describe('去鍛造', () => {
  beforeEach(() => void takeForgePick());
  it.each([[['title', 'port', 'results']], [['title', 'port', 'forge', 'battle']], [['title', 'port']], [['title', 'port', 'battle']]])('從 %j：工坊停在剛打贏的那一把', async path => {
    const { nav } = device(...path);
    goForge('stone')(nav);
    await settle();
    expect(nav.path).toEqual(['title', 'port', 'forge']);
    expect(takeForgePick()).toBe('stone');
  });
});
