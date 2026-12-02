# Wordia Quest — 32-bit Hi-Bit Pixel 升級進度追蹤檔 (PROGRESS.md)

## 核心架構脈絡
- **視覺標準**：32-bit Hi-Bit Pixel（高密度像素群組、無強制 24 色降色、零品紅色邊去背）。
- **畫布規格**：
  - 標題全景：`960×320`
  - 冒險世界與室內場景：`960×448`（保留 `0..1800` 與 `0..480` 邏輯世界座標，確保既有 `localStorage` 存檔與 `curriculum.js` 節點零破壞相容）
  - 戰鬥舞台：`960×360`
- **冪等狀態檔**：`scripts/hibit_state.json`（以原始生圖 SHA-256 指紋紀錄已切格處理項目，重跑腳本自動跳過已完成資產）。

---

## Phase 1：第 1 章「果園新手村」完整閉環升級 Checklist

- [x] **1.1 素材去背、切格與紙娃娃錨點合成管線** (`scripts/process_hibit_phase1.py`, `scripts/hibit_state.json`)
  - 完成 `orchard.png` (`1024×448`)、`rest_orchard.png` (`960×448`)
  - 完成主角 `144×144×28` 動作底圖 + 5 髮型色階重映射 + 6 服裝色階重映射 + 6 帽子頭頂錨點 + 6 武器手部旋轉錨點
  - 完成果園怪物 (`slime`, `mushroom`, `slime_king`)、NPC (`granny_pip`)、精靈 (`pip` 蛋與三階)、道路建築道具 (`rest_house`, `shop_stall`, `chest`, `boss_gate`) 與 `manifest.json` 同步
- [x] **1.2 角色載入器與天氣丁達爾光影模組** (`src/art/spriteLoader.js`, `src/utils/weatherParticles.js`)
  - UI SpriteCanvas 支援動態 Hi-Bit 解析度 (`144×144` / `96×96`) 且維持原 UI 版面尺寸
  - 新增 `drawSoftShadow`, `drawSceneHero`, `drawScenePet`, `drawSceneMonster`, `drawSceneNpc`, `drawSceneProp`
  - 新增 `drawSunbeamsAndMotes` 動態斜射丁達爾陽光束與微塵星芒粒子
- [x] **1.3 全域畫布樣式與標題畫面升級** (`src/styles/game.css`, `src/components/TitleScreen.jsx`)
  - 升級標題畫布至 `960×320` 並疊加丁達爾晨曦光束與飄落花瓣
  - 更新 `.battle-bg-canvas` 比例至 `960 / 360` 與 `.map-thumb` 裁切適配
- [x] **1.4 冒險主畫面 `960×448` Hi-Bit 渲染升級** (`src/components/AdventureScreen.jsx`)
  - 升級畫布為 `960×448`；Hi-Bit 章節直接展現原畫石板泥土小徑（移除舊版純色色塊覆蓋）
  - 整合柔和橢圓環境光遮蔽陰影、丁達爾陽光束與全套 Hi-Bit 建築／NPC／怪物／主角／精靈
- [x] **1.5 室內場景 `960×448` Hi-Bit 渲染升級** (`src/components/InteriorScene.jsx`)
  - 升級畫布為 `960×448`；校準 `rest_orchard` 床鋪／茶桌／果園窗／壁爐／木門互動熱區
  - 實裝壁爐柔和暖光搖曳光暈＋火星粒子、窗邊斜射陽光微塵與熱蘋果汁蒸氣
- [x] **1.6 戰鬥舞台 `960×360` Hi-Bit 渲染升級** (`src/components/BattleScreen.jsx`)
  - 升級畫布為 `960×360`；滿版果園背景與石板路戰鬥舞台、丁達爾光影、放大法球／斬擊特效與果凍彈跳怪物表現
- [x] **1.7 整包建置驗證與實機預覽伺服器啟動**
  - 執行 `npm run build` 驗證通過，完成模組化 Git 存檔點，啟動預覽伺服器供實機驗收

---

## 後續批次待辦總覽（待 Phase 1 實機確認後推進）
- [ ] **Phase 2**：第 2~5 章戶外橫向全景背景（共 4 張：`forest`, `academy`, `town`, `castle`）
- [ ] **Phase 3**：剩餘 6 張室內場景（4 章休息屋 + `wardrobe_room` + `pet_greenhouse`）
- [ ] **Phase 4**：第 2~5 章怪物／Boss、4 隻進化精靈全階段、4 位章節 NPC 圖集（共 6 張）
- [ ] **Phase 5**：100 個國小英語單字圖示 (`5×5` ×4 張) ＋ UI 與戰鬥特效圖集（1 張）

---

## 交接注意事項（2026-12-02 更新）

