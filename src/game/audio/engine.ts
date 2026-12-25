// 播放：第一次操作後才出聲、切到背景暫停、音樂交接、音效重疊上限、音量。
// 瀏覽器的東西都由外面傳入，單元測試用假的。任何一步失敗都安靜略過，不影響遊戲。
import { layersFor } from './mix';
import type { MusicName, SoundName } from './names';
import { type AudioSettings, type Disk, loadSettings, saveSettings, volume } from './settings';

/** 一個聲音檔，鍵是 `music-<名稱>` 或 `sfx-<名稱>`。 */
export interface Clip {
  readonly url: string;
  readonly gainDb: number;
  readonly loop?: boolean;
  readonly loopStart?: number;
  readonly loopEnd?: number;
  /** 音樂的播放速率與起播位置（秒），第四階用。 */
  readonly rate?: number;
  readonly from?: number;
}

export interface AudioHost {
  readonly clips: Readonly<Record<string, Clip>>;
  context(): AudioContext;
  load(url: string): Promise<ArrayBuffer>;
  disk(): Disk;
  /** 收玩家操作的地方。 */
  readonly input: Pick<EventTarget, 'addEventListener'>;
  /** 知道頁面是否在背景的地方。 */
  readonly page: Pick<EventTarget, 'addEventListener'> & { readonly visibilityState: string };
  later(run: () => void, ms: number): void;
}

/** 音樂交接秒數。 */
export const fadeSeconds = 1.2;
export const limits = {
  /** 同時最多幾個音效。 */
  total: 16,
  /** 同一個檔案最多幾個。 */
  same: 4,
  /** 這麼短的時間內，同一個檔案同一個音高只出一次聲（秒）。 */
  merge: .04,
} as const;
// pointerdown 不算觸控裝置的「使用者操作」，所以放開時的事件也要聽。
const gestures = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];

interface Music {
  readonly key: string;
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
  readonly full: number;
  ramp: { from: number; to: number; start: number; end: number };
}
interface Effect { readonly key: string; readonly rate: number; readonly at: number; readonly source: AudioBufferSourceNode; readonly gain: GainNode }

const linear = (db: number) => 10 ** (db / 20);

