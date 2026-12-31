# 共鬥模擬

在開發庫根目錄執行。模擬使用遊戲本身的戰鬥核心（`src/game/core/`），包含正式的討伐指令、電腦作戰風格、首領登錄和回港報酬。不畫任何畫面，時間和亂數都由模擬器給定，同一個種子會重現同樣的發牌、抽選和操作先後。

```sh
npm run test:hunt-sim -- --boss crab --boss dragon --crew 2 --crew 3 --crew 4 --seed 11 --count 10
npm run test:hunt-sim -- --seed 1 --count 100
npm run test:hunt-sim -- --replay reports/hunt-sim/run-XXXXXX/report.json --index 0
```

省略首領時，由正式登錄取得全部已接入的委託。省略人數時分成 2、3、4 人。每組從同一個種子依序取用 `count` 個種子。十隻首領各組 100 場時共 3,000 場。各局有獨立的亂數、時鐘及記憶體存檔。預設由同一套電腦決策操作所有席位，實際遊玩時 1P 由玩家手動操作。

百場以上預設使用至多四個工作執行緒。可用 `--jobs 1` 逐場執行。分組順序、種子與每局結果不受工作數影響。

報告寫入各自的 `reports/hunt-sim/run-XXXXXX/report.json`。包含原始碼提交、戰鬥建置指紋、每局設定、勝敗、波數和實際報酬。單局、指定 `--trace` 或異常時另記錄波初與結算快照，以及各次操作和虛擬時間。重跑若使用不同的戰鬥建置，指令會提示版本差異。

統計按首領與人數分組。勝率以全部場數為分母，勝場通關波數中位數只使用勝場。零勝場標記 `zeroWins` 且中位數為 `null`。正常敗北為 `loss`，沒有可執行的排程或十秒虛擬時間無進展為 `stuck`，到達指定波數上限為 `limit`。任何異常或重複領取報酬會令指令回傳非零狀態。

## 指定編成與操作

用 `--config 檔名.json` 讀取設定。可用 `teams` 為 2、3、4 人各指定一組席位，也可用 `team` 提供一組編成，由各人數取前幾席。每席可指定 `hero`、`weapon`、`passive`、`style` 和 `control`。角色使用 `chidori`、`homura`、`yukino`、`yozuki`，武器使用 `basic` 或首領代號，被動使用已實作被動的首領代號或 `null`。四種作戰風格為 `balanced`、`assault`、`guard`、`support`。

```json
{
  "bosses": ["crab", "dragon"],
  "crews": [2],
  "seed": 11,
  "count": 10,
  "teams": {
    "2": [
      { "hero": "chidori", "weapon": "basic", "style": "balanced" },
      { "hero": "homura", "weapon": "basic", "style": "balanced" }
    ]
  },
  "autoFollow": true,
  "effects": "simple",
  "retryWaves": [2],
  "waveLimit": 24
}
```

也可提供 `cases` 陣列，逐局指定 `boss`、`seed`、`team` 等條件。手動席位設 `"control": "manual"`，依順序加入 `actions`。例如 `{"wave":1,"seat":0,"kind":"pair","indices":[0,8]}` 會在第一波讓 1P 配對第 1 和第 9 張牌。其他指令為 `active`、`ward`、`finish`。席位與牌位索引從 0 起算。重試會走正式波初還原，若使用手動席位，操作清單須依順序提供重試後的指令。

## 和基準比對

改了戰鬥規則或核心後，用錄好的對局確認結果沒有跟著變：

```sh
npm run test:hunt-sim -- --baseline
```

錄檔由凍結的舊版產生，平常不重錄。經決定改過規則的局另存在 `tests/fixtures/battle-baseline/changed.jsonl`，第一行寫明改了哪條規則；目前只有「一個人打月冠白龍，打中一次就破月」的 16 局。之後再改規則時，先把規則和影響範圍寫進 `scripts/hunt-simulation/baseline.mjs` 的 `change`，再執行：

```sh
npm run test:hunt-sim -- --baseline --record-changed
```

範圍以外的局有變就不會寫檔。

同一批基準也在單元測試裡（`tests/unit/core-baseline.test.mjs`）。建置清單檢查（`scripts/check-pages.mjs`）會確認公開版本沒有模擬控制入口。
