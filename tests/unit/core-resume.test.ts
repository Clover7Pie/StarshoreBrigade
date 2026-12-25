import { describe, expect, it } from 'vitest';
import { admit, dropHunt, enteredWith, keepHunt, pickUp } from '../../src/game/battle/keeper';
import { defaultSetup } from '../../src/game/battle/request';
import { BattleSession } from '../../src/game/battle/session';
import { openCampaign } from '../../src/game/campaign/store';
import { type Battle, type BattleSetup, createBattle, resumeBattle } from '../../src/game/core';
import { readCheckpoint, seal } from '../../src/game/core/checkpoint';
import { settleHunt } from '../../src/game/screens/results/data';
import { maxCharge } from '../../src/hunt/balance';
import type { Trip } from '../../src/game/campaign/save';

// 續打：戰鬥畫面存的是「這一波開頭」，接回來打同一場，已經領的報酬不能再領一次。
const setup: BattleSetup = { ...defaultSetup, freeControl: true };
const trip: Trip = { id: 'resume-test', boss: 'crab', paid: 0, won: false, skip: false };
const memory = () => {
  const disk = new Map<string, string>();
  return openCampaign(() => ({ getItem: key => disk.get(key) ?? null, setItem: (key, value) => void disk.set(key, value) }));
};
const saved = (campaign: ReturnType<typeof memory>) => campaign.save.interrupted!;
/** 改掉波初的血量或充能再開打，省得打很久。 */
function from(change: (start: { progress: { boss: number }; seats: { health: number; charge: number; ward: boolean }[] }) => void) {
  const { data } = JSON.parse(createBattle(setup).checkpoint()!);
  change(data.start);
  return resumeBattle(seal(data)).battle!;
}
/** 全部交給電腦打完這一波。 */
function playWave(battle: Battle) {
  if (battle.state().manualSeats.length) battle.command({ kind: 'delegate', seat: 0 });
  for (let i = 0; i < 2000 && battle.state().phase !== 'end'; i++) {
    if (battle.nextIn === null && !battle.command({ kind: 'keep-aid' }).accepted) throw Error('戰鬥停住了');
    battle.advance();
  }
}
const wave = (battle: Battle) => { const { wave, boss, aid, rows } = battle.state(); return { wave, boss, aid, rows: rows.map(row => [row.health, row.charge, row.ward, row.hand.map(card => card.color).join()]) }; };
const pairUp = (battle: { command(order: { kind: 'pair'; seat: number; indices: number[] }): unknown; previewPartners(seat: number, first: number): { index: number }[] }) => {
  for (let i = 0; i < 28; i++) { const [partner] = battle.previewPartners(0, i); if (partner) return battle.command({ kind: 'pair', seat: 0, indices: [i, partner.index] }); }
};

describe('續打', () => {
  it('打到一半、倒下前記的是波初；接回來手牌、血量和首領都一樣，自動戰鬥不會跟著存下', () => {
    const campaign = memory(), battle = from(start => { start.seats[0]!.health = 2; });
    const begun = wave(battle);
    // 自動戰鬥中：三席隊友加上原本的玩家都是電腦。
    battle.command({ kind: 'delegate', seat: 0 });
    keepHunt(campaign, trip, 1, battle.checkpoint(), 0);
    for (let i = 0; i < 20; i++) battle.advance();
    expect(saved(campaign)).toMatchObject({ wave: 1, trip: { id: trip.id } });
    const back = resumeBattle(saved(campaign).snapshot).battle!;
    expect(wave(back)).toEqual(begun);
    expect(back.state().manualSeats).toEqual([0]);
  });

  it('換階領到素材之後續打同一場，重打那一波不會再領', () => {
    const campaign = memory(), battle = from(start => { start.progress.boss = 660; });
    playWave(battle);
    const first = campaign.update(save => settleHunt(save, { trip, report: battle.report('progress'), state: battle.state(), setup })).result;
    expect(first.trip.paid).toBeGreaterThan(0);
    const { ore } = campaign.save.crab;
    battle.command({ kind: 'next' });
    keepHunt(campaign, first.trip, battle.state().wave, battle.checkpoint(), 0);
    expect(saved(campaign).wave).toBe(2);
    const begun = wave(battle), back = resumeBattle(saved(campaign).snapshot).battle!;
    expect(wave(back)).toEqual(begun);
    playWave(back);
    campaign.update(save => settleHunt(save, { trip: saved(campaign).trip, report: back.report('progress'), state: back.state(), setup }));
    // 只補上這一波新跨過的門檻：整場領到的永遠等於核心記的門檻數，之前領過的不再加一次。
    expect(campaign.save.crab.ore).toBe(back.report('progress').paid);
    expect(back.report('progress').paid).toBeGreaterThanOrEqual(ore);
  });

  it('發動主動技之後再記一次：接回來充能還在，技能抽選不會重抽', () => {
    const campaign = memory(), battle = from(start => { start.seats[0]!.charge = maxCharge; });
    const begun = wave(battle);
    expect(battle.command({ kind: 'active', seat: 0 }).accepted).toBe(true);
    keepHunt(campaign, trip, 1, battle.checkpoint(), 0);
    const point = readCheckpoint(saved(campaign).snapshot), now = readCheckpoint(battle.checkpoint());
    if (typeof point === 'string' || typeof now === 'string') throw Error('讀不回來');
    expect(point.rolls).toBe(now.rolls);
    expect(wave(resumeBattle(saved(campaign).snapshot).battle!)).toEqual(begun);
  });

  it('壞掉、被改過或別版本的紀錄回傳原因，不丟錯誤；清掉後素材還在', () => {
    const campaign = memory(), good = createBattle(setup).checkpoint()!;
    for (const bad of ['', '{', 'null', good.slice(0, -40), good.replace('"wave":1', '"wave":9'), 42]) expect(resumeBattle(bad).failure).toBe('damaged');
    const { data } = JSON.parse(good);
    expect(resumeBattle(seal({ ...data, version: 99 })).failure).toBe('version');
    campaign.update(save => ({ save: { ...save, crab: { ...save.crab, ore: 5 } } }));
    keepHunt(campaign, trip, 1, good, 0);
    dropHunt(campaign, { ...trip, id: 'another' });
    expect(campaign.save.interrupted).not.toBeNull();
    dropHunt(campaign, trip);
    expect(campaign.save.interrupted).toBeNull();
    expect(campaign.save.crab.ore).toBe(5);
  });
});

