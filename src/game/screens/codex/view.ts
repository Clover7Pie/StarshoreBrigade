import { debugging } from '../../battle/debug';
import { strikeOf } from '../../bosses/battle';
import { foeImage } from '../../bosses/picture';
import { commissions } from '../../../hunt/commissions';
import { passiveFor } from '../../../hunt/passives';
import { bosses, type BossId, elements } from '../../../hunt/roster';
import { recipe } from '../../../hunt/rules';
import { bossIds as models, loadBoss } from '../../bosses/load';
import { audio, bossSounds } from '../../audio';
import type { Boss } from '../../bosses/boss';
import { openCampaign } from '../../campaign/store';
import { homeButton } from '../../port/home';
import { assets, assetUrl } from '../../shell/catalog';
import type { ScreenContext, ScreenView } from '../../shell/types';
import { findStory, openStory, storyIds } from '../../story/flow';
import { replayJoining } from '../../summon/flow';
import { html, icon } from '../../ui/dom';
import { faceStyle } from '../forge/face';
import { accessOf, accessText, chapterNames, firstBoss, freshPassives, memories, type Memory, passivesTold, shelf, type Tale } from './data';
import { fitted } from './fit';
import { at, fieldOf } from './place';
import './codex.css';

/** 首領站的前後位置，和戰前對話相同。 */
const depth = -3.4;
/** 規則裡的招式代號和動作檔名稱不同的部分。 */
const tabs = [['data', '資料'], ['moves', '招式'], ['story', '故事']] as const;
type Tab = typeof tabs[number][0];

const count = (value: number | null | undefined, unit: string) => value == null ? '—' : `${value} ${unit}`;
const facts = (rows: readonly (readonly [string, string])[]) => `<dl>${rows.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`;

/** 還沒遇過的首領只給剪影，用舊版的立繪。它是 SVG，同一張圖可能出現好幾次，內部編號要各自獨立，漸層才不會指錯。 */
const drawing = (id: BossId, form: number, key: string) => commissions.bossPortrait(id, form).replaceAll(`${id}-${form}-`, `${key}-${id}-${form}-`);

