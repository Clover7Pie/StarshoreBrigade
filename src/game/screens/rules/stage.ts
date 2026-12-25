// 把示意的一格畫成畫面。用的是戰鬥裡的牌、防禦框、首領血條、頭像和圓徽按鈕，只是擺在固定大小的小舞台上。
import '../../battle/battle.css';
import type { Hero } from '../../../hunt/heroes';
import { heroes } from '../../../hunt/heroes';
import type { BossId } from '../../../hunt/roster';
import { BossBar } from '../../battle/boss-bar';
import { kinds } from '../../battle/facts';
import { face, tint } from '../../battle/faces';
import { fortArt } from '../../battle/fort';
import { badge } from '../../battle/skills';
import type { BattleState } from '../../core';
import { commissions } from '../../../hunt/commissions';
import { assets, assetUrl } from '../../shell/catalog';
import { html, icon } from '../../ui/dom';
import { fingerArt, fingerTip } from '../../tutorial/finger';
import { maxCharge } from '../../../hunt/balance';
import { spellAt } from '../../../hunt/encounter';
import { type Card, type Demo, demoCrew, type Frame, type HandScene } from './data';

/** 小舞台的大小。外面再整個等比放大到版面裡。 */
export const width = 480, height = 200;
const gap = 4, corner = { button: [443, 161], deck: [451, 68] } as const;

/** 首領小圖：有新版的圖就用，沒有就用舊版立繪。舊版是 SVG，每一份的內部編號要分開。 */
export function portrait(id: BossId, key: string): string {
  const art = assets.get('scenes/harbor-foe-' + id);
  return art ? `<img src="${assetUrl(art, 'full')}" alt="" draggable="false">`
    : commissions.bossPortrait(id, 0).replaceAll(`${id}-0-`, `${key}-${id}-0-`);
}
let drawn = 0;

const cardArt = (color: number) => `<img src="${assetUrl(assets.get('cards/' + kinds[color])!, 'full')}" alt="" draggable="false">`;
const medal = (look: string, picture: string, name: string, more = '') =>
  `<span class="medal ${look}"${more}><svg class="frame"><use href="#f-medal"/></svg>${picture}<span class="name ol">${name}</span></span>`;
function buttonArt(kind: NonNullable<Frame['button']>['kind'], lit: boolean) {
  const off = lit ? '' : ' data-look="off"', ready = lit ? ' ready' : '', pic = (name: string) => `<span class="pic">${badge(name)}</span>`;
  if (kind === 'chase') return medal('end-turn' + ready, icon('chase'), '追擊', ' data-tone="safe"');
  if (kind === 'ward') return medal('ward' + ready, pic('ward'), '護符', off);
  if (kind === 'skill') return medal('skill' + ready, pic('skill-chidori'), heroes.chidori.active, off + ' style="--m:var(--thunder);--m-lo:var(--thunder-lo)"');
  if (kind === 'aid') return medal('aid-slot' + ready, icon('rescue'), '援護斬', off);
  return `<span class="plate rules-retry${lit ? ' on' : ''}"><span class="plate-row">${icon('back')}重試這波</span></span>`;
}

const rows = (frame: Frame): number => frame.hands?.length ?? 0;
/** 一段示意裡最寬的那排有幾格。牌的大小整段固定，只有置中的位置跟著張數走。 */
const widest = (demo: Demo) => Math.max(6, ...demo.frames.flatMap(frame => frame.hands?.map(hand => Math.max(hand.cards.length, hand.defense ?? 0)) ?? []));

