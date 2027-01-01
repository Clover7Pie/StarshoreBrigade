import type { Page } from '@playwright/test';
import { type Beat, lines } from '../../src/game/tutorial/lessons';
import { type BattleWindow, bestPair, canPick, spot } from './battle-hand';
import { whole } from './player';
import { arrived, expect, settled, test } from './shell-site';

// 全新存檔的第一次：標題、序章、教學戰、結算、港口。引導擺得準不準在 tutorial.spec.ts。
test.describe.configure({ timeout: 240_000, mode: 'parallel' });
/** src/game/tutorial/setup.ts 的 tutorialSeed。 */
const tutorialSeed = 319983;
const key = 'starshore.hunt.port.26';
interface Saved { scene: string; hints: string[]; story: string[]; pending: string[]; partners: string[]; crab: { wins: number; ore: number; core: number; seen: boolean } }
const raw = (page: Page) => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
const saved = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null') as Saved, key);
const path = (page: Page) => page.evaluate(() => (window as unknown as BattleWindow).starshore.nav.path);
const session = <T>(page: Page, read: (session: BattleWindow['battle']['session']) => T) => page.evaluate(`(${read})(window.battle.session)`) as Promise<T>;
const speed = (page: Page, times: number) => page.evaluate(times => { (window as unknown as BattleWindow).battle.session.speed = times; }, times);
const coach = (page: Page) => page.locator('.coach');
const said = (page: Page) => page.locator('.coach-say .note');
const sheet = (page: Page, how: 'win' | 'lose') => page.locator(`.results.${how}[data-armed]`);
const begin = async (page: Page, site: string) => { await page.goto(site); await arrived(page, 'title'); await page.locator('.title-start').click(); };
/** 帶著一份存檔開始。重新整理不會蓋回去。 */
const carry = (page: Page, data: object) => page.addInitScript(([key, text]) => { if (!localStorage.getItem(key!)) localStorage.setItem(key!, text!); }, [key, whole({ team: 2, maxTeam: 2, scene: 'tutorial', story: ['prologue', 'before:crab'], ...data })]);
/** 劇情略過，看完前情點掉。 */
const skipStory = async (page: Page, id: string) => {
  await arrived(page, 'story');
  await expect(page.locator(`.story[data-story="${id}"]`)).toBeVisible();
  await page.getByRole('button', { name: '略過' }).click();
  await expect(page.locator('.story-recap')).toBeVisible();
  await page.waitForTimeout(600);
  await page.locator('.story-recap').click();
};
/** 雪乃加入：略過召喚和自我介紹，停在加入那張卡。 */
const meet = async (page: Page) => {
  await arrived(page, 'summon');
  await page.getByRole('button', { name: '略過' }).click();
  await skipStory(page, 'yukino');
  await expect(page.locator('.results-ribbon')).toHaveText('夥伴加入！', { timeout: 30_000 });
};
/** 首領登場點一下跳過，等到可以出牌。 */
const ready = async (page: Page) => {
  await arrived(page, 'battle');
  await page.mouse.click(300, 60);
  await canPick(page);
};
/** 記下出現過的每一句。 */
const listen = (page: Page) => page.evaluate(() => {
  const heard: string[] = Object.assign(window, { heard: [] as string[] }).heard, el = document.querySelector<HTMLElement>('.coach')!;
  const hear = () => { const now = el.hidden ? '' : el.querySelector('.note')!.textContent!; if (now !== last) { last = now; if (now) heard.push(now); } };
  let last = '';
  new MutationObserver(hear).observe(el, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  hear();
});
const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: string[] }).heard);
/** 手指按下去的那一刻，指尖在哪。只是指著、或畫面已經換了就是 null。 */
const fingertip = (page: Page) => page.evaluate(() => new Promise<{ x: number; y: number } | null>(done => {
  const finger = document.querySelector<HTMLElement>('.coach-finger')!, ring = document.querySelector<HTMLElement>('.coach-ring')!, since = performance.now();
  const look = () => {
    const shown = !document.querySelector<HTMLElement>('.coach')!.hidden && !finger.hidden && !finger.style.visibility;
    if (!shown || ring.style.display === 'none' || performance.now() - since > 4000) return done(null);
    if (Number(ring.style.opacity) > .93) { const { left: x, top: y } = finger.getBoundingClientRect(); return done({ x, y }); }
    requestAnimationFrame(look);
  };
  look();
}));