export function createAudio(host: AudioHost) {
  let settings = loadSettings(() => host.disk());
  let context: AudioContext | undefined;
  let master: GainNode, musicBus: GainNode, sfxBus: GainNode;
  let wanted: string | null = null, current: Music | null = null;
  const fading: Music[] = [];
  let effects: Effect[] = [];
  const buffers = new Map<string, AudioBuffer>(), loading = new Map<string, Promise<AudioBuffer | null>>();
  const listeners = new Set<(settings: AudioSettings) => void>();
  const hidden = () => host.page.visibilityState === 'hidden';

  function mix() {
    if (!context) return;
    master.gain.value = settings.muted ? 0 : 1;
    musicBus.gain.value = settings.music;
    sfxBus.gain.value = settings.sfx;
  }

  function open() {
    context = host.context();
    master = context.createGain(); musicBus = context.createGain(); sfxBus = context.createGain();
    // 很多音效疊在一起時壓住峰值，免得爆音。
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -3; limiter.knee.value = 3; limiter.ratio.value = 12;
    limiter.attack.value = .003; limiter.release.value = .15;
    sfxBus.connect(limiter).connect(master);
    musicBus.connect(master);
    master.connect(context.destination);
    mix();
    for (const key of Object.keys(host.clips)) if (key.startsWith('sfx-')) void buffer(key);
  }

  const wake = () => { if (context && context.state !== 'running') void context.resume().then(apply, () => {}); };

  function unlock() {
    if (hidden()) return;
    try {
      const first = !context;
      if (first) open();
      wake();
      if (first) apply();
    } catch (error) { console.warn('聲音打不開', error); }
  }

  function buffer(key: string): Promise<AudioBuffer | null> {
    const ready = buffers.get(key), clip = host.clips[key];
    if (ready || !clip || !context) return Promise.resolve(ready ?? null);
    let pending = loading.get(key);
    if (!pending) {
      pending = host.load(clip.url).then(data => context!.decodeAudioData(data))
        .then(decoded => { buffers.set(key, decoded); return decoded; })
        // 沒載到就算了，下次要用時再試。
        .catch(() => null)
        .finally(() => loading.delete(key));
      loading.set(key, pending);
    }
    return pending;
  }

  const level = (voice: Music, at: number) => {
    const { from, to, start, end } = voice.ramp;
    return at >= end ? to : from + (to - from) * Math.max(0, at - start) / (end - start);
  };
  /** 從目前的音量走到 `to`。中途改方向也不會跳一下或越走越小。 */
  function ramp(voice: Music, to: number, seconds: number) {
    const now = context!.currentTime, from = level(voice, now), param = voice.gain.gain;
    voice.ramp = { from, to, start: now, end: now + seconds };
    param.cancelScheduledValues(now);
    param.setValueAtTime(from, now);
    param.linearRampToValueAtTime(to, now + seconds);
  }

  function drop(voice: Music) {
    voice.source.onended = null;
    try { voice.source.stop(); } catch { /* 已經停了 */ }
    voice.source.disconnect();
    voice.gain.disconnect();
  }

  /** 收掉淡出完的。用聲音時鐘判斷，背景暫停期間不會提早切掉。 */
  function reap() {
    for (let i = fading.length - 1; i >= 0; i--) if (context!.currentTime >= fading[i]!.ramp.end) drop(fading.splice(i, 1)[0]!);
    if (fading.length) host.later(reap, fadeSeconds * 1000);
  }

  function retire() {
    if (!current) return;
    // 最多只留一首在淡出，更早的很快收掉。
    for (const voice of fading) ramp(voice, 0, .05);
    ramp(current, 0, fadeSeconds);
    fading.push(current);
    current = null;
    host.later(reap, fadeSeconds * 1000 + 50);
  }

  function start(key: string, decoded: AudioBuffer) {
    const clip = host.clips[key]!, source = context!.createBufferSource(), gain = context!.createGain();
    source.buffer = decoded;
    source.loop = clip.loop ?? false;
    if (clip.loopStart !== undefined) source.loopStart = clip.loopStart;
    if (clip.loopEnd !== undefined) source.loopEnd = clip.loopEnd;
    gain.gain.value = 0;
    source.connect(gain).connect(musicBus);
    const voice: Music = { key, source, gain, full: linear(clip.gainDb), ramp: { from: 0, to: 0, start: 0, end: 0 } };
    source.onended = () => {
      // 只有不循環的短曲會自己播完；播完就停，不要自動重來。
      if (current !== voice) {
        // 淡出到一半就自己播完：直接收掉，免得又被當成還在播的拉回來。
        const at = fading.indexOf(voice);
        if (at >= 0) { fading.splice(at, 1); drop(voice); }
        return;
      }
      current = null;
      if (wanted === key) wanted = null;
      drop(voice);
    };
    if (clip.rate !== undefined) source.playbackRate.value = clip.rate;
    source.start(0, clip.from ?? 0);
    ramp(voice, voice.full, clip.loop ? fadeSeconds : .05);
    current = voice;
  }

  /** 把正在播的音樂追到 `wanted`。 */
  function apply() {
    if (!context) return;
    const key = wanted;
    if (key === (current?.key ?? null)) return;
    if (key === null) return retire();
    const back = fading.findIndex(voice => voice.key === key);
    if (back >= 0) {
      // 切走又馬上切回來：把還沒淡完的那首拉回來接著播，不重頭、不疊第二份。
      const [voice] = fading.splice(back, 1);
      retire();
      current = voice!;
      ramp(current, current.full, fadeSeconds);
      return;
    }
    const decoded = buffers.get(key);
    if (decoded) { retire(); start(key, decoded); forget(); return; }
    // 載入中先讓原本那首繼續；載不到才安靜下來。
    void buffer(key).then(result => {
      if (wanted !== key) return;
      if (result) apply(); else retire();
    });
  }

  /** 解開的音樂很佔記憶體，只留用得到的。 */
  function forget() {
    const keep = new Set([wanted, current?.key, ...fading.map(voice => voice.key)]);
    for (const key of buffers.keys()) if (key.startsWith('music-') && !keep.has(key)) buffers.delete(key);
  }

  function stopEffect(effect: Effect) {
    effects = effects.filter(other => other !== effect);
    try { effect.source.stop(); } catch { /* 已經停了 */ }
  }

  function play(name: SoundName, options: { chain?: number; level?: number; delay?: number; rate?: number } = {}) {
    if (!context || hidden() || settings.muted || !settings.sfx) return;
    // 來電等中斷時聲音的時鐘停住，這時排的音效會在恢復時一次爆出來。
    if (context.state !== 'running') return;
    for (const layer of layersFor(name, options.chain)) {
      const key = 'sfx-' + layer.file, decoded = buffers.get(key);
      // 還沒載好就略過這一次，晚到的音效比沒有更怪。
      if (!decoded) { void buffer(key); continue; }
      const at = context.currentTime + layer.delay + (options.delay ?? 0);
      const loud = linear(host.clips[key]!.gainDb) * layer.level * (options.level ?? 1);
      const rate = layer.rate * (options.rate ?? 1);
      const twin = effects.find(effect => effect.key === key && effect.rate === rate && Math.abs(effect.at - at) < limits.merge);
      // 兩個人同時出招只出一聲，音量取大的，自己的才不會被隊友的小聲吃掉。
      if (twin) { twin.gain.gain.value = Math.max(twin.gain.gain.value, loud); continue; }
      const same = effects.filter(effect => effect.key === key);
      if (same.length >= limits.same) stopEffect(same[0]!);
      if (effects.length >= limits.total) stopEffect(effects[0]!);
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = decoded;
      source.playbackRate.value = rate;
      gain.gain.value = loud;
      source.connect(gain).connect(sfxBus);
      const effect = { key, rate, at, source, gain };
      source.onended = () => { effects = effects.filter(other => other !== effect); source.disconnect(); gain.disconnect(); };
      source.start(at);
      effects.push(effect);
    }
  }

  function change(next: Partial<AudioSettings>) {
    settings = { ...settings, ...next };
    saveSettings(() => host.disk(), settings);
    mix();
    for (const listener of listeners) listener(settings);
  }

  // 一直聽著：第一次操作時開啟，之後若被系統中斷，下一次操作接回來。
  for (const type of gestures) host.input.addEventListener(type, unlock, { capture: true, passive: true });
  host.page.addEventListener('visibilitychange', () => {
    if (!context) return;
    if (hidden()) void context.suspend().catch(() => {});
    // 很快切走又切回來時，暫停還沒生效，狀態仍寫著播放中，所以一律恢復。
    else void context.resume().then(apply, () => {});
  });

  return {
    /** 換音樂，`null` 是停掉。還不能出聲時先記著。 */
    music(name: MusicName | null) { wanted = name && 'music-' + name; apply(); },
    play,
    get settings() { return settings; },
    setVolume(kind: 'music' | 'sfx', value: number) { change({ [kind]: volume(value, settings[kind]) }); },
    setMuted(muted: boolean) { change({ muted }); },
    toggleMute() { change({ muted: !settings.muted }); },
    onChange(listener: (settings: AudioSettings) => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    /** 測試與除錯用。 */
    status() {
      return {
        context: context?.state ?? null, time: context?.currentTime ?? 0, wanted,
        music: current?.key ?? null, fading: fading.map(voice => voice.key), effects: effects.length,
      };
    },
  };
}
export type Audio = ReturnType<typeof createAudio>;
