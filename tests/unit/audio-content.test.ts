import { statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { battleMusic, cueSounds } from '../../src/game/audio/cues';
import { clips, entries } from '../../src/game/audio/library';
import { layersFor } from '../../src/game/audio/mix';
import { fileKeys, variantNames } from '../../src/game/audio/names';
import { type AudioEntry, audioProblems } from '../../src/game/audio/registry';
import type { Cue } from '../../src/game/battle/session';

const entry: AudioEntry = {
  id: 'audio/music-port', use: '港口音樂', scene: 'audio', kind: 'audio', files: { full: { file: 'full.mp3' } },
  source: { kind: 'external', method: '下載後轉檔', author: '作者', url: 'https://example.com/work' },
  license: { name: 'CC BY 4.0', terms: '可商用、修改與重新散布，需署名' },
  sound: { title: '作品', gainDb: -3, credit: '作品 — 作者，CC BY 4.0，已轉檔', licenseUrl: 'https://example.com/by', loop: true },
};
const without = (part: 'source' | 'license' | 'sound', key: string) => ({ ...entry, [part]: { ...entry[part], [key]: undefined } }) as unknown as AudioEntry;

describe('聲音登記', () => {
  it('資料齊全就沒有問題', () => expect(audioProblems([entry])).toEqual([]));

  it.each([
    ['source', 'method', /缺來源/], ['source', 'author', /缺作者/], ['source', 'url', /缺網址/],
    ['license', 'name', /授權要是/], ['license', 'terms', /缺授權條文/], ['sound', 'licenseUrl', /缺授權網址/],
    ['sound', 'title', /缺作品名/], ['sound', 'credit', /缺署名/], ['sound', 'gainDb', /缺音量校正/], ['sound', 'loop', /循環/],
  ] as const)('缺 %s.%s 就不通過', (part, key, reason) => expect(audioProblems([without(part, key)]).join()).toMatch(reason));

  it('不收其他授權、不認得的名稱和放錯的場景', () => {
    expect(audioProblems([{ ...entry, license: { name: 'CC BY-NC 4.0', terms: '非商用' } }]).join()).toMatch(/授權要是/);
    expect(audioProblems([{ ...entry, id: 'audio/music-boss' }]).join()).toMatch(/認得/);
    expect(audioProblems([{ ...entry, scene: 'title' }]).join()).toMatch(/title/);
  });

  it('正式素材全部通過，也都拿得到網址', () => {
    expect(audioProblems(entries)).toEqual([]);
    expect(Object.keys(clips)).toHaveLength(entries.length + variantNames.length);
  });

  it('每個叫得出名字的聲音都有檔案', () => expect(Object.keys(clips).sort()).toEqual([...fileKeys, ...variantNames.map(name => 'music-' + name)].sort()));

  // 音樂一次只載當下那首，所以看單首大小。
  it('手機下載量：單首音樂 2.2 MB、音樂合計 17 MB、音效 0.5 MB 以內', () => {
    for (const item of entries) if (item.id.startsWith('audio/music-')) expect(statSync(`src/assets/${item.id}/${item.files.full.file}`).size, item.id).toBeLessThan(2.2e6);
    const total = (prefix: string) => entries.filter(item => item.id.startsWith('audio/' + prefix))
      .reduce((sum, item) => sum + statSync(`src/assets/${item.id}/${item.files.full.file}`).size, 0);
    expect(total('music-')).toBeLessThan(17e6);
    expect(total('sfx-')).toBeLessThan(5e5);
  });

  it('循環的音樂都登記了起訖', () => {
    for (const item of entries) if (item.sound.loop) expect(item.sound.loopEnd!, item.id).toBeGreaterThan(item.sound.loopStart!);
  });
});

describe('連數', () => {
  const chains = [1, 2, 3, 4, 5].map(chain => layersFor('match', chain));
  it('1 到 5 連音高和層數一路往上', () => {
    for (let i = 1; i < chains.length; i++) {
      expect(chains[i]![0]!.rate).toBeGreaterThan(chains[i - 1]![0]!.rate);
      expect(chains[i]!.length).toBeGreaterThan(chains[i - 1]!.length);
    }
  });
  it('5 連以上繼續升高，到頂後不再變', () => {
    expect(layersFor('match', 6)[0]!.rate).toBeGreaterThan(chains[4]![0]!.rate);
    expect(layersFor('match', 20)).toEqual(layersFor('match', 8));
  });
});

describe('戰鬥事件轉音效', () => {
  const move = (act: string, by = 0) => ({ type: 'move', act, by }) as never;
  const step = (detail: object, by = 0) => ({ kind: 'step', entry: move('pair', by), step: detail }) as unknown as Cue;

  it('連數照這一步的深度，隊友小聲', () => {
    expect(cueSounds(step({ kind: 'hit', depth: 3 }))).toEqual([{ name: 'match', chain: 3 }]);
    expect(cueSounds(step({ kind: 'hit', depth: 1 }, 2))).toEqual([{ name: 'match', chain: 1, level: .5 }]);
  });
  it('收招沒扣血是守住，扣了是受傷，看自己的席位', () => {
    const loss = step({ kind: 'loss', losses: [0, 2], extra: [0, 0] });
    expect(cueSounds(loss, 0)).toEqual([{ name: 'guard' }]);
    expect(cueSounds(loss, 1)).toEqual([{ name: 'hurt' }]);
  });
  it.each<[string, Cue, string]>([
    ['揮劍', { kind: 'windup', entry: move('pair'), step: {} as never }, 'slash'],
    ['技能', { kind: 'act', entry: move('active') }, 'skill'],
    ['護符', { kind: 'act', entry: move('ward') }, 'ward'],
    ['援護', { kind: 'act', entry: move('aid') }, 'aid'],
    ['冰盾', step({ kind: 'shield' }), 'ice-shield'],
    ['冰晶反擊', step({ kind: 'counter', hits: [] }), 'ice-counter'],
    ['換階', step({ kind: 'evolve', from: 0, to: 1 }), 'phase'],
  ])('%s', (_, cue, name) => expect(cueSounds(cue).map(sound => sound.name)).toEqual([name]));
  it('沒有聲音的事件回空清單', () => {
    expect(cueSounds({ kind: 'control' })).toEqual([]);
    expect(cueSounds(step({ kind: 'rest' }))).toEqual([]);
  });
  it('第四階換音樂', () => expect([0, 2, 3].map(form => battleMusic(form))).toEqual(['battle', 'battle', 'battle-phase4']));
});
