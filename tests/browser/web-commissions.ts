import { createCommissions } from '../../src/hunt/commissions';
import { bindWeb } from '../../src/hunt/web-links';

type Setup = {
  links: [number, [number, number], [number, number]][];
  lethalSeat?: number;
};

// 這個委託只出現在獨立的瀏覽器測試產物。標記和傷害仍走正式戰鬥入口。
export const commissions = createCommissions([{
  id: 'silk',
  story: '測試蛛絲跨排。',
  portrait: '<svg class="beast" viewBox="500 0 500 350"><circle cx="750" cy="170" r="90" fill="#985bab"/></svg>',
  battle: {
    setup(ctx) {
      const { links, lethalSeat }: Setup = JSON.parse(localStorage.getItem('test.web.setup') ?? '{"links":[]}');
      for (const [link, a, b] of links) bindWeb(ctx, link, a, b);
      ctx.flags.lethalSeat = lethalSeat ?? -1;
    },
    bonus(ctx, seat) {
      return seat === ctx.flags.lethalSeat ? { percent: 100_000 } : {};
    },
  },
}]);
