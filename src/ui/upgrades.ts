import { balance, isPassive, type Upgrade } from '../data/balance';
import type { BattleState } from '../core/battle';

const { passives, specials } = balance;
export const summary: Record<Upgrade, string> = {
  烈火之心: '火牌不增加耗時',
  鋼鐵意志: '手牌上限 +' + passives.鋼鐵意志.capacity,
  極速思維: '重擊耗時 −' + passives.極速思維.faster,
  禍福相依: '每付一張異常牌，攻擊 +' + passives.禍福相依.attack,
  爆發: '攻擊 +' + specials.爆發.attack,
  加速: '耗時 −' + Math.abs(specials.加速.time),
  守護: '護甲 +' + specials.守護.shield,
  淨化: '清除全手異常，本招不受異常影響',
};

const symbols: Record<Upgrade, string> = {
  烈火之心:'火', 鋼鐵意志:'shield', 極速思維:'hour', 禍福相依:'暗',
  爆發:'爆發', 加速:'加速', 守護:'守護', 淨化:'淨化',
};

export function renderUpgrades(panel: HTMLElement, state: BattleState,
    submit: (action: 'choose' | 'reroll', upgrade?: Upgrade) => void) {
  const { pending, offers, player } = state;
  panel.hidden = !pending.length;
  panel.replaceChildren();
  if (panel.hidden) return;
  const title = document.createElement('strong');
  title.textContent = `${pending[0]} 血 · 選擇強化　待選 ${pending.length}`;
  const reroll = document.createElement('button');
  reroll.textContent = `重抽（剩 ${player.rerolls} 次）`;
  reroll.disabled = player.rerolls === 0;
  reroll.onclick = () => submit('reroll');
  panel.append(title,reroll);
  for (const name of offers) {
    const button = document.createElement('button');
    button.className = isPassive(name) ? 'passive' : 'special';
    button.innerHTML = `<span><svg aria-hidden="true"><use href="#s-${symbols[name]}"/></svg>
      ${isPassive(name) ? '本場被動' : '取得特殊牌'}</span><b>${name}</b><span>${summary[name]}</span>`;
    button.onclick = () => submit('choose',name);
    panel.append(button);
  }
}