type Shot = (name: string) => Promise<void>;
/** 照畫面打一場：有手指就點手指指的地方，沒有就挑標得最大的一對，直到打贏。回傳教過的每一句。 */
async function follow(page: Page, tap: (at: { x: number; y: number }) => Promise<void>, shot: Shot = async () => {}) {
  const beats = new Map((Object.keys(lines) as Beat[]).map(beat => [lines[beat].say, beat])), done: Beat[] = [];
  await listen(page);
  for (let step = 0; step < 200; step++) {
    await page.evaluate(() => { (window as unknown as { still: number }).still = 0; });
    const now = await page.waitForFunction(() => {
      if (document.querySelector('.results[data-armed]')) return 'over';
      const el = document.querySelector<HTMLElement>('.coach')!, battle = document.querySelector<HTMLElement>('.battle')!;
      if (battle.matches('.bare, .starring, .deaf')) return false;
      // 沒有手指的那一句是在看連消，看完再動手。
      if (!el.hidden) return !document.querySelector<HTMLElement>('.coach-finger')!.hidden && 'say:' + el.querySelector('.note')!.textContent;
      if (document.querySelector('.next-go:not(:disabled)')) return 'next';
      // 提示會晚一點點才出來，等一下再自己動手。
      const w = window as unknown as { still: number }, act = document.querySelector('.end-turn:not(:disabled)') ? 'finish' : battle.dataset.state === 'pick' && 'pick';
      if (!act) { w.still = 0; return false; }
      w.still ||= performance.now();
      return performance.now() - w.still > 500 && act;
    }, null, { timeout: 60_000 }).then(handle => handle.jsonValue() as Promise<string>);
    if (now === 'over') break;
    if (now === 'next' || now === 'finish') {
      const button = await page.locator(now === 'next' ? '.next-go' : '.end-turn').boundingBox();
      if (button) await tap({ x: button.x + button.width / 2, y: button.y + button.height / 2 });
      await page.waitForTimeout(80);
      continue;
    }
    const beat = now.startsWith('say:') ? beats.get(now.slice(4))! : null;
    if (beat && !done.includes(beat)) { done.push(beat); await shot(beat); }
    const at = beat && await fingertip(page);
    if (at) {
      await tap(at);
      if (beat === 'count') { await expect(said(page)).toHaveText(lines.chain.say); await shot('chain'); }
      await page.waitForTimeout(80);
      continue;
    }
    if (beat && lines[beat].gesture !== 'point') continue;
    const pair = await bestPair(page);
    if (!pair) continue;
    const picked = await page.evaluate(() => (window as unknown as BattleWindow).battle.hand.picker.pick);
    await tap(await spot(page, picked === pair[0] ? pair[1] : pair[0]));
    if (picked !== pair[0]) await tap(await spot(page, pair[1]));
    await page.waitForTimeout(80);
  }
  return done;
}
/** 全部交給電腦打到分出勝負。 */
const auto = (page: Page) => page.evaluate(() => {
  const { session } = (window as unknown as BattleWindow).battle;
  session.speed = 4;
  for (const seat of session.battle.state().manualSeats) session.command({ kind: 'delegate', seat });
  const timer = setInterval(() => { if (!session.shown.boss) return clearInterval(timer); if (session.battle.refusal({ kind: 'next' } as never) === null) session.command({ kind: 'next' }); }, 60);
});

