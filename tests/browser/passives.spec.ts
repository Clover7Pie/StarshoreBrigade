import { expect, type Locator, type Page } from '@playwright/test';
import { test } from './site';
import { attackPath } from '../../src/hunt/attack-path';
import { formHP } from '../../src/hunt/balance';

test.use({ reducedMotion: 'reduce' });

async function loadPort(page: Page, crab = 3, dragon = 3, hand: number[] = Array(18).fill(1)) {
  const deck = Array<number>(60).fill(1);
  const path = attackPath({ id: 'pincer', size: 18, baseSize: 18, bonus: 0 }, 2, deck.length);
  for (const slots of path.dest) slots.forEach((slot, i) => deck[slot] = hand[i]);
  await page.addInitScript(({ crab, dragon, deck }) => {
    if (parent !== window) {
      Object.defineProperty(crypto, 'getRandomValues', { value: (bytes: Uint8Array) => {
        if (bytes.length === deck.length) bytes.set(deck);
        else bytes.fill(1);
        return bytes;
      } });
      Math.random = () => .8;
      return;
    }
    localStorage.setItem('starshore.hunt.port.21', JSON.stringify({
      crab: { wins: crab }, dragon: { wins: dragon }, manual: '2', team: 2,
      party: ['chidori', 'chidori', 'chidori', 'chidori'],
    }));
  }, { crab, dragon, deck });
  await page.goto('/');
}

function controls(page: Page, touch = false) {
  const press = (target: Locator) => touch ? target.tap() : target.click();
  const slot = page.getByRole('button', { name: /討伐被動/ });
  const pick = (name: string) => page.getByRole('dialog').getByRole('button', { name: new RegExp(name) });
  const equip = async (name: string) => {
    await press(slot);
    await press(pick(name));
    await expect(page.getByRole('dialog')).toBeHidden();
  };
  const seat = (n: number) => press(page.locator('[data-seat="' + (n - 1) + '"]'));
  const at = (selector: string) => page.frameLocator('iframe').locator(selector);
  const play = (selector: string) => press(at(selector));
  const idle = () => expect(at('#training')).toBeEnabled();
  const pair = async (i: number, first: number) => {
    const cards = at('#lane' + i + ' .card');
    await press(cards.nth(first));
    await press(cards.nth(first + 1));
    await idle();
  };
  const launch = async () => {
    await press(page.locator('[data-go="start"]'));
    await play('#skipCast');
    await idle();
  };
  return { press, slot, pick, equip, seat, at, play, pair, idle, launch };
}

test('舊三勝免鍛造裝備堅硬甲殼，切角、同角換席、卸下與重開各自保存', async ({ page }, info) => {
  const { press, slot, pick, equip, seat } = controls(page, info.project.use.hasTouch);
  await loadPort(page, 3, 2);
  await expect(slot).toContainText('未裝備');
  await slot.press('Enter');
  await expect(pick('月光追擊')).toBeDisabled();
  await expect(pick('月光追擊')).toContainText('再勝 1 次解鎖');
  await expect(pick('堅硬甲殼')).toContainText('框外');
  await press(pick('堅硬甲殼'));
  await expect(slot).toContainText('堅硬甲殼');
  await expect(page.locator('#worn')).toContainText('星岸旅劍');
  await expect(page.locator('#profile')).toContainText('引雷');
  await expect(page.locator('#profile')).toContainText('迅雷斬');
  await press(page.locator('[data-hero="homura"]'));
  await expect(slot).toContainText('未裝備');
  await press(page.locator('[data-hero="chidori"]'));
  await expect(slot).toContainText('堅硬甲殼');
  await press(page.locator('[data-n="4"]'));
  await seat(4);
  await expect(slot).toContainText('未裝備');
  await equip('堅硬甲殼');
  await page.reload();
  await expect(slot).toContainText('堅硬甲殼');
  await equip('卸下');
  await page.reload();
  await expect(slot).toContainText('未裝備');
  await seat(4);
  await expect(slot).toContainText('堅硬甲殼');
});

