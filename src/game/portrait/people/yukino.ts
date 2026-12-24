import type { Person } from '../types';

export default {
  id: 'yukino', name: '雪乃', tone: 'ice', top: 16, chin: 425, shoulder: 540, waist: 1000, neck: [550, 440], chest: [590, 640], show: 690, middle: 580, breath: 4.6,
  strands: [
    { path: [[470, 250], [400, 380], [395, 480]], wide: 75, swing: 7, period: 3.2 },
    { path: [[720, 300], [715, 400], [690, 480]], wide: 60, swing: 6, period: 3.2 },
    { path: [[560, 520], [600, 700], [720, 790]], wide: 45, swing: 5, period: 2.4 },
  ],
} satisfies Person;
