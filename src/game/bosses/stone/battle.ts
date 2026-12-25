import type { BossBattleDef } from '../battle';

/** 四階各減傷、增傷幾成，和 `src/hunt/bosses/stone/battle.ts` 的 armorRate 相同（單元測試會對）。 */
export const armor = [10, 20, 30, 40] as const;
const slabs = ['slab-1', 'slab-2', 'slab-3', 'slab-4'] as const;

/** 蒼岩玄龜：每一席第一對打的是岩甲，打破之後第二對和追擊更痛；下一波岩甲全部長回來。 */
export default {
  set: 'stone', tall: 4.6,
  strikes: {
    stone1: { action: 'ram', wind: 480, swing: 150 },
    stone2: { action: 'rampart', wind: 560, swing: 200 },
    stone3: { action: 'quake', wind: 620, swing: 180 },
    stone4: { action: 'mountain', wind: 760, swing: 260 },
  },
  shell: ['#c9cdea', '#5a5688'], core: ['#ffe9a8', '#ffb52e', '#d9720f'], card: 'bosses/stone-card',
  mechanic: {
    plates: {
      // 自己的永遠在最前面。不足四人就平均分，四片都有人負責。
      own(seat, me, crew) {
        const order = [me, ...Array.from({ length: crew }, (_, id) => id).filter(id => id !== me)], n = order.indexOf(seat);
        return slabs.filter((_, i) => Math.floor(i * crew / slabs.length) === n);
      },
      off: ({ rows }, seat) => rows[seat]!.pairs < 2,
    },
    progress({ rows, phase, attack: { form } }, seat) {
      if (phase !== 'play') return null;
      const broken = rows[seat]!.pairs < 2;
      return { icon: 'shield', done: broken, text: !broken ? '第一對先破岩甲' : rows[seat]!.pairs ? `破甲了！下一對 ＋${armor[form]}%` : `破甲了！追擊 ＋${armor[form]}%`, parts: rows.map(({ pairs }, id) => ({ kind: 'seat', seat: id, done: pairs < 2 })) };
    },
    pairs: ({ attack: { form } }) => ({ tags: [`−${armor[form]}%`, `＋${armor[form]}%`], say: `第一對打在岩甲上，傷害少 ${armor[form]}%；第二對和追擊多 ${armor[form]}%` }),
    tips: [
      { id: 'armor', when: () => true, say: {
        chidori: '第一對先打破岩甲！第二對才痛！', homura: '先敲破岩甲，第二對再用力打！', yukino: '第一對破甲，第二對傷害更高。', yozuki: '先破岩甲。……第二對再用力。',
      } },
      // 岩牌不屬於任何一個人的屬性，但配法和其他牌一樣。
      { id: 'rock-card', when: ({ attack, rows }, seat) => attack.form === 3 && rows[seat]!.hand.some(({ color }) => color === 4), say: {
        chidori: '混進岩牌了！一樣的照配就好！', homura: '岩牌來了！湊兩張一樣的敲掉它！', yukino: '出現岩牌。兩張相同即可配對。', yozuki: '岩牌。……兩張一樣就能配。',
      } },
    ],
  },
} satisfies BossBattleDef;