test('全新存檔照提示打：標題、序章、教學戰、結算、劇情、港口', async ({ page, site, hasTouch }, { project }) => {
  const at = project.name === '桌面滑鼠' ? '1280' : '844', folder = process.env.TUTORIAL_SHOTS;
  const shot: Shot = async name => { if (folder) { await page.waitForTimeout(350); await page.screenshot({ path: `${folder}/${at}-${name}.png` }); } };
  await begin(page, site);
  await arrived(page, 'story');
  expect(await saved(page)).toBeNull();
  await skipStory(page, 'prologue');
  await skipStory(page, 'before-crab');
  await arrived(page, 'battle');
  await shot('0-進場');
  if (folder) { await page.waitForTimeout(1500); await shot('0-首領登場'); }
  // 首領登場時引導收著，教學戰底下是標題。
  await expect(coach(page)).toBeHidden();
  expect(await path(page)).toEqual(['title', 'battle']);
  expect(await saved(page)).toMatchObject({ scene: 'tutorial', story: ['prologue', 'before:crab'], crab: { seen: true, wins: 0 } });
  await ready(page);
  await speed(page, 2);
  const beats = await follow(page, async ({ x, y }) => hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y), shot);
  await expect(sheet(page, 'win')).toBeVisible({ timeout: 30_000 });
  await expect(coach(page)).toBeHidden();
  await shot('z-結算');
  // 一次一句，順序是選牌、看連數、合攏、守住；後面的遇到才教，每一句只出現一次。
  const all = await heard(page);
  expect(all.slice(0, 4)).toEqual([lines.pick.say, lines.count.say, lines.chain.say, lines.guard.say]);
  expect(new Set(all).size).toBe(all.length);
  for (const beat of ['charge', 'evolve'] as const) expect(beats).toContain(beat);
  // 停在結算時就已經記好了。
  const won = await saved(page);
  expect(won).toMatchObject({ scene: 'port', crab: { wins: 1, core: 1 } });
  expect(won.crab.ore).toBeGreaterThan(0);
  for (const lesson of ['pick', 'count', 'chain', 'guard', 'charge', 'evolve']) expect(won.hints).toContain('teach:' + lesson);
  await page.locator('.results [data-act=home]').click();
  await skipStory(page, 'after-crab');
  await meet(page);
  // 公告卡底下是港口，不是標題。
  expect(await path(page)).toEqual(['title', 'port', 'results']);
  await expect(page.locator('.screen[data-id=port]')).toHaveCount(1);
  for (const title of ['夥伴加入！', '新的討伐！']) {
    await expect(page.locator('.results-ribbon')).toHaveText(title);
    await expect(page.locator('.results-card[data-armed]')).toBeVisible();
    await page.getByRole('button', { name: title === '夥伴加入！' ? '帶她出戰' : '好！' }).click();
  }
  await arrived(page, 'port');
  expect(await path(page)).toEqual(['title', 'port']);
  expect(await saved(page)).toMatchObject({ scene: 'port', pending: [], partners: ['chidori', 'homura', 'yukino'] });
  // 下次開遊戲直接到港口。
  await begin(page, site);
  await arrived(page, 'port');
});

/** 不看引導，自己直接出招。worst 專挑剩最多張的；mid 前兩波挑中間的，之後交給電腦。 */
const wild = (page: Page, how: 'mid' | 'worst') => page.evaluate(how => {
  const { session } = (window as unknown as BattleWindow).battle, { battle } = session;
  session.speed = 4;
  const timer = setInterval(() => {
    if (document.querySelector('.results') || !session.shown.boss) return clearInterval(timer);
    if (how === 'mid' && session.shown.wave > 2) return clearInterval(timer);
    if (document.querySelector('.battle')!.matches('.bare, .starring, .deaf')) return;
    for (const kind of ['keep-aid', 'next', 'finish', 'settle'] as const) if (battle.refusal({ kind, seat: 0 } as never) === null) return void session.command({ kind, seat: 0 });
    if (battle.refusal({ kind: 'pair', seat: 0, indices: [] } as never) !== 'pick-two') return;
    const found: { outside: number; indices: number[] }[] = [];
    battle.state().rows[0]!.hand.forEach((_, i) => { for (const { index, outside } of battle.previewPartners(0, i)) found.push({ outside, indices: [i, index] }); });
    found.sort((a, b) => b.outside - a.outside);
    if (found.length) session.command({ kind: 'pair', seat: 0, indices: found[how === 'mid' ? found.length >> 1 : 0]!.indices });
  }, 40);
}, how);

test('不照引導亂打也不會卡住，一路打得到結算', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await carry(page, {});
  await begin(page, site);
  await ready(page);
  await expect(said(page)).toHaveText(lines.pick.say);
  await wild(page, 'mid');
  await page.waitForFunction(() => (window as unknown as BattleWindow).battle.session.shown.wave > 2, null, { timeout: 60_000 });
  await auto(page);
  // 亂打兩波，之後打得再好也有四成會倒下，而且跟著電腦快慢變，所以輸贏都算數，只看存檔對不對。
  const end = page.locator('.results:is(.win, .lose)[data-armed]');
  await expect(end).toBeVisible({ timeout: 120_000 });
  const won = await end.evaluate(item => item.classList.contains('win'));
  expect(await saved(page)).toMatchObject(won ? { scene: 'port', crab: { wins: 1 } } : { scene: 'tutorial', crab: { wins: 0 } });
});

