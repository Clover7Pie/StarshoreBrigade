// 連線時左邊的隊友牌：玩家的名字和顏色、角色、造型、劍，以及現在在做什麼。看不到隊友的手牌，也不能替他操作。
import { maxCharge } from '../../hunt/balance';
import { swords, type Weapon } from '../../hunt/rules';
import type { Told } from '../battle/explain';
import { face, tint } from '../battle/faces';
import { heroes, standing } from '../battle/facts';
import type { MatesView } from '../battle/mates';
import { moonOf } from '../battle/show/lunar';
import type { BattleSetup, SeatState } from '../core';
import { defaultCostume } from '../campaign/save';
import { assets, assetUrl } from '../shell/catalog';
import { html, icon } from '../ui/dom';
import type { Crew, Mate } from './crew';

/** 換了衣服才寫。這一端沒有的造型照預設演，也就不寫。 */
const costumeName = (hero: string, costume: string | undefined) => costume && costume !== defaultCostume && assets.get(`characters/${hero}-${costume}`)?.use.split('：')[1];

/** 隊友現在在做什麼。 */
export function doing(row: Pick<SeatState, 'health' | 'state'>, mate: Mate | undefined, acting: boolean, playing: boolean): string {
  if (!row.health) return '倒下了';
  if (mate?.away && !mate.ai) return '斷線中';
  if (!playing) return '';
  return acting ? '出招中' : row.state === 'ready' ? '收招了' : '正在選牌';
}

export class Crewmates {
  readonly el = html(`<div class="mates crewmates" role="group" aria-label="隊友"></div>`);
  private readonly slots: { readonly seat: number; readonly button: HTMLButtonElement; key: string }[];

  constructor(private readonly setup: BattleSetup, me: number, private readonly crew: Crew, tell: (told: Told) => void) {
    this.slots = setup.seats.flatMap(({ hero, weapon }, seat) => {
      if (seat === me) return [];
      const blade = assets.get('swords/' + (weapon ?? 'basic')) ?? assets.get('swords/basic');
      const button = html<HTMLButtonElement>(`<button class="mate-card" data-seat="${seat}" style="--tint:var(--${tint(hero)})"><span class="pic">${face(hero)}</span>
        ${blade ? `<img class="blade" src="${assetUrl(blade, 'icon')}" alt="">` : ''}<i class="dot"></i><b class="ol who"></b><em class="ai" hidden>AI</em>
        <span class="vital">${icon('heart')}<em></em><i class="charge"><i></i></i></span><span class="doing"></span><span class="guarded">${icon('shield')}</span><span class="struck" hidden></span></button>`);
      button.onclick = () => tell(this.about(seat, button.querySelector('.doing')!.textContent!));
      this.el.append(button);
      return [{ seat, button, key: '' }];
    });
  }

  private about(seat: number, now: string): Told {
    const { hero, weapon } = this.setup.seats[seat]!, mate = this.crew.list[seat];
    return { name: this.crew.name(seat), what: [heroes[hero].name, costumeName(hero, mate?.costume), swords[(weapon ?? 'basic') as Weapon].name, mate?.ai && 'AI 代理中', now].filter(Boolean).join('・') };
  }

  /** room 是畫面上緣到戰況列的高度。 */
  fit(room: number) { this.el.style.setProperty('--mh', Math.max(44.1, Math.min(57, (room - 5 * (this.slots.length - 1)) / this.slots.length)).toFixed(1) + 'px'); }
  focus(seat: number) { this.slots.find(slot => slot.seat === seat)?.button.focus({ preventScroll: true }); }
  /** 連線時不能接手別人的席位。 */
  swap(_from: number, _to: number) {}

  render({ state, acting }: MatesView) {
    for (const slot of this.slots) {
      const { seat, button } = slot, row = state.rows[seat]!, mate = this.crew.list[seat], now = standing(this.setup, state, seat), busy = acting.has(seat), moon = moonOf(this.setup.boss), struck = !!moon && state.moonHits.includes(seat);
      const what = doing(row, mate, busy, state.phase === 'play'), key = JSON.stringify([mate, row.health, row.charge, now.safe, now.outside, struck, what]);
      if (key === slot.key) continue;
      slot.key = key;
      const part = (name: string) => button.querySelector<HTMLElement>('.' + name)!;
      button.className = ['mate-card', busy && 'busy', what === '收招了' && 'done', !row.health && 'down', now.safe && 'safe', mate?.away && !mate.ai && 'away'].filter(Boolean).join(' ');
      part('dot').className = `dot c${mate?.color ?? 0}`;
      // 名字是玩家自己打的，只當文字放進去。
      const name = this.crew.name(seat);
      part('who').textContent = name;
      part('who').classList.toggle('long', [...name].reduce((sum, char) => sum + (char.charCodeAt(0) > 255 ? 2 : 1), 0) > 14);
      part('ai').hidden = !mate?.ai;
      part('vital').querySelector('em')!.textContent = String(row.health);
      part('charge').classList.toggle('full', row.charge >= maxCharge);
      part('charge').style.setProperty('--full', String(row.charge / maxCharge));
      part('doing').textContent = what;
      part('struck').hidden = !struck; if (struck && !part('struck').innerHTML) part('struck').innerHTML = icon(moon!.icon);
      const { what: kit } = this.about(seat, what);
      button.ariaLabel = [name, kit, `血量 ${row.health}`, row.charge >= maxCharge ? '充能滿了' : `充能 ${row.charge}／${maxCharge}`, now.safe ? '守住了' : `還差 ${now.outside} 張守住`, struck && '打中月亮了'].filter(Boolean).join('，');
    }
  }
}
