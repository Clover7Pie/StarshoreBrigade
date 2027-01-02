import { serveSite } from './site-build';
import { patientTest } from './drawing';
import { test as shell } from './shell-site';

export { arrived, expect, stats } from './shell-site';

/** 含角色檢視頁的建置。和其他測試用的站分開，才能同時確認一般建置裡沒有這一頁。 */
export const test = patientTest(shell.extend<{}, { site: string }>({
  site: [async ({}, use) => serveSite('puppet', use), { scope: 'worker', timeout: 60_000 }],
}));
