import type { Person } from '../types';

export default {
  id: 'yozuki', name: '夜月', tone: 'dark', top: 14, chin: 430, shoulder: 560, waist: 1050, neck: [520, 450], chest: [610, 700], show: 710, middle: 580, breath: 4.4,
  strands: [
    { path: [[300, 500], [170, 800], [110, 1150], [150, 1430]], wide: 110, swing: 18, period: 3.6 },
    { path: [[800, 330], [830, 420], [790, 540]], wide: 50, swing: 7, period: 3 },
  ],
} satisfies Person;
