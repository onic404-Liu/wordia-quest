import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTERS } from '../data/curriculum.js';
import { CHAPTER_STORIES, EPILOGUE_SCRIPT } from '../data/storyData.js';
import { PETS, getHeroBonusStats, getPetStage } from '../data/itemsAndPets.js';
import {
  PixelIcon,
  PixelWordIcon,
  drawSceneHero,
  drawSceneMonster,
  drawScenePet,
  drawSoftShadow,
  useAssetManifest,
} from '../art/spriteLoader.js';
import { playSfx, speakChinese, speakEnglish, unlockAudio } from '../utils/audio.js';
import {
  genCategoryQuestion,
  genListenQuestion,
  genSentenceQuestion,
  genSpellQuestion,
} from '../utils/questionGen.js';
import { xpForNextLevel } from '../utils/storage.js';
import {
  createChapterWeather,
  drawChapterWeather,
  drawSunbeamsAndMotes,
} from '../utils/weatherParticles.js';
import StoryCutsceneModal from './StoryCutsceneModal.jsx';

const BATTLE_W = 960;
const BATTLE_H = 360;
const ROAD_TOP_Y = 278;
const BATTLE_FOOT_Y = 308;
const ANIM_IMPACT_MS = 900;
const ANIM_TOTAL_MS = 1650;

function drawMeleeSlashArc(ctx, cx, cy, progress, colors) {
  // Sweeping crescent blade trail right around the hero's swinging weapon (progress 0..1)
  ctx.save();
  ctx.translate(cx, cy);
  const startAng = -1.25 + progress * 0.35;
  const endAng = -0.35 + progress * 1.65;
  const alpha = Math.sin(Math.min(1, progress) * Math.PI);

  // Outer glow crescent
  ctx.globalAlpha = alpha * 0.55;
  ctx.fillStyle = colors.glow;
  ctx.beginPath();
  ctx.arc(0, 0, 68, startAng, endAng, false);
  ctx.arc(-10, 2, 54, endAng, startAng, true);
  ctx.closePath();
  ctx.fill();

  // Razor bright core crescent
  ctx.globalAlpha = alpha * 0.95;
  ctx.fillStyle = colors.core;
  ctx.beginPath();
  ctx.arc(2, 0, 62, startAng + 0.06, endAng - 0.04, false);
  ctx.arc(-6, 1, 50, endAng - 0.04, startAng + 0.06, true);
  ctx.closePath();
  ctx.fill();

  // White leading edge highlight
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(2, 0, 61, startAng + 0.1, endAng - 0.08, false);
  ctx.stroke();
  ctx.restore();
}

function drawCrescentWave(ctx, x, y, radius, colors, isUltimate, t) {
  // Forward-flying luminous Crescent Sword Wave (半月形劍氣波)
  ctx.save();
  ctx.translate(x, y);

  // Speed wake lines & starlight trail behind the crescent
  for (let i = 0; i < (isUltimate ? 7 : 4); i += 1) {
    const offY = (i - (isUltimate ? 3 : 1.5)) * 18;
    const len = 32 + ((i * 17 + Math.floor(t * 60)) % 28);
    const grad = ctx.createLinearGradient(-12, offY, -12 - len, offY);
    grad.addColorStop(0, colors.glow);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-14 - len, offY - 2, len, 4);
  }

  const layers = isUltimate
    ? [
        { dx: -18, r: radius * 0.84, glow: '#ff7eb6', core: '#ffe66d' },
        { dx: 0, r: radius * 1.08, glow: '#64dfdf', core: '#ffffff' },
      ]
    : [{ dx: 0, r: radius, glow: colors.glow, core: colors.core }];

  for (const lyr of layers) {
    ctx.save();
    ctx.translate(lyr.dx, 0);

    // Soft radial aura
    const aura = ctx.createRadialGradient(8, 0, lyr.r * 0.2, 4, 0, lyr.r * 1.25);
    aura.addColorStop(0, colors.aura);
    aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(4, 0, lyr.r * 1.25, 0, Math.PI * 2);
    ctx.fill();

    // Outer vivid crescent body
    ctx.fillStyle = lyr.glow;
    ctx.beginPath();
    ctx.arc(0, 0, lyr.r, -1.18, 1.18, false);
    ctx.arc(-lyr.r * 0.36, 0, lyr.r * 0.94, 1.06, -1.06, true);
    ctx.closePath();
    ctx.fill();

    // Inner razor-white crescent core
    ctx.fillStyle = lyr.core;
    ctx.beginPath();
    ctx.arc(3, 0, lyr.r * 0.91, -1.02, 1.02, false);
    ctx.arc(-lyr.r * 0.28, 0, lyr.r * 0.85, 0.92, -0.92, true);
    ctx.closePath();
    ctx.fill();

    // Dark-umber crisp storybook rim on leading edge for contrast against bright backgrounds
    ctx.strokeStyle = 'rgba(43, 27, 36, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, lyr.r + 1, -1.15, 1.15, false);
    ctx.stroke();

    ctx.restore();
  }
  ctx.restore();
}

