import { isPassive, type BattleData, type Special, type Upgrade } from '../data/balance';
import type { BattleCommand, BattleState, SpecialCard } from './battle';

export function special(s: BattleState, element: Special): SpecialCard {
  return { id: ++s.cardSerial, kind:'特殊', element };
}

export function offer(s: BattleState, data: BattleData, random: () => number): Upgrade[] {
  const all = Object.keys({ ...data.passives, ...data.specials }) as Upgrade[];
  const pool = all.filter(name => !isPassive(name) || !s.player.passives.includes(name));
  if (pool.length < data.offerCount) throw Error('可用強化不足');
  return Array.from({ length:data.offerCount }, () =>
    pool.splice(Math.floor(random() * pool.length), 1)[0]);
}

export function pick(s: BattleState, cmd: BattleCommand, data: BattleData, random: () => number) {
  const { player, pending, offers } = s;
  const threshold = pending[0];
  const upgrade = cmd.upgrade;
  let gained: SpecialCard | undefined;
  if (cmd.cards.length) return '強化不支付手牌';
  if (cmd.action === 'reroll') {
    if (player.rerolls <= 0) return '本場重抽已用完';
    player.rerolls--;
  } else if (cmd.action === 'choose' && upgrade && offers.includes(upgrade)) {
    if (isPassive(upgrade)) {
      player.passives.push(upgrade);
      if (upgrade === '鋼鐵意志') player.capacity += data.passives.鋼鐵意志.capacity;
    } else {
      gained = special(s, upgrade);
      player.hand.push(gained);
    }
    pending.shift();
  } else {
    return '請從目前的強化候選選擇';
  }
  s.offers = pending.length ? offer(s, data, random) : [];
  return {
    actor:'player' as const, paid:[], from:player.time, to:player.time, threshold,
    name:upgrade ? '選擇強化' : '重抽', upgrade, gained, rerolls:player.rerolls,
  };
}
