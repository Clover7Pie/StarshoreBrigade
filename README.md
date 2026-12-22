# 星岸破魔團　Starshore Brigade

**網頁合作狩獵 RPG　·　電腦／手機橫向　·　滑鼠、鍵盤與觸控　·　2～4 人同機或電腦隊友**

## 星岸港與公會討伐

**[直接開啟星岸破魔團公開試玩版](https://clover7pie.github.io/StarshoreBrigade/)**。遊戲更新以這個網址為準，電腦和手機都能直接玩。進度保存在目前裝置的瀏覽器，建議每次使用同一個瀏覽器開啟。

### 用手機修改與發布

1. 在 GitHub 或雲端開發工具選 `Clover7Pie/StarshoreBrigade`。目前的遊戲在 [src/hunt](src/hunt/)，可從[港口](src/hunt/port.js)、[討伐戰](src/hunt/battle.js)、[首領](src/hunt/bosses/)或[配牌規則](src/hunt/rules.ts)開始改。
2. 儲存修改並提交到 `main`，使用分支時先合併。推送會自動驗收，可以累積多次修改再一起發布。
3. 用手機瀏覽器開啟[星岸破魔團驗收與發布](https://github.com/Clover7Pie/StarshoreBrigade/actions/workflows/ci.yml)，按 **Run workflow**，選 **main**，再按 **Run workflow** 確認。雲端會重新驗收、發布並核對首頁，電腦可以關機。
4. 等「發布到 GitHub Pages」顯示綠色勾號，再開啟[試玩頁](https://clover7pie.github.io/StarshoreBrigade/)查看。若驗收失敗，點開失敗的步驟查看原因，修正後再發布。

### 第 25 版・十獸征討

從委託看板或世界地圖可直接選擇十隻首領。各有四階招式、戰利品、專屬武器與被動，圖鑑會隨討伐進度解鎖內容。詳見[十獸征討規格](docs/v25-spec.md)及[驗收紀錄](docs/v25-acceptance.md)。角色與共鬥操作見[四姬集結規格](docs/v24-spec.md)及[驗收紀錄](docs/v24-party.md)。

1. 選擇 2～4 人，點各排編號選角色和被動，再用「更換武器」為該席配劍。同一角色可以多人使用。1P 手動操作，其他席可交給電腦並選擇作戰風格。戰鬥時可點隊員編號交接。常用隊伍可在「編成預設」儲存五組。
2. 點兩張同色牌，或將一張拖到另一張。牌列合攏時，剛接上的同色牌會連消，第幾連每張就打幾點。每排每波可配兩對。第一對守住時可自動追擊，或在「共鬥規則」關閉自動追擊，再選「立即追擊」或「繼續配對」。
3. 依下招標記調整配對和防禦。各首領在討伐中會換招。跨過第四階血線後，若能在下一招施放前擊倒首領，即可跳過終階。重試同一波會還原戰況及牌序。
4. 用 3 份素材與 1 顆核心鍛造對應武器，到「武器工坊 → 同牌試劍」可先試各把劍。第三次討伐勝利解鎖該首領的被動。
5. 回港結算可查看出招、防禦、生命及充能。「實戰試劍」保留 1P 連消最多的有效起手及當時加成，追擊另計。換裝置可用「進度轉移」下載進度檔，再在新瀏覽器預覽、確認匯入。

每排的開場基礎值為 12 血與 12 點充能。每消一張自己的對應屬性牌加 1 點充能，滿 20 點就能按技能或數字鍵 1～4 一鍵施放，自動選定目標，不占配對次數。沒有目標或生命不足時保留充能。重試還原波初戰況，已領取的報酬不重發。再次出發時重新計算戰鬥資源。

| 角色 | 充能牌 | 主動技 | 被動技 |
|---|---|---|---|
| 千鳥 | 雷 | 迅雷斬隨機消一張雷，優先選能接連消的牌 | 引雷讓第二對可用雷搭任意牌 |
| 焰華 | 火 | 爆炎斬優先燒首領下招路徑上的火牌，最多 8 張，每張打 2 點 | 燃燒讓自己每消一張手上火牌多打 1 點 |
| 雪乃 | 冰 | 冰晶護盾依手上冰牌張數增加本波防禦 | 冰晶反擊在收招時每個空格打 1 點 |
| 夜月 | 暗 | 狂暴花 2 血，本波後續自己的暗傷加倍 | 吸血每失 1 血能累計一段暗傷，每滿 15 點回 1 血，次數與餘額跨波保留 |

## 舊版 M0 單人戰鬥與戰報

開發站的 `/classic.html` 保留月冠白龍單人戰鬥。先選一張牌，點發光的「迅斬」，再試凝氣或等待。右側戰報會顯示付款、移動、實收、溢出與實扣。王的手牌由左向右支付，付不起時才改為凝氣。點「重新開局」會清空本局戰報並重新發牌。

白龍使用的牌可能造成灼燒、凍結、麻痺、詛咒或暈眩。戰報會列出每種異常的機率、判定結果與重複加抽數。長按手牌可查看代價。先放入「淨化」就能同招支付暈眩牌，撤回淨化會退回失去資格的牌。玩家有兩次復活，第三次倒下即敗北。

白龍存活且首次降至 45、30、15 血或更低時，每跨一道門檻退後一格，換招後暫停交戰。依序選擇本場被動或消耗型特殊牌。全場共用一次重抽，特殊牌可超額持有、疊加支付，復活保留未用的特殊牌。擊倒白龍立即勝利。

舊版以海岸插圖呈現戰鬥，3D 燈塔保留在「單招練習」。**離開戰鬥頁或重新開局前，先按戰報區的「匯出」保存 JSON。** 第一刀打完就能保存。頁面載入後可離線「匯入」，核對成功即開啟唯讀回放。匯入無法接續出招，也不會覆蓋正在打的這一局。

點「回看」直接看本局紀錄。可拖曳時間軸、逐步前後移動、暫停、切換 0.5～4 倍速，或看「統計」。按「重算核對」可再用原始指令驗算。點「返回戰鬥」會保留未確認的費用格和待選強化。

## 先試選牌

用瀏覽器直接開啟 [出招操作示意](docs/payment.html)，同時保留旁邊的 `checks/payment.js`。選「破浪斬」，點冰、火、火。數值列會變成攻擊 9、盾 1、耗時 7，招式名稱發光。可以點費用格退牌，或點名稱出招。「放滿費用直接出招」預設關閉。這頁只預覽付款操作。

### 連線共鬥

公會的「連線共鬥」讓 2～4 位玩家各自用自己的瀏覽器進同一個房間合力討伐：大廳進房、準備倒數、戰鬥、結算與再戰，戰鬥中斷線可以暫停等原玩家用憑證回來、改由 AI 代理、開放席位給新玩家，房主離開時自動交給下一位。玩法、斷線處理、運作方式、已知限制（公共配對服務、沒有 TURN、離線檔憑證範圍）與測試重跑方式見[連線共鬥說明](docs/online-room.md)，大廳 Worker 的部署見 [worker/README.md](worker/README.md)。

## 原企劃與 M0 文件入口

| 需要的資訊 | 文件 |
|---|---|
| 一次閱讀整份企劃 | [星岸破魔團網頁版合本](StarshoreBrigade.md) |
| 玩法、操作、女劍士、月冠白龍、養成與合作 | [01　狩獵、戰鬥與操作](docs/01-game.md) |
| Three.js／Babylon.js／PlayCanvas／Godot Web 比較、VS Code、3D 賽璐璐與手機效能 | [02　技術選型與工作流程](docs/02-tools.md) |
| 0.1 範圍、開發階段、戰報、瀏覽器 P2P、移轉與獨立伺服器 | [03　開發順序、連線與驗收](docs/03-development.md) |
| 火電 19 步、冰牌護甲、翼掃首擊與介面驗收 | [04　開局、付款與重播驗收](docs/04-replay.md) |

## 開發與發布

開發時可用 `npm run dev` 開啟本機網站。需要離線檔時，執行 `npm run build:offline` 產生 `.preview/星岸港（離線試玩版）.html`。各版本共用 `src/hunt/` 原始碼。公開站、本機網站和離線檔的存檔可能分開。

本機與 GitHub Actions 使用 Node.js 26。第一次在根目錄執行下列指令，安裝鎖檔指定的套件和測試用 Chromium，然後驗收建置版。Windows PowerShell 可用 `npm.cmd` 和 `npx.cmd`。

```sh
npm ci
npx playwright install --only-shell chromium
npm run test:all
```

| 指令 | 用途 |
|---|---|
| `npm run dev` | 啟動 Vite 本機開發站 |
| `npm run build:offline` | 產生可直接開啟的星岸港連消版，含插圖、試劍及討伐戰；設定 `VITE_LOBBY_URL` 時一併內嵌連線共鬥 |
| `npm test` | 執行連消、劍技與充能規則測試、原企劃的火電 19 步、白龍首擊、合本同步及 M0 戰鬥與付款測試 |
| `npm run test:first` | 重跑 60 血勝敗兩場，產生可匯入的 `reports/m0/victory.json` 和 `reports/m0/defeat.json` |
| `npm run build` | 檢查型別、建置、核對公開檔名及模擬出招操作 |
| `npm run test:browser` | 執行 Playwright 桌面滑鼠與橫向觸控模擬，含連線共鬥的雙瀏覽器測試（本機模擬大廳與配對，不連外部網路） |
| `npm run test:all` | 依序執行 `npm test`、`npm run build`、`npm run test:browser` |
| `npm run preview` | 本機預覽上次建置的 `dist/` |
| `npm run deploy` | 透過已登入的 GitHub CLI 觸發雲端驗收與發布。使用 GitHub 上的 `main`，本機修改須先提交並推送 |

原始碼、規格、測試與發布流程都在這個公開專案。Pages 的來源設為 **GitHub Actions**，只上傳通過 [網站清單](scripts/check-pages.mjs) 的 `dist/`，建置產物不提交到分支。新增網站資產時須同步更新清單。發布結果見[執行紀錄](https://github.com/Clover7Pie/StarshoreBrigade/actions/workflows/ci.yml)。

## M0 單人戰鬥驗收

從 `src/session/local.ts` 的 `createBattle` 建立戰鬥，使用 `read()` 取得副本、`payable(卡號陣列)` 檢查可付款牌、`preview(卡號陣列)` 試算、`submit(指令)` 裁決、`events(上次序號)` 讀取後續事件。強化待選時只接受 `choose` 或 `reroll`。規則在 `src/core/`，版本與平衡數值在 `src/data/balance.ts`。測試可給定起手、牌序、起手異常牌位置（從 0 起算）及亂數種子，日常遊玩從瀏覽器取得新種子。

單獨重跑用 `npm run test:unit -- tests/unit/battle.test.ts`。先建置再執行 `npm run test:browser -- tests/browser/battle.spec.ts` 可檢查滑鼠及橫向觸控的選牌、換牌、出招、護甲與戰報。瀏覽器測試使用正常開局，或只指定初始條件。兩者都由相同的本地裁決計算結果。觸控、轉向、取消與切頁透過 Chromium 模擬，尚未用實體手機驗證。

`npm run test:unit -- tests/unit/openings.test.ts` 會列出正式裁決的火電與火冰四條路線。18 血測試王和輪替招式只存在於測試，火電路線以 `docs/checks/openings.json` 核對 19 步、152 個數值及招式付款。若數值有差異，測試會指出第一個不符的路線、步驟、欄位、預期值與實際值。`outcome`、`ailments`、`phases`、`specials` 分別涵蓋復活與勝敗、異常、切階與強化、特殊牌與淨化，皆有 Vitest 和瀏覽器案例。

### 戰報與首戰

`game.exportReplay()` 產生 JSON。`game.replay()` 直接回看，`importReplay(json)` 從開局另建一局重算並檢查每個事件、時間與結局。兩者都提供 `at(步驟)`、`events()` 和 `stats`。第 0 步是開局，一筆指令可能包含多個步驟。不同格式、規則或資料版本會拒絕匯入。

[首戰操作](tests/first-battle.ts)只固定種子與玩家選擇。用 [勝場 35 步](tests/unit/traces/victory.txt) 和 [敗場 40 步](tests/unit/traces/defeat.txt) 比對輸出。完整 JSON 每次由正式裁決產生，留在本機。詳見[第 04 章](docs/04-replay.md)的重跑方式和差異報告。

## M0 單招示意驗收

基準標籤 `m0-planning-baseline` 指向首次提交 `659500f`。在新的目錄以 `git worktree add --detach ../StarshoreBrigade-baseline m0-planning-baseline` 可獨立檢視原始企劃、示意、歷史測例與兩張概念圖。

分支推送與合併請求會分步檢查型別、參考驗算、Vitest、建置、網站清單、模擬操作與真實瀏覽器。驗收工作只有讀取權限。只有手動選擇 `main` 並通過驗收，才啟動具有 Pages 發布權限的工作。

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
