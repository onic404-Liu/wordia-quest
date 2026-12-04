# 單字王國大冒險 Wordia Quest 2.0

專為台灣國小生設計的 **32-bit Hi-Bit 溫暖繪本像素風** 英文學習 RPG（React 19 + Vite 6）。玩家扮演拼字勇者，帶著會說話與 3 階段進化的精靈夥伴，在五大主題章節中探索城鎮與室內小屋、收集百字圖鑑與成就獎盃、透過低挫折戰鬥與複習小遊戲打敗沈默魔王！

## 核心特色

- **32-bit Hi-Bit 繪本像素美術（零 Emoji）**：主角 24 層紙娃娃換裝系統（28 幀動作）、五大章節橫向全景道路與 7 間可進入室內場景（5 章休息屋、換裝試衣間、精靈溫室）皆採統一繪本像素風格與暖深棕輪廓（`#2B1B24`）。
- **低挫折學習設計**：
  - 選聲引擎優先挑選自然/線上語音，避開機械音並支援正常／慢速發音。
  - 答錯自動顯示音節線索，連錯兩次顯示溫柔提示與字母磚發光指引；血量危急（≤30%）時出戰精靈會主動進行一次緊急救援；戰敗仍保留所有單字熟練度與獎勵並提供「滿血一鍵重戰」。
  - 五大魔王擁有「獎勵型特色機制」（果香應援、迷霧破散、換招加成、12 秒黃金快答無扣血懲罰、五水晶覺醒），鼓勵多練不同招式而非懲罰玩家。
- **完整教學與周邊系統**：100 個分級單字、各章主題彩虹終結技造句、5 隻差異化精靈（親密度最高 30 提供補血加成）、14 項成就獎盃、2 款複習小遊戲、3 槽本機存檔與內建管理員面板（`?admin=1` 或連點標題 Logo 5 次）。

## 啟動與測試

```powershell
# Windows PowerShell 建議使用 .cmd（避免執行原則擋下 npm.ps1）
npm.cmd ci
npm.cmd run dev
```

驗證測試與建置：

```powershell
npm.cmd test
npx.cmd vite build
```

## 維護與擴充指南（資料與程式碼分層）

需要調整教材或遊戲平衡時，只需修改對應資料檔並執行 `npm.cmd test` 驗證即可：

| 想要調整什麼 | 編輯哪個檔案 | 備註 |
| :--- | :--- | :--- |
| 100 個單字、章節座標 | `src/data/curriculum.js` | 保持既有節點 ID 與 `0..1800 × 0..480` 座標以維持存檔相容 |
| 句型填空、終結技造句題庫 | `src/data/curriculumExtra.js` | 支援依 `chapterId` 與 `grade`（`low`/`high`）分流 |
| 傷害、補血、精靈親密度、低挫折參數 | `src/data/balance.js` | 遊戲與管理員面板共用同一份公式 |
| 魔王特色機制 | `src/data/bossGimmicks.js` | 以魔王 `spriteId` 註冊，純獎勵型設計 |
| 裝備價格、精靈資訊 | `src/data/itemsAndPets.js` | 改價後跑 `npm.cmd test` 可確認經濟曲線規則 |
| 劇情台詞與 NPC 對話 | `src/data/storyData.js` | 用 `{{wordId}}` 標記可點擊發音的單字徽章 |

## Hi-Bit 美術管線注意事項

> **警告：請勿執行 `npm run build:assets`**！該指令為舊版 16-bit 程式化產生器，會覆寫 Hi-Bit 圖檔與 `public/assets/manifest.json`。若誤跑請立即執行 `git checkout -- public/assets` 還原。

後續若需處理新增的 Hi-Bit 原圖（放入 `scripts/raw_bg/`，需 Python 3 + `pillow` + `numpy`）：

```powershell
python scripts/process_hibit_phase2.py
```
