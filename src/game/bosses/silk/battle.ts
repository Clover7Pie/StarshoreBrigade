import type { BattleState } from '../../core/state';
import type { BossBattleDef } from '../battle';

/** 蛛絲綁著這一席的牌。 */
const tied = ({ rows }: BattleState, seat: number) => rows[seat]!.hand.some(({ mark }) => mark?.link != null);
const alone = ({ rows }: BattleState) => rows.length === 1;

/** 蛛后：每條蛛絲連著兩個人手上各一張牌。消掉自己這端，對方那張也會一起消，還可能幫她接出連消。 */
export default {
  set: 'silk', tall: 4,
  strikes: {
    silk1: { action: 'thread', wind: 520, swing: 170 },
    silk2: { action: 'cast', wind: 620, swing: 260 },
    silk3: { action: 'wind', wind: 660, swing: 220 },
    silk4: { action: 'doom', wind: 800, swing: 260 },
  },
  shell: ['#ff9ad6', '#5c1450'], core: ['#fff0fb', '#ff4fc4', '#9c1476'], card: 'bosses/silk-card',
  mechanic: {
    web: { name: '蛛絲', silk: [['#ff6fb8', ''], ['#49e8a4', '7 4'], ['#ffffff', '2 4'], ['#ff9a4a', '11 3 2 3']] },
    touch: [{ id: 'touch-web', when: ({ mark }, state) => mark?.link != null && !alone(state), tag: '隊友那張也會消', say: {
      chidori: '配掉這張，隊友那張也會消！', homura: '配掉它，隊友那張一起消！', yukino: '配掉這張，隊友也會少一張。', yozuki: '配掉這張……那邊也會消。',
    } }, { id: 'touch-web-alone', when: ({ mark }, state) => mark?.link != null && alone(state), tag: '另一頭也會消', say: {
      chidori: '配掉這張，另一頭也會消！', homura: '配掉它，另一頭一起消！', yukino: '配掉這張，會多消一張。', yozuki: '配掉這張……另一頭也會消。',
    } }],
    tips: [
      { id: 'web', when: (state, seat) => !alone(state) && tied(state, seat), say: {
        chidori: '連著絲的牌，那邊也會消！', homura: '消這端，另一端也會消！', yukino: '絲連著的牌會一起消。', yozuki: '這條絲……連著我的牌。',
      } },
      { id: 'web-alone', when: (state, seat) => alone(state) && tied(state, seat), say: {
        chidori: '絲綁住兩張！消一張、少兩張！', homura: '兩張連著，消一張就好！', yukino: '絲的兩端會一起消。', yozuki: '兩張連著……一起消掉。',
      } },
      // 第四形態混進第五種牌。它不屬於任何一個人的屬性，但配法和其他牌一樣。
      { id: 'silk-card', when: ({ attack: { form }, rows }, seat) => form === 3 && rows[seat]!.hand.some(({ color }) => color === 4), say: {
        chidori: '混進絲牌了！一樣兩張就能配！', homura: '多了絲牌，一樣能配！', yukino: '混進絲牌了，照樣能配對。', yozuki: '絲牌……照樣配掉就好。',
      } },
    ],
  },
} satisfies BossBattleDef;
