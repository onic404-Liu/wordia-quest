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
