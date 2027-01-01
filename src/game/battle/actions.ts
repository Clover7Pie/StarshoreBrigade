import { maxCharge } from '../../hunt/balance';
import { type Battle, type BattleSetup, type BattleState, type Command, describeRefusal, type Refusal, roarOf, type SeatOptions } from '../core';
import { html, icon } from '../ui/dom';
import type { Explain, Told } from './explain';
import { bill, heroes, type Standing } from './facts';
import { tint } from './faces';
import { blastIn } from './show/bombs';
import { badge, skillText, wardText } from './skills';

/** 援護現在的情況，由 view.ts 整理。 */
export interface AidView {
  /** 正在選要斬的牌。 */
  readonly open: boolean;
  /** 已經選好一張。 */
  readonly picked: boolean;
  /** 有人可以援護。 */
  readonly wanted: boolean;
  /** 只剩電腦隊友在等，可以保留援護。 */
  readonly keep: boolean;
}
export interface ActionsHost {
  send(command: Command): void;
  /** 援護斬鈕：開啟選牌，選牌時按下是返回。 */
  aid(): void;
  cut(): void;
  /** 連線的訪客：下一波由房主決定，按鈕只說在等誰。 */
  readonly follower?: boolean;
}
interface Pick { tone: string; icon: string; name: string; label: string; look?: string; /** 長按的說明。 */ what?: string; /** 只能看，不能按。 */ still?: boolean; /** 會倒下。 */ fatal?: boolean; /** 剛出現時多久不收點擊（毫秒）。 */ guard?: number; run(): void }
type Shown = 'on' | 'wait' | 'off';

/** 同一格在這段時間內連點，算同一串（毫秒）。 */
const streakTime = 600;
/** 這一波已經沒有自己的事。 */
const over = new Set<Refusal | null>(['stopped', 'settling', 'wave-over', 'boss-down']);
const medal = (look: string, picture = '') => html<HTMLButtonElement>(`<button class="medal ${look}"><svg class="frame"><use href="#f-medal"/></svg><span class="pic">${picture}</span><span class="name ol"></span></button>`);
const put = (el: Element, name: string, value: string) => { if (el.getAttribute(name) !== value) el.setAttribute(name, value); };

/**
 * 連點的防護：手指在同一格連點，途中按鈕換成別的，後面幾下都不算。
 * 只管主動技和護符換成別的、或別的換成主動技，其他按鈕換上來照樣馬上可以按。
 */
function gate(slot: HTMLElement) {
  const guarded = (what: string) => what === 'skill' || what === 'ward';
  let at = -1e9, first = '', stray = false;
  slot.addEventListener('pointerdown', event => {
    const now = performance.now(), on = (event.target as Element).closest<HTMLElement>('[data-what]')?.dataset.what ?? '';
    if (now - at > streakTime) first = on;
    stray = first !== on && (guarded(first) || guarded(on));
    at = now;
  }, { capture: true });
  // 鍵盤和螢幕閱讀器的 detail 是 0，不算連點。
  slot.addEventListener('click', event => { if (event.detail && stray) event.stopPropagation(); }, { capture: true });
}

/**
 * 右下角的一欄，由下往上：主按鈕、援護斬、護符，最上面偶爾多一格主動技。
 * - 主按鈕：平常是主動技；可以收招時是收招、追擊，這時還能放的主動技改放最上面一格，兩個都按得到。
 * - 護符那一格：已經守住、可以追擊時護符用不到，改放「繼續配對」，和追擊中間隔著援護斬。
 */
export class Actions {
  readonly el = html(`<div class="acts"><div class="act-more"></div><div class="act-ward"></div><div class="act-aid"></div><div class="act-main"></div></div>`);
  private readonly slot = (name: string) => this.el.querySelector<HTMLElement>('.act-' + name)!;
  private readonly main = this.slot('main');
  private readonly aid: HTMLButtonElement | null = null;
  private readonly skill = medal('skill', '');
  private readonly ward = medal('ward', badge('ward'));
  private readonly onward = medal('onward ready', icon('pair'));
  private key = '';
  private pick: Pick | null = null;
  private button: HTMLButtonElement | null = null;
  private born = 0;
  private seat = 0;
  private options: SeatOptions | null = null;
  /** 出招途中一律回答「等這一招播完」，按鈕先沿用出招前的樣子，才不會每一招都閃一下。 */
  private readonly looks: Record<'skill' | 'ward', Shown> = { skill: 'off', ward: 'off' };

  private get battle() { return this.session.battle; }

