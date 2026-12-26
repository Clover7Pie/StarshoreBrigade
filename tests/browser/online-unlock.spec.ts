// 連線房間的新規則：全員解鎖才能打、接手也要解鎖、造型看得到、打贏回港口補播、上一頁不會把人帶走。
import type { Page } from '@playwright/test';
import { expect, test } from './online';
import { agree, bossOf, canPlay, fight, look, mate, openMenu, playOut, record, results, roomPage, start, vote, weaken } from './online-field';
import { alert, enter, hunt, members, openRoom, refresh, rows, seed, turnTo, veteran, visit, wear } from './online-lobby';

test.use({ reducedMotion: 'reduce' });

const swap = (page: Page) => page.locator('#swap');
const screenOf = (page: Page) => page.evaluate(() => document.documentElement.dataset.screen);

test('房主只能選全員都解鎖的首領：沒解鎖的寫出是誰，按了沒有作用', async ({ player }) => {
  const host = await player(), one = await player(), two = await player();
  await seed(host, veteran); await seed(one, { crab: { owned: true, wins: 1, seen: true } });
  await openRoom(host, '小熊', { room: '解鎖房' });
  // 一個人、什麼都解鎖了：十隻都能選。
  await host.locator('#target').click();
  await expect(host.locator('.rm-foes [data-boss]')).toHaveCount(10);
  await expect(host.locator('.rm-foes [aria-disabled=true]')).toHaveCount(0);
  await host.keyboard.press('Escape');
  await expect(host.locator('.rm-foes')).toHaveCount(0);
  await enter(one, '小狐', '解鎖房');
  await enter(two, '小狐', '解鎖房');
  await host.locator('#target').click();
  const foe = (boss: string) => host.locator(`.rm-foes [data-boss="${boss}"]`);
  await expect(foe('crab')).toHaveAttribute('aria-disabled', 'false');
  // 第一位打贏過巨蟹，玄龜開了；第二位還沒。同名的看得出是哪一位。
  await expect(foe('stone')).toContainText('小狐2P還沒解鎖');
  await expect(foe('dragon')).toContainText('小狐、小狐2P還沒解鎖');
  await foe('dragon').click({ force: true });
  await expect(host.locator('.rm-foes')).toBeVisible();
  await host.keyboard.press('Escape');
  await expect(host.locator('#targetText')).toHaveText('巨蟹');
  // 沒解鎖的人走了，馬上就能選。
  await two.getByRole('button', { name: '退出房間' }).click();
  await expect(members(host)).toHaveCount(2);
  await hunt(host, 'stone');
  await expect(one.locator('#targetText')).toHaveText('玄龜');
});

test('有人加入使首領不成立：換成大家都能打的一隻、清除準備並說明；自己準備好就收掉說明', async ({ player }) => {
  const host = await player(), friend = await player(), guest = await player();
  await seed(host, veteran); await seed(friend, veteran);
  await openRoom(host, '小熊', { room: '換首領房' });
  await hunt(host, 'dragon');
  await enter(friend, '老手', '換首領房');
  await friend.getByRole('button', { name: '準備開始' }).click();
  await expect(members(host).nth(1)).not.toContainText('未準備');
  await enter(guest, '<b>新手</b>', '換首領房');
  for (const page of [host, friend, guest]) {
    await expect(page.locator('#targetText')).toHaveText('巨蟹');
    // 名字是玩家自己打的，只當文字。
    await expect(swap(page)).toHaveText('<b>新手</b>還沒解鎖白龍，換成大家都能打的巨蟹了。請再準備一次。');
    await expect(page.locator('#members .state.on')).toHaveCount(0);
  }
  await friend.getByRole('button', { name: '準備開始' }).click();
  await expect(swap(friend)).toBeHidden();
  await expect(swap(host)).toBeVisible();
  await friend.getByRole('button', { name: '取消準備' }).click();
  await expect(swap(friend)).toBeHidden();
  for (const page of [host, friend, guest]) await page.getByRole('button', { name: '準備開始' }).click();
  await expect(host.locator('#countdown')).toHaveText('3');
  for (const page of [host, friend, guest]) await expect(swap(page)).toBeHidden();
});

