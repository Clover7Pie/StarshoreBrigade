import { Vector3 } from 'three';
import { type Hero, heroes } from '../../../hunt/heroes';
import { type BossId, bosses } from '../../../hunt/roster';
import { recipe, swords, type Weapon } from '../../../hunt/rules';
import { audio } from '../../audio';
import { openCampaign } from '../../campaign/store';
import { homeButton } from '../../port/home';
import { loadPuppet, loadSword, outfitsOf, puppets, swordIds } from '../../puppet/load';
import type { Puppet } from '../../puppet/puppet';
import { outfitFor } from '../../port/people';
import { assets, assetUrl } from '../../shell/catalog';
import { settings } from '../../shell/settings';
import type { ScreenContext, ScreenView } from '../../shell/types';
import { showcase, smith } from '../../stage/sets/forge/layout';
import type { Standee } from '../../stage/standee';
import type { SwordArt } from '../../puppet/types';
import { openHunt } from '../../story/before';
import { keepForgePick, requestTrial, takeForgePick } from '../trial/request';
import { html, icon } from '../../ui/dom';
import { craft, equip, firstPick, forgeSwords, huntFor, sample, skillOf, stateOf, stateText, type SwordState, unlockText, weaponOf } from './data';
import { faceSheet, faceStyle } from './face';
import { forgeFx } from './fx';
import './forge.css';

/** 第三下之後多久換成成品（毫秒）：白光最亮的時候換，看起來是在光裡成形。 */
const afterStrike = 260, calmAfterStrike = 600;
/** 沒等到第三下（例如小人沒載到）也要出得了成品。 */
const latest = 3600;
/** 打鐵時鏡頭靠過去的位置。 */
const closeUp = [-2.25, 1.2, 5.8] as const;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const tones = ['fire', 'ice', 'thunder', 'dark'] as const;
const lock = '<svg class="ic forge-lockic" viewBox="0 0 64 64" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="8" d="M19 30V21a13 13 0 0 1 26 0v9"/><rect fill="currentColor" x="11" y="28" width="42" height="30" rx="4"/><path fill="#161c46" d="M32 36a5.500 5.500 0 0 1 3 10v6h-6v-6a5.500 5.500 0 0 1 3-10Z"/></svg>';

const nameOf = (id: Weapon) => swords[id].name;
const blade = (id: Weapon, size: 'large' | 'icon') => assetUrl(assets.get('swords/' + id)!, size);
const swordArt = (id: Weapon) => (assets.get('swords/' + id) as unknown as { sword: SwordArt }).sword;
/** 劍技示意圖：一排小牌，亮起來、用線連著的就是能配的那一對。 */
function diagram(id: Weapon): string {
  const skill = skillOf(id), card = (x: number, tone: string, mark = '') => `<g transform="translate(${x} 14)"><rect class="forge-card ${tone}" width="17" height="24" rx="3"/>${mark ? `<use href="#i-${mark}" x="1.5" y="5" width="14" height="14"/>` : ''}</g>`;
  if (skill.kind === 'mix') {
    const [a, b] = skill.colors;
    return `<svg class="forge-diagram" viewBox="0 0 126 40" aria-hidden="true"><g transform="translate(28 -14) scale(1.3)">${card(0, tones[a]!, tones[a])}</g><text x="63" y="32">＋</text><g transform="translate(76 -14) scale(1.3)">${card(0, tones[b]!, tones[b])}</g></svg>`;
  }
  const pairs = skill.kind === 'spot' ? skill.pairs : [[2, 3] as const];
  const paint = (i: number) => {
    const found = pairs.find(pair => pair.includes(i));
    if (!found) return '';
    return skill.kind === 'same' ? 'thunder' : found[0] === i ? 'fire' : 'ice';
  };
  const x = (i: number) => 2 + i * 21;
  return `<svg class="forge-diagram" viewBox="0 0 126 40" aria-hidden="true">${Array.from({ length: sample }, (_, i) => card(x(i), paint(i) || 'plain', paint(i) === 'fire' ? 'fire' : paint(i) === 'ice' ? 'ice' : paint(i) === 'thunder' ? 'thunder' : '')).join('')}
    ${pairs.map(([a, b], i) => `<path class="forge-link" d="M${x(a) + 8.500} 13C${x(a) + 8.500} ${i * 7 - 1} ${x(b) + 8.500} ${i * 7 - 1} ${x(b) + 8.500} 13"/>`).join('')}</svg>`;
}

