# 星岸破魔團　Starshore Brigade

和夥伴出海討伐星獸的卡牌冒險。把同色的牌兩兩配對，讓牌列一路連消打向首領。可以自己一個人玩，也可以開房間和朋友一起打。

**[開始遊玩](https://clover7pie.github.io/StarshoreBrigade/)**：用電腦或手機的瀏覽器打開就能玩，不用安裝。手機請橫著拿。

## 怎麼玩

1. **出發**：第一次遊玩會先看故事、打一場教學戰。之後在港口選委託、整理隊伍，出海討伐。
2. **配對**：點兩張同色的牌，或把一張拖到另一張上。牌列合攏後，靠在一起的同色牌會接著消，連得越多打得越痛。每一波可以配兩對。
3. **防守**：收招時，框外剩幾張牌就扣幾點血，把牌消到全部進框就不會受傷。來不及時可以用護符把框加大，或請守住的隊友幫忙斬一張。
4. **技能**：消掉自己顏色的牌會充能，充滿就能放主動技。每位夥伴的技能和被動都不一樣。
5. **成長**：打贏首領拿素材與核心，到工坊打造新劍；一路推進主線，會有新的夥伴加入。

手牌可以用滑鼠、觸控或鍵盤（方向鍵移動，空白鍵或 Enter 選牌）操作。完整規則、首領招式和劇情都能在遊戲裡查看與重看。

### 和朋友一起打

從港口的「碼頭」進入連線共鬥，建立房間或加入朋友的房間，一間最多 4 人。運作方式、斷線處理和已知限制見[連線共鬥說明](docs/online-room.md)。

### 進度、離線與主畫面

進度存在你目前使用的瀏覽器裡。換裝置前，到「設定」匯出進度檔，再到新裝置匯入。

遊戲可以加到手機主畫面，像 App 一樣全螢幕打開。素材下載完之後，沒有網路也能單人遊玩；下載狀況在「設定」的離線分頁查看。

## 開發

需要 Node.js 26。Windows PowerShell 可以改用 `npm.cmd`、`npx.cmd`。

```sh
npm ci
npx playwright install --only-shell chromium
npm run dev
```

| 指令 | 用途 |
|---|---|
| `npm run dev` | 啟動本機開發站 |
| `npm run typecheck` | TypeScript 型別檢查 |
| `npm test` | 單元測試 |
| `npm run build` | 型別檢查、建置到 `dist/`、核對發布清單 |
| `npm run preview` | 在本機預覽上次建置的 `dist/` |
| `npm run test:browser` | 瀏覽器測試（桌面滑鼠與橫向觸控模擬），要先建置 |
| `npm run test:all` | 依序執行單元測試、建置、瀏覽器測試 |
| `npm run test:hunt-sim` | 不開畫面模擬大量對局，見[共鬥模擬](docs/hunt-simulation.md) |

本機建置預設不開放連線共鬥。要試連線，建置或啟動開發站時用環境變數 `VITE_LOBBY_URL` 指定大廳網址；大廳的部署方式見 [worker/README.md](worker/README.md)。瀏覽器測試用本機模擬的大廳，不需要設定。

程式大致分成：

- [src/game](src/game/)：畫面、戰鬥演出、劇情與戰役進度；戰鬥規則的入口在 [src/game/core](src/game/core/)。
- [src/hunt](src/hunt/)：配牌、首領、夥伴與存檔規則。
- [src/online](src/online/)：房間規則與連線。
- [src/assets](src/assets/)：遊戲素材，每份素材都附一張記錄來源與授權的 `asset.json`。

## 發布

把修改合併到 `main` 並推送，[GitHub Actions](https://github.com/Clover7Pie/StarshoreBrigade/actions/workflows/ci.yml) 會自動檢查型別、跑單元測試、建置、核對發布清單、跑瀏覽器測試。全部通過才更新[試玩頁](https://clover7pie.github.io/StarshoreBrigade/)，沒通過就保留原本的版本。其他分支只驗收，不發布，還沒做完的修改放在那裡。

發布清單由 [scripts/check-pages.mjs](scripts/check-pages.mjs) 把關：只有 `dist/` 裡登記過的檔案能公開。

## 其他文件

- [名詞表](GLOSSARY.md)
- [首領難度校準紀錄](docs/hunt-balance.md)
- [舊版資料](docs/archive/README.md)：早期的企劃與規格，保留作紀錄。
