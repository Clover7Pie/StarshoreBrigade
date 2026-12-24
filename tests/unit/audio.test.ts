import { describe, expect, it } from 'vitest';
import { fadeSeconds, limits } from '../../src/game/audio/engine';
import { settingsKey } from '../../src/game/audio/settings';
import { clip, rig, settle } from './audio-fake';

describe('第一次操作後才出聲', () => {
  it('操作前不建立聲音、不下載，操作後接上先前指定的音樂', async () => {
    const t = rig();
    t.audio.music('title');
    t.audio.play('button');
    await settle();
    expect([t.created, t.loads.length]).toEqual([0, 0]);
    await t.click();
    expect(t.context.state).toBe('running');
    expect(t.audio.status().music).toBe('music-title');
    expect(t.named('sfx-button')).toHaveLength(0);
    await t.click();
    expect(t.created).toBe(1);
  });

  it('切到背景暫停，回來接著播同一首', async () => {
    const t = rig();
    t.audio.music('port');
    await t.click();
    await t.show(false);
    expect(t.context.state).toBe('suspended');
    await t.click();
    t.audio.play('button');
    expect(t.context.state).toBe('suspended');
    expect(t.named('sfx-button')).toHaveLength(0);
    await t.show(true);
    expect(t.context.state).toBe('running');
    expect(t.named('music-port')).toHaveLength(1);
  });
});

describe('中斷與恢復', () => {
  it('暫停還沒生效就切回來，仍會接著播', async () => {
    const t = rig();
    t.audio.music('port');
    await t.click();
    // 真的瀏覽器裡，暫停和恢復照順序慢慢生效。
    let queue = Promise.resolve();
    const later = (state: string) => () => queue = queue.then(() => settle()).then(() => { t.context.state = state; });
    Object.assign(t.context, { suspend: later('suspended'), resume: later('running') });
    void t.show(false); void t.show(true);
    await queue; await settle();
    expect(t.context.state).toBe('running');
  });

  it('來電中斷時的音效不會積到恢復後一次響', async () => {
    const t = rig();
    await t.click();
    t.context.state = 'interrupted';
    for (const name of ['slash', 'select', 'match'] as const) t.audio.play(name);
    expect(t.playing()).toHaveLength(0);
    await t.click();
    t.audio.play('slash');
    expect(t.playing()).toHaveLength(1);
  });
});

describe('音樂交接', () => {
  const start = async () => { const t = rig(); t.audio.music('port'); await t.click(); t.pass(fadeSeconds); return t; };
  const to = async (t: ReturnType<typeof rig>, name: 'port' | 'battle' | 'title' | 'victory') => { t.audio.music(name); await settle(); };
  const loud = (t: ReturnType<typeof rig>) => t.playing()[0]!.outputs[0]!.gain.ramps.at(-1)!.value;

  it('換曲時舊的淡出、新的淡入，淡完只剩一首', async () => {
    const t = await start();
    await to(t, 'battle');
    expect(t.playing()).toHaveLength(2);
    expect(t.named('music-port')[0]!.outputs[0]!.gain.ramps.at(-1)).toEqual({ value: 0, at: fadeSeconds * 2 });
    expect(t.named('music-battle')[0]!.outputs[0]!.gain.ramps.at(-1)!.value).toBe(1);
    t.pass(fadeSeconds + .1);
    expect(t.playing().map(source => source.buffer!.name)).toEqual(['music-battle']);
  });

  it('同一首不重頭播', async () => {
    const t = await start();
    await to(t, 'port');
    await to(t, 'port');
    expect(t.named('music-port')).toHaveLength(1);
    expect(t.audio.status().fading).toEqual([]);
  });

  it('快速來回切換不會疊兩首同曲，也不會越來越小聲', async () => {
    const t = await start();
    await to(t, 'battle');
    for (let i = 0; i < 10; i++) { t.context.currentTime += .1; await to(t, i % 2 ? 'battle' : 'port'); }
    expect(t.named('music-port')).toHaveLength(1);
    expect(t.named('music-battle')).toHaveLength(1);
    expect(loud(t)).toBeDefined();
    t.pass(fadeSeconds + .1);
    expect(t.playing().map(source => source.buffer!.name)).toEqual(['music-battle']);
    expect(loud(t)).toBe(1);
  });

  it('拉回淡出中的那首時，從目前音量接著走', async () => {
    const t = await start();
    await to(t, 'battle');
    t.context.currentTime += fadeSeconds / 2;
    await to(t, 'port');
    const [hold, end] = t.named('music-port')[0]!.outputs[0]!.gain.ramps;
    expect(hold!.value).toBeCloseTo(.5);
    expect(end!.value).toBe(1);
  });

  it('三首連切，同時最多一首在播、一首在淡出', async () => {
    const t = await start();
    await to(t, 'battle');
    await to(t, 'title');
    t.pass(.1);
    expect(t.playing().map(source => source.buffer!.name).sort()).toEqual(['music-battle', 'music-title']);
  });

  it('載入途中又換回來，晚到的那首不會插進來', async () => {
    const t = await start();
    t.audio.music('battle');
    t.audio.music('port');
    await settle();
    expect(t.audio.status().music).toBe('music-port');
    expect(t.named('music-battle')).toHaveLength(0);
  });

  it('切走後又切回來，晚到的載入失敗不會讓目前的音樂停掉', async () => {
    const t = await start();
    t.broken.add('music-battle');
    t.audio.music('battle');
    t.audio.music('port');
    await settle();
    expect(t.audio.status()).toMatchObject({ music: 'music-port', fading: [] });
  });

  it('檔案載不到就安靜，之後可以再試', async () => {
    const t = await start();
    t.broken.add('music-battle');
    await to(t, 'battle');
    expect(t.audio.status()).toMatchObject({ music: null, fading: ['music-port'] });
    t.broken.clear();
    await to(t, 'port');
    await to(t, 'battle');
    expect(t.audio.status().music).toBe('music-battle');
  });

  it('沒登記的音樂和音效不出錯', async () => {
    const t = rig({ clips: {} });
    await t.click();
    t.audio.music('title');
    t.audio.play('match', { chain: 5 });
    await settle();
    expect(t.playing()).toHaveLength(0);
  });

  it('短曲播完不重來', async () => {
    const t = await start();
    await to(t, 'victory');
    const [source] = t.named('music-victory');
    expect(source!.loop).toBe(false);
    source!.onended!();
    await t.show(false);
    await t.show(true);
    expect(t.named('music-victory')).toHaveLength(1);
    expect(t.audio.status()).toMatchObject({ music: null, wanted: null });
  });

  it('短曲淡出途中自己播完，再要一次會重新播', async () => {
    const t = rig();
    await t.click();
    await to(t, 'victory');
    await to(t, 'port');
    t.named('music-victory')[0]!.onended!();
    await to(t, 'victory');
    expect(t.named('music-victory')).toHaveLength(2);
    expect(t.audio.status()).toMatchObject({ music: 'music-victory', wanted: 'music-victory' });
  });

  it('循環點照登記', async () => {
    const t = rig({ clips: Object.fromEntries([clip('music-battle', { loop: true, loopStart: 31, loopEnd: 103 })]) });
    t.audio.music('battle');
    await t.click();
    expect(t.named('music-battle')[0]).toMatchObject({ loop: true, loopStart: 31, loopEnd: 103 });
  });
});

