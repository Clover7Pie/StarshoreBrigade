import type { BattleSetup, BattleState } from '../core';
import { maxCharge } from '../../hunt/balance';
import { html, icon } from '../ui/dom';
import type { AidPreview } from './aid';
import { battleOf } from '../bosses/battle';
import { bill, bosses, cardName, heroes, type Standing } from './facts';
import { cardImage, face, mendTag, tint } from './faces';
import type { HandLayout } from './layout';
import { blastIn, blastTag } from './show/bombs';
import { casingIn, freedTag } from './show/casing';
import { gatherOf, gatherSaid, gatherTag } from './show/gather';
import { lunarTag, moonOf, moonSaid, moonTag } from './show/lunar';
import type { Web } from './show/web';
import { forecastOf, raised, raisedTag } from './show/weather';
import { flowOf, flowRing, flowSaid, flowTag, zoneOf } from './show/flow';

type Boss = Parameters<typeof cardName>[0];
const mini = (boss: Boss, color: number) => `<img src="${cardImage(boss, color)}" alt="">`;

/** 手牌上緣的一條：現在是誰的牌、還差幾張守住、會扣的血、還能配幾次。按住預覽時整條換成合攏後的牌，不佔場景的位置。 */
export class Rail {
  readonly el = html(`<div class="rail">
    <div class="mine" role="img"><span class="pic"></span><b></b><i class="charge"><i></i></i></div>
    <div class="guard" role="img"></div><div class="life" role="img"></div><div class="turns" role="img"></div>
    <div class="peek" hidden></div></div>`);
  private readonly part = (name: string) => this.el.querySelector<HTMLElement>('.' + name)!;
  private key = '';

  constructor(private readonly setup: BattleSetup, private readonly web: Web | null = null) {}

