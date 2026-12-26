import { thunderComboPerSeat } from '../../../hunt/balance';
import { elements } from '../../../hunt/roster';
import { type BattleState, describeMechanic } from '../../core/state';
import type { BossBattleDef, Part } from '../battle';

/** 指定的顏色各湊到幾張。讀規則自己寫的說明，例如「冰 1/2」；順序和顏色都照它。 */
const goals = (state: BattleState) => [...describeMechanic('thunder', state).hint.matchAll(/(\S) (\d+)\/(\d+)/g)].map(([, label, have, goal]): Part => ({ kind: 'card', color: elements.findIndex(name => name === label), have: Number(have), goal: Number(goal) }));
const down = (state: BattleState) => describeMechanic('thunder', state).stage === 'grounded';
/** 收招時全隊合擊幾點，和規則的 `finish` 同一個算法（單元測試會對）。 */
export const combo = ({ rows }: BattleState) => rows.length * thunderComboPerSeat;

/** 天鵬：全隊一起消齊指定的顏色，牠就會被打下來；那一波收招時全隊再合擊一次。 */
export default {
  set: 'thunder', tall: 3.9, crown: { idle: .67, fallen: .42, calm: .42 },
  strikes: {
    thunder1: { action: 'feather', wind: 460, swing: 180 },
    thunder2: { action: 'storm', wind: 580, swing: 200 },
    thunder3: { action: 'barrage', wind: 660, swing: 220 },
    thunder4: { action: 'judgment', wind: 800, swing: 240 },
  },
  shell: ['#6f8cff', '#1c2a9c'], core: ['#f2feff', '#35c8ff', '#2337c8'], card: 'bosses/thunder-card',
  mechanic: {
    stance: state => down(state) ? 'fallen' : 'idle',
    gather: { name: '共鳴', fall: '墜落', icon: 'thunder', light: ['#f4f0ff', '#8f7bff', '#3a2ab0'], shout: '天鵬墜落！', finish: '全隊合擊！', joint: '合擊' },
    progress(state) {
      const parts = goals(state), done = down(state);
      return parts.length ? { icon: 'thunder', done, lead: done ? '' : '還差', text: done ? `墜落中　合擊＋${combo(state)}` : '就墜落', parts } : null;
    },
    tips: [
      { id: 'fallen', when: down, say: {
        chidori: '打下來了！收招一起上！', homura: '掉下來了！收招全隊一起砍！', yukino: '牠飛不起來了，收招會合擊！', yozuki: '掉下來了……收招，一起。',
      } },
      { id: 'gather', when: state => !down(state), say: {
        chidori: '有閃電的牌，能把牠打下來！', homura: '挑角落有閃電的牌，打下牠！', yukino: '閃電數字是能補幾張共鳴。', yozuki: '有閃電的牌……先配那個。',
      } },
      // 第四形態混進第五種牌。它不屬於任何一個人的屬性，也不算進共鳴，但配法和其他牌一樣。
      { id: 'thunder-card', when: ({ attack: { form }, rows }, seat) => form === 3 && rows[seat]!.hand.some(({ color }) => color === 4), say: {
        chidori: '混進羽牌了！一樣兩張就能配！', homura: '多了羽牌，一樣能配！', yukino: '混進羽牌了，照樣能配對。', yozuki: '羽牌……照樣配掉就好。',
      } },
    ],
  },
} satisfies BossBattleDef;
