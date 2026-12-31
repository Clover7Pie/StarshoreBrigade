import { defineConfig } from 'vitest/config';

// Vite 的畫面入口在 .preview，規則測試則從專案根目錄執行。
export default defineConfig({
  // 整場代打和逐格動作的測試很吃運算，慢的電腦要 9 秒以上；預設的 5 秒會誤判。
  test: { include: ['tests/unit/**/*.test.{ts,mjs}'], silent: false, testTimeout: 30_000 },
});
