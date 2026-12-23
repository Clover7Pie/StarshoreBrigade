import { passiveFor } from './passives';
import { elements } from './roster';
import { maxCharge } from './balance';

const fire = elements.indexOf('火');
type Equipped = { passive?: string | null };

export function attackPercent({ passive, health }: Equipped & { health: number }) {
  const bonus = passiveFor(passive)?.lowHealth;
  return bonus && health <= bonus.atMost ? bonus.percent : 0;
}

export function handAttackBonus(passive: string | null | undefined, priorFire: number, removed: readonly number[], secondPair: boolean) {
  const gear = passiveFor(passive);
  const fireRemoved = priorFire + removed.filter(color => color === fire).length;
  const trigger = gear?.fireThreshold;
  const fixed = trigger && priorFire < trigger.cards && fireRemoved >= trigger.cards ? trigger.fixed : 0;
  return { fireRemoved, fixed: fixed + (secondPair ? gear?.secondPair ?? 0 : 0) };
}

export function allyChargeGain(receiver: Equipped & { id: number; charge: number; resonanceGain: number | null }, caster: number) {
  const bonus = passiveFor(receiver.passive)?.allyCharge;
  if (!bonus || receiver.id === caster || receiver.resonanceGain !== null) return null;
  return Math.min(maxCharge - receiver.charge, bonus);
}
