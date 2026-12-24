// 公告卡：一次一張，按「好」就記下並換下一張。下一件是劇情時交給劇情畫面。
import { type Hero, heroes } from '../../../hunt/heroes';
import { type BossId, bosses } from '../../../hunt/roster';
import { audio } from '../../audio';
import { beast } from '../../battle/facts';
import { markPlayed } from '../../campaign/hunt';
import type { CampaignEvent } from '../../campaign/road';
import type { ScreenContext, ScreenView } from '../../shell/types';
import { html, icon } from '../../ui/dom';
import { face } from './art';
import { cardBatch } from './data';
import { bookedCard, markReplay, playEvents } from './flow';
import './results.css';

const numerals = ['', '一', '二', '三'];

function content(batch: readonly CampaignEvent[]): { title: string; body: string } {
  const event = batch[0]!;
  switch (event.type) {
    case 'join': {
      const hero = heroes[event.hero as Hero];
      return { title: '夥伴加入！', body: `<div class="results-hero">${face(event.hero, 'big')}<div><h3>${hero.name}<small>${hero.job}</small></h3><p><b>主動技「${hero.active}」</b></p><p>${hero.activeEffect}</p></div></div>` };
    }
    case 'unlock': return { title: '新的討伐！', body: `<div class="results-foes">${batch.map(e => { const { boss } = e as { boss: BossId };
      return `<figure><span class="results-beast">${beast(boss, 0)}</span><figcaption><b>${bosses[boss].short}</b><span>${bosses[boss].place}</span></figcaption></figure>`; }).join('')}</div>` };
    case 'chapter': return { title: `第${numerals[event.chapter]}章`, body: `<p class="results-line">${icon('map')}新的海域開放了！</p>` };
    case 'ending': return { title: '星岸平安了！', body: `<p class="results-line">${icon('hint')}所有首領都能自由挑戰。</p>` };
    default: return { title: '討伐紀錄', body: `<p class="results-line"><span class="results-beast">${beast(event.boss, 0)}</span>${bosses[event.boss].name}安分下來了。</p>` };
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
    card.innerHTML = `<h2 class="results-ribbon plate"><span class="ol">${title}</span></h2>${body}<button class="go results-ok" autofocus><b class="ol">好！</b></button>`;
    card.style.animation = 'none'; void card.offsetWidth; card.style.animation = '';
    audio.play('skill');
    // 連點看完上一張時，不要順手把這一張也按掉。
    armed = false;
    clearTimeout(timer);
    timer = window.setTimeout(() => { armed = true; card.dataset.armed = ''; }, 350);
    delete card.dataset.armed;
    const ok = card.querySelector<HTMLButtonElement>('button')!;
    ok.onclick = () => {
      if (!armed) return;
      campaign.update(save => ({ save: batch.reduce((now, event) => markPlayed(now, event.id), save) }));
      markReplay(campaign.save);
      const next = cardBatch(campaign.save)[0];
      if (next && next.type !== 'after' && next.type !== 'before') { draw(); card.querySelector<HTMLElement>('button')!.focus({ preventScroll: true }); return; }
      armed = false;
      if (next) void playEvents(nav, then, campaign); else then(nav);
    };
  }
  if (cardBatch(campaign.save).length) draw(); else queueMicrotask(() => then(nav));
  return { el, dispose: () => clearTimeout(timer) };
}
