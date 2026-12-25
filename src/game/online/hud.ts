// 連線時疊在介面最上層的東西：聊天、斷線投票、房主轉移和代理的提示、倒數、其他人的游標。
// 這裡只管長什麼樣子和按了什麼，要做什麼由 club.ts 決定。玩家打的字一律用 textContent。
import { clampText, displayNames } from '../../online/identity';
import type { Choice, Room } from '../../online/room';
import { limitInput } from '../../online/typing';
import { html, icon } from '../ui/dom';

const bubble = '<svg class="ic" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M6 8H58V44H34L20 58V44H6Z"/><path fill="none" stroke="var(--cut,#0007)" stroke-width="5" d="M16 21H48M16 32H38"/></svg>';
const text = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, content: string) => Object.assign(document.createElement(tag), { className, textContent: content });

export interface HudActions {
  /** 說一句話。傳回 false 是沒送出去，打好的字留著。 */
  say(text: string): boolean;
  vote(seat: number, choice: Choice): void;
  force(seat: number, choice: 'ai' | 'open'): void;
  /** 從戰鬥中的退出鈕離開。只有轉移房主、戰場停住時才看得到。 */
  exit(): void;
  /** 聊天收起來了，把鍵盤還給戰鬥。 */
  refocus(): void;
}

export class Hud {
  readonly el = html(`<div class="crew-hud" hidden>
    <div id="pause" hidden role="status" aria-live="polite"><p id="pauseText"></p><p id="pauseCount"></p><ul id="votes" aria-label="斷線席位投票"></ul></div>
    <p class="crew-wait note" role="status" hidden>重新連線中，正在接回戰況…</p>
    <p id="proxyNote" hidden role="status"></p><p id="transferNote" hidden role="status"></p>
  </div>`);
  /** 房間和戰鬥共用同一個聊天室，換畫面時搬過去，打到一半的字和捲動位置都留著。 */
  readonly chat = html(`<section id="chat" class="crew-chat" aria-label="聊天室">
    <div id="chatBar"><button id="chatToggle" class="plate" aria-label="展開聊天室" aria-expanded="false">${bubble}<i></i></button><button id="exitBattle" class="plate" aria-label="退出房間" title="退出房間（之後可以回來）" hidden>${icon('back')}</button></div>
    <div id="chatPanel"><ol id="chatLog" role="log" aria-label="聊天室訊息"></ol>
      <form id="chatForm" aria-label="送出聊天訊息"><input id="chatText" name="chatText" aria-label="聊天訊息" autocomplete="off" enterkeyhint="send" placeholder="輸入訊息"><button class="plate" type="submit">送出</button></form></div>
  </section>`);
  /** 倒數和游標一直都在，換到戰場的那一刻「開始！」還看得到。 */
  private readonly over = html(`<div class="crew-over"><p id="countdown" role="status" aria-live="assertive"></p><div id="cursors" aria-hidden="true"></div></div>`);
  private readonly cursors = new Map<number, HTMLElement>();
  private open = false;
  private moving = false;
  private lines = '';
  private seen = { length: 0, key: '' };
  private ballots = '';
  private note = 0;

  constructor(ui: HTMLElement, private readonly act: HudActions) {
    ui.append(this.el, this.over);
    const input = this.find<HTMLInputElement>('chatText');
    limitInput(input, clampText);
    this.find('chatForm').addEventListener('submit', event => {
      event.preventDefault();
      const words = clampText(input.value);
      if (words && act.say(words)) input.value = '';
    });
    this.find('chatToggle').onclick = () => {
      this.open = !this.open;
      this.fold();
      if (this.open) input.focus(); else act.refocus();
    };
    this.find('exitBattle').onclick = () => act.exit();
    // 焦點在聊天和投票上時，按鍵不會同時拿去選牌；要比戰鬥畫面先掛上。
    addEventListener('keydown', event => {
      if (!(event.target instanceof Node) || !this.el.contains(event.target)) return;
      if (event.key !== 'Escape') return event.stopImmediatePropagation();
      if (!this.open || !this.chat.contains(event.target)) return;
      event.preventDefault(); event.stopImmediatePropagation();
      this.find('chatToggle').click();
    }, { capture: true });
  }

