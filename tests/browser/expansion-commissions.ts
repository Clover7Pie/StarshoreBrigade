import crab from '../../src/hunt/bosses/crab';
import dragon from '../../src/hunt/bosses/dragon';
import { createCommissions, type BossPackage } from '../../src/hunt/commissions';

export const commissions = createCommissions([crab, dragon, {
  id: 'frost',
  story: '測試冰鏡照見永凍雪原的隊伍。',
  stage: {
    body: form => '<circle data-expansion-form="' + form + '" cx="740" cy="165" r="' + (40 + 8 * form) +
      '" fill="#bce9ff"/>',
    background: () => '<path d="M0 0H1000V350H0Z" fill="#19445e"/>',
    color: '#bce9ff',
  },
  battle: { bonus: () => ({ percent: 30_000 }) },
}, {
  id: 'unknown', story: '未登錄測試首領', portrait: '<svg/>', battle: {},
} as unknown as BossPackage]);
