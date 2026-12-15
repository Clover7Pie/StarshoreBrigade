import './battle.css';
import { ending, eventRow, icon, showFighters } from './report';
import { setupReplay } from './replay';
import { guardPress } from './press';
import { balance, isSpecial } from '../data/balance';
import { renderUpgrades, summary } from './upgrades';
import { turn, type BattleCommand, type Card } from '../core/battle';
import { createBattle, type LocalBattle, type Opening } from '../session/local';

const el = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const cast = el<HTMLButtonElement>('#cast');
const auto = el<HTMLInputElement>('#auto');
const hint = el('#hint');
const markSubmission = guardPress(el('.console'), hint);
const log = el('[role=log]');
const list = log.querySelector('ol')!;

const opening: Partial<Opening> = JSON.parse(el('#encounter').textContent!);
let game: LocalBattle;
let slots: (number | null)[];
let displayed: ReturnType<LocalBattle['read']>;

// 區網測試可能走 HTTP，此時瀏覽器沒有 randomUUID。
const newId = () => crypto.getRandomValues(new Uint32Array(4)).join('-');

function start() {
  game = createBattle({
    seed: crypto.getRandomValues(new Uint32Array(1))[0], ...opening, battleId: newId(),
  });
  list.replaceChildren();
  el('#import-error').hidden = true;
  renderState();
}

function renderState() {
  displayed = game.read();
  // 只補尚未顯示的事件。重送或收到過期回覆時也以最新戰況為準。
  for (const row of game.events(list.children.length)) list.append(eventRow(row));
  const state = displayed;
  const { player } = state;
  showFighters(state,el('#player'),el('#dragon'));
  const next = turn(state);
  const playable = next === 'player';
  el<HTMLButtonElement>('#watch').disabled = !list.children.length;
  el<HTMLButtonElement>('#save').disabled = !list.children.length;
  el('#turn').textContent = ending[state.outcome] ||
    (next === 'choice' ? '選擇強化' : playable ? '你的行動' : '白龍行動');
  el('#charge span').textContent = `抽 ${balance.charge.draw} · 時 ${balance.charge.time}`;
  el<HTMLButtonElement>('#charge').disabled = !game.canCharge();
  el<HTMLButtonElement>('#wait').disabled = !playable;
  el('#empty').hidden = list.children.length > 0;
  el('#count').textContent = list.children.length + ' 次行動';
  slots = Array(balance.combo[player.combo].cost).fill(null);
  el('#hand').replaceChildren(...player.hand.map(cardButton));
  el('.console').classList.toggle('choosing', next === 'choice');
  renderUpgrades(el('#rewards'),state,submit);
  preview();
  log.scrollTop = log.scrollHeight;
}

function submit(action: BattleCommand['action'], upgrade?: BattleCommand['upgrade']) {
  const state = displayed;
  const result = game.submit({
    battleId: state.battleId, term: state.term, playerId: state.player.id, seat: state.player.seat,
    version: state.version, id: newId(), action, upgrade, cards: action === 'cast' ? selected() : [],
  });
  if (!result.ok) {
    renderState();
    hint.textContent = result.reason;
    return;
  }
  markSubmission();
  renderState();
}

function describe(element: Card['element']) {
  if (isSpecial(element)) return '特殊牌 · ' + summary[element];
  const e = game.normalEffect(element);
  const signed = (value: number) => value > 0 ? '+' + value : String(value);
  return [e.attack && '攻擊' + signed(e.attack), e.time && '耗時' + signed(e.time),
    e.shield && '護甲' + signed(e.shield), e.self && '自抽' + signed(e.self)].filter(Boolean).join(' ');
}

function showCard(b: HTMLButtonElement, card: Card, i: number, clean: boolean) {
  const name = card.element === '物' ? '物理' : card.element;
  const ailment = clean ? undefined : card.ailment;
  b.dataset.c = card.element;
  b.dataset.id = String(card.id);
  const effects = {
    灼燒:`自抽 +${balance.burnDraw}`, 凍結:`耗時 +${balance.freezeTime}`,
    麻痺:`攻擊 −${balance.paralysisPenalty}，全招禁止溢出`, 詛咒:'全招取消普通牌效果', 暈眩:'王下次行動前無法支付',
  };
  b.title = describe(card.element) + (ailment ? ` · ${ailment} ${effects[ailment]}` : '');
  b.setAttribute('aria-label', `手牌 ${i+1} ${name}，${b.title}`);
  b.innerHTML = icon(card.element) + `<b>${name}</b>` +
    (ailment ? `<small>${ailment}</small>` : '');
}

function cardButton(card: Card) {
  const b = document.createElement('button');
  b.onclick = () => {
    const at = slots.indexOf(null);
    if (at < 0) return;
    slots[at] = card.id;
    preview();
    if (auto.checked && !cast.disabled) submit('cast');
  };
  return b;
}

const selected = () => slots.filter(id => id !== null);

function preview() {
  const state = displayed;
  const { player } = state;
  // 撤回淨化時只移除失去資格的牌，其他費用格與原手牌位置不動。
  const valid = game.payable(selected());
  slots = slots.map(id => id !== null && valid.includes(id) ? id : null);
  const ids = selected();
  const move = game.preview(ids);
  el('.stats').innerHTML = [
    ['sword', '攻擊', move.attack], ['shield', '護甲', move.shield],
    ['hour', '耗時', move.time], ['draw', '自抽', move.self],
  ].filter(([id,,n]) => n || id === 'sword').map(([id,name,n]) =>
    `<span role="img" aria-label="${name} ${n}" title="${name}">${icon(String(id))}${n}</span>`).join('');
  cast.textContent = move.name;
  cast.disabled = !move.ready;
  el('#slots').replaceChildren(...slots.map((id, i) => {
    const slot = document.createElement('button');
    const card = player.hand.find(c => c.id === id);
    const ailment = move.cleanse ? undefined : card?.ailment;
    slot.setAttribute('aria-label', `費用格 ${i+1} ${card ? card.element+(ailment ?? '')+'，點擊退回' : '空'}`);
    slot.disabled = !card;
    if (card) {
      slot.dataset.c = card.element;
      slot.title = describe(card.element);
      slot.innerHTML = icon(card.element) + (ailment ? `<small>${ailment}</small>` : '');
      slot.onclick = () => { slots[i] = null; preview(); };
    } else slot.textContent = '＋';
    return slot;
  }));
  Array.from(el('#hand').querySelectorAll('button')).forEach((b,i) => {
    showCard(b,player.hand[i],i,!!move.cleanse);
    b.classList.toggle('selected', ids.includes(player.hand[i].id));
    b.disabled = turn(state) !== 'player' || move.ready || ids.includes(player.hand[i].id) ||
      !valid.includes(player.hand[i].id);
  });
  hint.textContent = move.ready ? `點「${move.name}」出招，或點費用格退牌` :
    `${ids.length} / ${move.cost}　選擇要支付的手牌`;
  if (player.hand.length < move.cost) hint.textContent = '手牌不足，可凝氣或等待';
  if (move.noOverflow) hint.textContent += ' · 麻痺禁止溢出';
  if (move.cleanse) hint.textContent += ' · 全手淨化';
  if (!valid.length && player.hand.length) hint.textContent = '手牌暈眩，可等待白龍行動';
  if (turn(state) === 'end') hint.textContent = ending[state.outcome] + '，請重新開局';
}

cast.onclick = () => submit('cast');
el('#charge').onclick = () => submit('charge');
el('#wait').onclick = () => submit('wait');
el('#reset').onclick = start;
setupReplay(() => game);
start();
