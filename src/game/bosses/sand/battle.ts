import type { BattleState } from '../../core/state';
import type { BossBattleDef } from '../battle';

/** 規則給流沙牌的圖示，和 `src/hunt/bosses/sand/battle.ts` 相同（單元測試會對）。 */
export const left = '←', right = '→';
const sandy = ({ rows }: BattleState, seat: number) => rows[seat]!.hand.filter(({ mark }) => mark && (mark.icon === left || mark.icon === right)).length > 1;

/** 帝蠍：牌列上鋪著一段流沙。第一對連消完，流沙上剩下的牌往箭頭方向移一格，再配第二對。 */
export default {
  set: 'sand', tall: 3.4,
  strikes: {
    sand1: { action: 'sting', wind: 440, swing: 180 },
    sand2: { action: 'whirl', wind: 560, swing: 200 },
    sand3: { action: 'storm', wind: 640, swing: 200 },
    sand4: { action: 'burial', wind: 780, swing: 260 },
  },
  shell: ['#ffd488', '#7a3f4e'], core: ['#fff0f6', '#ff5a9c', '#a81c58'], card: 'bosses/sand-card',
  mechanic: {
    // 沙帶的圖左右各多 7，和隔壁接起來就是一整條
    marks: { [left]: { image: 'bosses/sand-flow-left', box: [-7, -14, 114, 34.7] }, [right]: { image: 'bosses/sand-flow-right', box: [-7, -14, 114, 34.7] } },
    flow: { name: '流沙', ways: { [left]: -1, [right]: 1 }, pit: 'bosses/sand-pit', chip: 'bosses/sand-chip' },
    // 最邊邊的那張會繞到另一頭，所以不寫往哪邊，照牌上的箭頭看
    touch: [{ id: 'touch-flow', when: ({ mark }, state, seat) => (mark?.icon === left || mark?.icon === right) && sandy(state, seat), tag: '留著會順箭頭移位', chip: 'bosses/sand-chip', say: {
      chidori: '這張留著，會被流沙帶走！', homura: '沒配掉的話，流沙會帶走它！', yukino: '這張留著，會順著箭頭移位。', yozuki: '留著它……流沙會帶走。',
    } }],
    tips: [
      { id: 'flow', when: sandy, say: {
        chidori: '配完第一對，流沙就會動！', homura: '先看流沙會把牌帶去哪！', yukino: '按住牌，看流沙移完的樣子。', yozuki: '流沙會動……先看再配。',
      } },
      // 第四形態混進第五種牌。它不屬於任何一個人的屬性，但配法和其他牌一樣。
      { id: 'sand-card', when: ({ attack: { form }, rows }, seat) => form === 3 && rows[seat]!.hand.some(({ color }) => color === 4), say: {
        chidori: '混進砂牌了！一樣兩張就能配！', homura: '多了砂牌，一樣能配！', yukino: '混進砂牌了，照樣能配對。', yozuki: '砂牌……照樣配掉就好。',
      } },
    ],
  },
} satisfies BossBattleDef;