describe('音效重疊', () => {
  const ready = async () => { const t = rig(); await t.click(); return t; };

  it('同一瞬間的同音只出一次', async () => {
    const t = await ready();
    for (let i = 0; i < 6; i++) t.audio.play('slash');
    expect(t.named('sfx-slash')).toHaveLength(1);
  });

  it('隊友的小聲和自己的同時響，用自己的音量', async () => {
    const t = await ready();
    t.audio.play('slash', { level: .5 }); t.audio.play('slash');
    expect(t.named('sfx-slash')).toHaveLength(1);
    expect(t.named('sfx-slash')[0]!.outputs[0]!.gain.value).toBe(1);
    t.context.currentTime += 1;
    t.audio.play('slash'); t.audio.play('slash', { level: .5 });
    expect(t.named('sfx-slash')[1]!.outputs[0]!.gain.value).toBe(1);
  });

  it('同一檔案和全部音效都有上限，超過就停最早的', async () => {
    const t = await ready();
    for (let i = 0; i < 10; i++) { t.context.currentTime += .1; t.audio.play('slash'); }
    expect(t.playing()).toHaveLength(limits.same);
    expect(t.named('sfx-slash')[0]!.stopped).toBe(true);
    for (let i = 0; i < 10; i++) {
      t.context.currentTime += .1;
      for (const name of ['button', 'select', 'match', 'forge'] as const) t.audio.play(name);
      t.audio.play('match', { chain: 5 });
    }
    expect(t.playing().length).toBeLessThanOrEqual(limits.total);
    expect(t.audio.status().effects).toBeLessThanOrEqual(limits.total);
  });

  it('播完的讓出名額', async () => {
    const t = await ready();
    t.audio.play('slash');
    t.named('sfx-slash')[0]!.onended!();
    expect(t.audio.status().effects).toBe(0);
  });

  it('檔案的音量校正會套上', async () => {
    const t = rig({ clips: Object.fromEntries([clip('sfx-button', { gainDb: -6 })]) });
    await t.click();
    t.audio.play('button', { level: .5 });
    expect(t.named('sfx-button')[0]!.outputs[0]!.gain.value).toBeCloseTo(10 ** (-6 / 20) * .5);
  });
});

describe('音量與靜音', () => {
  // 依建立順序：總開關、音樂、音效。
  const buses = (t: ReturnType<typeof rig>) => t.context.gains.slice(0, 3).map(node => node.gain.value);

  it('分開調整並記住，只寫自己的設定鍵', async () => {
    const t = rig();
    await t.click();
    t.audio.setVolume('music', .25);
    t.audio.setVolume('sfx', 7);
    expect(buses(t)).toEqual([1, .25, 1]);
    expect([...t.saved.keys()]).toEqual([settingsKey]);
    const again = rig({ saved: t.saved });
    expect(again.audio.settings).toEqual({ music: .25, sfx: 1, muted: false });
    await again.click();
    expect(buses(again)).toEqual([1, .25, 1]);
  });

  it('一鍵靜音與解除，並記住', async () => {
    const t = rig();
    t.audio.music('port');
    await t.click();
    const seen: boolean[] = [];
    t.audio.onChange(settings => seen.push(settings.muted));
    t.audio.toggleMute();
    expect(buses(t)[0]).toBe(0);
    t.audio.play('button');
    expect(t.named('sfx-button')).toHaveLength(0);
    expect(rig({ saved: t.saved }).audio.settings.muted).toBe(true);
    t.audio.toggleMute();
    expect(buses(t)[0]).toBe(1);
    expect(seen).toEqual([true, false]);
  });

  it('設定讀不懂或存不了時用預設值', () => {
    expect(rig({ saved: new Map([[settingsKey, '{壞']]) }).audio.settings).toEqual({ music: .6, sfx: .8, muted: false });
  });
});
