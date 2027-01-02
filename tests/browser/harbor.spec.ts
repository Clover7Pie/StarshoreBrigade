import type { Page } from '@playwright/test';
import { type BattleWindow, canPick } from './battle-hand';
import { startButton, whole } from './player';
import { expectTidy, sampled } from './shell-audit';
import { arrived, expect, settled, stats, test } from './shell-site';

// 只等狀態，不等秒數；雲端用軟體繪圖，時間放寬。
test.describe.configure({ timeout: 120_000 });
const key = 'starshore.hunt.port.26';
type App = { starshore: { nav: { path: string[]; has(id: string): boolean; open(id: string): void }; stage: { shot: string; walk: unknown; camera: { position: { toArray(): number[] } } } } };

/** 帶著一份存檔走到港口。 */
async function enter(page: Page, site: string, save?: object, crew = true) {
  if (save) await page.addInitScript(([key, text]) => { if (!localStorage.getItem(key!)) localStorage.setItem(key!, text!); }, [key, whole({ team: 2, maxTeam: 4, scene: 'port', ...save })]);
  await settled(page);
  await page.goto(site);
  await arrived(page, 'title');
  await startButton(page).click();
  await arrived(page, 'port');
  await mode(page, 'idle');
  if (crew) await expect(page.locator('.port[data-crew=ready]')).toHaveCount(1, { timeout: 20_000 });
}
const mode = (page: Page, to: string) => expect(page.locator('.port')).toHaveAttribute('data-mode', to, { timeout: 20_000 });
const shot = (page: Page) => page.evaluate(() => { const { stage } = (window as unknown as App).starshore; return { shot: stage.shot, still: !stage.walk }; });
const nav = (page: Page) => page.getByRole('navigation', { name: '港口設施' });
const hints = (page: Page) => page.evaluate(key => (JSON.parse(localStorage.getItem(key) ?? '{}') as { hints?: string[] }).hints ?? [], key);
const rich = { seen: true, wins: 3, ore: 5, core: 2 };

for (const [width, height] of [[844, 390], [1280, 720], [667, 375], [568, 320]] as const) test(`港口在 ${width}×${height} 不擠、名牌不互相蓋住`, async ({ page, site }) => {
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, { team: 3, crab: rich, story: ['after:crab'], pending: ['join:yukino'] });
  await expect(page.locator('.port-new')).toHaveCount(6);
  await expectTidy(page);
  const boxes = await page.locator('.port-sign, .port-depart, .port-nav button, .port-chapter, .port-tools button').evaluateAll(list => list.map(el => { const { left, top, right, bottom } = el.getBoundingClientRect(); return { who: el.className + (el.getAttribute('aria-label') ?? ''), sign: el.matches('.port-sign'), left, top, right, bottom }; }));
  for (const a of boxes) for (const b of boxes) if (a !== b && a.sign) expect(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1, `${a.who} 和 ${b.who}`).toBe(true);
  await expect(page.locator('.go:visible')).toHaveCount(1);
  // 站在建築前面的說明也要放得下
  await nav(page).getByRole('button', { name: /碼頭/ }).click();
  await mode(page, 'inside');
  await expectTidy(page);
});

