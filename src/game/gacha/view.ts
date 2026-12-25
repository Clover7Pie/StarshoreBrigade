// 抽卡的三個畫面：卡池（機率與保底）、逐一召喚、總覽。召喚演出用 summon/ 那一套。
import { heroes } from '../../hunt/heroes';
import { audio } from '../audio';
import { openCampaign } from '../campaign/store';
import { homeButton } from '../port/home';
import { people } from '../portrait/load';
import type { PortraitLayout } from '../portrait/types';
import { assets, assetUrl } from '../shell/catalog';
import type { ScreenContext, ScreenView } from '../shell/types';
import { light } from '../summon/set';
import { openShow } from '../summon/show';
import type { Show } from '../summon/types';
import { html, icon } from '../ui/dom';
import { type Item, pity, pools, type Rarity, rarities } from './data';
import { averageRates, countersOf, fair, itemKey, itemsOf, poolOf, type Pulled, seeded, untilHigh, untilTop } from './rules';
import { currentStep, goStep, resetStep } from './step';
import { type Campaign, type Drawn, findItem, type Keep, keepDrawn, readDrawn, summonNow } from './summon';
import './gacha.css';

interface Session {
  campaign: Campaign; keep: Keep; random: () => number;
  pool: string; fast: boolean; drawn: Drawn | null; problem: string | null;
}
let session: Session | null = null;

/** 用檢視網址開、又沒有 &save 時全部記在記憶體，不碰玩家的存檔。 */
function begin(): Session {
  const query = new URLSearchParams(location.search), memory = new Map<string, string>();
  const disk: Keep = !query.has('debug') || query.has('save') ? localStorage : { getItem: key => memory.get(key) ?? null, setItem: (key, value) => void memory.set(key, value) };
  const seed = query.get('seed');
  const drawn = readDrawn(disk);
  return { campaign: openCampaign(() => disk), keep: disk, random: seed === null ? fair : seeded(Number(seed)), pool: drawn?.pool ?? pools[0]!.id, fast: false, drawn, problem: null };
}

const layouts = import.meta.glob<PortraitLayout>('../../assets/portraits/*/layout.json', { eager: true, import: 'default' });
/** 立繪代號：造型有自己的立繪就用，沒有就用角色本人。 */
const artOf = ({ hero, costume }: Item) => costume && people.has(`${hero}-${costume}`) ? `${hero}-${costume}` : hero;
const costumeName = ({ hero, costume }: Item) => assets.get(`characters/${hero}-${costume}`)?.use.split('：')[1] ?? '新衣服';
const nameOf = (item: Item) => item.costume ? costumeName(item) : heroes[item.hero].name;
const fullName = (item: Item) => item.costume ? `${heroes[item.hero].name}・${costumeName(item)}` : heroes[item.hero].name;

