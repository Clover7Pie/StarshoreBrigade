# 星岸破魔團大廳 Worker

連線共鬥的房間清單。房主登記房間，玩家列出可加入的房間。遊戲資料不經過這裡，玩家之間以 PeerJS 直接連線。

Worker 放在專案根目錄的 `worker/`，不屬於網站的建置產物，也不在 GitHub Actions 的發布流程裡。

## 服務內容

| 路徑 | 方法 | 用途 |
|---|---|---|
| `/api/rooms` | `GET` | 公開列表。只列等待中與開放席位的房間。可附 `?reconnect=<房間 ID>`（最多 10 個），讓進行中的房間以「等待重連」出現 |
| `/api/rooms` | `POST` | 房主登記或更新房間，需帶更新權杖。房間 2 分鐘沒更新就消失。房主轉移時新房主帶 `previous`（舊權杖）換上自己的新權杖，一次有效，之後舊房主的更新回 403 |
| `/api/rooms/<房間 ID>` | `GET` | 加入時才取得房主的連線識別碼。公開列表不含這個值 |

登記時的內容類型建議用 `text/plain`，瀏覽器就不會先送預檢請求；Worker 也回應 `OPTIONS`，用 `application/json` 也能跨來源登記。

大廳沒有登入，所以用總量防止灌假房間：同時存在的房間最多 200 間，滿了新房間回 503，既有房間仍可更新；公開列表最多回 100 間。

房主的連線識別碼只在加入時給出。重連憑證本身只存在玩家的瀏覽器，由房主驗證，Worker 不保存。

## 本機測試

房間規則有單元測試，不需要 Cloudflare 帳號：

```sh
npx vitest run tests/unit/lobby-worker.test.ts
```

在本機模擬器啟動（用 wrangler，不加進專案依賴）：

```sh
cd worker
npx wrangler dev --port 8787
```

只確認設定能打包、不部署：`npx wrangler deploy --dry-run --outdir <暫存資料夾>`。

## 部署（由專案擁有者執行）

**需要的帳號與設定**

- 一個 [Cloudflare](https://dash.cloudflare.com/sign-up) 帳號，免費方案即可（Workers 與 Durable Objects 的 SQLite 儲存都在免費額度內）。不需要付款資料、網域或其他設定。
- 本機有 Node.js 26。其餘由 `npx wrangler` 臨時下載，不加進專案依賴。
- 設定檔 [wrangler.jsonc](wrangler.jsonc) 已寫好：Worker 名稱 `starshore-lobby`、Durable Object 綁定 `LOBBY`、啟用 `workers.dev` 子網域。

**步驟**

```sh
cd worker
npx wrangler login      # 瀏覽器開啟授權頁，按允許；只需第一次
npx wrangler deploy
```

部署成功後，終端機會印出 Worker 網址，格式類似 `https://starshore-lobby.<你的子網域>.workers.dev`。大廳 API 是網址後面加 `/api/rooms`。第一次部署 Cloudflare 會請你先註冊一個 `workers.dev` 子網域，照畫面指示填即可。

**把網址交給遊戲建置**

把 `<網址>/api/rooms` 填進 [.github/workflows/ci.yml](../.github/workflows/ci.yml) 開頭的 `LOBBY_URL`。雲端驗收與發布會用它建置公開網站，並檢查產物確實連到這個大廳。本機想看到入口時，用環境變數 `VITE_LOBBY_URL` 啟動，見[連線共鬥說明](../docs/online-room.md)。

**什麼時候要重新部署**

只有 `worker/` 內的程式變更時才需要再執行一次 `npx wrangler deploy`（遊戲本身的更新照 AGENTS.md 的流程發布，與 Worker 無關）。已部署的 Worker 比遊戲舊時，遊戲仍能運作，但新功能（例如房主轉移的權杖交接）會失敗。

**確認部署成功**

```sh
curl https://starshore-lobby.<你的子網域>.workers.dev/api/rooms
```

應回傳 `{"rooms":[],"reconnect":[]}`。