  private find<T extends HTMLElement = HTMLElement>(id: string): T {
    return (this.chat.querySelector<T>('#' + id) ?? this.el.querySelector<T>('#' + id) ?? this.over.querySelector<T>('#' + id))!;
  }
  get fighting() { return !this.el.hidden; }

  /** 開戰：聊天收成圖示，疊到戰場上。 */
  enter() { this.moving = false; this.open = false; delete this.el.dataset.moving; this.el.append(this.chat); this.el.hidden = false; this.fold(); }
  /** 房主斷線，正在找新房主：戰場停在原地，不能操作。 */
  freeze() { this.moving = true; this.open = false; this.el.dataset.moving = ''; this.fold(); }
  /** 離開戰場。聊天室由房間畫面接走。 */
  leave() { this.moving = false; this.open = false; delete this.el.dataset.moving; this.el.hidden = true; this.chat.remove(); this.fold(); }
  /** 還在等房主補給戰況。 */
  waiting(on: boolean) { this.el.querySelector<HTMLElement>('.crew-wait')!.hidden = !on; }

  private fold() {
    const folded = this.fighting && !this.open, toggle = this.find('chatToggle');
    this.chat.dataset.mode = this.fighting ? 'battle' : 'room';
    this.find('chatBar').hidden = !this.fighting;
    this.find('chatPanel').hidden = folded;
    // 平常從戰鬥選單退出；轉移房主時戰鬥停住了，才需要這一顆。
    this.find('exitBattle').hidden = !this.moving;
    toggle.setAttribute('aria-expanded', String(!folded));
    toggle.setAttribute('aria-label', folded ? '展開聊天室' : '收合聊天室');
    if (!folded) toggle.classList.remove('flash');
  }

  /** 離開房間：清掉這間房留下的東西。 */
  clear() {
    this.lines = ''; this.seen = { length: 0, key: '' }; this.ballots = '';
    this.find('chatLog').replaceChildren(); this.find<HTMLInputElement>('chatText').value = '';
    this.find('chatToggle').classList.remove('flash');
    this.find('votes').replaceChildren();
    for (const id of ['pause', 'proxyNote', 'transferNote']) this.find(id).hidden = true;
    clearTimeout(this.note);
    this.count('');
    this.clearCursors();
  }

  // ── 聊天 ──
  paintChat(room: Room, me: number) {
    const last = room.chat.at(-1), key = last ? last.from + '\n' + last.text : '';
    const fresh = !!last && last.from !== me && (room.chat.length > this.seen.length || room.chat.length === this.seen.length && key !== this.seen.key);
    this.seen = { length: room.chat.length, key };
    if (fresh && this.fighting && !this.open) {
      // 先移除再重新加上，動畫跑完後的下一則新訊息才會再閃一次。
      const toggle = this.find('chatToggle');
      toggle.classList.remove('flash');
      void toggle.offsetWidth;
      toggle.classList.add('flash');
    }
    // 內容沒變就不重畫，倒數期間才不會每秒取消選取或打斷捲動。
    const suffix = new Map(displayNames(room.members).map(row => [row.id, row.suffix])), lines = JSON.stringify([room.chat, [...suffix]]);
    if (lines === this.lines) return;
    this.lines = lines;
    const log = this.find('chatLog'), stuck = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    log.replaceChildren(...room.chat.map(line => {
      const item = document.createElement('li'), twin = suffix.get(line.from);
      item.append(text('i', 'dot c' + line.color, ''), text('b', '', line.name));
      if (twin) item.append(text('small', 'twin', twin));
      item.append(text('span', '', line.text));
      return item;
    }));
    if (stuck) log.scrollTop = log.scrollHeight;
  }

  // ── 倒數 ──
  count(value: string) {
    const el = this.find('countdown');
    if (el.textContent === value) return;
    el.textContent = value;
    el.classList.remove('tick'); void el.offsetWidth; if (value) el.classList.add('tick');
  }

