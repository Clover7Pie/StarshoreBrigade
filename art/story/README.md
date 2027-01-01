# 序章劇情圖與半身立繪

## 用圖紀錄

2026-12-24，本機 Codex 內建生圖，共 6 張，作廢 0 張。

| 圖 | 用途 | 秒數 | 提示詞 |
|---|---|---|---|
| town | 巨蟹替小鎮擋浪 | 81 | `prompts/town.txt` |
| rampage | 核心失控，封住航道 | 75 | `prompts/rampage.txt` |
| team | 千鳥先衝，焰華舉劍追 | 82 | `prompts/team.txt` |
| town-plate | 拿掉巨蟹的背景 | 49 | `prompts/town-plate.txt` |
| rampage-plate | 拿掉巨蟹的背景，順便修掉下方色帶 | 56 | `prompts/rampage-plate.txt` |
| team-plate | 拿掉兩人的背景，順便修掉下方白線 | 74 | `prompts/team-plate.txt` |

參考圖都是專案自己的定稿：角色定裝圖、巨蟹定稿、港口與暴風雨天空、劍。半身立繪和戰後的巨蟹沒有另外生圖，用的是票 05、06 的定稿。原始大圖放在 `.scratch/anime-overhaul/art-src/`，不進版控。

2026-12-25 加千鳥的夜間信使服（`chidori-night`），改圖 1 張，作廢 0 張，提示詞在 `art/characters/chidori/night-bust-prompt.txt`。素材代號是 `<角色>-<衣服>`，衣服代號和存檔的造型相同，程式會自動換上；沒有圖的衣服用原本那套。

2027-01-01 結局五張完整圖，共生 8 張，作廢 3 張。提示詞在 `prompts/<代號>.txt`，是實際送出的版本（`departure.txt` 是第一張，`blockade.txt` 是第三次）。

| 圖 | 用途 | 生了幾次 | 作廢原因 |
|---|---|---|---|
| reunion | 夜月和狼重逢 | 1 | |
| departure | 全隊再出發 | 2 | 第一張多畫了空白對話框，用改圖拿掉（`departure-fix.txt`） |
| homeworld | 夜月的故鄉被抽走光 | 1 | |
| blackout-end | 黑日裂開，光還回去 | 1 | |
| blockade | 巨蟹堵住逃走的小艇 | 3 | 三支鉗子；手臂接成一圈 |

同一天再各生一張拿掉前景的背景，共 5 張，作廢 0 張，提示詞在 `prompts/<代號>-plate.txt`。`blackout-end` 沒有人物，拿掉的是黑日的碎片。

提示詞不要寫「會被對話框蓋住」，有兩張真的畫出一個框；寫「下面三分之一只有地面」就好。一次最多附 5 張參考圖。

## 重做素材

需要 ImageMagick。

```
node art/characters/chidori/night.mjs          # 千鳥夜間信使服的六種表情，原圖更新時才要跑
node art/story/portraits.mjs [chidori chidori-night homura yukino yozuki]
node art/story/pictures.mjs [town rampage team crab-calm homeworld blackout-end reunion blockade departure]
node art/story/album.mjs                        # 片尾相片的背景
```

- `portraits.mjs`：一個角色一張拼圖，含身體、六種表情的臉、每種表情的閉眼版，以及會自己晃的零件（千鳥的辮子、焰華的鎚子吊飾）。閉眼格的透明度記的是眼睛範圍，眨眼只換那一塊。臉部格子的邊緣和身體完全相同，換表情時瀏海不會跳。五官位置寫在 `portraits/<角色>.json`。
- `pictures.mjs`：完整圖減背景圖，切成背景和前景，鏡頭移動時才有層次。結局五張的背景離人物遠的地方用完整圖的原畫素，只有人物後面用補畫的；要看切得乾不乾淨，設 `STORY_DEBUG=<資料夾>` 會多存一份 PNG。為了避開右上角的按鈕和對話框，`departure` 的天空往上拉高 46 像素，`homeworld` 的背景左右對調、夜月和小狼縮小站到山頂，腳邊的草是從背景剪來種的；兩張都沒有重新生圖。
- `album.mjs`：片尾相片的背景，從各首領戰場和劇情圖裁切、縮小後拼成一張，沒有另外生圖。巨蟹那格直接用 `town` 的原圖，牠本來就趴在外海。

## 加一段劇情

1. 新增 `src/game/story/scripts/<代號>/index.ts`，格式照現有三段，不必改程式。
2. 說話方式和不能用的詞在 `src/game/story/voices.ts`。
3. 開發站開 `?debug&story=<代號>&line=<第幾句>` 直接看那一句。
4. 跑 `npx vitest run tests/unit/story`。

新的劇情圖再加一份 `src/game/story/pictures/<代號>.ts`，寫鏡頭怎麼推、前景怎麼動。要在某一句推近，圖裡寫 `close`，劇本那一句加 `close: true`。

一段要換場景時，把下一幕寫成同資料夾的另一個檔，在第一幕加 `then`（例：`scripts/ending/`）。兩幕算同一段：全部看完，或在哪一幕略過，才記成看過。對話中要換天色，在那一句加 `sky`。

結局之後大家過得怎樣（片尾相片旁邊的字）在 `src/game/story/epilogue.ts`。

## 把全部對話匯出成一份

```
node art/story/dialogue.mjs <輸出檔.md>
```

依遊戲順序列出每一句是誰說的、什麼表情、在哪個事件，改完劇本從頭讀一遍用。
