import type { BattleState } from '../../core/state';
import type { BossBattleDef } from '../battle';

/** 規則給寄生種子的圖示，和 `src/hunt/bosses/forest/battle.ts` 相同（單元測試會對）。 */
export const seed = '🌱';
const sown = ({ rows }: BattleState, seat: number) => rows[seat]!.hand.some(({ mark }) => mark?.icon === seed);

/** 巨鹿：牌上長著寄生種子，消掉一顆牠就回血；留到收招會自己枯萎。 */
export default {
  set: 'forest', tall: 4.2,
  strikes: {
    forest1: { action: 'sprout', wind: 460, swing: 170 },
    forest2: { action: 'tangle', wind: 540, swing: 240 },
    forest3: { action: 'awaken', wind: 620, swing: 190 },
    forest4: { action: 'revive', wind: 760, swing: 260 },
  },
  shell: ['#b8e03a', '#5a3022'], core: ['#d6ffe6', '#2fe08c', '#0b7a4c'], card: 'bosses/forest-card',
  mechanic: {
    marks: { [seed]: { image: 'bosses/forest-seed', box: [-10, -13.22, 124, 119], wilt: true } },
    mend: { image: 'bosses/forest-pod', light: ['#eafff4', '#19d98a', '#0b6a48'], bits: ['#a5e23c', '#4e8a1c'] },
    touch: [{ id: 'touch-seed', when: ({ mark }) => mark?.icon === seed, tag: '配掉，巨鹿回 2 血', chip: 'bosses/forest-pod', say: {
      chidori: '配掉這張，巨鹿會補 2 血！', homura: '配掉它，巨鹿就補 2 血喔！', yukino: '配掉這張，巨鹿會回 2 血。', yozuki: '配掉這張……巨鹿回 2 血。',
    } }],
    tips: [
      { id: 'seed', when: sown, say: {
        chidori: '消掉種子，牠會回血喔！', homura: '別急著打種子，牠會回血！', yukino: '種子留到收招，就會枯萎。', yozuki: '種子……放著，就會枯。',
      } },
      // 第四形態混進第五種牌。它不屬於任何一個人的屬性，但配法和其他牌一樣。
      { id: 'bud-card', when: ({ attack: { form }, rows }, seat) => form === 3 && rows[seat]!.hand.some(({ color }) => color === 4), say: {
        chidori: '混進芽牌了！一樣兩張就能配！', homura: '多了芽牌，一樣能配！', yukino: '混進芽牌了，照樣能配對。', yozuki: '芽牌……照樣配掉就好。',
      } },
    ],
  },
} satisfies BossBattleDef;
