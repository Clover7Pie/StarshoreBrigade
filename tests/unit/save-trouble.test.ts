import { describe, expect, it } from 'vitest';
import { campaignKey, onSaveTrouble, openCampaign, saveTroubles, unsavedText } from '../../src/game/campaign/store';
import { defaultSetup } from '../../src/game/battle/request';
import { createBattle, type HuntReport } from '../../src/game/core';
import { trackHunt } from '../../src/game/screens/results/track';
import { troubleCard } from '../../src/game/ui/save-trouble';

/** 一台裝置：`full` 是寫不進去。 */
function device(at: Record<string, string> = {}) {
  const data = new Map(Object.entries(at)), state = { full: false };
  return { state, data, open: () => openCampaign(() => ({
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => { if (state.full) throw Error('quota'); data.set(key, value); },
  })) };
}
const card = (at: Record<string, string>) => troubleCard(device(at).open().issues);
const good = () => { const { data, open } = device(); open().update(save => ({ save: { ...save, scene: 'port' } })); return data.get(campaignKey)!; };

describe('存檔問題說給玩家聽', () => {
  it('壞掉又沒有備份：說壞了、原檔有留、到進度轉移匯入', () => {
    const { title, lines, hint, act } = card({ [campaignKey]: '{壞掉' })!;
    expect(title).toBe('進度壞掉了');
    expect(lines.join('')).toMatch(/讀不出來.*另外留著/);
    expect([hint.includes('匯入'), act]).toEqual([true, 'transfer']);
  });
  it('有備份：只說接回來了，不說壞掉', () => {
    const { title, lines } = card({ [campaignKey]: '{壞掉', [campaignKey + '.backup']: good() })!;
    expect(title).toBe('進度接回來了');
    expect(lines).toEqual([expect.stringContaining('已經接回上一次存好的進度')]);
  });
  it('缺一部分、來自更新版、讀不到，各有說法', () => {
    const broken = JSON.parse(good()) as Record<string, unknown>;
    expect(card({ [campaignKey]: JSON.stringify({ ...broken, crab: 5 }) })!.title).toBe('進度修好了一部分');
    expect(card({ [campaignKey]: '{"version":99}' })).toMatchObject({ title: '遊戲要更新了', act: 'reload' });
    expect(troubleCard(openCampaign(() => { throw Error('封鎖'); }).issues)).toMatchObject({ title: '進度存不起來', act: 'reload' });
  });
  it('好好的存檔和新玩家不說話', () => {
    expect(card({})).toBeNull();
    expect(card({ [campaignKey]: good() })).toBeNull();
  });
  it('用字是給玩家看的', () => {
    const { state, open } = device({ [campaignKey]: good() }), campaign = open();
    state.full = true;
    const said = [campaign.update(save => ({ save: { ...save, team: 2, hints: ['x'] } })).problem!, ...saveTroubles()].map(({ message }) => message).join('');
    expect(said).not.toMatch(/欄位|主檔|預設值|寫入|損毀|存檔/);
  });
});

describe('集中記錄', () => {
  it('開啟時和寫不進去時都記下，同一種只有一筆，每次都通知', () => {
    const heard: string[] = [], off = onSaveTrouble(code => heard.push(code));
    const { state, open } = device({ [campaignKey]: '{壞掉' }), campaign = open();
    state.full = true;
    for (const hint of ['a', 'b']) campaign.update(save => ({ save: { ...save, hints: [hint] } }));
    off();
    campaign.update(save => ({ save: { ...save, hints: ['c'] } }));
    expect(heard).toEqual(['damaged', 'unwritable', 'unwritable']);
    expect(saveTroubles().filter(({ code }) => code === 'unwritable')).toHaveLength(1);
  });
});

describe('結算', () => {
  const report: HuntReport = { event: 'progress', boss: 'crab', manual: '', paid: 3, won: true, peak: 5, wave: 6, flawless: false, opening: null, skip: false, dead: false };
  const state = { ...createBattle(defaultSetup).state(), boss: 0 };
  it('寫不進去時帶著原因，也不叫人去鍛造；寫得進去就沒有', () => {
    const { state: disk, open } = device(), campaign = open(), ledger = trackHunt(defaultSetup, { campaign });
    expect(ledger.end({ ...report, won: false, dead: true, paid: 1 }, state)).not.toHaveProperty('unsaved');
    disk.full = true;
    expect(ledger.end({ ...report, won: false, dead: true }, state)!.unsaved!.message).toContain(unsavedText);
    campaign.update(save => ({ save: { ...save, crab: { ...save.crab, ore: 20, core: 20 } } }));
    expect(ledger.end(report, state)).toMatchObject({ won: true, unsaved: { code: 'unwritable' }, forge: null });
    disk.full = false;
    const saved = trackHunt(defaultSetup, { campaign }).end(report, state)!;
    expect(saved).toMatchObject({ won: true, forge: 'crab' });
    expect(saved).not.toHaveProperty('unsaved');
  });
});
