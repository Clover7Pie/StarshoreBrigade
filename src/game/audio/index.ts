// 遊戲其他部分只從這裡拿聲音：`audio.music('port')`、`audio.play('match', { chain: 3 })`。
import { createAudio } from './engine';
import { clips } from './library';

export { battleMusic, type CueSound, cueSounds } from './cues';
export { bossSounds, type Note, storyMusic } from './score';
export { audioCredits } from './library';
export type { MusicName, SoundName } from './names';
export type { AudioSettings } from './settings';

// 單元測試沒有網頁，只是載入這個檔案不能出錯。
const web = typeof document !== 'undefined';

/** 整個遊戲共用一套。匯入時就開始聽玩家的第一次操作。 */
export const audio = createAudio({
  clips,
  context: () => new AudioContext(),
  load: async url => {
    const response = await fetch(url);
    if (!response.ok) throw Error('聲音沒載到：' + url);
    return response.arrayBuffer();
  },
  disk: () => localStorage,
  input: web ? window : new EventTarget(),
  page: web ? document : Object.assign(new EventTarget(), { visibilityState: 'hidden' }),
  later: (run, ms) => { setTimeout(run, ms); },
});