test('接手開放的席位也要解鎖這隻首領：沒解鎖的說明原因，解鎖的照常接手', async ({ player }) => {
  test.setTimeout(240_000);
  const host = await player(), guest = await player();
  for (const page of [host, guest]) await seed(page, veteran);
  await openRoom(host, '房主', { room: '接手房', url: roomPage });
  await hunt(host, 'stone');
  await enter(guest, '客人', '接手房', { url: roomPage });
  await start([host, guest]);
  for (const page of [host, guest]) await canPlay(page);
  expect(await bossOf(host)).toBe('stone');
  await guest.close();
  await host.getByRole('button', { name: '強制開放席位（客人）' }).click({ timeout: 20_000 });
  const newbie = await player(), expert = await player();
  await visit(newbie, '新手'); await refresh(newbie);
  await rows(newbie).getByRole('button', { name: '接手席位' }).click();
  await expect(alert(newbie)).toHaveText('他們正在打玄龜，你還沒解鎖這隻首領，不能接手席位。');
  await expect(host.locator('#votes')).toContainText('已開放');
  await seed(expert, veteran);
  await visit(expert, '高手', { url: roomPage }); await refresh(expert);
  await rows(expert).getByRole('button', { name: '接手席位' }).click();
  await canPlay(expert);
  await expect(mate(host, 1).locator('.who')).toHaveText('高手');
  await agree([host, expert]);
});

test('造型：只列自己有的，換上之後別人在房間和戰鬥裡都看得到', async ({ player }) => {
  test.setTimeout(150_000);
  const host = await player(), guest = await player();
  await seed(host, { costumes: { owned: { chidori: ['night'] }, worn: {} } });
  await openRoom(host, '小熊', { room: '造型房', url: roomPage });
  await enter(guest, '小狐', '造型房', { url: roomPage });
  await turnTo(guest, '衣服');
  await expect(guest.locator('#kit [data-pick]')).toHaveCount(1);
  await turnTo(host, '衣服');
  await expect(host.locator('#kit [data-pick]')).toHaveCount(2);
  const name = (await host.locator('#kit [data-pick=night]').getAttribute('aria-label'))!;
  await wear(host, '衣服', name);
  await expect(host.locator('#kit [data-pick=night]')).toHaveAttribute('aria-pressed', 'true');
  await expect(members(guest).first().locator('.gear')).toContainText(name);
  // 換成別的角色再換回來，不會把這套衣服穿到別人身上。
  await wear(host, '角色', '焰華');
  await expect(members(guest).first().locator('.gear')).toContainText('焰華');
  await expect(members(guest).first().locator('.gear')).not.toContainText(name);
  await wear(host, '角色', '千鳥');
  await wear(host, '衣服', name);
  await expect(members(guest).first().locator('.gear')).toContainText(name);
  await start([host, guest]);
  await canPlay(guest);
  await expect(mate(guest, 0)).toHaveAttribute('aria-label', new RegExp(name));
});

test('連線打贏後回到港口，接著播戰後劇情；關掉頁面、用沒有 ?debug 的網址再開也接得上', async ({ player }) => {
  test.setTimeout(240_000);
  const [host, guest] = await fight(player, ['小熊', '小狐'], { room: '補播房', save: { story: ['prologue', 'before:crab'] } });
  await weaken([host, guest], 1);
  await playOut(host);
  for (const page of [host, guest]) await expect(results(page)).toBeVisible({ timeout: 30_000 });
  const pending = (page: Page) => record(page, 'pending') as Promise<string[]>;
  for (const page of [host, guest]) await expect.poll(() => pending(page)).toEqual(expect.arrayContaining(['after:crab', 'join:yukino', 'unlock:stone']));
  await results(host).getByRole('button', { name: '回房間' }).click();
  for (const page of [host, guest]) await expect(page.locator('#inside')).toBeVisible({ timeout: 20_000 });
  // 打贏後兩個人都解鎖了玄龜，房主馬上選得到。
  await hunt(host, 'stone');
  // 房間裡不會突然播劇情；退出房間、回到港口才播。
  expect(await screenOf(guest)).toBe('room');
  await guest.getByRole('button', { name: '退出房間' }).click();
  await guest.getByRole('button', { name: '回港口' }).click();
  await expect.poll(() => screenOf(guest), { timeout: 30_000 }).toBe('story');
  // 房主直接關掉頁面。
  const again = await host.context().newPage();
  await host.close();
  await again.goto('/room.html');
  await again.getByRole('button', { name: '回港口' }).click();
  await expect.poll(() => screenOf(again), { timeout: 30_000 }).toBe('story');
  expect(await again.evaluate(() => 'starshore' in window)).toBe(false);
});

