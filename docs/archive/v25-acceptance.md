# 第 25 版十獸征討驗收

## 受測版本與環境

以本票隨附的正式建置驗收，戰鬥規則提交為 `a96fdcdf594b68a998b6e9f299edaf0563ad62ab`。環境為 Windows x64、Node.js 26.13.1、Playwright 1.66.0、Chromium 160.0.8195.19。

桌面使用 1280 × 720 與滑鼠、鍵盤。橫向觸控使用 844 × 390 與 Playwright 行動裝置觸控模擬。實機觸控未測。

## 測試結果

- `npm test` 通過 204 項規則與資料測試，並通過參考戰報及開場資料檢查。
- `npm run build` 通過型別、正式建置、網站產物清單與建置操作檢查。主分支的 17 個待發布檔案逐檔比對，均和受測建置相同。
- Playwright 共驗收 314 個案例。整合執行通過 313 個案例，補驗桌面回港案例後全數通過。修正案例在桌面與橫向觸控各重跑四次皆通過，另獨立重跑十獸接取、重試與追擊的 20 項案例皆通過。

## 難度證據

在包含登錄與配裝整合的正式建置上，使用種子 11–210 重跑 6,000 場。30 組摘要與每場結果皆與校準報告一致。重播 40 場四席同角、全員裝備星岸旅劍的指定勝場，結果及通關波數也逐場一致。戰鬥建置指紋為 `0e6c199c7774d2d7866053566dc7f721db6b69ad87b1e99d434b281d291cd902`。

## 修正與重跑

校準前 294 項瀏覽器測試中有 293 項通過。桌面「看板與世界地圖共用目標」逾時時，畫面已進戰鬥，測試在等待未開啟的回港確認。校準後初次整合執行也重現。這個案例改用全員手動，等候首招結束，再核對回港確認已開啟才離開。電腦交接與出招另由相關案例覆蓋。可在看板測試檔用 `--grep "看板與世界地圖共用目標"` 重跑桌面與觸控案例。

校準後，以原本的牌序與選牌重跑巨蟹三席接管、白龍終階星牌、炎蜥四階與九尾狐冰封，分別確認部分舊操作會讓首領留血或提早倒下。測試改用遊戲介面內的技能、追擊或配對，保留接管、進入第四階、重試與獎勵的檢查。各案可由下表對應的首領檔案重跑。

## 十六組情境

| 情境 | 驗收方式與可核對結果 |
| --- | --- |
| 新進度與選單 | [十獸實際出發](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/v25-acceptance.spec.ts) 從新進度在看板與地圖選目標，重開保留地圖與委託，直接進正式戰場。 |
| 編成與交接 | [五組編成](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/team-presets.spec.ts)、[分席配劍](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/seat-swords.spec.ts)與[電腦風格](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/cpu.spec.ts)核對重複角色、縮編、重開、混合操作與接管。 |
| 十把劍 | [劍技規則](../../tests/unit/swords.test.ts)與[工坊實戰](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/forge.spec.ts)逐把核對鍛造、首次配對資格、不同位置及同牌試劍。 |
| 十項被動 | [基礎被動](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/passives.spec.ts)、[防禦被動](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/guard-passives.spec.ts)與[攻擊被動](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/attack-passives.spec.ts)核對 16 充能、14 生命、受傷與恢復、同波首次觸發及重試。 |
| 巨蟹與白龍 | [戰鬥規則](../../tests/unit/encounter.test.ts)與[雙首領實戰](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/hunt.spec.ts)核對震碎、雙排破月、咆哮、反擊與提前擊殺。 |
| 炎蜥與九尾狐 | [爆裂印記](../../tests/unit/lava.test.ts)、[冰封](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/frost.spec.ts)核對額外承傷上限及凍牌的直接選取、連消和援護。 |
| 巨鹿與天鵬 | [寄生種子](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/forest.spec.ts)、[雷電共鳴](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/thunder.spec.ts)核對消兩顆回 4、致命時不回復、跨排補色與僅一次合擊。 |
| 帝蠍與蛛后 | [流沙移位](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/sand.spec.ts)、[蛛絲時序](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/web-links.spec.ts)核對方向、原牌身分、選牌、拖曳、並行、已收招和目標消失。 |
| 跨排歸屬 | [正式蛛后](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/silk.spec.ts)核對千鳥牽動焰華消火後的傷害、燃燒及充能，並確認共同收招等待待處理效果。 |
| 玄龜與追擊 | [岩甲倍率](../../tests/unit/stone.test.ts)核對第四階 10 點基礎傷害換算 6／14／14。[十獸實際出發](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/v25-acceptance.spec.ts)驗證續配、立即追擊與自動追擊。 |
| 魔狼與吸血 | [天象與傷害](../../tests/unit/eclipse.test.ts)核對月蝕、暗抗、孤狼之魂和狂暴結算 25 傷、回血 1、餘額 10。[魔狼實戰](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/eclipse.spec.ts)核對換波與電腦等候天象。 |
| 小額傷害 | [屬性傷害](../../tests/unit/damage.test.ts)核對四段弱傷 5、抗性 3、分色餘額與固定追加。 |
| 勝敗與重試 | [共鬥結算](../../tests/unit/encounter.test.ts)核對反擊與合擊救援及敗北。[十獸實際出發](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/v25-acceptance.spec.ts)在十獸各重試兩次比對牌序與標記，並核對相同第一對的出牌結果及首領生命。[報酬](../../tests/unit/records.test.ts)核對重複結果。 |
| 階段、圖鑑與報酬 | [雙首領實戰](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/hunt.spec.ts)及各首領專屬 Playwright 案例跑四階與跳階。[圖鑑](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/beast-codex.spec.ts)、[報酬](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/records.spec.ts)與[被動解鎖](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/passives.spec.ts)核對首勝和第三勝。 |
| 舊進度與轉移 | [備份與升版](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/save-upgrade.spec.ts)、[跨瀏覽器匯入](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/save-transfer.spec.ts)、[回港與試劍](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/party.spec.ts)核對預覽、取消、確認、拒寫與重新出發。 |
| 畫面與電腦 | [演出設定](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/stage.spec.ts)、[四席橫向拖曳](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/silk.spec.ts)與[電腦交接](https://github.com/Clover7Pie/StarshoreBrigade/blob/e92a03d30f8ee4f3ddda8551852b9907f3df1abd/tests/browser/cpu.spec.ts)核對三種演出、四種作戰風格、標記、輸入及正常收招。 |

十獸的固定參數、各組勝率與波數中位數、同角通關種子與重跑方式見[難度校準紀錄](../hunt-balance.md)。
