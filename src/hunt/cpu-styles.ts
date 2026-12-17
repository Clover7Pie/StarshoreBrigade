export const cpuStyles = {
  balanced: '均衡',
  assault: '強攻',
  guard: '防守',
  support: '支援',
} as const;

export type CpuStyle = keyof typeof cpuStyles;

export function cpuStyleFor(value: unknown): CpuStyle {
  return typeof value === 'string' && Object.hasOwn(cpuStyles, value) ? value as CpuStyle : 'balanced';
}

export function seatCpuStyles(value: unknown): CpuStyle[] {
  const seats = Array.isArray(value) ? value : [];
  return ['balanced', cpuStyleFor(seats[1]), cpuStyleFor(seats[2]), cpuStyleFor(seats[3])];
}
