import type { Person } from '../types';

export default {
  id: 'chidori', name: '千鳥', tone: 'thunder', top: 24, chin: 440, shoulder: 600, waist: 1130, neck: [560, 470], chest: [650, 780], show: 720, middle: 600, breath: 3.3,
  strands: [
    { path: [[290, 560], [200, 640], [110, 740], [30, 870]], wide: 80, swing: 22, period: 2.3 },
    { path: [[262, 720], [200, 850], [130, 960], [60, 1080]], wide: 72, swing: 18, period: 2.7 },
    { path: [[330, 200], [300, 290], [330, 380]], wide: 60, swing: 7 },
    { path: [[830, 250], [840, 380], [780, 510]], wide: 70, swing: 9 },
    { path: [[440, 440], [470, 600], [505, 750], [505, 960]], wide: 400, swing: 13, period: 2.9, part: 'braid' },
  ],
} satisfies Person;
