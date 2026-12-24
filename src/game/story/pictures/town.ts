import type { Picture } from '../types';

export default {
  id: 'town', from: { at: [760, 400], zoom: 1.12 }, to: { at: [910, 400], zoom: 1.22 }, seconds: 16, weather: 'glint',
  layers: [{ id: 'crab', near: .35, pivot: [1180, 640], rise: 2, swell: .011, period: 4.6 }],
} satisfies Picture;
