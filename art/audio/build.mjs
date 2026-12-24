// 聲音素材生產線：剪輯、轉檔、量響度，寫出 src/assets/audio/<名稱>/ 和 art/audio/record.json。
//   node art/audio/build.mjs            全部重做
//   node art/audio/build.mjs --source <資料夾>   原檔放別的地方時
// 需要 ffmpeg 和 unzip。壓縮檔只讀出下面點名的音檔，不解出其他東西。
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sources } from './sources.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const main = () => dirname(resolve(root, execFileSync('git', ['-C', root, 'rev-parse', '--git-common-dir']).toString().trim()));
export const SR = 44100;

export function createReader(source) {
  const temp = mkdtempSync(join(tmpdir(), 'starshore-audio-'));
  const pcm = (file, channels) => {
    const data = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', String(channels), '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 29 });
    const all = new Float32Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.length));
    return Array.from({ length: channels }, (_, c) => all.filter((_, i) => i % channels === c));
  };
  /** `ref` 是 [來源代號, 檔名] 或 [來源代號, 壓縮檔, 裡面的檔名]。 */
  const read = ([id, name, member], channels) => {
    let file = join(source, id, name);
    if (member) {
      const entry = execFileSync('unzip', ['-Z1', file]).toString().split(/\r?\n/)
        .find(path => !path.startsWith('__MACOSX') && (path === member || path.endsWith('/' + member)));
      if (!entry) throw Error(`${name} 裡沒有 ${member}`);
      file = join(temp, member);
      writeFileSync(file, execFileSync('unzip', ['-p', join(source, id, name), entry], { maxBuffer: 1 << 28 }));
    }
    return pcm(file, channels);
  };
  return { read, temp, close: () => rmSync(temp, { recursive: true, force: true }) };
}

const db = value => 20 * Math.log10(value + 1e-12);
const linear = value => 10 ** (value / 20);
export const peakOf = tracks => tracks.reduce((top, track) => track.reduce((max, v) => Math.max(max, Math.abs(v)), top), 0);
/** 50 毫秒窗的最大均方根：短音效的響度看這個，整段平均沒有意義。 */
const loudest = track => {
  let best = 0;
  for (let i = 0; i < track.length; i += SR / 100) {
    let sum = 0, n = 0;
    for (let j = Math.floor(i); j < Math.min(track.length, i + SR / 20); j++, n++) sum += track[j] ** 2;
    best = Math.max(best, Math.sqrt(sum / (SR / 20)));
  }
  return best;
};

export function write(tracks, file, codec) {
  const channels = tracks.length, length = tracks[0].length, all = new Float32Array(length * channels);
  for (let c = 0; c < channels; c++) for (let i = 0; i < length; i++) all[i * channels + c] = tracks[c][i];
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ac', String(channels), '-ar', String(SR), '-i', '-', ...codec, '-map_metadata', '-1', file],
    { input: Buffer.from(all.buffer), maxBuffer: 1 << 29 });
}

export function lufs(file) {
  const report = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 }).stderr;
  const summary = report.slice(report.lastIndexOf('Summary:'));
  return { integrated: Number(/I:\s+(-?[\d.]+) LUFS/.exec(summary)[1]), truePeak: Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(summary)[1]) };
}

// ── 音樂 ──
/** 循環前後各留的緩衝秒數。MP3 解碼的頭尾位移會讓起訖一起平移，接縫內容仍然相同。 */
const margin = .25;

/** 把 [0, end) 接上循環段開頭的一小截；`from` 是循環起點（秒），`to` 是終點。 */
export function loopable(tracks, from, to) {
  const s = Math.round(from * SR), e = Math.round(to * SR), extra = Math.round(margin * 2 * SR);
  return tracks.map(track => {
    const out = new Float32Array(e + extra);
    out.set(track.subarray(0, e));
    // 有前奏時，終點前 10 毫秒漸漸換成起點前的聲音，接回去不會跳一下。
    const fade = Math.min(s, Math.round(.01 * SR));
    for (let i = 0; i < fade; i++) { const t = (i + 1) / fade; out[e - fade + i] = out[e - fade + i] * (1 - t) + track[s - fade + i] * t; }
    out.set(track.subarray(s, s + extra), e);
    return out;
  });
}