test('點下方按鈕、名牌、建築本體都走進同一棟，返回鍵退回原位', async ({ page, site }) => {
  await enter(page, site);
  const home = await page.evaluate(() => (window as unknown as App).starshore.stage.camera.position.toArray());
  const roof = await page.locator('.port').evaluate(el => { const { width, height } = el.getBoundingClientRect(); return { x: width * .84, y: height * .36 }; });
  for (const go of [
    () => nav(page).getByRole('button', { name: '碼頭' }).click(),
    () => page.locator('.port-sign.c-dock').click(),
    () => page.mouse.click(roof.x, roof.y),
  ]) {
    await go();
    await mode(page, 'inside');
    expect(await shot(page)).toEqual({ shot: 'dock', still: true });
    await expect(page.getByRole('heading', { name: /碼頭\s*之後開放/ })).toBeVisible();
    await page.goBack();
    await mode(page, 'idle');
    expect(await shot(page)).toEqual({ shot: 'port', still: true });
    const at = await page.evaluate(() => (window as unknown as App).starshore.stage.camera.position.toArray());
    // 鏡頭平常有幾公分的呼吸
    at.forEach((value, i) => expect(Math.abs(value - home[i]!)).toBeLessThan(.15));
    expect(await page.evaluate(() => (window as unknown as App).starshore.nav.path)).toEqual(['title', 'port']);
  }
  // 三種退回的方法：上面用系統返回，這裡用按鈕和 Esc；再退一次才回標題
  for (const [name, back] of [['碼頭', () => page.getByRole('button', { name: '回港口' }).click()], ['碼頭', () => page.keyboard.press('Escape')]] as const) {
    await nav(page).getByRole('button', { name }).click();
    await mode(page, 'inside');
    await back();
    await mode(page, 'idle');
  }
  await page.goBack();
  await arrived(page, 'title');
});

test('還在走進去就按返回，也會回到港口，不會跳到標題', async ({ page, site }) => {
  await enter(page, site);
  await nav(page).getByRole('button', { name: '工坊' }).click();
  await mode(page, 'going');
  await page.evaluate(() => history.back());
  await mode(page, 'idle');
  expect(await shot(page)).toEqual({ shot: 'port', still: true });
  expect(await page.evaluate(() => document.documentElement.dataset.screen)).toBe('port');
});

test('用鍵盤走進建築再回來，焦點回到同一棟的按鈕', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, {}, false);
  const hall = nav(page).getByRole('button', { name: '碼頭' });
  await hall.focus();
  await page.keyboard.press('Enter');
  await mode(page, 'inside');
  await expect(page.getByRole('button', { name: '回港口' })).toBeFocused();
  await page.keyboard.press('Enter');
  await mode(page, 'idle');
  await expect(hall).toBeFocused();
});

test('瀏覽器的下一頁不會讓返回失靈', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, {}, false);
  await nav(page).getByRole('button', { name: '碼頭' }).click();
  await mode(page, 'inside');
  await page.goBack();
  await mode(page, 'idle');
  await page.evaluate(() => history.forward());
  await expect.poll(() => page.evaluate(() => (history.state as { port?: string }).port ?? null)).toBe(null);
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: '回標題' }).click();
  await arrived(page, 'title');
});

test('在別的畫面換了劍、用掉素材，回到港口就看得到', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, { crab: rich });
  const forge = nav(page).getByRole('button', { name: /工坊/ });
  await expect(forge).toHaveAccessibleName(/可以打造赤潮劍了/);
  // 先走一趟，讓存檔寫成完整的內容
  await nav(page).getByRole('button', { name: /碼頭/ }).click();
  await mode(page, 'inside');
  await page.getByRole('button', { name: '回港口' }).click();
  await mode(page, 'idle');
  const before = (await stats(page)).textures;
  await nav(page).getByRole('button', { name: '碼頭' }).click();
  await mode(page, 'inside');
  // 代替還沒做好的工坊：打造完直接裝備
  await page.evaluate(key => {
    const save = JSON.parse(localStorage.getItem(key)!) as { crab: { owned: boolean; ore: number; core: number }; loadouts: { chidori: { weapon: string } }[] };
    Object.assign(save.crab, { owned: true, ore: 2, core: 1 });
    save.loadouts[0]!.chidori.weapon = 'crab';
    localStorage.setItem(key, JSON.stringify(save));
  }, key);
  await page.getByRole('button', { name: '回港口' }).click();
  await mode(page, 'idle');
  await expect(forge).toHaveAccessibleName('工坊');
  // 多載了一把劍，但場上還是同樣三個人
  await expect.poll(async () => (await stats(page)).textures).toBe(before + 1);
  expect(await page.evaluate(() => (window as unknown as { starshore: { stage: { standees: Set<unknown> } } }).starshore.stage.standees.size)).toBe(3);
});

