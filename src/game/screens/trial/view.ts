// 同牌試劍和實戰試劍：同一手牌，十一把劍的連數和傷害並排；點哪一把就用哪一把演一次。
import { affinityText } from '../../../hunt/damage';
import { passiveName } from '../../../hunt/passives';
import { bosses } from '../../../hunt/roster';
import { deal, swords, type Weapon } from '../../../hunt/rules';
import { audio } from '../../audio';
import { openCampaign } from '../../campaign/store';
import { homeButton } from '../../port/home';
import { outfitFor } from '../../port/people';
import { loadPuppet, loadSword, outfitsOf, puppets, swordIds } from '../../puppet/load';
import type { Puppet } from '../../puppet/puppet';
import { assets, assetUrl } from '../../shell/catalog';
import type { ScreenContext, ScreenView } from '../../shell/types';
import type { Standee } from '../../stage/standee';
import { html, icon } from '../../ui/dom';
import { forgeSwords, stateOf, weaponOf } from '../forge/data';
import '../../battle/battle.css';
import { type Best, bestOf, demoHands, sampleHand, type Trial } from './data';
import { heldOpening } from './record';
import { keepForgePick, requestedTrial } from './request';
import { table } from './table';
import './trial.css';

const nameOf = (id: Weapon) => swords[id].name;
const blade = (id: Weapon) => assetUrl(assets.get('swords/' + id)!, 'icon');
const tall = 2.3;
type Source = 'demo' | 'random' | 'held';

