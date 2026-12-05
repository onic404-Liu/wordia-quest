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

## 目前圖庫資產盤點（最後刷新：2026-12-02 • Commit `af6fc7e`）
- **總計 PNG 圖檔**：81 張（皆登錄於 `public/assets/manifest.json`）
- **已升級 32-bit Hi-Bit**：
  - 場景／室內：`orchard`、`rest_orchard`
  - 主角紙娃娃：`body_sheet` + 23 個圖層（`144×144`，28 格）
  - 精靈：`pip`（`96×96`，蛋與 S1~S3）
  - 怪物／Boss：`slime` (`96×96`)、`mushroom` (`96×96`)、`slime_king` (`144×144`)
  - NPC：`granny_pip` (`96×96`)
  - 建築／道具：`chest` (`96×96`)、`rest_house` (`168×168`)、`shop_stall` (`152×152`)、`boss_gate` (`160×168`)
- **尚待升級（維持原 16-bit 規格）**：
  - 場景／室內：`forest`, `academy`, `town`, `castle` 及 6 張室內圖
  - 精靈：`hooty`, `puff`, `ticky`, `lumi`（`24×24`）
  - 怪物／Boss：`fox_imp`, `eraser_bird`, `clock_bug`, `shadow_beast`（`32×32`）；`bear_king`, `chalk_boss`, `clock_guard`, `lord_mute`（`48×48`）
  - NPC：`ranger_leo`, `miss_lily`, `grandpa_clock`, `light_owl`（`32×32`）
  - 特效與圖集：`fx_sheet`, `fx_anim_sheet`, `boss_fx_sheet`（`32×32`）；`ui_icons.png`（52 圖示）、`word_icons.png`（100 圖示）

---

## 跨章節美術風格基準與對齊規範（Art Style Bible）

> **核心美學定義**：「溫暖歐風童話繪本感 × 32-bit 高密度 Hi-Bit 像素藝術（Ghibli / 聖劍傳說 *Legend of Mana* / *Sea of Stars* 繪本像素風）」

### 1. 六大視覺基因（Style DNA）
1. **暖深棕輪廓線（Warm Umber Outlines）**：外輪廓統一採用深暖棕／深梅紫（`#2B1B24` ～ `#3B2621`）封閉細線，內部材質採同色系深色描邊（Sel-out），**禁止使用刺眼純黑線（`#000000`）**。
2. **32-bit 繪本級像素簇（Painterly Hi-Bit Pixel Art）**：保留清晰的手繪像素顆粒簇與磚瓦、木紋、葉簇塊面感，允許 4～6 階平滑色階與柔和空氣透視；**禁止復古網點抖動（No harsh checkerboard dithering）**。
3. **高明度暖光與有色溫陰影**：亮部呈暖奶油色澤，陰影處維持環境色溫（暖棕、青綠或淡紫灰），不出現混濁髒灰或死黑；室內具備明確的「窗外自然光束 × 室內暖橘火光」冷暖雙光源對比。
4. **戶外橫向捲軸 4 層景深鐵律（`1024×448`）**：
   - **遠景（上 30%）**：柔和雲層與空氣透視遠山／天際線。
   - **中遠景（中上）**：具縱深感的章節地標景觀。
   - **中景主體（中下）**：歐風童話建築、柵欄、樹木簇，窗戶透出溫暖黃光。
   - **前景行走舞台（底部 18%～20%，`y ≈ 360..448`）**：平坦寬敞的可行走石板／泥土道路，最下緣僅壓極窄的前景草花碎石收邊（不遮擋角色腳步）。
5. **室內三面牆透視盒鐵律（`960×448`）**：
   - 對稱單點透視剖面：上方外露深色木樑屋頂、左右斜牆、後牆中央風景窗（透出該章戶外景色）、下方溫暖木／石地板（`FLOOR_Y ≈ 388px`）。
   - 休息屋固定動線：**左區床鋪 → 左中茶桌點心 → 正中風景窗 → 右中壁爐／主題火源 → 最右側拱形木門出口**。
6. **2～2.5 頭身圓潤 Chibi 角色比例**：國小學童友善繪本風，大眼高光、柔和腮紅、剪影圓潤；反派與暗影怪物亦維持「調皮神祕童話反派」造型與飽和奇幻色調，避免恐怖寫實風格。

