# 星岸破魔團

遊戲開發與發布統一使用 [Clover7Pie/StarshoreBrigade](https://github.com/Clover7Pie/StarshoreBrigade) 公開專案。Git 提交標題和內文一律使用繁體中文。

交付遊戲版本時，將修改整合到 `main` 並推送，GitHub Actions 驗收一次，通過後自動更新試玩頁，不要再另外手動執行發布。半成品放在其他分支，只會驗收、不會發布。GitHub Pages 只部署通過測試和清單檢查的 `dist/`。發布後從[公開試玩頁](https://clover7pie.github.io/StarshoreBrigade/)確認更新，回覆時優先提供該網址。

完整測試只在雲端跑一次。本機推送前跑型別檢查、單元測試，以及與這次修改有關的瀏覽器測試即可，不要在本機重跑完整瀏覽器測試；這條優先於 skill 裡「最後執行完整測試套件」的要求。推送後等雲端結果，沒通過就修正再推送。
