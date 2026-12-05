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
- [x] 試玩驗收（2026-12-04 改以自動化驗收：`tests/e2e/chapter1.e2e.cjs` 9 項、`battle.e2e.cjs` 25 項、`npm test` 90 項全過）；真人試玩手感（畫面、音效、節奏）仍建議抽空玩一次，有問題再記錄

### A2. 周邊系統巡檢（第 1 章內即可完整測試）
- [x] **精靈溫室與養成介面** (`src/components/PetModal.jsx`)：餵食果實、三階段進化、戰鬥中精靈輔助技能手感
- [x] **單字圖鑑與錯題複習** (`src/components/WordBookModal.jsx`)：熟練度星級、錯題標籤、慢速／正常發音
- [x] **單字複習小遊戲** (`src/components/MinigameModal.jsx`)：記憶翻牌與接水果小遊戲體驗
- [x] **成就與特殊獎勵** (`src/components/AchievementModal.jsx`)：成就解鎖通知與限定外觀穿戴

#### A2 巡檢結果與更新計畫（2026-12-03，Claude 自動化巡檢）

巡檢方式：`vite build` 後用瀏覽器自動操作四個系統並截圖、讀回存檔比對。無 console error；資料完整性正常（100 字、每章 20 字、無重複或缺欄位、成就獎勵裝備皆存在）。

**批次 1：純修正（不改玩法，可直接做）**
- [x] **A2-1 補齊缺漏的 CSS**（`src/styles/game.css`）：23 個 class 從未定義樣式，造成版面跑掉。
  - 小遊戲：`minigame-lobby`、`minigame-source-box`、`minigame-mode-cards`、`minigame-mode-card`、`minigame-mode-head`、`minigame-play-wrap`、`minigame-play-top`、`minigame-summary-card`、`flip-card-front`、`flip-card-back`、`catch-static-row`、`catch-hero-catcher`
  - 獎盃櫃：`achievement-card-head`、`achievement-meta`、`achievement-title-row`、`achievement-desc`、`achievement-lock-pin`、`achievement-progress-block`、`achievement-progress-label`、`achievement-reward-row`、`achievement-rewards`
  - 其他：`pet-progress-wrap`、`word-card-titles`
  - 驗收：小遊戲選單卡片有內距、翻牌進度列有間隔、結算畫面置中、未解鎖獎盃的鎖頭疊在圖示角落。
- [x] **A2-2 精靈滿階停止餵食**（`src/components/PetModal.jsx`）：80 XP（第 3 階）後餵食仍扣果實，顯示「110 / 80」。滿階時停用餵食按鈕並顯示「已達最終形態」，進度條固定 100%。
- [x] **A2-3 親密度顯示**（`src/components/PetModal.jsx`）：親密度 0 時畫面誤顯示 1（`|| 1` 改為 `?? 0`）。

**批次 2：學習設計（2026-12-03 使用者已決定）**
- [x] **A2-4 小遊戲「訂正成功」的判定**（`src/components/MinigameModal.jsx` `commitMinigameRewards`）：目前不論中途答錯幾次，完成即移出錯題本、熟練度 +1、累計錯題克星。
  - ✅ 決定：只有「第一次就答對」的字才算訂正並加熟練度；中途答錯的字留在錯題本。
- [x] **A2-5 小遊戲補字是否計入圖鑑**：錯題不足時會從已解鎖章節補字（如 `red`、`five`），玩完直接進圖鑑。
  - ✅ 決定：補字只用來湊題數，不加入 `collectedWords`。
- [x] **A2-6 圖鑑「已精熟單字」名稱**（`src/components/WordBookModal.jsx`）：實際統計的是已收集數。
  - ✅ 決定：改名為「已收集單字」，另加「精熟（3 星）」數量。

**批次 3：低優先**
- [x] **A2-7 摸頭打氣無限加親密度**：已於 B4 實作親密度上限 `30` 與夥伴補血加成（每 5 點 `+2`、最高 `+12`）。
- [x] **A2-8 戰鬥中精靈支援技手感**：已自動化驗證（Pip：補血、再排除一個錯誤選項、進入冷卻 2 回合）；其餘 4 隻精靈的支援技尚未逐一測試。

**執行順序**：批次 1 → 實作批次 2 → A1 試玩時一起驗收 → 全部通過後勾選 A2 四項。