export const music = [
  { key: 'title', use: '標題音樂', ref: ['ocean-music-pack', '01_exploring_the_ocean.wav'], title: 'Exploring the Ocean', loop: [0] },
  { key: 'port', use: '港口音樂', ref: ['quaint-town', 'Quaint Town - LOOPABLE.wav'], title: 'Quaint Town', loop: [0] },
  { key: 'battle', use: '戰鬥音樂', ref: ['jrpg-epic-rock-battle-theme-1', 'jrpg_battle_full_0.mp3'], title: 'JRPG Epic Rock Battle Theme #1',
    loop: [1.623946], note: '檔案含前奏，循環起點在前奏之後' },
  // 168 拍，120 小節剛好 171.4286 秒；前面 29 毫秒是原檔的 MP3 空白。
  { key: 'battle-phase4', use: '第四階戰鬥音樂', ref: ['boss-battle-theme', 'CleytonRX - Battle RPG Theme_1.mp3'], title: 'Boss Battle Theme',
    cut: [.029, 171.457], loop: [0], note: '照小節長度剪掉頭尾空白' },
  { key: 'victory', use: '勝利短曲', ref: ['victory-fanfare-short', 'Heavy_ConceptB.wav'], title: 'Victory Fanfare Short',
    cut: [.128, 11.84], note: '剪掉開頭空白' },
];
/** 音樂整體響度（LUFS）。勝利短曲稍大一點。 */
const musicTarget = key => key === 'victory' ? -16 : -18;

// ── 音效 ──
const interfaceZip = ['interface-sounds', 'kenney_interfaceSounds.zip'], rpg = ['80-cc0-rpg-sfx', '80-CC0-RPG-SFX_0.zip'];
const misc = ['100-cc0-sfx', '100-CC0-SFX_0.zip'];
/** `level` 是播放時 50 毫秒窗均方根的目標（dBFS）；`wav` 給要立刻回饋的短音，避開 MP3 開頭的空白。 */
export const effects = [
  { key: 'select', use: '選牌', parts: [[...interfaceZip, 'select_007.ogg']], level: -18, wav: true },
  { key: 'match', use: '配對與連數主音', parts: [[...interfaceZip, 'pluck_002.ogg']], level: -15, wav: true },
  { key: 'sparkle', use: '三連起的亮音', parts: [[...interfaceZip, 'glass_001.ogg']], level: -17, wav: true },
  { key: 'button', use: '按鈕', parts: [[...interfaceZip, 'select_001.ogg']], level: -19, wav: true },
  { key: 'bell', use: '五連起的鐘聲', parts: [[...misc, 'bell_01.ogg']], level: -16, max: .9 },
  { key: 'slash', use: '揮劍', parts: [['swishes-sound-pack', 'swishes.zip', 'swish-7.wav'],
    ['20-sword-sound-effects-attacks-and-clashes', 'sword_-_starninjas_1.zip', 'sword.6.ogg', -9]], level: -12, max: .45 },
  { key: 'guard', use: '守住', parts: [['20-sword-sound-effects-attacks-and-clashes', 'sword_clash_-_starninjas_0.zip', 'sword_clash.2.ogg']], level: -13, max: .55 },
  { key: 'hurt', use: '受傷', parts: [[...misc, 'hit_03.ogg']], level: -12 },
  { key: 'skill', use: '技能', parts: [[...rpg, 'spell_02.ogg']], level: -12 },
  { key: 'ward', use: '潮汐護符', parts: [[...interfaceZip, 'confirmation_002.ogg']], level: -14 },
  { key: 'aid', use: '援護', parts: [[...interfaceZip, 'confirmation_001.ogg']], level: -14 },
  { key: 'phase', use: '首領換階', parts: [[...misc, 'gong_01.ogg'], [...rpg, 'creature_roar_02.ogg', -8]], level: -11, max: 1.3 },
  { key: 'forge', use: '鍛造', parts: [[...misc, 'metal_05.ogg']], level: -13, max: .7 },
];

/** 剪掉頭尾、混合、限長、淡出、峰值拉到 -1.5 dBFS。 */
export function effect(reader, { parts, max }) {
  const layers = parts.map(part => {
    const gain = typeof part.at(-1) === 'number' ? part.at(-1) : 0;
    const [track] = reader.read(typeof part.at(-1) === 'number' ? part.slice(0, -1) : part, 1);
    const top = peakOf([track]);
    // 起音前的空白：低於峰值 -36 dB 的部分，只留 1 毫秒。
    const start = Math.max(0, track.findIndex(v => Math.abs(v) > top * linear(-36)) - SR / 1000 | 0);
    let end = track.length - 1;
    while (end > start && Math.abs(track[end]) < top * linear(-46)) end--;
    return track.slice(start, end + 1).map(v => v / top * linear(gain));
  });
  const length = Math.min(Math.max(...layers.map(layer => layer.length)), max ? Math.round(max * SR) : Infinity);
  const out = new Float32Array(length);
  for (const layer of layers) for (let i = 0; i < Math.min(length, layer.length); i++) out[i] += layer[i];
  const fade = Math.min(length, Math.round((max ? .08 : .008) * SR)), scale = linear(-1.5) / peakOf([out]);
  for (let i = 0; i < length; i++) out[i] *= scale * Math.min(1, (length - i) / fade);
  return out;
}

