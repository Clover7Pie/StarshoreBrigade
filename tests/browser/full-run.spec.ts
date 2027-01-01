import type { Page } from '@playwright/test';
import type { BossId } from '../../src/hunt/roster';
import type { BattleWindow } from './battle-hand';
import { atPort, begin, carry, homeward, onField, sail, saved, story, win } from './full-run';
import { gist, reached, roads } from './full-run-saves';
import { arrived, expect, test } from './shell-site';

// 全新存檔從標題打到結局、製作名單和放晴的港口。一次走完太久，照章節拆開：
// 每一段從「上一段應該留下的存檔」開始，結束時再確認真的留下同一份，接起來就是一整趟。
// 第二、三章各走兩種順序。戰鬥打得快（首領一滴血），其他都按真的按鈕。
test.describe.configure({ timeout: 300_000, mode: 'parallel' });
// 按不到就早點失敗，不要耗到整條逾時。
test.use({ actionTimeout: 45_000 });
const left = async (page: Page) => gist(await saved(page));
const chapter = (page: Page) => page.locator('.port-chapter b');
const foe = (page: Page) => page.getByRole('button', { name: /^出發討伐/ });
/** 出發、看戰前對話、打贏，停在結算。 */
async function hunt(page: Page, boss: BossId, way: 'port' | 'map' | 'team', arrange?: (page: Page) => Promise<void>) {
  await sail(page, boss, way, undefined, arrange);
  await story(page, 'before-' + boss, 'skip');
  return win(page, boss);
}
const home = async (page: Page, join = true) => { await page.locator('.results [data-act=home]').click(); return homeward(page, { join }); };

test('序章、教學戰、雪乃加入，召喚到一半重新整理接得回來', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '各段只在一種尺寸跑一次');
  await begin(page, site, '開始冒險');
  // 序章一句一句看，之後都略過。
  expect(await story(page, 'prologue', 'read')).toContain('星岸破魔團！');
  await story(page, 'before-crab', 'skip');
  expect(await win(page, 'crab')).toEqual(['chidori', 'homura']);
  // 素材剛好夠打造，主按鈕直接帶去工坊；中間照樣先演完戰後對話和夥伴加入。
  await expect(page.locator('.results-main')).toHaveText('去鍛造');
  await page.locator('.results-main').click();
  await story(page, 'after-crab', 'skip');
  await arrived(page, 'summon');
  // 召喚演到一半重新整理：這件事還沒播完，下次從標題進來要接著演，不會漏掉雪乃。
  await begin(page, site);
  expect(await homeward(page)).toEqual(['summon', 'yukino', '夥伴加入！雪乃', '新的討伐！玄龜']);
  expect(await left(page)).toEqual(gist(reached(roads.crab)));
});

test('第一章：用第一戰的素材打造第一把劍，帶著新劍和雪乃打玄龜，夜月加入', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '各段只在一種尺寸跑一次');
  await carry(page, reached(roads.crab));
  await begin(page, site);
  await atPort(page);
  await page.getByRole('navigation', { name: '港口設施' }).getByRole('button', { name: /工坊/ }).click();
  await arrived(page, 'forge');
  await page.getByRole('button', { name: '打造', exact: true }).click();
  await page.getByRole('button', { name: '跳過打造演出' }).click();
  await expect(page.locator('.forge-result')).toHaveAttribute('data-armed', '');
  await page.locator('.forge-result').getByRole('button', { name: /裝備給千鳥/ }).click();
  await page.getByRole('button', { name: '回港口' }).first().click();
  await atPort(page);
  await expect(foe(page)).toHaveAccessibleName('出發討伐，蒼岩玄龜');
  // 新夥伴和新劍都真的上場。
  expect(await hunt(page, 'stone', 'port')).toEqual(['chidori+crab', 'homura', 'yukino']);
  expect(await home(page)).toEqual(['after-stone', 'summon', 'yozuki', '夥伴加入！夜月', '新的討伐！巨鹿']);
  expect(await left(page)).toEqual(gist(reached(roads.stone)));
  const save = await saved(page);
  expect([save.crab.owned, save.loadouts[0]!.chidori!.weapon]).toEqual([true, 'crab']);
});

