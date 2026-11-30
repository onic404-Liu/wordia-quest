import React, { useEffect, useRef, useState } from 'react';
import {
  HeroSpriteCanvas,
  PetSpriteCanvas,
  PixelIcon,
  useAssetManifest,
} from '../art/spriteLoader.js';
import { getPetStage } from '../data/itemsAndPets.js';
import { playSfx, speakChinese } from '../utils/audio.js';

export default function TitleScreen({ save, onUpdateSave, onStart, onReset }) {
  const manifest = useAssetManifest();
  const canvasRef = useRef(null);
  const [heroName, setHeroName] = useState(save.heroName || '拼字小勇者');
  const [confirmReset, setConfirmReset] = useState(false);

  const activePetState = save.pets?.[save.activePetId] || { unlocked: true, xp: 0 };
  const petStage = getPetStage(activePetState.xp || 0);
  const hasProgress =
    save.defeatedNodes.length > 0 || save.collectedWords.length > 0 || save.level > 1;

  // Live animated pixel title panorama canvas (480x160)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !manifest?._images) return;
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

      // Chimney smoke pixels on left cottage area
      for (let i = 0; i < 3; i += 1) {
        const phase = (t * 0.8 + i * 0.33) % 1;
        const sx = 96 + Math.sin(phase * 5) * 4;
        const sy = 36 - phase * 24;
        ctx.fillStyle = `rgba(255, 248, 235, ${(1 - phase) * 0.75})`;
        ctx.fillRect(Math.floor(sx), Math.floor(sy), 6, 4);
      }

      // Floating orchard petals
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

  const handleStart = () => {
    playSfx('victory');
    const cleanName = heroName.trim() || '拼字小勇者';
    onUpdateSave({ heroName: cleanName });
    speakChinese('歡迎來到單字王國大冒險！一起出發吧！', {
      slow: save.speechSlow,
    });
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
              <h1 className="title-main-h1">單字王國大冒險</h1>
              <p className="title-sub-en">WORDIA QUEST : 16-BIT ENGLISH RPG</p>
            </div>
            <PixelIcon name="sparkle" size={28} />
          </div>
        </div>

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
              className="pixel-input"
              placeholder="輸入你的勇者名稱"
            />
            <p className="hint-note">
              沈默魔王偷走了王國萬物的英文名字！用聽力、拼字與句型魔法，陪精靈夥伴一起找回單字吧！
            </p>
          </section>

          <section className="title-section">
            <div className="field-label">
              <PixelIcon name="book" size={20} />
              <span>選擇年級難度（隨時可切換）</span>
            </div>
            <div className="grade-cards">
              <button
                type="button"
                className={`grade-card ${save.difficulty === 'high' ? 'is-active' : ''}`}
                onClick={() => {
                  playSfx('tap');
                  onUpdateSave({ difficulty: 'high' });
                }}
              >
                <div className="grade-card-head">
                  <PixelIcon name="bolt" size={22} />
                  <strong>中高年級實戰 (3-6 年級)</strong>
                </div>
                <p>4 選項挑戰、完整字母拼寫、句型填空與進階詞彙</p>
              </button>

              <button
                type="button"
                className={`grade-card ${save.difficulty === 'low' ? 'is-active' : ''}`}
                onClick={() => {
                  playSfx('tap');
                  onUpdateSave({ difficulty: 'low' });
                }}
              >
                <div className="grade-card-head">
                  <PixelIcon name="star" size={22} />
                  <strong>低年級啟蒙 (1-2 年級)</strong>
                </div>
                <p>短單字優先、3 選項好認、拼字自動提示第 1 個字母</p>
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
              <span>重置存檔</span>
            </button>
          )}

          {confirmReset && (
            <div className="reset-confirm-row">
              <span>確定要清除紀錄從頭開始嗎？</span>
              <button
                type="button"
                className="pixel-btn pixel-btn-sm pixel-btn-danger"
                onClick={() => {
                  playSfx('wrong');
                  setConfirmReset(false);
                  onReset();
                }}
              >
                確定重置
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn-sm"
                onClick={() => setConfirmReset(false)}
              >
                取消
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
