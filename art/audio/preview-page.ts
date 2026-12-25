// 試聽頁的程式：直接用遊戲的播放引擎和首領聲音表，聽到的就是遊戲裡的。
// 由 art/audio/preview.mjs 打包進單一 HTML，音檔以 data 網址內嵌。
import { type Clip, createAudio } from '../../src/game/audio/engine';
import type { MusicName, SoundName } from '../../src/game/audio/names';
import { bossSounds, type Note } from '../../src/game/audio/score';
import { bossIds, bosses } from '../../src/hunt/roster';

declare const clips: Record<string, Clip>;
/** 曲子裡換段的時間點（秒）。 */
declare const joins: Record<string, number[]>;

// 「從接點前 5 秒播」用的副本：同一個檔案，只是起播位置不同。
const jumps: [string, string, number][] = [];
for (const [key, clip] of Object.entries(clips)) {
  if (!key.startsWith('music-')) continue;
  if (clip.loop) jumps.push([key, '聽重播接點', clip.loopEnd! - 5]);
  (joins[key] ?? []).forEach((at, i) => jumps.push([key, `聽換段 ${i + 1}`, at - 5]));
}
const all: Record<string, Clip> = { ...clips };
jumps.forEach(([key, , from], i) => { all[`${key}~${i}`] = { ...clips[key]!, from }; });

const audio = createAudio({
  clips: all,
  context: () => new AudioContext(),
  load: async url => Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), char => char.charCodeAt(0)).buffer,
  disk: () => localStorage,
  input: window,
  page: document,
  later: (run, ms) => { setTimeout(run, ms); },
});
Object.assign(window, { preview: audio });
const find = <T extends Element>(selector: string) => [...document.querySelectorAll<T>(selector)];
const now = document.querySelector<HTMLElement>('#now')!;
const button = (label: string, run: () => void) => {
  const el = document.createElement('button');
  el.textContent = label;
  el.onclick = run;
  return el;
};

function play(name: string, label: string, from?: Element) {
  audio.music((name || null) as MusicName | null);
  for (const other of find('button[aria-pressed]')) other.setAttribute('aria-pressed', 'false');
  from?.setAttribute('aria-pressed', 'true');
  now.textContent = name ? '播放中：' + label : '音樂已停';
}

for (const row of find<HTMLElement>('[data-track]')) {
  const name = row.dataset.track!, label = row.dataset.label!, key = 'music-' + name;
  const add = (text: string, id: string) => {
    const el = button(text, () => play(id, `${label}（${text}）`, el));
    el.setAttribute('aria-pressed', 'false');
    el.dataset.play = id;
    row.append(el);
  };
  add('從頭播', name);
  jumps.forEach(([of, text], i) => { if (of === key) add(text, `${name}~${i}`); });
}
document.querySelector('#stop')!.append(button('停止音樂', () => play('', '')));

const sound = (name: SoundName) => audio.play(name);
const notes = (list: readonly Note[]) => { for (const note of list) audio.play(note.name, note); };
const bossList = document.querySelector('#bosses')!;
for (const id of bossIds) {
  const boss = bosses[id], title = document.createElement('h3'), row = document.createElement('div');
  title.textContent = boss.name;
  row.className = 'row';
  row.append(button('登場', () => { notes(bossSounds(id, 'land')); setTimeout(() => notes(bossSounds(id, 'roar')), 700); now.textContent = boss.name + '：登場'; }));
  boss.moves.forEach((move, i) => row.append(button(`第 ${i + 1} 階　${move.title}`, () => { notes(bossSounds(id, i)); now.textContent = `${boss.name}：${move.title}`; })));
  bossList.append(title, row);
}
for (const el of find<HTMLButtonElement>('[data-sound]')) el.onclick = () => sound(el.dataset.sound as SoundName);
document.querySelector<HTMLButtonElement>('#summon')!.onclick = () => {
  sound('summon-omen');
  setTimeout(() => { sound('summon-burst'); play('summon', '召喚演出'); }, 1300);
  setTimeout(() => sound('summon-appear'), 3000);
};
for (const slider of find<HTMLInputElement>('input[data-volume]')) {
  const kind = slider.dataset.volume as 'music' | 'sfx';
  slider.value = String(audio.settings[kind]);
  slider.oninput = () => audio.setVolume(kind, Number(slider.value));
}
const mute = document.querySelector<HTMLButtonElement>('#mute')!;
audio.onChange(settings => { mute.textContent = settings.muted ? '取消靜音' : '靜音'; });
mute.onclick = () => audio.toggleMute();
mute.textContent = audio.settings.muted ? '取消靜音' : '靜音';
