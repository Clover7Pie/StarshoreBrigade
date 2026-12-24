import type { Picture } from '../types';

export default {
  id: 'rampage', from: { at: [836, 420], zoom: 1.06 }, to: { at: [900, 360], zoom: 1.24 }, seconds: 13, weather: 'rain',
  layers: [{ id: 'crab', near: .4, pivot: [940, 640], rise: 5, swell: .014, tilt: .35, period: 2.8, glow: .75 }],
} satisfies Picture;