export async function openCodex({ nav, stage, scope }: ScreenContext): Promise<ScreenView> {
  const campaign = openCampaign();
  // 一段劇本沒載到，只少那一段。
  const tales: Tale[] = (await Promise.all(storyIds().map(id => findStory(id).catch(cause => { console.warn('劇本沒載到', id, cause); return null; })))).filter(tale => tale !== null);
  const calmArt = (id: BossId) => assets.get(`story/${id}-calm`);
  const calmText = (id: BossId) => tales.find(tale => tale.event === 'after:' + id)?.recap ?? '';

  if (!at.back) Object.assign(at, { page: 'beasts', boss: null, form: 0, calm: false, tab: 'data', scroll: 0, played: '' });
  at.back = false;
  at.boss ??= firstBoss(campaign.save);
  const el = html(`<div class="codex">
    <div class="codex-wall" aria-hidden="true"></div>
    <header class="codex-top"><h1 class="codex-title plate">${icon('codex')}<b>圖鑑館</b></h1>
      <div class="codex-pages" role="group" aria-label="館藏"><button class="plate" data-page="beasts"><span class="plate-row">巨獸</span></button><button class="plate" data-page="stories"><span class="plate-row">劇情回顧</span></button></div></header>
    <section class="codex-window" aria-label="首領大圖"><div class="codex-picture"></div><div class="codex-forms" role="group" aria-label="四階段"></div></section>
    <article class="codex-book" aria-live="polite"></article>
    <nav class="codex-shelf" aria-label="選擇巨獸">${shelf.map(id => `<button data-boss="${id}"><span class="codex-frame">${foeImage(id)}</span></button>`).join('')}</nav>
    <div class="codex-stories" hidden></div>
    <div class="codex-notice" role="dialog" aria-modal="true" aria-label="學會新被動" hidden></div>
  </div>`);
  const part = <T extends HTMLElement = HTMLElement>(selector: string) => el.querySelector<T>(selector)!;
  const pane = part('.codex-window'), picture = part('.codex-picture'), forms = part('.codex-forms'), book = part('.codex-book'), rack = part('.codex-shelf'), stories = part('.codex-stories'), notice = part('.codex-notice');
  const home = homeButton(nav);
  part('.codex-top').append(home);

  let alive = true, shown = false, leaving = false, turn = 0;

  // ── 站在自己戰場上的那一隻 ──
  const loaded = new Map<BossId, Boss>();
  let live: Boss | null = null, footed = 0;
  const standing = new Map<Boss, ReturnType<Boss['join']>>();
  function reveal(boss: Boss, visible: boolean) { const standee = standing.get(boss); if (standee) standee.root.visible = visible && !leaving; }
  function show(boss: Boss | null) {
    live = boss;
    for (const other of loaded.values()) reveal(other, other === boss);
  }
  /** 有會動的模型、而且遇過的首領才上場。 */
  async function model(id: BossId): Promise<Boss | null> {
    if (!models().includes(id) || accessOf(campaign.save, id) === 'unknown') return null;
    let boss = loaded.get(id);
    if (!boss) {
      try { boss = await loadBoss(scope, id); } catch (cause) { console.warn('首領模型沒載到', id, cause); return null; }
      if (!alive) return null;
      if (loaded.has(id)) return loaded.get(id)!;
      loaded.set(id, boss);
      standing.set(boss, boss.join(stage, { x: 0, z: depth }));
      reveal(boss, false);
    }
    return boss;
  }
  /** 讓首領落在大圖框裡。框的位置隨螢幕變，量了才知道。 */
  function fit() {
    const wide = el.clientWidth, high = el.clientHeight;
    if (!wide || !live || at.page !== 'beasts') return;
    // 首領站在比較裡面的地方，腳底會比腳底線高一點；一起算進去，才知道頭上還剩多少。
    const inner = stage.above(0, depth), floor = Math.min(.72, (pane.offsetTop + pane.offsetHeight - 58) / high + inner);
    footed = stage.footing(floor);
    const metre = stage.above(1, depth) - inner, tall = (floor - inner - pane.offsetTop / high) / metre, room = pane.offsetWidth / high / metre;
    const { height, stature, shift } = fitted(live.reaches(), tall, room);
    live.stature = stature;
    standing.set(live, live.join(stage, { x: stage.across((pane.offsetLeft + pane.offsetWidth / 2) / wide, depth) + shift, z: depth, height }));
    reveal(live, true);
  }
  const resized = new ResizeObserver(() => fit());

  /** 目前這隻該擺什麼樣子。`animate` 為真時，換階照戰鬥裡那樣演一次。 */
  function dress(boss: Boss, animate: boolean, fresh = false) {
    const before = boss.grown * boss.shrink;
    boss.reset();
    // 簡化演出時首領停著不動，姿勢沒有時間慢慢接過去，要直接擺好。
    if (at.calm) { boss.form(0); boss.play('calm', { cut: stage.calm || !animate }); stage.phase(0, animate ? 1.2 : 0); }
    else if (animate && at.form && !stage.calm) { boss.form(at.form - 1); boss.evolve(at.form, { on: moment => { if (moment === 'launch') stage.phase(at.form); } }); }
    else { boss.form(at.form); boss.play('idle'); stage.phase(at.form, animate && !stage.calm ? 1.2 : 0); }
    boss.shrink = 1; boss.advance(0);
    // 每一階大小不同，從原來的大小慢慢變過去，不要跳一下。
    growing = null;
    if (!fresh && !stage.calm && before !== boss.grown) { growing = { from: before / boss.grown, past: 0 }; boss.shrink = growing.from; boss.advance(0); }
  }
  let growing: { readonly from: number; past: number } | null = null;

  /**
   * 換到這隻的戰場：舊的留著看，新的載好才換，首領同一格站上去。傳回有沒有換。
   * 一次只載一個；連翻好幾隻時，中間的輪到時已經沒人看，就不載。沒載到就留在原來的場景。
   */
  let moving: Promise<unknown> = Promise.resolve();
  async function travel(id: BossId, boss: Boss): Promise<boolean> {
    const field = fieldOf(campaign.save, id), wanted = () => alive && !leaving && at.page === 'beasts' && at.boss === id;
    const job = moving.then(() => field !== null && field !== stage.current && wanted() && stage.swap(field, 'battle', wanted, () => {
      // 舊場景連同站在上面的首領都收掉了。
      for (const other of loaded.values()) other.leave();
      standing.clear();
      show(boss); fit(); dress(boss, false, true);
    }));
    moving = job.catch(() => {});
    try { return await job; } catch (cause) { console.warn('首領的戰場沒載到', id, cause); return false; }
  }

  async function portrait(animate = false) {
    const mine = ++turn, id = at.boss!, access = accessOf(campaign.save, id);
    const boss = await model(id), moved = !!boss && alive && mine === turn && await travel(id, boss);
    if (!alive || mine !== turn) return;
    pane.classList.toggle('live', !!boss);
    pane.dataset.access = access;
    // 大圖換成這一隻了。名字先換，圖要等戰場和動作載好。
    pane.dataset.shown = id;
    if (boss) {
      picture.innerHTML = '';
      if (moved) return;
      const fresh = live !== boss;
      show(boss);
      if (fresh) { fit(); dress(boss, false, true); } else dress(boss, animate);
    } else {
      show(null);
      const art = at.calm ? calmArt(id) : undefined;
      picture.innerHTML = art ? `<img src="${assetUrl(art, 'full')}" alt="平靜下來的${bosses[id].name}">`
        : drawing(id, at.form, 'big') + (access === 'unknown' ? '<b class="ol">？</b>' : '');
    }
  }

  function selector() {
    const id = at.boss!, complete = accessOf(campaign.save, id) === 'complete';
    const calm = complete && (calmText(id) || calmArt(id) || models().includes(id));
    forms.hidden = !complete;
    forms.innerHTML = !complete ? '' : bosses[id].forms.map((name, i) =>
      `<button data-form="${i}" aria-pressed="${!at.calm && at.form === i}"><em>${i + 1}</em>${name}</button>`).join('') +
      (calm ? `<button data-form="calm" class="calm" aria-pressed="${at.calm}"><em>${icon('heart')}</em>平靜</button>` : '');
    for (const button of forms.querySelectorAll<HTMLButtonElement>('button')) button.onclick = () => {
      at.calm = button.dataset.form === 'calm';
      if (at.calm) at.tab = 'story'; else at.form = Number(button.dataset.form);
      const which = button.dataset.form!;
      render(true);
      forms.querySelector<HTMLElement>(`[data-form="${which}"]`)?.focus({ preventScroll: true });
    };
  }

  // ── 右邊那一頁 ──
  function body(id: BossId): string {
    const boss = bosses[id], record = campaign.save[id], access = accessOf(campaign.save, id);
    if (access === 'unknown') return '<p class="codex-blank">還沒遇過這隻巨獸。<br>出發討伐遇到牠之後，這一頁就會寫上資料。</p>';
    const locked = (what: string) => `<p class="codex-blank">${icon('codex')}<br>打贏一次後看得到${what}。</p>`;
    if (at.tab === 'data') {
      const weapon = record.owned ? '已持有' : record.ore >= recipe.ore && record.core >= recipe.core ? '可打造' : '未打造';
      const passive = record.wins >= 3 ? '已解鎖' : `再勝 ${3 - record.wins} 次`;
      return facts([['棲息地', boss.place], ['弱點／抗性', `<b class="weak">${elements[boss.weak]}</b>／<b>${elements[boss.resist]}</b>`], ['專屬武器', `${boss.blade}<small>${weapon}</small>`], ['討伐被動', `${boss.passive}<small>${passive}</small>`]]) +
        (record.wins >= 3 ? `<p class="codex-passive">${passiveFor(id)?.effect ?? ''}<small>在公會的編成畫面裝備${nav.has('formation') ? '' : '（之後開放）'}</small></p>` : '') +
        `<h3>戰績</h3>` + facts([['討伐成功', count(record.wins, '次')], ['最快通關', count(record.fastest, '波')], ['最高連消', count(record.best || null, '連')], ['無傷討伐', count(record.flawless, '次')], ['跳階擊殺', count(record.skips, '次')]]);
    }
    if (access !== 'complete') return locked(at.tab === 'moves' ? '四階段和招式' : '故事');
    if (at.tab === 'moves') return `<div class="codex-moves">${boss.moves.map(({ title, line }, i) =>
      `<button data-move="${i}" aria-pressed="${!at.calm && at.form === i}"><b><em>${i + 1}</em>${title}</b>${line === title ? '' : `<span>${line}</span>`}</button>`).join('')}</div>
      <p class="codex-hint">${icon('hint')}<span>${boss.hint}</span></p>`;
    const story = commissions.get(id)!.story, calm = calmText(id), after = tales.find(tale => tale.event === 'after:' + id);
    const calmed = calm ? `<h3>平靜之後</h3><p>${calm}</p>${after ? `<button class="plate codex-rewatch" data-tale="${after.id}"><span class="plate-row">重看戰後對話</span></button>` : ''}` : '';
    return at.calm ? `${calmed}<h3>傳聞</h3><p>${story}</p>` : `<p>${story}</p>${calmed}`;
  }

  function page(animate = false) {
    const id = at.boss!, access = accessOf(campaign.save, id), top = book.querySelector('.codex-body')?.scrollTop ?? 0, same = book.dataset.page === id + at.tab;
    book.dataset.page = id + at.tab;
    book.innerHTML = `<header><h2>${access === 'unknown' ? '？？？' : bosses[id].name}</h2><em class="codex-stamp s-${access}">${accessText[access]}</em></header>
      ${access === 'unknown' ? '' : `<div class="codex-tabs" role="tablist">${tabs.map(([key, label]) => `<button role="tab" data-tab="${key}" aria-selected="${at.tab === key}">${label}</button>`).join('')}</div>`}
      <div class="codex-body" tabindex="0">${body(id)}</div>`;
    if (same && !animate) book.querySelector('.codex-body')!.scrollTop = top;
    for (const button of book.querySelectorAll<HTMLButtonElement>('[data-tab]')) button.onclick = () => {
      at.tab = button.dataset.tab as Tab;
      page();
      book.querySelector<HTMLElement>(`[data-tab=${at.tab}]`)!.focus({ preventScroll: true });
    };
    for (const button of book.querySelectorAll<HTMLButtonElement>('[data-move]')) button.onclick = () => {
      const i = Number(button.dataset.move), again = at.form === i && !at.calm;
      at.form = i; at.calm = false;
      selector(); page();
      book.querySelector<HTMLElement>(`[data-move="${i}"]`)!.focus({ preventScroll: true });
      // 看牠出這一招。
      void (again ? Promise.resolve() : portrait()).then(() => {
        // 等圖載好的時候已經改看別的了，就不演。簡化演出時牠停著不動，也不演。
        if (!alive || !live || at.boss !== id || at.form !== i || at.calm || stage.calm) return;
        const act = strikeOf(id, i)?.action;
        if (!act || !live.player.motions.has(act)) return;
        let loud = false;
        live.play(act, { on: moment => { if (!loud && (moment === 'launch' || moment === 'hit')) { loud = true; for (const note of bossSounds(id, i)) audio.play(note.name, note); } } });
      });
    };
    for (const button of book.querySelectorAll<HTMLButtonElement>('[data-tale]')) button.onclick = () => void replay(button.dataset.tale!);
  }

  function marks() {
    const fresh = freshPassives(campaign.save);
    for (const button of rack.querySelectorAll<HTMLButtonElement>('[data-boss]')) {
      const id = button.dataset.boss as BossId, access = accessOf(campaign.save, id), news = fresh.includes(id);
      button.className = `s-${access}`;
      button.setAttribute('aria-pressed', String(id === at.boss));
      button.setAttribute('aria-label', `${access === 'unknown' ? '還沒遇過的巨獸' : bosses[id].name}，${accessText[access]}${news ? '，有新被動' : ''}`);
      button.querySelector('.codex-new')?.remove();
      if (news) button.append(html('<i class="codex-new" aria-hidden="true">!</i>'));
    }
    const unread = memories(campaign.save, tales).some(memory => memory.unlocked && memory.state !== 'seen');
    const tab = part('[data-page=stories]');
    tab.querySelector('.codex-new')?.remove();
    if (unread) tab.append(html('<i class="codex-new" aria-hidden="true">!</i>'));
    tab.setAttribute('aria-label', unread ? '劇情回顧，有還沒看的段落' : '劇情回顧');
  }

  // ── 劇情回顧 ──
  function cover(memory: Memory): string {
    const { boss, hero, event } = memory;
    if (hero) return `<i class="codex-face" style="${faceStyle(hero)}"></i>`;
    if (boss) { const calm = event.startsWith('after:') && calmArt(boss); return calm ? `<img src="${assetUrl(calm, 'small')}" alt="" draggable="false">` : foeImage(boss); }
    return `<i class="codex-face" style="${faceStyle('chidori')}"></i><i class="codex-face" style="${faceStyle('homura')}"></i>`;
  }
  const stateLabel = { unseen: '還沒看', skipped: '略過了', seen: '' } as const;
  function album() {
    const list = memories(campaign.save, tales);
    const chapters = [...new Set(list.map(({ chapter }) => chapter))];
    stories.innerHTML = chapters.map(chapter => `<section><h2><span>${chapterNames[chapter]}</span></h2><div class="codex-cards">${list.filter(memory => memory.chapter === chapter).map(memory => memory.unlocked
      ? `<button class="codex-card s-${memory.state}" data-tale="${memory.id}" aria-label="播放${memory.title}${memory.state === 'seen' ? '' : '，' + stateLabel[memory.state]}">
          <span class="codex-cover">${cover(memory)}<i class="codex-play"></i></span><b>${memory.title}</b>${memory.state === 'seen' ? '' : `<em>${stateLabel[memory.state]}</em>`}</button>`
      : `<div class="codex-card locked"><span class="codex-cover">${icon('codex')}</span><b>？？？</b><small>${memory.how}</small></div>`).join('')}</div></section>`).join('');
    for (const button of stories.querySelectorAll<HTMLButtonElement>('[data-tale]')) button.onclick = () => void replay(button.dataset.tale!);
  }

  async function replay(id: string) {
    const tale = tales.find(item => item.id === id);
    if (!tale || el.inert) return;
    at.scroll = stories.scrollTop;
    at.played = id;
    el.inert = true;
    at.back = true;
    try {
      const next = () => {
        // 在這裡看的，港口就不用再提醒「有新的劇情可以重看」。
        campaign.update(save => ({ save: { ...save, hints: [...new Set([...save.hints, 'port:story:' + tale.event])] } }));
        nav.back();
      };
      // 有召喚演出的夥伴，連召喚一起重看。
      if (!tale.event.startsWith('join:') || !replayJoining(nav, tale.event.slice(5), next)) await openStory(nav, id, { campaign, next });
    } catch (cause) {
      at.back = false;
      console.warn('劇情沒載到', id, cause);
    } finally { if (alive) el.inert = false; }
  }

  // ── 新被動 ──
  const marked = () => (history.state as { codex?: number } | null)?.codex !== undefined;
  function announce() {
    const fresh = freshPassives(campaign.save);
    if (!fresh.length) return;
    notice.innerHTML = `<div class="sheet"><span class="plate sheet-title"><span>學會新被動</span></span>
      <ul class="sheet-body${fresh.length > 2 ? ' many' : ''}">${fresh.map(id => `<li><span class="codex-frame">${foeImage(id)}</span><p><b>${bosses[id].passive}</b><small>第三次討伐${bosses[id].short}成功</small>${passiveFor(id)?.effect ?? ''}</p></li>`).join('')}</ul>
      <p class="codex-where">${icon('guild')}到公會的編成畫面，點角色就能裝備${nav.has('formation') ? '' : '（之後開放）'}。</p>
      <div class="codex-answers">${nav.has('formation') ? '<button class="plate codex-equip"><span class="plate-row">去裝備</span></button>' : ''}<button class="go codex-ok"><b class="ol">知道了</b></button></div></div>`;
    notice.hidden = false;
    for (const other of el.children) if (other !== notice) (other as HTMLElement).inert = true;
    history.pushState({ ...history.state as object, codex: 1 }, '');
    const equip = notice.querySelector<HTMLButtonElement>('.codex-equip');
    let next: (() => void) | null = null;
    const done = () => { if (marked()) history.back(); else dismissed(); };
    notice.querySelector<HTMLButtonElement>('.codex-ok')!.onclick = done;
    if (equip) equip.onclick = () => { next = () => nav.open('formation'); done(); };
    dismiss = () => next?.();
    notice.querySelector<HTMLButtonElement>('.codex-ok')!.focus({ preventScroll: true });
  }
  let dismiss = () => {};
  function dismissed() {
    if (notice.hidden) return;
    const fresh = freshPassives(campaign.save);
    campaign.update(save => ({ save: passivesTold(save, fresh) }));
    notice.hidden = true;
    for (const other of el.children) (other as HTMLElement).inert = false;
    marks();
    rack.querySelector<HTMLElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
    dismiss();
  }
  const popped = () => {
    if (!notice.hidden && !marked()) dismissed();
    else if (notice.hidden && marked()) history.back();
  };

  function render(animate = false) {
    const beasts = at.page === 'beasts';
    el.dataset.page = at.page;
    el.dataset.boss = at.boss!;
    for (const button of el.querySelectorAll<HTMLButtonElement>('button[data-page]')) {
      const on = button.dataset.page === at.page;
      button.classList.toggle('on', on);
      button.setAttribute('aria-pressed', String(on));
    }
    pane.hidden = book.hidden = rack.hidden = !beasts;
    stories.hidden = beasts;
    marks();
    if (beasts) { selector(); page(); void portrait(animate); } else { turn++; show(null); album(); }
  }

  function pick(id: BossId) {
    if (id === at.boss) return;
    at.boss = id; at.form = 0; at.calm = false; at.tab = 'data';
    audio.play('page');
    render();
    rack.querySelector(`[data-boss=${id}]`)!.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  for (const button of rack.querySelectorAll<HTMLButtonElement>('[data-boss]')) button.onclick = () => pick(button.dataset.boss as BossId);
  rack.addEventListener('keydown', event => {
    const by = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!by) return;
    event.preventDefault();
    const next = shelf[(shelf.indexOf(at.boss!) + by + shelf.length) % shelf.length]!;
    pick(next);
    rack.querySelector<HTMLElement>(`[data-boss=${next}]`)!.focus();
  });
  for (const button of el.querySelectorAll<HTMLButtonElement>('button[data-page]')) button.onclick = () => { at.page = button.dataset.page as typeof at.page; render(); };
  rack.querySelector(`[data-boss=${at.boss}]`)!.setAttribute('autofocus', '');

  // 第一隻先載好，進場時就站在那裡。
  if (at.page === 'beasts') await model(at.boss!);
  render();

  let request = 0, last = performance.now();
  const frame = (now: number) => {
    request = requestAnimationFrame(frame);
    const ms = Math.min(100, now - last);
    last = now;
    if (!stage.paused && live) {
      if (growing) { const k = Math.min(1, (growing.past += ms) / 420); live.shrink = growing.from + (1 - growing.from) * k * k * (3 - 2 * k); if (k === 1) growing = null; }
      live.advance(stage.calm ? 0 : ms);
    }
  };

  if (debugging()) Object.assign(window, { codex: { get boss() { return live; } } });
  return {
    el,
    enter() {
      shown = true; leaving = false;
      if (marked()) history.back();
      addEventListener('popstate', popped);
      resized.observe(el);
      fit();
      last = performance.now();
      request = requestAnimationFrame(frame);
      if (at.page === 'stories') {
        stories.scrollTop = at.scroll;
        if (at.played) stories.querySelector<HTMLElement>(`[data-tale="${at.played}"]`)?.focus({ preventScroll: true });
      }
      rack.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      announce();
    },
    // 下一個畫面可能同在這個場景裡，先把首領收起來。
    leave() { leaving = true; for (const boss of loaded.values()) reveal(boss, false); },
    dispose() {
      alive = false; turn++;
      cancelAnimationFrame(request);
      resized.disconnect();
      removeEventListener('popstate', popped);
      if (shown) stage.unfoot(footed);
      for (const boss of loaded.values()) boss.leave();
    },
  };
}
