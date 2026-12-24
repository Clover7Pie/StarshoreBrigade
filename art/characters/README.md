# 小人素材生產線

小人由三種互不相識的資料組成：**衣服**（切好的零件圖＋對位資料）、**劍**（一張圖＋握點、劍尖、光色）、**動作**（只記錄骨頭怎麼動）。加一套衣服或一把劍，全部動作都能直接用。

| 東西 | 來源資料（進版控） | 成品（指令產生，不要手改） |
|---|---|---|
| 頭和手 | `art/characters/<角色>/puppet/head.json` | `src/assets/characters/<角色>/` |
| 衣服 | `art/characters/<角色>/puppet/outfits/<衣服>.json` | `src/assets/characters/<角色>-<衣服>/` |
| 劍 | `art/swords/<代號>/sword.json`；試作的三把在 `art/characters/puppet/swords/` | `src/assets/swords/<代號>/` |
| 動作 | `src/game/puppet/actions/<代號>.ts` | 同左 |
| 共用切線、骨架 | `art/characters/puppet/template.json`、`src/game/puppet/rig.ts` | |

原始大圖不進版控，路徑都寫成相對於 `.scratch/anime-overhaul/`。

## 指令

需要 ImageMagick，在專案根目錄執行，每次約 20 秒：

```
node scripts/art/puppet.mjs chidori              頭手和全部衣服
node scripts/art/puppet.mjs chidori night        只做一套衣服
node scripts/art/puppet.mjs fit chidori night    新衣服自動對位，數值寫回資料檔
node scripts/art/puppet.mjs swords [代號]         劍
```

缺圖、缺零件或缺數值時會停下，列出缺什麼、在哪個檔案。檢查圖在 `.scratch/puppet-check/`，四欄是：母圖、組裝結果、差異（越紅差越多）、切線。

## 看成果

`npm run dev`，開 `game.html?debug&puppet=chidori`。可以換衣服、劍、動作，逐格往前往後，或看連續出招。網址可加 `outfit`、`sword`、`act`、`t`（毫秒，停在那一刻）。
一般建置和公開版本不含這一頁；要在建置裡看就設 `VITE_PUPPET_VIEWER=1`。

## 加一套衣服

1. **母圖**：以現有母圖為參考，只改衣服，姿勢、比例、大小完全不動，1172×1342、透明底。
2. **零件圖**：以現有零件圖為版面參考，零件位置和左右都照舊。這兩張就是一套衣服的全部用圖。
3. 複製一份 `outfits/*.json`，改 `name`、`mother`、`parts`，把 `fit` 清成 `{}`。檔名就是代號。
4. 跑 `fit`。分數低於 0.3 的零件會提醒，要特別看。
5. 看檢查圖。切線沒貼齊衣服邊緣，就在 `cuts` 寫同名的線蓋過樣板；開口位置不對就改 `open` 的三個點。再跑一次，直到差異在 2% 上下。
6. 開檢視頁逐格看：腰帶下緣、兩條褲管、近側肩膀、背包後面、遠側袖子。

有長下擺的衣服，`cuts` 要另外寫 `coatN`、`coatF`（參考 `night.json`）。

## 加一把劍

1. 一張透明底的圖，劍尖朝右、水平，柄的粗細和長度照現有的劍，手才握得住。
2. 建 `art/swords/<代號>/sword.json`：`name`、`sheet`、`box`（在圖上的位置）、`grip`（劍柄中間）、`edge`（刃從哪個 x 開始）、`tip`（劍尖）、`scale`（握點到劍尖縮成 420～620 像素）、`light`（劍光由亮到暗三色）、`glow`（劍身發光色）。首領的劍用首領代號，基本劍是 `basic`。
3. 跑 `swords <代號>`，開檢視頁看握點。手指要包住劍柄，護手不能壓到手。

## 加一個動作

在 `src/game/puppet/actions/` 新增一個檔案，檔名就是代號，不必登記。可用的數值在 `pose.ts`，從站姿開始寫 `'S'`。

- 腳踩在地上（`ny`、`fy` 是 0）的期間，`nx`、`fx` 不能動。單元測試會抓腳滑。
- 要走多遠不要寫死：位移的進度寫在 `go`（身體）、`goN`、`goF`（兩隻腳），距離由播放的人給。
- 握劍的手舉過頭、會經過臉時，把 `tuck` 轉成 1，手臂和劍就畫在臉後面；放下來再轉回 0。在手臂沒碰到臉的時候轉，才不會看到前後互換。
- 橫掃的一刀經過鏡頭前時，把 `sl`、`l1`、`l2` 縮短，看起來才是平的（例如技能）。
- 上臂先動，前臂晚一點，劍再晚一點，才有甩出去的力道。
- 事件寫在 `moments`，揮中一定要標 `hit`，可以接下一招的時刻標 `recover`。擋到對手的攻擊標 `block`。
- 播完要停在最後姿勢就不寫 `next`（例如倒下）。最後姿勢離站姿很遠時寫 `leave`（毫秒），下一個動作會用這段時間接過去，不會瞬間彈起來。接過去時手和劍走最短的那一邊；那樣會讓劍掃過臉的話寫 `unwind: true`，照原路轉回去（例如勝利）。`blink` 可以寫超過長度的時間，停住時才會繼續眨眼。
- 不能出現任何衣服或劍的名字。換了動作就把每 0.05 秒的畫面都看過，特別是手臂經過身體前後的那幾格。
- 動作超出畫布時測試會說，放大 `puppet.ts` 的 `roomFor`。

## 加一個角色

1. 用同一個姿勢、同樣的頭身比畫母圖，再畫零件圖，以及一張頭和手：四種表情（一般、閉眼、喊、痛）、前髮、後髮、握劍的手、三隻空手。位置照千鳥的圖排，數值改最少。
2. 建 `art/characters/<角色>/puppet/head.json`，照千鳥的填。半閉眼由程式做，只要標眼睛的位置。
3. 關節位置、頭髮飄動或圖層和共用骨架不同時，寫在 `head.json` 的 `rig`，會蓋過 `src/game/puppet/rig.ts`；`joint` 和 `chains` 可以只寫不同的幾項。
4. 建衣服資料，跑 `fit`，照「加一套衣服」檢查。
5. 頭髮是一整條時放 `strips`，並在 `rig.chains` 加一條同名的鏈，`rig.layers` 決定前後順序。

頭低得很深時辮子會翹起來，就把那條鏈的 `follow` 寫小一點。頭型和千鳥差很多時，要重看 `slash`、`chop`、`heavy` 的 `tuck` 時刻。

共用骨架以千鳥的體型調整，還沒有第二位角色實際走過這個流程。

## 程式怎麼用

```ts
const puppet = await loadPuppet(scope, 'chidori', { outfit: 'courier', sword: 'basic' });
const standee = stage.stand(puppet.standing(2.4)).place(x);
puppet.play('dash', { ms: 250, move: 3, on: moment => { if (moment === 'end') puppet.play('slash', { ms: 300 }); } });
// 每格
puppet.follow(stage); puppet.advance(經過的毫秒 * 倍速); standee.place(x + puppet.travel);
```

`ms` 是整個動作的長度，事件會跟著縮放。時間只由 `advance` 推進。`puppet.edge(幾毫秒前)` 給劍身的位置，畫劍光用。面向左邊時 `standee.face('left')`，`travel` 要自己反過來減。

騰空時腳下的影子由 `draw` 自動算好交給場景，不用另外處理。
