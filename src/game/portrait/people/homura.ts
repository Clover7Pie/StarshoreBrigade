import type { Person } from '../types';

export default {
  id: 'homura', name: '焰華', tone: 'fire', top: 20, chin: 605, shoulder: 740, waist: 1200, neck: [540, 610], chest: [650, 960], show: 850, middle: 560, breath: 4.1,
  strands: [
    { path: [[470, 190], [330, 110], [180, 110]], wide: 110, swing: 13, period: 2.8 },
    { path: [[450, 230], [250, 270], [80, 400]], wide: 120, swing: 17, period: 3.1 },
    { path: [[430, 300], [270, 480], [300, 640]], wide: 110, swing: 15, period: 2.9 },
    { path: [[800, 420], [795, 560], [750, 690]], wide: 60, swing: 8 },
    { path: [[580, 845], [590, 1000]], wide: 400, swing: 8, period: 1.7, part: 'charm' },
  ],
} satisfies Person;
