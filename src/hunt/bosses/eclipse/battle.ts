import type { BossBattle } from '../../encounter';
import { elements } from '../../roster';

const fire = elements.indexOf('火'), ice = elements.indexOf('冰');
const thunder = elements.indexOf('雷'), dark = elements.indexOf('暗');
const eclipseAt = (wave: number) => wave % 2 === 1 ? 'sun' : 'moon';
const climates = {
  sun: { label: '日蝕', colors: [fire, thunder] },
  moon: { label: '月蝕', colors: [ice, dark] },
} as const;
const rates = [10, 15, 20, 25] as const;

function forecast(wave: number, form: number) {
  const { label, colors } = climates[eclipseAt(wave)];
  return `${label} ${colors.map(color => elements[color]).join('、')} ＋${rates[form]}%`;
}

export const eclipseBattle: BossBattle = {
  bonus({ wave, form }) {
    const colors: readonly number[] = climates[eclipseAt(wave)].colors;
    return { elements: [...elements, '蝕'].map((_, color) => colors.includes(color) ? rates[form] : 0) };
  },
  stageState: ({ wave }) => eclipseAt(wave),
  forecast: ({ wave, form }, nextForm) => `本波 ${forecast(wave, form)}　下波 ${forecast(wave + 1, nextForm)}`,
  holdSkill({ wave }, color) {
    const weather: readonly number[] = climates[eclipseAt(wave + 1)].colors;
    return weather.includes(color);
  },
};
