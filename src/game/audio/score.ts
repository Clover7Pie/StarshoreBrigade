// 首領與劇情要放什麼聲音。純函式：畫面端照回傳的清單呼叫 `audio.play(sound.name, sound)`。
import type { BossId } from '../../hunt/roster';
import type { MusicName, SoundName } from './names';

export interface Note {
  readonly name: SoundName;
  /** 音高與速度，小於 1 更低沉、更長。 */
  readonly rate?: number;
  /** 晚幾秒出聲。 */
  readonly delay?: number;
  /** 相對音量。 */
  readonly level?: number;
}

const n = (name: SoundName, rate = 1, delay = 0, level = 1): Note => ({ name, rate, delay, level });

interface Voice {
  /** 登場落地。 */
  readonly land: readonly Note[];
  /** 登場示威。 */
  readonly roar: readonly Note[];
  /** 四招，越後面越重。 */
  readonly moves: readonly [readonly Note[], readonly Note[], readonly Note[], readonly Note[]];
}

const bosses: Record<BossId, Voice> = {
  crab: {
    land: [n('stomp'), n('splash', 1, .02)], roar: [n('chitter', .6), n('beast', 1.15, .15, .7)],
    moves: [
      [n('chitter', .9), n('rock', 1.5, .12, .7)],
      [n('splash', .85), n('splash', 1, .2, .7)],
      [n('splash', .7), n('wind', .6, .1), n('chitter', .7, .25, .6)],
      [n('splash', .6), n('splash', .75, .18), n('blast', .8, .3, .7), n('beast', .9, .1, .6)],
    ],
  },
  stone: {
    land: [n('stomp', .7), n('rock', .7, .03)], roar: [n('growl', .65), n('roar', .85, .1)],
    moves: [
      [n('rock', 1.1), n('stomp', .9, .15)],
      [n('rock', .85), n('stomp', .75, .18), n('growl', .8)],
      [n('rock', .7), n('rock', .9, .22), n('stomp', .65, .1)],
      [n('roar', .7), n('rock', .55, .15), n('blast', .55, .4), n('stomp', .55, .45)],
    ],
  },
  forest: {
    land: [n('stomp', .9), n('wood', .8, .05)], roar: [n('howl', .6), n('wood', .65, .2, .7)],
    moves: [
      [n('wood', 1.3), n('wind', 1.2, .08, .6)],
      [n('wood', 1), n('wood', .8, .2), n('silk', .7, .1, .6)],
      [n('howl', .65), n('wood', .6, .15), n('rock', .9, .3, .7)],
      [n('howl', .55), n('wood', .55, .2), n('wind', .6, .1), n('summon-omen', 1, .4, .8)],
    ],
  },
  lava: {
    land: [n('stomp', .85), n('fire', .8, .05)], roar: [n('beast', .75), n('fire', .7, .2)],
    moves: [
      [n('fire', 1.3), n('growl', 1.2, 0, .7)],
      [n('fire', .9), n('beast', .9, .05, .8)],
      [n('blast', .75), n('fire', .8, .15), n('rock', .8, .3, .7)],
      [n('roar', .9), n('blast', .6, .35), n('fire', .6, .4), n('blast', .8, .6)],
    ],
  },
  frost: {
    land: [n('stomp', 1.2, 0, .7), n('freeze', .9, .05)], roar: [n('howl', 1.5), n('blizzard', 1.1, .15, .7)],
    moves: [
      [n('freeze', 1.2), n('growl', 1.6, 0, .6)],
      [n('freeze', .95), n('shatter', .9, .25)],
      [n('blizzard'), n('wind', .8, .1), n('freeze', .8, .4)],
      [n('howl', 1.3), n('blizzard', .75, .15), n('freeze', .65, .5), n('shatter', .7, .75)],
    ],
  },
  sand: {
    land: [n('stomp', .9), n('sand', .6, .03)], roar: [n('chitter', .45), n('screech', .6, .15, .8)],
    moves: [
      [n('sand', 1), n('chitter', 1, .1, .7)],
      [n('sand', .7), n('sand', .55, .25), n('chitter', .8, 0, .7)],
      [n('wind', .55), n('sand', .6, .05), n('sand', .5, .3), n('screech', .7, .2, .6)],
      [n('screech', .55), n('sand', .4, .2), n('rock', .6, .3), n('blast', .55, .5, .8)],
    ],
  },
  thunder: {
    land: [n('wind', .7), n('thunder', 1.1, .1)], roar: [n('screech', 1.1), n('thunder', .9, .2, .8)],
    moves: [
      [n('wind', 1.3), n('screech', 1.3, .05, .6)],
      [n('thunder', 1.2), n('wind', .8, .05, .7)],
      [n('thunder', 1), n('thunder', 1.15, .22), n('thunder', .85, .44)],
      [n('screech', .85), n('thunder', .65, .3), n('thunder', 1.1, .55), n('blast', .6, .6, .8)],
    ],
  },
  silk: {
    land: [n('stomp', 1.15, 0, .8), n('silk', .8, .05)], roar: [n('chitter', .7), n('screech', .8, .15, .7)],
    moves: [
      [n('silk', 1.2), n('chitter', 1.2, .12, .6)],
      [n('silk', 1), n('silk', 1.15, .15), n('chitter', 1, .25, .6)],
      [n('silk', .75), n('screech', 1, .1, .6), n('silk', .9, .3)],
      [n('screech', .65), n('silk', .6, .2), n('silk', .8, .4), n('chitter', .55, .5), n('gong', 1.4, .2, .5)],
    ],
  },
  dragon: {
    land: [n('stomp', .65), n('wind', .55, 0)], roar: [n('roar', 1.15), n('screech', .65, .1, .6)],
    moves: [
      [n('wind', .9), n('wind', 1.1, .18)],
      [n('roar', 1.3, 0, .8), n('blizzard', .9, .15), n('freeze', .8, .45)],
      [n('roar', .95), n('gong', 1.1, .2)],
      [n('roar', .75), n('gong', .7, .2), n('screech', .5, .15, .6), n('blast', .55, .7)],
    ],
  },
  eclipse: {
    land: [n('stomp', .7), n('gong', .7, .05)], roar: [n('howl', .85), n('roar', .9, .35, .8)],
    moves: [
      [n('growl', .8), n('fire', .55, .1, .6)],
      [n('howl', 1), n('gong', 1.2, .25, .7)],
      [n('gong', .65), n('fire', .5, .15), n('howl', .75, .3)],
      [n('howl', .65), n('gong', .5, .2), n('roar', .7, .35), n('blast', .5, .8)],
    ],
  },
};

/** 首領某個時刻要發的聲音。`moment` 是登場落地、登場示威，或第幾招（0～3，等於 `attack.form`）。 */
export function bossSounds(boss: BossId, moment: 'land' | 'roar' | number): readonly Note[] {
  const voice = bosses[boss];
  if (moment === 'land' || moment === 'roar') return voice[moment];
  return voice.moves[Math.min(3, Math.max(0, Math.floor(moment)))]!;
}

/** 氣氛沉重的劇情事件：夜月說出故鄉的事，以及最後兩戰。 */
const somber = new Set(['chapter:3', 'before:dragon', 'after:dragon', 'before:eclipse', 'after:eclipse']);

/** 劇情事件（`before:crab`、`chapter:2`、`ending`…）放哪首音樂。沒列到的都是輕鬆。 */
export const storyMusic = (event: string): MusicName =>
  event === 'ending' ? 'ending' : somber.has(event) ? 'story-somber' : 'story-calm';
