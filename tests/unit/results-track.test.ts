import { describe, expect, it, vi } from 'vitest';
import { defaultSetup } from '../../src/game/battle/request';
import { openCampaign } from '../../src/game/campaign/store';
import { createBattle, type HuntReport } from '../../src/game/core';
import { trackHunt } from '../../src/game/screens/results/track';

const report = (change: Partial<HuntReport> = {}): HuntReport => ({
  event: 'progress', boss: 'crab', manual: '', paid: 3, won: true, peak: 5, wave: 6, flawless: false, opening: null, skip: false, dead: false, ...change,
});

describe('戰鬥的接口', () => {
  it('一場一本：同一本重送不重發，新的一本才再領', () => {
    const disk = new Map<string, string>();
    const campaign = openCampaign(() => ({ getItem: key => disk.get(key) ?? null, setItem: (key, value) => void disk.set(key, value) }));
    const state = { ...createBattle(defaultSetup).state(), boss: 0 };
    const first = trackHunt(defaultSetup, { campaign });
    expect(campaign.save.crab.seen).toBe(true);
    first.end(report(), state);
    first.end(report(), state);
    expect(campaign.save.crab).toMatchObject({ wins: 1, ore: 3, core: 1 });
    const second = trackHunt(defaultSetup, { campaign });
    expect(second.trip.id).not.toBe(first.trip.id);
    second.end(report(), state);
    expect(campaign.save.crab).toMatchObject({ wins: 2, ore: 6, core: 2 });
  });
});

describe('結算的圖', () => {
  it('開帳時就把四個頭像和素材圖載好', () => {
    const loaded: string[] = [];
    vi.stubGlobal('Image', class { set src(url: string) { loaded.push(url); } decode() { return Promise.resolve(); } });
    const disk = new Map<string, string>();
    trackHunt(defaultSetup, { campaign: openCampaign(() => ({ getItem: key => disk.get(key) ?? null, setItem: (key, value) => void disk.set(key, value) })) });
    vi.unstubAllGlobals();
    expect(loaded.filter(url => url.includes('portraits'))).toHaveLength(4);
    expect(loaded.filter(url => url.includes('forge-ores'))).toHaveLength(1);
  });
});