### 1. 原始生圖不在 repo 中 ⚠️
- `scripts/process_hibit_phase1.py` 第 15~18 行讀取 4 張外部生圖：
  - `SRC_HERO_GEAR` → `Gemini_Generated_Image_o9np7wo9np7wo9np.png`（主角＋裝備）
  - `SRC_ORCHARD_CAST` → `Gemini_Generated_Image_k6cvrxk6cvrxk6cv.png`（果園怪物／NPC／精靈／道具）
  - `SRC_REST_ORCHARD` → `Gemini_Generated_Image_thoqscthoqscthoq.png`（果園休息屋室內）
  - `SRC_ORCHARD_BG` → `Gemini_Generated_Image_tbg5fetbg5fetbg5.png`（果園戶外背景）
- 路徑寫死為 `/home/antigravity/`，目前 repo 與開發機上皆**不存在**，因此此腳本無法重跑。
- 處理後的成品 PNG 已提交在 `public/assets/`，**遊戲本身可正常執行**；只有「重新處理素材」需要原圖。
- 建議：把原圖放入 `scripts/raw_bg/`（已被 `.gitignore` 排除）或另存雲端，並把腳本路徑改為相對路徑／參數。

### 2. 不要執行 `npm run build:assets` ⚠️
- `npm run build:assets`（= `scripts/build_all_assets.py`）是 **2.0 版舊 16-bit 程式化產生器**。
- 會覆寫：`public/assets/sprites/hero/*.png`、`public/assets/interiors/*.png`、`ui_icons.png`、`word_icons.png`，以及 **`public/assets/manifest.json`**（會清掉 `hiBit` / `hiBitChapters` / `hiBitInteriors` 旗標與 144px 幀尺寸）。
- 結果會讓已完成的 Phase 1 Hi-Bit 素材退回 16-bit。若誤跑，用 `git checkout -- public/assets` 還原。
- Hi-Bit 素材請只用 `scripts/process_hibit_phase1.py`（後續 Phase 依同模式新增 `process_hibit_phaseN.py`）。

### 3. 新舊素材混用現況（以 `manifest.json` 旗標判斷）
| 類別 | 已 Hi-Bit | 仍為 16-bit 舊版 |
|---|---|---|
| 章節背景 (`hiBitChapters`) | `orchard` | `forest`, `academy`, `town`, `castle` |
| 室內 (`hiBitInteriors`) | `rest_orchard` | 其餘 4 間休息屋、`wardrobe_room`, `pet_greenhouse` |
| 主角 | 全部（144×144，body + 23 件裝備圖層） | — |
| 怪物 | `slime`, `mushroom` (96px), `slime_king` (144px) | `fox_imp`, `eraser_bird`, `clock_bug`, `shadow_beast` (32px)；`bear_king`, `chalk_boss`, `clock_guard`, `lord_mute` (48px) |
| 精靈 | `pip` (96px) | `hooty`, `puff`, `ticky`, `lumi` (24px) |
| NPC | `granny_pip` | 其餘 4 位 |
| 圖集 | — | `ui_icons.png`, `word_icons.png` |

- 渲染端判斷邏輯：`src/art/spriteLoader.js` 以 `info.hiBit || frameW > 64`（精靈 > 48）決定走 Hi-Bit（平滑縮放）或舊版（`pixelated`）路徑；`AdventureScreen` / `BattleScreen` / `InteriorScene` 以 `manifest.hiBitChapters` / `hiBitInteriors` 決定是否套用新版場景繪製。
- 新增 Hi-Bit 素材時，務必在 manifest 對應項目加上 `hiBit: true` 與正確 `frameW/frameH`，並在 `hiBitChapters` / `hiBitInteriors` 登記。
- `outfit_green.png`、`style_brown.png` 只有約 2KB 是正常的：預設服裝／髮色已直接畫在 `body_sheet.png` 裡，這兩個檔只是空白圖層。

### 4. 文件尚未同步
- `README.md` 仍描述為「16-bit」，也沒提到 Hi-Bit 管線及上述 `build:assets` 風險；`package.json` description 也一樣。待 Phase 2 後一起更新。

### 5. 環境與驗證狀態
- 技術棧：React 19 + Vite 6；素材腳本需 Python 3 + `pillow` + `numpy`。
- 存檔：`localStorage`（`wordia_quest_accounts_v2`、`wordia_quest_slot_<id>_v2`，舊版 `wordia_quest_save_v1` 會自動遷移）。世界邏輯座標維持 `0..1800 × 0..480`，畫布升級不影響存檔。
- 2026-12-02 驗證：`npm ci && npx vite build` 通過（52 modules，JS 444KB / gzip 143KB）。
- 下一步：Phase 1 實機驗收 → 準備 Phase 2 四張章節背景原圖（生圖前先確認模型與張數）。