test('瀏覽器上一頁：房間裡先問、戰鬥中開選單；打過一場回到房間後，退出就能一路退回港口', async ({ player }) => {
  test.setTimeout(240_000);
  const host = await player();
  await seed(host, { story: ['prologue', 'before:crab'] });
  // 從新版遊戲的港口走碼頭進來。
  await host.goto('/game.html?debug');
  await host.getByRole('button', { name: '開始冒險' }).click();
  await host.locator('.port-nav').getByRole('button', { name: '碼頭' }).click();
  await expect(host.getByRole('button', { name: '建立房間' })).toBeVisible({ timeout: 20_000 });
  await host.getByRole('button', { name: '建立房間' }).click();
  await host.getByRole('button', { name: '開房' }).click();
  await expect(host.locator('#inside')).toBeVisible();
  await host.goBack();
  await expect(host.locator('.rm-quit')).toBeVisible();
  await host.getByRole('button', { name: '留下' }).click();
  await expect(host.locator('.rm-quit')).toHaveCount(0);
  await start([host]);
  await canPlay(host);
  await host.goBack();
  await expect(host.locator('.pause-sheet')).toBeVisible();
  await host.getByRole('button', { name: '繼續' }).click();
  await weaken([host], 1);
  await playOut(host);
  await results(host).getByRole('button', { name: '回房間' }).click({ timeout: 30_000 });
  await expect(host.locator('#inside')).toBeVisible({ timeout: 20_000 });
  await expect(host.locator('.battle')).toHaveCount(0);
  // 打過一場之後，上一頁不會回到打完的戰鬥，也不會卡在房間。
  await host.goBack();
  await expect(host.locator('.rm-quit')).toBeVisible();
  await host.getByRole('button', { name: '退出', exact: true }).click();
  await expect(host.locator('#lobby')).toBeVisible();
  await expect(host.locator('.rm-quit')).toHaveCount(0);
  await host.goBack();
  await expect.poll(() => host.evaluate(() => (window as unknown as { starshore: { nav: { path: string[] } } }).starshore.nav.path.includes('room')), { timeout: 20_000 }).toBe(false);
  // 回到港口，連線打贏的劇情接著播。
  await expect.poll(() => screenOf(host), { timeout: 30_000 }).toBe('story');
});

test('還在連線就按上一頁離開：連線作廢，不會把人從港口拉回來', async ({ player }) => {
  const host = await player(), guest = await player();
  await openRoom(host, '房主', { room: '慢慢連' });
  await seed(guest, { story: ['prologue', 'before:crab'] });
  // 大廳的加入回應拖住，讓人有時間走掉。
  let release = () => {};
  const held = new Promise<void>(done => { release = done; });
  let asked = 0;
  await guest.route('**/api/rooms/**', async route => { asked++; await held; await route.continue().catch(() => {}); });
  await guest.goto('/game.html?debug');
  await guest.getByRole('button', { name: '開始冒險' }).click();
  await expect.poll(() => screenOf(guest), { timeout: 20_000 }).toBe('port');
  await guest.evaluate(() => (window as unknown as { starshore: { nav: { open(id: string): void } } }).starshore.nav.open('room'));
  await expect(rows(guest)).toHaveCount(1, { timeout: 20_000 });
  await rows(guest).getByRole('button', { name: '加入' }).click();
  await expect.poll(() => asked).toBeGreaterThan(0);
  await guest.goBack();
  await expect.poll(() => screenOf(guest)).toBe('port');
  release();
  await guest.waitForTimeout(4000);
  expect(await screenOf(guest)).toBe('port');
  await expect(members(host)).toHaveCount(1);
});