/** 從立繪拼圖裁一塊。`bust` 是上半身（直的長方形），`face` 是以臉為中心的正方形。 */
function crop(item: Item, shape: 'bust' | 'face'): string {
  const id = artOf(item), layout = layouts[`../../assets/portraits/${id}/layout.json`], entry = assets.get('portraits/' + id);
  if (!layout || !entry) return '';
  const { body: { box: [bx, by, bw], at: [ax, ay] }, face: { box: [fx, fy, fw, fh] }, sheet: [wide, tall] } = layout;
  // 不能裁到身體這塊圖外面，不然會露出拼圖裡隔壁的零件。
  // 造型的小卡退遠一點、往下一點，看得到換了什麼衣服。
  const face = shape === 'face', w = Math.min(face ? fw * (item.costume ? 3 : 2.4) : 760, bw), h = face ? w : w * 900 / 760;
  const wanted = fx + fw / 2 - w / 2 - bx - (face ? 0 : 40), left = ax + Math.max(0, Math.min(bw - w, wanted));
  const top = ay + Math.max(0, face ? fy + fh * (item.costume ? 1.05 : .55) - h / 2 - by : -by);
  return `background-image:url('${assetUrl(entry, face ? 'small' : 'full')}');background-size:${(wide / w * 100).toFixed(2)}% ${(tall / h * 100).toFixed(2)}%;background-position:${(left / (wide - w) * 100).toFixed(2)}% ${(top / (tall - h) * 100).toFixed(2)}%`;
}
const portrait = (item: Item, shape: 'bust' | 'face') => `<span class="gacha-art ${shape}" aria-hidden="true"><i style="${crop(item, shape)}"></i></span>`;
const stars = (rarity: Rarity) => `<span class="gacha-stars r${rarity}" role="img" aria-label="${rarity} 星">${'<i></i>'.repeat(rarity)}</span>`;
const percent = (value: number) => `${Number((value * 100).toFixed(2))}%`;
const tokenMark = '<i class="gacha-token" aria-hidden="true"></i>';
const got = (item: Item, one: Pulled) => one.fresh
  ? `<b class="gacha-got fresh">${item.costume ? '新造型！' : '新夥伴！'}</b>`
  : `<b class="gacha-got">重複・換成代幣 ${tokenMark}＋${one.tokens}</b>`;

export async function openGacha(context: ScreenContext): Promise<ScreenView> {
  const { nav } = context;
  session ??= begin();
  const now = session;
  // 上一輪的總覽還沒看到（例如演到一半關掉了），先給看。
  let step = currentStep();
  if (step.at === 'lobby' && now.drawn && !now.drawn.seen) step = { at: 'result' };
  const leaving = () => { if (!nav.path.includes('gacha')) { resetStep(); session = null; } };
  const view = step.at === 'show' && now.drawn?.results[step.index] ? await play(context, now, step.index)
    : step.at === 'result' && now.drawn ? overview(context, now) : lobby(context, now);
  return { ...view, dispose() { view.dispose?.(); leaving(); } };
}

/** 回到安靜的海面：演出留下的光要收掉。 */
function calmSea() {
  light.power.value = 0; light.dim.value = 0; light.waves.value.set(0, 0, 0);
}

function draw({ nav }: ScreenContext, now: Session, times: number) {
  const { drawn, problem } = summonNow(now.campaign, now.keep, poolOf(now.pool), times, now.random);
  now.drawn = drawn; now.problem = problem; now.fast = false;
  goStep(nav, { at: 'show', index: 0 });
}

