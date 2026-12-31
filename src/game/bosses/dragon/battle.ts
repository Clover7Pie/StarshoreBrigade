import type { BattleState } from '../../core/state';
import type { BossBattleDef } from '../battle';

/** 這一波要不要破月：滿月、月蝕兩種咆哮才要。 */
const roaring = ({ attack }: BattleState) => attack.id === 'moon';
const broken = ({ brokenBy }: BattleState) => brokenBy !== '';

/** 白龍：滿月和月蝕那兩階，兩個人各打出 4 連或追擊才能打碎月亮，沒破就砸下來。誰打中、破了沒都讀核心的 `moonHits` 和 `brokenBy`。 */
export default {
  set: 'dragon', tall: 4.15,
  strikes: {
    dragon1: { action: 'sweep', wind: 480, swing: 180 },
    dragon2: { action: 'breath', wind: 600, swing: 220 },
    dragon3: { action: 'fullmoon', wind: 760, swing: 240 },
    dragon4: { action: 'eclipse', wind: 900, swing: 260 },
  },
  shell: ['#fff6df', '#b98a4a'], core: ['#fffdf2', '#ffd98a', '#8a5a3a'], card: 'bosses/dragon-card',
  mechanic: {
    progress(state) {
      if (!roaring(state)) return null;
      const { rows, moonHits } = state, done = broken(state), need = Math.min(2, rows.length), left = need - moonHits.length;
      return { icon: 'moon', done, text: done ? '破月！' : `${rows.length < 2 ? '' : left > 1 ? '兩人各' : '再一人'} 4 連或追擊`.trim(),
        // 要幾個人就幾格，打中的人依序填進去
        parts: Array.from({ length: need }, (_, i) => ({ kind: 'slot', seat: moonHits[i] ?? null })), brief: done ? { text: '破月！' } : { text: '4 連', icon: 'chase' } };
    },
    moon: {
      icon: 'moon', crack: { shout: '月亮裂了！', tag: '裂月' }, shatter: { shout: '破月！', tag: '破月' }, light: ['#fffbe6', '#ffd98a', '#7a4a2a'],
      sounds: {
        crack: [{ name: 'ice-counter', rate: .9 }, { name: 'rock', rate: 1.4, level: .6 }],
        shatter: [{ name: 'ice-counter', rate: .7 }, { name: 'blast', rate: .85, level: .8 }, { name: 'gong', rate: 1.4, delay: .05, level: .8 }],
        crash: [{ name: 'stomp', rate: .65 }, { name: 'blast', rate: .6, level: .9 }, { name: 'rock', rate: .7, delay: .08 }],
      },
    },
    tips: [
      { id: 'moon', when: state => roaring(state) && !broken(state) && !state.moonHits.length, say: {
        chidori: '月亮！打 4 連或追擊敲裂它！', homura: '4 連或追擊，把月亮敲碎！', yukino: '4 連或追擊，能打裂月亮。', yozuki: '4 連或追擊……月亮會裂。',
      } },
      { id: 'crack', when: state => roaring(state) && !broken(state) && state.moonHits.length > 0, say: {
        chidori: '裂了！再一個人就能打碎！', homura: '裂一半了！換一個人補上！', yukino: '裂了一半，還差一個人。', yozuki: '裂了……再來一個人。',
      } },
      // 第四形態混進第五種牌。配法和其他牌一樣，一樣能打月亮。
      { id: 'dragon-card', when: ({ attack: { form }, rows }, seat) => form === 3 && rows[seat]!.hand.some(({ color }) => color === 4), say: {
        chidori: '混進星牌了！一樣兩張就能配！', homura: '多了星牌，一樣能配！', yukino: '混進星牌了，照樣能配對。', yozuki: '星牌……照樣配掉就好。',
      } },
    ],
  },
} satisfies BossBattleDef;
