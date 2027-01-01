import { describe, expect, it, vi } from 'vitest';
import { heroIds } from '../../src/hunt/heroes';
import { recordOutcome, beginHunt } from '../../src/game/campaign/hunt';
import { newCampaign, restoreCampaign, type CampaignSave } from '../../src/game/campaign/save';
import { events } from '../../src/game/campaign/road';
import { expedition } from '../../src/game/port/depart';
import { people } from '../../src/game/portrait/load';
import { stories } from '../../src/game/shell/catalog';
import type { Navigator } from '../../src/game/shell/navigator';
import { staged, storyOf, summonOf } from '../../src/game/screens/results/flow';
import { bring, fighting } from '../../src/game/summon/bring';
import { joiningOf, openSummon, replayJoining, summoning } from '../../src/game/summon/flow';
import { beats, frameAt, settled } from '../../src/game/summon/timeline';

/** 剛打贏巨蟹的新玩家。 */
const winner = () => { const { save, trip } = beginHunt(newCampaign(), 'crab', 'one'); return recordOutcome(save, trip, { won: true, paid: 3, skip: false, wave: 5, peak: 4, flawless: false }).save; };

describe('帶她出戰', () => {
  it('坐到下一個空位，原本的兩位和順序不動，下一場就上場', () => {
    const before = winner(), save = bring(before, 'yukino');
    expect(fighting(before, 'yukino')).toBe(false);
    expect(save.party.slice(0, save.team)).toEqual(['chidori', 'homura', 'yukino']);
    expect(expedition(save, 1).seats.map(({ hero, cpu }) => [hero, cpu])).toEqual([['chidori', false], ['homura', true], ['yukino', true]]);
    // 重新讀檔還是一樣。
    expect(restoreCampaign(JSON.parse(JSON.stringify(save)))).toEqual(save);
    expect(bring(save, 'yukino')).toBe(save);
  });
  it('還沒加入的帶不走；排在別席時連配裝一起換過去', () => {
    const fresh = newCampaign();
    expect(bring(fresh, 'yukino')).toBe(fresh);
    const base = winner(), loadouts = structuredClone(base.loadouts);
    loadouts[3]!.yukino = { weapon: 'crab', passive: null };
    const save = bring({ ...base, party: ['chidori', 'homura', 'yozuki', 'yukino'], loadouts } as CampaignSave, 'yukino');
    expect(save.party).toEqual(['chidori', 'homura', 'yukino', 'yozuki']);
    expect(save.loadouts[2]!.yukino!.weapon).toBe('crab');
  });
  it('四席都滿時換掉最後一席，角色不會重複', () => {
    const base = { ...winner(), partners: [...heroIds] }, save = bring({ ...base, party: ['chidori', 'homura', 'yozuki', 'yukino'], team: 3 } as CampaignSave, 'yukino');
    expect([save.team, new Set(save.party).size]).toEqual([4, 4]);
  });
});

describe('召喚的時間表', () => {
  it('爆發前看不到人，之後先是剪影再亮起來，最後停住等玩家', () => {
    expect(frameAt(beats.burst - .01).here).toBe(false);
    const dark = frameAt(beats.burst + .2), bright = frameAt(beats.name);
    expect([dark.here, dark.lit, bright.lit]).toEqual([true, false, true]);
    expect([settled(beats.name), settled(beats.rest)]).toEqual([false, true]);
    expect(beats.rest).toBeLessThan(6);
  });
  it('人出現的那一刻整個畫面是白的，看不到光換位置；白光一秒內就退掉，只亮一次', () => {
    expect(frameAt(beats.burst).white).toBeGreaterThan(.99); expect(frameAt(beats.burst + .06).white).toBeGreaterThan(.99);
    expect(frameAt(beats.burst + 1).white).toBeLessThan(.01);
    let rises = 0, last = 0;
    for (let t = 0; t < 8; t += .01) { const { white } = frameAt(t); if (white > .5 && last <= .5) rises++; last = white; }
    expect(rises).toBe(1);
  });
  it('每個數字都連續，除了爆發那一刻', () => {
    for (let t = 0; t < 8; t += .01) {
      if (Math.abs(t - beats.burst) < .02) continue;
      const a = frameAt(t), b = frameAt(t + .01);
      for (const key of ['star', 'drawn', 'glow', 'gather', 'wide', 'beam', 'buds', 'crown', 'rays', 'dim'] as const) expect(Math.abs(a[key] - b[key]), `${key} ${t.toFixed(2)}`).toBeLessThan(.13);
    }
  });
  it('減少動態時沒有白光、沒有預兆，半秒就能繼續', () => {
    for (let t = 0; t < 3; t += .05) { const { white, dim, here, gather } = frameAt(t, true); expect([white, dim, here, gather]).toEqual([0, 0, true, 0]); }
    expect(settled(.5, true)).toBe(true);
  });
});

describe('誰有加入演出', () => {
  it.each([['yukino', 'ice'], ['yozuki', 'dark']] as const)('%s 有，立繪和自我介紹都在，用自己屬性的顏色', (hero, tone) => {
    const joining = joiningOf(hero)!;
    expect([joining.who, joining.tone]).toEqual([hero, tone]);
    expect(people.has(joining.who)).toBe(true); expect(stories.has(joining.story)).toBe(true);
    expect(summonOf({ id: `join:${hero}`, type: 'join', hero })).toBe(joining);
  });
  it('其他人照舊用公告卡', () => {
    expect(staged({ id: 'join:homura', type: 'join', hero: 'homura' })).toBe(false);
    expect(staged({ id: 'unlock:stone', type: 'unlock', boss: 'stone' })).toBe(false);
  });
  it('戰前、戰後、各章開場和結局都有劇本，公告卡不用替它們準備內容', () => {
    for (const event of events.values()) if (event.type !== 'unlock' && event.type !== 'join') { expect(staged(event)).toBe(true); expect(stories.has(storyOf(event)!), event.id).toBe(true); }
  });
  it('重看：有演出才開，疊在原本的畫面上；抽卡可以直接交自己的內容', () => {
    const nav = { path: ['title', 'port'], open: vi.fn(), replace: vi.fn() };
    expect(replayJoining(nav as unknown as Navigator, 'homura')).toBe(false);
    expect(nav.open).not.toHaveBeenCalled();
    expect(replayJoining(nav as unknown as Navigator, 'yukino')).toBe(true);
    expect(nav.open).toHaveBeenCalledWith('summon'); expect(summoning()!.show.who).toBe('yukino');
    const show = { who: 'chidori', title: '疾風劍士', line: '我先上！', tone: 'thunder', rarity: 5 } as const;
    openSummon(nav as unknown as Navigator, show, { replace: true });
    expect(nav.replace).toHaveBeenCalledWith('summon'); expect(summoning()!.show).toBe(show);
  });
});