### 2. 第 2～5 章色調與材質延伸對照表
| 章節 | 主題 | 對齊第一章的色調與光影設定 | 底部道路材質（`y≈360..448`） |
| :--- | :--- | :--- | :--- |
| **Ch.2 迷霧動物森林** (`forest`) | 晨霧巨木與林間木屋 | 翠綠樹冠、藍綠薄霧空氣透視、穿透樹梢的金綠丁達爾光束、蘑菇燈與木屋暖窗光 | 鋪有青苔石板與落葉的林間泥土小徑 |
| **Ch.3 魔法學院城** (`academy`) | 歐風石造魔法學園 | 薰衣草紫與晴空藍屋頂、象牙白石牆、彩繪玻璃暖金光、藤蔓書塔與漂浮微光 | 整齊淺米灰學院石磚大道，路緣點綴魔法小花與星塵草皮 |
| **Ch.4 時光小鎮** (`town`) | 黃昏鐘樓與齒輪烘焙街 | 琥珀夕陽漫射金橘天空、紅磚半木構造店鋪、黃銅齒輪鐘樓地標、麵包坊與街燈暖光 | 暖紅棕鵝卵石街道，前景路緣有黃昏小草與石磚邊界 |
| **Ch.5 沈默魔王城** (`castle`) | 星夜月光童話古堡 | 高彩度通透深靛紫星空（非死黑）、柔和滿月背光、銀灰石砌哥德童話尖塔、紫金魔法燭火 | 藍紫色月光石板長廊／城門石橋，邊緣點綴星光水晶簇 |

### 3. 生圖固定風格鎖定詞（Prompt Anchors）
- **場景／室內通用鎖定詞（Scene Style Anchor）**：
  ```text
  32-bit hi-bit pixel art, lush storybook fantasy RPG aesthetic inspired by Legend of Mana and Sea of Stars, warm dark-umber outlines (#2B1B24) instead of pure black, rich hand-crafted pixel clusters with smooth painterly 32-bit color ramps, no harsh dithering, cozy European fairytale craftsmanship, soft volumetric atmospheric depth, warm inviting window glow, crisp pixel details.
  ```
- **角色／怪物／NPC 去背圖表鎖定詞（Sprite Sheet Style Anchor）**：
  ```text
  32-bit hi-bit pixel art sprite sheet on solid flat #FF00FF magenta background, cute 2.5-head chibi fairytale RPG proportions, clean closed dark-umber (#2B1B24) pixel outlines, zero anti-aliasing or glow spill into the #FF00FF background, vibrant storybook shading, charming kid-friendly expression.
  ```

### 4. Phase 2～5 程式碼銜接檢查點
- **Phase 2（`src/utils/weatherParticles.js`）**：Ch.3～5 升級 Hi-Bit 背景後，移除舊版 16-bit 方塊程式地標（旗幟、`drawClockTowerLandmark`、`drawPurpleTorch`），改由原畫呈現建築並疊加柔和 Hi-Bit 光暈與粒子。
- **Phase 3（`src/components/InteriorScene.jsx`）**：將目前寫死給 `rest_orchard` 的壁爐／蒸氣座標改為依各章休息屋配置專屬光影；`wardrobe_room` 全身鏡裁切區（邏輯 `x=218..262, y=58..146`）與 `pet_greenhouse` 熱區需與新圖構圖對齊。
- **Phase 5（`src/art/spriteLoader.js` & `src/components/BattleScreen.jsx`）**：將 `PixelIcon` / `PixelWordIcon` 寫死的 `size / 16` 改為 `size / cell.w` 動態縮放；將 `BattleScreen` 特效裁切寫死的 `32×32` 改為讀取 `fxAnimInfo.frameW` / `frameH`。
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

### 6. 2026-12-03 第 1 章試玩修正輪（commit 2f50c7d，tag v0.1-chapter1）
- 追蹤主文件已改為 [GAME_DESIGN_PLAN.md](GAME_DESIGN_PLAN.md)（Stage A～D 勾選表），本檔保留素材與交接資訊。
- 素材變更（`scripts/fix_phase1_feedback.py` 產生）：勇者 8 幀交叉步行走圖集（24 檔）、開啟後為空的 `chest.png`、無鏡子的 `wardrobe_room.png`、`lord_mute` Hi-Bit 版、orchard 無縫道路背景。
- 程式變更：揮劍半月波、拼字火球、句型護盾（減傷 60%／3 次／補 8 HP，不造成傷害）、大絕招單字塊造句、答錯選項鎖定、Boss 英文延遲唸出、傳送門旋轉過場、移除試衣鏡並放大勇者、移除精靈串場對話。
- 待辦：A1 實機驗收、A2 周邊系統巡檢、A3 管理員面板（已決議，尚未實作）。語音引擎於 B2 決定。

