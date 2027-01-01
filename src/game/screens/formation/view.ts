import { foeImage } from '../../bosses/picture';
import { type CpuStyle, cpuStyles } from '../../../hunt/cpu-styles';
import { type Hero, heroes } from '../../../hunt/heroes';
import { type BossId, bosses } from '../../../hunt/roster';
import type { Weapon } from '../../../hunt/rules';
import { audio } from '../../audio';
import { kindIcon, kinds } from '../../battle/facts';
import { type Body, loadBody } from '../../battle/show/flat';
import { skillText } from '../../battle/skills';
import { type CampaignSave, defaultCostume } from '../../campaign/save';
import { openCampaign } from '../../campaign/store';
import { expedition, quarry } from '../../port/depart';
import { homeButton } from '../../port/home';
import { outfitFor } from '../../port/people';
import { skyForm, skyOf } from '../../port/places';
import { loadPortrait } from '../../portrait/load';
import type { Portrait } from '../../portrait/portrait';
import type { PortraitLayout } from '../../portrait/types';
import { dressed } from '../../portrait/worn';
import { loadOutfit, loadSword, outfitsOf, swordIds } from '../../puppet/load';
import { Puppet } from '../../puppet/puppet';
import type { SwordArt } from '../../puppet/types';
import { assets, assetUrl } from '../../shell/catalog';
import { settings } from '../../shell/settings';
import type { ScreenContext, ScreenView } from '../../shell/types';
import type { Standee } from '../../stage/standee';
import { openHunt } from '../../story/before';
import { html, icon } from '../../ui/dom';
import { skillOf } from '../forge/data';
import { affinity } from '../map/data';
import { formationRequest } from '../map/request';
import { keepForgePick } from '../trial/request';
import { arm, bladeLack, bladeName, blades, command, edgeOn, enlist, gearAt, heroAt, joined, joinsAfter, joinText, knowsPassive, learn, leastSeats, limit, mostSeats, ownsBlade, passiveLack, passiveName, passives, passiveText, resize, rest, styleIcon, styles, styleText, trade, traitText, wardrobe, wear } from './data';
import { across, back, dials, front, span } from './deck';
import { Poster } from './poster';
import './formation.css';

const tabs = [['blade', 'sword', '劍'], ['passive', 'charm', '被動'], ['costume', 'shirt', '衣服'], ['style', 'flag', '風格']] as const;
type Tab = typeof tabs[number][0];
/** 共用圖示沒有的兩個，畫法一樣：64×64、實心、挖空處用 --cut。 */
const drawn: Readonly<Record<string, string>> = {
  shirt: '<svg class="ic" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M22 6C25 14 39 14 42 6L60 16 53 32 46 29V58H18V29L11 32 4 16Z"/><path fill="none" stroke="var(--cut,#0005)" stroke-width="4" d="M32 18V54"/></svg>',
  flag: '<svg class="ic" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M10 4H17V60H10ZM20 8C32 2 42 16 58 8V38C42 46 32 32 20 38Z"/><path fill="var(--cut,#0005)" d="M38 14 41 20 47 21 43 25.500 44 32 38 29 32 32 33 25.500 29 21 35 20Z"/></svg>',
};
const pic = (name: string) => drawn[name] ?? icon(name);
const swap = '<svg class="ic" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M20 6 4 22 20 38V28H40V16H20ZM44 26V36H24V48H44V58L60 42Z"/></svg>';
const bladeIcon = (id: string) => assetUrl(assets.get('swords/' + id)!, 'icon');
const medal = (element: number) => { const kind = kinds[element]!; return `<i class="fm-element" style="--m:var(--${kind});--m-lo:var(--${kind}-lo)">${icon(kindIcon[kind])}</i>`; };
/** 被動用那隻首領的核心當圖示，和工坊同一張拼圖。 */
const coreOrder: readonly BossId[] = ['crab', 'dragon', 'lava', 'frost', 'forest', 'thunder', 'sand', 'silk', 'stone', 'eclipse'];
const core = (id: BossId) => { const i = coreOrder.indexOf(id); return `<i class="fm-core" style="background-position:${i % 5 * 25}% ${((Math.floor(i / 5) + 2) * 100 / 3).toFixed(2)}%"></i>`; };

