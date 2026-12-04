# 瀏覽器測試（e2e）

用真的瀏覽器操作遊戲並讀回存檔，確認數值與流程。需要 Playwright（本專案不內建）。

```bash
npm run build
npx vite preview --port 4173 &
node tests/e2e/battle.e2e.cjs        # 戰鬥：四技能數值、答錯扣血、連點、重新整理後存檔
node tests/e2e/minigame-pet.e2e.cjs  # 小遊戲訂正規則、精靈滿階、圖鑑統計
node tests/e2e/admin.e2e.cjs         # 管理員面板 12 分頁、測試工具、兩種入口
node tests/e2e/chapter1.e2e.cjs      # 第 1 章從頭玩：寶箱、3 怪、魔王、解鎖第 2 章、傳送門
```

腳本結束時印出 PASS/FAIL；`battle.e2e.cjs`、`chapter1.e2e.cjs` 有任何失敗會以非 0 結束。截圖輸出到系統暫存資料夾。