test('房主斷線，接手的人第一次登記失敗：會自己再試，不會把大家丟回大廳', async ({ player }) => {
  test.setTimeout(180_000);
  const [host, one, two] = await fight(player, ['房主', '客1', '客2'], { room: '重試房' });
  // 接手的人前兩次都連不到大廳（第一次是沒有回應，第二次是伺服器錯誤）。
  let failures = 0;
  await one.route('**/api/rooms', async route => {
    if (route.request().method() !== 'POST' || failures >= 2) return route.continue();
    failures++;
    return failures === 1 ? route.abort() : route.fulfill({ status: 500, body: '{}' });
  });
  await host.close();
  for (const page of [one, two]) await expect(page.locator('#transferNote')).toContainText('接手房主', { timeout: 60_000 });
  expect(failures).toBeGreaterThan(0);
  for (const [page, who] of [[one, '房主'], [two, '房主']] as const) await vote(page, 'AI 代理', who).click();
  for (const page of [one, two]) await expect(page.locator('#pause')).toBeHidden({ timeout: 25_000 });
  await agree([one, two]);
});

test('大廳連不上：說清楚原因，按重整再試就好；沒有網路時碼頭說明不能連線', async ({ player }) => {
  const page = await player();
  let down = true;
  await page.route('**/api/rooms*', route => down ? route.abort() : route.continue());
  await page.goto('/room.html');
  await expect(alert(page)).toHaveText('無法載入大廳，請檢查網路後再試。');
  await expect(page.locator('#empty')).toBeHidden();
  down = false;
  await refresh(page);
  await expect(alert(page)).toBeHidden();
  await expect(page.locator('#empty')).toBeVisible();

  const offline = await player();
  await seed(offline, { story: ['prologue', 'before:crab'] });
  await offline.goto('/game.html?debug');
  await offline.getByRole('button', { name: '開始冒險' }).click();
  await expect.poll(() => screenOf(offline), { timeout: 20_000 }).toBe('port');
  await offline.context().setOffline(true);
  await offline.locator('.port-nav').getByRole('button', { name: '碼頭' }).click();
  await expect(offline.getByRole('alertdialog', { name: '現在沒有網路' })).toContainText('連線共鬥要和朋友連線');
  await offline.getByRole('button', { name: '知道了' }).click();
  await offline.context().setOffline(false);
  await expect.poll(() => screenOf(offline)).toBe('port');
});

test('名字、房名和聊天裡的標籤只當文字顯示：大廳、房間、選首領和對方的畫面都一樣', async ({ player }) => {
  const host = await player(), guest = await player(), bad = '<img src=x>';
  await seed(host, veteran);
  await openRoom(host, '<u>壞</u>', { room: bad });
  await visit(guest, '<s>狐</s>'); await refresh(guest);
  await expect(rows(guest).locator('.rm-name')).toHaveText(bad);
  await rows(guest).getByRole('button', { name: '加入' }).click();
  await expect(members(guest)).toHaveCount(2);
  await guest.locator('#chatText').fill('<b>嗨</b>');
  await guest.locator('#chatText').press('Enter');
  await expect(host.locator('#chatLog')).toContainText('<b>嗨</b>');
  await host.locator('#target').click();
  await expect(host.locator('.rm-foes [data-boss=dragon]')).toContainText('<s>狐</s>還沒解鎖');
  for (const page of [host, guest]) {
    await expect(page.locator('#title')).toHaveText(bad);
    await expect(page.locator('img[src=x], u, s, #chatLog b b')).toHaveCount(0);
  }
});
