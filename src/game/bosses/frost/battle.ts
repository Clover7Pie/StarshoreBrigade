import type { BattleState } from '../../core/state';
import type { BossBattleDef } from '../battle';

/** 規則給冰封牌的圖示，和 `src/hunt/bosses/frost/battle.ts` 相同（單元測試會對）。 */
export const lock = '🔒';
const frozen = ({ rows }: BattleState, seat: number) => rows[seat]!.hand.some(({ mark }) => mark?.icon === lock);

/** 九尾狐：有幾張牌被冰封，不能直接配；連消順便消掉，或用援護斬切掉，冰才會破。 */
export default {
  set: 'frost', tall: 3.35,
  strikes: {
    frost1: { action: 'fang', wind: 440, swing: 180 },
    frost2: { action: 'mirror', wind: 560, swing: 200 },
    frost3: { action: 'blizzard', wind: 640, swing: 200 },
    frost4: { action: 'zero', wind: 780, swing: 260 },
  },
  shell: ['#8feeff', '#4a3a86'], core: ['#f2feff', '#58d8f4', '#1d5fae'], card: 'bosses/frost-card',
  mechanic: {
    marks: { [lock]: { image: 'bosses/frost-ice', box: [-10, -13.22, 124, 119],
      casing: { name: '破冰', crack: 'bosses/frost-ice-crack', chip: 'bosses/frost-ice-chip', bits: ['#ffffff', '#c9fbf6', '#7fe6e4', '#9b86f2', '#4db4d6'] } } },
    tips: [
      { id: 'ice', when: frozen, say: {
        chidori: '冰住的不能配，用連消撞開！', homura: '冰封牌配不動，靠連消破冰！', yukino: '冰封牌要連消才會破喔。', yozuki: '冰住的牌……連消就能破。',
      } },
      // 第四形態混進第五種牌。它不屬於任何一個人的屬性，但配法和其他牌一樣。
      { id: 'mirror-card', when: ({ attack: { form }, rows }, seat) => form === 3 && rows[seat]!.hand.some(({ color }) => color === 4), say: {
        chidori: '混進鏡牌了！一樣兩張就能配！', homura: '多了鏡牌，一樣能配！', yukino: '混進鏡牌了，照樣能配對。', yozuki: '鏡牌……照樣配掉就好。',
      } },
    ],
  },
} satisfies BossBattleDef;