/** 成品後面的放射光，畫在小畫布上一次，之後只旋轉。用 CSS 漸層加遮罩的話，出現那一刻會卡住。 */
function rays(canvas: HTMLCanvasElement, color: string) {
  const size = canvas.width = canvas.height = 384, pen = canvas.getContext('2d')!, half = size / 2;
  const fade = pen.createRadialGradient(half, half, 0, half, half, half);
  fade.addColorStop(0, color + '00'); fade.addColorStop(.18, color + '66'); fade.addColorStop(.8, color + '00');
  pen.fillStyle = fade;
  for (let i = 0; i < 18; i++) {
    pen.beginPath();
    pen.moveTo(half, half);
    pen.arc(half, half, half, i * Math.PI / 9, (i + .36) * Math.PI / 9);
    pen.fill();
  }
}

/** 素材圖示：一張拼圖上的一格。 */
const kinds = ['ore', 'core'] as const;
const bossOrder: readonly BossId[] = ['crab', 'dragon', 'lava', 'frost', 'forest', 'thunder', 'sand', 'silk', 'stone', 'eclipse'];
export function oreSpot(boss: BossId, kind: typeof kinds[number]) {
  const i = bossOrder.indexOf(boss), column = i % 5, row = Math.floor(i / 5) + (kind === 'core' ? 2 : 0);
  return `background-position:${column * 25}% ${(row * 100 / 3).toFixed(3)}%`;
}

