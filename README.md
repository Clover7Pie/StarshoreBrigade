# 星岸破魔團　Starshore Brigade

**免安裝的 3D 網頁合作狩獵 RPG　·　電腦／手機橫向　·　滑鼠與觸控　·　1～4 人　·　單場目標 5～10 分鐘**

玩家選擇付款牌，角色依序使出輕、中、重攻擊。手上越多牌，選擇越多，卻也越難接住王下一招。這場要搶時間、堆護甲，還是把好牌留下來打重擊？

**[開啟 GitHub Pages 試玩頁](https://clover7pie.github.io/StarshoreBrigade/)**　電腦和手機皆可試出招。橫向寬螢幕支援 WebGL 2 時會顯示 3D 燈塔，其他情況保留海岸插圖。完整 3D 戰鬥和多人服務尚未實作。Prototype 0.1 的目標是紅髮女劍士對月冠白龍的一場完整單人戰鬥。

## 先試選牌

用瀏覽器直接開啟 [出招操作示意](docs/payment.html)，同時保留旁邊的 `checks/payment.js`。選「破浪斬」，點冰、火、火。數值列會變成攻擊 9、盾 1、耗時 7，招式名稱發光。可以點費用格退牌，或點名稱出招。「放滿費用直接出招」預設關閉。這頁只預覽付款操作。

## 文件入口

| 需要的資訊 | 文件 |
|---|---|
| 一次閱讀整份企劃 | [星岸破魔團網頁版合本](StarshoreBrigade.md) |
| 玩法、操作、女劍士、月冠白龍、養成與合作 | [01　狩獵、戰鬥與操作](docs/01-game.md) |
| Three.js／Babylon.js／PlayCanvas／Godot Web 比較、VS Code、3D 賽璐璐與手機效能 | [02　技術選型與工作流程](docs/02-tools.md) |
| 0.1 範圍、開發階段、戰報、瀏覽器 P2P、移轉與獨立伺服器 | [03　開發順序、連線與驗收](docs/03-development.md) |
| 火電 19 步、冰牌護甲、翼掃首擊與介面驗收 | [04　開局、付款與重播驗收](docs/04-replay.md) |

## 開發與發布

本機與私有庫 CI 使用 Node.js 26。第一次在根目錄執行下列指令，安裝鎖檔指定的套件和測試用 Chromium，然後驗收建置版。Windows PowerShell 可用 `npm.cmd` 和 `npx.cmd`。

```sh
npm ci
npx playwright install --only-shell chromium
npm run test:all
```

| 指令 | 用途 |
|---|---|
| `npm run dev` | 啟動 Vite 本機開發站 |
| `npm test` | 驗算火電 19 步、白龍首擊、合本同步及 Vitest 付款測試 |
| `npm run build` | 檢查型別、建置、核對公開檔名及模擬出招操作 |
| `npm run test:browser` | 在目前的建置版執行 Playwright 桌面滑鼠與橫向觸控模擬 |
| `npm run test:all` | 依序執行 `npm test`、`npm run build`、`npm run test:browser` |
| `npm run preview` | 本機預覽上次建置的 `dist/` |
| `npm run deploy` | 執行測試與建置，使用已登入的 GitHub CLI 將產物推到公開庫，觸發 Pages 發布 |

[私有開發庫](https://github.com/Clover7Pie/StarshoreBrigade-Dev) 的一般 `git push` 只更新開發資料。發布時，腳本以獨立的 Git 歷史更新[公開庫](https://github.com/Clover7Pie/StarshoreBrigade)，僅提交首頁、兩個打包模組、第三方授權與 `.nojekyll`。在[部署紀錄](https://github.com/Clover7Pie/StarshoreBrigade/actions)查看結果。新增網站資產時，須同步更新 `scripts/check-pages.mjs` 的檔案清單。

## M0 單招示意驗收

基準標籤 `m0-planning-baseline` 指向首次提交 `659500f`。在新的目錄以 `git worktree add --detach ../StarshoreBrigade-baseline m0-planning-baseline` 可獨立檢視原始企劃、示意、歷史測例與兩張概念圖。

私有庫的功能分支推送與合併請求會分步檢查型別、參考驗算、Vitest、建置、公開清單與模擬操作、真實瀏覽器。任何一步失敗都會使整體失敗。驗收流程只有讀取權限，不執行發布。

單獨重跑時，可先執行 `npm run typecheck` 及 `npm run test:unit -- tests/unit/payment.test.mjs`。修改示意或網頁程式後先執行 `npm run build`，再用 `npm run test:browser -- tests/browser/payment.spec.ts`。測試會自行啟閉臨時預覽站。

首輪以 Windows 的 Chromium Headless Shell 160.0.8195.19 執行。桌面滑鼠為 1280 × 720，橫向觸控模擬為 844 × 390。冰火火顯示攻 9、盾 1、時 7，退回第二格降為攻 7、盾 1、時 6。補滿後點招式名，確認已出招且不能再次送出。Vitest 另驗證第二次確認會被拒絕。未測實體手機、其他瀏覽器、3D 畫質或正式戰鬥與戰報。

## 在 VS Code 驗算

以 VS Code 開啟這一層。Markdown 預覽按 `Ctrl+Shift+V`。安裝 Node.js 的開發環境可執行「星岸｜驗算網頁版規格」或下列指令，無須先安裝套件。

```sh
node docs/checks/check_openings.mjs
node docs/checks/build_book.mjs --check
```

四份 `docs/0*.md` 為來源。更新後執行 `node docs/checks/build_book.mjs` 重建合本，再執行上述兩項檢查。歷史驗算封存在 `docs/checks/legacy/`，不影響網頁版流程。

## 首場美術基準

同一位紅髮女劍士、海岸城鎮和柔和賽璐璐光影。待機看髮束、圍巾和呼吸，戰鬥看輪廓、劍光與命中點。下圖只供構圖和氣氛參考，手牌、生命、費用格與確認方式以第 01 章為準。

![三人討伐月冠白龍的戰鬥概念圖](docs/art/hunt.png)

![紅髮女劍士在海岸倚劍小憩的待機概念圖](docs/art/lobby.png)