function register(key, { use, file, title, ids, note, sound }) {
  const used = ids.map(id => sources[id]), first = used[0];
  const changed = '經剪輯、轉檔';
  const entry = {
    id: 'audio/' + key, use, scene: 'audio', kind: 'audio', files: { full: { file } },
    source: { kind: 'external', method: `從 OpenGameArt 下載後剪輯、轉檔${note ? '；' + note : ''}`, record: 'art/audio/record.json',
      author: used.map(s => s.author).join('、'), url: first.url },
    license: { name: first.license.name, terms: first.license.terms },
    sound: { title, licenseUrl: first.license.url,
      credit: used.map(s => `${s.id === 'ocean-music-pack' ? title : s.title} — ${s.author}，${s.license.name}（${s.license.url}），${s.url}，${changed}`).join('；'),
      ...sound },
  };
  writeFileSync(join(root, 'src/assets/audio', key, 'asset.json'), JSON.stringify(entry, null, 2) + '\n');
}

function build(source) {
  const reader = createReader(source), record = { sources: Object.values(sources).map(({ id, url, author, license, files }) => ({ id, url, author, license: license.name, files })), outputs: {} };
  const folder = key => {
    const path = join(root, 'src/assets/audio', key);
    rmSync(path, { recursive: true, force: true });
    mkdirSync(path, { recursive: true });
    return path;
  };
  const round = v => Math.round(v * 1000) / 1000;
  try {
    for (const track of music) {
      const key = 'music-' + track.key, file = join(folder(key), 'full.mp3');
      let tracks = reader.read(track.ref, 2);
      if (track.cut) tracks = tracks.map(t => t.slice(Math.round(track.cut[0] * SR), Math.round(track.cut[1] * SR)));
      const seconds = tracks[0].length / SR;
      let loop = {};
      if (track.loop) {
        const from = track.loop[0];
        tracks = loopable(tracks, from, seconds);
        // 起訖要對到同一個取樣點，四捨五入到毫秒就會差十幾個取樣。
        const at = v => Math.round((Math.round(v * SR) + Math.round(margin * SR)) / SR * 1e6) / 1e6;
        loop = { loopStart: at(from), loopEnd: at(seconds) };
      }
      write(tracks, file, ['-c:a', 'libmp3lame', '-b:a', '96k']);
      const measured = lufs(file), gainDb = Math.round((musicTarget(track.key) - measured.integrated) * 10) / 10;
      register(key, { use: track.use, file: 'full.mp3', title: track.title, ids: [track.ref[0]], note: track.note,
        sound: { gainDb, loop: !!track.loop, ...loop } });
      record.outputs[key] = { from: track.ref.slice(1), seconds: round(seconds), bytes: statSync(file).size, lufs: measured.integrated, truePeak: measured.truePeak, gainDb, ...loop };
    }
    for (const item of effects) {
      const key = 'sfx-' + item.key, name = item.wav ? 'full.wav' : 'full.mp3', file = join(folder(key), name);
      const track = effect(reader, item);
      write([track], file, item.wav ? ['-c:a', 'pcm_s16le', '-fflags', '+bitexact'] : ['-c:a', 'libmp3lame', '-b:a', '80k']);
      const rms = db(loudest(track)), gainDb = Math.round((item.level - rms) * 10) / 10;
      const ids = [...new Set(item.parts.map(part => part[0]))];
      register(key, { use: '音效：' + item.use, file: name, title: ids.map(id => sources[id].title).join('＋'), ids, sound: { gainDb } });
      record.outputs[key] = { from: item.parts.map(part => part.slice(2)), seconds: round(track.length / SR), bytes: statSync(file).size,
        peakDb: round(db(peakOf([track]))), rms50Db: round(rms), gainDb, attackMs: round(track.findIndex(v => Math.abs(v) > .084) / SR * 1000) };
    }
  } finally { reader.close(); }
  writeFileSync(join(root, 'art/audio/record.json'), JSON.stringify(record, null, 2) + '\n');
  const total = prefix => Object.entries(record.outputs).filter(([key]) => key.startsWith(prefix)).reduce((sum, [, o]) => sum + o.bytes, 0);
  console.table(record.outputs, ['seconds', 'bytes', 'lufs', 'truePeak', 'rms50Db', 'gainDb', 'attackMs']);
  console.log('音樂', total('music-'), '位元組；音效', total('sfx-'), '位元組');
}

export const sourceDir = () => {
  const i = process.argv.indexOf('--source');
  return resolve(i < 0 ? join(main(), '.scratch/anime-overhaul/art-src/audio') : process.argv[i + 1]);
};
if (import.meta.url === pathToFileURL(process.argv[1]).href) build(sourceDir());