const layouts = import.meta.glob<PortraitLayout>('../../../assets/portraits/*/layout.json', { eager: true, import: 'default' });
/** 衣服卡上的半身圖：從大立繪的拼圖裁出頭到腰。 */
function bust(hero: Hero, costume: string): string {
  const id = dressed('portraits', hero, costume), layout = layouts[`../../../assets/portraits/${id}/layout.json`], entry = assets.get('portraits/' + id);
  if (!layout || !entry || costume !== defaultCostume && id === hero) return '';
  const { body: { box: [bx, by], at: [ax, ay] }, face: { box: [fx, , fw] }, sheet: [wide, tall] } = layout, w = 760, h = 900, left = fx + fw / 2 - w / 2 - bx + ax - 40, top = Math.max(0, -by) + ay;
  return `background-image:url('${assetUrl(entry, 'small')}');background-size:${(wide / w * 100).toFixed(2)}% ${(tall / h * 100).toFixed(2)}%;background-position:${(left / (wide - w) * 100).toFixed(2)}% ${(top / (tall - h) * 100).toFixed(2)}%`;
}
const costumeName = (hero: Hero, outfit: string | undefined) => assets.get(`characters/${hero}-${outfit}`)?.use.split('：')[1] ?? '平常的衣服';

interface Member { readonly hero: Hero; body: Body; standee: Standee | null; sword: string; costume: string; busy: boolean; x: number; z: number; toX: number; toZ: number; hop: number; flash: number; dim: number; /** 還要高興多久（毫秒），之後回到平常站姿。 */ cheer: number }
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** 離開再回來（例如打完一場）還看著同一個人、同一頁。 */
const kept: { hero: Hero | null; tab: Tab } = { hero: null, tab: 'blade' };

