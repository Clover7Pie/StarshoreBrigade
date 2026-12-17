import { expect, type Page } from '@playwright/test';
import { test } from './site';
import { attackPath } from '../../src/hunt/attack-path';

test.use({ reducedMotion: 'reduce' });

async function setup(page: Page, hands: number[][]) {
  const team = hands.length;
  const deck = Array<number>(team * 30).fill(0);
  const { dest } = attackPath({id: 'pincer', size: 18, baseSize: 18, bonus: 0}, team, deck.length);
  dest.forEach((slots, i) => slots.forEach((slot, j) => deck[slot] = hands[i][j]));
  await page.addInitScript(({deck, team}) => {
    if (parent === window) {
      if (!localStorage.getItem('starshore.hunt.port.21')) {
        localStorage.setItem('starshore.hunt.port.21', JSON.stringify({
          crab: {owned: true}, dragon: {owned: true}, manual:'234'.slice(0, team-1), team,
          party: ['homura','homura','homura','homura'], wear:'crab'
        }));
      }
    } else {
      Object.defineProperty(crypto, 'getRandomValues', {value: (bytes: Uint8Array) => {
        if (bytes.length === deck.length) bytes.set(deck);
        else bytes.fill(0);
        return bytes;
      }});
    }
  }, { deck, team });
  await page.goto('/');
}

function controls(page: Page, touch = false) {
  const press = (selector:string) => touch ? page.locator(selector).tap() : page.locator(selector).click();
  const choose = (i:number) => press('[data-seat="' + i + '"]');
  const equip = async (id:string) => {
    await press('#worn');
    await press('[data-go="preview"][data-kind="' + id + '"]');
    await press('[data-go="wear"]');
    await press('#quests');
  };
  const battle = page.frameLocator('iframe');
  const launch = async () => {
    await press('[data-go="start"]');
    await battle.locator('#skipCast').click();
    await expect(battle.locator('#training')).toBeEnabled();
  };
  return { choose, equip, press, launch, battle };
}

const hand = Array.from({length:18}, (_, i) => i%4);

test('選中席位可獨立配劍，換角、縮編與重開不覆蓋其他裝備', async ({page}, info) => {
  const {choose, equip, press} = controls(page, info.project.use.hasTouch);
  await setup(page, [hand, hand, hand, hand]);
  const worn = page.locator('#worn');
  await expect(worn).toContainText('赤潮劍');
  await choose(3);
  await expect(worn).toContainText('4P');
  await expect(worn).toContainText('星岸旅劍');
  await equip('dragon');
  await expect(worn).toContainText('月華劍');
  await press('[data-hero="yukino"]');
  await expect(worn).toContainText('星岸旅劍');
  await equip('crab');
  await press('[data-n="2"]');
  await page.reload();
  await expect(worn).toContainText('赤潮劍');
  await choose(1);
  await expect(worn).toContainText('星岸旅劍');
  await press('[data-n="4"]');
  await choose(3);
  await expect(worn).toContainText('赤潮劍');
  await press('[data-hero="homura"]');
  await expect(worn).toContainText('月華劍');
});

test('異劍席位同時起手，劍技只在各排第一對生效', async ({page}, info) => {
  const {choose, equip, launch, battle} = controls(page, info.project.use.hasTouch);
  await setup(page,[hand,hand,hand,hand]);
  await choose(1);
  await equip('dragon');
  await choose(3);
  await equip('crab');
  await launch();
  const lane = (n:number) => battle.locator('#lane'+n);
  const cards = (n:number) => lane(n).locator('.card');
  await expect(battle.locator('.message')).toHaveText([/赤潮劍/,/月華劍/,/星岸旅劍/,/赤潮劍/]);
  for (const n of [0,1,2,3]) await cards(n).first().click();
  await expect(cards(0).nth(1)).toHaveClass(/swordLink/);
  await expect(cards(1).nth(1)).not.toHaveClass(/swordLink/);
  await expect(cards(1).nth(2)).toHaveAccessibleName(/穿月/);
  await expect(lane(2).locator('.swordLink')).toHaveCount(0);
  await expect(cards(3).nth(1)).toHaveAccessibleName(/並斬/);
  // 同一個畫面各排都已選牌，第二張接續送出。
  await battle.locator('#duo').evaluate(root => {
    [1,2,4,1].forEach((index,i) => root.querySelectorAll<HTMLElement>('#lane'+i+' .card')[index].click());
  });
  await expect(battle.locator('.pairs')).toHaveText(Array(4).fill('◆◇'));
  await expect(battle.locator('.active')).toHaveText([/13 \/ 20/,/13 \/ 20/,/14 \/ 20/,/13 \/ 20/]);
  await expect(battle.locator('#training')).toBeEnabled();
  await cards(1).first().click();
  await expect(lane(1).locator('.swordLink')).toHaveCount(0);
  await battle.locator('#book').click();
  await expect(battle.locator('#weaponRule')).toContainText('2P 月華劍');
  await expect(battle.locator('#weaponRule')).toContainText('4P 赤潮劍');
});

test('四人共用赤潮劍，2P 交給電腦能以並斬開出九連，回港配裝保留', async ({page}, info) => {
  const {choose, equip, press, launch, battle} = controls(page, info.project.use.hasTouch);
  const mirror = [1,2,3,0,1,2,3,0];
  const chain = [...mirror,2,3,...mirror.slice().reverse()];
  await setup(page,[hand,chain,hand,hand]);
  for (const i of [1,2,3]) {
    await choose(i);
    await equip('crab');
  }
  await launch();
  await expect(battle.locator('.message')).toHaveText(Array(4).fill(/赤潮劍/));
  const two = battle.locator('#lane1');
  await two.locator('.who').click();
  await expect(two.locator('.card')).toHaveCount(0);
  await expect(battle.locator('#training')).toBeEnabled();
  await two.locator('.who').click();
  await expect(two.locator('.who')).toContainText('手動');
  await expect(battle.locator('.pairs')).toHaveText(['◆◆','✓','◆◆','◆◆']);
  await expect(battle.locator('.active')).toHaveText([/12 \/ 20/,/16 \/ 20/,/12 \/ 20/,/12 \/ 20/]);
  await battle.locator('#book').click();
  await expect(battle.locator('#report')).toContainText('並斬・破浪斬');
  await battle.locator('#guidebook button').click();
  await battle.locator('#training').click();
  await battle.locator('#leave').click();
  await expect(page.locator('.recap')).toBeVisible();
  await press('#quests');
  await expect(page.locator('[data-seat]')).toHaveText(Array(4).fill(/赤潮劍/));
});
