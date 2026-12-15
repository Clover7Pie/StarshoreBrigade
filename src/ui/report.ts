import { balance } from '../data/balance';
import type { BattleEvent, BattleState } from '../core/battle';

export const icon = (id: string) => `<svg aria-hidden="true"><use href="#s-${id}"/></svg>`;

function fighter(name: string, who: 'player' | 'dragon', state: BattleState) {
  const f = state[who];
  const max = balance[who].hp;
  return `<div class="title"><b>${name}</b><span>${f.hp} / ${max}</span></div>
    <div class="bar"><i style="width:${100 * f.hp / max}%"></i></div>
    <div class="details"><span>${icon('hour')}第 ${f.time} 格</span>
    <span>${icon('draw')}${f.hand.length} / ${f.capacity}</span>
    ${who === 'player' ? `<span>${icon('shield')}護甲 ${state.player.shield}</span>` : ''}</div>`;
}

export const ending = { victory: '討伐成功', defeat: '討伐失敗', ongoing: '' };

export function eventRow(row: BattleEvent) {
  const item = document.createElement('li');
  function note(text: string) {
    const line = document.createElement('p');
    line.textContent = text;
    item.append(line);
  }
  const draw = row.draw;
  item.className = row.actor;
  item.dataset.battle = row.battleId;
  item.dataset.command = row.commandId;
  item.dataset.seq = String(row.seq);
  item.innerHTML = `<div><small>${String(row.seq).padStart(2,'0')}</small>
    <b>${row.actor === 'player' ? '女劍士' : '白龍'} · ${row.name}</b>
    <span>${row.from} → ${row.to} 格</span></div>
    <p>付款 ${row.paid.map(c => c.element).join('') || '無'}</p>`;
  const conditions = row.paid.map(c => c.ailment).filter(Boolean);
  if (conditions.length) note('付款異常 · ' + conditions.join('、'));
  if (row.cleared?.length) note('解除暈眩 ' + row.cleared.length);
  if (row.cleansed) note('淨化清除 ' + row.cleansed.length + ' 張異常');
  const spent = row.paid.filter(c => c.kind === '特殊');
  if (spent.length) note('消耗 ' + spent.map(c => `${c.element} #${c.id}`).join('、'));
  if (row.self) note(`自抽 ${row.self.requested} · 實收 ${row.self.received} · 溢出 ${row.self.overflow} · 實扣 ${row.self.damage}`);
  if (row.forecast) {
    note([
      '預告 ' + row.forecast,
      row.shieldUsed === undefined ? '護甲保留' : '清空護甲 ' + row.shieldUsed,
      row.nextIntent && '下招 ' + row.nextIntent,
    ].filter(Boolean).join(' · '));
  }
  if (row.affliction) {
    for (const hit of row.affliction.rolls) {
      note(`${hit.name} ${hit.chance}% ${hit.success ? '成功' : '失敗'} · 舊 ${hit.repeated.length} · 新 ${hit.marked.length}`);
    }
    note('重複異常加抽 ' + row.affliction.bonus);
  }
  if (draw) {
    if (draw.prevented !== undefined) note('麻痺 · 禁止溢出');
    note(`${draw.target === 'dragon' ? '白龍' : '女劍士'}抽 ${draw.requested} · 實收 ${draw.received} · 溢出 ${draw.overflow} · 抵擋 ${draw.blocked} · 實扣 ${draw.damage}`);
  }
  if (row.shield || row.passive) {
    note([
      row.shield && `牌面 +${row.shield} 盾`,
      row.passive && `重擊 +${row.passive} 盾`,
    ].filter(Boolean).join(' · '));
  }
  if (row.death) {
    const line = document.createElement('p');
    const revive = row.revived;
    line.textContent = row.death + '倒下' + (row.self ? ' · 出招中止' : '') +
      (revive ? ` · 復活至 ${revive.hp} 血 · 重抽 ${revive.cards.map(c => c.element).join('')} · 剩 ${revive.remaining} 次` : '');
    item.append(line);
  }
  if (row.transition) {
    const t = row.transition;
    note(`門檻 ${t.crossed.join(' → ')} · 第 ${t.phase + 1} 階 · 待選 ${t.crossed.length}`);
    note(`白龍 ${t.from} → ${t.to} 格 · ${t.previous} → ${t.forecast}`);
  }
  if (row.threshold) note(`${row.threshold} 血 · ${row.upgrade ?? '重抽候選'}`);
  if (row.gained) note(`取得 ${row.gained.element} #${row.gained.id} · 手牌 ${row.board.player.cards} 張`);
  if (row.offers) note('候選 ' + row.offers.join('、'));
  if (row.rerolls !== undefined) note('重抽剩 ' + row.rerolls);
  const next = document.createElement('p');
  next.textContent = row.outcome ? ending[row.outcome] : row.next === 'choice' ? '等待選擇強化' :
    row.next === 'dragon' ? '接著由白龍行動' : '接著由女劍士行動';
  item.append(next);
  return item;
}


export function showFighters(state: BattleState, hero: HTMLElement, boss: HTMLElement) {
  const { player, dragon } = state;
  const intent = balance.intent[dragon.intent];
  hero.innerHTML = fighter('紅髮女劍士', 'player', state) +
    `<div class="perks">復活 ${state.revives} 次 · 重抽 ${player.rerolls} 次</div>
    <div class="passives">${player.passives.join(' · ')}</div>`;
  boss.innerHTML = fighter('月冠白龍', 'dragon', state) +
    `<div class="order" aria-label="白龍手牌順序">${dragon.hand.map(c =>
      `<span data-c="${c.element}">${c.element}</span>`).join('')}</div>
    <div class="intent">預告 <b>${intent.name}</b>　付 ${intent.cost} · 攻 ${intent.attack} · 時 ${intent.time}</div>`;
  boss.querySelector('.details')!.insertAdjacentHTML('beforeend', `<span>第 ${dragon.phase+1} 階</span>`);
  if (state.outcome !== 'ongoing') boss.querySelector('.intent')!.textContent = '本輪結束';
}