  render(state: BattleState, seat: number, now: Standing, layout: HandLayout, plan: AidPreview | null, aiding: boolean) {
    const row = state.rows[seat]!, playing = state.phase === 'play', { total: loss, moon, cards } = bill(now, row.health);
    const key = JSON.stringify([state.attack.form, seat, row.charge, aiding, row.health, row.pairs, row.state, playing, now, layout.rail, layout.right, plan]);
    if (key === this.key) return;
    this.key = key;
    this.el.style.cssText = `top:${layout.rail}px;width:${layout.right - 6}px`;
    // 最窄的手機擠一點，扣血的數字才不會被配對次數蓋住。
    // 有炸彈的首領多一塊標籤，小手機整場都用擠的排法，不會打到一半跳動。
    this.el.classList.toggle('tight', layout.right < (blastIn(this.setup.boss) || moonOf(this.setup.boss) ? 620 : 500));
    this.el.classList.toggle('tiny', layout.right < 500);
    const mine = this.part('mine'), { hero } = this.setup.seats[seat]!, full = row.charge >= maxCharge;
    if (mine.dataset.seat !== String(seat)) {
      mine.dataset.seat = String(seat);
      mine.style.setProperty('--tint', `var(--${tint(hero)})`);
      mine.querySelector('.pic')!.innerHTML = face(hero);
      mine.querySelector('b')!.textContent = heroes[hero].name;
    }
    mine.querySelector<HTMLElement>('.charge')!.style.setProperty('--full', String(row.charge / maxCharge));
    mine.querySelector('.charge')!.classList.toggle('full', full);
    mine.ariaLabel = `${aiding ? '援護' : '你操作'}${heroes[hero].name}，${full ? '充能滿了' : `充能 ${row.charge}／${maxCharge}`}`;
    const guard = this.part('guard'), life = this.part('life'), turns = this.part('turns'), peek = this.part('peek');
    // 會爆開的標記（炸彈）扣的血另外標：框內守住了，血還是會少。
    const blast = now.markLoss ? blastIn(this.setup.boss) : undefined, armed = playing && now.safe && (!!blast || !!moon), left = moon ? '還有月亮' : `還有${blast?.name}`;
    guard.classList.toggle('ok', now.safe); guard.classList.toggle('armed', armed);
    guard.innerHTML = `${icon('shield')}<span>${armed ? `守住，${left}` : now.safe ? '守住了！' : `再消 <em>${now.outside}</em> 張守住`}</span>`;
    guard.ariaLabel = armed ? `已經守住，但${left}` : now.safe ? '已經守住' : `還要消 ${now.outside} 張才守住`;
    // 第一對出手前只輕輕標出，打完還沒守住才加重，開場先看得到能做什麼。
    const early = playing && row.pairs === 2;
    // 沒牌可配、收招就倒下：血格換成骷髏和字，不只是數字變大。
    const doomed = playing && row.state === 'offer' && loss >= row.health;
    life.classList.toggle('early', early);
    life.classList.toggle('doomed', doomed);
    life.innerHTML = `${icon('heart')}<span class="pips">${Array.from({ length: row.health }, (_, i) => `<i${playing && i >= row.health - loss ? ' class="risk"' : ''}></i>`).join('')}</span>${doomed ? `${icon('fall')}<b>會倒下</b>` : playing && loss ? `${(blast || moon) && !cards ? '' : `<b>−${loss}</b>`}${blast ? blastTag(blast, now.markLoss, !!now.loss) : ''}${moon ? lunarTag(this.setup.boss, moon, !!cards) : ''}` : ''}`;
    life.ariaLabel = `血量 ${row.health}${playing && loss ? `，現在收招會扣 ${loss}${blast ? `，其中${blast.name} ${now.markLoss}` : ''}${moon ? `，其中月亮 ${moon}` : ''}${doomed ? '，會倒下' : ''}` : ''}`;
    // 有特殊打法的首領，把這一對打下去會怎樣直接寫在上面。
    const omen = battleOf(this.setup.boss).mechanic?.pairs?.(state, seat);
    turns.innerHTML = [2, 1].map((n, i) => `<i class="${row.pairs >= n ? '' : 'used'}">${icon('pair')}${omen ? `<b class="omen ${omen.tags[i]!.startsWith('−') ? 'bad' : 'good'}">${omen.tags[i]}</b>` : ''}</i>`).join('');
    turns.classList.toggle('told-pairs', !!omen);
    turns.ariaLabel = `還能配 ${row.pairs} 對${omen ? '，' + omen.say : ''}`;
    turns.classList.toggle('off', aiding);
    mine.style.visibility = plan ? 'hidden' : '';
    mine.ariaHidden = guard.ariaHidden = life.ariaHidden = turns.ariaHidden = plan ? 'true' : null;
    peek.hidden = !plan;
    if (!plan) return;
    const { hand, chain, safe } = plan, { total: lost, moon: fallen, cards: struck } = bill(plan, row.health), cells = Math.max(hand.length, row.defense);
    // 首領會回血時多一塊標籤。最窄的手機不寫名字，牌才看得清楚。
    const { heal = 0, freed = 0, moved = [], gathered } = plan, joint = gathered ? gatherOf(this.setup.boss) : undefined, flow = moved.length ? flowOf(this.setup.boss) : undefined, way = zoneOf(this.setup.boss, row.hand)?.way ?? 1, tight = layout.right < 600, casing = freed ? casingIn(this.setup.boss) : undefined, brief = tight && cells > 12, pulls = this.web?.tag(seat, plan, tight), sky = forecastOf(this.setup.boss, state)?.now, up = raised(sky, row.hand, hand), bang = plan.markLoss && !plan.defeats ? blastIn(this.setup.boss) : undefined, room = (casing ? brief ? 68 : 104 : 0) + (heal ? tight ? 62 : 104 : 0) + (flow ? tight ? 42 : 96 : 0) + (bang && plan.loss || fallen ? 62 : 0) + (plan.moon ? plan.moon.kind === 'break' ? 88 : 80 : 0) + (joint ? gathered!.full ? 88 : tight ? 48 : 76 : 0) + (pulls ? pulls.wide + 12 : 0) + (up ? 92 : 0);
    const width = Math.min(26, (layout.right - 40 - 200 - room) / cells - 2);
    peek.classList.toggle('bad', !safe);
    peek.style.setProperty('--mw', width.toFixed(2) + 'px');
    peek.innerHTML = `<b class="ol combo">${chain}<small> 連</small></b><span class="minis">${Array.from({ length: cells }, (_, i) =>
      `<i class="${i < row.defense ? 'in' : ''}${flow && moved.includes(i) ? ' moved' : ''}">${hand[i] ? mini(this.setup.boss, hand[i]!.color) : ''}</i>`).join('')}${flow ? flowRing(way, moved, +width.toFixed(2)) : ''}</span>${flow ? flowTag(flow, tight) : ''}${heal ? mendTag(this.setup.boss, heal, tight ? '' : bosses[this.setup.boss].short) : ''}${casing ? freedTag(casing, freed, brief) : ''}${joint ? gatherTag(joint, gathered!, tight) : ''}${plan.moon ? moonTag(this.setup.boss, plan.moon) : ''}${pulls?.html ?? ''}${up ? raisedTag(sky!) : ''}<span class="fate">${
      plan.defeats ? icon('swords') + '打倒！' : safe ? icon('shield') + '守住！' : icon('heart')}${lost && !plan.defeats ? `${(bang || fallen) && !struck ? '' : `<em>−${lost}</em>`}${bang ? blastTag(bang, plan.markLoss, !!plan.loss) : ''}${fallen ? lunarTag(this.setup.boss, fallen, !!struck) : ''}` : ''}</span>`;
  }

  /** 預覽的文字版。 */
  static describe(boss: Boss, plan: AidPreview, also = '', health = Infinity) {
    const counts = plan.hand.reduce((all, card) => all.set(card.color, (all.get(card.color) ?? 0) + 1), new Map<number, number>());
    const { total: lost, moon } = bill(plan, health), blast = plan.markLoss ? blastIn(boss) : undefined, casing = plan.freed ? casingIn(boss) : undefined, flow = flowOf(boss), gather = plan.gathered ? gatherOf(boss) : undefined;
    return [`預覽：打 ${plan.chain} 連，剩 ${plan.hand.length} 張`, casing ? `${casing.name} ${plan.freed} 張` : '', flow && plan.moved ? flowSaid(flow, plan.moved) : '', gather ? gatherSaid(gather, plan.gathered!) : '', plan.moon ? moonSaid(plan.moon) : '', also, [...counts].map(([color, n]) => `${cardName(boss, color)} ${n}`).join('、'),
      plan.defeats ? '會打倒首領' : plan.safe ? '守住' : `還差 ${plan.outside} 張守住`, lost ? `收招會扣 ${lost} 血${blast ? `，其中${blast.name} ${plan.markLoss} 血` : ''}${moon ? `，其中月亮 ${moon} 血` : ''}` : '', plan.heal ? `${bosses[boss].short}會回 ${plan.heal} 血` : ''].filter(Boolean).join('，');
  }
}
