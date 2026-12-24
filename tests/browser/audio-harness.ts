// 聲音測試頁：短音在這裡現做，不放進正式素材。輸出接一個分析器，才量得到是不是真的有聲音。
import { createAudio } from '../../src/game/audio/engine';

function tone(frequency: number, seconds: number) {
  const rate = 8000, count = rate * seconds, view = new DataView(new ArrayBuffer(44 + count * 2));
  const text = (at: number, value: string) => [...value].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));
  text(0, 'RIFF'); view.setUint32(4, 36 + count * 2, true); text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, 'data'); view.setUint32(40, count * 2, true);
  for (let i = 0; i < count; i++) view.setInt16(44 + i * 2, Math.sin(i / rate * frequency * Math.PI * 2) * 12000, true);
  return URL.createObjectURL(new Blob([view.buffer], { type: 'audio/wav' }));
}

let meter: AnalyserNode | undefined, loads = 0;
const audio = createAudio({
  clips: { 'music-port': { url: tone(440, 2), gainDb: 0, loop: true }, 'sfx-button': { url: tone(880, 1), gainDb: 0 } },
  context: () => {
    const context = new AudioContext();
    meter = context.createAnalyser();
    meter.connect(context.destination);
    Object.defineProperty(context, 'destination', { value: meter });
    return context;
  },
  load: async url => { loads++; return (await fetch(url)).arrayBuffer(); },
  disk: () => localStorage,
  input: window,
  page: document,
  later: (run, ms) => { setTimeout(run, ms); },
});
audio.music('port');

const harness = {
  audio,
  loads: () => loads,
  peak() {
    if (!meter) return 0;
    const data = new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(data);
    return Math.max(...data.map(Math.abs));
  },
};
Object.assign(window, { harness });
export type Harness = typeof harness;