### 2026-12-03 Claude 交接
- 做了什麼：新增 `AGENTS.md`／`CLAUDE.md`（多 AI 協作規則，PR #2）；完成 A2 周邊系統自動化巡檢，結果與更新計畫寫入 `GAME_DESIGN_PLAN.md` 的「A2 巡檢結果與更新計畫」。
- 後續完成：A2-1～A2-6（補 CSS、抓果實定位、精靈滿階停止餵食、親密度顯示、小遊戲只有第一次答對才訂正、補字不進圖鑑、圖鑑改「已收集」並加精熟數），瀏覽器自動化驗證通過。
- 沒做完：A2-7（等 B4）、A2-8（併入 A1 試玩）；A2 四個大項待 A1 實機試玩後勾選。
- 已知風險：巡檢範圍外仍有未定義樣式的 class（存檔切換 `account-slot-*`、世界地圖 `is-current`、戰鬥 `hp-bar-track`、室內 `is-transitioning`、`is-dim`/`is-lit`）；小遊戲給精靈的 XP 不受 80 上限限制（顯示已處理，不影響遊玩）。
- 建議下一步：A1 實機試玩，順便確認小遊戲與精靈溫室手感。
- 合併狀態（2026-12-04 更新）：PR #1（`.agents/environment.json`）、PR #2（協作規則）、PR #3（A2-1～A2-6 修正）皆已合併進 `main`（`87caaee`），目前沒有未合併的分支。
- 目前進度：Stage A —— A1 剩「實機試玩驗收並建立黃金基準存檔點」；A2 子項 A2-1～A2-6 完成，A2-7、A2-8 待辦；A3 管理員面板尚未開始。

### 2026-12-04 Claude 交接
- 做了什麼：
  - A3-1：公式集中到 `src/data/balance.js`（與舊公式比對約 3 萬組輸入完全一致）。
  - 依使用者的 PM 協作計畫：補上「熟練度越高越少出現」的複習規則；加入 `npm test`（Vitest，79 個測試，故意改壞公式時測試會失敗）。對照表寫在 `GAME_DESIGN_PLAN.md` A4。
  - A3 管理員面板開工：`src/utils/adminCheats.js`（測試開關）、`src/data/contentChecks.js`（內容完整度檢查）、`src/components/admin/BalanceTabs.jsx`（數值公式、經濟試算分頁）。
- 沒做完：
  - 管理員面板還沒接上畫面：缺 `AdminPanel.jsx` 外殼、其餘分頁（單字庫、劇情、裝備精靈、存檔、題目預覽、完整度、學習報表、語音、資源）、`?admin=1` 與連點 Logo 入口、戰鬥接上一擊秒殺／大絕全滿開關、CSS。
  - 新出題規則只跑過單元測試，尚未在瀏覽器實際戰鬥中確認。
  - A1 自動化試玩尚未做。
- 已知風險：出題函式參數改成物件 `{ wrongWords, mastery, recentIds }`，之後新增呼叫處要用新格式。錯題出現機率從固定 25% 變成權重 ×3（20 字中有 3 個錯題時約 35%）。
- 建議下一步：完成管理員面板 → A1 自動化試玩（含戰鬥整合測試）→ 請使用者回答 A4 的待決事項。
- 後續（同日）：管理員面板完成並通過瀏覽器驗證（見 `GAME_DESIGN_PLAN.md` A3）。入口 `?admin=1` 或連點 Logo 5 次。新出題規則已在實際戰鬥中跑過。下一步：A1 自動化試玩、請使用者回答 A4 待決事項、開 PR 合併進 `main`。

### 2026-12-04 Claude 交接（第 2 段，Sonnet）
- 做了什麼：
  - 小遊戲獎勵規則抽成 `src/utils/minigameRewards.js`，加 11 個單元測試（`npm test` 共 90 個）。
  - 新增瀏覽器測試 `tests/e2e/`（說明見該資料夾 README）：`battle`（25 項：答錯扣 8、答對 26、連點只算一次、句型護盾 +8 與減傷、火球 32、分類回復、Pip 支援技、勝利獎勵、重新整理後存檔）、`chapter1`（9 項：寶箱 +35G/+2 果實、3 怪＋魔王、解鎖第 2 章、傳送門、Pip XP）、`minigame-pet`、`admin`。
  - A1 試玩改以自動化驗收；A2 四個大項、A2-8 勾選。
