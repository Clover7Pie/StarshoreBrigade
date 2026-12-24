import type { BattleSetup, BattleState } from '../core';
import { portraitBox, portraits } from '../../hunt/portraits';
import { html, icon } from '../ui/dom';
import { beast, bosses, heroes } from './facts';
import type { HandLayout } from './layout';
import type { Cue } from './session';

/** 場上的演員。票 17 用小人、首領和特效實作同一份介面，再到 view.ts 換掉 `StandIns`。 */
export interface Actors {
  readonly el: HTMLElement;
  /** ground 是角色腳底的高度，手牌區以上都是場景。 */
  place(layout: HandLayout, width: number): void;
  /** form 是首領現在的階段。每次畫面更新都會呼叫。 */
  render(state: BattleState, form: number): void;
  /** 和戰況變化同一刻收到。傷害、連數都在 `step` 裡。 */
  cue(cue: Cue): void;
  /** 場地中央的大字。 */
  shout(text: string, tone: 'good' | 'bad' | 'boss'): void;
}

const spots = [[.4, 0], [.3, -7], [.1, -7], [.2, -16]] as const;

/** 暫代的演員：舊版向量圖加姓名，只有衝上前、受擊、連數和傷害數字。 */
export class StandIns implements Actors {
  readonly el = html(`<div class="actors" aria-hidden="true"><div class="foe-body"></div><div class="crew"></div><div class="fx"></div></div>`);
  private readonly foe = this.el.querySelector<HTMLElement>('.foe-body')!;
  private readonly fx = this.el.querySelector<HTMLElement>('.fx')!;
  private readonly crew: HTMLElement[];
  private form = -1;

  constructor(private readonly setup: BattleSetup, private readonly me: number, private readonly calm: boolean) {
    this.crew = setup.seats.map(({ hero }, seat) => {
      const el = html(`<div class="mate ${seat === me ? 'me' : ''}"><svg class="body" viewBox="${portraitBox}">${portraits[hero]}</svg><span class="tag"><b>${heroes[hero].name}</b><i>${icon('heart')}<em></em></i></span></div>`);
      this.el.querySelector('.crew')!.append(el);
      return el;
    });
  }

  place(layout: HandLayout, width: number) {
    const ground = layout.rail - 4, tall = Math.min(170, (ground - 60) * .86);
    this.el.style.cssText = `--ground:${ground}px;--tall:${tall}px;--wide:${width}px`;
    this.crew.forEach((el, seat) => {
      const [x, y] = spots[seat]!;
      el.style.left = 40 + (width * .52 - 40) * x * 2 + 'px';
      el.style.top = ground + y + 'px';
      el.style.zIndex = String(20 + y);
    });
  }

  render(state: BattleState, form: number) {
    if (form !== this.form) { this.form = form; this.foe.innerHTML = beast(this.setup.boss, form); this.foe.dataset.form = String(form); }
    state.rows.forEach((row, seat) => {
      const el = this.crew[seat]!, text = String(row.health), number = el.querySelector('em')!;
      if (number.textContent !== text) number.textContent = text;
      const pose = row.health === 0 ? 'down' : row.state === 'ready' ? 'done' : '';
      if (el.dataset.pose !== pose) el.dataset.pose = pose;
    });
    this.foe.classList.toggle('down', state.boss === 0);
  }

  cue(cue: Cue) {
    if (cue.kind === 'wave') { for (const el of this.crew) el.classList.remove('dash'); this.pulse(this.foe, 'cast'); this.shout(bosses[this.setup.boss].moves[cue.entry.state.attack.form]!.title, 'boss'); return; }
    if (cue.kind === 'control' || cue.kind === 'end' || cue.entry.type === 'settle' && cue.kind !== 'step') return;
    const seat = cue.entry.type === 'move' ? cue.entry.seat : this.me, mate = this.crew[seat]!;
    if (cue.kind === 'windup') mate.classList.add('dash');
    if (cue.kind === 'rest') mate.classList.remove('dash');
    if (cue.kind !== 'step') return;
    const { step } = cue;
    if (step.kind === 'hit') { this.slash(seat, step.depth); this.combo(seat, step.depth); this.damage(step.blow.points, seat, step.depth); }
    if (step.kind === 'flames' || step.kind === 'bonus') this.damage(step.blow.points, seat, 3);
    if (step.kind === 'pursuit') { this.slash(seat, 4); this.word(seat, '追擊！'); this.damage(step.blow.points, seat, 4); }
    if (step.kind === 'counter') for (const hit of step.hits) this.damage(hit.blow.points, hit.seat, 2);
    if (step.kind === 'team-hit') this.damage(step.points, seat, 5);
    if (step.kind === 'loss') step.losses.forEach((loss, id) => {
      if (loss) { this.pulse(this.crew[id]!, 'hurt'); this.pop(`<b class="ol loss">−${loss}</b>`, this.crew[id]!); } else this.pop(`<b class="held">${icon('shield')}</b>`, this.crew[id]!);
    });
  }

  shout(text: string, tone: 'good' | 'bad' | 'boss') {
    this.fx.querySelector('.shout')?.remove();
    this.add(`<b class="ol shout" data-tone="${tone}">${text}</b>`, 1500);
  }
  private word(seat: number, text: string) { if (seat === this.me) this.shout(text, 'good'); }
  private combo(seat: number, depth: number) {
    if (seat !== this.me) { this.crew[seat]!.querySelector('.tally')?.remove(); return this.pop(`<b class="ol tally">${depth} 連</b>`, this.crew[seat]!); }
    this.fx.querySelectorAll('.combo-pop, .shout').forEach(el => el.remove());
    this.add(`<b class="ol combo-pop" data-heat="${Math.min(depth, 5)}" style="--size:${Math.min(96, 44 + depth * 9)}px">${depth}<small> 連！</small></b>`, 760);
  }
  private damage(points: number, seat: number, depth: number) {
    if (!points) return;
    const mine = seat === this.me, wobble = depth * 37 % 5 * 14 - 28;
    this.add(`<b class="ol damage ${mine ? 'mine' : ''}" style="--off:${mine ? wobble : wobble * 2.2 + 60}px;--rise:${mine ? 0 : -30}px;--size:${mine ? Math.min(46, 26 + depth * 4) : 18}px">${points}</b>`, 800);
    this.pulse(this.foe, mine && depth >= 3 ? 'jolt' : 'shake');
  }
  private slash(seat: number, depth: number) {
    if (this.calm) return;
    const mine = seat === this.me;
    this.add(`<i class="slash" style="--long:${mine ? 130 + depth * 34 : 90}px;--thick:${mine ? 7 + depth * 2 : 5}px;--turn:${depth % 2 ? -32 : 28}deg;--tint:var(--${['fire', 'ice', 'thunder', 'dark'][heroes[this.setup.seats[seat]!.hero].element]})"></i>`, 300);
  }
  private pop(source: string, to: HTMLElement) { const el = html(source); to.append(el); setTimeout(() => el.remove(), 900); }
  private add(source: string, life: number) { const el = html(source); this.fx.append(el); setTimeout(() => el.remove(), life); }
  private pulse(el: HTMLElement, name: string) {
    el.classList.remove('shake', 'jolt', 'cast', 'hurt');
    void el.offsetWidth;
    el.classList.add(name);
  }
}
