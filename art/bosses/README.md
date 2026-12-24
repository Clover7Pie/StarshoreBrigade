# 首領素材與動作

一隻首領＝一份對位資料、一張零件圖集、一份骨架、幾個動作檔。第一隻是巨蟹（`crab`），其他首領照著做。

## 檔案在哪裡

| 內容 | 位置 |
| --- | --- |
| 零件的位置、關節、上下層 | `art/bosses/<代號>/parts.json` |
| 四個階段的顏色、發光、附加零件 | `art/bosses/<代號>/stages.json` |
| 補零件的設定 | `art/bosses/<代號>/boss.json` |
| 做好的圖集（不要手改） | `src/assets/bosses/<代號>/` |
| 骨架與動作 | `src/game/bosses/<代號>/index.ts`、`actions/*.ts` |
| 原始大圖（不進版控） | 主專案 `.scratch/anime-overhaul/art-src/bosses/<代號>/` |

座標一律用定稿圖的像素（1536×1024，y 向下）。

## 做一隻新首領

1. 準備好三份 JSON 和原始大圖，執行 `node scripts/art/boss.mjs <代號>`，約 40 秒。缺東西會逐條列出在哪個檔案。
2. 看 `.scratch/boss-check/` 的檢查圖。「差異」紅色的地方就是組回去和定稿不同；「零件」用來看切口、殘線和補畫的地方。
3. 複製 `src/game/bosses/crab/index.ts`，改骨架：地面高度、身體範圍、每隻腳的腳尖、會晃的零件、特效用的點。
4. 在 `actions/` 加動作，至少要有 `idle`。檔名就是動作代號，不用另外登記。
5. 跑 `npx vitest run tests/unit/boss.test.ts`，每一隻首領都會自動檢查。會碰到地的零件要在測試的 `low` 加上最低的幾個點。
6. 開發站打開 `game.html?debug&boss=<代號>` 逐格看。可加 `&act=claws&form=2&t=1000&alone`。

`boss.json` 補零件的設定：

- `sockets`：關節開口補成有深度的圓洞。
- `flats`：平塗的補畫色塊改成三階明暗。
- `erase`：擦掉拆圖留下的殘線。
- `blot`：把夾在接縫裡的亮邊塗成描邊色。
- `extend`：把被遮住的底部往下延伸。
- `covers`：從身體剪一片蓋在前面，遮住延伸的底部。

## 寫動作

每個數值是一串 `[秒, 數值, 緩動]`，沒寫到的數值維持定稿姿勢。

- 零件：`<零件>.r`（度）、`.x`、`.y`、`.s`、`.sx`、`.sy`。
- 腳：`<腳>.x`、`<腳>.y`，移動的是腳尖，膝蓋會自己彎。要橫移一定要先抬起來，否則載入時就報錯。
- 整隻：`lift` 離地、`turn` 轉身、`nod` 低頭、`puff` 鼓起、`glow` 發光、`tide` 腳下的水漲多高。
- `moments` 是事件：`launch` 出手、`hit` 命中、`land` 落地、`recover` 收勢；`end` 會自動加上。
- `holds` 是命中停頓。

常見問題：

- **巨蟹的手臂朝左**，轉正的度數是往上抬，轉負的是往下。
- **鉗子插進地裡**：身體每下沉一點，整條手臂都會跟著下沉，要把肩、肘、腕往回轉。
- **腳被拉得很長**：身體移動時腳還釘在原地。讓那隻腳先抬起來，跟著身體踏一步。
- **臉被大鉗擋住**：要舉高時轉手腕，再把 `shoulder.x` 往前推，不要整條手臂往回折。

## 在畫面裡使用

```ts
const boss = await loadBoss(scope, 'crab', (moment, action, ms) => { … });
boss.join(stage, { x: 3.4, z: -3.4 });
boss.play('claws', { ms: 1200, on: moment => { if (moment === 'hit') … } });
boss.advance(經過的毫秒);   // 每格一次
boss.form(2, 600);          // 換到第三階，花 0.6 秒
boss.where('clash');        // 特效位置，公尺
```

`scope` 釋放時會一起收掉。`play()` 隨時可以打斷前一個動作；播完會自己接 `next`，通常是待機。