test('記號看過就消失並存檔，重新整理也不再出現', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, { crab: rich, story: ['prologue'] }, false);
  const forge = nav(page).getByRole('button', { name: /工坊/ });
  await expect(forge).toHaveAccessibleName(/有新東西：可以打造赤潮劍了/);
  await expect(page.locator('.port-new')).toHaveCount(4);
  expect(await hints(page)).toEqual([]);
  // 減少動態時工坊進場很快，click 回來前港口可能已卸載。先記下實際出現的整份清單。
  const notices = await page.evaluateHandle(() => {
    const text: string[] = [];
    const observer = new MutationObserver(() => {
      const items = document.querySelectorAll('.port-card li');
      if (!items.length) return;
      text.push(...Array.from(items, li => li.textContent!.trim()));
      observer.disconnect();
    });
    observer.observe(document.querySelector('.port-card')!, { childList: true, subtree: true });
    return text;
  });
  await forge.click();
  await expect.poll(() => notices.jsonValue()).toEqual(['可以打造赤潮劍了']);
  await notices.dispose();
  await arrived(page, 'forge');
  await page.getByRole('button', { name: '回港口' }).click();
  await mode(page, 'idle');
  await expect(forge).toHaveAccessibleName('工坊');
  await expect(page.locator('.port-new')).toHaveCount(2);
  expect(await hints(page)).toEqual(['port:forge:crab']);
  await page.reload();
  await arrived(page, 'title');
  await startButton(page).click();
  await mode(page, 'idle');
  await expect(page.locator('.port-new')).toHaveCount(2);
});

test('四個人都在，點人會做動作、輪流說三句以上', async ({ page, site }) => {
  await enter(page, site, { team: 4, crab: rich, stone: rich });
  // 打贏巨蟹和玄龜，雪乃、夜月都加入了。
  await expect(page.locator('.port-person')).toHaveCount(4);
  for (const name of ['千鳥', '焰華', '雪乃', '夜月']) {
    const heard = new Set<string>();
    for (let i = 0; i < 4; i++) {
      await page.getByRole('button', { name, exact: true }).click();
      await expect(page.locator('.port-say')).toBeVisible();
      heard.add((await page.locator('.port-say').textContent())!);
    }
    expect(heard.size).toBeGreaterThanOrEqual(3);
  }
  await expectTidy(page);
  // 說完自己收起來
  await expect(page.locator('.port-say')).toBeHidden({ timeout: 15_000 });
});

test('減少動態時，說的話從第一格就在那個人旁邊，不會先閃在左上角', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, { crab: rich });
  await expect(page.locator('.port-say')).toBeHidden({ timeout: 15_000 });
  const seen = await sampled(page, '.port-say', () => page.getByRole('button', { name: '千鳥', exact: true }).click()), chapter = (await page.locator('.port-chapter').boundingBox())!;
  for (const box of seen) { expect(box.top).toBeGreaterThanOrEqual(chapter.y + chapter.height - 1); expect(box.left).toBeGreaterThan(page.viewportSize()!.width * .4); }
});

test('出發討伐帶著主線首領開戰，返回時從碼頭走回港口', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, { team: 4, story: ['prologue', 'before:eclipse'], crab: rich, stone: rich, forest: rich, lava: rich, frost: rich, sand: rich, thunder: rich, silk: rich, dragon: rich });
  const depart = page.getByRole('button', { name: '出發討伐，蝕日魔狼' });
  await expect(depart).toBeVisible();
  // 首領小圖載得到，不能空著
  await expect.poll(() => page.locator('.port-foe img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(100);
  await depart.click();
  await arrived(page, 'battle');
  expect(await page.evaluate(() => (window as unknown as App).starshore.nav.path)).toEqual(['title', 'port', 'battle']);
  await page.evaluate(() => (window as unknown as { starshore: { nav: { backTo(id: string): void } } }).starshore.nav.backTo('port'));
  await arrived(page, 'port');
  await mode(page, 'idle');
  expect(await shot(page)).toEqual({ shot: 'port', still: true });
  await page.goBack();
  await arrived(page, 'title');
});

