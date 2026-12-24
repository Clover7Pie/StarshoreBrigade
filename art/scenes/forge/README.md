# 工坊

工坊畫面（`src/game/screens/forge/`）的 3D 場景在 `src/game/stage/sets/forge/`。後牆和地板是一張手繪圖，鐵砧、木桶等小物件立在它前面；爐火晃動、飄起的火星、敲鐵的火花和白光由程式畫。

| 檔案 | 內容 |
|---|---|
| `stage/sets/forge/layout.ts` | 焰華、鐵砧、試劍夥伴站在哪 |
| `stage/sets/forge/set.ts` | 鏡位、光色、背景與小物件怎麼擺 |
| `stage/sets/forge/atlas.ts` | 小物件在圖集的位置，由腳本產生，不要手改 |
| `screens/forge/data.ts` | 劍的狀態、打造、裝備、劍技示意 |
| `screens/forge/view.ts` | 介面和打造演出 |
| `screens/forge/fx.ts` | 燒紅的鐵和火星 |

## 常做的修改

- **搬小物件**：改 `set.ts` 裡的 `set(名稱, x, z, 寬, 底部高度, 明暗)`。x 往右，z 越大越靠近鏡頭，單位公尺。
- **鐵砧**：砧面高度和左右位置在 `layout.ts`，要對上打鐵動作敲到的那一點。
- **換圖**：原始大圖放主專案的 `.scratch/anime-overhaul/art-src/scenes/forge/`（`room.png`、`props.png`、`ores.png`，不進版控），再跑 `node art/scenes/forge/make-textures.mjs`。需要 ImageMagick。`props.png` 是 3×2 格，`ores.png` 是 5×4 格，程式照格子切。
- **加一隻首領的素材圖示**：`screens/forge/view.ts` 的 `bossOrder` 是 `ores.png` 裡的排列順序。
- **劍的大圖和小圖示**：在 `art/swords/`。

提示詞在 `prompts/`，用圖紀錄在 `record.json`。
