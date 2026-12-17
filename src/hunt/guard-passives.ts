type Equipped = string | null | undefined;

export const maxHealth = 12;
export const healthLimit = (passive: Equipped) => passive === 'stone' ? maxHealth + 2 : maxHealth;
export const openingCharge = (passive: Equipped) => passive === 'thunder' ? 16 : 12;

export function frostAfter(alreadyRemoved: number, iceRemoved: number) {
  const total = Math.min(3, alreadyRemoved + iceRemoved);
  return { total, shield: Number(alreadyRemoved < 3 && total === 3) };
}

export function blessingAfter(health: number, streak: number, lostHealth: boolean) {
  if (lostHealth || health <= 0) return { streak: 0, heal: 0 };
  if (streak === 0) return { streak: 1, heal: 0 };
  return { streak: 0, heal: Number(health < maxHealth) };
}
