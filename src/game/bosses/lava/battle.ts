import type { BattleState } from '../../core/state';
import type { BossBattleDef } from '../battle';

/** 規則給爆裂印記的圖示，和 `src/hunt/bosses/lava/battle.ts` 相同（單元測試會對）。 */
export const bomb = '💣';
const armed = ({ rows }: BattleState, seat: number) => rows[seat]!.hand.some(({ mark }) => mark?.icon === bomb);

/** 炎蜥：牌上貼著爆裂印記，消掉就拆掉；留到收招會在牌上爆開扣血。 */
export default {
  set: 'lava', tall: 3.05,
  strikes: {
    lava1: { action: 'cinder', wind: 460, swing: 170 },
    lava2: { action: 'breath', wind: 560, swing: 200 },
    lava3: { action: 'erupt', wind: 640, swing: 190 },
    lava4: { action: 'inferno', wind: 780, swing: 260 },
  },
  shell: ['#ff9a3c', '#3a2b46'], core: ['#fff3c4', '#ff9a24', '#9c2f0a'], card: 'bosses/lava-card',
  mechanic: {
    marks: { [bomb]: { image: 'bosses/lava-bomb', box: [-10, -13.22, 124, 119], blast: { name: '炸彈', icon: 'bosses/lava-bomb-lit', spent: 'bosses/lava-bomb-spent', at: [79, 23], light: ['#fff3b8', '#ff7a1a', '#7a1408'] } } },
    touch: [{ id: 'touch-bomb', when: ({ mark }) => mark?.icon === bomb, tag: '配掉就不會爆', chip: 'bosses/lava-bomb-lit', say: {
      chidori: '配掉這張，炸彈就不會爆！', homura: '配掉它，炸彈就拆掉了！', yukino: '配掉這張，就不會被炸傷。', yozuki: '配掉這張……就不會爆。',
    } }],
    tips: [
      { id: 'bomb', when: armed, say: {
        chidori: '炸彈牌先打掉！留著會爆！', homura: '先拆炸彈，收招就會爆！', yukino: '炸彈牌配掉，就能拆除。', yozuki: '炸彈……趁爆開前消掉。',
      } },
      // 第四形態混進第五種牌。它不屬於任何一個人的屬性，但配法和其他牌一樣。
      { id: 'magma-card', when: ({ attack: { form }, rows }, seat) => form === 3 && rows[seat]!.hand.some(({ color }) => color === 4), say: {
        chidori: '混進熔牌了！一樣兩張就能配！', homura: '多了熔牌，一樣能配！', yukino: '混進熔牌了，照樣能配對。', yozuki: '熔牌……照樣配掉就好。',
      } },
    ],
  },
} satisfies BossBattleDef;