- 沒做完：A2-7（等 B4）；其餘 4 隻精靈的支援技未逐一測；拼字留空送出的邊界測試；真人手感試玩。
- 已知風險：e2e 腳本用 React 內部 fiber 讀題目（讀 `__reactFiber`），React 大改版可能失效；腳本需自行安裝 Playwright。
- 建議下一步：請使用者回答 A4 待決事項；進入 Stage B（B4 經濟曲線先做：第 1 章打完累計 238G，商店全買得起）。

### 2026-12-04 Claude 交接（第 3 段，Sonnet）
- 做了什麼：B4 裝備定價。使用者決定「戰鬥公式維持現狀、裝備依章節拉高價格」。15 件商店裝備改價（最便宜 40G、最貴 520G，總價 3400G），金幣試算抽成 `src/data/economy.js`，驗收規則 6 條寫在 `tests/economy.test.js`（`npm test` 共 96 個；故意改回舊低價會有 4 個測試失敗）。
- 沒做完：精靈蛋價、精靈支援技差異化、親密度用途（A2-7）；A4 其他待決事項（圖片與發音來源、家長報告、題庫試算表）。
- 已知風險：價格只依「每章故事金幣」算，沒把小遊戲每日金幣算進去；若實際玩起來覺得太貴，改 `src/data/itemsAndPets.js` 的 price 後跑 `npm test` 即可確認規則仍成立。
- 建議下一步：精靈蛋價與支援技、B1 題庫對照官方單字表、或請使用者回答 A4 其餘問題。

### 2026-12-04 Antigravity 交接
- 做了什麼：
  - **Stage B（玩法、語音與低挫折體驗）**：
    - B2 語音升級（`src/utils/audio.js`、`tests/audio.test.js`）：實作 `scoreVoice`/`pickBestVoice`/`getVoiceDiagnostics`，優先 Natural/Online/Google/Samantha 與 `zh-TW` HsiaoChen，壓低舊版 SAPI5（Zira/David 等）權重並修正 `pitch: 1.0`。
    - B1 主題終結技（`src/data/curriculumExtra.js`、`src/utils/questionGen.js`、`tests/questionGen.test.js`）：為全 5 章補齊各至少 2 低年級／2 高年級共 21 題主題造句，並依章節抽題。
    - B3 五大魔王獎勵型特色機制（`src/data/bossGimmicks.js`、`tests/bossGimmicks.test.js`、`src/components/BattleScreen.jsx`）：`slime_king` 連對應援補血、`bear_king` 破霧增傷與畫布薄霧、`chalk_boss` 換招增傷與額外大絕能量、`clock_guard` 12 秒黃金快答獎勵（超時無扣血懲罰）、`lord_mute` 半血五水晶祝福覺醒。
    - B4 親密度實用化與低挫折保護（`src/data/balance.js`、`src/components/PetModal.jsx`、`src/components/BattleScreen.jsx`、`src/styles/game.css`、`tests/balance.test.js`）：親密度上限 30、每 5 點 +2 夥伴補血；連錯自動顯示音節／溫柔提示與字母磚高亮；HP ≤ 30% 時精靈自動救援一次；戰敗保留熟練度＋贈送 10G 鼓勵金幣＋一鍵滿血重戰。
  - **Stage C（C1 + C2 全五章場景與全 7 間室內 Hi-Bit 升級）**：
    - 產出第 2～5 章戶外全景（`forest`, `academy`, `town`, `castle`，`1024×448`）與 5 間室內場景（`rest_forest`, `rest_academy`, `rest_town`, `rest_castle`, `pet_greenhouse`，`960×448`），原圖存於 `scripts/raw_bg/`（未入 git）。
    - 新增可重複執行之 `scripts/process_hibit_phase2.py`，寫入 `public/assets/` 與 `scripts/hibit_state.json`，並將 `public/assets/manifest.json` 的 `hiBitChapters`（全 5 章）與 `hiBitInteriors`（全 7 間）全數開啟；更新 `src/utils/weatherParticles.js` 與 `src/components/InteriorScene.jsx` 配合新圖。
  - **Stage D（章節 BGM 與維護文件）**：
    - `src/utils/audio.js` + `src/components/AdventureScreen.jsx` 加入五章專屬曲調 `bgmPlayer.setChapter(chapter.id)`。
    - 更新 `package.json`、`README.md`（補上可維護性對照表與 `build:assets` 警告）與 `src/App.jsx` 載入提示文字。