function lobby(context: ScreenContext, now: Session): ScreenView {
  const { nav } = context, average = averageRates();
  const el = html(`<div class="gacha">
    <header class="gacha-top"><h1 class="gacha-title plate"><b>召喚</b></h1>
      <div class="gacha-pools" role="group" aria-label="卡池">${pools.map(pool => `<button class="plate" data-pool="${pool.id}"><span class="plate-row">${pool.name}</span></button>`).join('')}</div>
      <p class="gacha-purse plate sail">${tokenMark}代幣<b></b></p></header>
    <section class="gacha-banner" aria-label="本池 5 星"></section>
    <section class="gacha-book" aria-label="機率與保底">
      <div class="gacha-pity" aria-live="polite"></div>
      <div class="gacha-odds" tabindex="0"></div>
    </section>
    <footer class="gacha-pull"><button class="plate gacha-one" data-times="1"><span class="plate-row">召喚 1 次</span></button><button class="go gacha-ten" data-times="10" autofocus><span class="ol">召喚 10 次</span></button></footer>
  </div>`);
  const part = (selector: string) => el.querySelector<HTMLElement>(selector)!;
  part('.gacha-top').append(homeButton(nav));
  const paint = () => {
    const pool = poolOf(now.pool), counters = countersOf(now.campaign.save, pool), featured = itemsOf(pool, 5);
    for (const button of el.querySelectorAll<HTMLButtonElement>('[data-pool]')) {
      const on = button.dataset.pool === pool.id;
      button.setAttribute('aria-pressed', String(on)); button.classList.toggle('on', on);
    }
    part('.gacha-purse b').textContent = String(now.campaign.save.gacha.tokens);
    part('.gacha-banner').innerHTML = `<p class="gacha-blurb ol">${pool.blurb}</p><div class="gacha-faces n${featured.length}">${featured.map(item =>
      `<figure>${portrait(item, 'bust')}<figcaption>${stars(5)}<b class="ol">${nameOf(item)}</b><span>${item.costume ? heroes[item.hero].name + '的造型' : heroes[item.hero].job}</span></figcaption></figure>`).join('')}</div>`;
    part('.gacha-pity').innerHTML = `<p><b>再 <em data-until="5">${untilTop(counters)}</em> 次內</b>必出 5 星</p>
      <span class="gacha-meter" role="meter" aria-label="5 星保底累積" aria-valuemin="0" aria-valuemax="${pity.top}" aria-valuenow="${counters.top}"><i style="width:${counters.top / pity.top * 100}%"></i></span>
      <small>已累積 ${counters.top}／${pity.top} 次。再 <span data-until="4">${untilHigh(counters)}</span> 次內必出 4 星以上。</small>`;
    part('.gacha-odds').innerHTML = `<h2>出現機率</h2><table>${([5, 4, 3] as const).map(rarity => `<tbody data-rarity="${rarity}">
        <tr class="head"><th scope="rowgroup">${stars(rarity)}</th><td>${percent(rarities[rarity].rate)}</td></tr>
        <tr class="items"><td colspan="2">${itemsOf(pool, rarity).map(item => `<span>${fullName(item)} <b>${percent(rarities[rarity].rate / itemsOf(pool, rarity).length)}</b></span>`).join('')}</td></tr>
      </tbody>`).join('')}</table>
      <h2>保底</h2>
      <p>最晚第 ${pity.top} 次一定出 5 星；最晚第 ${pity.high} 次一定出 4 星以上。出了就重新累積，兩個卡池分開算，關掉遊戲也會保留。</p>
      <p>算上保底，長期平均 5 星約 ${percent(average[5])}、4 星約 ${percent(average[4])}。</p>
      <h2>重複獲得</h2>
      <p>已經有的夥伴或造型會換成代幣：${([5, 4, 3] as const).map(rarity => `${rarity} 星 ${rarities[rarity].tokens}`).join('、')}。</p>`;
  };
  el.addEventListener('click', event => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-pool], button[data-times]');
    if (!button) return;
    if (button.dataset.pool) { now.pool = button.dataset.pool; paint(); part('.gacha-odds').scrollTop = 0; return; }
    for (const one of el.querySelectorAll<HTMLButtonElement>('[data-times]')) one.disabled = true;
    draw(context, now, Number(button.dataset.times));
  });
  paint();
  return { el, enter() { calmSea(); audio.music('port'); } };
}

