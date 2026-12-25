// 驗收數據：循環接縫、開頭空白、配對主音的音高。聽不到聲音時靠這些判斷。
//   node art/audio/check.mjs    （寫回 art/audio/record.json 的 checks）
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const soundKeys = readdirSync(new URL('../../src/assets/audio/', import.meta.url)).filter(name => name.startsWith('sfx-')).map(name => name.slice(4));
const root = fileURLToPath(new URL('../../', import.meta.url)), SR = 44100, checks = {};
const read = key => {
  const entry = JSON.parse(readFileSync(`${root}src/assets/audio/${key}/asset.json`, 'utf8'));
  const data = execFileSync('ffmpeg', ['-v', 'error', '-i', `${root}src/assets/audio/${key}/${entry.files.full.file}`, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 29 });
  return { entry, x: new Float32Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.length)) };
};
const db = v => Math.round(200 * Math.log10(v + 1e-9)) / 10;
const rms = a => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);

for (const key of ['title', 'port', 'battle', 'battle-phase4', 'battle-ch2', 'battle-ch3', 'battle-dragon', 'battle-eclipse', 'story-calm', 'story-somber', 'ending']) {
  const { entry, x } = read('music-' + key), s = Math.round(entry.sound.loopStart * SR), e = Math.round(entry.sound.loopEnd * SR);
  // 跳回起點那一格的落差，和附近一般相鄰取樣的最大落差相比。
  let usual = 0;
  for (let i = -441; i < 441; i++) usual = Math.max(usual, Math.abs(x[s + i] - x[s + i - 1]), Math.abs(x[e + i] - x[e + i - 1]));
  const a = x.subarray(s, s + 4410), b = x.subarray(e, e + 4410);
  checks['music-' + key] = {
    loopStart: entry.sound.loopStart, loopEnd: entry.sound.loopEnd,
    seamStep: +Math.abs(x[s] - x[e - 1]).toFixed(4), usualMaxStep: +usual.toFixed(4),
    rms50msBeforeDb: db(rms(x.subarray(e - 2205, e))), rms50msAfterDb: db(rms(x.subarray(s, s + 2205))),
    // 起點後和終點後 0.1 秒內容的差（相對訊號）；越低表示解碼位移時接縫仍然一致。
    repeatResidualDb: db(rms(a.map((v, i) => v - b[i])) / (rms(a) + 1e-9)),
  };
}
{
  // 白龍第四階從曲尾跳回升調段起點：兩邊各收放 4 毫秒，落差不能比附近大。
  const { entry, x } = read('music-battle-dragon'), h = Math.round(entry.sound.high * SR), e = Math.round(entry.sound.loopEnd * SR);
  checks['music-battle-dragon'].highSeam = { step: +Math.abs(x[h] - x[e - 1]).toFixed(4), before2msDb: db(rms(x.subarray(e - 88, e))), after2msDb: db(rms(x.subarray(h, h + 88))) };
}
for (const key of soundKeys) {
  const { x } = read('sfx-' + key), peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  checks['sfx-' + key] = { leadingMs: +(x.findIndex(v => Math.abs(v) > peak / 30) / SR * 1000).toFixed(1), peakDb: db(peak) };
}
{
  // 主音的音高：自相關找基頻，數值越接近 1 代表週期越清楚。
  const { x } = read('sfx-match'), part = x.subarray(0, 2205);
  let best = [0, 0];
  for (let lag = 15; lag < 400; lag++) {
    let ab = 0, aa = 0, bb = 0;
    for (let i = 0; i + lag < part.length; i++) { ab += part[i] * part[i + lag]; aa += part[i] ** 2; bb += part[i + lag] ** 2; }
    const r = ab / Math.sqrt(aa * bb);
    if (r > best[0] + .02) best = [r, lag];
  }
  checks['sfx-match'].pitchHz = Math.round(SR / best[1]); checks['sfx-match'].periodicity = +best[0].toFixed(2);
}
const recorded = JSON.parse(readFileSync(root + 'art/audio/record.json', 'utf8')).outputs;
for (const [key, check] of Object.entries(checks)) {
  if (!key.startsWith('music-')) continue;
  const { x } = read(key), s = Math.round(check.loopStart * SR), e = Math.round(check.loopEnd * SR);
  // 高低頻比例：相鄰取樣差的均方根除以訊號均方根，越大越尖。
  const tone = a => +(rms(a.map((v, i) => i ? v - a[i - 1] : 0)) / (rms(a) + 1e-9)).toFixed(3);
  const around = at => ({ beforeDb: db(rms(x.subarray(at - SR / 2, at))), afterDb: db(rms(x.subarray(at, at + SR / 2))), beforeTone: tone(x.subarray(at - SR / 2, at)), afterTone: tone(x.subarray(at, at + SR / 2)) });
  check.seamHalfSecond = { beforeDb: around(e).beforeDb, afterDb: around(s).afterDb, beforeTone: around(e).beforeTone, afterTone: around(s).afterTone };
  if (recorded[key].joins) check.joins = recorded[key].joins.map(at => ({ at, ...around(Math.round((at) * SR)) }));
  // 曲中最長的一段安靜（低於 -45 dB）。
  let longest = 0, run = 0;
  for (let i = s; i < e; i += 441) { run = db(rms(x.subarray(i, i + 441))) < -45 ? run + 10 : 0; longest = Math.max(longest, run); }
  check.longestQuietMs = longest;
}
const file = root + 'art/audio/record.json', record = JSON.parse(readFileSync(file, 'utf8'));
writeFileSync(file, JSON.stringify({ ...record, checks }, null, 2) + '\n');
console.log(checks);