test('第一章：四個人、帶著新劍從地圖出發打巨鹿，打完進第二章', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '各段只在一種尺寸跑一次');
  // 劍在上一段已經裝備好。
  await carry(page, { ...reached(roads.stone), crab: { seen: true, wins: 1, owned: true }, loadouts: [{ chidori: { weapon: 'crab' } }] });
  await begin(page, site);
  expect(await hunt(page, 'forest', 'map')).toEqual(['chidori+crab', 'homura', 'yukino', 'yozuki']);
  expect(await home(page)).toEqual(['after-forest', 'chapter-2', '新的討伐！炎蜥、九尾狐、帝蠍']);
  await expect(chapter(page)).toContainText('第二章');
  expect(await left(page)).toEqual(gist(reached(roads.one)));
});

test('第二章照港口的順序：炎蜥', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '各段只在一種尺寸跑一次');
  await carry(page, reached(roads.one));
  await begin(page, site);
  await hunt(page, 'lava', 'port');
  expect(await home(page)).toEqual(['after-lava']);
  expect(await left(page)).toEqual(gist(reached(roads.lava)));
});

test('第二章照港口的順序：九尾狐打到一半重新整理，從同一波接著打', async ({ page, site, isMobile }) => {
  // 要真的打過一波，比別段久：用小畫面、減少動態跑。
  test.skip(!isMobile, '各段只在一種尺寸跑一次');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await carry(page, reached(roads.lava));
  await begin(page, site);
  await sail(page, 'frost', 'port'); await story(page, 'before-frost', 'skip'); await onField(page, 'frost');
  // 全部交給電腦打過第一波，再把網頁關掉重開。
  const wave = () => page.evaluate(() => (window as unknown as BattleWindow).battle.session.shown.wave);
  await page.evaluate(() => {
    const { session } = (window as unknown as BattleWindow).battle;
    session.speed = 4; session.command({ kind: 'delegate', seat: 0 });
    const timer = setInterval(() => { if (session.shown.wave > 1) return clearInterval(timer); for (const kind of ['keep-aid', 'next']) if (session.battle.refusal({ kind } as never) === null) session.command({ kind }); }, 60);
  });
  await expect.poll(wave, { timeout: 90_000 }).toBe(2);
  await expect.poll(async () => (await saved(page)).interrupted?.wave).toBe(2);
  await begin(page, site); await atPort(page);
  await expect(page.getByRole('dialog')).toContainText('打到第 2 波');
  await page.getByRole('button', { name: '繼續討伐' }).click();
  await onField(page, 'frost');
  expect(await wave()).toBe(2);
  await win(page, 'frost');
  expect(await home(page)).toEqual(['after-frost']);
  expect(await left(page)).toEqual(gist(reached(roads.frost)));
});

test('第二章照港口的順序：帝蠍，打完進第三章', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '各段只在一種尺寸跑一次');
  await carry(page, reached(roads.frost));
  await begin(page, site);
  await hunt(page, 'sand', 'port');
  expect(await home(page)).toEqual(['after-sand', 'chapter-3', '新的討伐！天鵬、蛛后']);
  await expect(chapter(page)).toContainText('第三章');
  expect(await left(page)).toEqual(gist(reached(roads.two)));
});

