import { describe, expect, it } from 'vitest';
import { battleMusic } from '../../src/game/audio/cues';
import { clips } from '../../src/game/audio/library';
import { soundNames } from '../../src/game/audio/names';
import { bossSounds, storyMusic } from '../../src/game/audio/score';
import { events } from '../../src/game/campaign/road';
import { bossIds } from '../../src/hunt/roster';
import { rig, settle, clip } from './audio-fake';

describe('戰鬥音樂', () => {
  it('不給首領就照第一章', () => expect([0, 3].map(form => battleMusic(form))).toEqual(['battle', 'battle-phase4']));
  it.each([
    ['crab', 'battle', 'battle-phase4'], ['forest', 'battle', 'battle-phase4'],
    ['lava', 'battle-ch2', 'battle-phase4'], ['thunder', 'battle-ch3', 'battle-phase4'],
    ['dragon', 'battle-dragon', 'battle-dragon-phase4'], ['eclipse', 'battle-eclipse', 'battle-eclipse-phase4'],
  ] as const)('%s', (boss, early, last) => {
    expect([0, 1, 2].map(form => battleMusic(form, boss))).toEqual([early, early, early]);
    expect(battleMusic(3, boss)).toBe(last);
  });
  it('每隻首領每一階都有檔案', () => {
    for (const boss of bossIds) for (const form of [0, 3]) expect(clips['music-' + battleMusic(form, boss)], boss).toBeDefined();
  });
  it('白龍第四階從升調那段開始、比原本快', () => {
    const base = clips['music-battle-dragon']!, last = clips['music-battle-dragon-phase4']!;
    expect(last.url).toBe(base.url);
    expect(last.from).toBeGreaterThan(base.loopStart!);
    expect(last.loopStart).toBe(last.from);
    expect(last.rate).toBeGreaterThan(1);
  });
});

describe('首領聲音', () => {
  it('十隻首領的登場和四招都有聲音，用的名稱都有檔案', () => {
    for (const boss of bossIds) for (const moment of ['land', 'roar', 0, 1, 2, 3] as const) {
      const notes = bossSounds(boss, moment);
      expect(notes.length, `${boss} ${moment}`).toBeGreaterThan(0);
      for (const note of notes) {
        expect(soundNames).toContain(note.name);
        expect(clips['sfx-' + note.name], note.name).toBeDefined();
      }
    }
  });
  it('同一隻首領四招彼此不同，不同首領的登場也不同', () => {
    for (const boss of bossIds) expect(new Set([0, 1, 2, 3].map(i => JSON.stringify(bossSounds(boss, i)))).size).toBe(4);
    expect(new Set(bossIds.map(boss => JSON.stringify([bossSounds(boss, 'land'), bossSounds(boss, 'roar')]))).size).toBe(bossIds.length);
  });
  it('超出範圍的招式收在頭尾', () => expect(bossSounds('crab', 9)).toBe(bossSounds('crab', 3)));
});

describe('劇情音樂', () => {
  it('每個戰役事件都回得出有檔案的曲子', () => {
    for (const id of [...events.keys(), 'prologue']) expect(clips['music-' + storyMusic(id)], id).toBeDefined();
  });
  it('平常輕鬆，故鄉與最後兩戰沉重，結局有自己的曲子', () => {
    expect(['prologue', 'before:crab', 'join:yukino', 'chapter:2'].map(storyMusic)).toEqual(Array(4).fill('story-calm'));
    expect(['chapter:3', 'before:dragon', 'after:dragon', 'before:eclipse', 'after:eclipse'].map(storyMusic)).toEqual(Array(5).fill('story-somber'));
    expect(storyMusic('ending')).toBe('ending');
  });
});

describe('播放', () => {
  it('指定速率和起點的音樂照著放', async () => {
    const t = rig({ clips: Object.fromEntries([clip('music-battle-dragon-phase4', { loop: true, rate: 1.06, from: 40 })]) });
    t.audio.music('battle-dragon-phase4');
    await t.click();
    const [source] = t.playing();
    expect([source!.playbackRate.value, source!.started]).toEqual([1.06, 0]);
  });
  it('音效的速率和連數疊層相乘', async () => {
    const t = rig({ clips: Object.fromEntries([clip('sfx-roar')]) });
    await t.click(); await settle();
    t.audio.play('roar', { rate: .5 });
    expect(t.named('sfx-roar')[0]!.playbackRate.value).toBe(.5);
  });
});
