import type { BossBattleDef } from '../battle';

/** 潮甲巨蟹沒有特殊機制，只有出招、戰場，和第四形態的潮牌。 */
export default {
  set: 'reef', tall: 4.3,
  strikes: {
    pincer: { action: 'claws', wind: 500, swing: 130, icon: 'pincer' },
    surf: { action: 'surf', wind: 560, swing: 260, icon: 'surf' },
    eddy: { action: 'eddy', wind: 480, swing: 400, icon: 'eddy' },
    breaker: { action: 'breaker', wind: 780, swing: 250, icon: 'breaker' },
  },
  shell: ['#ff8a6a', '#a3132a'],
  mechanic: {
    tips: [
      // 第四形態混進第五種牌。它不屬於任何一個人的屬性，但配法和其他牌一樣。
      { id: 'tide-card', when: ({ attack: { form }, rows }, seat) => form === 3 && rows[seat]!.hand.some(({ color }) => color === 4), say: {
        chidori: '混進潮牌了！一樣兩張就能配！', homura: '多了潮牌，一樣能配！', yukino: '混進潮牌了，照樣能配對。', yozuki: '潮牌……照樣配掉就好。',
      } },
    ],
  },
} satisfies BossBattleDef;
