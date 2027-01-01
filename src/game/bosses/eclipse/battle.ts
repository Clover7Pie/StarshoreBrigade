import { maxCharge } from '../../../hunt/balance';
import { heroes } from '../../../hunt/heroes';
import { elements } from '../../../hunt/roster';
import type { Note } from '../../audio/score';
import { type BattleState, describeMechanic } from '../../core/state';
import type { BossBattleDef, Forecast, Sky } from '../battle';

/** 三次換階的狼嚎，一次比一次低、比一次重；最後一次像兩頭狼一起嚎。 */
const howls: readonly (readonly Note[])[] = [
  [{ name: 'howl', rate: 1, level: .95 }],
  [{ name: 'howl', rate: .82 }, { name: 'gong', rate: .7, delay: .1, level: .7 }],
  [{ name: 'howl', rate: .66 }, { name: 'howl', rate: .99, delay: .12, level: .55 }, { name: 'gong', rate: .5, delay: .1 }],
];
const looks = { 日蝕: { tone: 'sun', icon: 'bosses/eclipse-sun', light: 'bosses/eclipse-sunlight' }, 月蝕: { tone: 'moon', icon: 'bosses/eclipse-moon', light: 'bosses/eclipse-moonlight' } } as const;
/** 這一波、下一波是哪種天象，哪兩種牌打得更重。一律讀規則核心寫好的預告，不自己算。 */
export const skies = (state: BattleState): Sky[] => [...describeMechanic('eclipse', state).forecast.matchAll(/(日蝕|月蝕) (\S+) ＋(\d+)%/g)].map(([, name, colors, percent]) => ({ ...looks[name as keyof typeof looks], name: name!, colors: colors!.split('、').map(label => (elements as readonly string[]).indexOf(label)), percent: Number(percent) }));
const weather = (state: BattleState): Forecast | null => { const [now, next] = skies(state); return now && next && state.boss > 0 ? { now, next } : null; };
const moonlit = (state: BattleState) => describeMechanic('eclipse', state).stage === 'moon';

/** 魔狼：單數波日蝕、雙數波月蝕。天空和身上的記號在開波的同一刻一起換。 */
export default {
  set: 'eclipse', tall: 3.7, brow: .74,
  // 黑日還在，只是安靜下來。等結局才裂開。
  calmSky: 2,
  strikes: {
    eclipse1: { action: 'dusk', wind: 480, swing: 180 },
    eclipse2: { action: 'bloodhowl', wind: 640, swing: 200 },
    eclipse3: { action: 'blacksun', wind: 760, swing: 220 },
    eclipse4: { action: 'eternal', wind: 960, swing: 240 },
  },
  shell: ['#8f8ab8', '#1c1730'], core: ['#fff3c8', '#ffc14a', '#5f86e8'], card: 'bosses/eclipse-card',
  // 三次狼嚎都要聽得完、看得完：登場又長又穩，換階一次比一次重，最後一次斷在喉嚨裡。全部可以點一下跳過。
  pace: {
    enter: { land: 440, roar: 1200, done: 2420, over: 3150, leave: 1180 },
    evolve: { burst: 560, done: 1780, leave: 1260 },
    defeat: { core: 780, land: 2760, calm: 4000, fly: 6200, home: 6650, over: 7500 },
  },
  closeups: { enter: { frame: [.6, .56], by: .3 }, evolve: { frame: [.6, .62], by: .16 }, defeat: { frame: [.55, .46], by: .3 } },
  voice: {
    evolve: to => howls[to - 1] ?? [],
    last: { at: 1450, notes: [{ name: 'howl', rate: 1.24, level: .4 }] },
    sky: moon => moon ? [{ name: 'gong', rate: 1.3, level: .55 }, { name: 'wind', rate: 1.15, level: .6 }] : [{ name: 'gong', rate: .85, level: .6 }, { name: 'fire', rate: .8, level: .4 }],
  },
  mechanic: {
    // 打贏之後太陽回來。
    sky: state => state.boss > 0 && moonlit(state) ? 1 : 0,
    weather,
    // 這一波有光框的牌，日蝕是日光、月蝕是月光
    touch: (['sun', 'moon'] as const).map(tone => ({ id: 'touch-light', when: ({ color }, state) => { const now = weather(state)?.now; return now?.tone === tone && now.colors.includes(color); }, tag: '這一波威力上升', chip: `bosses/eclipse-${tone}`, say: {
      chidori: '有光框的牌，打起來更痛！', homura: '有光框！用它打，傷害更高！', yukino: '有光框的牌，傷害比較高。', yozuki: '有光框的……打得比較痛。',
    } })),
    tips: [
      { id: 'moon', when: moonlit, say: {
        chidori: '天變了！換冰和暗威力上升！', homura: '換月蝕了！冰和暗威力上升！', yukino: '月蝕波。冰和暗威力上升。', yozuki: '月蝕……冰和暗，威力上升。',
      } },
      { id: 'sun', when: state => !moonlit(state), say: {
        chidori: '日蝕時，火和雷威力上升！', homura: '日蝕！火和雷威力上升！', yukino: '日蝕波。火和雷威力上升。', yozuki: '日蝕……火和雷，威力上升。',
      } },
      // 充能滿了，這一波沒有加強她的屬性、下一波才有：可以留著。這一波已經對了就不說。
      { id: 'keep', when: (state, seat, hero) => { const sky = weather(state), { charge } = state.rows[seat]!, element = hero ? heroes[hero].element : -1; return !!sky && charge >= maxCharge && !sky.now.colors.includes(element) && sky.next.colors.includes(element); }, say: {
        chidori: '招式留到下一波，更強！', homura: '招式先忍著，下一波更猛！', yukino: '建議留到下一波再放招。', yozuki: '招式……留給下一波。',
      } },
      // 第四形態混進第五種牌：不屬於任何天象，但配法和其他牌一樣。
      { id: 'eclipse-card', when: ({ attack: { form }, rows }, seat) => form === 3 && rows[seat]!.hand.some(({ color }) => color === 4), say: {
        chidori: '混進蝕牌了！一樣兩張就能配！', homura: '多了蝕牌，一樣能配！', yukino: '混進蝕牌了，照樣能配對。', yozuki: '蝕牌……照樣配掉就好。',
      } },
    ],
  },
} satisfies BossBattleDef;