test('有人倒下：從同一波重打；想先走也回得了港口，下次開遊戲還是教學戰', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await carry(page, {});
  await begin(page, site);
  await ready(page);
  await wild(page, 'worst');
  await expect(sheet(page, 'lose')).toBeVisible({ timeout: 120_000 });
  await expect(coach(page)).toBeHidden();
  const wave = await session(page, ({ shown }) => shown.wave);
  expect(wave).toBeGreaterThan(1);
  await page.getByRole('button', { name: '重試這波' }).click();
  await canPick(page);
  expect(await session(page, ({ shown }) => [shown.wave, shown.phase])).toEqual([wave, 'play']);
  await wild(page, 'worst');
  await expect(sheet(page, 'lose')).toBeVisible({ timeout: 120_000 });
  await page.getByRole('button', { name: '回港口' }).click();
  await arrived(page, 'port');
  expect(await path(page)).toEqual(['title', 'port']);
  await expect(page.getByRole('button', { name: '出發討伐，潮甲巨蟹' })).toBeVisible();
  expect(await saved(page)).toMatchObject({ scene: 'tutorial', crab: { wins: 0 } });
  await begin(page, site);
  await arrived(page, 'battle');
});

test('第一戰倒下後從頭再打：還是同一副好教的牌', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await carry(page, {});
  await begin(page, site);
  await ready(page);
  const hand = () => session(page, ({ shown }) => [shown.wave, shown.rows[0]!.health, ...shown.rows[0]!.hand.map(card => card.color)]);
  const first = await hand();
  await wild(page, 'worst');
  await expect(sheet(page, 'lose')).toBeVisible({ timeout: 120_000 });
  await page.getByRole('button', { name: '從頭再打' }).click();
  await canPick(page);
  expect(await hand()).toEqual(first);
  expect(await saved(page)).toMatchObject({ scene: 'tutorial', crab: { wins: 0 } });
});

test('略過教學只收掉引導，戰鬥照打，之後不再出現', async ({ page, site }) => {
  await carry(page, {});
  await begin(page, site);
  await ready(page);
  await expect(said(page)).toHaveText(lines.pick.say);
  await page.getByRole('button', { name: '略過教學' }).click();
  await expect(coach(page)).toBeHidden();
  expect((await saved(page)).hints).toHaveLength(8);
  const pair = (await bestPair(page))!;
  for (const id of pair) { const { x, y } = await spot(page, id); await page.mouse.click(x, y); }
  await expect.poll(() => session(page, ({ shown }) => shown.boss < 400 && shown.rows[0]!.pairs)).toBe(1);
  // 關掉再開，還是教學戰，但不再教。
  await begin(page, site);
  await ready(page);
  await page.waitForTimeout(800);
  await expect(coach(page)).toBeHidden();
  await expect(page.locator('.toast')).toBeHidden();
  expect(await saved(page)).toMatchObject({ scene: 'tutorial' });
});

test('中途關掉頁面：序章沒看完重看，教學戰打到一半回到教學戰，學過的不再教', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await begin(page, site);
  await arrived(page, 'story');
  await begin(page, site);
  await arrived(page, 'story');
  await page.getByRole('button', { name: '略過' }).click();
  await expect(page.locator('.story-recap')).toBeVisible();
  // 已經看到前情，下次從戰前對話接著演，再開打。
  await begin(page, site);
  await skipStory(page, 'before-crab');
  await ready(page);
  expect(await session(page, ({ battle }) => battle.checkpoint())).toContain(`"seed":${tutorialSeed}`);
  await expect(said(page)).toHaveText(lines.pick.say);
  const pair = (await bestPair(page))!;
  for (const id of pair) { const { x, y } = await spot(page, id); await page.mouse.click(x, y); }
  await expect.poll(async () => (await saved(page)).hints).toContain('teach:count');
  await begin(page, site);
  await ready(page);
  expect(await path(page)).toEqual(['title', 'battle']);
  await page.waitForTimeout(600);
  await expect(coach(page)).toBeHidden();
  // 離開鈕回標題，再按一次照樣回到教學戰。
  await page.evaluate(() => (window as unknown as { starshore: { nav: { back(): void } } }).starshore.nav.back());
  await arrived(page, 'title');
  await page.locator('.title-start').click();
  await arrived(page, 'battle');
});

test('序章沒載到時說一聲，再按一次就能繼續', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.goto(site);
  await arrived(page, 'title');
  await page.waitForTimeout(1000);
  let broken = true;
  await page.route(/\.js$/, route => broken ? route.abort() : route.continue());
  await page.locator('.title-start').click();
  await expect(page.locator('.title-problem')).toHaveText('劇情沒載到，請再按一次。');
  if (process.env.TUTORIAL_SHOTS) await page.screenshot({ path: `${process.env.TUTORIAL_SHOTS}/1280-標題-沒載到.png` });
  broken = false;
  await page.locator('.title-start').click();
  await arrived(page, 'story');
});

