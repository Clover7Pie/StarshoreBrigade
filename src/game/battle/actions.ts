import type { Battle, BattleState, Command } from '../core';
import { html, icon } from '../ui/dom';
import type { Standing } from './facts';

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
  leave(): void;
  /** 援護斬鈕：開啟選牌，選牌時按下是返回。 */
  aid(): void;
  cut(): void;
}
interface Pick { tone: string; icon: string; name: string; label: string; look?: string; /** 剛出現時多久不收點擊（毫秒）。 */ guard?: number; run(): void }

/**
 * 右下角的一欄，由下往上：主按鈕（收招、追擊、下一波）、援護斬。每一格的用途固定，按鈕不會在手指底下換成別的。
 * 後半段的主動技放主按鈕那一格（沒有收招可按時），護符放在援護斬上面。
 */
export class Actions {
  readonly el = html(`<div class="acts"><div class="act-main"></div></div>`);
  private readonly main = this.el.querySelector<HTMLElement>('.act-main')!;
  private readonly aid: HTMLButtonElement | null = null;
  private key = '';
  private pick: Pick | null = null;
  private button: HTMLButtonElement | null = null;
  private born = 0;

  constructor(private readonly battle: Battle, crew: number, private readonly host: ActionsHost) {
    if (crew < 2) return;
    this.aid = html<HTMLButtonElement>(`<button class="medal aid-slot"><svg class="frame"><use href="#f-medal"/></svg><span class="pic"></span><span class="name ol"></span></button>`);
    this.aid.onclick = () => host.aid();
    this.el.prepend(this.aid);
  }

  /** quiet 時不放主按鈕：剛離開援護選牌，手指可能還在同一個位置連點。 */
  render(state: BattleState, seat: number, now: Standing, ended: boolean, aid: AidView, quiet: boolean) {
    this.renderAid(state, aid);
    const pick = this.pick = quiet ? null : this.choose(state, seat, now, ended, aid), key = pick ? pick.name + pick.tone + pick.icon : '';
    if (key !== this.key) {
      this.key = key;
      this.main.replaceChildren();
      this.button = null;
      if (pick) {
        this.button = html<HTMLButtonElement>(pick.tone === 'go'
          ? `<button class="go next-go" autofocus><span class="ol">${pick.name}</span></button>`
          : `<button class="medal main ready ${pick.look ?? 'end-turn'}" data-tone="${pick.tone}"><svg class="frame"><use href="#f-medal"/></svg>${icon(pick.icon)}<span class="name ol">${pick.name}</span></button>`);
        this.born = performance.now();
        this.button.onclick = event => { if (!event.detail || performance.now() - this.born >= (this.pick?.guard ?? 0)) this.pick?.run(); };
        this.main.append(this.button);
      }
    }
    if (pick && this.button!.ariaLabel !== pick.label) this.button!.ariaLabel = pick.label;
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
    if (ended) {
      if (!state.boss) return { tone: 'go', icon: '', name: '回港口', label: '打贏了，回港口', run: () => host.leave() };
      const onward = !this.battle.refusal({ kind: 'next' });
      return onward ? { tone: 'go', icon: '', name: '下一波', label: '下一波', run: () => send({ kind: 'next' }) }
        : { tone: 'go', icon: '', name: '再試一次', label: '有人倒下了，這一波再試一次', run: () => send({ kind: 'retry' }) };
    }
    if (aid.open) return aid.picked ? { tone: 'aid', icon: 'rescue', name: '斬！', label: '斬這一張', look: 'cut-now', run: () => host.cut() } : null;
    const { finish, settle, follow } = this.battle.options(seat);
    if (finish && settle) return aid.keep
      ? { tone: 'keep', icon: 'shield', name: '保留援護', label: '保留援護，隊友直接收招', look: 'keep-aid', guard: 600, run: () => send({ kind: 'keep-aid' }) } : null;
    const kind = finish ? 'settle' as const : 'finish' as const, loss = now.loss + now.markLoss;
    if (!follow) return { tone: 'safe', icon: 'chase', name: '追擊', label: '守住了，追擊並收招', run: () => send({ kind, seat }) };
    return loss ? { tone: 'hurt', icon: 'end', name: `收招 −${loss}`, label: `收招，會扣 ${loss} 血`, run: () => send({ kind, seat }) }
      : { tone: 'safe', icon: 'end', name: '收招', label: '收招', run: () => send({ kind, seat }) };
  }
}