export function createStage(demo: Demo) {
  const boss: BossId = demo.boss;
  const el = html(`<div class="rules-stage"><div class="rules-hands"></div><div class="rules-faces"></div><b class="rules-tag"></b><div class="rail tight rules-status"></div>
    <div class="acts rules-act"></div><p class="note rules-say"></p><span class="rules-foe" aria-hidden="true">${portrait(demo.boss, 'stage' + drawn++)}<b class="rules-hurt ol"></b></span><b class="rules-pop ol"></b><span class="rules-finger" hidden>${fingerArt}</span></div>`);
  const part = (name: string) => el.querySelector<HTMLElement>('.rules-' + name)!;
  const bar = demo.frames.some(frame => frame.boss) ? new BossBar(boss, demoCrew, () => {}) : null;
  if (bar) { el.prepend(bar.el); el.classList.add('has-bar'); }
  const two = demo.frames.some(frame => rows(frame) > 1), faces = demo.frames.some(frame => frame.faces);
  const n = widest(demo), cw = Math.min(two ? 48 : 52, Math.floor((width - 12 - (n - 1) * gap) / n)), ch = Math.round(cw * 1.18);
  const top = two ? [8, 102] : [bar ? 102 : faces ? 66 : 44];
  el.classList.toggle('two', two);
  const hands: { box: HTMLElement; back: HTMLElement; owner: HTMLElement; cards: Map<number, HTMLElement>; key: string }[] = [];
  const hand = (i: number) => hands[i] ??= (() => {
    const box = html(`<div class="hand"><div class="hand-back"></div><b class="rules-owner"></b></div>`);
    box.style.cssText = `--cw:${cw}px;--ch:${ch}px;top:${top[i]}px;height:${ch}px`;
    part('hands').append(box);
    return { box, back: box.querySelector<HTMLElement>('.hand-back')!, owner: box.querySelector<HTMLElement>('.rules-owner')!, cards: new Map(), key: '' };
  })();
  const spot = (i: number, scene: HandScene) => {
    const per = Math.max(scene.cards.length, scene.defense ?? 0, 6), w = per * cw + (per - 1) * gap;
    return { per, w, x: Math.round((width - w) / 2), y: top[i]! };
  };

  function drawCard(card: Card) {
    return html(`<span class="hc" data-kind="${kinds[card.color]}"><span class="face">${cardArt(card.color)}</span></span>`);
  }
  const foe = part('foe'), hurt = part('hurt');
  /** 消掉的牌飛到首領身上。 */
  function fly(node: HTMLElement, box: HTMLElement) {
    const ghost = node.cloneNode(true) as HTMLElement;
    ghost.classList.remove('burst', 'pick');
    ghost.classList.add('rules-fly');
    box.append(ghost);
    const [x = 0] = node.style.translate.split(' ').map(parseFloat);
    const dx = foe.offsetLeft + foe.offsetWidth / 2 - box.offsetLeft - cw / 2, dy = foe.offsetTop + foe.offsetHeight / 2 - box.offsetTop - ch / 2;
    ghost.animate([{ translate: `${x}px 0`, scale: 1 }, { translate: `${dx}px ${dy}px`, scale: .35, opacity: .2 }], { duration: 420, easing: 'ease-in', fill: 'forwards' })
      .finished.then(() => ghost.remove(), () => ghost.remove());
  }
  function drawHand(i: number, scene: HandScene) {
    const row = hand(i), { per, w, x } = spot(i, scene), ids = new Set(scene.cards.map(card => card.id));
    row.box.style.left = x + 'px'; row.box.style.width = w + 'px';
    row.owner.textContent = scene.owner ?? '';
    const safe = scene.cards.length <= (scene.defense ?? 0), key = [per, scene.defense, safe].join();
    if (key !== row.key) {
      row.key = key;
      row.back.innerHTML = scene.defense ? fortArt({ cw, ch, gapX: gap, gapY: 8, per, rows: 1, w, h: ch, x, y: 0, rail: 0, right: width }, scene.defense, safe) : '';
    }
    for (const [id, node] of row.cards) if (!ids.has(id)) {
      row.cards.delete(id);
      node.classList.add('burst');
      if (!foe.hidden) fly(node, row.box);
      setTimeout(() => node.remove(), 320);
    }
    scene.cards.forEach((card, at) => {
      let node = row.cards.get(card.id);
      if (!node) { node = drawCard(card); row.cards.set(card.id, node); row.box.append(node); }
      node.style.translate = `${at * (cw + gap)}px 0`;
      node.classList.toggle('pick', !!scene.picked?.includes(card.id));
      node.querySelector('.art')?.remove();
      node.querySelector('.seal')?.remove();
      if (card.mark) node.append(html(`<span class="seal">${card.mark}</span>`));
      if (card.by) node.append(html(`<span class="art" data-by="${card.by}">${icon(card.by === 'sword' ? 'sword' : 'thunder')}</span>`));
    });
  }

  let shownButton = '', shownFaces = '';
  function show(frame: Frame) {
    const solo = !frame.hands, pressed = !!frame.button;
    el.classList.toggle('solo', solo);
    // 首領要先擺好，飛過去的牌才知道飛到哪裡。
    foe.hidden = !frame.foe;
    if (frame.foe) {
      const y = solo ? (bar ? 84 : 40) : top[0]! + ch + 6;
      foe.style.cssText = solo ? `left:180px;top:${y}px;width:120px;height:${170 - y}px` : `right:${pressed ? 84 : 8}px;top:${y}px;width:${pressed || frame.guard !== undefined || frame.hp ? 104 : 196}px;height:${height - y - 2}px`;
      hurt.textContent = frame.foe.hurt ? '−' + frame.foe.hurt : '';
      foe.classList.remove('hit'); void foe.offsetWidth; foe.classList.toggle('hit', !!frame.foe.hurt);
    }
    (frame.hands ?? []).forEach((scene, i) => drawHand(i, scene));
    for (const [i, row] of hands.entries()) row.box.hidden = !frame.hands?.[i];
    if (bar) {
      bar.el.hidden = !frame.boss;
      if (frame.boss) {
        const { life, form, deck = 0, next } = frame.boss, size = spellAt(boss, form, demoCrew, deck).size;
        // 血條只讀戰況裡的這幾項。
        bar.render({ boss: life, rivalCards: Array<number>(deck).fill(0), rival: deck, next: { id: '', form, size } } as unknown as BattleState, form);
        bar.el.classList.toggle('no-next', !next);
      }
    }
    const list = part('faces'), people = JSON.stringify(frame.faces ?? null);
    if (people !== shownFaces) {
      shownFaces = people;
      list.innerHTML = (frame.faces ?? []).map(({ hero, note, tone }) => `<span class="rules-face" data-tone="${tone ?? ''}"><i style="--tint:var(--${tint(hero)})">${face(hero as Hero)}</i><b>${heroes[hero].name}</b><em>${note ?? ''}</em></span>`).join('');
    }
    const tag = part('tag');
    tag.textContent = frame.tag ?? ''; tag.hidden = !frame.tag;

    const status = part('status'), { guard, hp, charge } = frame, lose = hp?.lose ?? 0;
    status.style.top = solo ? '116px' : top[0]! + ch + 14 + 'px';
    // 有首領或按鈕時，血量那一列只用左邊。
    status.style.width = solo ? width - 8 + 'px' : pressed && frame.foe ? '288px' : pressed || frame.foe ? '364px' : width - 8 + 'px';
    status.innerHTML = [
      charge === undefined ? '' : `<span class="rules-charge">${icon('thunder')}<i style="--full:${charge / maxCharge}"></i><b>${charge >= maxCharge ? '滿了' : `${charge}／${maxCharge}`}</b></span>`,
      guard === undefined ? '' : `<div class="guard${guard ? '' : ' ok'}">${icon('shield')}<span>${guard ? `再消 <em>${guard}</em> 張守住` : '守住了！'}</span></div>`,
      hp ? `<div class="life">${icon('heart')}<span class="pips">${Array.from({ length: hp.now }, (_, i) => `<i${i >= hp.now - lose ? ' class="risk"' : ''}></i>`).join('')}</span>${lose ? `<b>−${lose}</b>` : ''}</div>` : '',
    ].join('');

    const button = frame.button ? frame.button.kind + !!frame.button.lit : '';
    if (button !== shownButton) { shownButton = button; part('act').innerHTML = frame.button ? buttonArt(frame.button.kind, !!frame.button.lit) : ''; }

    // 和大字一模一樣就不寫兩次。
    part('say').textContent = frame.say;
    part('say').hidden = frame.say === frame.pop?.text;
    const pop = part('pop');
    pop.hidden = !frame.pop;
    if (frame.pop) {
      pop.textContent = frame.pop.text; pop.dataset.tone = frame.pop.tone ?? '';
      // 大字不蓋住牌和別的字：有血條的放右下；有頭像或小牌子的放右上；兩排牌的放中間。
      const side = !solo && (faces || !!frame.tag);
      pop.style.left = bar && !solo ? '82%' : bar ? '84%' : side ? '84%' : '';
      pop.style.top = (two ? 68 : bar ? 164 : solo ? (faces ? 134 : 76) : side ? 8 : 5) + 'px';
      pop.style.animation = 'none'; void pop.offsetWidth; pop.style.animation = '';
    }

    const finger = part('finger'), at = frame.finger;
    finger.hidden = !at;
    if (at) {
      let x: number, y: number;
      if (typeof at === 'string') [x, y] = corner[at];
      else {
        const scene = frame.hands![at.hand]!, place = spot(at.hand, scene), index = scene.cards.findIndex(card => card.id === at.card);
        x = place.x + index * (cw + gap) + cw / 2; y = place.y + ch * .6;
      }
      finger.style.translate = `${x - fingerTip.x * 46 / 70}px ${y - fingerTip.y * 60 / 92}px`;
    }
  }
  return { el, show };
}
