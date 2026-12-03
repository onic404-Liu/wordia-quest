# 《單字王國大冒險 Wordia Quest 2.0》遊戲設計總藍圖與進度追蹤表 (GAME_DESIGN_PLAN.md)

> **核心推進原則**：
> **Stage A（Ch.1 垂直切片測試定型） → Stage B（教學內容與魔王機制深化） → Stage C（Ch.2～5 批次 32-bit Hi-Bit 美術升級） → Stage D（全破關平衡與發布）**
> 先把玩法、系統與單字規格 100% 鎖定，再批次產出第 2～5 章美術資產，避免改動規則導致大量圖片重切重畫。

---

## Stage A：第 1 章「垂直切片（Vertical Slice）」定型驗收（當下最優先）

### A1. 第 1 章核心體驗複測
- [x] 勇者 8 幀左右腳交叉行走動畫與 24 層紙娃娃配件同步 (`public/assets/sprites/hero/*.png`)
- [x] 換裝試衣間移除鏡子、中央紅毯聚光燈放大勇者 `1.85x` (`public/assets/interiors/wardrobe_room.png`, `src/components/InteriorScene.jsx`)
- [x] 單字寶箱貼地陰影、開啟後呈現乾淨空木箱 (`public/assets/sprites/props/chest.png`, `src/components/AdventureScreen.jsx`)
- [x] 四大技能定位與特效區隔（聽力斬半月波、拼字熾熱火球、句型純防禦減傷 60% AURA、彩虹終結技單字塊造句試煉）(`src/components/BattleScreen.jsx`)
- [x] 答錯選項立即變淺灰並鎖定不可再按 (`src/styles/game.css` `.is-dimmed`)
- [x] 移除小精靈串場對話、魔王戰進場語音延遲 `680ms` 播放
- [x] 擊敗魔王後點擊傳送門觸發「星光漩渦旋轉動畫」進入第 2 章
- [ ] 實機試玩驗收通過並建立黃金基準存檔點 (`git commit & push`)

### A2. 周邊系統巡檢（第 1 章內即可完整測試）
- [ ] **精靈溫室與養成介面** (`src/components/PetModal.jsx`)：餵食果實、三階段進化、戰鬥中精靈輔助技能手感
- [ ] **單字圖鑑與錯題複習** (`src/components/WordBookModal.jsx`)：熟練度星級、錯題標籤、慢速／正常發音
- [ ] **單字複習小遊戲** (`src/components/MinigameModal.jsx`)：記憶翻牌與接水果小遊戲體驗
- [ ] **成就與特殊獎勵** (`src/components/AchievementModal.jsx`)：成就解鎖通知與限定外觀穿戴

### A3. 管理員模式（Admin Panel，已決議範圍）
- 入口：連點標題 Logo 5 次，或網址 `?admin=1`
- 性質：第一版唯讀檢視 + 測試作弊工具（不可改資料）
- [ ] 抽出共用公式檔 `src/data/balance.js`（傷害／防禦／升級／護盾／大絕倍率），遊戲與管理頁共用同一份
- [ ] 分頁：數值公式 ｜ 單字庫（中英文、音節、例句、數量統計） ｜ 對話劇情 ｜ 怪物與經濟成長曲線試算 ｜ 裝備與精靈 ｜ 玩家存檔檢視 ｜ 題目產生器預覽 ｜ 內容完整度檢查 ｜ 學習數據報表（答對率、常錯字） ｜ 語音測試區 ｜ 資源盤點（圖檔清單）
- [ ] 測試工具：加金幣／升級、解鎖並傳送章節、秒殺魔王、重置寶箱與魔王、強制滿大絕能量

---

## Stage B：充實教學內容、自然語音引擎與遊戲性設計（Content, Voice & Systems）

- [ ] **B1. 單字與大絕招造句題庫擴充** (`src/data/curriculum.js`, `src/data/curriculumExtra.js`)
  - 確認 5 章單字表分級（低年級／高年級），並依各章節主題設計專屬「彩虹終結技單字塊造句題」。
- [ ] **B2. 自然語音發音引擎升級（待題庫定案後決定方案）** (`src/utils/audio.js`)
  - 架構候選：① 預烘焙 AI Neural MP3 題庫語音包 + 系統 Online Neural 備援 ／ ② 雲端即時 AI TTS API（OpenAI / ElevenLabs / Google / Gemini）+ 快取 ／ ③ 前端本地輕量 AI 模型（Kokoro WebGPU/WASM）。
  - 語言範圍候選：① 英文真人語音 + 中文高階系統自然女聲 ／ ② 中英文全套 AI 真人語音 ／ ③ 僅英文自然語音、中文改用 RPG 文字音效。
  - 修復 `src/utils/audio.js` 誤抓舊版 SAPI5 `Zira`/`David` 機械音與 `pitch: 1.05` 變調問題。
- [ ] **B3. 五大章節魔王特色機制（Boss Gimmicks）**
  - Ch.1 挑食大史萊姆王（標準入門）
  - Ch.2 迷路大熊王（迷霧遮罩干擾與破霧加成）
  - Ch.3 塗鴉粉筆魔王（拼字糾錯／技能切換考驗）
  - Ch.4 滴答時鐘守衛（限時快答連擊獎勵）
  - Ch.5 沈默魔王 Lord Mute（雙階段史詩綜合試煉）
- [ ] **B4. 經濟曲線與精靈技能差異化** (`src/data/itemsAndPets.js`)
  - 校準金幣、果實掉落與商店裝備定價曲線，確保每章都有明確收集目標。
- [ ] **B5. 章節 NPC 互動與魔王淨化台詞精修** (`src/data/storyData.js`)

---

## Stage C：第 2～5 章 32-bit Hi-Bit 視覺批次升級（Visual Pipeline）

- [x] **C0. 已完成資產**：Ch.1 全套資產、主角 24 層圖集、`wardrobe_room.png`、`lord_mute.png`
- [ ] **C1. 戶外橫向無縫道路全景背景（4 張）**：`forest`, `academy`, `town`, `castle` (`1024×448`)
- [ ] **C2. 室內場景（5 張）**：4 章休息屋 + `pet_greenhouse` (`960×448`)
- [ ] **C3. 第 2～5 章怪物／魔王／精靈／NPC 圖集**：7 隻怪物與魔王、4 隻三階進化精靈、4 位章節 NPC
- [ ] **C4. 單字與 UI 高清繪本圖示集**：`word_icons.png`、`ui_icons.png`、戰鬥特效圖集

---

## Stage D：全破關連貫測試、音效與正式發布（Polish & Release）

- [ ] **D1. Ch.1 ～ Ch.5 一鏡到底破關與存檔槽測試**
- [ ] **D2. 各章節 BGM 與戰鬥音效層次微調**
- [ ] **D3. 跨裝置 RWD 檢查、文件更新與最終部署**
