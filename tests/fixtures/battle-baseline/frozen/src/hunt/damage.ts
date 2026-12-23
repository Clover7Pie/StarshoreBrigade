import { elements } from './roster';

type Affinity = { weak: number; resist: number };
export type WaveDamage = { rates: number[]; carry: number[] };
const affinityPercent = 25;

export function affinityText(target: Affinity) {
  return elements[target.weak] + ' ＋' + affinityPercent + '%、' + elements[target.resist] + ' −' + affinityPercent + '%';
}

// 每排每波另開一份。餘額用百分之一點作單位，避免浮點數累計誤差。
export function waveDamage(target: Affinity): WaveDamage {
  const rates = [100, 100, 100, 100, 100];
  rates[target.weak] += affinityPercent;
  rates[target.resist] -= affinityPercent;
  return { rates, carry: [0, 0, 0, 0, 0] };
}

export type DamageBonus = {
  percent?: number;
  elements?: readonly number[];
  fixed?: number;
};

export function elementHit<T extends { damage: number[] }>(wave: WaveDamage, hit: T, bonus: DamageBonus = {}) {
  const damage = hit.damage.map((amount, color) => {
    const rate = wave.rates[color] + (bonus.percent ?? 0) + (bonus.elements?.[color] ?? 0);
    const total = amount * Math.max(0, rate) + wave.carry[color];
    wave.carry[color] = total % 100;
    return Math.floor(total / 100);
  });
  const fixed = bonus.fixed ?? 0;
  return { ...hit, damage, raw: hit.damage, fixed, points: damage.reduce((sum, n) => sum + n, fixed) };
}

export function elementMove<T extends { hits: { damage: number[] }[] }>(wave: WaveDamage, move: T, bonus: Omit<DamageBonus, 'fixed'> = {}) {
  const hits = move.hits.map(hit => elementHit(wave, hit, bonus));
  return { ...move, hits, power: hits.reduce((sum, hit) => sum + hit.points, 0) };
}

export function previewElement(wave: WaveDamage, color: number, points: number, percent = 0) {
  const damage = [0, 0, 0, 0, 0];
  damage[color] = points;
  return elementHit({ ...wave, carry: wave.carry.slice() }, { damage }, { percent }).points;
}