export async function openFormation({ nav, stage, scope, layer, device }: ScreenContext): Promise<ScreenView> {
  const campaign = openCampaign(), asked = formationRequest(), boss = asked?.boss ?? quarry(campaign.save), foe = affinity(boss);
  const forged = swordIds(), below = nav.path.at(-2);
  let at = Math.max(0, kept.hero ? campaign.save.party.indexOf(kept.hero) : 0), tab: Tab = kept.tab, peek: string | null = null, alive = true;

  const el = html(`<div class="fm">
    <div class="fm-area" aria-hidden="true"></div>
    <div class="fm-bodies">${Array.from({ length: mostSeats }, (_, i) => `<button class="fm-body" data-body="${i}"></button>`).join('')}</div>
    <div class="fm-top">
      <button class="plate plate-icon fm-back" aria-label="${below === 'map' ? '回地圖' : below === 'port' ? '回港口' : '返回'}">${icon('back')}</button>
      <h1 class="plate fm-title"><b>編成</b></h1>
    </div>
    <p class="note fm-foe" aria-label="${bosses[boss].name}，弱點${foe.weak.name}，抗性${foe.resist.name}"><span class="fm-beast">${foeImage(boss)}</span><b>${bosses[boss].short}</b><span>弱點</span>${medal(foe.weak.element)}<span>抗性</span>${medal(foe.resist.element)}</p>
    <section class="fm-card" aria-live="polite"></section>
    <div class="fm-spots" role="group" aria-label="站位">${Array.from({ length: mostSeats }, (_, i) => `<div class="fm-spot" data-spot="${i}"></div>`).join('')}</div>
    <div class="fm-bar"><div class="fm-size" role="group" aria-label="出戰人數"><span class="ol">人數</span>${[2, 3, 4].map(n => `<button class="plate" data-size="${n}">${n}</button>`).join('')}</div>
      <button class="plate fm-presets"><span class="plate-row">${icon('deck')}預設</span></button></div>
    <section class="fm-panel" aria-label="配裝"><div class="fm-tabs" role="group" aria-label="要換什麼">${tabs.map(([id, mark, name]) => `<button data-tab="${id}">${pic(mark)}<b>${name}</b></button>`).join('')}</div><div class="fm-page"></div></section>
    <button class="go fm-go" autofocus aria-label="出發討伐，${bosses[boss].name}"><b class="ol">出發討伐</b></button>
    <p class="note fm-toast" role="status" hidden></p>
  </div>`);
  el.style.setProperty('--ores', `url('${assetUrl(assets.get('scenes/forge-ores')!, device.textures)}')`);
  const part = <T extends HTMLElement = HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
  const area = part('.fm-area'), card = part('.fm-card'), spotsBox = part('.fm-spots'), page = part('.fm-page'), toast = part('.fm-toast');
  const bodies = [...el.querySelectorAll<HTMLButtonElement>('.fm-body')], spots = [...el.querySelectorAll<HTMLElement>('.fm-spot')];
  const hero = () => heroAt(campaign.save, at), ready = () => joined(campaign.save, hero());

  let quiet = 0;
  function say(text: string) {
    clearTimeout(quiet);
    toast.textContent = text; toast.hidden = false;
    toast.style.animation = 'none'; void toast.offsetWidth; toast.style.animation = '';
    quiet = window.setTimeout(() => { toast.hidden = true; }, 2600);
  }

  /* ── 甲板上的人 ── */
  const cast = new Map<Hero, Member>();
  let tall = 1.8, wide = 0, high = 0, footed = -1;
  const swordOf = (who: Hero, save: CampaignSave = campaign.save) => { const id = gearAt(save, save.party.indexOf(who)).weapon; return forged.includes(id) ? id : 'basic'; };
  const make = (who: Hero, sword: string, costume: string): Promise<Body> => loadBody(scope, who, sword, costume);
  async function arrive(who: Hero) {
    const sword = swordOf(who), costume = campaign.save.costumes.worn[who], body = await make(who, sword, costume);
    if (!alive) return;
    cast.set(who, { hero: who, body, standee: stage.stand(body.standing(tall)), sword, costume, busy: false, x: 0, z: 0, toX: 0, toZ: 0, hop: 0, flash: 0, dim: 0, cheer: 0 });
  }
  /** 手上的劍和身上的衣服換成存檔裡那一套。連點好幾把時，只有最後那把算數。 */
  async function redress(member: Member) {
    if (member.busy) return;
    member.busy = true;
    try {
      for (;;) {
        const sword = swordOf(member.hero), costume = campaign.save.costumes.worn[member.hero];
        if (!alive || sword === member.sword && costume === member.costume) break;
        const { body } = member;
        if (body instanceof Puppet) {
          const outfit = outfitFor(costume, outfitsOf(member.hero)) ?? '';
          const [blade, clothes] = await Promise.all([sword === member.sword ? null : loadSword(scope, sword), costume === member.costume ? null : loadOutfit(scope, member.hero, outfit)]);
          if (!alive) return;
          if (blade) body.hold(blade);
          if (clothes) body.wear(clothes);
        } else {
          const next = await make(member.hero, sword, costume);
          if (!alive) return;
          if (member.standee) stage.dismiss(member.standee);
          member.body = next; member.standee = stage.stand(next.standing(tall));
        }
        member.sword = sword; member.costume = costume; member.flash = 1;
        member.body.play('win'); member.cheer = 1500;
      }
    } catch (cause) { if (alive) { console.warn('換裝的圖沒載到', member.hero, cause); say('圖沒載到，等一下再試'); } } finally { member.busy = false; }
  }

  /** 四個站位在哪裡：照介面留給甲板的那一塊排。 */
  function arrange(jump = false) {
    wide = el.clientWidth; high = el.clientHeight;
    if (!wide || !high) return;
    const { save } = campaign, aspect = stage.canvas.clientWidth / stage.canvas.clientHeight, foot = spotsBox.offsetTop - 6, step = area.offsetWidth / mostSeats;
    footed = stage.footing(foot / high);
    const fraction = (seat: number) => (area.offsetLeft + (seat + .5) * step) / wide, metre = high / span;
    const wanted = clamp(step * 1.92 / metre, 1.1, (foot - 66) / metre);
    if (Math.abs(wanted - tall) > .02) {
      tall = wanted;
      for (const member of cast.values()) { if (member.standee) stage.dismiss(member.standee); member.standee = stage.stand(member.body.standing(tall)); }
    }
    save.party.forEach((who, seat) => {
      const member = cast.get(who), z = seat < save.team ? front : back, x = across(fraction(seat), aspect, z), dial = dials[seat]!;
      dial.x = x; dial.z = z + .02; dial.open = joined(save, who) ? 1 : 0; dial.chosen = seat === at && joined(save, who) ? 1 : 0;
      if (!member) return;
      if (!jump && (Math.abs(member.toX - x) > .05 || Math.abs(member.toZ - z) > .05)) member.hop = 1;
      member.toX = x; member.toZ = z;
      if (jump || stage.calm) { member.x = x; member.z = z; member.hop = 0; }
    });
    spots.forEach((spot, seat) => { spot.style.left = `${(fraction(seat) * wide - spotsBox.offsetLeft).toFixed(1)}px`; });
    pose();
  }

  /* ── 大立繪和背後的劍 ── */
  const portraits = new Map<string, Promise<Portrait>>(), poster = scope.own(new Poster(stage.calm));
  layer.add(poster.mesh);
  /** 載好的都要推進，退場的那位才會淡出去。 */
  const shown = new Set<Portrait>();
  let facing: Portrait | null = null, posted = '';
  const keyOf = (who: Hero) => dressed('portraits', who, campaign.save.costumes.worn[who]);
  function portraitOf(who: Hero) {
    const key = keyOf(who);
    let job = portraits.get(key);
    if (!job) {
      job = loadPortrait(scope, who, { costume: campaign.save.costumes.worn[who], calm: stage.calm, seed: portraits.size + 3 }).then(one => { layer.add(one.root); shown.add(one); one.figure.speak(true, true); one.figure.advance(400); return one; });
      portraits.set(key, job);
      job.catch(() => portraits.delete(key));
    }
    return job;
  }
  function pose() {
    if (!wide) return;
    const { clientWidth: width, clientHeight: height } = stage.canvas, unit = width / wide, center = card.offsetLeft + card.offsetWidth * .53, floor = (card.offsetTop + 10) * unit;
    facing?.stand('left', { width, height, unit, floor, top: 40 * unit, at: center * unit / width, behind: true });
    poster.put(center * unit + 44 * unit, floor * .62, Math.min(high * .96, 420) * unit, width, height);
  }
  /** 換成現在這個人。mood 是換好裝之後的表情。 */
  async function portray(mood: 'normal' | 'happy' = 'normal') {
    const who = hero(), key = keyOf(who), sword = swordOf(who);
    const [one, blade] = await Promise.all([
      portraitOf(who).catch(cause => { console.warn('立繪沒載到', key, cause); return null; }),
      ready() ? scope.texture('swords/' + sword).catch(cause => { console.warn('劍圖沒載到', sword, cause); return null; }) : null]);
    if (!alive || who !== hero() || key !== keyOf(who) || sword !== swordOf(who)) return;
    // 沒載到就空著，不能留著上一位的臉。
    if (!one) { facing?.show(false, stage.calm); facing = null; }
    if (one && one !== facing) { facing?.show(false, stage.calm); facing = one; pose(); one.show(true, stage.calm); }
    if (one) { one.veiled = !ready(); one.figure.feel(ready() ? mood : 'normal'); }
    const id = ready() ? sword : '';
    if (id !== posted) { posted = blade ? id : ''; if (blade) poster.show(blade, (assets.get('swords/' + sword) as unknown as { sword: SwordArt }).sword.glow); else poster.hide(); }
  }

  /* ── 介面 ── */
  function drawCard() {
    const who = hero(), spec = heroes[who], edge = edgeOn(who, boss);
    card.innerHTML = `<header>${medal(spec.element)}<h2>${spec.name}</h2><span>${spec.job}</span></header>` + (ready()
      ? `<p>${icon('swords')}<span><b>${spec.active}</b>${skillText[who]}</span></p><p>${icon('auto')}<span><b>${spec.passive}</b>${traitText[who]}</span></p>`
      : `<p class="fm-later">${icon('lock')}<span>${joinText(who)}</span></p><p>${icon('swords')}<span><b>${spec.active}</b>${skillText[who]}</span></p>`);
    card.dataset.edge = edge ?? '';
  }
  function drawSpots() {
    const { save } = campaign, held = spots.findIndex(spot => spot.contains(document.activeElement));
    save.party.forEach((who, seat) => {
      const spec = heroes[who], here = joined(save, who), gear = gearAt(save, seat), fights = seat < save.team, mine = seat === at, edge = edgeOn(who, boss), role = seat ? fights ? `${seat + 1}` : '待命' : '隊長';
      const body = bodies[seat]!, spot = spots[seat]!, moved = ready() && here && !mine;
      body.setAttribute('aria-pressed', String(mine));
      body.setAttribute('aria-label', here ? `${spec.name}，${fights ? seat ? `第 ${seat + 1} 位` : '隊長' : '待命'}，${bladeName(gear.weapon)}，被動${passiveName(gear.passive)}${edge === 'good' ? '，屬性有利' : edge === 'bad' ? '，屬性不利' : ''}` : `${spec.name}，${joinText(who)}`);
      body.innerHTML = here && edge ? `<i class="fm-edge ${edge}">${edge === 'good' ? '有利' : '不利'}</i>` : '';
      spot.className = `fm-spot${mine ? ' mine' : ''}${here ? '' : ' locked'}${fights ? '' : ' bench'}`;
      const act = moved ? `<button class="fm-act swap" data-act="trade" aria-label="${heroes[hero()].name}和${spec.name}換位置">${swap}<b>換位</b></button>`
        : !mine || !here ? '' : !fights && save.team < limit(save) ? '<button class="fm-act join" data-act="enlist"><b>＋出戰</b></button>'
        : fights && seat && save.team > leastSeats ? '<button class="fm-act" data-act="rest"><b>去待命</b></button>' : `<span class="fm-act still"><b>${fights ? spec.name : '待命中'}</b></span>`;
      spot.innerHTML = here ? `<p class="fm-gear"><em>${role}</em><img src="${bladeIcon(gear.weapon)}" alt="" draggable="false">${gear.passive ? core(gear.passive as BossId) : ''}</p>${act}`
        : `<p class="fm-wait">${icon('lock')}<span>打贏${joinsAfter(who) ? bosses[joinsAfter(who)!].short : '首領'}<br>就加入</span></p>`;
      const button = spot.querySelector<HTMLButtonElement>('button');
      if (button) button.onclick = () => { const kind = button.dataset.act; if (kind === 'trade') change(now => trade(now, at, seat), hero()); else change(now => kind === 'enlist' ? enlist(now, seat) : rest(now, seat), who); };
    });
    // 按鈕換掉了，鍵盤焦點留在同一個位置。
    if (held >= 0) (spots[held]!.querySelector('button') ?? bodies[held]!).focus({ preventScroll: true });
    for (const button of el.querySelectorAll<HTMLButtonElement>('[data-size]')) {
      const n = Number(button.dataset.size), open = n <= limit(save);
      button.classList.toggle('on', n === save.team);
      button.setAttribute('aria-pressed', String(n === save.team));
      button.setAttribute('aria-disabled', String(!open));
      button.setAttribute('aria-label', open ? `${n} 人出戰` : `${n} 人出戰，夥伴還不夠`);
    }
  }

  const cell = (key: string, inner: string, { on = false, shut = false, name }: { on?: boolean; shut?: boolean; name: string }) =>
    `<button class="fm-cell${shut ? ' shut' : ''}${peek === key ? ' peek' : ''}" data-pick="${key}" aria-pressed="${on}" aria-label="${name}">${inner}${shut ? icon('lock') : ''}</button>`;
  function pages(): string {
    const { save } = campaign, who = hero(), gear = gearAt(save, at);
    if (!ready()) return `<div class="fm-absent">${icon('lock')}<b>${joinText(who)}</b><span>加入後就能換劍、換被動。</span></div>`;
    if (tab === 'blade') {
      const id = (peek ?? gear.weapon) as Weapon, own = ownsBlade(save, id), skill = skillOf(id);
      return `<div class="fm-grid" role="group" aria-label="劍">${blades.map(one => cell(one, `<img src="${bladeIcon(one)}" alt="" draggable="false">`, { on: one === gear.weapon, shut: !ownsBlade(save, one), name: `${bladeName(one)}${ownsBlade(save, one) ? '' : '，' + bladeLack(save, one as BossId)}` })).join('')}</div>
        <div class="fm-told"><p><b>${bladeName(id)}<em>${skill.art}</em></b><span>${own ? skill.line : bladeLack(save, id as BossId)}</span></p>${own ? '' : `<button class="plate fm-forge"><span class="plate-row">${icon('forge')}工坊</span></button>`}</div>`;
    }
    if (tab === 'passive') {
      const id = (peek ?? gear.passive) as BossId | null, learned = !id || knowsPassive(save, id);
      return `<div class="fm-grid" role="group" aria-label="被動">${cell('none', '<i class="fm-none"></i>', { on: !gear.passive, name: '不帶被動' })}${passives.map(one => cell(one, core(one), { on: one === gear.passive, shut: !knowsPassive(save, one), name: `${passiveName(one)}，${knowsPassive(save, one) ? passiveText[one] : passiveLack(save, one)}` })).join('')}</div>
        <div class="fm-told"><p><b>${id ? passiveName(id) : '不帶被動'}</b><span>${!id ? '打贏同一隻首領 3 次，就能學會牠的被動。' : learned ? passiveText[id] + '。' : passiveText[id] + '。' + passiveLack(save, id)}</span></p></div>`;
    }
    if (tab === 'costume') {
      const outfits = outfitsOf(who), list = wardrobe(outfits), now = save.costumes.worn[who];
      return `<div class="fm-closet" role="group" aria-label="衣服">${list.map(id => { const name = costumeName(who, id === defaultCostume ? outfits[0] : id), look = bust(who, id);
        return `<button class="fm-dress" data-pick="${id}" aria-pressed="${id === now}" aria-label="${name}">${look ? `<i style="${look}"></i>` : `<i class="fm-moon">${icon('moon')}</i>`}<b>${name}</b></button>`; }).join('')}${list.length < 2 ? '<p class="fm-only">其他衣服還在做，<br>之後再來看看。</p>' : ''}</div>`;
    }
    return `<div class="fm-styles" role="group" aria-label="作戰風格">${styles.map(id => `<button data-pick="${id}" aria-pressed="${id === save.cpuStyles[at]}">${icon(styleIcon[id])}<b>${cpuStyles[id]}</b><span>${styleText[id]}</span></button>`).join('')}</div>
      <p class="fm-note">${at === 0 ? '隊長由你操作，自動戰鬥時才照這個打。' : `${heroes[who].name}會照這個自己打。`}</p>`;
  }
  function drawPage() {
    for (const button of el.querySelectorAll<HTMLButtonElement>('[data-tab]')) button.setAttribute('aria-pressed', String(button.dataset.tab === tab));
    const held = page.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.pick : undefined;
    page.innerHTML = pages();
    for (const button of page.querySelectorAll<HTMLButtonElement>('[data-pick]')) button.onclick = () => pick(button.dataset.pick!);
    const smithy = page.querySelector<HTMLButtonElement>('.fm-forge');
    if (smithy) smithy.onclick = () => { keepForgePick(peek as Weapon); nav.open('forge'); };
    if (held) page.querySelector<HTMLElement>(`[data-pick="${held}"]`)?.focus({ preventScroll: true });
  }
  function draw() { drawCard(); drawSpots(); drawPage(); arrange(); }

  /** 改編成：存檔、重畫，換過裝的人馬上換上。follow 是改完要看著誰。 */
  function change(edit: (save: CampaignSave) => CampaignSave, follow: Hero = hero()): boolean {
    const before = campaign.save, { problem } = campaign.update(save => ({ save: edit(save) }));
    at = Math.max(0, campaign.save.party.indexOf(follow));
    kept.hero = hero();
    if (problem) say(problem.message);
    draw();
    for (const member of cast.values()) void redress(member);
    return JSON.stringify(before) !== JSON.stringify(campaign.save);
  }
  function pick(id: string) {
    const who = hero(), { save } = campaign;
    if (tab === 'blade') {
      peek = ownsBlade(save, id as Weapon) ? null : id;
      if (peek) return drawPage();
      if (change(now => arm(now, at, id as Weapon))) { audio.play('ward'); void portray('happy'); }
    } else if (tab === 'passive') {
      const wanted = id === 'none' ? null : id as BossId;
      peek = !wanted || knowsPassive(save, wanted) ? null : id;
      if (peek) return drawPage();
      if (change(now => learn(now, at, wanted))) { audio.play('skill'); const member = cast.get(who); if (member) member.flash = 1; void portray('happy'); }
    } else if (tab === 'costume') {
      if (change(now => wear(now, who, id, outfitsOf(who)))) { audio.play('skill'); void portray('happy'); }
    } else if (change(now => command(now, at, id as CpuStyle))) cast.get(who)?.body.play('greet');
  }
  function select(seat: number) {
    if (seat !== at) { peek = null; at = seat; kept.hero = hero(); draw(); void portray(); }
    if (ready()) cast.get(hero())?.body.play('greet');
  }

  /* ── 拖曳換位 ── */
  let drag: { readonly seat: number; readonly id: number; readonly from: number; readonly top: number; on: boolean; over: number } | null = null, dropped = false;
  const seatUnder = (clientX: number) => {
    const box = el.getBoundingClientRect(), x = (clientX - box.left) / box.width * wide, seat = Math.floor((x - area.offsetLeft) / (area.offsetWidth / mostSeats));
    return seat >= 0 && seat < mostSeats && joined(campaign.save, heroAt(campaign.save, seat)) ? seat : -1;
  };
  function endDrag(drop: boolean) {
    if (!drag) return;
    const { seat, on, over } = drag;
    drag = null;
    for (const dial of dials) dial.aimed = 0;
    delete el.dataset.dragging;
    if (!on) return;
    dropped = true;
    setTimeout(() => { dropped = false; });
    if (drop && over >= 0 && over !== seat) { const who = heroAt(campaign.save, seat); change(now => trade(now, seat, over), who); audio.play('match'); void portray(); } else arrange();
  }
  bodies.forEach((button, seat) => {
    button.onclick = () => { if (!dropped) select(seat); };
    button.onpointerdown = event => {
      if (event.button > 0 || drag || !joined(campaign.save, heroAt(campaign.save, seat))) return;
      drag = { seat, id: event.pointerId, from: event.clientX, top: event.clientY, on: false, over: seat };
      button.setPointerCapture(event.pointerId);
    };
    button.onpointermove = event => {
      if (!drag || drag.id !== event.pointerId) return;
      if (!drag.on) { if (Math.hypot(event.clientX - drag.from, event.clientY - drag.top) < 9) return; drag.on = true; el.dataset.dragging = ''; if (seat !== at) select(seat); }
      drag.over = seatUnder(event.clientX);
      dials.forEach((dial, i) => { dial.aimed = i === drag!.over && i !== seat ? 1 : 0; });
      const member = cast.get(heroAt(campaign.save, seat)), box = el.getBoundingClientRect();
      if (member) member.toX = across(clamp((event.clientX - box.left) / box.width, .05, .95), stage.canvas.clientWidth / stage.canvas.clientHeight, member.toZ);
    };
    button.onpointerup = () => endDrag(true);
    button.onpointercancel = () => endDrag(false);
    button.onkeydown = event => {
      const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (!by) return;
      event.preventDefault();
      const next = (seat + by + mostSeats) % mostSeats;
      select(next); bodies[next]!.focus({ preventScroll: true });
    };
  });

  for (const button of el.querySelectorAll<HTMLButtonElement>('[data-tab]')) button.onclick = () => { tab = kept.tab = button.dataset.tab as Tab; peek = null; drawPage(); };
  for (const button of el.querySelectorAll<HTMLButtonElement>('[data-size]')) button.onclick = () => {
    const n = Number(button.dataset.size), { save } = campaign;
    if (n <= limit(save)) { change(now => resize(now, n)); return; }
    const next = save.party.find(who => !joined(save, who));
    say(next ? `${joinText(next)}，再來 ${n} 人出戰` : '夥伴還不夠');
  };
  part('.fm-back').onclick = () => nav.back();
  // 從地圖、圖鑑進來時，返回鍵只退一層，另外給一顆直接回港口的。從港口進來的返回鍵就是回港口，不重複放。
  if (below !== 'port') part('.fm-back').after(homeButton(nav));
  part('.fm-presets').onclick = () => nav.open('presets');
  part('.fm-go').onclick = () => {
    if (el.inert) return;
    // 對話和戰場還在載入時先鎖住，免得連點。
    el.inert = true;
    campaign.update(now => ({ save: { ...now, target: boss } }));
    void openHunt(nav, { setup: { ...expedition(campaign.save, Math.floor(Math.random() * 2 ** 31)), boss, autoFollow: settings.autoFollow } }, campaign).finally(() => { el.inert = false; });
  };

  /** 套用預設之後回到這裡：接上最新的存檔，人跑到新的位置、換上新的裝備。 */
  const unwatch = nav.onChange(() => { if (nav.path.at(-1) === 'formation' && alive && el.isConnected) { const who = hero(); change(save => save, who); void portray(); } });

  const resized = new ResizeObserver(() => arrange(true));
  resized.observe(el); resized.observe(card);
  /** 每格把可以點的範圍貼在人身上。 */
  function track() {
    if (!wide) return;
    campaign.save.party.forEach((who, seat) => {
      const member = cast.get(who), button = bodies[seat]!;
      if (!member) return;
      const [u, v] = stage.screen(member.x, 0, member.z), top = stage.screen(member.x, tall * 1.04, member.z)[1], step = area.offsetWidth / mostSeats, w = Math.max(44, step - 6);
      button.style.cssText = `width:${w.toFixed(1)}px;height:${((v - top) * high).toFixed(1)}px;transform:translate(${(u * wide - w / 2).toFixed(1)}px,${(top * high).toFixed(1)}px)`;
    });
  }

  draw();
  await Promise.all([...campaign.save.party.map(who => arrive(who).catch(cause => console.warn('編成的人沒載到', who, cause))), portray()]);
  stage.phase(skyForm(skyOf(campaign.save)), 0);

  let request = 0, last = performance.now();
  const frame = (now: number) => {
    request = requestAnimationFrame(frame);
    const ms = Math.min(100, now - last), { save } = campaign;
    last = now;
    if (stage.paused) return;
    const near = 1 - Math.exp(-ms / 85);
    for (const member of cast.values()) {
      const { body, standee } = member, seat = save.party.indexOf(member.hero), here = joined(save, member.hero), held = drag?.on && drag.seat === seat;
      if (!standee) continue;
      member.x += (member.toX - member.x) * near; member.z += (member.toZ - member.z) * near;
      member.hop = Math.max(0, member.hop - ms / 340); member.flash = Math.max(0, member.flash - ms / 420);
      member.dim += ((seat < save.team ? 0 : .34) - member.dim) * near;
      if (member.cheer > 0 && (member.cheer -= ms) <= 0 && body.player.action === 'win') body.play('idle');
      if (body instanceof Puppet) body.follow(stage);
      body.player.advance(ms); body.draw();
      const lift = stage.calm ? 0 : held ? .16 : Math.sin(member.hop * Math.PI) * .3;
      standee.place(member.x + (body instanceof Puppet ? body.travel : 0), member.z, lift);
      if (!here) standee.glow(1, '#141b4a'); else if (member.flash > 0 && !stage.calm) standee.glow(member.flash * .85, '#fff6d0'); else standee.glow(member.dim, '#3a4686');
    }
    for (const one of shown) one.advance(ms);
    poster.advance(ms);
    track();
  };
  // 其他人的立繪先在背景載好，點下去就換得過去。
  void (async () => { for (const who of campaign.save.party) { if (!alive) return; await portraitOf(who).catch(() => {}); } })();
  request = requestAnimationFrame(frame);

  return {
    el,
    enter() {
      last = performance.now();
      arrange(true);
      if (campaign.save.notices.length) nav.open('changes');
    },
    leave() { toast.hidden = true; },
    dispose() {
      alive = false;
      cancelAnimationFrame(request); clearTimeout(quiet); stage.unfoot(footed);
      unwatch(); resized.disconnect();
      for (const { standee } of cast.values()) if (standee) stage.dismiss(standee);
    },
  };
}
