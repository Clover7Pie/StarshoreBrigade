import './replay.css';
import { balance } from '../data/balance';
import { importReplay, type LocalBattle } from '../session/local';
import type { Replay } from '../session/replay';
import { ending, eventRow, icon, showFighters } from './report';

const el = <T extends HTMLElement = HTMLElement>(id:string) => document.getElementById(id) as T;

function showStats(view:Replay) {
  const stats = view.stats;
  const counts = (cards: Record<string,number>) =>
    Object.entries(cards).map(([name,n]) => `${name} × ${n}`).join('、') || '無';
  const lines = [
    `全場統計 · ${ending[view.at(view.length).outcome] || '尚未結束'}`,
    `出招 ${stats.casts} · 凝氣 ${stats.charges} · 等待 ${stats.waits}`,
    `白龍攻擊 ${stats.attacks} · 白龍凝氣 ${stats.dragonCharges}`,
    '女劍士付款　' + counts(stats.playerPaid),
    '白龍付款　' + counts(stats.dragonPaid),
    `女劍士溢出 ${stats.overflow.player} · 實扣 ${stats.damage.player}`,
    `白龍溢出 ${stats.overflow.dragon} · 實扣 ${stats.damage.dragon}`,
    `護甲抵擋 ${stats.blocked} · 復活 ${stats.revives} · 重抽 ${stats.rerolls}`,
    '已選強化　' + (stats.upgrades.join('、') || '無'),
  ];
  stats.phaseTime.forEach((time,i) => lines.push(`第 ${i+1} 階 · 女劍士 ${time.player} 格 · 白龍 ${time.dragon} 格`));
  el('totals').replaceChildren(...lines.map(text => {
    const line = document.createElement('p');
    line.textContent = text;
    return line;
  }));
}

function showPage(view: Replay, step: number, rows: ReturnType<Replay['events']>) {
  const state = view.at(step);
  const row = rows[step-1];
  showFighters(state,el('review-hero'),el('review-boss'));
  el('before-first').hidden = !!step;
  const pane = el('step-pane');
  pane.querySelector('ol')!.replaceChildren(...(row ? [eventRow(row)] : []));
  pane.scrollTop = 0;
  const action = state.pending.length ? '待選　'+state.offers.join('、') :
    row?.next === 'dragon' ? '接著由白龍行動' : '下一招　' + balance.combo[state.player.combo].name;
  el('review-action').textContent = ending[state.outcome] || action;
  el('review-cards').replaceChildren(...state.player.hand.map(c => {
    const card = document.createElement('span');
    card.dataset.c = c.element;
    card.title = '卡號 ' + c.id;
    card.innerHTML = icon(c.element);
    card.append(c.element + (c.ailment ? ' · ' + c.ailment : ''));
    return card;
  }));
}

// 播放控制只持有唯讀戰報，與原局的選牌、指令及獎勵分開。
function openViewer(view: Replay, text: string, imported: boolean) {
  const dialog = el<HTMLDialogElement>('review');
  const seek = el<HTMLInputElement>('seek');
  const speed = el<HTMLSelectElement>('speed');
  const previous = el<HTMLButtonElement>('previous');
  const next = el<HTMLButtonElement>('next');
  const play = el<HTMLButtonElement>('play');
  const message = el('review-message');
  const rows = view.events();
  let step = 0;
  let timer: number | undefined;

  function tabs(stats: boolean) {
    el('totals').hidden = !stats;
    el('step-pane').hidden = stats;
    el('step-tab').setAttribute('aria-pressed',String(!stats));
    el('stats-tab').setAttribute('aria-pressed',String(stats));
  }
  function label() {
    play.textContent = timer !== undefined ? '暫停' : step === view.length ? '重播' : '播放';
  }
  function pause() {
    window.clearInterval(timer);
    timer = undefined;
    label();
  }
  function go(index: number) {
    step = Math.min(view.length,Math.max(index,0));
    seek.value = String(step);
    el('counter').textContent = `${step} / ${view.length}`;
    previous.disabled = step === 0;
    next.disabled = step === view.length;
    showPage(view,step,rows);
    if (next.disabled) pause();
    label();
  }
  function run() {
    pause();
    if (step === view.length) go(0);
    timer = window.setInterval(() => go(step+1), 1200 / Number(speed.value));
    label();
  }
  function jump(index:number) {
    pause();
    tabs(false);
    go(index);
  }
  previous.onclick = () => jump(step-1);
  next.onclick = () => jump(step+1);
  seek.oninput = () => jump(seek.valueAsNumber);
  speed.onchange = () => { if (timer !== undefined) run(); };
  play.onclick = () => {
    if (timer !== undefined) pause();
    else { tabs(false); run(); }
  };
  el('step-tab').onclick = () => tabs(false);
  el('stats-tab').onclick = () => { pause(); tabs(true); };
  el('leave').onclick = () => dialog.close();
  dialog.onclose = pause;
  const verified = `已重算 ${view.length} 步，全部一致`;
  el('verify').onclick = () => {
    pause();
    try {
      importReplay(text);
      message.textContent = verified;
    } catch (error) {
      message.textContent = (error as Error).message;
    }
  };
  message.textContent = imported ? '匯入 · ' + verified : '本局紀錄';
  speed.value = '1';
  play.disabled = !view.length;
  seek.max = String(view.length);
  showStats(view);
  jump(0);
  dialog.showModal();
}

export function setupReplay(current: () => LocalBattle) {
  const input = el<HTMLInputElement>('replay-file');
  const error = el('import-error');
  el('save').onclick = () => {
    const link = document.createElement('a');
    const game = current();
    link.href = URL.createObjectURL(new Blob([game.exportReplay()],{type:'application/json'}));
    link.download = `星岸戰報-${game.read().battleId}-${game.events().length}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href),1000);
  };
  el('watch').onclick = () => {
    const game = current();
    openViewer(game.replay(),game.exportReplay(),false);
  };
  el('load').onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    input.value = '';
    error.hidden = true;
    try {
      const text = await file.text();
      openViewer(importReplay(text),text,true);
    } catch (reason) {
      error.textContent = '匯入失敗 · ' + (reason as Error).message;
      error.hidden = false;
    }
  };
}
