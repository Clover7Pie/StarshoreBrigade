// 瀏覽器測試共用：標題的主要按鈕，和玩家的存檔。
import type { Page } from '@playwright/test';
import { runnerImport } from 'vite';

// 遊戲程式用到 Vite 才有的 import.meta.glob，測試程式不能直接匯入，交給 Vite 載。
// Vite 載的時候會把 NODE_ENV 改成 development，不還原的話，之後測試自己建置的網站會變成開發版（沒有離線功能）。
const mode = process.env.NODE_ENV;
const { module: { restoreCampaign } } = await runnerImport<typeof import('../../src/game/campaign/save')>('./src/game/campaign/save.ts', { configFile: false, logLevel: 'error' });
if (mode === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = mode;

/** 標題的主要按鈕。新玩家是「開始冒險」，有進度的玩家是「繼續冒險」，一律從這裡找。 */
export const startButton = (page: Page) => page.getByRole('button', { name: /^(開始|繼續)冒險$/ });

/**
 * 一份完整的存檔，只寫這個測試在意的欄位，其餘補預設。在測試這邊先算好，再當參數傳進頁面。
 * 直接寫缺欄位的存檔，遊戲會當成壞掉的進度，在標題跳出說明蓋住按鈕。
 */
export const whole = (save: object) => JSON.stringify(restoreCampaign({ version: 26, ...save }));