async function play(context: ScreenContext, now: Session, index: number): Promise<ScreenView> {
  const { nav } = context, { results, pool } = now.drawn!, one = results[index]!, item = findItem(poolOf(pool), one.key)!;
  const show: Show = { who: artOf(item), title: item.costume ? `${heroes[item.hero].name}的新衣裝` : heroes[item.hero].job, line: item.line, tone: people.get(artOf(item))!.tone, rarity: one.rarity };
  const forward = () => goStep(nav, index + 1 < results.length ? { at: 'show', index: index + 1 } : { at: 'result' });
  const view = await openShow(context, { show, options: { next: forward } }, null);
  const { el } = view, tap = el.querySelector<HTMLButtonElement>('.summon-tap')!;
  // 造型的名字放大字，角色名寫在上面那行。
  if (item.costume) {
    const title = el.querySelector('h2')!;
    title.classList.add('gacha-long');
    title.replaceChildren(...[...costumeName(item)].map((letter, i) => { const span = html('<span class="ol"></span>'); span.textContent = letter; span.style.setProperty('--i', String(i)); return span; }));
  }
  el.querySelector('.summon-stars')!.insertAdjacentHTML('beforeend', got(item, one));
  let timers: ReturnType<typeof setTimeout>[] = [];
  const halt = () => { timers.forEach(clearTimeout); timers = []; };
  // 快轉：先跳到看得清楚，停一下再換下一個。5 星照樣完整演，等玩家自己點。
  const hurry = () => {
    halt();
    if (now.fast && one.rarity < 5) timers = [setTimeout(() => tap.click(), 150), setTimeout(() => tap.click(), 1000)];
  };
  if (results.length > 1) {
    el.insertAdjacentHTML('beforeend', `<p class="gacha-count"><span>第 <b>${index + 1}</b>／${results.length} 個</span></p>
      <div class="gacha-bar"><button class="plate gacha-fast" aria-pressed="${now.fast}"><span class="plate-row">快轉</span></button><button class="plate gacha-all"><span class="plate-row">看總覽</span></button></div>`);
    const fast = el.querySelector<HTMLButtonElement>('.gacha-fast')!;
    fast.classList.toggle('on', now.fast);
    fast.onclick = () => {
      now.fast = !now.fast;
      fast.setAttribute('aria-pressed', String(now.fast)); fast.classList.toggle('on', now.fast);
      hurry();
    };
    el.querySelector<HTMLButtonElement>('.gacha-all')!.onclick = () => { halt(); goStep(nav, { at: 'result' }); };
  }
  return {
    el,
    enter() { view.enter?.(); hurry(); },
    leave() { halt(); view.leave?.(); },
    dispose() { halt(); view.dispose?.(); },
  };
}

function overview(context: ScreenContext, now: Session): ScreenView {
  const { nav } = context, drawn = now.drawn!, pool = poolOf(drawn.pool);
  const fresh = drawn.results.filter(one => one.fresh).length, tokens = drawn.results.reduce((sum, one) => sum + one.tokens, 0);
  const el = html(`<div class="gacha-result" data-count="${drawn.results.length}">
    <header><h1 class="plate"><b>召喚結果</b></h1><p class="gacha-sum">新獲得 <b>${fresh}</b>${tokens ? `　重複換得代幣 <b>${tokenMark}＋${tokens}</b>` : ''}　目前代幣 <b>${now.campaign.save.gacha.tokens}</b></p></header>
    <ul class="gacha-cards">${drawn.results.map((one, i) => {
      const item = findItem(pool, one.key)!;
      return `<li class="r${one.rarity}${one.fresh ? ' fresh' : ''}" style="--i:${i}" data-key="${itemKey(item)}">${portrait(item, 'face')}${stars(one.rarity)}<b>${nameOf(item)}</b>${one.fresh
        ? '<em>新獲得</em>' : `<em>重複 ${tokenMark}＋${one.tokens}</em>`}</li>`;
    }).join('')}</ul>
    <p class="gacha-problem" role="alert" hidden></p>
    <footer><button class="plate gacha-back" autofocus><span class="plate-row">${icon('close')}返回卡池</span></button><button class="go gacha-again"><span class="ol">再召喚 ${drawn.results.length} 次</span></button></footer>
  </div>`);
  if (now.problem) { const warning = el.querySelector<HTMLElement>('.gacha-problem')!; warning.hidden = false; warning.textContent = now.problem; }
  el.querySelector<HTMLButtonElement>('.gacha-back')!.onclick = () => goStep(nav, { at: 'lobby' });
  const again = el.querySelector<HTMLButtonElement>('.gacha-again')!;
  again.onclick = () => { again.disabled = true; now.pool = drawn.pool; draw(context, now, drawn.results.length); };
  return {
    el,
    enter() {
      calmSea(); audio.music('port');
      now.drawn = { ...drawn, seen: true };
      if (!now.problem) keepDrawn(now.keep, now.drawn);
    },
  };
}
