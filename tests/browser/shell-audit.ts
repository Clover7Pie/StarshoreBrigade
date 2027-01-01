import { expect, type Page } from '@playwright/test';
import { type AuditOptions, auditContrast, auditScreen } from '../../src/game/ui/audit';

/**
 * 每個畫面共用的檢查：按鈕至少 44×44、文字至少 14px、內容不超出畫面、按鈕沒被蓋住。
 * 等進場動畫停下來再量，慢的機器也不會誤報。
 */
export async function expectTidy(page: Page, options: AuditOptions = {}) {
  await expect.poll(() => page.evaluate(auditScreen, options), { message: '畫面檢查', timeout: 10_000 }).toEqual([]);
}

/** 每段字和實際底色的對比都夠。單元測試 contrast.test.ts 查寫在 CSS 裡的組合，這裡查畫面上真的疊出來的樣子。 */
export async function expectReadable(page: Page, options: Parameters<typeof auditContrast>[0] = {}) {
  await expect.poll(() => page.evaluate(auditContrast, options), { message: '文字對比', timeout: 10_000 }).toEqual([]);
}

/** 做完 `act` 之後，這個東西出現起連續 20 格各畫在哪裡。只閃一格的位置也量得到。 */
export async function sampled(page: Page, selector: string, act: () => Promise<unknown>) {
  const run = await page.evaluateHandle(selector => {
    const boxes: { left: number; top: number; right: number; bottom: number }[] = [];
    const look = () => {
      const el = document.querySelector<HTMLElement>(selector);
      if (el && !el.hidden) { const { left, top, right, bottom } = el.getBoundingClientRect(); boxes.push({ left, top, right, bottom }); }
      if (boxes.length < 20) requestAnimationFrame(look);
    };
    look();
    return boxes;
  }, selector);
  await act();
  await expect.poll(() => run.evaluate(boxes => boxes.length), { timeout: 30_000 }).toBe(20);
  return run.jsonValue();
}