test('第一戰打贏按「去鍛造」：先到港口再進工坊，返回也回得了港口', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await carry(page, {});
  await begin(page, site);
  await ready(page);
  await auto(page);
  await expect(sheet(page, 'win')).toBeVisible({ timeout: 120_000 });
  await page.getByRole('button', { name: '去鍛造' }).click();
  await skipStory(page, 'after-crab');
  await meet(page);
  for (const title of ['夥伴加入！', '新的討伐！']) {
    await expect(page.locator('.results-ribbon')).toHaveText(title, { timeout: 30_000 });
    await expect(page.locator('.results-card[data-armed]')).toBeVisible();
    await page.getByRole('button', { name: title === '夥伴加入！' ? '帶她出戰' : '好！' }).click();
  }
  await arrived(page, 'forge');
  expect(await path(page)).toEqual(['title', 'port', 'forge']);
});

test('重看教學：從頭教、完全不動存檔，打完回到設定', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await carry(page, { scene: 'port', crab: { seen: true, wins: 2 }, pending: ['join:yukino'], hints: ['pick', 'count', 'chain', 'guard', 'charge', 'ward', 'aid', 'evolve'].map(id => 'teach:' + id) });
  await begin(page, site);
  await arrived(page, 'port');
  const replay = async () => {
    await page.getByRole('tab', { name: '進度' }).click();
    if (process.env.TUTORIAL_SHOTS) await page.screenshot({ path: `${process.env.TUTORIAL_SHOTS}/${page.viewportSize()!.width}-重看-入口.png` });
    await page.getByRole('button', { name: '重看教學' }).click();
    await ready(page);
    await expect(said(page)).toHaveText(lines.pick.say);
  };
  await page.getByRole('button', { name: '設定' }).click();
  await arrived(page, 'settings');
  const before = await raw(page);
  await replay();
  expect(await path(page)).toEqual(['title', 'port', 'settings', 'battle']);
  // 中途離開。
  await page.goBack();
  await arrived(page, 'settings');
  expect(await path(page)).toEqual(['title', 'port', 'settings']);
  await replay();
  await page.getByRole('button', { name: '略過教學' }).click();
  await auto(page);
  await expect(sheet(page, 'win')).toBeVisible({ timeout: 120_000 });
  if (process.env.TUTORIAL_SHOTS) await page.screenshot({ path: `${process.env.TUTORIAL_SHOTS}/${page.viewportSize()!.width}-重看-打贏.png` });
  await expect(page.locator('.results-actions button')).toHaveText(['完成']);
  await expect(page.locator('.results-item, .results-record')).toHaveCount(0);
  await page.getByRole('button', { name: '完成' }).click();
  await arrived(page, 'settings');
  expect(await path(page)).toEqual(['title', 'port', 'settings']);
  // 沒有戰後劇情，也沒有公告夥伴加入。
  await page.keyboard.press('Escape');
  await arrived(page, 'port');
  await page.waitForTimeout(800);
  expect(await path(page)).toEqual(['title', 'port']);
  expect(await raw(page)).toBe(before);
});

test('重看時倒下只能重試或離開；正在打別場時不能重看', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await settled(page);
  await page.goto(site);
  await arrived(page, 'title');
  await page.getByRole('button', { name: '設定' }).click();
  await arrived(page, 'settings');
  await page.getByRole('tab', { name: '進度' }).click();
  await page.getByRole('button', { name: '重看教學' }).click();
  await ready(page);
  await wild(page, 'worst');
  await expect(sheet(page, 'lose')).toBeVisible({ timeout: 120_000 });
  await expect(page.locator('.results-actions button')).toHaveText(['離開', '重試這波']);
  await page.getByRole('button', { name: '離開' }).click();
  await arrived(page, 'settings');
  expect(await path(page)).toEqual(['title', 'settings']);
  await page.keyboard.press('Escape');
  await arrived(page, 'title');
  await page.locator('.title-start').click();
  await arrived(page, 'port');
  await page.getByRole('button', { name: /^出發討伐/ }).click();
  await arrived(page, 'battle');
  await page.evaluate(() => (window as unknown as { starshore: { nav: { open(id: string): void } } }).starshore.nav.open('replay-tutorial'));
  await arrived(page, 'replay-tutorial');
  await expect(page.getByRole('dialog', { name: '重看教學' })).toContainText('先打完這一場');
  await page.getByRole('button', { name: '關閉' }).click();
  await arrived(page, 'battle');
  expect(await path(page)).toEqual(['title', 'port', 'battle']);
});

