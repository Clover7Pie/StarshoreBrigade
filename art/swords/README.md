# 劍

十一把：基本劍 `basic`，加十隻首領各一把（代號就是首領代號，名稱是 `src/hunt/roster.ts` 的 `blade`）。

| 東西 | 位置 |
|---|---|
| 資料 | `art/swords/<代號>/sword.json` |
| 成品（指令產生，不要手改） | `src/assets/swords/<代號>/` |
| 剪影格（指令產生，單元測試用） | `art/swords/silhouettes.json` |
| 提示詞、用圖紀錄 | `art/swords/prompts/`、`art/swords/record.json` |
| 原始大圖（不進版控） | `.scratch/anime-overhaul/art-src/` |

```
node scripts/art/swords.mjs          全部
node scripts/art/swords.mjs lava     只做一把
```

需要 ImageMagick，在專案根目錄執行。不要用 `puppet.mjs swords`：那是舊指令，只做手持圖，會把登記裡的大圖和圖示蓋掉（單元測試會抓到）。

## 成品

| 檔案 | 用途 | 規格 |
|---|---|---|
| `full.webp`、`small.webp` | 小人手上的劍 | 寬 800、400 |
| `large.webp` | 工坊大圖 | 寬 1200，原圖比例，劍尖朝右、水平 |
| `icon.webp` | 小圖示 | 128×128，斜放、深色邊加一圈光色 |

`asset.json` 的 `sword` 有握點以外的位置資料和光色：`light`（劍光由亮到暗）、`glow`（劍身發光、圖示外圈）。

## sword.json

| 欄位 | 意思 |
|---|---|
| `name` | 劍名 |
| `sheet`、`box` | 原圖，以及這把劍在圖上的 [x, y, 寬, 高] |
| `grip` | 握點：劍柄纏繩那一段的中間 |
| `tip` | 劍尖，要在握點的水平線附近 |
| `edge` | 護手外側、刃開始的 x |
| `scale` | 原圖 1 像素等於骨架幾像素。決定柄的粗細，新劍約 0.4～0.46 |
| `shorten` | 可省略。[從哪個 x 起, 長度倍率, 厚度倍率]：只收短（加厚）劍身 |
| `lift` | 可省略。圖示提亮，深色的劍用 1.4 |
| `light`、`glow` | 光色 |

## 加一把劍

1. 生圖：透明底、劍尖朝右、水平，柄要直、照現有劍的粗細，護手的裝飾往前或上下長，不要往後蓋住柄。刃外面不要光暈、火花（遊戲自己會發光）。
2. 寫 `sword.json`。首領的劍用首領代號。
3. 跑指令。
4. 開 `game.html?debug&puppet=chidori&sword=<代號>`（焰華是 `homura`），看待機和上撩揮中（`&act=slash&t=102`）：手指包住柄、護手不壓手。
5. 跑單元測試。

## 尺寸怎麼訂

- 握點到劍尖約 520～545 骨架像素。超過約 560，單膝跪地時劍尖會插進地裡（`tests/unit/puppet.test.ts` 會擋）。
- 柄的粗細靠 `scale`，長度靠 `shorten`：先定 `scale` 讓柄和別把一樣粗，劍身太長再收短。

## 常見問題

| 看到什麼 | 做法 |
|---|---|
| 圖片檢視器裡劍旁邊有紅黃藍雜點 | 多半是全透明像素裡的殘色。鋪上灰底再看，看不到就沒事 |
| 手握的位置偏前或偏後 | 調 `grip` 的 x |
| 護手壓到手 | `grip` 往左移，或 `scale` 加大 |
| 劍身像一條線 | `shorten` 加第三個數字加厚，厚度會慢慢加上去，不會有接縫 |
| 測試說剪影太像 | 改護手或劍身的輪廓重畫，不要放寬上限 |
| 測試說剪影是舊的 | 重跑 `swords.mjs` |
| 測試說光色太接近 | 改 `glow`，盡量維持和圖上發光的地方同色系 |