  // ── 暫停、投票、提示 ──
  /** 停住戰場的說明；null 是沒有停。 */
  pause(words: string | null, count = 0) {
    this.find('pause').hidden = words === null;
    if (words === null) return;
    this.find('pauseText').textContent = words;
    this.find('pauseCount').textContent = count > 0 ? String(count) : '';
  }
  proxy(names: readonly string[]) {
    const el = this.find('proxyNote'), words = names.length ? names.join('、') + ' 由 AI 代理中，可隨時用憑證回來接手' : '';
    if (el.textContent !== words) el.textContent = words;
    el.hidden = !words;
  }
  /** 換了房主：說明幾秒。 */
  told(words: string) {
    const el = this.find('transferNote');
    el.textContent = words; el.hidden = false;
    clearTimeout(this.note);
    this.note = window.setTimeout(() => { el.hidden = true; }, 9000);
  }
  /** 每個斷線的席位各自一份投票：在線的人選等待、AI 代理或開放席位，房主另有強制。 */
  votes(room: Room, me: number, away: Room['members']) {
    const voters = room.members.filter(member => !member.away), names = new Map(displayNames(room.members).map(row => [row.id, row.name]));
    const mine = (seat: number) => room.votes[seat]?.[me] ?? 'wait', count = (seat: number, choice: Choice) => voters.filter(voter => room.votes[seat]?.[voter.id] === choice).length;
    const now = JSON.stringify([away.map(({ id, open }) => [id, open, mine(id), count(id, 'ai'), count(id, 'open')]), voters.length, me === room.host]);
    if (now === this.ballots) return;
    this.ballots = now;
    this.find('votes').replaceChildren(...away.map(({ id, name, open }) => {
      const item = document.createElement('li'), label = names.get(id) ?? name;
      item.append(text('span', 'who', label));
      // 已開放：不能再選，等新玩家接手（原玩家仍可用憑證回來）。
      if (open) { item.append(text('span', 'tally', '已開放，等待新玩家加入')); return item; }
      const row = text('span', 'choices', ''), button = (words: string, press: () => void, extra = '') => {
        const one = text('button', 'plate' + extra, words);
        one.type = 'button'; one.setAttribute('aria-label', `${words}（${label}）`); one.onclick = press;
        row.append(one);
        return one;
      };
      for (const [choice, words] of [['wait', '等待'], ['ai', 'AI 代理'], ['open', '開放席位']] as const) button(words, () => this.act.vote(id, choice)).setAttribute('aria-pressed', String(mine(id) === choice));
      if (me === room.host) for (const [choice, words] of [['ai', '強制 AI 代理'], ['open', '強制開放席位']] as const) button(words, () => this.act.force(id, choice), ' force');
      item.append(text('span', 'tally', `AI 代理 ${count(id, 'ai')}／${voters.length} 人、開放席位 ${count(id, 'open')}／${voters.length} 人；要全部在線的人選同一項才成立`), row);
      return item;
    }));
  }

  // ── 其他玩家的游標。位置用畫面比例表示，不同大小的視窗看到的相對位置一致 ──
  cursor(room: Room, id: number, x: number | null, y: number | null) {
    let item = this.cursors.get(id);
    // 戰鬥中看不到隊友的牌，游標沒有意義，改由隊友牌顯示「正在選牌」。
    if (this.fighting || x === null || y === null) { if (item) item.hidden = true; return; }
    if (!item) {
      item = text('div', 'cursor', '');
      item.append(text('i', 'arrow', ''), document.createElement('span'));
      item.dataset.moves = '0';
      this.cursors.set(id, item);
      this.find('cursors').append(item);
      this.syncCursors(room);
    }
    item.hidden = false;
    item.style.left = x * 100 + '%'; item.style.top = y * 100 + '%';
    item.dataset.moves = String(Number(item.dataset.moves) + 1);
  }
  /** 名字與顏色跟著房間狀態更新；離開的人游標消失。 */
  syncCursors(room: Room) {
    const names = new Map(displayNames(room.members).map(row => [row.id, row.name]));
    for (const [id, item] of this.cursors) {
      const member = room.members.find(one => one.id === id);
      if (!member) { item.remove(); this.cursors.delete(id); continue; }
      if (member.away) item.hidden = true;
      item.querySelector('.arrow')!.className = 'arrow c' + member.color;
      item.querySelector('span')!.textContent = names.get(id) ?? member.name;
    }
  }
  clearCursors() { for (const item of this.cursors.values()) item.remove(); this.cursors.clear(); }
}