> 2026-12-03：批次 1、2（A2-1～A2-6）已實作並經瀏覽器自動化驗證，待 A1 實機試玩時一併確認手感。
> 翻牌的「第一次答對」定義：已經看過某字的另一張牌、翻開它卻沒配對，該字才算答錯（第一次翻到未知牌造成的失誤不算）。

### A3. 管理員模式（Admin Panel，已決議範圍）
- 入口：連點標題 Logo 5 次，或網址 `?admin=1`
- 性質：第一版唯讀檢視 + 測試作弊工具（不可改資料）
- [x] 抽出共用公式檔 `src/data/balance.js`（傷害／防禦／升級／護盾／大絕倍率），遊戲與管理頁共用同一份
- [x] 分頁：數值公式 ｜ 單字庫（中英文、音節、例句、數量統計） ｜ 對話劇情 ｜ 怪物與經濟成長曲線試算 ｜ 裝備與精靈 ｜ 玩家存檔檢視 ｜ 題目產生器預覽 ｜ 內容完整度檢查 ｜ 學習數據報表（答對率、常錯字） ｜ 語音測試區 ｜ 資源盤點（圖檔清單）
- [x] 測試工具：加金幣／升級、解鎖並傳送章節、秒殺魔王、重置寶箱與魔王、強制滿大絕能量
- 2026-12-04 完成：12 個分頁（上列 11 個＋測試工具），`?admin=1` 或連點標題 Logo 5 次進入，Esc 關閉。一擊秒殺與大絕全滿只存在 sessionStorage，關閉分頁即失效。瀏覽器驗證：每個分頁無錯誤、作弊按鈕正確寫入存檔、實戰中一擊打倒青蘋果史萊姆、手機寬度無水平捲動。
- 試算發現（留給 B4）：第 1 章打完累計 238 G，商店 15 件裝備單件都買得起，裝備價格可能偏低。

### A4. PM 協作計畫對照（2026-12-04 使用者提供的「兒童英文單字 RPG：PM 協作計畫」）

**已定案事項與專案現況**
- [x] 網頁版、手機／平板／電腦都能玩（第一版以平板為主）→ 現況是 RWD 網頁；平板尺寸實測留給 D3。
- [x] 國小學童、單字分級 → 有低／高年級兩種難度，100 字分五章。是否對齊「國小官方單字表」尚未核對（併入 B1）。
- [x] 題型做成可抽換模組 → 出題集中在 `src/utils/questionGen.js`，戰鬥只判斷對錯。現有選擇（聽力／分類）、拼字、組句（句型填空、大絕招造句）。
- [x] 答錯：怪物攻擊、玩家掉血、單字進錯題本。
- [x] 複習：連續答對多次的字出現機率逐步降低 → 2026-12-04 補上（`balance.js` 的 `REVIEW`，熟練度每 +1 權重 ×0.6，最低 0.2；錯題權重 ×3）。
- [x] 「每個功能都附測試」→ 2026-12-04 加入 `npm test`（Vitest）：數值、複習規則、各章出題、存檔重開、資料完整度（缺圖、重複、缺欄位）。

**尚未決定（需要使用者決定）**
- [ ] 第一版範圍：專案已有 5 章／20 隻怪物與魔王／全部題型，建議第一版就是「第 1 章完整可玩」（即 Stage A）。
- [ ] 數值規則：目前公式在 `src/data/balance.js`，管理員面板可看試算（A3）。是否要改成 PM 例子的「答對扣 10、答錯扣 5」這種固定數字，需決定。
- [ ] 圖片與發音來源：圖片目前是程式產生的像素圖；發音用瀏覽器內建語音（B2 待定）。
- [ ] 存檔位置：目前只存在裝置本機（localStorage），不上傳任何兒童資料。若要雲端需另評估隱私。
- [ ] 家長學習報告：管理員面板的「學習數據報表」可作為雛形。
- [ ] 題庫改用試算表管理＋轉檔工具：注意 AGENTS.md 規定不能改動 `curriculum.js` 的節點結構，需先決定轉檔工具要輸出到哪裡。

**待補的測試**
- [x] 整合測試：答對後戰鬥真的扣血、血條變化（`tests/e2e/battle.e2e.cjs`）。
- [x] 邊界測試：連點同一個答案只算一次、打到一半重新整理後存檔仍在（已測）；拼字留空送出尚未測。
- [x] 小遊戲獎勵規則已抽成 `src/utils/minigameRewards.js`，11 個單元測試。

---