describe('招播到一半重試', () => {
  it('直接回到波初，剩下的招不再演', () => {
    const session = new BattleSession(createBattle(setup)), seen: string[] = [];
    session.on(cue => seen.push(cue.kind));
    session.start(); session.resume('cast');
    const begun = wave(session.battle);
    pairUp({ command: order => session.command(order), previewPartners: (seat, first) => session.battle.previewPartners(seat, first) });
    expect(session.battle.refusal({ kind: 'retry' })).toBe('busy');
    session.hold('menu');
    seen.length = 0;
    expect(session.rewind()).toBe(true);
    expect(seen).toEqual(['wave']);
    expect(session.acting.size).toBe(0);
    expect(wave(session.battle)).toEqual(begun);
    session.resume('menu'); session.resume('cast');
    session.tick(5000);
    expect(seen.filter(kind => kind === 'rest').length).toBe(seen.filter(kind => kind === 'act').length);
  });

  it('最後一招還在播、直接走完就結束這一波：重試前把波末回報交出來，素材不會漏記', () => {
    /** 全部交給電腦，打到 until 那一刻。同樣的操作每次都一樣。 */
    const play = (until: number) => {
      const battle = from(start => { start.progress.boss = 660; }), session = new BattleSession(battle), told: string[] = [];
      session.on(cue => told.push(cue.kind));
      session.start(); session.resume('cast');
      session.command({ kind: 'delegate', seat: 0 });
      for (let i = 0; i < 20000 && battle.state().phase !== 'end' && battle.time < until; i++) {
        if (battle.nextIn === null && battle.refusal({ kind: 'keep-aid' }) === null) session.command({ kind: 'keep-aid' });
        session.tick(16);
      }
      return { battle, session, told };
    };
    const { battle: whole } = play(Infinity), { paid } = whole.report('progress');
    expect(paid).toBeGreaterThan(0);
    const { battle, session, told } = play(whole.time - 100), ends: number[] = [];
    expect(battle.state().phase).not.toBe('end');
    expect(session.rewind(entry => ends.push(entry.report.paid))).toBe(true);
    expect(ends).toEqual([paid]);
    expect(told).not.toContain('end');
    expect(session.shown.phase).toBe('play');
  });
});

describe('同一份請求再進場一次', () => {
  const begin = () => {
    const campaign = memory(), request = { setup: defaultSetup };
    enteredWith(request, trip);
    return { campaign, request };
  };
  it('第一次照著開；打到一半再進場接著打，不從頭開新的一場', () => {
    const { campaign, request } = begin();
    expect(admit({ setup: defaultSetup }, campaign)).toEqual({ setup: defaultSetup });
    keepHunt(campaign, trip, 1, createBattle(setup).checkpoint(), 0);
    expect(admit(request, campaign)).toMatchObject({ trip: { id: trip.id }, resume: saved(campaign).snapshot });
  });
  it('已經打完、放棄或換了一場就不再開', () => {
    const { campaign, request } = begin();
    expect(admit(request, campaign)).toBeNull();
    keepHunt(campaign, { ...trip, id: 'another' }, 1, createBattle(setup).checkpoint(), 0);
    expect(admit(request, campaign)).toBeNull();
  });
  it('練習每次都從頭', () => {
    const { request } = begin();
    expect(admit(request, null)).toBe(request);
  });
  it('紀錄壞掉說得出來，沒有就是沒有', () => {
    const { campaign } = begin();
    expect(pickUp(campaign.save)).toBeNull();
    keepHunt(campaign, trip, 1, createBattle(setup).checkpoint(), 0);
    expect(pickUp(campaign.save)).toMatchObject({ trip });
    expect(pickUp({ ...campaign.save, interrupted: { ...saved(campaign), snapshot: '{' } })).toBe('broken');
  });
});