export async function openForge({ nav, stage, scope, layer, device }: ScreenContext): Promise<ScreenView> {
  const campaign = openCampaign();
  const ores = assets.get('scenes/forge-ores')!;
  const el = html(`<div class="forge" data-phase="idle">
    <div class="forge-main">
      <h1 class="forge-title plate">${icon('forge')}<b>工坊</b></h1>
      <div class="forge-show" aria-hidden="true"><i class="forge-halo"></i><div class="forge-float"><img class="forge-blade" alt="" draggable="false"></div>${lock}</div>
      <section class="forge-info" aria-live="polite"></section>
      <button class="plate forge-try"><span class="plate-row">${icon('swords')}試劍</span></button>
      <div class="forge-rail" role="group" aria-label="劍的清單">${forgeSwords.map(id => `<button data-sword="${id}" style="--glow:${swordArt(id).glow}"><img src="${blade(id, 'icon')}" alt="" draggable="false">${lock}<span></span></button>`).join('')}</div>
    </div>
    <p class="note forge-say" role="status" hidden></p>
    <div class="forge-perform" hidden><button class="forge-skip" aria-label="跳過打造演出"><span class="ol">點一下跳過</span></button></div>
    <div class="forge-result" role="dialog" aria-modal="true" aria-label="打造完成" hidden></div>
    <i class="forge-flash" aria-hidden="true"></i>
  </div>`);
  el.style.setProperty('--ores', `url('${assetUrl(ores, device.textures)}')`);
  const part = <T extends HTMLElement = HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
  const main = part('.forge-main'), info = part('.forge-info'), rail = part('.forge-rail'), show = part('.forge-show'), image = part<HTMLImageElement>('.forge-blade');
  const perform = part('.forge-perform'), skip = part<HTMLButtonElement>('.forge-skip'), result = part('.forge-result'), bubble = part('.forge-say');
  const home = homeButton(nav);
  main.append(home);

  // 工坊是從港口走進來的。系統返回走同一條路，這裡不另外處理。
  let alive = true, phase: 'idle' | 'forging' | 'result' = 'idle', picked: Weapon = takeForgePick() ?? firstPick(campaign.save), problem = '';
  const fx = forgeFx(layer), known = puppets(), blades = swordIds();

  // 成品畫面要用的圖先解開，出現那一刻才不會頓住。留著參照，瀏覽器才不會丟掉。
  const kept = new Map<string, HTMLImageElement>();
  function warm(url: string) {
    if (!url || kept.has(url)) return;
    const picture = new Image();
    picture.src = url;
    kept.set(url, picture);
    void picture.decode().catch(() => {});
  }
  for (const hero of campaign.save.partners) warm(faceSheet(hero));

  // ── 站在工坊的人 ──
  interface Body { hero: Hero; puppet: Puppet; standee: Standee; x: number; z: number; wanted: Weapon }
  let smithy: Body | null = null, guest: Body | null = null, turn = 0;
  // 同一位夥伴的小人只載一次：換來換去只收立牌，不會越積越多。
  const cast = new Map<Hero, Promise<Puppet>>();
  function puppetOf(hero: Hero) {
    let job = cast.get(hero);
    if (!job) {
      const sword = weaponOf(campaign.save, hero), outfit = hero === 'homura' && outfitsOf(hero).includes('smith') ? 'smith' : outfitFor(campaign.save.costumes.worn[hero], outfitsOf(hero));
      job = loadPuppet(scope, hero, { outfit, sword: blades.includes(sword) ? sword : 'basic' });
      cast.set(hero, job);
      job.catch(() => cast.delete(hero));
    }
    return job;
  }
  async function actor(hero: Hero, x: number, z: number, face: 'left' | 'right'): Promise<Body> {
    const puppet = await puppetOf(hero);
    const standee = stage.stand(puppet.standing(smith.tall)).place(x, z).face(face);
    return { hero, puppet, standee, x, z, wanted: weaponOf(campaign.save, hero) };
  }
  /** 手上的劍換成存檔裡那一把。貼圖載到才算換好，載不到就先拿著原本的。 */
  async function rearm(body: Body) {
    const sword = body.wanted = weaponOf(campaign.save, body.hero);
    if (sword === body.puppet.holding) return;
    try {
      const art = await loadSword(scope, sword);
      if (alive && body.wanted === sword) body.puppet.hold(art);
    } catch (cause) { console.warn('劍的貼圖沒載到', body.hero, sword, cause); }
  }
  function dismiss() {
    turn++;
    if (guest) { stage.dismiss(guest.standee); guest = null; }
    el.classList.remove('showcasing');
  }
  /** 換好劍：拿給你看。 */
  async function present(hero: Hero) {
    dismiss();
    const mine = turn;
    if (hero === 'homura') {
      if (!smithy) return;
      await rearm(smithy);
      // 貼圖晚到時可能已經開始打造，不要拿歡呼蓋掉打鐵。
      if (alive && mine === turn && phase === 'idle') smithy.puppet.play('win');
    } else if (known.includes(hero)) {
      try {
        const body = await actor(hero, showcase.x, showcase.z, 'left');
        // 上次載過的小人手上可能是舊的劍
        await rearm(body);
        if (!alive || mine !== turn) return stage.dismiss(body.standee);
        guest = body;
        el.classList.add('showcasing');
        body.puppet.play('win');
      } catch (cause) { console.warn('夥伴的小人沒載到', hero, cause); }
    }
  }

  // ── 焰華說話 ──
  let quiet = 0;
  const hush = () => { bubble.hidden = true; clearTimeout(quiet); };
  function say(text: string) {
    hush();
    bubble.textContent = text;
    bubble.hidden = false;
    bubble.style.animation = 'none'; void bubble.offsetWidth; bubble.style.animation = '';
    placeSay();
    quiet = window.setTimeout(hush, 2800);
  }
  const spot = new Vector3();
  function placeSay() {
    if (bubble.hidden) return;
    spot.set(smith.x + .2, smith.tall * .98, 0).project(stage.camera);
    const wide = el.clientWidth, high = el.clientHeight;
    bubble.style.translate = `${clamp((spot.x * .5 + .5) * wide, 8, wide - bubble.offsetWidth - 8).toFixed(1)}px ${clamp((.5 - spot.y * .5) * high - bubble.offsetHeight, 62, high).toFixed(1)}px`;
  }
  const remark: Record<SwordState, (id: Weapon) => string> = {
    craftable: () => '素材齊了！交給我！',
    short: id => `素材還不夠。去揍${bosses[id as BossId].short}一頓！`,
    locked: () => '那傢伙還沒露面呢。',
    owned: () => '好劍！要交給誰？',
  };

  // ── 素材和裝備 ──
  function materials(id: BossId) {
    const record = campaign.save[id], boss = bosses[id];
    return `<div class="forge-mats">${kinds.map(kind => {
      const have = record[kind], need = recipe[kind];
      return `<div class="forge-mat ${have >= need ? 'enough' : 'lacking'}" role="img" aria-label="${boss[kind]}，已有 ${have}，需要 ${need}">
        <i class="forge-ore" style="${oreSpot(id, kind)}"><em>${have}/${need}</em></i><b>${boss[kind]}</b>
        <span class="forge-pips">${Array.from({ length: need }, (_, i) => `<u class="${i < have ? 'on' : ''}"></u>`).join('')}</span></div>`;
    }).join('')}</div>`;
  }
  const party = () => campaign.save.party.filter(hero => campaign.save.partners.includes(hero));
  function crew(id: Weapon) {
    return `<div class="forge-crew" role="group" aria-label="裝備給哪一位">${party().map(hero => {
      const held = weaponOf(campaign.save, hero), mine = held === id;
      return `<button data-hero="${hero}" class="${mine ? 'mine' : ''}" aria-pressed="${mine}" aria-label="${mine ? `${heroes[hero].name}正在使用` : `裝備給${heroes[hero].name}，目前是${nameOf(held)}`}">
        <i class="forge-face" style="${faceStyle(hero)}"></i><img src="${blade(held, 'icon')}" alt="" draggable="false"><span>${mine ? '使用中' : heroes[hero].name}</span></button>`;
    }).join('')}</div>`;
  }

  function panel() {
    const id = picked, state = stateOf(campaign.save, id), skill = skillOf(id);
    const action = state === 'owned' ? `<p class="forge-ask">裝備給誰？</p>${crew(id)}`
      : materials(id as BossId) + (state === 'craftable' ? '<button class="go forge-make"><b class="ol">打造</b></button>'
      : state === 'short' ? `<button class="go forge-hunt"><b class="ol">去討伐${bosses[id as BossId].short}</b></button>`
      : `<p class="forge-locked">${lock}<span>${unlockText(campaign.save, id as BossId)}</span></p>`);
    info.innerHTML = `<header><h2>${nameOf(id)}</h2><em class="forge-state s-${state}">${stateText[state]}</em></header>
      <div class="forge-skill">${diagram(id)}<b>劍技「${skill.art}」</b><p>${skill.line}</p></div>${action}${problem ? `<p class="forge-problem" role="alert">${problem}</p>` : ''}`;
    const make = info.querySelector<HTMLButtonElement>('.forge-make'), hunt = info.querySelector<HTMLButtonElement>('.forge-hunt');
    if (make) make.onclick = () => start(id);
    if (hunt) hunt.onclick = () => {
      // 對話還在載入時先鎖住，不然可以去打造別把，打到一半被對話蓋掉。
      main.inert = true;
      void openHunt(nav, { setup: { ...huntFor(campaign.save, id as BossId, Math.floor(Math.random() * 2 ** 31)), autoFollow: settings.autoFollow } }, campaign).finally(() => { main.inert = phase !== 'idle'; });
    };
    for (const button of info.querySelectorAll<HTMLButtonElement>('[data-hero]')) button.onclick = () => wear(button.dataset.hero as Hero, id);
  }

  function marks() {
    for (const button of rail.querySelectorAll<HTMLButtonElement>('[data-sword]')) {
      const id = button.dataset.sword as Weapon, state = stateOf(campaign.save, id);
      button.className = `s-${state}`;
      button.setAttribute('aria-pressed', String(id === picked));
      button.setAttribute('aria-label', `${nameOf(id)}，${stateText[state]}`);
      button.querySelector('span')!.textContent = stateText[state];
    }
  }

  function display() {
    const state = stateOf(campaign.save, picked), art = swordArt(picked);
    show.className = `forge-show s-${state}`;
    show.style.setProperty('--glow', art.glow);
    show.style.setProperty('--light', art.light[1]);
    if (state === 'craftable') warm(blade(picked, 'large'));
    if (image.dataset.sword !== picked) {
      image.dataset.sword = picked;
      image.src = blade(picked, 'large');
      // 換一把時重新滑進來
      show.style.animation = 'none'; void show.offsetWidth; show.style.animation = '';
    }
  }

  function render() { marks(); display(); panel(); }

  function pick(id: Weapon) {
    if (phase !== 'idle') return;
    picked = id; problem = '';
    dismiss();
    render();
    say(remark[stateOf(campaign.save, id)](id));
  }

  function wear(hero: Hero, id: Weapon) {
    const { result: done, problem: trouble } = campaign.update(save => equip(save, hero, id));
    problem = trouble?.message ?? '';
    const refocus = info.contains(document.activeElement);
    render();
    if (refocus) info.querySelector<HTMLElement>(`[data-hero=${hero}]`)?.focus({ preventScroll: true });
    if (!done.equipped) return;
    say(`${heroes[hero].name}換上${nameOf(id)}了！`);
    void present(hero);
  }

  // ── 打造演出 ──
  // 演出和成品展示多塞一筆瀏覽紀錄，系統返回鍵和 Esc 先收掉它，不會直接回港口。
  const marked = () => (history.state as { forge?: number } | null)?.forge !== undefined;
  let clock = 0, revealAt = latest, hits = 0, forged: Weapon = picked;

  function setPhase(to: typeof phase) {
    phase = el.dataset.phase = to;
    main.inert = to !== 'idle';
    perform.hidden = to !== 'forging';
    result.hidden = to !== 'result';
  }

  function start(id: Weapon) {
    if (phase !== 'idle') return;
    // 先扣素材、存檔，再演出。中途離開或重新整理，劍都已經到手。
    const { result: done, problem: trouble } = campaign.update(save => craft(save, id));
    problem = trouble?.message ?? '';
    if (!done.crafted) return render();
    forged = id; clock = 0; hits = 0; revealAt = latest;
    dismiss(); hush();
    history.pushState({ ...history.state as object, forge: 1 }, '');
    setPhase('forging');
    fx.begin(null);
    stage.push({ to: closeUp, by: 1, seconds: .55, hold: 30 });
    scope.texture('swords/' + id).then(texture => { if (alive && phase === 'forging' && forged === id && !hits) fx.begin(texture); }, cause => console.warn('劍的貼圖沒載到', id, cause));
    smithy?.puppet.play('forge', { on: moment => { if (moment === 'hit') strike(); } });
    skip.focus({ preventScroll: true });
  }

  function strike() {
    if (phase !== 'forging' || !smithy) return;
    const hit = ++hits, tip = smithy.puppet.tip, x = smith.x + smithy.puppet.travel + (tip?.[0] ?? .84), y = tip?.[1] ?? 1.04;
    audio.play('forge');
    fx.strike(x, y, hit);
    stage.shake([0, .45, .6, 1][hit]!, hit === 3 ? .45 : .25);
    el.dataset.hits = String(hit);
    if (hit === 3) {
      revealAt = clock + (stage.calm ? calmAfterStrike : afterStrike);
      if (!stage.calm) el.classList.add('flashing');
    }
  }

  function reveal() {
    if (phase !== 'forging') return;
    setPhase('result');
    fx.clear();
    stage.home(0);
    const id = forged, skill = skillOf(id);
    result.style.setProperty('--glow', swordArt(id).glow);
    result.style.setProperty('--light', swordArt(id).light[1]);
    delete result.dataset.armed;
    result.innerHTML = `<canvas class="forge-rays" aria-hidden="true"></canvas>
      <p class="forge-done ol">打造完成！</p>
      <div class="forge-prize"><img src="${blade(id, 'large')}" alt="${nameOf(id)}" draggable="false"></div>
      <h2 class="forge-name ol">${nameOf(id)}</h2>
      <p class="forge-art note">劍技「${skill.art}」　${skill.line}</p>
      <div class="forge-give"><p class="ol">裝備給</p>${crew(id)}<button class="plate forge-keep"><span class="plate-row">先收著</span></button></div>`;
    rays(result.querySelector<HTMLCanvasElement>('.forge-rays')!, swordArt(id).light[1]);
    const keep = result.querySelector<HTMLButtonElement>('.forge-keep')!;
    // 按鈕淡入完之前不收點擊（減少動態也留一下），連點跳過才不會按到還看不見的裝備鈕。
    let armed = false;
    keep.onclick = () => { if (armed) close(); };
    for (const button of result.querySelectorAll<HTMLButtonElement>('[data-hero]')) button.onclick = () => { const hero = button.dataset.hero as Hero; if (armed) close(() => wear(hero, id)); };
    const shown = result.querySelector('.forge-give')!.getAnimations().map(animation => animation.finished);
    void Promise.allSettled([new Promise(done => setTimeout(done, 400)), ...shown]).then(() => { armed = true; result.dataset.armed = ''; });
    keep.focus({ preventScroll: true });
  }

  let after: (() => void) | null = null;
  /** 收掉演出或成品展示，回到清單。 */
  function close(then?: () => void) {
    after = then ?? null;
    if (marked()) history.back(); else closed();
  }
  function closed() {
    if (phase === 'idle') return;
    setPhase('idle');
    el.classList.remove('flashing');
    delete el.dataset.hits;
    fx.clear();
    stage.home(0);
    smithy?.puppet.play('idle');
    render();
    const then = after;
    after = null;
    then?.();
    if (document.activeElement === document.body || result.contains(document.activeElement) || perform.contains(document.activeElement))
      rail.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
  }
  const popped = () => {
    if (phase !== 'idle' && !marked()) closed();
    // 瀏覽器的「下一頁」回到多塞的那筆：直接退回來。
    else if (phase === 'idle' && marked()) history.back();
  };
  skip.onclick = reveal;

  part('.forge-try').onclick = () => { requestTrial({ sword: picked }); keepForgePick(picked); nav.open('trial'); };
  for (const button of rail.querySelectorAll<HTMLButtonElement>('[data-sword]')) button.onclick = () => pick(button.dataset.sword as Weapon);
  rail.addEventListener('keydown', event => {
    const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!by) return;
    event.preventDefault();
    const next = forgeSwords[(forgeSwords.indexOf(picked) + by + forgeSwords.length) % forgeSwords.length]!;
    pick(next);
    rail.querySelector<HTMLElement>(`[data-sword=${next}]`)!.focus();
  });
  render();
  rail.querySelector(`[data-sword=${picked}]`)!.setAttribute('autofocus', '');

  smithy = await actor('homura', smith.x, smith.z, 'right');
  // 人載到了才掛：前面失敗的話沒有人會來移除。
  addEventListener('popstate', popped);

  let request = 0, last = performance.now();
  const frame = (now: number) => {
    request = requestAnimationFrame(frame);
    const ms = Math.min(100, now - last);
    last = now;
    if (stage.paused) return;
    for (const body of [smithy, guest]) {
      if (!body) continue;
      body.puppet.follow(stage);
      body.puppet.advance(ms);
      body.standee.place(body.x + (body === guest ? -body.puppet.travel : body.puppet.travel), body.z);
    }
    fx.step(ms / 1000);
    if (phase === 'forging') { clock += ms; if (clock >= revealAt) reveal(); }
    placeSay();
  };

  let hello = 0;
  return {
    el,
    enter() {
      last = performance.now();
      request = requestAnimationFrame(frame);
      if (marked()) history.back();
      rail.querySelector(`[data-sword=${picked}]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      hello = window.setTimeout(() => { if (phase === 'idle' && bubble.hidden) say(remark[stateOf(campaign.save, picked)](picked)); }, 600);
    },
    leave() { hush(); clearTimeout(hello); },
    dispose() {
      alive = false; turn++;
      cancelAnimationFrame(request);
      clearTimeout(quiet); clearTimeout(hello);
      removeEventListener('popstate', popped);
      for (const body of [smithy, guest]) if (body) stage.dismiss(body.standee);
    },
  };
}