## Stage B：充實教學內容、自然語音引擎與遊戲性設計（Content, Voice & Systems）

- [x] **B1. 單字與大絕招造句題庫擴充** (`src/data/curriculum.js`, `src/data/curriculumExtra.js`)
  - 補齊全 5 章主題式「彩虹終結技單字塊造句題」（每章至少 2 低年級＋2 高年級，共 21 題）並依章節抽題。
- [x] **B2. 自然語音發音引擎升級** (`src/utils/audio.js`)
  - 採用瀏覽器內建語音選聲評分引擎（優先 `Natural`/`Online`/`Google`/`Samantha` 與 `zh-TW` `HsiaoChen`，壓低舊版 SAPI5 `Zira`/`David` 等機械音權重）。
  - 修正 `pitch: 1.0` 變調並微調正常／慢速語速。
- [x] **B3. 五大章節魔王特色機制（Boss Gimmicks）** (`src/data/bossGimmicks.js`, `src/components/BattleScreen.jsx`)
  - Ch.1 挑食大史萊姆王（每連對 2 題果香應援 +6 HP）
  - Ch.2 迷路大熊王（迷霧遮罩＋破霧 1.25× 獎勵傷害）
  - Ch.3 塗鴉粉筆魔王（換招連擊 1.2× 傷害＋額外 +1 大絕能量）
  - Ch.4 滴答時鐘守衛（12 秒黃金快答 1.25× 傷害＋3G，超時零扣血懲罰）
  - Ch.5 沈默魔王 Lord Mute（半血五水晶覺醒＋25 HP、護盾與滿大絕）
- [x] **B4. 經濟曲線、精靈親密度實用化與低挫折保護** (`src/data/balance.js`, `src/components/PetModal.jsx`, `src/components/BattleScreen.jsx`)
  - 裝備定價曲線（15 件，總價 3400 G）與精靈蛋價（90～200 G）、5 隻精靈支援技差異化完成。
  - 親密度上限 30（每 5 點 +2 夥伴補血，最高 +12）；連錯自動提示音節與字母磚高亮；HP ≤ 30% 精靈緊急救援；戰敗保留進度＋10G 鼓勵金幣＋一鍵滿血重戰。
- [x] **B5. 章節 NPC 互動與魔王淨化台詞精修** (`src/data/storyData.js`)：補上五章 NPC 預告與引導各魔王獎勵型機制的溫馨台詞，並通過全部 `{{wordId}}` 完整性檢查。

---

## Stage C：第 2～5 章 32-bit Hi-Bit 視覺批次升級（Visual Pipeline）

- [x] **C0. 已完成資產**：Ch.1 全套資產、主角 24 層圖集、`wardrobe_room.png`、`lord_mute.png`
- [x] **C1. 戶外橫向無縫道路全景背景（4 張）**：`forest`, `academy`, `town`, `castle` (`1024×448`)
- [x] **C2. 室內場景（5 張）**：4 章休息屋 + `pet_greenhouse` (`960×448`)
- [x] **C3. 第 2～5 章怪物／魔王／精靈／NPC 圖集**：4 隻第 2～5 章小怪 (`96×96×14`)、3 位守關魔王 (`144×144×14`)、4 隻三階進化精靈 (`96×96`，蛋+S1~S3)、4 位章節 NPC (`96×96×6`) 全數升級為 32-bit Hi-Bit。
- [x] **C4. 單字與 UI 高清繪本圖示集**：`word_icons.png`（100 圖示 `64×64`）、`ui_icons.png`（52 圖示 `64×64`），`spriteLoader.js` 與 `BattleScreen.jsx` 改為動態讀取 `cell.w`/`frameW`。

---

## Stage D：全破關連貫測試、音效與正式發布（Polish & Release）

- [x] **D1. Ch.1 ～ Ch.5 一鏡到底破關與存檔槽測試**：瀏覽器實機走訪全五章場景、精靈溫室、試衣間、第 2 章怪物戰與魔王戰（`迷路大熊王`），0 console/page errors。
- [x] **D2. 各章節 BGM 與戰鬥音效層次微調**（`bgmPlayer.setChapter(chapter.id)` 五章專屬旋律與節奏）
- [x] **D3. 跨裝置 RWD 檢查、文件更新與最終部署**：實測平板（`1024×768`）與手機（`390×844`）冒險與戰鬥畫面零水平捲動與按鈕溢位，並更新 `README.md` 維護手冊與 `PROGRESS.md` 交接紀錄。