export default function BattleScreen({ enemy, save, onUpdateSave, onFinish }) {
  const manifest = useAssetManifest();
  const canvasRef = useRef(null);
  const timersRef = useRef([]);
  const weatherRef = useRef(createChapterWeather(save.currentChapter || 'orchard', BATTLE_W));

  const chapter = useMemo(
    () => CHAPTERS.find((c) => c.id === save.currentChapter) || CHAPTERS[0],
    [save.currentChapter]
  );
  const chapStory = CHAPTER_STORIES[chapter.id];
  const bonuses = getHeroBonusStats(save.equipped);
  const maxHp = save.baseMaxHp + bonuses.maxHp;
  const heroAtk = save.baseAtk + bonuses.atk + (save.level - 1) * 3;
  const activePet = PETS.find((p) => p.id === save.activePetId) || PETS[0];
  const petData = save.pets?.[activePet.id] || { unlocked: true, xp: 0 };
  const petStage = getPetStage(petData.xp || 0);

  const [heroHp, setHeroHp] = useState(save.hp);
  const [heroTrailHp, setHeroTrailHp] = useState(save.hp);
  const [enemyHp, setEnemyHp] = useState(enemy.hp);
  const [enemyTrailHp, setEnemyTrailHp] = useState(enemy.hp);
  const [combo, setCombo] = useState(0);
  const [ultimateCharge, setUltimateCharge] = useState(0);
  const [petCooldown, setPetCooldown] = useState(0);
  const [activeSkill, setActiveSkill] = useState('listen');
  const [question, setQuestion] = useState(null);
  const [spellSlots, setSpellSlots] = useState([]);
  const [disabledChoices, setDisabledChoices] = useState([]);
  const [revealedSyllable, setRevealedSyllable] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [battleEnd, setBattleEnd] = useState(null); // 'victory' | 'defeat' | null
  const [victoryRewards, setVictoryRewards] = useState(null);
  const [bossBonusGold, setBossBonusGold] = useState(0);

  // Boss pre-battle / post-purify / epilogue cutscene state
  const [cutscene, setCutscene] = useState(() => {
    if (enemy.isBoss && chapStory?.bossPreBattle) {
      return { title: `${enemy.name} 登場`, pages: chapStory.bossPreBattle, kind: 'pre' };
    }
    return null;
  });

  const activeSkillRef = useRef('listen');
  const wrongWordsRef = useRef(save.wrongWords);
  wrongWordsRef.current = save.wrongWords;
  const recentIdsRef = useRef([]);
  const spellBoostRef = useRef(false);
  const bonusGoldRef = useRef(0);
  const comboRef = useRef(0);
  comboRef.current = combo;
  const enemyHpRef = useRef(enemyHp);
  enemyHpRef.current = enemyHp;
  const battleEndRef = useRef(battleEnd);
  battleEndRef.current = battleEnd;
  const reduceMotionRef = useRef(save.reduceMotion);
  reduceMotionRef.current = save.reduceMotion;

  const animRef = useRef({
    active: false,
    kind: 'idle', // 'player' | 'enemy' | 'heal' | 'ultimate' | 'pet' | 'purify'
    fxKey: 'slash',
    startMs: 0,
    durationMs: ANIM_TOTAL_MS,
    impactMs: ANIM_IMPACT_MS,
    popText: '',
    popColor: '#ffd24c',
  });

  const monsterQuip = useMemo(() => {
    if (enemy.isBoss) return null;
    const q = chapStory?.monsterQuips?.[enemy.id];
    if (!q) return null;
    const raw = save.difficulty === 'low' ? q.low : q.high;
    return raw ? raw.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, '$1') : null;
  }, [chapStory, enemy.id, enemy.isBoss, save.difficulty]);

  const scheduleTimer = useCallback((fn, ms) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    weatherRef.current = createChapterWeather(chapter.id, BATTLE_W);
    return () => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, [chapter.id]);

  useEffect(() => {
    const t = setTimeout(() => setEnemyTrailHp(enemyHp), 420);
    return () => clearTimeout(t);
  }, [enemyHp]);

  useEffect(() => {
    const t = setTimeout(() => setHeroTrailHp(heroHp), 420);
    return () => clearTimeout(t);
  }, [heroHp]);

  // Unified 960x360 32-bit Hi-Bit Battle Canvas Render Loop (stable deps — zero restart on HP drop)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !manifest?._images) return;
    const ctx = canvas.getContext('2d');
    let rafId = 0;

    const drawDamageBadge = (cx, cy, text, bgColor) => {
      ctx.save();
      ctx.font = '900 20px "Noto Sans TC", system-ui, sans-serif';
      const tw = Math.max(64, Math.ceil(ctx.measureText(text).width) + 22);
      const bh = 32;
      const bx = Math.floor(cx - tw / 2);
      const by = Math.floor(cy - bh / 2);
      ctx.fillStyle = '#2b1b24';
      ctx.beginPath();
      ctx.roundRect(bx - 3, by - 3, tw + 6, bh + 6, 8);
      ctx.fill();
      ctx.fillStyle = bgColor;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, bh, 6);
      ctx.fill();
      ctx.fillStyle = '#2b1b24';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, Math.floor(cx), by + bh / 2 + 1);
      ctx.restore();
    };

    const render = (now) => {
      const rm = reduceMotionRef.current;
      const t = rm ? 0 : now / 1000;
      const anim = animRef.current;
      const isHiBitChap = Boolean(manifest.hiBitChapters?.[chapter.id]);
      let elapsed = 0;
      if (anim.active) {
        elapsed = now - anim.startMs;
        if (elapsed >= anim.durationMs) {
          anim.active = false;
        }
      }

      // Bear King / Big Impact subtle screen shake
      let camShakeX = 0;
      let camShakeY = 0;
      if (!rm && anim.active && anim.kind === 'enemy' && enemy.spriteId === 'bear_king' && elapsed >= anim.impactMs - 100 && elapsed < anim.impactMs + 280) {
        camShakeX = Math.round(Math.sin(elapsed * 0.09) * 5);
        camShakeY = Math.round(Math.cos(elapsed * 0.11) * 3);
      }

      ctx.save();
      ctx.translate(camShakeX, camShakeY);
      ctx.clearRect(-8, -8, BATTLE_W + 16, BATTLE_H + 16);

      // 1. Backdrop & Ground Road
      const bg = manifest._images[chapter.bgPath];
      if (bg) {
        if (isHiBitChap) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          const sx = Math.max(0, Math.floor((bg.width - BATTLE_W) / 2));
          const sy = Math.max(0, bg.height - BATTLE_H);
          ctx.drawImage(bg, sx, sy, Math.min(BATTLE_W, bg.width), Math.min(BATTLE_H, bg.height), 0, 0, BATTLE_W, BATTLE_H);
        } else {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(bg, 140, 26, 360, 162, 0, 0, BATTLE_W, ROAD_TOP_Y);
        }
      }

      if (!isHiBitChap) {
        ctx.fillStyle = '#2b1b24';
        ctx.fillRect(0, ROAD_TOP_Y - 4, BATTLE_W, 4);
        ctx.fillStyle = chapter.grassColor;
        ctx.fillRect(0, ROAD_TOP_Y - 12, BATTLE_W, 8);
        ctx.fillStyle = chapter.roadColor;
        ctx.fillRect(0, ROAD_TOP_Y, BATTLE_W, BATTLE_H - ROAD_TOP_Y);

        for (let x = 28; x < BATTLE_W; x += 84) {
          ctx.fillStyle = 'rgba(255, 248, 235, 0.2)';
          ctx.fillRect(x, BATTLE_FOOT_Y + 8, 28, 6);
          ctx.fillStyle = 'rgba(43, 27, 36, 0.14)';
          ctx.fillRect(x + 40, BATTLE_FOOT_Y + 18, 20, 5);
        }
      }

      // Dynamic 32-bit Hi-Bit sunbeams + atmospheric weather
      drawSunbeamsAndMotes(ctx, BATTLE_W, BATTLE_H, t, 0, chapter.id, rm);
      drawChapterWeather(ctx, weatherRef.current, chapter.id, 0, t, BATTLE_W, ROAD_TOP_Y, false, rm);

      const isPlayerSlash = anim.active && (anim.kind === 'player' || anim.kind === 'ultimate');
      const isFly = anim.active && elapsed >= 240 && elapsed <= anim.impactMs;
      const isImpact = anim.active && elapsed >= anim.impactMs;
      const impactElapsed = isImpact ? elapsed - anim.impactMs : 0;

      // Hero pose: smooth 4-frame sword swing (windup -> lunge slash -> horizontal release)
      let heroPoseKey = battleEndRef.current === 'victory' ? 'happy' : 'idle';
      let heroDx = 0;
      if (isPlayerSlash) {
        if (elapsed < 560) {
          heroPoseKey = 'attack';
          heroDx = Math.round(Math.sin((Math.min(560, elapsed) / 560) * Math.PI) * 46);
        }
      } else if (anim.active && anim.kind === 'heal') {
        if (elapsed < 480) heroPoseKey = 'cast';
      } else if (anim.active && anim.kind === 'enemy' && isImpact) {
        heroPoseKey = 'hurt';
        if (!rm && impactElapsed < 420) {
          heroDx = Math.round(Math.sin(impactElapsed * 0.06) * 12) - 8;
        }
      }

      // Enemy pose
      let enemyPoseKey = 'idle';
      let enemyDx = 0;
      let enemyAlpha = 1;
      if (anim.active && anim.kind === 'purify') {
        enemyPoseKey = 'purify';
        enemyAlpha = Math.max(0.15, 1 - elapsed / anim.durationMs);
      } else if (anim.active && anim.kind === 'enemy') {
        if (elapsed < 320) {
          enemyPoseKey = 'windup';
        } else if (elapsed < 620) {
          enemyPoseKey = 'attack';
          enemyDx = -Math.round(Math.sin(((elapsed - 320) / 300) * Math.PI) * 38);
        }
      } else if (anim.active && (anim.kind === 'player' || anim.kind === 'ultimate' || anim.kind === 'pet') && isImpact) {
        enemyPoseKey = 'hurt';
        if (!rm && impactElapsed < 480) {
          enemyDx = Math.round(Math.sin(impactElapsed * 0.06) * 14) + 8;
        }
      }

      // 2. Pet Sprite (grounded on cobblestone road)
      const petX = 148;
      const petInfo = manifest.pets[activePet.id];
      if (petInfo) {
        let petPose = 'idle';
        if (anim.active && anim.kind === 'pet') petPose = 'skill';
        else if (battleEndRef.current === 'victory' || (anim.active && (anim.kind === 'player' || anim.kind === 'ultimate') && isImpact)) {
          petPose = 'cheer';
        }
        const pFrames = petInfo.poses?.[petPose] || [0, 1, 2, 3];
        const pFr = rm ? pFrames[0] : pFrames[Math.floor(t * 6) % pFrames.length];
        const hopY = rm ? 0 : Math.round(Math.abs(Math.sin(t * 3.5)) * -6);
        drawSoftShadow(ctx, petX, BATTLE_FOOT_Y, 24, 6, 0.54);
        drawScenePet(ctx, manifest, activePet.id, `s${petStage}`, pFr, petX, BATTLE_FOOT_Y + hopY, false, 78);
      }

      // 3. Hero Sprite (grounded at BATTLE_FOOT_Y on cobblestone road)
      const heroX = 268 + heroDx;
      const heroFrames = manifest.hero.poses[heroPoseKey] || [0, 1, 2, 3];
      let heroFr = heroFrames[0];
      if (!rm) {
        heroFr =
          heroPoseKey === 'attack'
            ? heroFrames[Math.min(heroFrames.length - 1, Math.floor((elapsed / 460) * heroFrames.length))]
            : heroPoseKey === 'cast'
              ? heroFrames[Math.min(heroFrames.length - 1, Math.floor((elapsed / 480) * heroFrames.length))]
              : heroFrames[Math.floor(t * (heroPoseKey === 'happy' ? 6 : 4)) % heroFrames.length];
      }
      drawSoftShadow(ctx, heroX, BATTLE_FOOT_Y, 34, 7, 0.60);
      drawSceneHero(ctx, manifest, save.equipped, heroFr, heroX, BATTLE_FOOT_Y, false, 132, 1);

      // 4. Monster / Boss Sprite (grounded at BATTLE_FOOT_Y on cobblestone road)
      const enemyX = 706 + enemyDx;
      const mInfo = manifest.monsters[enemy.spriteId];
      if (mInfo && (enemyHpRef.current > 0 || anim.active)) {
        const mFrames = mInfo.poses[enemyPoseKey] || [0, 1, 2, 3];
        const mFr = rm
          ? mFrames[0]
          : mFrames[Math.floor(t * (enemyPoseKey === 'idle' ? 4 : 8)) % mFrames.length];
        drawSoftShadow(
          ctx,
          enemyX,
          BATTLE_FOOT_Y,
          enemy.isBoss ? 56 : 36,
          enemy.isBoss ? 10 : 7,
          0.62 * enemyAlpha
        );
        drawSceneMonster(
          ctx,
          manifest,
          enemy.spriteId,
          enemy.isBoss,
          mFr,
          enemyX,
          BATTLE_FOOT_Y,
          enemyAlpha,
          enemy.isBoss ? 156 : 104
        );
      }

      // 5. Hi-Bit Sword Swing Crescent Arc + Crescent Energy Wave & Boss Projectiles
      const fxAnimInfo = manifest.props?.fxAnim;
      const fxAnimImg = fxAnimInfo ? manifest._images[fxAnimInfo.sheet] : null;
      const bossFxInfo = manifest.props?.bossFx;
      const bossFxImg = bossFxInfo ? manifest._images[bossFxInfo.sheet] : null;

      const waveTheme =
        anim.fxKey === 'fireball'
          ? { glow: '#ff7034', core: '#ffe26a', aura: 'rgba(255, 128, 52, 0.36)' }
          : anim.fxKey === 'shield'
            ? { glow: '#48a4ff', core: '#e6f7ff', aura: 'rgba(72, 164, 255, 0.36)' }
            : { glow: '#ffd24c', core: '#fffdf2', aura: 'rgba(255, 224, 102, 0.38)' };

      if (anim.active) {
        // 5a. Melee Sword-Swing Crescent Slash Trail right at Hero's blade (110ms..430ms)
        if (isPlayerSlash && elapsed >= 110 && elapsed <= 430) {
          const swingProg = (elapsed - 110) / 320;
          drawMeleeSlashArc(ctx, heroX + 36, BATTLE_FOOT_Y - 54, swingProg, waveTheme);
        }

        // 5b. Horizontal Crescent Sword Wave (player/ultimate) OR Enemy/Pet Projectile
        if (isFly && anim.kind !== 'heal' && anim.kind !== 'purify') {
          const p = Math.max(0, Math.min(1, (elapsed - 240) / (anim.impactMs - 240)));
          if (isPlayerSlash) {
            const waveX = Math.round(344 + (676 - 344) * p);
            const waveY = BATTLE_FOOT_Y - 56;
            drawCrescentWave(
              ctx,
              waveX,
              waveY,
              anim.kind === 'ultimate' ? 58 : 44,
              waveTheme,
              anim.kind === 'ultimate',
              t
            );
          } else {
            ctx.save();
            ctx.imageSmoothingEnabled = false;
            const fromHero = anim.kind !== 'enemy';
            const startX = anim.kind === 'pet' ? petX + 28 : 656;
            const endX = fromHero ? 682 : 282;
            const curX = Math.floor(startX + (endX - startX) * p);
            let arcY = Math.floor(BATTLE_FOOT_Y - 52 - Math.sin(p * Math.PI) * 42);

            if (anim.kind === 'enemy' && enemy.isBoss) {
              if (enemy.spriteId === 'bear_king') {
                arcY = BATTLE_FOOT_Y - 32;
              } else if (enemy.spriteId === 'chalk_boss' || enemy.spriteId === 'lord_mute') {
                arcY = Math.floor(54 + p * (BATTLE_FOOT_Y - 96));
              }
            }

            if (anim.kind === 'enemy' && enemy.isBoss && bossFxImg && bossFxInfo.bosses?.[enemy.spriteId]) {
              const bFrames = bossFxInfo.bosses[enemy.spriteId];
              const bf = bFrames[Math.floor(elapsed / 90) % bFrames.length];
              ctx.drawImage(bossFxImg, bf * 32, 0, 32, 32, curX - 40, arcY - 40, 80, 80);
            } else if (fxAnimImg) {
              const frames = fxAnimInfo.poses?.fireball || [6, 7, 8];
              const ff = frames[Math.floor(elapsed / 85) % frames.length];
              ctx.drawImage(fxAnimImg, ff * 32, 0, 32, 32, curX - 36, arcY - 36, 72, 72);
            }
            ctx.restore();
          }
        }

        ctx.save();
        ctx.imageSmoothingEnabled = false;
        // Heal Effect
        if (anim.kind === 'heal' && fxAnimImg && elapsed < 1200) {
          const hFrames = fxAnimInfo.poses?.heal || [12, 13, 14, 15];
          const hf = hFrames[Math.floor(elapsed / 120) % hFrames.length];
          const lift = Math.floor((elapsed / 1200) * 36);
          ctx.drawImage(fxAnimImg, hf * 32, 0, 32, 32, heroX - 38, BATTLE_FOOT_Y - 92 - lift, 76, 76);
        }

        // Purify Effect on Enemy Defeat
        if (anim.kind === 'purify' && fxAnimImg) {
          const pFrames = fxAnimInfo.poses?.purify || [20, 21, 22, 23];
          const pf = pFrames[Math.floor(elapsed / 140) % pFrames.length];
          ctx.drawImage(fxAnimImg, pf * 32, 0, 32, 32, enemyX - 44, BATTLE_FOOT_Y - 96, 88, 88);
        }
        ctx.restore();

        // Impact Diagonal Slash Flash + Sparks + Floating Damage Badge
        if (isImpact && anim.kind !== 'purify') {
          const targetX = anim.kind === 'enemy' ? heroX : anim.kind === 'heal' ? heroX : enemyX;
          const targetY = BATTLE_FOOT_Y - 54;
          if (impactElapsed < 480) {
            const sp = impactElapsed / 480;
            if (isPlayerSlash && sp < 0.65) {
              ctx.save();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = Math.max(2, 7 * (1 - sp));
              ctx.beginPath();
              ctx.moveTo(targetX - 36, targetY - 34);
              ctx.lineTo(targetX + 36, targetY + 34);
              ctx.stroke();
              ctx.restore();
            }
            const rad = 16 + sp * 48;
            const sparkCols = anim.kind === 'enemy' ? ['#ee5656', '#a670e8'] : ['#ffd24c', '#ff923e', '#fff8eb'];
            for (let k = 0; k < 10; k += 1) {
              const ang = (k / 10) * Math.PI * 2;
              ctx.fillStyle = sparkCols[k % sparkCols.length];
              ctx.fillRect(
                Math.floor(targetX + Math.cos(ang) * rad) - 4,
                Math.floor(targetY + Math.sin(ang) * rad) - 4,
                8,
                8
              );
            }
          }
          if (anim.popText) {
            const rise = Math.min(54, Math.floor((impactElapsed / 650) * 48));
            drawDamageBadge(targetX, targetY - 46 - rise, anim.popText, anim.popColor);
          }
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [manifest, chapter, activePet.id, petStage, save.equipped, enemy.spriteId, enemy.isBoss]);

  const loadQuestion = useCallback(
    (skillType) => {
      activeSkillRef.current = skillType;
      setActiveSkill(skillType);
      setDisabledChoices([]);
      setRevealedSyllable(false);
      setFeedback(null);
      spellBoostRef.current = false;
      let q;
      const recent = recentIdsRef.current;
      if (skillType === 'listen') {
        q = genListenQuestion(chapter.id, save.difficulty, wrongWordsRef.current, recent);
        recentIdsRef.current = [...recent, q.target.id].slice(-6);
        speakEnglish(q.target.word, { slow: save.speechSlow });
      } else if (skillType === 'spell') {
        q = genSpellQuestion(chapter.id, save.difficulty, wrongWordsRef.current, recent);
        recentIdsRef.current = [...recent, q.target.id].slice(-6);
        const initSlots = q.letters.map((_, idx) =>
          idx === q.prefilledIndex ? { id: `pre-${idx}`, ch: q.letters[idx], locked: true } : null
        );
        setSpellSlots(initSlots);
        speakEnglish(q.target.word, { slow: save.speechSlow });
      } else if (skillType === 'sentence') {
        q = genSentenceQuestion(chapter.id, save.difficulty, wrongWordsRef.current, recent);
        recentIdsRef.current = [...recent, q.sentence.id].slice(-6);
      } else {
        q = genCategoryQuestion(chapter.id, save.difficulty, wrongWordsRef.current, recent);
        recentIdsRef.current = [...recent, q.target.id].slice(-6);
      }
      setQuestion(q);
    },
    [chapter.id, save.difficulty, save.speechSlow]
  );

  useEffect(() => {
    loadQuestion('listen');
  }, [enemy.id, loadQuestion]);

  const recordWordResult = (wordId, isCorrect) => {
    if (!wordId) return;
    onUpdateSave((prev) => {
      const wasWrong = prev.wrongWords.includes(wordId);
      const prevMastery = prev.wordMastery?.[wordId] || 0;
      const nextMastery = isCorrect ? prevMastery + 1 : prevMastery;
      const nextCollected =
        isCorrect && !prev.collectedWords.includes(wordId)
          ? [...prev.collectedWords, wordId]
          : prev.collectedWords;
      const nextWrong = isCorrect
        ? prev.wrongWords.filter((id) => id !== wordId)
        : wasWrong
          ? prev.wrongWords
          : [...prev.wrongWords, wordId];

      return {
        collectedWords: nextCollected,
        wrongWords: nextWrong,
        wordMastery: { ...prev.wordMastery, [wordId]: nextMastery },
        stats: {
          ...prev.stats,
          totalCorrect: prev.stats.totalCorrect + (isCorrect ? 1 : 0),
          totalWrong: prev.stats.totalWrong + (isCorrect ? 0 : 1),
          fixedWrongCount: (prev.stats.fixedWrongCount || 0) + (isCorrect && wasWrong ? 1 : 0),
        },
      };
    });
  };

  const handleVictory = (finalHp) => {
    // Play 650ms Purify smile animation before showing victory panel
    animRef.current = {
      active: true,
      kind: 'purify',
      fxKey: 'purify',
      startMs: performance.now(),
      durationMs: 700,
      impactMs: 100,
      popText: '',
      popColor: '#ffd24c',
    };

    scheduleTimer(() => {
      playSfx('victory');
      speakChinese(`太厲害了！淨化了${enemy.name}！`, { slow: save.speechSlow });
      const goldEarned = enemy.gold + bonuses.goldBonus + bonusGoldRef.current;
      const xpEarned = enemy.xp;
      const berriesEarned = enemy.berries;

      let newLevel = save.level;
      let newXp = save.xp + xpEarned;
      let levelsGained = 0;
      while (newXp >= xpForNextLevel(newLevel)) {
        newXp -= xpForNextLevel(newLevel);
        newLevel += 1;
        levelsGained += 1;
      }

      const nextBaseMaxHp = save.baseMaxHp + levelsGained * 10;
      const nextTotalMaxHp = nextBaseMaxHp + bonuses.maxHp;
      const savedHp = levelsGained > 0 ? nextTotalMaxHp : Math.max(20, finalHp);

      const defeatedNodes = save.defeatedNodes.includes(enemy.id)
        ? save.defeatedNodes
        : [...save.defeatedNodes, enemy.id];

      const unlockedChapters = [...save.unlockedChapters];
      let unlockedNextChapter = null;
      let unlockedPet = null;
      let pipBonusXp = 0;

      if (enemy.isBoss) {
        const chapIdx = CHAPTERS.findIndex((c) => c.id === chapter.id);
        if (chapIdx >= 0 && chapIdx + 1 < CHAPTERS.length) {
          const nextChap = CHAPTERS[chapIdx + 1];
          if (!unlockedChapters.includes(nextChap.id)) {
            unlockedChapters.push(nextChap.id);
            unlockedNextChapter = nextChap.name;
          }
        }
        const rewardPetId = chapter.petRewardId;
        if (rewardPetId && !save.pets?.[rewardPetId]?.unlocked) {
          unlockedPet = PETS.find((p) => p.id === rewardPetId);
        } else if (rewardPetId === 'pip') {
          pipBonusXp = 20;
        }
      }

      const nextPets = { ...save.pets };
      if (unlockedPet) {
        nextPets[unlockedPet.id] = { unlocked: true, xp: 0, affection: 1 };
      }
      if (nextPets[activePet.id]?.unlocked) {
        nextPets[activePet.id] = {
          ...nextPets[activePet.id],
          xp: (nextPets[activePet.id].xp || 0) + 6 + (activePet.id === 'pip' ? pipBonusXp : 0),
        };
      } else if (pipBonusXp > 0 && nextPets.pip?.unlocked) {
        nextPets.pip = { ...nextPets.pip, xp: (nextPets.pip.xp || 0) + pipBonusXp };
      }

      onUpdateSave({
        hp: savedHp,
        baseMaxHp: nextBaseMaxHp,
        gold: save.gold + goldEarned,
        berries: save.berries + berriesEarned,
        level: newLevel,
        xp: newXp,
        defeatedNodes,
        unlockedChapters,
        pets: nextPets,
        stats: {
          ...save.stats,
          battlesWon: save.stats.battlesWon + 1,
          maxCombo: Math.max(save.stats.maxCombo || 0, comboRef.current),
        },
      });

      setVictoryRewards({
        goldEarned,
        xpEarned,
        berriesEarned,
        leveledUp: levelsGained > 0,
        newLevel,
        unlockedNextChapter,
        unlockedPet,
        pipBonusXp,
      });
      setBattleEnd('victory');

      if (enemy.isBoss) {
        if (chapter.id === 'castle') {
          setCutscene({
            title: EPILOGUE_SCRIPT.title,
            pages: [...(chapStory?.bossPostPurify || []), ...(EPILOGUE_SCRIPT.pages || [])],
            kind: 'epilogue',
          });
        } else if (chapStory?.bossPostPurify) {
          setCutscene({
            title: `${enemy.name} 的心聲`,
            pages: chapStory.bossPostPurify,
            kind: 'post',
          });
        }
      }
    }, 680);
  };

  const triggerTurnOutcome = ({ ok, wordId, skillKind, title, detail }) => {
    if (battleEnd || isAnimating) return;
    recordWordResult(wordId, ok);
    setIsAnimating(true);

    if (ok) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      onUpdateSave((prev) => ({
        stats: { ...prev.stats, maxCombo: Math.max(prev.stats.maxCombo || 0, nextCombo) },
      }));
      setUltimateCharge((c) => Math.min(3, c + 1));
      if (petCooldown > 0) setPetCooldown((c) => c - 1);

      const boost = spellBoostRef.current ? 12 : 0;
      spellBoostRef.current = false;
      const isHeal = skillKind === 'category';
      const dmg = isHeal
        ? Math.round(heroAtk * 0.5)
        : Math.round((heroAtk + (skillKind === 'spell' ? 10 : 4) + boost) * (1 + (nextCombo - 1) * 0.15));
      const healAmt = isHeal ? 24 : 0;
      const nextEnemyHp = Math.max(0, enemyHp - dmg);
      const nextHeroHp = isHeal ? Math.min(maxHp, heroHp + healAmt) : heroHp;

      const fxKey =
        skillKind === 'spell' ? 'fireball' : skillKind === 'sentence' ? 'shield' : isHeal ? 'heal' : 'slash';

      playSfx('tap');
      setFeedback({ ok: true, title, detail });

      animRef.current = {
        active: true,
        kind: isHeal ? 'heal' : 'player',
        fxKey,
        startMs: performance.now(),
        durationMs: ANIM_TOTAL_MS,
        impactMs: ANIM_IMPACT_MS,
        popText: isHeal ? `+${healAmt}HP -${dmg}` : `-${dmg}!`,
        popColor: isHeal ? '#a8ea84' : '#ffd24c',
      };

      scheduleTimer(() => {
        if (isHeal) {
          playSfx('heal');
          setHeroHp(nextHeroHp);
        } else {
          playSfx(skillKind === 'spell' ? 'crit' : 'hit');
        }
        setEnemyHp(nextEnemyHp);
      }, ANIM_IMPACT_MS);

      scheduleTimer(() => {
        setIsAnimating(false);
        if (nextEnemyHp <= 0) {
          handleVictory(nextHeroHp);
        } else {
          loadQuestion(activeSkillRef.current);
        }
      }, ANIM_TOTAL_MS);
    } else {
      setCombo(0);
      spellBoostRef.current = false;
      if (petCooldown > 0) setPetCooldown((c) => c - 1);
      const taken = Math.max(5, Math.round(enemy.atk * 0.75));
      const nextHeroHp = Math.max(0, heroHp - taken);
      setFeedback({ ok: false, title, detail });

      animRef.current = {
        active: true,
        kind: 'enemy',
        fxKey: 'fireball',
        startMs: performance.now(),
        durationMs: ANIM_TOTAL_MS,
        impactMs: ANIM_IMPACT_MS,
        popText: `-${taken} HP`,
        popColor: '#ffa2b2',
      };

      scheduleTimer(() => {
        playSfx('wrong');
        setHeroHp(nextHeroHp);
      }, ANIM_IMPACT_MS);

      scheduleTimer(() => {
        setIsAnimating(false);
        if (nextHeroHp <= 0) {
          onUpdateSave({ hp: maxHp });
          setBattleEnd('defeat');
        } else if (activeSkillRef.current === 'spell') {
          setSpellSlots((cur) => cur.map((s) => (s?.locked ? s : null)));
        }
      }, ANIM_TOTAL_MS);
    }
  };

  // Spell tile click / keyboard handler
  const handlePickTile = useCallback(
    (tile) => {
      if (!question || question.type !== 'spell' || isAnimating || feedback?.ok || battleEnd) return;
      if (spellSlots.some((s) => s?.id === tile.id)) return;
      const emptyIdx = spellSlots.findIndex((s) => s === null);
      if (emptyIdx === -1) return;
      playSfx('tap');
      const next = [...spellSlots];
      next[emptyIdx] = tile;
      setSpellSlots(next);

      if (next.every((s) => s !== null)) {
        const formed = next.map((s) => s.ch).join('');
        const target = question.target;
        if (formed === target.word) {
          speakEnglish(target.word, { slow: save.speechSlow });
          triggerTurnOutcome({
            ok: true,
            wordId: target.id,
            skillKind: 'spell',
            title: `拼字火球命中！「${target.word}」`,
            detail: `${target.zh} — ${target.example}`,
          });
        } else {
          speakEnglish(target.word, { slow: true });
          triggerTurnOutcome({
            ok: false,
            wordId: target.id,
            skillKind: 'spell',
            title: '差一點點！別灰心，聽音節再拼一次',
            detail: `${target.word}（${target.syllables}）= ${target.zh}`,
          });
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [question, isAnimating, feedback, battleEnd, spellSlots, save.speechSlow]
  );

  const handleRemoveSlot = useCallback(
    (idx) => {
      if (!spellSlots[idx] || spellSlots[idx].locked || isAnimating || battleEnd) return;
      playSfx('tap');
      const next = [...spellSlots];
      next[idx] = null;
      setSpellSlots(next);
    },
    [spellSlots, isAnimating, battleEnd]
  );

  const keyHandlerRef = useRef(null);
  keyHandlerRef.current = (e) => {
    if (cutscene || !question || question.type !== 'spell' || isAnimating || battleEnd) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Backspace') {
      for (let i = spellSlots.length - 1; i >= 0; i -= 1) {
        if (spellSlots[i] && !spellSlots[i].locked) {
          handleRemoveSlot(i);
          break;
        }
      }
    } else if (/^[a-zA-Z]$/.test(e.key)) {
      const ch = e.key.toLowerCase();
      const avail = question.tiles.find(
        (t) => t.ch === ch && !spellSlots.some((s) => s?.id === t.id)
      );
      if (avail) handlePickTile(avail);
    }
  };

  useEffect(() => {
    const onKey = (e) => keyHandlerRef.current?.(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Differentiated 5-Pet Helper Skills (P0 fix!)
  const handlePetHelper = () => {
    if (petCooldown > 0 || !question || isAnimating || battleEnd) return;
    unlockAudio();
    playSfx('pet');
    setPetCooldown(2);
    const cheer = activePet.cheers[0];
    speakChinese(cheer.zh, { slow: save.speechSlow });

    const st = activePet.skillType || 'hint_letter';
    let popText = '';
    let heal = 12 + petStage * 3;

    // Smart Spell Helper: fix first wrong OR empty slot so we never auto-submit a wrong spelling!
    const fillSafeSpellLetter = (boostDmg = false) => {
      const targetLetters = question.letters;
      let targetIdx = spellSlots.findIndex((s, i) => s === null || s.ch !== targetLetters[i]);
      if (targetIdx === -1) return false;
      const neededCh = targetLetters[targetIdx];
      // Clear wrong slot first if needed
      const working = [...spellSlots];
      if (working[targetIdx] && !working[targetIdx].locked) {
        working[targetIdx] = null;
      }
      const matchTile = question.tiles.find(
        (t) => t.ch === neededCh && !working.some((s) => s?.id === t.id)
      );
      if (!matchTile) return false;
      if (boostDmg) spellBoostRef.current = true;
      working[targetIdx] = matchTile;
      setSpellSlots(working);
      if (working.every((s) => s !== null)) {
        const formed = working.map((s) => s.ch).join('');
        if (formed === question.target.word) {
          speakEnglish(question.target.word, { slow: save.speechSlow });
          triggerTurnOutcome({
            ok: true,
            wordId: question.target.id,
            skillKind: 'spell',
            title: `${activePet.name} 協助完成拼字！「${question.target.word}」`,
            detail: `${question.target.zh} — ${question.target.example}`,
          });
        }
      }
      return true;
    };

    if (st === 'hint_letter') {
      // Pip: Reveal syllable hint + heal (or safe spell letter)
      setRevealedSyllable(true);
      if (question.type === 'spell') fillSafeSpellLetter(false);
      else if (question.type === 'listen' || question.type === 'category') {
        const wrong = question.options.filter((o) => o.id !== question.target.id && !disabledChoices.includes(o.id));
        if (wrong[0]) setDisabledChoices((prev) => [...prev, wrong[0].id]);
      }
      popText = `提示 +${heal}HP`;
    } else if (st === 'remove_wrong') {
      // Hooty: Eliminate up to 2 wrong choices
      if (question.type === 'listen' || question.type === 'category') {
        const wrongs = question.options.filter((o) => o.id !== question.target.id && !disabledChoices.includes(o.id)).slice(0, 2);
        setDisabledChoices((prev) => [...prev, ...wrongs.map((w) => w.id)]);
      } else if (question.type === 'sentence') {
        const wrongs = question.options.filter((c) => c !== question.sentence.answer && !disabledChoices.includes(c)).slice(0, 2);
        setDisabledChoices((prev) => [...prev, ...wrongs]);
      } else if (question.type === 'spell') {
        fillSafeSpellLetter(false);
      }
      popText = `排除錯誤 +${heal}HP`;
    } else if (st === 'spell_crit') {
      // Puff: Smart spell fill with instant +12 damage boost
      if (question.type === 'spell') {
        fillSafeSpellLetter(true);
        popText = `魔法 +12傷`;
      } else {
        spellBoostRef.current = true;
        popText = `魔法 +12傷 +${heal}HP`;
      }
    } else if (st === 'shield_heal') {
      // Ticky: Big heal +1 combo +1 ultimate charge!
      heal = 28 + petStage * 4;
      setCombo((c) => c + 1);
      setUltimateCharge((u) => Math.min(3, u + 1));
      popText = `+${heal}HP COMBO!`;
    } else if (st === 'gold_combo') {
      // Lumi: Direct starlight damage + bonus gold + heal!
      heal = 16;
      bonusGoldRef.current += 10;
      setBossBonusGold((g) => g + 10);
      const starDmg = Math.round(heroAtk * 0.9);
      const nextEnemyHp = Math.max(0, enemyHp - starDmg);
      setHeroHp((h) => Math.min(maxHp, h + heal));
      setIsAnimating(true);
      setFeedback({
        ok: true,
        title: `${activePet.name} 施放星光共鳴！`,
        detail: `造成 ${starDmg} 點星光傷害、回復 ${heal} HP，勝利金幣 +10 G！`,
      });
      animRef.current = {
        active: true,
        kind: 'pet',
        fxKey: 'rainbow',
        startMs: performance.now(),
        durationMs: 1300,
        impactMs: 650,
        popText: `-${starDmg}! +10G`,
        popColor: '#ffd24c',
      };
      scheduleTimer(() => {
        playSfx('crit');
        setEnemyHp(nextEnemyHp);
      }, 650);
      scheduleTimer(() => {
        setIsAnimating(false);
        if (nextEnemyHp <= 0) handleVictory(Math.min(maxHp, heroHp + heal));
      }, 1300);
      return;
    }

    setHeroHp((h) => Math.min(maxHp, h + heal));
    animRef.current = {
      active: true,
      kind: 'heal',
      fxKey: 'heal',
      startMs: performance.now(),
      durationMs: 1000,
      impactMs: 120,
      popText,
      popColor: '#a8ea84',
    };
  };

  // Limit Break Ultimate (1.7s Rainbow Finisher)
  const handleUltimate = () => {
    if (ultimateCharge < 3 || isAnimating || battleEnd) return;
    unlockAudio();
    setIsAnimating(true);
    setUltimateCharge(0);
    onUpdateSave((prev) => ({
      stats: { ...prev.stats, ultimatesUsed: (prev.stats.ultimatesUsed || 0) + 1 },
    }));
    speakChinese('彩虹單字終結技！發射！', { slow: save.speechSlow });
    const dmg = Math.round(heroAtk * 2.4);
    const nextEnemyHp = Math.max(0, enemyHp - dmg);

    setFeedback({
      ok: true,
      title: '彩虹單字終結技發動！',
      detail: `對 ${enemy.name} 造成 ${dmg} 點超強光芒傷害！`,
    });

    animRef.current = {
      active: true,
      kind: 'ultimate',
      fxKey: 'rainbow',
      startMs: performance.now(),
      durationMs: ANIM_TOTAL_MS,
      impactMs: ANIM_IMPACT_MS,
      popText: `-${dmg}!`,
      popColor: '#ffd24c',
    };

    scheduleTimer(() => {
      playSfx('ultimate');
      setEnemyHp(nextEnemyHp);
    }, ANIM_IMPACT_MS);

    scheduleTimer(() => {
      setIsAnimating(false);
      if (nextEnemyHp <= 0) handleVictory(heroHp);
    }, ANIM_TOTAL_MS);
  };

  const handleChoiceOption = (opt) => {
    unlockAudio();
    if (!question || battleEnd || isAnimating || feedback?.ok) return;
    if (question.type === 'listen' || question.type === 'category') {
      const ok = opt.id === question.target.id;
      speakEnglish(question.target.word, { slow: !ok || save.speechSlow });
      triggerTurnOutcome({
        ok,
        wordId: question.target.id,
        skillKind: question.type === 'listen' ? 'listen' : 'category',
        title: ok ? `答對了！「${question.target.word}」` : '再聽一次發音，我們記起來！',
        detail: `${question.target.word}（${question.target.syllables}）= ${question.target.zh}`,
      });
    } else if (question.type === 'sentence') {
      const ok = opt === question.sentence.answer;
      speakEnglish(question.sentence.fullSentence, { slow: !ok || save.speechSlow });
      triggerTurnOutcome({
        ok,
        wordId: null,
        skillKind: 'sentence',
        title: ok ? '句型護盾成功反擊！' : '聽聽正確的完整句子吧！',
        detail: `${question.sentence.fullSentence}（${question.sentence.zh}）`,
      });
    }
  };

  return (
    <div className={`battle-shell ${save.reduceMotion ? 'reduce-motion' : ''}`}>
      {/* TOP BATTLE ARENA */}
      <section className="battle-arena pixel-panel">
        <div className="battle-top-hud">
          <div className="fighter-hud">
            <strong>{save.heroName}</strong>
            <div className="pixel-bar hp-bar-track">
              <div
                className="pixel-bar-trail"
                style={{ width: `${Math.max(0, Math.min(100, (heroTrailHp / maxHp) * 100))}%` }}
              />
              <div
                className="pixel-bar-fill bar-hp"
                style={{ width: `${Math.max(0, Math.min(100, (heroHp / maxHp) * 100))}%` }}
              />
            </div>
            <span>HP {heroHp} / {maxHp}</span>
          </div>

          <div className="combo-center">
            {combo > 0 && <span className="combo-pill">COMBO x{combo}</span>}
            <div className="ult-gauge-wrap">
              <PixelIcon name="rainbow" size={18} />
              <div className="pixel-bar ult-bar">
                <div className="pixel-bar-fill bar-ult" style={{ width: `${(ultimateCharge / 3) * 100}%` }} />
              </div>
            </div>
          </div>

          <div className="fighter-hud fighter-enemy">
            <strong>{enemy.name}</strong>
            <div className="pixel-bar hp-bar-track">
              <div
                className="pixel-bar-trail"
                style={{ width: `${Math.max(0, Math.min(100, (enemyTrailHp / enemy.hp) * 100))}%` }}
              />
              <div
                className="pixel-bar-fill bar-enemy"
                style={{ width: `${Math.max(0, Math.min(100, (enemyHp / enemy.hp) * 100))}%` }}
              />
            </div>
            <span>HP {enemyHp} / {enemy.hp}</span>
          </div>
        </div>

        {monsterQuip && !battleEnd && (
          <div className="monster-quip-strip">
            <PixelIcon name="sparkle" size={16} />
            <span>{enemy.name}：「{monsterQuip}」</span>
          </div>
        )}

        <div className="battle-stage-view">
          <canvas
            ref={canvasRef}
            width={BATTLE_W}
            height={BATTLE_H}
            className="battle-bg-canvas hibit-canvas"
            aria-label={`${enemy.name} 像素戰鬥舞台`}
          />
        </div>
      </section>

      {/* BOTTOM COMMAND & QUESTION DECK */}
      {!battleEnd ? (
        <section className="battle-deck pixel-panel">
          <div className="skill-bar">
            {[
              { id: 'listen', icon: 'sword', label: '聽力斬' },
              { id: 'spell', icon: 'fireball', label: '拼字火球' },
              { id: 'sentence', icon: 'shield', label: '句型護盾' },
              { id: 'category', icon: 'potion', label: '分類治癒' },
            ].map((sk) => (
              <button
                key={sk.id}
                type="button"
                disabled={isAnimating}
                className={`pixel-btn pixel-btn-sm ${activeSkill === sk.id ? 'pixel-btn-primary' : ''}`}
                onClick={() => {
                  unlockAudio();
                  playSfx('tap');
                  loadQuestion(sk.id);
                }}
              >
                <PixelIcon name={sk.icon} size={20} />
                <span>{sk.label}</span>
              </button>
            ))}

            <button
              type="button"
              disabled={petCooldown > 0 || isAnimating}
              className="pixel-btn pixel-btn-sm pixel-btn-gold"
              onClick={handlePetHelper}
            >
              <PixelIcon name="sparkle" size={18} />
              <span>{petCooldown > 0 ? `夥伴冷卻 (${petCooldown})` : `${activePet.name.split(' ')[0]} 支援`}</span>
            </button>

            {ultimateCharge >= 3 && (
              <button
                type="button"
                disabled={isAnimating}
                className="pixel-btn pixel-btn-sm pixel-btn-rainbow"
                onClick={handleUltimate}
              >
                <PixelIcon name="rainbow" size={20} />
                <span>彩虹終結技!</span>
              </button>
            )}

            <button
              type="button"
              className="pixel-btn pixel-btn-xs"
              onClick={() => {
                playSfx('tap');
                onUpdateSave({ speechSlow: !save.speechSlow });
              }}
              aria-label="切換朗讀速度"
            >
              <PixelIcon name={save.speechSlow ? 'turtle' : 'speaker'} size={16} />
              <span>{save.speechSlow ? '慢速' : '正常'}</span>
            </button>

            <button
              type="button"
              className="pixel-btn pixel-btn-xs"
              onClick={() => onUpdateSave({ reduceMotion: !save.reduceMotion })}
              aria-label="切換動態效果"
            >
              <PixelIcon name={save.reduceMotion ? 'play' : 'pause'} size={16} />
            </button>

            <button
              type="button"
              disabled={isAnimating}
              className="pixel-btn pixel-btn-xs pixel-btn-ghost"
              onClick={() => {
                playSfx('tap');
                onUpdateSave({ hp: Math.max(15, heroHp) });
                onFinish();
              }}
            >
              撤退回地圖
            </button>
          </div>

          {question && (
            <div className="question-stage">
              <div className="question-header-row">
                <p className="question-prompt">{question.promptZh}</p>
                {(question.type === 'listen' || question.type === 'spell') && (
                  <div className="audio-replay-row">
                    <button
                      type="button"
                      className="pixel-btn pixel-btn-sm pixel-btn-secondary"
                      onClick={() => {
                        unlockAudio();
                        speakEnglish(question.target.word, { slow: false });
                      }}
                    >
                      <PixelIcon name="speaker" size={18} />
                      <span>重播發音</span>
                    </button>
                    <button
                      type="button"
                      className="pixel-btn pixel-btn-sm"
                      onClick={() => {
                        unlockAudio();
                        speakEnglish(question.target.word, { slow: true });
                      }}
                    >
                      <PixelIcon name="turtle" size={18} />
                      <span>慢速</span>
                    </button>
                  </div>
                )}
              </div>

              {(question.type === 'listen' || question.type === 'category') && (
                <div className="battle-options-grid">
                  {question.options.map((opt) => {
                    const isOff = disabledChoices.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={isOff || isAnimating || Boolean(feedback?.ok)}
                        className={`choice-card pixel-subpanel ${isOff ? 'is-dimmed' : ''}`}
                        onClick={() => handleChoiceOption(opt)}
                      >
                        <PixelWordIcon wordId={opt.id} size={48} alt={opt.word} />
                        <strong>{question.type === 'category' ? opt.word : opt.zh}</strong>
                        {question.type === 'category' && <small>{opt.zh}</small>}
                      </button>
                    );
                  })}
                </div>
              )}

              {question.type === 'spell' && (
                <div className="spell-arena">
                  <div className="spell-clue-row">
                    <div className="word-pixel-frame">
                      <PixelWordIcon wordId={question.target.id} size={56} alt={question.target.zh} />
                    </div>
                    <div>
                      <strong className="spell-zh">{question.target.zh}</strong>
                      <p className="spell-hint-line">
                        音節線索：
                        {revealedSyllable || save.difficulty === 'low'
                          ? question.target.syllables.replace(/[a-z]/g, (c, i) => (i === 0 ? c : '*'))
                          : question.target.syllables.replace(/[a-z]/g, '*')}
                        （共 {question.target.word.length} 個字母）
                      </p>
                    </div>
                  </div>

                  <div className="spell-slots-row">
                    {spellSlots.map((slot, idx) => (
                      <button
                        key={idx}
                        type="button"
                        disabled={isAnimating}
                        aria-label={`第 ${idx + 1} 格字母：${slot ? slot.ch.toUpperCase() : '空白'}`}
                        onClick={() => handleRemoveSlot(idx)}
                        className={`letter-slot ${slot ? 'is-filled' : ''} ${slot?.locked ? 'is-locked' : ''}`}
                      >
                        {slot ? slot.ch.toUpperCase() : '_'}
                      </button>
                    ))}
                  </div>

                  <div className="spell-tiles-row">
                    {question.tiles.map((tile) => {
                      const used = spellSlots.some((s) => s?.id === tile.id);
                      return (
                        <button
                          key={tile.id}
                          type="button"
                          disabled={used || isAnimating}
                          className={`letter-tile pixel-btn ${used ? 'is-used' : 'pixel-btn-gold'}`}
                          onClick={() => handlePickTile(tile)}
                        >
                          {tile.ch.toUpperCase()}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {question.type === 'sentence' && (
                <div className="sentence-arena">
                  <div className="sentence-card pixel-subpanel">
                    <p className="sentence-en">{question.sentence.prompt}</p>
                    <p className="sentence-zh">{question.sentence.zh}</p>
                  </div>
                  <div className="sentence-choices-row">
                    {question.options.map((choice) => {
                      const isOff = disabledChoices.includes(choice);
                      return (
                        <button
                          key={choice}
                          type="button"
                          disabled={isOff || isAnimating || Boolean(feedback?.ok)}
                          className={`pixel-btn pixel-btn-md ${isOff ? 'is-dimmed' : 'pixel-btn-secondary'}`}
                          onClick={() => handleChoiceOption(choice)}
                        >
                          {choice}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {feedback && (
                <div className={`battle-feedback ${feedback.ok ? 'is-ok' : 'is-wrong'}`} role="status" aria-live="polite">
                  <PixelIcon name={feedback.ok ? 'check' : 'hint'} size={20} />
                  <div>
                    <strong>{feedback.title}</strong>
                    <p>{feedback.detail}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      ) : battleEnd === 'victory' ? (
        <section className="battle-result-card pixel-panel" role="status">
          <div className="result-head">
            <PixelIcon name="trophy" size={40} />
            <div>
              <h2>戰鬥勝利！{enemy.name} 已被淨化！</h2>
              <p>你用英文單字的力量守護了 {chapter.name}！</p>
            </div>
          </div>

          {victoryRewards && (
            <div className="reward-pills-row">
              <span className="res-pill"><PixelIcon name="coin" size={20} /> +{victoryRewards.goldEarned} 金幣</span>
              <span className="res-pill"><PixelIcon name="berry" size={20} /> +{victoryRewards.berriesEarned} 果實</span>
              <span className="res-pill"><PixelIcon name="star" size={20} /> +{victoryRewards.xpEarned} XP</span>
              {bossBonusGold > 0 && (
                <span className="status-tag status-equipped">Lumi 星光加碼 +{bossBonusGold} G</span>
              )}
              {victoryRewards.leveledUp && (
                <span className="status-tag status-equipped">勇者升級至 Lv.{victoryRewards.newLevel}（生命上限提升並回滿血！）</span>
              )}
              {victoryRewards.unlockedNextChapter && (
                <span className="status-tag status-equipped">解鎖新章節：{victoryRewards.unlockedNextChapter}！</span>
              )}
              {victoryRewards.unlockedPet && (
                <span className="status-tag status-equipped">獲得精靈蛋：{victoryRewards.unlockedPet.name}！</span>
              )}
              {victoryRewards.pipBonusXp > 0 && (
                <span className="status-tag status-equipped">果園守護徽章：Pip 獲得 +{victoryRewards.pipBonusXp} 進化經驗！</span>
              )}
            </div>
          )}

          <button type="button" className="pixel-btn pixel-btn-lg pixel-btn-primary" onClick={onFinish}>
            <PixelIcon name="map" size={22} />
            <span>返回冒險地圖</span>
          </button>
        </section>
      ) : (
        <section className="battle-result-card pixel-panel" role="status">
          <div className="result-head">
            <PixelIcon name="heart" size={40} />
            <div>
              <h2>勇者先回村莊休息一下！</h2>
              <p>別擔心，金幣與收集到的單字都完整保留，體力已為你補滿囉！</p>
            </div>
          </div>
          <button type="button" className="pixel-btn pixel-btn-lg pixel-btn-primary" onClick={onFinish}>
            <PixelIcon name="home" size={22} />
            <span>恢復元氣返回地圖</span>
          </button>
        </section>
      )}

      <StoryCutsceneModal
        open={Boolean(cutscene)}
        onClose={() => setCutscene(null)}
        title={cutscene?.title || '魔王對決'}
        pages={cutscene?.pages || []}
        difficulty={save.difficulty}
        speechSlow={save.speechSlow}
        reduceMotion={save.reduceMotion}
        heroEquipped={save.equipped}
      />
    </div>
  );
}