  /** 連線時戰況可能整份換掉，所以每次都跟 session 要現在的。 */
  constructor(private readonly session: { readonly battle: Battle }, private readonly setup: BattleSetup, private readonly host: ActionsHost, private readonly explain: Explain) {
    this.skill.dataset.what = 'skill'; this.ward.dataset.what = 'ward'; this.onward.dataset.what = 'onward';
    this.onward.querySelector('.name')!.textContent = '繼續配對';
    this.onward.ariaLabel = '繼續配對，再打一對，就不能追擊了';
    this.ward.querySelector('.name')!.textContent = '護符';
    this.slot('ward').append(this.ward, this.onward);
    this.onward.onclick = () => host.send({ kind: 'continue', seat: this.seat });
    for (const [button, kind] of [[this.skill, 'active'], [this.ward, 'ward']] as const) {
      const told = () => this.told(kind);
      button.onclick = () => { if (this.battle.refusal({ kind, seat: this.seat })) explain.refuse(told()); else { explain.hide(); host.send({ kind, seat: this.seat }); } };
      explain.attach(button, told);
    }
    explain.attach(this.onward, () => ({ name: '繼續配對', what: '再打一對，就不能追擊了' }));
    for (const name of ['main', 'ward', 'more']) gate(this.slot(name));
    if (setup.seats.length < 2) return;
    this.aid = medal('aid-slot');
    this.aid.onclick = () => host.aid();
    explain.attach(this.aid, () => ({ name: '援護斬', what: this.aid!.dataset.mode === 'back' ? '返回，不斬' : '全隊一場一次，請守住的人斬一張牌',
      why: { used: '已經用掉了', kept: '現在沒有人需要' }[this.aid!.dataset.mode!] }));
    this.slot('aid').append(this.aid);
  }

  /** quiet 時不放主按鈕：剛離開援護選牌，手指可能還在同一個位置連點。 */
  render(state: BattleState, seat: number, now: Standing, ended: boolean, aid: AidView, quiet: boolean) {
    // 換成操作另一席，出招前的樣子不能沿用。
    if (seat !== this.seat) this.looks.skill = this.looks.ward = 'off';
    this.seat = seat;
    this.options = this.battle.options(seat);
    this.renderAid(state, aid);
    const pick = this.pick = quiet ? null : this.choose(state, seat, now, ended, aid);
    const free = !quiet && !ended && !aid.open && !over.has(this.options.active);
    const home = !free ? null : !pick ? 'main' : !this.options.active ? 'more' : null;
    this.renderMain(pick, home === 'main');
    if (home !== 'more') { if (this.skill.parentElement === this.slot('more')) this.skill.remove(); }
    else if (this.skill.parentElement !== this.slot('more')) this.slot('more').append(this.skill);
    this.renderSkill(state, home === 'main');
    this.renderWard(state, ended || aid.open);
    this.explain.refresh();
  }

  private renderMain(pick: Pick | null, skill: boolean) {
    const key = pick ? pick.name + pick.tone + pick.icon : skill ? 'skill' : '';
    if (key !== this.key) {
      this.key = key;
      this.main.replaceChildren();
      this.button = null;
      if (skill) this.main.append(this.skill);
      if (pick) {
        this.button = html<HTMLButtonElement>(pick.tone === 'go'
          ? `<button class="go next-go" autofocus data-what="go"><span class="ol">${pick.name}</span></button>`
          : `<button class="medal main ready ${pick.look ?? 'end-turn'}" data-what="end" data-tone="${pick.tone}"><svg class="frame"><use href="#f-medal"/></svg>${icon(pick.icon)}<span class="name ol">${pick.name}</span>${pick.fatal ? '<b class="doom">會倒下！</b>' : ''}</button>`);
        this.button.disabled = !!pick.still;
        this.born = performance.now();
        this.button.onclick = event => { if (!event.detail || performance.now() - this.born >= (this.pick?.guard ?? 0)) this.pick?.run(); };
        if (pick.what) this.explain.attach(this.button, () => ({ name: this.pick?.name ?? '', what: this.pick?.what ?? '' }));
        this.main.append(this.button);
      }
    }
    if (pick && this.button!.ariaLabel !== pick.label) this.button!.ariaLabel = pick.label;
  }

  /** 按鈕現在的樣子。wait 是可以用、但要等這一招播完。 */
  private look(kind: 'skill' | 'ward', why: Refusal | null): Shown {
    const before = this.looks[kind];
    return this.looks[kind] = why === null ? 'on' : why === 'busy' ? before === 'off' ? 'off' : 'wait' : 'off';
  }

  private renderSkill(state: BattleState, big: boolean) {
    const { hero } = this.setup.seats[this.seat]!, row = state.rows[this.seat]!, { skill } = this, why = this.options!.active;
    if (skill.dataset.hero !== hero) {
      skill.dataset.hero = hero;
      skill.querySelector('.pic')!.innerHTML = `<i class="fill"></i>${badge('skill-' + hero)}`;
      skill.querySelector('.name')!.textContent = heroes[hero].active;
      skill.style.setProperty('--m', `var(--${tint(hero)})`);
      skill.style.setProperty('--m-lo', `var(--${tint(hero)}-lo)`);
    }
    const look = this.look('skill', why), full = row.charge / maxCharge;
    skill.classList.toggle('main', big);
    skill.classList.toggle('ready', look === 'on');
    put(skill, 'data-look', look);
    // 充能沒滿時由下往上填色，不寫數字。滿了卻不能放，就整個是灰的。
    skill.style.setProperty('--full', String(full < 1 ? full : 0));
    this.label(skill, 'active');
  }

