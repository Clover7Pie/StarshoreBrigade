// 試聽頁的程式：直接用遊戲的播放引擎，聽到的交接、循環、音量和連數疊層就是遊戲裡的。
// 由 art/audio/preview.mjs 打包進單一 HTML，音檔以 data 網址內嵌。
import { type Clip, createAudio } from '../../src/game/audio/engine';
import type { MusicName, SoundName } from '../../src/game/audio/names';

declare const clips: Record<string, Clip>;

const audio = createAudio({
  clips,
  context: () => new AudioContext(),
  load: async url => Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), char => char.charCodeAt(0)).buffer,
  disk: () => localStorage,
  input: window,
  page: document,
  later: (run, ms) => { setTimeout(run, ms); },
});
const find = <T extends Element>(selector: string) => [...document.querySelectorAll<T>(selector)];
const now = document.querySelector<HTMLElement>('#now')!;

for (const button of find<HTMLButtonElement>('[data-music]')) button.onclick = () => {
  const name = button.dataset.music!;
  audio.music((name || null) as MusicName | null);
  for (const other of find('[data-music]')) other.setAttribute('aria-pressed', String(other === button && !!name));
  now.textContent = name ? '播放中：' + button.textContent : '音樂已停';
};
for (const button of find<HTMLButtonElement>('[data-sound]')) button.onclick = () =>
  audio.play(button.dataset.sound as SoundName, { chain: Number(button.dataset.chain ?? 1) });
document.querySelector<HTMLButtonElement>('#combo')!.onclick = () => {
  for (let chain = 1; chain <= 8; chain++) setTimeout(() => {
    audio.play('match', { chain });
    now.textContent = chain + ' 連';
  }, (chain - 1) * 550);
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
