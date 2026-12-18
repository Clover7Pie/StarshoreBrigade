# 02　網頁 3D 技術選型與 VS Code 工作流程

**交付決定（Q120 E）**　玩家用電腦或手機瀏覽器開啟同一個 HTTPS 網址，橫向遊玩，免安裝。支援滑鼠和觸控。開發者用 VS Code。單人與 1～4 人合作沿用同一套規則，先做單人，第一版多人採房主裁決的 P2P，未來能換獨立伺服器。

**技術建議**　採用 TypeScript、Vite、Three.js 的 WebGL 2 渲染器，以及覆蓋在 3D canvas 上的 HTML／CSS／SVG 介面。連線使用 WebRTC DataChannel。這是依本案需求作出的技術評估，尚未用同一套白龍與角色資產實測各引擎；玩家平台與操作已確認，函式庫仍可依實機結果替換。

## 1. 為什麼先用 Three.js

主要工作是讓一個固定鏡頭下的五個 3D 角色清楚演出，以及讓使用者在小螢幕上準確選牌、撤回與確認。招式由規則決定，沒有即時碰撞、物理走位或大型關卡編輯需求。以相同的材質、資產、介面、維護與部署條件比較如下。

| 方案 | 對本案有用的能力 | 工程取捨與採用條件 |
|---|---|---|
| **Three.js（首選）** | [WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html) 使用 WebGL 2。[MeshToonMaterial](https://threejs.org/docs/pages/MeshToonMaterial.html) 可控制色階，[GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html) 與 [AnimationMixer](https://threejs.org/docs/pages/AnimationMixer.html) 可接 GLB 和動作 | 自己管理鏡頭、動作轉場、資產釋放與效果池。現階段鏡頭固定、DOM 介面獨立，這些工作範圍可控。純規則與伺服器不需要載入 3D 函式庫 |
| **Babylon.js（備選）** | [CellMaterial](https://doc.babylonjs.com/toolsAndResources/assetLibraries/materialsLibrary/cellShadingMat/)、[glTF 載入](https://doc.babylonjs.com/features/featuresDeepDive/importers/glTF)、[Inspector 與模組套件](https://doc.babylonjs.com/setup/frameworkPackages/es6Support/) 及[節點材質工具](https://www.babylonjs.com/specifications/)適合整合式除錯 | 可沿用 TS 規則、DOM 與網路層。若美術常需視覺化調材質或場景除錯耗時，優先用相同資產對測。採模組化匯入，量測實際傳輸量 |
| **PlayCanvas** | [可獨立使用的 Web 引擎與編輯器](https://developer.playcanvas.com/user-manual/engine/)，有元件化場景與 WebGL 2／WebGPU 路徑 | 美術多人共同編排場景時有吸引力。現階段單場景工作流不需再引入編輯器與專案資產同步流程 |
| **Godot Web 匯出** | 可延用引擎編輯器。[官方網頁匯出說明](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)列出 WebAssembly、WebGL 2 和 Compatibility 渲染限制 | 早期文件的 Mobile 渲染路線不能直接套到網頁。現有專案沒有必須遷移的遊戲場景，直接共用 TS 規則、DOM 和瀏覽器 API 較合適 |

**保留換引擎的空間。** 將載入角色、播放動作、更新鏡頭、回收資源限制在 `render/`。真正影響選型的是同一組 GLB、貼圖、鏡頭、UI 和四人受擊特效在目標裝置上的首幀、畫質、持續幀率、觸控延遲與維護工時。沒有測量前不宣稱任何引擎比較快或比較小。WebGPU 可作後續加速選項，首版不依賴它。

## 2. 工作區現在能做什麼

1. 以 [VS Code](https://code.visualstudio.com/download) 開啟含 README 的資料夾。Markdown 預覽可用 `Ctrl+Shift+V`。編輯器內建 TypeScript，現階段不要求額外引擎擴充套件。
2. 用桌面瀏覽器開啟 [付款區示意](payment.html)。此獨立文件可離線操作，僅示範 Q118，不會讀寫正式戰況。
3. 開發、驗算用 [Node.js](https://nodejs.org/)；玩家不需要。於專案根目錄執行 `node docs/checks/check_openings.mjs`，或用 VS Code 的「工作 → 執行工作 → 星岸｜驗算網頁版規格」。可在沒有 npm 相依套件與圖形環境時執行。
4. 修改四章後執行 `node docs/checks/build_book.mjs` 更新合本，用 `node docs/checks/build_book.mjs --check` 檢查是否同步。

### 試玩頁開發與發布

目前的[線上試玩頁](https://clover7pie.github.io/StarshoreBrigade/)從星岸港進入公會討伐。Vite 從 `src/hunt/` 生成首頁和 `hunt.html`。`classic.html` 保留舊版單人戰鬥及戰報回放，`demo.html` 共用離線 `payment.html` 的操作和數值。修改來源 HTML 後重新啟動開發站。

- 依 [Three.js 安裝指南](https://threejs.org/manual/pages/installation.html) 及 [Vite 指南](https://vite.dev/guide/) 選相容的 Node.js LTS。在專案根目錄用 `npm ci` 安裝鎖定版本，執行 `npm run dev` 開發。
- `npm test` 驗算參考測例、合本與 Vitest 戰鬥及付款案例。`npm run build` 執行 TypeScript 檢查、Vite 建置、公開檔案清單檢查和模擬操作測試。`npm run preview` 可在本機檢視建置結果。
- 首次安裝測試瀏覽器用 `npx playwright install --only-shell chromium`。執行 `npm run test:all` 會完成上述驗算與建置，再以真實 Chromium 操作建置版，分別測試桌面滑鼠和橫向觸控模擬。實體手機另行驗收。
- 開發時走本機 HTTP 伺服器。手機連開發機需在可信區網提供可連線的位址，手機的 localhost 指向手機本身。跨裝置、觸控及連線驗收用受信任的 HTTPS 測試站。
- 原始碼與發布流程統一在 [StarshoreBrigade](https://github.com/Clover7Pie/StarshoreBrigade)。將修改整合到 `main` 後，從[星岸破魔團驗收與發布](https://github.com/Clover7Pie/StarshoreBrigade/actions/workflows/ci.yml)手動執行 `main`，或用已登入的 GitHub CLI 執行 `npm run deploy`。雲端完成測試與清單檢查後，把 `dist/` 部署至 GitHub Pages，再核對公開首頁。網頁採用相對路徑，參考 [Vite 靜態部署指南](https://vite.dev/guide/static-deploy)。
- 導入 GLB、貼圖、圖示和音訊時，逐一檢查可公開性與線上載入狀態。未來房間信令與中繼另行部署，見第 03 章。

## 3. 橫向介面與瀏覽器限制

| 項目 | 實作與驗收 |
|---|---|
| 橫向畫面 | 遊戲佔可見視窗，保留安全邊距與瀏海區。用 CSS 媒體查詢和可見高度調整卡片列，直向顯示旋轉提示。全螢幕及[方向鎖定](https://developer.mozilla.org/en-US/docs/Web/API/ScreenOrientation/lock)僅為可用時的便利功能。拒絕全螢幕仍可玩 |
| 點擊、觸控 | HTML 按鈕承接單次啟動；[Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events) 處理長按、移出和取消。避免同時綁 touchend 與 click 雙送。牌面／費用格目標至少 44 CSS px，溢出可橫滑。長按只顯示說明，滑動、轉向或 pointercancel 都不出招 |
| 付款區 | 置於手牌正上方。攻擊、耗時、盾、自抽用 SVG 圖示配數字與可讀標籤。發光和可點狀態並用，支援減少動態效果與鍵盤。提示、取回與設定不可穿透到 3D 場景 |
| 音效與資產 | 由「開始狩獵」的使用者操作啟用音訊；音訊被拒時可靜音繼續。先載入首戰必需模型與小貼圖，顯示進度及重試。缺模型可使用明示的測試簡模 |
| 背景及復原 | 依 [Page Visibility](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API) 處理切頁與鎖屏。單人保存狀態、暫停本地演出。多人回到前景先取權威版本與時鐘。不可用動畫幀數推算倒數；GPU context 遺失時保留規則狀態、重建渲染資源 |
| 保存 | M0 由玩家匯出 JSON，匯入後唯讀回放。偏好單獨保存。後續規劃使用 [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) 保存本地戰報、重播及快照。瀏覽器資料有[容量與清除風險](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)，寫入失敗要提示並提供匯出。跨裝置進度或正式獎勵需另有可驗證的後端紀錄 |

## 4. 3D 資產、風格與效能

沿用目前 i7-4790、32 GB RAM、GTX 1060 3 GB 電腦，以 SSD 放開發檔及快取，HDD 存原始參考與備份。先用真實瀏覽器測試，依結果決定是否升級。顯存僅 3 GB，先限制大貼圖、即時陰影與透明疊圖。

**先用現成模型驗證動作。** 在 [Mesh2Motion](https://mesh2motion.org/) 看人形與龍的動作，選範例或匯入自己的模型，調整範本骨架，再輸出 GLB。它在瀏覽器內運作，調整關節時仍需要人工判斷。若動作不合用，在 Blender 修正。這條路能在原創角色完成前先排鏡頭與測試打擊節奏。

**需要原創角色時，按工作選工具。** 下列服務可分開試，不必全裝，也不必把同一個模型重複綁骨架。

| 需求 | 建議工具 | 怎麼判斷能否採用 |
|---|---|---|
| 用角色圖生成立體模型 | [TRELLIS.2 線上版](https://huggingface.co/spaces/microsoft/TRELLIS.2) · [原始專案](https://github.com/microsoft/TRELLIS.2) | 用一張清楚的單角度全身圖。先轉到背面與側面檢查臉、髮束、手指、衣襬有沒有黏在一起。本機顯存需求先查專案說明 |
| 快速讓人形角色動起來 | [Make-It-Animatable V2](https://huggingface.co/spaces/jasongzy/Make-It-Animatable-v2) · [原始專案](https://github.com/jasongzy/Make-It-Animatable) | 輸入已建好的 3D 網格。測抬手、彎肘與軀幹扭轉，檢查衣物會不會被錯誤的關節拉動 |
| 月冠白龍等非人形骨架 | 優先試 [Mesh2Motion 龍骨架](https://github.com/Mesh2Motion/mesh2motion-app)，外型差太多再試 [SkinTokens 線上版](https://huggingface.co/spaces/VAST-AI/SkinTokens) | 分別測試張口、轉頸、翼根及尾巴。自動綁定不保證有匹配的戰鬥動作。本機推論需求見 [SkinTokens 原始專案](https://github.com/VAST-AI-Research/SkinTokens) |
| 自製修整、調動作、控制面數 | [Blender 4.5 LTS](https://www.blender.org/releases/4-5/) | 保留可編輯的 .blend 原檔。做完低面數網格再綁定，若後續大改網格就重新檢查變形 |
| 網頁載入 | Blender 輸出 glTF 2.0 的 GLB，Three.js 載入 | 測試比例、面向、骨架、材質與動作名稱。較大資產再對比 KTX2、Meshopt 的下載與解碼成本 |

線上展示可能排隊、限制額度或暫停服務。未公開素材可先用替代模型測試。若要發行，逐項記下模型、貼圖、動畫與工具所用權重的來源、使用條件及需要的署名。程式碼授權和素材授權分開核對。

### 第一個角色的製作順序

1. **備圖。** 用紅髮女劍士的單人全身圖，白底、A Pose、四肢分離。需要時補正、側、背面。待機和戰鬥截圖用於確認衣著、配色與比例，避免把背景與 UI 一起交給建模工具。
2. **整理。** 先看手機尺度下的臉、馬尾、紅圍巾、米白外衣和輪廓。劍獨立建檔，另外掛到手部節點，方便調整握點。貼圖避免把太重的高光、陰影畫死在表面。
3. **綁定。** 骨架決定哪裡能動，蒙皮權重決定每個關節帶動哪些部位。先轉肩膀和手腕，再看衣襬及圍巾。確認變形自然才批量做動作。
4. **先做五段。** 待機、輕、中、重、受擊。勝利、倒下、凝氣、合體演出稍後增加。用同一動作搭配火、冰、電、暗、物理的光色及形狀，減少重做動作的次數。
5. **放入網頁。** 將 GLB、動作對照表及材質設定分開。每個獨立角色用 [AnimationMixer](https://threejs.org/docs/pages/AnimationMixer.html) 播放對應片段，重匯出模型時不覆寫規則。切換場景時回收無人使用的幾何、材質與貼圖。

### 柔和的賽璐璐呈現

- 海岸近景草坡、遠景城鎮、海灣與山分層。固定斜側鏡頭搭配方向主光、環境補光與少量接地陰影。先測亮面、陰面、逆光下的五官、紅圍巾與白龍輪廓。
- 從 MeshToonMaterial 與兩至三段亮度色帶開始。色階圖使用非色彩資料、最近點取樣，另調陰影色與補光。需要臉部柔化或輪廓光時再做局部 shader。保留原材質的膚色、透明遮罩、骨架與表情資料，避免把光影畫死在底色。
- 一招一條主動勢與一個命中亮點。輕招快收，中招延長弧線，重招命中短停。合體才大幅運鏡，隊友同時出招時降低次要特效亮度，維持王預告和手牌可讀。
- 先用低階手機的保守像素比與陰影品質。量測後依序調渲染解析度、透明覆蓋、陰影與貼圖。3D 畫布降解析度時，DOM 文字、費用格與圖示保持清楚。WebGL 2 不可用時顯示可理解的相容性說明與重試入口。

### 首輪量測起點

| 項目 | 起始參考 | 測試方式 |
|---|---|---|
| 玩家 | 每人約 10,000 三角面，主貼圖 1024² | 先測一人，後測四人。重點看肩肘、髮型、輪廓 |
| 月冠白龍 | 約 30,000 三角面，主貼圖 2048² | 檢查翼根、嘴、頸部的彎曲，顯存吃緊時先比較 1024² |
| 戰場 | 四人加王約 70,000 三角面，另計場景與特效 | 同鏡頭比較待機、四人出招、合體技三種負載 |
| 畫面 | PC 先試 1920 × 1080，目標先穩定 30 FPS，再看 60 FPS | 30 FPS 每幀約 33.3 ms，60 FPS 約 16.7 ms。用正式建置的網頁測試，手機另測 |
| 手機 | 優先穩定 30 FPS 與手牌可讀性 | 連續打一場，紀錄最慢的畫面、發熱後掉幀與按牌誤觸 |


紀錄首屏下載量、首次可操作時間、P95 幀時間、操作回饋與連續一場後的溫度／卡頓。對比電腦 Chrome、Edge、Firefox，Android Chrome、iPhone Safari 實機，補測 macOS Safari。以上為驗收目標，未對成品做瀏覽器效能認證。