  private renderWard(state: BattleState, away: boolean) {
    const { ward, onward } = this, { ward: why, follow, continue: more } = this.options!;
    const choice = follow === null && more === null;
    ward.hidden = choice;
    onward.hidden = !choice;
    this.slot('ward').style.visibility = away ? 'hidden' : '';
    const used = !state.rows[this.seat]!.ward, look = this.look('ward', why);
    put(ward, 'data-look', used ? 'off' : look);
    // 沒牌可配、又還沒守住，是護符最有用的時候，這時才發亮。
    ward.classList.toggle('ready', look === 'on' && this.options!.pair !== null);
    const name = used ? '已用掉' : '護符', label = ward.querySelector('.name')!;
    if (label.textContent !== name) label.textContent = name;
    this.label(ward, 'ward');
  }

  private told(kind: 'active' | 'ward'): Told {
    const { hero } = this.setup.seats[this.seat]!, why = this.battle.refusal({ kind, seat: this.seat }), more = this.options?.pair === null;
    return { name: kind === 'ward' ? '護符' : heroes[hero].active, what: kind === 'ward' ? wardText(more) : skillText[hero], why: why ? describeRefusal(why) : undefined };
  }
  private label(button: HTMLElement, kind: 'active' | 'ward') {
    const { name, what, why } = this.told(kind);
    put(button, 'aria-label', `${kind === 'active' ? '主動技' : ''}${name}，${what}${why ? `，不能用：${why}` : '，可以用'}`);
    put(button, 'aria-disabled', String(!!why));
  }

  private renderAid(state: BattleState, { open, wanted }: AidView) {
    if (!this.aid) return;
    const mode = open ? 'back' : !state.aid ? 'used' : wanted ? 'call' : 'kept';
    if (this.aid.dataset.mode === mode) return;
    this.aid.dataset.mode = mode;
    this.aid.classList.toggle('ready', mode === 'call');
    this.aid.querySelector('.pic')!.innerHTML = icon(open ? 'back' : 'rescue');
    this.aid.querySelector('.name')!.textContent = { back: '返回', used: '已用掉', call: '援護斬', kept: '援護斬' }[mode];
    this.aid.ariaLabel = { back: '返回，不斬', used: '援護斬，這場已經用掉了', call: '援護斬，有人求援，點一下選牌', kept: '援護斬，全隊一場一次，還沒用' }[mode];
  }

  /** 播完、可以操作才出現，出招途中點不到。 */
  private choose(state: BattleState, seat: number, now: Standing, ended: boolean, aid: AidView): Pick | null {
    const { host } = this, { send } = host;
    // 打贏或有人倒下時沒有下一波，接下來的選擇都在結算畫面。
    if (ended) return this.battle.refusal({ kind: 'next' }) ? null : host.follower ? { tone: 'go', icon: '', name: '等待房主', label: '等待房主進下一波', still: true, run: () => {} } : { tone: 'go', icon: '', name: '下一波', label: '下一波', run: () => send({ kind: 'next' }) };
    if (aid.open) return aid.picked ? { tone: 'aid', icon: 'rescue', name: '斬！', label: '斬這一張', look: 'cut-now', run: () => host.cut() } : null;
    const { finish, settle, follow } = this.options!;
    if (finish && settle) return aid.keep
      ? { tone: 'keep', icon: 'shield', name: '保留援護', label: '保留援護，隊友直接收招', look: 'keep-aid', what: '這次不援護，隊友直接收招', guard: 600, run: () => send({ kind: 'keep-aid' }) } : null;
    const kind = finish ? 'settle' as const : 'finish' as const, { total: loss, moon } = bill(now, state.rows[seat]!.health), bomb = blastIn(this.setup.boss), run = () => send({ kind, seat });
    if (!follow) return { tone: 'safe', icon: 'chase', name: '追擊', label: '守住了，追擊並收招', what: roarOf(this.setup.boss, state) && !state.moonHits.includes(seat) ? '補一刀打月亮，然後收招' : '補一刀，然後收招', run };
    // 扣完就倒下的，圖案、字樣、外框都和一般扣血不同，不只差在顏色。
    if (loss && loss >= state.rows[seat]!.health) return { tone: 'fatal', icon: 'fall', name: `收招 −${loss}`, label: `收招，會扣 ${loss} 血，會倒下`, what: '現在收招會倒下', fatal: true, run };
    return loss ? { tone: 'hurt', icon: 'end', name: `收招 −${loss}`, label: `收招，會扣 ${loss} 血`, what: now.loss ? '還沒守住，現在收招會受傷' : moon ? '守住了，但月亮會砸下來' : !bomb ? '還沒守住，現在收招會受傷' : `守住了，但留著的${bomb.name}會爆開`, run }
      : { tone: 'safe', icon: 'end', name: '收招', label: '收招', what: '守住了，結束出招', run };
  }
}
