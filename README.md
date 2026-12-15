# 星岸破魔團　Starshore Brigade

**網頁合作狩獵 RPG　·　電腦／手機橫向　·　滑鼠、鍵盤與觸控　·　2～4 人同機或電腦隊友**

## 星岸港與公會討伐

安裝下方的開發套件後，執行 `npm run dev`，開啟終端機列出的網址。也能用 `npm run build:offline` 產生可直接開啟的 `.preview/22-星岸港（公會討伐與武器工坊）.html`。網站與離線檔共用 `src/hunt/` 原始碼。瀏覽器依網址保存進度，離線檔與開發站的存檔可能分開。[公開試玩頁](https://clover7pie.github.io/StarshoreBrigade/)以最近一次發布的版本為準。

1. 在「討伐委託」選潮甲巨蟹或月冠白龍。選好人數後出發，一人玩可以讓電腦操控其他隊員。全員手動時共用一台裝置，目前沒有跨裝置連線。
2. 點兩張同色牌或從一張拖到另一張。牌列合攏時，剛接上的同色牌會一起消掉。每排每波可配兩對，第二對的雷牌可以配任意牌。第幾連，每張就打幾點。全隊收招時，防禦框外每張扣 1 血。
3. 前三階只有火、冰、雷、暗。第四階出招才會出現潮牌或星牌。跨過血線後還可以繼續出招，在首領下一次出手前擊倒牠，就能跳過第四階。
4. 用討伐取得的 3 份素材與 1 顆核心鍛造武器。1P 每波第一對可用赤潮劍配相鄰異色，或用月華劍配隔一張的異色。進入「武器工坊 → 同牌試劍」可以先試用三把劍。
5. 回港結算按「實戰試劍」，重試 1P 這場連消最多的第一對。同連數取傷害較高的起手。金框標出原來選的兩張，按「提示一對」才會顯示建議解。只計起手與連消，追擊和技能另計。上場手牌保留到下一場討伐或重新整理。

## 舊版 M0 單人戰鬥與戰報

開發站的 `/classic.html` 保留月冠白龍單人戰鬥。先選一張牌，點發光的「迅斬」，再試凝氣或等待。右側戰報會顯示付款、移動、實收、溢出與實扣。王的手牌由左向右支付，付不起時才改為凝氣。點「重新開局」會清空本局戰報並重新發牌。

白龍使用的牌可能造成灼燒、凍結、麻痺、詛咒或暈眩。戰報會列出每種異常的機率、判定結果與重複加抽數。長按手牌可查看代價。先放入「淨化」就能同招支付暈眩牌，撤回淨化會退回失去資格的牌。玩家有兩次復活，第三次倒下即敗北。

白龍存活且首次降至 45、30、15 血或更低時，每跨一道門檻退後一格，換招後暫停交戰。依序選擇本場被動或消耗型特殊牌。全場共用一次重抽，特殊牌可超額持有、疊加支付，復活保留未用的特殊牌。擊倒白龍立即勝利。

舊版以海岸插圖呈現戰鬥，3D 燈塔保留在「單招練習」。**離開戰鬥頁或重新開局前，先按戰報區的「匯出」保存 JSON。** 第一刀打完就能保存。頁面載入後可離線「匯入」，核對成功即開啟唯讀回放。匯入無法接續出招，也不會覆蓋正在打的這一局。

點「回看」直接看本局紀錄。可拖曳時間軸、逐步前後移動、暫停、切換 0.5～4 倍速，或看「統計」。按「重算核對」可再用原始指令驗算。點「返回戰鬥」會保留未確認的費用格和待選強化。

## 先試選牌

用瀏覽器直接開啟 [出招操作示意](docs/payment.html)，同時保留旁邊的 `checks/payment.js`。選「破浪斬」，點冰、火、火。數值列會變成攻擊 9、盾 1、耗時 7，招式名稱發光。可以點費用格退牌，或點名稱出招。「放滿費用直接出招」預設關閉。這頁只預覽付款操作。

## 原企劃與 M0 文件入口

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
| `npm run build:offline` | 產生可直接開啟的星岸港連消版，含插圖、試劍及討伐戰 |
| `npm test` | 執行連消與劍技規則測試、原企劃的火電 19 步、白龍首擊、合本同步及 M0 戰鬥與付款測試 |
| `npm run test:first` | 重跑 60 血勝敗兩場，產生可匯入的 `reports/m0/victory.json` 和 `reports/m0/defeat.json` |
| `npm run build` | 檢查型別、建置、核對公開檔名及模擬出招操作 |
| `npm run test:browser` | 在目前的建置版執行 Playwright 桌面滑鼠與橫向觸控模擬 |
| `npm run test:all` | 依序執行 `npm test`、`npm run build`、`npm run test:browser` |
| `npm run preview` | 本機預覽上次建置的 `dist/` |
| `npm run deploy` | 執行測試與建置，使用已登入的 GitHub CLI 將產物推到公開庫，觸發 Pages 發布 |

[私有開發庫](https://github.com/Clover7Pie/StarshoreBrigade-Dev) 與[公開庫](https://github.com/Clover7Pie/StarshoreBrigade) 分開管理。發布時，腳本以獨立的 Git 歷史更新公開庫，僅提交港口、討伐、舊版單人戰鬥和練習頁面、打包後的程式與樣式、港口插圖、第三方授權及 `.nojekyll`。在[部署紀錄](https://github.com/Clover7Pie/StarshoreBrigade/actions)查看結果。新增網站資產時，須同步更新 `scripts/check-pages.mjs` 的檔案清單。

## M0 單人戰鬥驗收

從 `src/session/local.ts` 的 `createBattle` 建立戰鬥，使用 `read()` 取得副本、`payable(卡號陣列)` 檢查可付款牌、`preview(卡號陣列)` 試算、`submit(指令)` 裁決、`events(上次序號)` 讀取後續事件。強化待選時只接受 `choose` 或 `reroll`。規則在 `src/core/`，版本與平衡數值在 `src/data/balance.ts`。測試可給定起手、牌序、起手異常牌位置（從 0 起算）及亂數種子，日常遊玩從瀏覽器取得新種子。

單獨重跑用 `npm run test:unit -- tests/unit/battle.test.ts`。先建置再執行 `npm run test:browser -- tests/browser/battle.spec.ts` 可檢查滑鼠及橫向觸控的選牌、換牌、出招、護甲與戰報。瀏覽器測試使用正常開局，或只指定初始條件。兩者都由相同的本地裁決計算結果。觸控、轉向、取消與切頁透過 Chromium 模擬，尚未用實體手機驗證。

`npm run test:unit -- tests/unit/openings.test.ts` 會列出正式裁決的火電與火冰四條路線。18 血測試王和輪替招式只存在於測試，火電路線以 `docs/checks/openings.json` 核對 19 步、152 個數值及招式付款。若數值有差異，測試會指出第一個不符的路線、步驟、欄位、預期值與實際值。`outcome`、`ailments`、`phases`、`specials` 分別涵蓋復活與勝敗、異常、切階與強化、特殊牌與淨化，皆有 Vitest 和瀏覽器案例。

### 戰報與首戰

`game.exportReplay()` 產生 JSON。`game.replay()` 直接回看，`importReplay(json)` 從開局另建一局重算並檢查每個事件、時間與結局。兩者都提供 `at(步驟)`、`events()` 和 `stats`。第 0 步是開局，一筆指令可能包含多個步驟。不同格式、規則或資料版本會拒絕匯入。

[首戰操作](tests/first-battle.ts)只固定種子與玩家選擇。用 [勝場 35 步](tests/unit/traces/victory.txt) 和 [敗場 40 步](tests/unit/traces/defeat.txt) 比對輸出。完整 JSON 每次由正式裁決產生，留在本機。詳見[第 04 章](docs/04-replay.md)的重跑方式和差異報告。

## M0 單招示意驗收

基準標籤 `m0-planning-baseline` 指向首次提交 `659500f`。在新的目錄以 `git worktree add --detach ../StarshoreBrigade-baseline m0-planning-baseline` 可獨立檢視原始企劃、示意、歷史測例與兩張概念圖。

私有庫的功能分支推送與合併請求會分步檢查型別、參考驗算、Vitest、建置、公開清單與模擬操作、真實瀏覽器。任何一步失敗都會使整體失敗。驗收流程只有讀取權限，不執行發布。

單獨重跑時，可先執行 `npm run typecheck` 及 `npm run test:unit -- tests/unit/payment.test.mjs`。修改示意或網頁程式後先執行 `npm run build`，再用 `npm run test:browser -- tests/browser/payment.spec.ts`。測試會自行啟閉臨時預覽站。

首輪以 Windows 的 Chromium Headless Shell 160.0.8195.19 執行。桌面滑鼠為 1280 × 720，橫向觸控模擬為 844 × 390。冰火火顯示攻 9、盾 1、時 7，退回第二格降為攻 7、盾 1、時 6。補滿後點招式名，確認已出招且不能再次送出。Vitest 另驗證第二次確認會被拒絕。單招示意只驗付款，戰鬥與戰報另由上述單人案例驗證。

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
