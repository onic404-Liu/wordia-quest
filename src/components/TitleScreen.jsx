import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  HeroSpriteCanvas,
  PetSpriteCanvas,
  PixelIcon,
  useAssetManifest,
} from '../art/spriteLoader.js';
import { getPetStage } from '../data/itemsAndPets.js';
import { playSfx, speakChinese, unlockAudio } from '../utils/audio.js';
import { listSlotSummaries } from '../utils/storage.js';
import AccountSwitchModal from './AccountSwitchModal.jsx';

export default function TitleScreen({
  save,
  activeSlotId,
  accountsMeta,
  onUpdateSave,
  onSwitchSlot,
  onResetSlot,
  onStart,
}) {
  const manifest = useAssetManifest();
  const canvasRef = useRef(null);
  const [heroName, setHeroName] = useState(save.heroName || '拼字小勇者');
  const [confirmReset, setConfirmReset] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  // Sync heroName input whenever active slot changes
  useEffect(() => {
    setHeroName(save.heroName || '拼字小勇者');
    setConfirmReset(false);
  }, [activeSlotId, save.heroName]);

  // Memoize slotSummaries so typing heroName does not re-parse localStorage on every keystroke (CCGS P2-4)
  const slotSummaries = useMemo(
    () => listSlotSummaries(),
    [
      activeSlotId,
      accountsMeta,
      save.level,
      save.heroName,
      save.collectedWords.length,
      save.difficulty,
      save.equipped,
    ]
  );

  const activePetState = save.pets?.[save.activePetId] || { unlocked: true, xp: 0 };
  const petStage = getPetStage(activePetState.xp || 0);
  const hasProgress =
    save.defeatedNodes.length > 0 || save.collectedWords.length > 0 || save.level > 1;

  // Live animated pixel title panorama canvas (480x160)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !manifest?._images) return undefined;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    let rafId = 0;
    const start = performance.now();

    const petals = Array.from({ length: 14 }, (_, i) => ({
      x: (i * 39) % 480,
      y: (i * 23) % 130,
      sp: 12 + (i % 4) * 5,
    }));

    const render = (now) => {
      const t = save.reduceMotion ? 0 : (now - start) / 1000;
      const bg = manifest._images[manifest.backgrounds.orchard];
      ctx.clearRect(0, 0, 480, 160);
      if (bg) {
        const pan = Math.floor((t * 14) % 160);
        ctx.drawImage(bg, pan, 0, 480, 224, 0, 0, 480, 160);
      }

      for (let i = 0; i < 3; i += 1) {
        const phase = (t * 0.8 + i * 0.33) % 1;
        const sx = 96 + Math.sin(phase * 5) * 4;
        const sy = 36 - phase * 24;
        ctx.globalAlpha = (1 - phase) * 0.75;
        ctx.fillStyle = '#fff8eb';
        ctx.fillRect(Math.floor(sx), Math.floor(sy), 6, 4);
      }
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#ffa2b2';
      for (const pt of petals) {
        const px = Math.floor((pt.x + t * pt.sp) % 480);
        const py = Math.floor((pt.y + t * 10 + Math.sin(t * 2 + pt.x) * 4) % 148);
        ctx.fillRect(px, py, 3, 2);
      }

      if (!save.reduceMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [manifest, save.reduceMotion]);

  const flushHeroNameIfChanged = () => {
    const cleanName = heroName.trim() || '拼字小勇者';
    if (cleanName !== save.heroName) {
      onUpdateSave({ heroName: cleanName });
    }
    return cleanName;
  };

  const handleStart = () => {
    unlockAudio();
    playSfx('victory');
    flushHeroNameIfChanged();
    // Only speak greeting if prologue has already been seen, avoiding 50ms speech cutoff!
    if (save.seenStories?.includes('prologue')) {
      speakChinese('歡迎回到單字王國大冒險！一起出發吧！', {
        slow: save.speechSlow,
      });
    }
    onStart();
  };

  return (
    <main className="title-screen">
      <div className="title-card pixel-panel">
        <div className="title-stage-wrap">
          <canvas
            ref={canvasRef}
            width={480}
            height={160}
            className="title-stage-canvas pixel-art"
            aria-label="果園新手村像素風景預覽"
          />
          <div className="title-actors-overlay">
            <PetSpriteCanvas
              petId={save.activePetId || 'pip'}
              stage={petStage}
              scale={3}
              paused={save.reduceMotion}
            />
            <HeroSpriteCanvas
              equipped={save.equipped}
              pose="walk"
              scale={3.5}
              paused={save.reduceMotion}
            />
          </div>
          <div className="title-logo-badge">
            <PixelIcon name="crown" size={28} />
            <div>
              <h1 className="title-main-h1">單字王國大冒險 2.0</h1>
              <p className="title-sub-en en-latin">WORDIA QUEST : 16-BIT ENGLISH RPG</p>
            </div>
            <PixelIcon name="sparkle" size={28} />
          </div>
        </div>

        {/* 3-SLOT MULTI-ACCOUNT SWITCHER BAR */}
        <section className="title-accounts-bar" aria-label="冒險存檔切換">
          <div className="title-accounts-head">
            <span className="field-label">
              <PixelIcon name="switchUser" size={20} />
              <span>選擇勇者檔案（雙人／多帳號獨立存檔）</span>
            </span>
            <button
              type="button"
              className="pixel-btn pixel-btn-xs"
              onClick={() => {
                playSfx('tap');
                flushHeroNameIfChanged();
                setAccountOpen(true);
              }}
            >
              管理與改名
            </button>
          </div>
          <div className="title-slot-pills">
            {slotSummaries.map((slot) => (
              <button
                key={slot.id}
                type="button"
                aria-pressed={slot.id === activeSlotId}
                className={`title-slot-chip pixel-subpanel ${slot.id === activeSlotId ? 'is-active' : ''}`}
                onClick={() => {
                  if (slot.id === activeSlotId) return;
                  playSfx('tap');
                  flushHeroNameIfChanged();
                  onSwitchSlot(slot.id);
                }}
              >
                <HeroSpriteCanvas
                  equipped={slot.save.equipped}
                  pose="idle"
                  scale={1.5}
                  paused={save.reduceMotion}
                />
                <div className="title-slot-meta">
                  <strong>{slot.hasProgress ? slot.save.heroName : `${slot.label} (新檔案)`}</strong>
                  <small>
                    {slot.hasProgress
                      ? `Lv.${slot.save.level} ・ ${slot.save.collectedWords.length} 字 ・ ${
                          slot.save.difficulty === 'low' ? '1-2年級' : '3-6年級'
                        }`
                      : '點擊建立新冒險'}
                  </small>
                </div>
              </button>
            ))}
          </div>
        </section>

        <div className="title-body-grid">
          <section className="title-section">
            <label htmlFor="hero-name-input" className="field-label">
              <PixelIcon name="sword" size={20} />
              <span>勇者名字 Hero Name</span>
            </label>
            <input
              id="hero-name-input"
              type="text"
              maxLength={14}
              value={heroName}
              onChange={(e) => setHeroName(e.target.value)}
              onBlur={flushHeroNameIfChanged}
              className="pixel-input"
              placeholder="輸入你的勇者名稱"
            />
            <div className="pixel-tabs">
              <button
                type="button"
                aria-pressed={Boolean(save.zhuyinEnabled)}
                className={`pixel-btn pixel-btn-sm ${save.zhuyinEnabled ? 'pixel-btn-gold' : ''}`}
                onClick={() => {
                  unlockAudio();
                  playSfx('tap');
                  const next = !save.zhuyinEnabled;
                  onUpdateSave({ zhuyinEnabled: next });
                  speakChinese(next ? '已開啟注音符號顯示！' : '已切換為一般國字顯示。', {
                    slow: save.speechSlow,
                  });
                }}
              >
                <PixelIcon name="book" size={18} />
                <span>ㄅㄆㄇㄈ 注音顯示：{save.zhuyinEnabled ? '開啟中' : '關閉'}</span>
              </button>
              <button
                type="button"
                aria-pressed={Boolean(save.speechSlow)}
                className={`pixel-btn pixel-btn-sm ${save.speechSlow ? 'pixel-btn-secondary' : ''}`}
                onClick={() => {
                  unlockAudio();
                  playSfx('tap');
                  onUpdateSave({ speechSlow: !save.speechSlow });
                }}
              >
                <PixelIcon name={save.speechSlow ? 'turtle' : 'speaker'} size={18} />
                <span>發音速度：{save.speechSlow ? '慢速清晰' : '正常語速'}</span>
              </button>
            </div>
            <p className="hint-note">
              沈默魔王帶走了五顆詞彙水晶！低年級小朋友可開啟「ㄅㄆㄇㄈ 注音顯示」，聽語音輕鬆學滿 100 個單字！
            </p>
          </section>

          <section className="title-section">
            <div className="field-label">
              <PixelIcon name="book" size={20} />
              <span>選擇年級難度（隨時可切換，皆可收齊 100 單字）</span>
            </div>
            <div className="grade-cards">
              <button
                type="button"
                aria-pressed={save.difficulty === 'low'}
                className={`grade-card ${save.difficulty === 'low' ? 'is-active' : ''}`}
                onClick={() => {
                  unlockAudio();
                  playSfx('tap');
                  onUpdateSave({ difficulty: 'low', zhuyinEnabled: true });
                  speakChinese('已選擇一到二年級啟蒙模式，並自動開啟注音輔助！', {
                    slow: save.speechSlow,
                  });
                }}
              >
                <div className="grade-card-head">
                  <PixelIcon name="star" size={22} />
                  <strong>低年級啟蒙 (1-2 年級)</strong>
                </div>
                <p>自動開啟注音、3 選項好辨識、拼字預填提示字母並附完整題幹語音</p>
              </button>

              <button
                type="button"
                aria-pressed={save.difficulty === 'high'}
                className={`grade-card ${save.difficulty === 'high' ? 'is-active' : ''}`}
                onClick={() => {
                  unlockAudio();
                  playSfx('tap');
                  onUpdateSave({ difficulty: 'high' });
                  speakChinese('已選擇三到六年級實戰模式！', {
                    slow: save.speechSlow,
                  });
                }}
              >
                <div className="grade-card-head">
                  <PixelIcon name="bolt" size={22} />
                  <strong>中高年級實戰 (3-6 年級)</strong>
                </div>
                <p>4 選項挑戰、完整字母拼寫、句型護盾填空與英文分類實戰</p>
              </button>
            </div>
          </section>
        </div>

        <div className="title-actions">
          <button
            type="button"
            className="pixel-btn pixel-btn-lg pixel-btn-primary"
            onClick={handleStart}
          >
            <PixelIcon name="play" size={24} />
            <span>{hasProgress ? `繼續冒險 (Lv.${save.level})` : '開始大冒險 Start Quest'}</span>
          </button>

          {hasProgress && !confirmReset && (
            <button
              type="button"
              className="pixel-btn pixel-btn-ghost"
              onClick={() => {
                playSfx('tap');
                setConfirmReset(true);
              }}
            >
              <PixelIcon name="cross" size={18} />
              <span>重置此檔案</span>
            </button>
          )}

          {confirmReset && (
            <div className="reset-confirm-row">
              <span>確定要清除「{save.heroName}」紀錄嗎？（家長確認：3 + 4 = 7）</span>
              <button
                type="button"
                className="pixel-btn pixel-btn-sm pixel-btn-danger"
                onClick={() => {
                  playSfx('wrong');
                  setConfirmReset(false);
                  onResetSlot(activeSlotId);
                }}
              >
                答案是 7，確定重置
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn-sm"
                onClick={() => setConfirmReset(false)}
              >
                取消保留
              </button>
            </div>
          )}
        </div>
      </div>

      <AccountSwitchModal
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        activeSlotId={activeSlotId}
        accountsMeta={accountsMeta}
        save={save}
        onUpdateSave={onUpdateSave}
        onSwitchSlot={onSwitchSlot}
        onResetSlot={onResetSlot}
        reduceMotion={save.reduceMotion}
      />
    </main>
  );
}