/** 指定的程式檔慢慢載，放行之前都卡著。 */
async function slow(page: Page, has: string) {
  let free = () => {};
  const gate = new Promise<void>(done => { free = done; });
  await page.route('**/*.js', async route => { const response = await route.fetch(); if ((await response.text()).includes(has)) await gate; await route.fulfill({ response }); });
  return () => free();
}

test('序章還在載入時去開設定：序章不會蓋上來', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  const free = await slow(page, '三天沒船');
  await begin(page, site);
  await page.getByRole('button', { name: '設定' }).click();
  await arrived(page, 'settings');
  free();
  await page.waitForTimeout(1200);
  expect(await path(page)).toEqual(['title', 'settings']);
  await page.keyboard.press('Escape');
  await arrived(page, 'title');
  await page.locator('.title-start').click();
  await arrived(page, 'story');
});

test('去鍛造的路上返回標題：之後進港口，工坊不會自己跳出來', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // 後續都看過了，按下去就直接走去港口，沒有公告卡。
  await carry(page, { story: ['prologue', 'before:crab', 'after:crab', 'join:yukino', 'unlock:stone'], partners: ['chidori', 'homura', 'yukino'], maxTeam: 3 });
  await begin(page, site);
  await ready(page);
  await auto(page);
  await expect(sheet(page, 'win')).toBeVisible({ timeout: 120_000 });
  // 按下去、走到港口之前就返回標題。
  await page.evaluate(() => {
    const { nav } = (window as unknown as { starshore: { nav: { path: string[]; onChange(run: () => void): () => void; back(): void } } }).starshore;
    const off = nav.onChange(() => { if (nav.path.at(-1) !== 'port') return; off(); setTimeout(() => nav.back(), 0); });
  });
  await page.getByRole('button', { name: '去鍛造' }).click();
  await expect.poll(() => path(page)).toEqual(['title']);
  await arrived(page, 'title');
  await page.locator('.title-start').click();
  await arrived(page, 'port');
  await page.waitForTimeout(1000);
  expect((await path(page)).at(-1)).toBe('port');
});

test('第一戰打到一半關掉：從那一波接著打；暫停選單離開就到港口，返回回到標題', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await carry(page, {});
  await begin(page, site);
  await ready(page);
  await page.getByRole('button', { name: '略過教學' }).click();
  await auto(page);
  await page.waitForFunction(() => (window as unknown as BattleWindow).battle.session.shown.wave > 1, null, { timeout: 60_000 });
  await begin(page, site);
  await ready(page);
  const wave = await session(page, ({ shown }) => shown.wave);
  expect(wave).toBeGreaterThan(1);
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).interrupted.wave, key)).toBe(wave);
  await page.getByRole('button', { name: '暫停' }).click();
  await page.getByRole('button', { name: '離開戰鬥' }).click();
  await page.getByRole('button', { name: '離開', exact: true }).click();
  await arrived(page, 'port');
  expect(await path(page)).toEqual(['title', 'port']);
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).interrupted, key)).toBeNull();
  await page.goBack();
  await arrived(page, 'title');
});

test('教學還在說話時暫停：引導跟著停；重看教學沒有自動鈕，離開回到設定', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await carry(page, { scene: 'port', crab: { seen: true, wins: 2 } });
  await begin(page, site);
  await arrived(page, 'port');
  await page.getByRole('button', { name: '設定' }).click();
  await arrived(page, 'settings');
  await page.getByRole('tab', { name: '進度' }).click();
  await page.getByRole('button', { name: '重看教學' }).click();
  await ready(page);
  await expect(said(page)).toHaveText(lines.pick.say);
  await expect(page.locator('.tool-auto')).toBeHidden();
  await page.getByRole('button', { name: '暫停' }).click();
  await arrived(page, 'pause');
  await page.getByRole('button', { name: '繼續' }).click();
  await arrived(page, 'battle');
  await expect(said(page)).toHaveText(lines.pick.say);
  await page.getByRole('button', { name: '暫停' }).click();
  await page.getByRole('button', { name: '離開戰鬥' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('進度和素材都不受影響');
  await page.getByRole('button', { name: '離開', exact: true }).click();
  await arrived(page, 'settings');
  expect(await path(page)).toEqual(['title', 'port', 'settings']);
});
