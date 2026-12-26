// 公告卡：一次一張，按「好」就記下並換下一張。下一件是劇情時交給劇情畫面。
import { type Hero, heroes } from '../../../hunt/heroes';
import { type BossId, bosses } from '../../../hunt/roster';
import { audio } from '../../audio';
import { beast } from '../../battle/facts';
import { markPlayed } from '../../campaign/hunt';
import type { CampaignEvent } from '../../campaign/road';
import { assets, assetUrl } from '../../shell/catalog';
import type { ScreenContext, ScreenView } from '../../shell/types';
import { skillText } from '../../battle/skills';
import { bring, fighting } from '../../summon/bring';
import { html, icon } from '../../ui/dom';
import { face } from './art';
import { cardBatch } from './data';
import { bookedCard, goHome, markReplay, playEvents, retryText, staged } from './flow';
import './results.css';

const numerals = ['', '一', '二', '三'];

/** 有新圖的首領用新圖，還沒有的先用舊的圖形。 */
function portrait(boss: BossId) {
  const art = assets.get('scenes/harbor-foe-' + boss);
  return art ? `<img src="${assetUrl(art, 'full')}" alt="" draggable="false">` : beast(boss, 0);
}

function content(batch: readonly CampaignEvent[]): { title: string; body: string } {
  const event = batch[0]!;
  switch (event.type) {
    case 'join': {
      const hero = heroes[event.hero as Hero];
      return { title: '夥伴加入！', body: `<div class="results-hero">${face(event.hero, 'big')}<div><h3>${hero.name}<small>${hero.job}</small></h3><p><b>主動技「${hero.active}」</b></p><p>${skillText[event.hero as Hero]}</p></div></div>` };
    }
    case 'unlock': return { title: '新的討伐！', body: `<div class="results-foes">${batch.map(e => { const { boss } = e as { boss: BossId };
      return `<figure><span class="results-beast">${portrait(boss)}</span><figcaption><b>${bosses[boss].short}</b><span>${bosses[boss].place}</span></figcaption></figure>`; }).join('')}</div>` };
    case 'chapter': return { title: `第${numerals[event.chapter]}章`, body: `<p class="results-line">${icon('map')}新的海域開放了！</p>` };
    case 'ending': return { title: '星岸平安了！', body: `<p class="results-line">${icon('hint')}所有首領都能自由挑戰。</p>` };
    default: return { title: '討伐紀錄', body: `<p class="results-line"><span class="results-beast">${portrait(event.boss)}</span>${bosses[event.boss].name}安分下來了。</p>` };
  }
}

export function openCards({ nav }: ScreenContext): ScreenView {
  const booking = bookedCard();
  const el = html(`<div class="sheet-back results-back"><section class="results-card"></section></div>`);
  if (!booking) { queueMicrotask(() => nav.back()); return { el }; }
  const { campaign, then } = booking, card = el.querySelector<HTMLElement>('.results-card')!;
  let batch: CampaignEvent[] = [], armed = false, timer = 0;

  function draw() {
    batch = cardBatch(campaign.save);
    const { title, body } = content(batch);
    // 剛加入、還沒在隊伍裡的夥伴，可以直接帶去打下一場。不帶的話照玩家在結算選的走，按鈕寫真正會去的地方。
    const [first] = batch, rookie = first?.type === 'join' && campaign.save.partners.includes(first.hero) && !fighting(campaign.save, first.hero) ? first.hero : null;
    card.innerHTML = `<h2 class="results-ribbon plate"><span class="ol">${title}</span></h2>${body}${rookie
      ? `<div class="results-choice"><button class="plate results-later"><span class="plate-row">${then === goHome ? '先回港口' : '先不帶'}</span></button><button class="go results-ok" autofocus><b class="ol">帶她出戰</b></button></div>`
      : `<button class="go results-ok" autofocus><b class="ol">好！</b></button>`}`;
    card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
    audio.play('skill');
    // 連點看完上一張時，不要順手把這一張也按掉。
    armed = false;
    clearTimeout(timer);
    timer = window.setTimeout(() => { armed = true; card.dataset.armed = ''; }, 350);
    delete card.dataset.armed;
    const done = (join: Hero | null) => {
      if (!armed) return;
      campaign.update(save => ({ save: batch.reduce((now, event) => markPlayed(now, event.id), join ? bring(save, join) : save) }));
      markReplay(campaign);
      const next = cardBatch(campaign.save)[0];
      // 下一件還是公告卡（包括沒有劇本的戰後事件）就在同一張面板上換，面板不會自己重開。
      if (next && !staged(next)) { draw(); card.querySelector<HTMLElement>('.results-ok')!.focus({ preventScroll: true }); return; }
      armed = false;
      if (!next) return then(nav);
      card.querySelector('.results-error')?.remove();
      playEvents(nav, then, campaign).catch(cause => {
        console.warn('下一件事沒接上', cause);
        armed = true;
        card.append(html(`<p class="results-error" role="alert">${retryText}</p>`));
      });
    };
    card.querySelector<HTMLElement>('.results-ok')!.onclick = () => done(rookie);
    const later = card.querySelector<HTMLElement>('.results-later');
    if (later) later.onclick = () => done(null);
  }
  if (cardBatch(campaign.save).length) draw(); else queueMicrotask(() => then(nav));
  return { el, dispose: () => clearTimeout(timer) };
}
