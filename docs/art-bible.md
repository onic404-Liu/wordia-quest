# 《單字王國大冒險 Wordia Quest 2.1》CCGS 美術聖經 (Art Bible)

## 1. Visual Identity Statement
- **核心視覺定位**：溫暖療癒系 **16-bit SNES × 繪本童話 RPG**（參考 *Stardew Valley* 與 *Yoshi's Island* 的手感筆觸）。
- **單一像素密度原則 (1:1 PPU Lock)**：全遊戲所有前台精靈（`48×48` 勇者與 NPC、`64×64` 守關魔王、`32×32` 精靈夥伴與道具）與經過 **EPX (Scale2x) 智慧邊緣細化** 的場景背景（`640×224` 橫向冒險畫卷、`480×224` 室內場景）皆對齊統一的 `1px` 細緻像素網格，嚴禁 `2×2` 鋸齒方塊或模糊混和像素（Mixels）。

## 2. Foreground Contour & Silhouetting Law
- **統一暖深褐外框**：所有可互動前台角色、怪物、NPC、精靈、寶箱與傳送門，一律使用一致的 `1px #2B1B24`（Warm Dark Umber）外輪廓描邊，絕不使用純黑 `#000000` 也不允許無邊框糊進背景。
- **乾淨色塊著色**：精靈降噪採用 `3×3` 眾數濾波與 `BOX` 區域取樣，保留明確的 3–4 階明暗色塊（Highlight / Midtone / Shadow），消除 AI 單點碎點雜訊（Salt-and-Pepper Confetti）。

## 3. Atmospheric Figure-Ground Separation (前景背景分離規範)
- **遠景退讓原則**：戶外 5 張章節背景圖與室內牆面均執行 **暗部提亮與低彩度處理**（perceived luminance `< 58` 朝該章節氛圍中調色提升約 `38%`，整體彩度柔和降約 `8%`），確保 `#2B1B24` 外框的前台勇者、NPC 與怪物永遠一眼清晰跳出。
- **無縫道路地景**：地面鵝卵石與草緣採用 `#442B2D` 暖棕縫隙線條與圓潤交錯石磚光影，取代平塗矩形，與繪本建築光影一致。

## 4. Shared 56-Color Master Storybook Palette
- 核心輪廓與暖木陰影：`#2B1B24`, `#442B2D`, `#5E3A38`, `#623826`, `#8E5638`, `#C28454`, `#E8B87E`
- 奶油羊皮與柔白高光：`#FFFFFF`, `#FFF8EB`, `#FFF0E0`, `#E8D9C5`, `#C7B299`
- 童話主題高彩點綴（梅果紅、晴空藍、魔法紫、晨光金、森林綠）：統一收斂於 `scripts/pixel_common.py` 與 `scripts/palette.py`。