test('兩排甲殼各抵一次，重試還原波初次數，重新討伐能再次抵擋', async ({ page }, info) => {
  const { equip, seat, at, play, pair, idle, launch } = controls(page, info.project.use.hasTouch);
  await loadPort(page);
  await equip('堅硬甲殼');
  await seat(2);
  await equip('堅硬甲殼');
  await launch();
  const wave = async (fresh: boolean) => {
    // 全冰從左端配兩對，不合攏。剩 14 張，框外 8 張。
    for (const i of [0, 1]) {
      await pair(i, 0);
      await pair(i, 0);
      await expect(at('#lane' + i + ' .accept')).toHaveText(fresh ? '承受 6' : '承受 8');
      await play('#lane' + i + ' .accept');
      await idle();
    }
    await expect(at('#advance')).toBeVisible();
    await expect(at('.hearts')).toHaveText(Array(2).fill(fresh ? '♥ 6' : '♥ 0'));
    await play('#book');
    await expect(at('#report')).toContainText(fresh ? '堅硬甲殼抵擋 2 點' : '堅硬甲殼已使用');
    await play('#guidebook button');
  };
  await wave(true);
  await play('#retry');
  await wave(true);
  await play('#advance');
  await play('#skipCast');
  await idle();
  await wave(false);
  await play('#retry');
  await wave(false);
  await play('#advance');
  await launch();
  await wave(true);
});

test('月光追擊只在實際追擊時追加 3 點，巨蟹火抗不減少固定傷害', async ({ page }, info) => {
  const { equip, seat, at, play, pair, idle, launch } = controls(page, info.project.use.hasTouch);
  await loadPort(page, 0, 3, [...Array(12).fill(0), ...Array(6).fill(1)]);
  await equip('月光追擊');
  await seat(2);
  await equip('月光追擊');
  await launch();
  await play('#book');
  await play('#autoFollow');
  await play('#guidebook button');
  await pair(0, 1);
  await play('#lane0 .accept');
  await idle();
  // 22 火傷打 16，追擊 12 火傷打 9，再加固定 3。
  const maximum = formHP(0, 2, 'crab');
  await expect(at('#dh')).toHaveText(`${maximum - 28} / ${maximum}`);
  await pair(1, 1);
  await play('#lane1 .continue');
  await pair(1, 0);
  await expect(at('#advance')).toBeVisible();
  await expect(at('#dh')).toHaveText(`${maximum - 46} / ${maximum}`); // 2P 只追加兩張冰牌 2 點。
  await play('#book');
  await expect(at('#report')).toContainText('追擊 12 點（含月光追擊 ＋3 點）');
  await expect(at('#report .recap')).toHaveText([/1P.*28 點/, /2P.*18 點/]);
  await play('#autoFollow');
  await play('#guidebook button');
  await play('#retry');
  await pair(0, 1);
  await pair(1, 1);
  await expect(at('#advance')).toBeVisible();
  await expect(at('#dh')).toHaveText(`${maximum - 56} / ${maximum}`); // 兩排各 28 點。
});

for (const [boss, name] of [['crab', '堅硬甲殼'], ['dragon', '月光追擊']] as const) {
  test('實際打贏第三場就能裝備' + name + '，不必鍛造或重開', async ({ page }, info) => {
    const { press, slot, pick, equip, at, play, pair, idle, launch } = controls(page, info.project.use.hasTouch);
    await loadPort(page, 2, 2);
    await press(page.locator('.bossCard[data-kind="' + boss + '"]'));
    await press(slot);
    await expect(pick(name)).toBeDisabled();
    await press(pick('返回'));
    await launch();
    // 雙千鳥持旅劍，全冰依次清掉四波，這場不需要被動。
    for (let wave = 1; wave <= 4; wave++) {
      await pair(0, 1);
      if (wave < 4) await pair(1, 1);
      await play('#advance');
      if (wave < 4) {
        await play('#skipCast');
        await idle();
      }
    }
    await expect(page.locator('.recap')).toContainText(name + ' 已解鎖');
    await press(page.locator('#quests'));
    await equip(name);
    await expect(page.locator('#worn')).toContainText('星岸旅劍');
    await page.reload();
    await expect(slot).toContainText(name);
  });
}
