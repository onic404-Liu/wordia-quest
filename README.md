# 單字王國大冒險 Wordia Quest

專為台灣國小生設計的 16-bit 溫暖繪本像素風英文學習 RPG（React + Vite）。玩家扮演拼字勇者，帶著會講話與進化的像素精靈夥伴，在五大主題章節中探索城鎮、收集單字、換裝強化、用英語魔法擊敗沈默魔王！

## 遊戲特色

- **純像素美術與多幀精靈動畫（零 Emoji）**：所有角色換裝圖層（19 件裝備 × 17 幀動作）、5 隻精靈 3 階段進化、11 種怪物與 Boss、36 個 UI 圖示及 100 個英文單字插畫皆為統一管線生成的 PNG Sprite Sheets。
- **五大主題章節・100 單字・40 句型**：涵蓋果園新手村、迷霧動物森林、魔法學院城、時光小鎮、沈默魔王城，支援 **低年級啟蒙 (1-2 年級)** 與 **中高年級實戰 (3-6 年級)** 即時切換。
- **無計時混合題型戰鬥**：聽力斬、拼字火球（字母磚＋鍵盤輸入）、句型護盾、分類治癒，搭配 1.7 秒火球／特效打擊演出、連擊加成、彩虹終結技與錯題音節拆解提示。
- **雙語語音與復古音效**：題目英文與發音按鈕採用 Web Speech API (`en-US`，支援正常／慢速切換)，其他引導與祝賀採中文語音 (`zh-TW`)，並內建 Web Audio API 16-bit 音效與可開關背景音樂。

## 啟動方式

```bash
npm install
npm run dev
```

Windows PowerShell 若有執行原則限制，請使用 `npm.cmd`：

```powershell
npm.cmd install
npm.cmd run dev
```

## 重新建置像素 Sprite Sheet 資產

需安裝 Python 3 與 `pillow`、`numpy`：

```bash
python scripts/build_all_assets.py
```