const trio = ['yozuki', 'homura', 'yukino'];
test('第二章反過來走：帝蠍、炎蜥，從地圖挑、在編成換隊伍', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '各段只在一種尺寸跑一次');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await carry(page, reached(roads.one));
  await begin(page, site);
  // 換成夜月當隊長、三人出戰，打完還是這一隊。
  expect(await hunt(page, 'sand', 'team', async page => {
    await page.locator('[data-body="0"]').click();
    await page.locator('[data-spot="3"]').getByRole('button', { name: /換位置/ }).click();
    await page.getByRole('button', { name: '3 人出戰' }).click();
  })).toEqual(trio);
  expect(await home(page)).toEqual(['after-sand']);
  await expect(chapter(page)).toContainText('第二章');
  expect(await hunt(page, 'lava', 'map')).toEqual(trio);
  expect(await home(page)).toEqual(['after-lava']);
  expect(await left(page)).toEqual({ ...gist(reached(roads.lavaOther)), crew: trio });
});

test('第二章反過來走：最後打九尾狐，還是同一隊，打完進第三章', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '各段只在一種尺寸跑一次');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await carry(page, { ...reached(roads.lavaOther), team: 3, party: [...trio, 'chidori'] });
  await begin(page, site);
  expect(await hunt(page, 'frost', 'map')).toEqual(trio);
  expect(await home(page)).toEqual(['after-frost', 'chapter-3', '新的討伐！天鵬、蛛后']);
  expect(await left(page)).toEqual({ ...gist(reached(roads.twoOther)), crew: trio });
});

test('第三章照港口的順序：天鵬', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '各段只在一種尺寸跑一次');
  await carry(page, reached(roads.two));
  await begin(page, site);
  await hunt(page, 'thunder', 'port'); expect(await home(page)).toEqual(['after-thunder']);
  expect(await left(page)).toEqual(gist(reached(roads.thunder)));
});

test('第三章照港口的順序：蛛后，打完白龍出現', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '各段只在一種尺寸跑一次');
  await carry(page, reached(roads.thunder));
  await begin(page, site);
  await hunt(page, 'silk', 'port'); expect(await home(page)).toEqual(['after-silk', '新的討伐！白龍']);
  expect(await left(page)).toEqual(gist(reached(roads.silk)));
});

test('第三章照港口的順序：白龍，打完魔狼出現', async ({ page, site, isMobile }) => {
  test.skip(isMobile, '各段只在一種尺寸跑一次');
  await carry(page, reached(roads.silk));
  await begin(page, site);
  await hunt(page, 'dragon', 'port'); expect(await home(page)).toEqual(['after-dragon', '新的討伐！魔狼']);
  expect(await left(page)).toEqual(gist(reached(roads.three)));
});

test('第三章先打蛛后、再打天鵬，打完白龍出現', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '各段只在一種尺寸跑一次');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await carry(page, reached(roads.twoOther));
  await begin(page, site);
  await hunt(page, 'silk', 'map'); expect(await home(page)).toEqual(['after-silk']);
  await hunt(page, 'thunder', 'map'); expect(await home(page)).toEqual(['after-thunder', '新的討伐！白龍']);
  expect(await left(page)).toEqual(gist(reached(roads.thunderOther)));
});

test('第三章另一種順序：白龍，從編成出發，打完魔狼出現', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '各段只在一種尺寸跑一次');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await carry(page, reached(roads.thunderOther));
  await begin(page, site);
  await hunt(page, 'dragon', 'team'); expect(await home(page)).toEqual(['after-dragon', '新的討伐！魔狼']);
  expect(await left(page)).toEqual(gist(reached(roads.dragonOther)));
});

test('打贏魔狼，看完結局、製作名單，回到放晴的港口，再出戰', async ({ page, site, isMobile }) => {
  test.skip(!isMobile, '各段只在一種尺寸跑一次');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await carry(page, reached(roads.dragonOther));
  await begin(page, site);
  await hunt(page, 'eclipse', 'port');
  expect(await home(page)).toEqual(['after-eclipse', 'ending', 'credits']);
  await expect(chapter(page)).toContainText('自由討伐');
  expect(await left(page)).toEqual(gist(reached(roads.all)));
  // 重新整理之後不再演一次，直接可以再出戰。
  await begin(page, site);
  expect(await homeward(page)).toEqual([]);
  await foe(page).click();
  await arrived(page, 'battle');
});