- 沒做完的項目：
  - **C3 第 2～5 章角色／怪物／精靈／NPC 圖集（7 張）**：`image-generator` 在產生時達到 5 小時配額上限（HTTP 429），故 `fox_imp`、`eraser_bird`、`clock_bug`、`shadow_beast`、`bear_king`、`chalk_boss`、`clock_guard`、`ranger_leo`、`miss_lily`、`grandpa_clock`、`light_owl` 及 `hooty`/`puff`/`ticky`/`lumi` 仍沿用既有可玩 sprite；`scripts/process_hibit_phase2.py` 已寫好 C3 自動切片掛鉤，待配額重置補入 `scripts/raw_bg/sheet_*.png` 後重跑即可。
  - C4（`word_icons.png` / `ui_icons.png`）、D1/D3 實機瀏覽器全五章跑測、`GAME_DESIGN_PLAN.md` 勾選（依規則需人類確認後勾選）。
- 已知風險或踩到的坑：
  - Windows PowerShell 因執行原則限制需使用 `npm.cmd` / `npx.cmd`（不能直接跑 `npm` / `npx`）。
  - 實作 `BattleScreen.jsx` state hook 時需留意 `tests/e2e/battle.e2e.cjs` 透過 `__reactFiber` 讀取同時具備 `.type` 與 `.promptZh` 的 state 來辨識題目物件，因此輔助 UI state 不可同時包含這兩個鍵。
- 建議下一步：
  1. 確認是否勾選 `GAME_DESIGN_PLAN.md` 的 B1～B4、C1～C2、D2 項目並 commit/push。
  2. 等圖片配額重置後補齊 C3 7 張 2×2 圖集並跑 `python scripts/process_hibit_phase2.py`。
  3. 跑一次實機瀏覽器全章節試玩（含 Ch.2～5 場景與魔王戰手感）。

### 2026-12-05 Antigravity 交接
- 做了什麼：
  - **C3（第 2～5 章全角色 32-bit Hi-Bit 視覺升級完成）**：產出 7 張 2×2 `#FF00FF` 去背原圖（`sheet_monsters`, `sheet_bosses_owl`, `sheet_npcs`, `sheet_pet_hooty`, `sheet_pet_puff`, `sheet_pet_ticky`, `sheet_pet_lumi` 存於 `scripts/raw_bg/`），並以 `scripts/process_hibit_phase2.py --force` 完成切格與多幀動畫輸出：
    - 怪物（`96×96×14`）：`fox_imp`, `eraser_bird`, `clock_bug`, `shadow_beast`
    - 魔王（`144×144×14`）：`bear_king`, `chalk_boss`, `clock_guard`
    - NPC（`96×96×6`）：`ranger_leo`, `miss_lily`, `grandpa_clock`, `light_owl`
    - 精靈（`96×96` 蛋+S1~S3）：`hooty`, `puff`, `ticky`, `lumi`
    - `public/assets/manifest.json` 內全部 11 隻怪／Boss、5 位 NPC、5 隻精靈皆已標記 `hiBit: true`。
  - **C4（圖示與特效動態管線升級）**：新增 `scripts/process_hibit_phase3_icons.py` 以逐格 4× EPX 升級 `word_icons.png`（100 字 `64×64`）與 `ui_icons.png`（52 圖示 `64×64`）；`src/art/spriteLoader.js` 的 `PixelIcon`/`PixelWordIcon` 改為讀取 `cell.w`/`cell.h` 動態縮放；`src/components/BattleScreen.jsx` 的 `fxAnimImg`/`bossFxImg` 改為讀取 `frameW`/`frameH`。
  - **B5（台詞精修）**：更新 `src/data/storyData.js` 五章 NPC 的低／高年級提示台詞，溫馨引導小朋友善用各章魔王獎勵型機制。
  - **D1 & D3（全五章瀏覽器與 RWD 驗收）**：啟動 `vite preview` 並以瀏覽器實機走訪 `?admin=1`、Ch.1～Ch.5 地圖、精靈溫室、換裝試衣間、第 2 章怪物與 `迷路大熊王` 魔王戰（確認 `.boss-gimmick-bar` 顯示），並實測平板（`1024×768`）與手機（`390×844`）無水平捲動、0 console/page errors。
- 沒做完的項目：
  - `fx_anim_sheet.png` / `boss_fx_sheet.png` 本身仍維持 32×32（已補上動態讀取 `frameW`/`frameH`，且劍氣與火球已改為高解析 Canvas 繪製）。
- 已知風險或踩到的坑：無新增風險；全數 `npm.cmd test`（107 tests）與 `npx.cmd vite build` 通過。
- 建議下一步：可直接部署或讓小朋友實機遊玩；後續只需編輯 `src/data/*.js` 即可輕鬆調整題庫與數值。
