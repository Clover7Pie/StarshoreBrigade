import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createBattle } from '../../src/game/core';
import { pickUp } from '../../src/game/battle/keeper';
import { beginHunt, keepWave, markPlayed, recordOutcome } from '../../src/game/campaign/hunt';
import { chapterOf, events, isOpen, nextBoss, openBosses, roadOrder } from '../../src/game/campaign/road';
import { type CampaignSave, newCampaign, restoreCampaign } from '../../src/game/campaign/save';
import { campaignKey, openCampaign } from '../../src/game/campaign/store';
import { expedition, quarry } from '../../src/game/port/depart';
import { cardBatch } from '../../src/game/screens/results/data';
import { stories } from '../../src/game/shell/catalog';
import { bring } from '../../src/game/summon/bring';
import type { BossId } from '../../src/hunt/roster';
import { gist, reached, roads } from '../browser/full-run-saves';

// 每一代舊存檔都從「開啟網頁」走到結局：載入、出發、每波存檔、重新整理接回來、領報酬、播完劇情。
// 升級時保留了哪些欄位在 campaign.test.ts；壞掉的存檔在 campaign-recovery.test.ts。
type Json = Record<string, any>;
const sample = (name: string) => JSON.parse(readFileSync(new URL(`../fixtures/saves/${name}.json`, import.meta.url), 'utf8')) as Record<string, string>;
const inside = (name: string) => JSON.parse(Object.values(sample(name))[0]!) as Json;
/** 放在哪個位置、寫著第幾版。沒寫版本的是第 25 版以前。 */
const at = (key: string, name: string, version?: number) => ({ [key]: JSON.stringify({ ...inside(name), ...version === undefined ? {} : { version } }) });
const port = 'starshore.hunt.port.';

const generations: [string, Record<string, string>][] = [
  ...['v20', 'v21-sword', 'v21-skill', 'v21-party', 'v25-skill', 'v25', 'v26'].map(name => [name, sample(name)] as [string, Record<string, string>]),
  ['第 25 版留下的備份位置，裡面是第 21 版', at(port + '25.backup', 'v21-party')],
  ['第 25 版留下的備份位置，裡面是第 20 版', at(port + '25.backup', 'v20')],
  ...[20, 21, 24].map(version => [`版本號寫 ${version}`, at(port + '21', 'v21-party', version)] as [string, Record<string, string>]),
  ['第 25 版的位置、內容沒寫版本號', { [port + '25']: JSON.stringify({ ...inside('v25'), version: undefined }) }],
  ['只有素材，什麼都沒寫的最早內容', { [port + '20']: JSON.stringify({ crab: { ore: 1 } }) }],
];

function device(initial: Record<string, string>) {
  const items = new Map(Object.entries(initial));
  return { items, open: () => openCampaign(() => ({ getItem: key => items.get(key) ?? null, setItem: (key, value) => void items.set(key, value) })) };
}
/** 待播的每一件都要有東西可以演：劇本、召喚或公告卡。 */
const playable = (id: string) => id.startsWith('unlock:') || stories.has(id.replace('join:', '').replace(':', '-'));

function journey(disk: ReturnType<typeof device>, pick: (save: CampaignSave) => BossId) {
  const order: BossId[] = [], told: string[] = [];
  const over = ({ save }: { save: CampaignSave }) => roadOrder.every(id => save[id].wins > 0) && save.story.includes('ending');
  for (let i = 0; i < 12 && !over(disk.open()); i++) {
    let store = disk.open();
    const boss = pick(store.save), id = 'trip-' + i;
    order.push(boss);
    expect(isOpen(store.save, boss), boss).toBe(true);
    // 出發：編成組得出一場真的戰鬥，沒有重複的人，也沒有還沒加入的人。
    const setup = { ...expedition(store.save, 7 + i), boss }, crew = setup.seats.map(seat => seat.hero), battle = createBattle(setup);
    expect(new Set(crew).size).toBe(crew.length);
    expect(crew.every(hero => store.save.partners.includes(hero))).toBe(true);
    expect(battle.state().rows).toHaveLength(crew.length);
    const { trip } = store.update(save => beginHunt(save, boss, id)).result;
    expect(store.update(save => ({ save: keepWave(save, trip, 1, battle.checkpoint()!) })).problem).toBeNull();
    // 打到一半重新整理，接得回同一場。
    store = disk.open();
    expect(pickUp(store.save)).toMatchObject({ trip: { id, boss }, setup: { boss } });
    const before = structuredClone(store.save[boss]);
    store.update(save => recordOutcome(save, trip, { won: true, paid: 3, skip: false, wave: 4, peak: 5, flawless: false }));
    // 停在結算時又重新整理：勝場和待播的都還在，中斷的那一場已經清掉。
    store = disk.open();
    expect(store.issues).toEqual([]);
    expect(store.save.interrupted).toBeNull();
    expect(store.save[boss]).toMatchObject({ wins: before.wins + 1, core: before.core + 1, ore: before.ore + 3, owned: before.owned });
    for (let turn = 0; store.save.pending.length; turn++) {
      expect(turn, '待播的事播不完').toBeLessThan(12);
      const batch = cardBatch(store.save);
      for (const event of batch) { expect(playable(event.id), event.id).toBe(true); told.push(event.id); }
      store.update(save => ({ save: batch.reduce((now, event) => markPlayed(now, event.id), save) }));
      store = disk.open();
    }
  }
  return { order, told, save: disk.open().save };
}

describe.each(generations)('%s', (_, old) => {
  it.each<[string, (save: CampaignSave) => BossId]>([
    ['照港口的「出發討伐」一路打', quarry],
    ['每次都挑地圖上最後面那隻', save => openBosses(save).filter(id => !save[id].wins).at(-1) ?? quarry(save)],
  ])('%s，走得到結局', (_, pick) => {
    const disk = device(old), { save, told, order } = journey(disk, pick);
    expect(chapterOf(save)).toEqual({ chapter: 3, cleared: true });
    expect(nextBoss(save)).toBeNull();
    for (const boss of roadOrder) expect(save[boss].wins, boss).toBeGreaterThan(0);
    expect(save.partners).toEqual(['chidori', 'homura', 'yukino', 'yozuki']);
    // 同一件事只演一次；這一路打贏的每一隻都有戰後對話，結局一定有。
    expect(new Set(told).size).toBe(told.length);
    for (const boss of order) expect(told).toContain('after:' + boss);
    expect(told.filter(id => id === 'ending')).toHaveLength(1);
    // 舊位置的原文一個字都沒動。
    for (const [key, raw] of Object.entries(old)) if (key !== campaignKey) expect(disk.items.get(key)).toBe(raw);
  });
});

it.each(Object.entries(roads))('瀏覽器整趟流程的分段存檔「%s」和規則算出來的一樣', (_, order) => {
  let save: CampaignSave = { ...markPlayed(newCampaign(), 'prologue'), scene: 'port' };
  for (const boss of order) {
    const begun = beginHunt(save, boss, 'trip-' + boss);
    save = recordOutcome(markPlayed(begun.save, 'before:' + boss), begun.trip, { won: true, paid: 3, skip: false, wave: 1, peak: 1, flawless: true }).save;
    for (const id of save.pending) { const event = events.get(id)!; save = markPlayed(event.type === 'join' ? bring(save, event.hero) : save, id); }
  }
  expect(gist(restoreCampaign(reached(order)))).toEqual(gist(save));
  expect(gist(reached(order))).toEqual(gist(save));
});