test('減少動態時直接切到建築，不推鏡頭', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site);
  const moved = await page.evaluate(async () => {
    const { stage } = (window as unknown as App).starshore, seen = new Set<string>();
    document.querySelector<HTMLElement>('.port-nav [data-place=dock]')!.click();
    for (let i = 0; i < 30; i++) { seen.add(stage.camera.position.toArray().map(value => value.toFixed(2)).join()); await new Promise(requestAnimationFrame); }
    return seen.size;
  });
  expect(moved).toBeLessThanOrEqual(2);
  await mode(page, 'inside');
});

test('離開再進場十次，資源不會越用越多', async ({ page, site }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site);
  const used = async () => { const { textures, geometries } = await stats(page); return [textures, geometries]; };
  // 小人站好後再等兩格，貼圖才都送進顯示卡
  const settle = () => page.evaluate(async () => { for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame); });
  await settle();
  const first = await used();
  for (let i = 0; i < 10; i++) {
    await page.goBack();
    await arrived(page, 'title');
    await startButton(page).click();
    await arrived(page, 'port');
    await expect(page.locator('.port[data-crew=ready]')).toHaveCount(1);
  }
  await settle();
  await expect.poll(used).toEqual(first);
});

// ── 出發前的戰前對話 ──
const path = (page: Page) => page.evaluate(() => (window as unknown as App).starshore.nav.path);
const stories = (page: Page) => page.evaluate(key => (JSON.parse(localStorage.getItem(key) ?? '{}') as { story?: string[] }).story ?? [], key);
const depart = (page: Page) => page.getByRole('button', { name: '出發討伐，潮甲巨蟹' }).click();
/** 記下走過哪些畫面，含一閃而過的。 */
const trace = (page: Page) => page.evaluate(() => {
  const { nav } = (window as unknown as { starshore: { nav: { path: string[]; onChange(run: () => void): void } } }).starshore, trail: string[] = Object.assign(window, { trail: [] as string[] }).trail;
  nav.onChange(() => trail.push(nav.path.at(-1)!));
});
const trail = (page: Page) => page.evaluate(() => (window as unknown as { trail: string[] }).trail);
/** 從暫停選單離開戰鬥。 */
async function quit(page: Page) {
  await page.mouse.click(300, 60);
  await canPick(page);
  await page.getByRole('button', { name: '暫停' }).click();
  await page.getByRole('button', { name: '離開戰鬥' }).click();
  await page.getByRole('button', { name: '離開', exact: true }).click();
  await arrived(page, 'port');
}
/** 打贏這一場：首領剩一點血，全部交給電腦。 */
async function win(page: Page) {
  await page.evaluate(async () => { const w = window as unknown as BattleWindow; w.battle.rehearse({ boss: 12 }); await w.starshore.rebuild(); });
  await arrived(page, 'battle');
  await page.mouse.click(300, 60);
  await canPick(page);
  await page.evaluate(() => {
    const { session } = (window as unknown as BattleWindow).battle;
    session.command({ kind: 'delegate', seat: 0 });
    session.on(() => queueMicrotask(() => { if (session.battle.refusal({ kind: 'keep-aid' }) === null) session.command({ kind: 'keep-aid' }); }));
  });
  await expect(page.locator('.results.win[data-armed]')).toBeVisible({ timeout: 90_000 });
}
/** 戰前對話的程式檔先卡著，放行或弄壞由呼叫的人決定。 */
async function holdStory(page: Page) {
  let settle = (_: 'load' | 'fail') => {};
  const gate = new Promise<'load' | 'fail'>(done => { settle = done; });
  await page.route('**/*.js', async route => {
    const response = await route.fetch();
    if ((await response.text()).includes('牠在囤牌') && await gate === 'fail') return route.abort();
    await route.fulfill({ response });
  });
  return settle;
}

