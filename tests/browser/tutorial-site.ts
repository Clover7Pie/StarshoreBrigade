import type { Page } from '@playwright/test';
import { arrived, expect } from './shell-site';
import { patientTest } from './drawing';
import { test as viewer } from './puppet-site';
import type { Beat } from '../../src/game/tutorial/lessons';

export { arrived, expect };
/** 含檢視頁的建置，和角色檢視頁用同一種。網址只留到 debug，後面自己接 lesson。 */
export const test = patientTest(viewer.extend<{ base: string }>({ base: async ({ site }, use) => use(site.replace(/&puppet=.*/, '')) }));

interface Guide { clock: number; cue: { line: { gesture: string } }; step(gap: number): void }
export type TutorialWindow = { coach: { guide: Guide; tutor: { finished: boolean; knows(lesson: string): boolean }; hear(cue: object): void }; battle: { session: { holding(why: string): boolean; hold(why: string): void; resume(why: string): void; speed: number }; hand: { picker: { pick: number | null } } } };

/** 打開檢視頁，等那一則出現。 */
export async function lesson(page: Page, base: string, beat: Beat) {
  await page.goto(`${base}&lesson=${beat}`);
  await page.waitForSelector(`.battle[data-lesson="${beat}"]`, { timeout: 60_000 });
}
/** 停在按下去的那一刻，位置才量得準。還是每格重新量，只是手指不動。 */
export const press = (page: Page) => page.evaluate(() => {
  const { guide } = (window as unknown as TutorialWindow).coach, step = guide.step.bind(guide);
  guide.clock = ({ tap: 520, double: 430, pair: 460, point: 550 } as Record<string, number>)[guide.cue.line.gesture] ?? 0;
  guide.step = () => step(0);
  step(0);
});

/** 指尖、對話、略過，以及不能蓋到的東西現在在哪。 */
export const layout = (page: Page) => page.evaluate(() => {
  const box = (item: Element) => { const { left: x, top: y, width: w, height: h } = item.getBoundingClientRect(); return { x, y, w, h }; };
  const all = (selector: string) => [...document.querySelectorAll(selector)].map(box).filter(({ w, h }) => w && h), one = (selector: string) => all(selector)[0]!;
  const finger = document.querySelector<HTMLElement>('.coach-finger')!;
  return {
    tip: finger.hidden || finger.style.visibility ? null : { x: finger.getBoundingClientRect().left, y: finger.getBoundingClientRect().top },
    say: one('.coach-say .note'), face: one('.coach-face'), skip: all('.coach-skip')[0] ?? null, hand: all('.coach-hand')[0] ?? null,
    links: all('.hc .link'), cards: all('.hand:not([hidden]) .hc'), guard: one('.rail .guard'), buttons: all('.acts .medal, .tools button, .mate-card'),
    screen: { x: 0, y: 0, w: innerWidth, h: innerHeight },
  };
});
type Box = Awaited<ReturnType<typeof layout>>['say'];
export const overlaps = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
export const boxOf = (page: Page, selector: string) => page.locator(selector).first().evaluate(item => { const { left: x, top: y, width: w, height: h } = item.getBoundingClientRect(); return { x, y, w, h }; });
/** 點離框多遠，在裡面是 0。 */
export const distance = ({ x, y }: { x: number; y: number }, box: Box) => Math.hypot(Math.max(box.x - x, 0, x - box.x - box.w), Math.max(box.y - y, 0, y - box.y - box.h));