export async function openTrial({ nav, stage, scope }: ScreenContext): Promise<ScreenView> {
  const campaign = openCampaign(), asked = requestedTrial(), held = heldOpening();
  const el = html(`<div class="trial">
    <header class="trial-head">
      <button class="plate plate-icon trial-back" aria-label="返回">${icon('back')}</button>
      <h1 class="trial-title plate">${icon('swords')}<b>試劍</b></h1>
      <div class="trial-sources" role="group" aria-label="手牌來源">
        <button data-source="demo">示範牌</button><button data-source="random">換一手</button>
        ${held ? '<button data-source="held">實戰那手</button>' : ''}
      </div>
      <p class="trial-foe"></p>
    </header>
    <div class="trial-board" role="group" aria-label="每把劍打這手牌的結果">
      ${forgeSwords.map(id => `<button class="trial-sword" data-sword="${id}">
        <img src="${blade(id)}" alt="" draggable="false"><span class="trial-name">${nameOf(id)}</span>
        <span class="trial-score"></span><i class="trial-bar"><i></i></i></button>`).join('')}
      <p class="trial-sum" role="status" aria-live="polite"></p>
    </div>
    <p class="trial-hint" role="status" aria-live="polite"></p>
    <div class="trial-count ol" aria-hidden="true"></div>
    <div class="trial-mine"><b></b><small hidden>還沒打造</small><button class="plate trial-materials" hidden><span class="plate-row">看材料</span></button></div>
    <div class="trial-acts"><button class="plate trial-clue"><span class="plate-row">提示</span></button><button class="plate trial-again"><span class="plate-row">重試</span></button></div>
  </div>`);
  const part = <T extends HTMLElement = HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
  const hint = part('.trial-hint'), sum = part('.trial-sum'), count = part('.trial-count'), mine = part('.trial-mine'), materials = part<HTMLButtonElement>('.trial-materials');
  const tiles = new Map(forgeSwords.map(id => [id, part<HTMLButtonElement>(`[data-sword=${id}]`)]));
  el.append(homeButton(nav));

  let source: Source = asked.held && held ? 'held' : 'demo';
  let weapon: Weapon = source === 'held' ? held!.weapon : asked.sword ?? weaponOf(campaign.save, 'chidori');
  const trialOf = (cards: readonly number[]): Trial => ({ cards, held: null, target: campaign.save.target as Trial['target'] });
  const fresh = (): Trial => source === 'held' ? { cards: held!.row, held: held!, target: held!.boss }
    : trialOf(source === 'demo' ? demoHands[weapon] : deal(sampleHand.length));
  let trial = fresh(), best = bestOf(trial), alive = true, token = 0;

  const view = table({ get boss() { return trial.target; }, notice: () => say('按「重試」，同一手牌再打一次'), touched: () => {} },
    (a, b) => void perform(a, b));
  const hand = view.lay(trial, weapon);
  el.insertBefore(hand.el, part('.trial-acts'));

  const say = (text: string) => { hint.textContent = text; };
  const bestPair = () => best.get(weapon)?.pair ?? null;

  function foe() {
    const boss = bosses[trial.target], old = trial.held;
    const extra = old ? [old.enraged ? '狂暴' : old.hero === 'homura' ? '燃燒' : '', old.passive ? passiveName(old.passive) : ''].filter(Boolean) : [];
    part('.trial-foe').textContent = old ? `實戰・${boss.short}第 ${old.wave} 波${extra.length ? '・' + extra.join('、') : ''}`
      : `對手 ${boss.short}・${affinityText(boss)}`;
    part('.trial-foe').title = affinityText(boss);
  }

  function board() {
    const top = Math.max(0, ...[...best.values()].map(item => item?.power ?? 0));
    for (const [id, tile] of tiles) {
      const item: Best | null = best.get(id) ?? null, unmade = stateOf(campaign.save, id) !== 'owned';
      tile.querySelector('.trial-score')!.innerHTML = item ? `<b>${item.chain}</b>連 <b>${item.power}</b>點` : '配不起來';
      tile.querySelector<HTMLElement>('.trial-bar > i')!.style.width = item && top ? `${(item.power / top * 100).toFixed(1)}%` : '0';
      tile.classList.toggle('top', !!item && item.power === top);
      tile.setAttribute('aria-pressed', String(id === weapon));
      tile.classList.toggle('unmade', unmade);
      tile.setAttribute('aria-label', `${nameOf(id)}，${item ? `最多 ${item.chain} 連 ${item.power} 點${item.power === top ? '，最強' : ''}` : '這手配不起來'}${unmade ? '，還沒打造' : ''}`);
    }
    mine.querySelector('b')!.textContent = nameOf(weapon);
    materials.hidden = mine.querySelector('small')!.hidden = stateOf(campaign.save, weapon) === 'owned';
    for (const button of el.querySelectorAll<HTMLButtonElement>('[data-source]')) button.setAttribute('aria-pressed', String(button.dataset.source === source));
  }

  /** 和旅劍比一比，一句話。 */
  function compare(id: Weapon, power: number) {
    const base = best.get('basic')?.power ?? 0;
    return id === 'basic' || power === base ? '' : power > base ? `比旅劍 ＋${power - base}` : `比旅劍 −${base - power}`;
  }
  function idle() {
    const item = best.get(weapon);
    sum.innerHTML = item ? `<b>${item.power} 點</b><small>${compare(weapon, item.power) || '這手最多'}</small>` : '<small>這手配不起來</small>';
    say(trial.held && weapon === trial.held.weapon ? '金框是你當時選的兩張牌' : '點兩張牌出手，或點上面的劍看它怎麼打');
    hand.hint = trial.held && weapon === trial.held.weapon ? [trial.held.pair[0]!, trial.held.pair[1]!] : null;
  }

  /** 同一手牌放回去。 */
  function reset() {
    token++;
    count.textContent = '';
    view.lay(trial, weapon);
    if (!stage.calm) hand.deal();
    idle();
    hand.dirty = true;
  }
  function change(next: Source) {
    source = next;
    if (next === 'held') weapon = held!.weapon;
    trial = fresh(); best = bestOf(trial);
    foe(); board(); reset(); arm();
  }

  // ── 千鳥 ──
  let body: { puppet: Puppet; standee: Standee } | null = null;
  async function arm() {
    const sword = weapon;
    if (!body || body.puppet.holding === sword || !swordIds().includes(sword)) return;
    try {
      const art = await loadSword(scope, sword);
      if (alive && weapon === sword) body.puppet.hold(art);
    } catch (cause) { console.warn('劍的貼圖沒載到', sword, cause); }
  }
  async function stand() {
    if (!puppets().includes('chidori')) return;
    try {
      const puppet = await loadPuppet(scope, 'chidori', { outfit: outfitFor(campaign.save.costumes.worn.chidori, outfitsOf('chidori')), sword: swordIds().includes(weapon) ? weapon : 'basic' });
      if (!alive) return;
      body = { puppet, standee: stage.stand(puppet.standing(tall)) };
      place();
      void arm();
    } catch (cause) { console.warn('千鳥的小人沒載到', cause); }
  }
  /** 站在左欄中間。 */
  function place() {
    if (body && el.clientWidth) body.standee.place(slim() ? stage.across(-.4) : stage.across(part('.trial-mine').offsetWidth / 2 / el.clientWidth + part('.trial-mine').offsetLeft / el.clientWidth) + body.puppet.travel, 0).face('right');
  }

  // ── 出招 ──
  const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
  async function perform(a: number, b: number) {
    if (view.spent) return;
    const mineNow = ++token, sword = weapon;
    const move = view.strike(a, b);
    hand.hint = null;
    say(trial.cards[a] === trial.cards[b] ? '同色配對' : `劍技「${swords[sword].art}」`);
    let points = 0;
    for (let step = 0; step < move.hits.length; step++) {
      const last = step === move.hits.length - 1, ms = stage.calm ? 80 : Math.max(220, 340 - step * 20);
      move.raise(step);
      body?.puppet.play(last && step >= 2 ? 'heavy' : step % 2 ? 'chop' : 'slash');
      audio.play('slash');
      await wait(ms * .45);
      if (mineNow !== token) return;
      points += move.hits[step]!.points + (last ? move.fixed : 0);
      move.burst(step);
      audio.play('match', { chain: move.hits[step]!.depth });
      count.innerHTML = `<b>${step + 1} 連</b><span>${points} 點</span>`;
      count.classList.remove('pop'); void count.offsetWidth; count.classList.add('pop');
      sum.innerHTML = `<b>${points} 點</b><small>${step + 1} 連</small>`;
      await wait(ms * .55 + 80);
      if (mineNow !== token) return;
    }
    move.rest();
    sum.innerHTML = `<b>${move.chain} 連 ${move.power} 點</b><small>${compare(sword, move.power) || nameOf(sword)}</small>`;
    say(trial.held?.pursuit && sword === trial.held.weapon ? `當時另外追擊 ${trial.held.pursuit} 點　點別把劍比一比` : '點別把劍，同一手牌比一比');
    body?.puppet.play(move.chain >= 4 ? 'win' : 'idle');
  }

  for (const [id, tile] of tiles) tile.onclick = () => {
    weapon = id;
    audio.play('button');
    board(); reset(); void arm();
    tile.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const pair = bestPair();
    // 發牌飛進來之後才出手。
    const mineNow = token;
    if (pair) void wait(stage.calm ? 60 : 520).then(() => { if (alive && mineNow === token && !view.spent) void perform(...pair); });
  };
  for (const button of el.querySelectorAll<HTMLButtonElement>('[data-source]')) button.onclick = () => { audio.play('button'); change(button.dataset.source as Source); };
  part('.trial-again').onclick = () => { audio.play('button'); reset(); };
  part('.trial-clue').onclick = () => {
    audio.play('button');
    if (view.spent) reset();
    const pair = bestPair();
    hand.hint = pair && [pair[0], pair[1]];
    say(pair ? '試著配這兩張金框牌' : '這把劍配不起這手牌，換一手看看');
    hand.dirty = true;
  };
  part('.trial-back').onclick = () => { audio.play('button'); nav.back(); };
  materials.onclick = () => { audio.play('button'); keepForgePick(weapon); nav.backTo('forge'); };
  // 方向鍵在手牌裡移動；焦點在上面的按鈕時不搶。
  el.addEventListener('keydown', event => { if (!(event.target as Element).closest('.trial-board, .trial-head') && hand.key(event)) event.preventDefault(); });

  /** 和樣式表的最小手機同一個寬度：左欄讓給手牌。 */
  const slim = () => el.clientWidth <= 620;
  const fit = () => {
    if (!el.isConnected || !el.clientWidth) return;
    const style = getComputedStyle(el);
    hand.fit({ width: el.clientWidth, height: el.clientHeight, left: slim() ? Math.max(0, mine.offsetLeft - 14) : mine.offsetLeft + mine.offsetWidth, right: 0, bottom: parseFloat(style.getPropertyValue('--sb')) || 14 });
    part('.trial-acts').style.left = `${hand.layout.right}px`;
    el.style.setProperty('--hand-top', `${el.clientHeight - hand.layout.y}px`);
    place();
  };
  const sizes = new ResizeObserver(fit);
  sizes.observe(el);
  foe(); board(); idle();

  let request = 0, last = performance.now();
  const frame = (now: number) => {
    request = requestAnimationFrame(frame);
    const ms = Math.min(100, now - last);
    last = now;
    if (stage.paused) return;
    if (body) {
      body.puppet.follow(stage);
      body.puppet.advance(ms);
      place();
    }
    // 預覽每格只算一點，手機才不會卡。
    const { pick } = hand.picker, first = pick === null ? null : view.at(pick);
    if (!view.spent && view.book.work(3, first)) hand.dirty = true;
    if (hand.dirty) hand.render();
  };

  await stand();
  return {
    el,
    enter() {
      last = performance.now();
      fit();
      if (!stage.calm) hand.deal();
      request = requestAnimationFrame(frame);
      tiles.get(weapon)!.setAttribute('autofocus', '');
    },
    leave() {
      token++;
      if (nav.path.at(-1) === 'forge') keepForgePick(weapon);
    },
    dispose() {
      alive = false; token++;
      cancelAnimationFrame(request);
      sizes.disconnect();
      if (body) stage.dismiss(body.standee);
    },
  };
}
