// 假的瀏覽器聲音環境。時間由測試推進。
import { createAudio, type Clip } from '../../src/game/audio/engine';

export class FakeParam {
  value = 1;
  ramps: { value: number; at: number }[] = [];
  cancelScheduledValues() { this.ramps = []; }
  setValueAtTime(value: number, at: number) { this.value = value; this.ramps.push({ value, at }); }
  linearRampToValueAtTime(value: number, at: number) { this.ramps.push({ value, at }); }
}
export class FakeNode {
  gain = new FakeParam(); playbackRate = new FakeParam();
  threshold = new FakeParam(); knee = new FakeParam(); ratio = new FakeParam(); attack = new FakeParam(); release = new FakeParam();
  buffer: { name: string } | null = null; loop = false; loopStart = 0; loopEnd = 0;
  started: number | null = null; stopped = false; onended: (() => void) | null = null;
  outputs: FakeNode[] = [];
  connect(to: FakeNode) { this.outputs.push(to); return to; }
  disconnect() { this.outputs = []; }
  start(at = 0) { this.started = at; }
  stop() { this.stopped = true; }
}
export class FakeContext {
  state = 'suspended'; currentTime = 0; destination = new FakeNode();
  gains: FakeNode[] = []; sources: FakeNode[] = [];
  createGain() { const node = new FakeNode(); this.gains.push(node); return node; }
  createDynamicsCompressor() { return new FakeNode(); }
  createBufferSource() { const node = new FakeNode(); this.sources.push(node); return node; }
  async decodeAudioData(data: ArrayBuffer) { return { name: new TextDecoder().decode(data) }; }
  async resume() { this.state = 'running'; }
  async suspend() { this.state = 'suspended'; }
}

export const clip = (name: string, more: Partial<Clip> = {}): [string, Clip] => [name, { url: name, gainDb: 0, ...more }];
export const allClips = Object.fromEntries([
  ...['title', 'port', 'battle'].map(name => clip('music-' + name, { loop: true })),
  clip('music-victory'),
  ...['select', 'match', 'slash', 'sparkle', 'bell', 'forge', 'button'].map(name => clip('sfx-' + name)),
]);

export const settle = () => new Promise(resolve => setTimeout(resolve));

export function rig(options: { clips?: Record<string, Clip>; saved?: Map<string, string>; broken?: Set<string> } = {}) {
  const context = new FakeContext(), saved = options.saved ?? new Map<string, string>(), loads: string[] = [];
  const broken = options.broken ?? new Set<string>(), timers: (() => void)[] = [];
  const input = new EventTarget(), page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  let created = 0;
  const audio = createAudio({
    clips: options.clips ?? allClips,
    context: () => { created++; return context as unknown as AudioContext; },
    load: async url => { loads.push(url); if (broken.has(url)) throw Error('404'); return new TextEncoder().encode(url).buffer as ArrayBuffer; },
    disk: () => ({ getItem: key => saved.get(key) ?? null, setItem: (key, value) => { saved.set(key, value); } }),
    input, page,
    later: run => { timers.push(run); },
  });
  const click = async () => { input.dispatchEvent(new Event('click')); await settle(); };
  const show = async (visible: boolean) => { page.visibilityState = visible ? 'visible' : 'hidden'; page.dispatchEvent(new Event('visibilitychange')); await settle(); };
  /** 時間往前走，並執行排好的收尾。 */
  const pass = (seconds: number) => { context.currentTime += seconds; for (const run of timers.splice(0)) run(); };
  const playing = () => context.sources.filter(source => source.started !== null && !source.stopped);
  const named = (name: string) => context.sources.filter(source => source.buffer?.name === name);
  return { audio, context, saved, loads, broken, click, show, pass, playing, named, get created() { return created; } };
}
