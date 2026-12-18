# 星岸破魔團大廳 Worker

連線共鬥的房間清單。房主登記房間，玩家列出可加入的房間。遊戲資料不經過這裡，玩家之間以 PeerJS 直接連線。

Worker 放在專案根目錄的 `worker/`，不屬於網站的建置產物，也不在 GitHub Actions 的發布流程裡。

## 服務內容

| 路徑 | 方法 | 用途 |
|---|---|---|
| `/api/rooms` | `GET` | 公開列表。只列等待中與開放席位的房間。可附 `?reconnect=<房間 ID>`（最多 10 個），讓進行中的房間以「等待重連」出現 |
| `/api/rooms` | `POST` | 房主登記或更新房間，需帶更新權杖。房間 2 分鐘沒更新就消失 |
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

需要 Cloudflare 帳號，免費方案即可。

```sh
cd worker
npx wrangler login
npx wrangler deploy
```

部署成功後，終端機會印出 Worker 網址，格式類似 `https://starshore-lobby.<你的子網域>.workers.dev`。把網址交給遊戲建置設定（連線共鬥開放入口的票券會使用它），大廳 API 是網址後面加 `/api/rooms`。

只有 Worker 程式變更時才需要重新部署。遊戲本身的更新照 AGENTS.md 的流程發布，與 Worker 無關。
