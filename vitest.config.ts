import { defineConfig } from 'vitest/config';

// Vite 的畫面入口在 .preview，規則測試則從專案根目錄執行。
export default defineConfig({
  test: { include: ['tests/unit/**/*.test.{ts,mjs}'], silent: false },
});