test('從港口出發先演戰前對話：中途返回回到港口、下次再演；略過就開打，之後不再演', async ({ page, site }, { project }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, site, {});
  await depart(page);
  await arrived(page, 'story');
  await expect(page.locator('.story')).toHaveAttribute('data-story', 'before-crab');
  expect(await path(page)).toEqual(['title', 'port', 'story']);
  await expectTidy(page);
  if (process.env.SAMPLE_SHOTS) await page.waitForTimeout(1000);
  if (process.env.SAMPLE_SHOTS) await page.screenshot({ path: `${process.env.SAMPLE_SHOTS}/${project.use.viewport!.width}-港口出發-戰前對話.png` });
  await page.goBack();
  await arrived(page, 'port');
  await mode(page, 'idle');
  expect(await stories(page)).toEqual([]);
  await depart(page);
  await arrived(page, 'story');
  await page.getByRole('button', { name: '略過' }).click();
  await expect(page.locator('.story-recap')).toBeVisible();
  await page.waitForTimeout(600);
  await page.locator('.story-recap').click();
  await arrived(page, 'battle');
  // 返回時不會經過對話。
  expect(await path(page)).toEqual(['title', 'port', 'battle']);
  expect(await stories(page)).toEqual(['before:crab']);
  await quit(page);
  await mode(page, 'idle');
  expect(await path(page)).toEqual(['title', 'port']);
  await trace(page);
  await depart(page);
  await arrived(page, 'battle');
  expect(await trail(page)).toEqual(['battle']);
  await page.goBack();
  await arrived(page, 'port');
});

test('繼續討伐和再打一次都不演戰前對話', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // 打贏過、戰後的事都看過，只有戰前對話沒看過；這一場打到一半關掉頁面。
  const save = { version: 26, team: 2, maxTeam: 3, scene: 'port', partners: ['chidori', 'homura', 'yukino'], story: ['after:crab', 'join:yukino'], crab: { seen: true, wins: 1 }, stone: { seen: true } };
  await page.addInitScript(([key, text]) => { if (!localStorage.getItem(key!)) localStorage.setItem(key!, text!); }, [key, JSON.stringify(save)]);
  await page.goto(`${site}&battle=crab&seed=242&save`);
  await arrived(page, 'battle');
  await page.mouse.click(300, 60);
  await canPick(page);
  await page.goto(site);
  await arrived(page, 'title');
  await startButton(page).click();
  await arrived(page, 'port');
  await trace(page);
  await page.getByRole('button', { name: '繼續討伐' }).click();
  await arrived(page, 'battle');
  await win(page);
  await page.getByRole('button', { name: '再打一次' }).click();
  await expect.poll(() => trail(page)).toEqual(['battle', 'port', 'battle']);
  await arrived(page, 'battle');
  expect(await path(page)).toEqual(['title', 'port', 'battle']);
  expect(await stories(page)).not.toContain('before:crab');
});

test('戰前對話沒載到就直接開打，下次出發再演', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const settle = await holdStory(page);
  await enter(page, site, {});
  await depart(page);
  await mode(page, 'out');
  settle('fail');
  await arrived(page, 'battle');
  expect(await path(page)).toEqual(['title', 'port', 'battle']);
  expect(await stories(page)).toEqual([]);
});

test('戰前對話還在載入時離開：不會蓋上來，回到港口也不會突然開演', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '和視窗大小無關');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const settle = await holdStory(page);
  await enter(page, site, {});
  await depart(page);
  await mode(page, 'out');
  await page.goBack();
  await arrived(page, 'title');
  await startButton(page).click();
  await arrived(page, 'port');
  await mode(page, 'idle');
  settle('load');
  await page.waitForTimeout(1200);
  expect(await path(page)).toEqual(['title', 'port']);
  await mode(page, 'idle');
  await depart(page);
  await arrived(page, 'story');
});
