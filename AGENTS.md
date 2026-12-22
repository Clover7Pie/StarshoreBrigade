# 星岸破魔團

遊戲開發與發布統一使用 [Clover7Pie/StarshoreBrigade](https://github.com/Clover7Pie/StarshoreBrigade) 公開專案。Git 提交標題和內文一律使用繁體中文。

交付遊戲版本時，將修改整合到 `main` 並推送，GitHub Actions 驗收一次，通過後自動更新試玩頁，不要再另外手動執行發布。半成品放在其他分支，只會驗收、不會發布。GitHub Pages 只部署通過測試和清單檢查的 `dist/`。發布後從[公開試玩頁](https://clover7pie.github.io/StarshoreBrigade/)確認更新，回覆時優先提供該網址。
