# 星岸港

標題、港口畫面和序章共用這個 3D 場景（`src/game/stage/sets/harbor/`）。建築、樹和船是手繪圖，立在 3D 位置上；天空、海、地面和小動態由程式畫。

| 檔案 | 內容 |
|---|---|
| `layout.ts` | 東西擺在哪、燈在圖上的哪裡。港口畫面用同一份資料決定名牌位置和點到哪一棟 |
| `moods.ts` | 五種天色：晴朗、黃昏、陰天、黑日、放晴。順序和 `src/game/port/places.ts` 的 `skies` 相同 |
| `set.ts` | 鏡位和走動路線 |
| `cards.ts` | 立著的手繪圖、對岸的小鎮、布幡擺動、被指到時發亮 |
| `life.ts` | 燈光、爐火、煙、火星、書頁、海鷗、花瓣、雨 |
| `sky.ts`、`sea.ts`、`ground.ts`、`props.ts` | 天空、海、石板地和影子、欄杆與燈塔與旗子 |
| `atlas.ts` | 每一塊圖在圖集的位置，由腳本產生，不要手改 |

## 常做的修改

- **搬東西**：改 `layout.ts`。x 往右，z 越大越靠近鏡頭，單位公尺。小人的站位在 `src/game/port/people.ts`。
- **改天色**：只改 `moods.ts` 的顏色和數字，建築、海、地面和角色會一起變。切換用 `stage.phase(第幾種, 秒數)`。
- **加一棟能點的建築**：`layout.ts` 的 `BuildingId`、`buildingIds`、`buildings` 加一筆，`set.ts` 加同名鏡位，`src/game/port/places.ts` 加一筆。`cards.ts` 的 `hot` 是四個數字，超過四棟要改成陣列。
- **換圖**：原始大圖放主專案的 `.scratch/anime-overhaul/art-src/scenes/harbor/`（不進版控），再跑 `node art/scenes/harbor/make-textures.mjs`。需要 ImageMagick。

提示詞在 `prompts/`，用圖紀錄在 `record.json`。
