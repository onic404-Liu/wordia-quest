# AGENTS.md — AI 協作與交接規則（Claude Code / Antigravity 共用）

本專案由多個 AI 工具與人類（Onic Liu）輪流開發。開工前請先讀完本檔。

## 1. 文件分工（每份文件只有一個角色）

| 文件 | 內容 | 誰可以改 |
| :--- | :--- | :--- |
| `GAME_DESIGN_PLAN.md` | 做什麼、優先順序（Stage A～D 勾選表） | **人類決定**。AI 只在使用者同意後勾選或更新 |
| `PROGRESS.md` | 素材盤點、交接注意事項、已知地雷、每輪修正紀錄 | 誰做完誰更新 |
| `AGENTS.md`（本檔） | 協作規則與不可違反的約束 | 人類決定，AI 發現新地雷時提案後再改 |

## 2. 開工流程

1. `git pull`（確認上一位已 push）。
2. 讀 `GAME_DESIGN_PLAN.md` 找出目前 Stage 與待辦，讀 `PROGRESS.md` 的「交接注意事項」。
3. 重大決策（美術風格、範圍、Stage 順序、語音引擎）先問使用者，不要自行拍板。

## 3. 收工流程（交接）

1. 驗證：`npm ci && npx vite build` 必須通過；涉及畫面的改動盡量實際跑過。
2. 在 `PROGRESS.md` 新增一節交接紀錄，格式如下，並標明日期與作者：

   ```
   ### YYYY-MM-DD <Claude | Antigravity> 交接
   - 做了什麼 / 改了哪些檔案
   - 沒做完的項目
   - 已知風險或踩到的坑
   - 建議下一步
   ```
3. 若完成 `GAME_DESIGN_PLAN.md` 內的項目，經使用者確認後再勾選。
4. commit 訊息加來源前綴：`[claude]`、`[antigravity]` 或不加（人類自己改）。
5. push 後再通知使用者換下一位 AI。

## 4. 避免互相踩到

- **同一時間只讓一個 AI 動同一批檔案。**
- 需要平行作業時各開分支（`feat/claude-*`、`feat/antigravity-*`），完成後合併到 `main`，不要兩邊直接改 `main`。
- 不要 force-push，不要改寫他人 commit。

## 5. 專案地雷（不可違反）

- **禁止執行 `npm run build:assets`**：它是舊 16-bit 產生器，會覆寫 Hi-Bit 素材與 `public/assets/manifest.json`（清掉 `hiBit` 旗標）。誤跑時用 `git checkout -- public/assets` 還原。Hi-Bit 素材只能用 `scripts/process_hibit_phase*.py`。
- **原始生圖不在 repo**：`scripts/process_hibit_phase1.py` 讀取寫死的外部路徑，目前無法重跑；成品 PNG 已在 `public/assets/`，遊戲可正常執行。
- **存檔相容性**：世界邏輯座標維持 `0..1800 × 0..480`；`localStorage` 鍵 `wordia_quest_accounts_v2`、`wordia_quest_slot_<id>_v2` 不可更動；`curriculum.js` 節點不可破壞。
- **新增 Hi-Bit 素材**：manifest 對應項目要加 `hiBit: true` 與正確 `frameW/frameH`，並在 `hiBitChapters` / `hiBitInteriors` 登記。
- **冪等狀態檔**：`scripts/hibit_state.json` 以原圖 SHA-256 記錄已處理項目，不要手動刪改。
- **美術風格**：遵守 `PROGRESS.md` 的「Art Style Bible」（暖深棕輪廓 `#2B1B24`、禁純黑線、禁棋盤抖動、固定生圖鎖定詞）。
- 新增素材腳本依序命名 `process_hibit_phaseN.py`。

## 6. 技術備忘

- React 19 + Vite 6；素材腳本需 Python 3 + `pillow` + `numpy`。
- 常用指令：`npm run dev`、`npm run build`、`npm run preview`。
