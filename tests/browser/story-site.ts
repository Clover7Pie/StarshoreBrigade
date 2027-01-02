import { serveSite } from './site-build';
import { test as shell } from './shell-site';

export { arrived, expect, stats } from './shell-site';

/** 可以從網址直接看劇情的建置。和一般建置分開，才能同時確認一般建置裡沒有這個入口。 */
export const test = shell.extend<{}, { site: string }>({
  site: [async ({}, use) => serveSite('story', use), { scope: 'worker', timeout: 60_000 }],
});
