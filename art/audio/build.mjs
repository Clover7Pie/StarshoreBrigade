// 聲音素材生產線：剪輯、轉檔、量響度，寫出 src/assets/audio/<名稱>/ 和 art/audio/record.json。
//   node art/audio/build.mjs            全部重做
//   node art/audio/build.mjs --source <資料夾>   原檔放別的地方時
// 需要 ffmpeg 和 unzip。壓縮檔只讀出下面點名的音檔，不解出其他東西。
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync, mkdtempSync } from 'node:fs';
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
  return { read, pcm, temp, close: () => rmSync(temp, { recursive: true, force: true }) };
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
/**
 * 第二章之後的音樂。`intro` 只播一次；`body` 是循環段，多段時接著輪流播，響度先調到和第一段一樣。
 * `semitones` 是整段移調（速度不變）。`high` 表示最後一段另外給第四階從那裡開始播。
 */
const nene = (id, name) => [id, name + '.wav'];
const unchained = 'unchained-destiny-rock', metal8 = 'boss-battle-8-metal', metal9 = 'boss-battle-9-metal';
export const longMusic = [
  { key: 'battle-ch2', use: '第二章戰鬥音樂', title: 'Unchained Destiny',
    intro: nene(unchained, 'unchained_destiny_opening'), body: [{ ref: nene(unchained, 'unchained_destiny_loop') }, { ref: nene(unchained, 'unchained_destiny_loop'), semitones: 2 }],
    note: '循環段後面接一遍升兩個半音的版本' },
  { key: 'battle-ch3', use: '第三章戰鬥音樂', title: 'Boss Battle 8 Metal', intro: nene(metal8, 'boss_battle_8_metal_opening'),
    body: [{ ref: nene(metal8, 'boss_battle_8_metal_loop') }, { ref: ['fight-for-better-future-rockmetal', 'fight_for_better_future.wav'], optional: true }],
    note: '兩首接著輪流播' },
  { key: 'battle-dragon', use: '白龍戰音樂', title: 'Boss Battle 9 Metal', intro: nene(metal9, 'boss_battle_9_metal_opening'),
    body: [{ ref: nene(metal9, 'boss_battle_9_metal_loop') }, { ref: nene(metal9, 'boss_battle_9_metal_loop'), semitones: 2 }],
    high: true, note: '循環段後面接一遍升兩個半音的版本' },
  { key: 'battle-eclipse', use: '蝕日魔狼戰音樂', title: 'Boss Battle 6 Metal',
    body: [{ ref: ['boss-battle-6-metal', 'Boss Battle 6 Metal V2.wav'] }], bitrate: '80k' },
  { key: 'story-calm', use: '輕鬆劇情音樂', title: "Children's March Theme",
    body: [{ ref: ['childrens-march-theme', 'childrens_march_theme.zip', "Children's March Theme.wav"] }] },
  { key: 'story-somber', use: '沉重劇情音樂', title: 'At the End of Hope',
    intro: ['at-the-end-of-hope', 'at_the_end_of_hope_intro.wav'], body: [{ ref: ['at-the-end-of-hope', 'at_the_end_of_hope_loop.wav'] }] },
  // 整首 30 秒，取最高潮到尾聲那一段。
  { key: 'summon', use: '召喚演出音樂', title: "Hero's Reprise", body: [{ ref: ['heros-reprise', 'hero_reprise_0.wav'] }], cut: [12, 26.9], once: true },
  { key: 'ending', use: '結局與製作名單音樂', title: 'Ending Scene', body: [{ ref: ['ending-scene', 'Ending Scene V3.wav'] }], cut: [0, 105.9] },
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

const beasts = ['80-cc0-creature-sfx', '80-CC0-creature-SFX_0.zip'], beasts2 = ['80-cc0-creture-sfx-2', '80-CC0-creature-sfx-2.zip'];
const ice = ['ice-spells', 'icespells.zip'], deep = ['cc0-deep-monster-roar', 'monster_roar.wav'];
const books = ['50-rpg-sound-effects', 'RPGsounds_Kenney.zip'], swish = ['swishes-sound-pack', 'swishes.zip'];
/** 首領與演出的素材。同一個檔案靠音高、疊加、長短組出不同首領（見 score.ts）。 */
effects.push(...[
  ['roar', '首領低吼', [deep], -11, 2.2],
  ['beast', '首領吼叫', [[...beasts2, 'roar_05.ogg']], -12],
  ['howl', '狼嚎', [[...beasts, 'howl.ogg']], -13, undefined, 1.6],
  ['growl', '低鳴', [[...beasts2, 'grunt_07.ogg']], -13],
  ['screech', '尖鳴', [[...beasts, 'scream_01.ogg']], -15],
  ['chitter', '節肢摩擦聲', [[...beasts2, 'bug_07.ogg'], [...beasts2, 'bug_12.ogg', -4]], -15],
  ['stomp', '重踏', [[...beasts2, 'stomp_01.ogg']], -11],
  ['splash', '水花', [[...misc, 'splash_01.ogg'], [...misc, 'splash_02.ogg', -3]], -13],
  ['rock', '岩石', [[...rpg, 'stones_03.ogg']], -13],
  ['wood', '樹木', [[...rpg, 'wood_04.ogg'], [...rpg, 'item_wood_01.ogg', -3]], -14],
  ['fire', '火焰', [[...rpg, 'spell_fire_05.ogg']], -13, 1.2],
  ['blast', '爆裂', [[...misc, 'explosion.ogg'], [...rpg, 'stones_03.ogg', -9]], -11, undefined, 1.8],
  ['freeze', '結冰', [[...ice, 'ice.wav']], -14],
  ['blizzard', '暴風雪', [[...ice, 'coldsnap.wav']], -14, 1.8],
  ['shatter', '碎裂', [[...misc, 'glass_05.ogg']], -16],
  ['sand', '飛沙', [[...misc, 'noise_01.ogg'], [...misc, 'noise_02.ogg', -3]], -18],
  ['thunder', '雷擊', [[...misc, 'explosion.ogg'], [...misc, 'noise_02.ogg', -8], [...rpg, 'stones_01.ogg', -8]], -11],
  ['silk', '蛛絲', [[...swish, 'swish-2.wav'], [...books, 'creak2.ogg', -8]], -16],
  ['wind', '風刃', [[...swish, 'swish-9.wav']], -14, undefined, 3],
  ['gong', '黑日鐘聲', [[...misc, 'gong_02.ogg']], -13, 1.4],
  ['ice-shield', '冰盾', [[...ice, 'ice.wav'], [...misc, 'glass_03.ogg', -6]], -13],
  ['ice-counter', '冰晶反擊', [[...misc, 'glass_05.ogg'], [...ice, 'coldsnap.wav', -4]], -12, .9],
  ['summon-omen', '召喚預兆', [[...misc, 'bell_02.ogg'], [...rpg, 'spell_02.ogg', -6]], -15, 1.5],
  ['summon-burst', '召喚爆發', [[...misc, 'explosion.ogg'], [...misc, 'bell_03.ogg', -4]], -11, 1.3],
  ['summon-appear', '召喚現身', [[...interfaceZip, 'confirmation_003.ogg'], [...misc, 'glass_04.ogg', -6]], -14],
  ['map-light', '地圖亮起', [[...interfaceZip, 'maximize_006.ogg'], [...interfaceZip, 'glass_004.ogg', -4]], -15],
  ['page', '翻頁', [[...books, 'bookFlip2.ogg']], -17],
].map(([key, use, parts, level, max, stretch]) => ({ key, use, parts, level, max, stretch, firm: true })));

/** 剪掉頭尾、混合、限長、淡出、峰值拉到 -1.5 dBFS。 */
export function effect(reader, { parts, max, stretch = 1, firm, level }) {
  const layers = parts.map(part => {
    const gain = typeof part.at(-1) === 'number' ? part.at(-1) : 0;
    const [track] = reader.read(typeof part.at(-1) === 'number' ? part.slice(0, -1) : part, 1);
    const top = peakOf([track]);
    // 起音前的空白：低於峰值 -36 dB 的部分，只留 1 毫秒。
    const start = Math.max(0, track.findIndex(v => Math.abs(v) > top * linear(-36)) - SR / 1000 | 0);
    let end = track.length - 1;
    while (end > start && Math.abs(track[end]) < top * linear(-46)) end--;
    const cut = track.slice(start, end + 1).map(v => v / top * linear(gain));
    // 放慢＝拉長又壓低，短促的素材才像風、像嚎叫。
    return stretch === 1 ? cut : Float32Array.from({ length: Math.floor((cut.length - 1) * stretch) }, (_, i) => {
      const at = i / stretch, k = Math.floor(at);
      return cut[k] + (cut[k + 1] - cut[k]) * (at - k);
    });
  });
  const length = Math.min(Math.max(...layers.map(layer => layer.length)), max ? Math.round(max * SR) : Infinity);
  const out = new Float32Array(length);
  for (const layer of layers) for (let i = 0; i < Math.min(length, layer.length); i++) out[i] += layer[i];
  const fade = Math.min(length, Math.round((max ? .08 : .008) * SR)), scale = linear(-1.5) / peakOf([out]);
  for (let i = 0; i < length; i++) out[i] *= scale * Math.min(1, (length - i) / fade);
  // 尖峰高、平均小的素材（結冰、碎石）光調播放音量會爆音，改在檔案裡放大並把尖峰壓圓。
  if (firm) for (let pass = 0; pass < 3; pass++) {
    const boost = linear(level) / loudest(out);
    if (boost <= linear(1)) break;
    for (let i = 0; i < length; i++) {
      const v = out[i] * boost, a = Math.abs(v);
      out[i] = a <= .6 ? v : Math.sign(v) * (.6 + .24 * Math.tanh((a - .6) / .24));
    }
  }
  return out;
}

/** 原檔下載到了就回傳檔名。 */
function find(source, [id, name]) {
  const folder = join(source, id);
  return existsSync(join(folder, name)) ? name : undefined;
}

/** 剪掉頭尾的空白（低於 -50 dBFS），只用在要和別首接在一起的整首曲子。 */
function trim(tracks) {
  const loud = i => tracks.some(t => Math.abs(t[i]) > .003);
  let a = 0, b = tracks[0].length;
  while (a < b && !loud(a)) a++;
  while (b > a && !loud(b - 1)) b--;
  return tracks.map(t => t.slice(a, b));
}

/** 移調但不變速。前後各墊一遍再取中間，接頭才不會有處理的痕跡。 */
function transpose(reader, tracks, semitones) {
  const n = tracks[0].length, input = join(reader.temp, 'shift-in.wav'), output = join(reader.temp, 'shift-out.wav');
  write(tracks.map(t => { const all = new Float32Array(n * 3); for (let i = 0; i < 3; i++) all.set(t, n * i); return all; }), input, ['-c:a', 'pcm_f32le']);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', input, '-af', `rubberband=pitch=${2 ** (semitones / 12)}:transients=crisp`, '-c:a', 'pcm_f32le', output]);
  return reader.pcm(output, 2).map(t => t.slice(n, n * 2));
}

function assemble(reader, source, { intro, body, cut }) {
  const present = body.filter(part => find(source, part.ref) || !part.optional);
  const load = ([id, name, member]) => {
    const file = find(source, [id, name]);
    if (!file) throw Error(`缺原檔 ${id}/${name}`);
    return { tracks: reader.read(member ? [id, file, member] : [id, file], 2), name: member ?? file };
  };
  const loudness = tracks => { const file = join(reader.temp, 'level.wav'); write(tracks, file, ['-c:a', 'pcm_f32le']); return lufs(file).integrated; };
  let base;
  const pieces = present.map(({ ref, semitones }) => {
    let { tracks, name } = load(ref);
    if (present.length > 1) tracks = trim(tracks);
    if (semitones) tracks = transpose(reader, tracks, semitones);
    const own = loudness(tracks);
    base ??= own;
    const scale = linear(base - own);
    return { tracks: tracks.map(t => t.map(v => v * scale)), name };
  });
  // 前奏和第一段是同一首，原本的音量差就是作者要的。
  if (intro) pieces.unshift(load(intro));
  if (cut) pieces[0].tracks = pieces[0].tracks.map(t => t.slice(Math.round(cut[0] * SR), Math.round(cut[1] * SR)));
  const total = pieces.reduce((sum, piece) => sum + piece.tracks[0].length, 0), edge = Math.round(.004 * SR);
  const tracks = [0, 1].map(c => {
    const all = new Float32Array(total);
    let at = 0;
    pieces.forEach((piece, n) => {
      all.set(piece.tracks[c], at);
      // 換到不同素材的接點，兩邊各收放 4 毫秒，免得喀一聲；前奏接第一段是作者切好的，不動。
      if (n && !(intro && n === 1)) for (let i = 0; i < edge; i++) { all[at - 1 - i] *= i / edge; all[at + i] *= i / edge; }
      at += piece.tracks[0].length;
    });
    return all;
  });
  const ids = [...new Set([...intro ? [intro[0]] : [], ...present.map(part => part.ref[0])])];
  return { tracks, ids, used: pieces.map(piece => piece.name), parts: pieces.map(piece => piece.tracks[0].length / SR) };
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
    for (const track of longMusic) {
      const key = 'music-' + track.key, file = join(folder(key), 'full.mp3');
      const { tracks, parts, used, ids } = assemble(reader, source, track);
      const length = tracks[0].length / SR, from = track.intro ? parts[0] : 0;
      let out = tracks, loop = {};
      // 來源常貼著滿刻度，轉 MP3 前先留一點餘裕。
      const top = peakOf(out);
      if (top > .84) out = out.map(t => t.map(v => v * .84 / top));
      if (!track.once) {
        out = loopable(out, from, length);
        const at = v => Math.round((Math.round(v * SR) + Math.round(margin * SR)) / SR * 1e6) / 1e6;
        loop = { loopStart: at(from), loopEnd: at(length), ...track.high && used.length > 1 ? { high: at(length - parts.at(-1)) } : {} };
      } else {
        const fade = Math.round(.6 * SR);
        out = out.map(t => t.map((v, i) => v * Math.min(1, i / (.02 * SR), (t.length - i) / fade)));
      }
      write(out, file, ['-c:a', 'libmp3lame', '-b:a', track.bitrate ?? '96k']);
      let measured = lufs(file);
      const lift = musicTarget(track.key) - measured.integrated;
      if (measured.truePeak + lift > -1) {
        write(out, file, ['-af', `volume=${lift}dB,alimiter=limit=0.84:level=false`, '-c:a', 'libmp3lame', '-b:a', track.bitrate ?? '96k']);
        measured = lufs(file);
      }
      const gainDb = Math.round((musicTarget(track.key) - measured.integrated) * 10) / 10;
      register(key, { use: track.use, file: 'full.mp3', title: track.title, ids, note: track.note,
        sound: { gainDb, loop: !track.once, ...loop } });
      const joins = parts.slice(0, -1).map((_, i) => round(parts.slice(0, i + 1).reduce((a, b) => a + b, 0))).slice(track.intro ? 1 : 0);
      record.outputs[key] = { ...joins.length ? { joins } : {}, from: used, seconds: round(length), bytes: statSync(file).size, lufs: measured.integrated, truePeak: measured.truePeak, gainDb, ...loop };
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
