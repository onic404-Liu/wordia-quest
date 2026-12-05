import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTERS } from '../data/curriculum.js';
import { CHAPTER_STORIES, EPILOGUE_SCRIPT } from '../data/storyData.js';
import { PETS, getHeroBonusStats } from '../data/itemsAndPets.js';
import {
  LEVEL,
  LOW_FRUSTRATION,
  PET_GROWTH,
  PET_SKILL,
  SKILLS,
  ULTIMATE,
  applyXpGain,
  attackDamage,
  categoryDamage,
  enemyHitDamage,
  getPetStage,
  heroAttack,
  heroMaxHp,
  petAffectionBonus,
  petSkillHeal,
  ultimateDamage,
} from '../data/balance.js';
import {
  BOSS_GIMMICKS,
  applyBossBonusDamage,
  getBossGimmick,
  shouldTriggerLordMutePhase2,
} from '../data/bossGimmicks.js';
import { getAdminCheats } from '../utils/adminCheats.js';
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
  genUltimateScrambleQuestion,
} from '../utils/questionGen.js';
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
  ctx.save();
  ctx.translate(cx, cy);
  const startAng = -1.25 + progress * 0.35;
  const endAng = -0.35 + progress * 1.65;
  const alpha = Math.sin(Math.min(1, progress) * Math.PI);

  ctx.globalAlpha = alpha * 0.55;
  ctx.fillStyle = colors.glow;
  ctx.beginPath();
  ctx.arc(0, 0, 68, startAng, endAng, false);
  ctx.arc(-10, 2, 54, endAng, startAng, true);
  ctx.closePath();
  ctx.fill();

  ctx.globalAlpha = alpha * 0.95;
  ctx.fillStyle = colors.core;
  ctx.beginPath();
  ctx.arc(2, 0, 62, startAng + 0.06, endAng - 0.04, false);
  ctx.arc(-6, 1, 50, endAng - 0.04, startAng + 0.06, true);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(2, 0, 61, startAng + 0.1, endAng - 0.08, false);
  ctx.stroke();
  ctx.restore();
}

function drawCrescentWave(ctx, x, y, radius, colors, isUltimate, t) {
  ctx.save();
  ctx.translate(x, y);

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
        { dx: -24, r: radius * 0.82, glow: '#ff6b9d', core: '#ffe66d' },
        { dx: -10, r: radius * 0.95, glow: '#72efdd', core: '#ffffff' },
        { dx: 4, r: radius * 1.1, glow: '#ffd24c', core: '#ffffff' },
      ]
    : [{ dx: 0, r: radius, glow: colors.glow, core: colors.core }];

  for (const lyr of layers) {
    ctx.save();
    ctx.translate(lyr.dx, 0);

    const aura = ctx.createRadialGradient(8, 0, lyr.r * 0.2, 4, 0, lyr.r * 1.25);
    aura.addColorStop(0, colors.aura);
    aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(4, 0, lyr.r * 1.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = lyr.glow;
    ctx.beginPath();
    ctx.arc(0, 0, lyr.r, -1.18, 1.18, false);
    ctx.arc(-lyr.r * 0.36, 0, lyr.r * 0.94, 1.06, -1.06, true);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = lyr.core;
    ctx.beginPath();
    ctx.arc(3, 0, lyr.r * 0.91, -1.02, 1.02, false);
    ctx.arc(-lyr.r * 0.28, 0, lyr.r * 0.85, 0.92, -0.92, true);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(43, 27, 36, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, lyr.r + 1, -1.15, 1.15, false);
    ctx.stroke();

    ctx.restore();
  }
  ctx.restore();
}

function drawBlazingFireball(ctx, x, y, t) {
  // Roaring 32-bit Hi-Bit Spell Fireball (熾熱拼字火球 + 翻騰尾焰 + 火星)
  ctx.save();
  ctx.translate(x, y);

  // Outer warm heat-haze aura
  const aura = ctx.createRadialGradient(0, 0, 8, -8, 0, 56);
  aura.addColorStop(0, 'rgba(255, 210, 80, 0.65)');
  aura.addColorStop(0.5, 'rgba(255, 84, 32, 0.35)');
  aura.addColorStop(1, 'rgba(255, 50, 12, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(-6, 0, 56, 0, Math.PI * 2);
  ctx.fill();

  // Streaming flame tail tongues
  for (let i = 0; i < 5; i += 1) {
    const wob = Math.sin(t * 24 + i * 1.4) * 6;
    const len = 42 + (i % 3) * 14;
    const ty = (i - 2) * 7 + wob * 0.5;
    ctx.fillStyle = i % 2 === 0 ? '#e63928' : '#ff7b29';
    ctx.beginPath();
    ctx.moveTo(4, ty - 11);
    ctx.quadraticCurveTo(-len * 0.55, ty + wob, -len, ty);
    ctx.quadraticCurveTo(-len * 0.45, ty + 10, 4, ty + 11);
    ctx.closePath();
    ctx.fill();
  }

  // Trailing glowing embers
  for (let k = 0; k < 6; k += 1) {
    const ex = -24 - ((k * 19 + Math.floor(t * 90)) % 52);
    const ey = Math.round(Math.sin(t * 14 + k * 2.1) * 16);
    ctx.fillStyle = k % 2 === 0 ? '#ffe66d' : '#ff923e';
    ctx.fillRect(ex, ey, 5, 5);
  }

  // Crimson-orange outer fireball sphere
  ctx.fillStyle = '#2b1b24';
  ctx.beginPath();
  ctx.arc(4, 0, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#eb4526';
  ctx.beginPath();
  ctx.arc(4, 0, 24, 0, Math.PI * 2);
  ctx.fill();

  // Golden-amber middle flame swirl
  ctx.fillStyle = '#ffa62b';
  ctx.beginPath();
  ctx.arc(6, Math.sin(t * 20) * 2, 18, 0, Math.PI * 2);
  ctx.fill();

  // White-hot core
  ctx.fillStyle = '#fff9d6';
  ctx.beginPath();
  ctx.arc(9, 0, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawHeroShieldAura(ctx, cx, cy, t, turnsLeft, expandBoost = 0) {
  // Protective Damage-Reduction Rune Dome Aura around Hero (句型護盾減傷光罩)
  ctx.save();
  ctx.translate(cx, cy);
  const pulse = 1 + Math.sin(t * 3.8) * 0.035 + expandBoost * 0.14;
  const rx = Math.round(58 * pulse);
  const ry = Math.round(66 * pulse);

  // Translucent sky-gold protective dome fill
  const dome = ctx.createRadialGradient(0, -10, 14, 0, 0, ry);
  dome.addColorStop(0, 'rgba(176, 236, 255, 0.06)');
  dome.addColorStop(0.68, 'rgba(88, 196, 255, 0.18)');
  dome.addColorStop(0.92, 'rgba(255, 224, 118, 0.38)');
  dome.addColorStop(1, 'rgba(88, 196, 255, 0)');
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.ellipse(0, 2, rx + 6, ry + 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp glowing double barrier ring
  ctx.strokeStyle = 'rgba(116, 214, 255, 0.82)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 2, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 236, 152, 0.72)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -t * 28;
  ctx.beginPath();
  ctx.ellipse(0, 2, rx - 6, ry - 6, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Orbiting shield rune diamonds (count reflects remaining shield turns!)
  const orbCount = Math.max(1, turnsLeft);
  for (let i = 0; i < orbCount; i += 1) {
    const ang = t * 2.2 + (i * Math.PI * 2) / orbCount;
    const ox = Math.cos(ang) * (rx + 2);
    const oy = Math.sin(ang) * (ry * 0.45) + 10;
    ctx.fillStyle = '#2b1b24';
    ctx.fillRect(Math.round(ox) - 5, Math.round(oy) - 5, 10, 10);
    ctx.fillStyle = '#ffe66d';
    ctx.fillRect(Math.round(ox) - 3, Math.round(oy) - 3, 6, 6);
  }

  ctx.restore();
}

function drawBattleMistOverlay(ctx, t, rm) {
  ctx.save();
  const drift = rm ? 0 : Math.sin(t * 0.9) * 28;
  const grad = ctx.createLinearGradient(0, 60, 0, BATTLE_H - 20);
  grad.addColorStop(0, 'rgba(220, 238, 248, 0.08)');
  grad.addColorStop(0.55, 'rgba(226, 242, 250, 0.34)');
  grad.addColorStop(1, 'rgba(210, 232, 245, 0.14)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, BATTLE_W, BATTLE_H);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 260 + drift + (rm ? 0 : t * 18)) % (BATTLE_W + 220)) - 110;
    const cy = 120 + (i % 2) * 70;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 130, 30, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBossPhase2Aura(ctx, cx, cy, t) {
  ctx.save();
  ctx.translate(cx, cy);
  const pulse = 1 + Math.sin(t * 4) * 0.06;
  const grad = ctx.createRadialGradient(0, 0, 18, 0, 0, 96 * pulse);
  grad.addColorStop(0, 'rgba(255, 232, 130, 0.36)');
  grad.addColorStop(0.55, 'rgba(180, 112, 255, 0.28)');
  grad.addColorStop(1, 'rgba(180, 112, 255, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 96 * pulse, 0, Math.PI * 2);
  ctx.fill();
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
  const maxHp = heroMaxHp(save, bonuses);
  const heroAtk = heroAttack(save, bonuses);
  const activePet = PETS.find((p) => p.id === save.activePetId) || PETS[0];
  const petData = save.pets?.[activePet.id] || { unlocked: true, xp: 0, affection: 0 };
  const petStage = getPetStage(petData.xp || 0);
  const affectionHealBonus = petAffectionBonus(petData.affection || 0);
  const bossGimmick = useMemo(
    () => (enemy.isBoss ? getBossGimmick(enemy.spriteId) : null),
    [enemy.isBoss, enemy.spriteId]
  );

  const [heroHp, setHeroHp] = useState(save.hp);
  const [heroTrailHp, setHeroTrailHp] = useState(save.hp);
  const [enemyHp, setEnemyHp] = useState(enemy.hp);
  const [enemyTrailHp, setEnemyTrailHp] = useState(enemy.hp);
  const [combo, setCombo] = useState(0);
  const [adminCheats] = useState(getAdminCheats);
  const [ultimateCharge, setUltimateCharge] = useState(() =>
    adminCheats.fullUltimate ? ULTIMATE.chargeNeeded : 0
  );
  const [petCooldown, setPetCooldown] = useState(0);
  const [shieldTurns, setShieldTurns] = useState(0);
  const [activeSkill, setActiveSkill] = useState('listen');
  const [question, setQuestion] = useState(null);
  const [spellSlots, setSpellSlots] = useState([]);
  const [ultBlocks, setUltBlocks] = useState([]);
  const [ultMistakes, setUltMistakes] = useState(0);
  const [disabledChoices, setDisabledChoices] = useState([]);
  const [revealedSyllable, setRevealedSyllable] = useState(false);
  const [questionWrongCount, setQuestionWrongCount] = useState(0);
  const [gentleHint, setGentleHint] = useState(null);
  const [mistActive, setMistActive] = useState(() => enemy.isBoss && enemy.spriteId === 'bear_king');
  const [clockBonusLeftMs, setClockBonusLeftMs] = useState(() =>
    enemy.isBoss && enemy.spriteId === 'clock_guard' ? BOSS_GIMMICKS.clock_guard.windowMs : 0
  );
  const [bossPhase2, setBossPhase2] = useState(false);
  const [petRescueUsed, setPetRescueUsed] = useState(false);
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
  const reviewRef = useRef(null);
  reviewRef.current = { wrongWords: save.wrongWords, mastery: save.wordMastery };
  const recentIdsRef = useRef([]);
  const recentUltIdsRef = useRef([]);
  const initialSpokenRef = useRef(false);
  const spellBoostRef = useRef(false);
  const bonusGoldRef = useRef(0);
  const shieldTurnsRef = useRef(0);
  shieldTurnsRef.current = shieldTurns;
  const comboRef = useRef(0);
  comboRef.current = combo;
  const enemyHpRef = useRef(enemyHp);
  enemyHpRef.current = enemyHp;
  const battleEndRef = useRef(battleEnd);
  battleEndRef.current = battleEnd;
  const reduceMotionRef = useRef(save.reduceMotion);
  reduceMotionRef.current = save.reduceMotion;
  const mistActiveRef = useRef(mistActive);
  mistActiveRef.current = mistActive;
  const mistTurnsRef = useRef(0);
  const lastCorrectSkillRef = useRef(null);
  const clockBonusRef = useRef(clockBonusLeftMs);
  clockBonusRef.current = clockBonusLeftMs;
  const bossPhase2Ref = useRef(bossPhase2);
  bossPhase2Ref.current = bossPhase2;
  const petRescueUsedRef = useRef(petRescueUsed);
  petRescueUsedRef.current = petRescueUsed;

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

      const isSwordSlash =
        anim.active &&
        (anim.kind === 'ultimate' || (anim.kind === 'player' && anim.fxKey !== 'fireball'));
      const isSpellFireball = anim.active && anim.kind === 'player' && anim.fxKey === 'fireball';
      const isFly = anim.active && elapsed >= 240 && elapsed <= anim.impactMs;
      const isImpact = anim.active && elapsed >= anim.impactMs;
      const impactElapsed = isImpact ? elapsed - anim.impactMs : 0;

      // Hero pose: sword swing for Listen/Ultimate, spellcast for Fireball/Heal/Shield!
      let heroPoseKey = battleEndRef.current === 'victory' ? 'happy' : 'idle';
      let heroDx = 0;
      if (isSwordSlash) {
        if (elapsed < 560) {
          heroPoseKey = 'attack';
          heroDx = Math.round(Math.sin((Math.min(560, elapsed) / 560) * Math.PI) * 46);
        }
      } else if (isSpellFireball || (anim.active && (anim.kind === 'heal' || anim.kind === 'shield_cast'))) {
        if (elapsed < 520) {
          heroPoseKey = 'cast';
          if (isSpellFireball) heroDx = Math.round(Math.sin((elapsed / 520) * Math.PI) * 14);
        }
      } else if (anim.active && anim.kind === 'enemy' && isImpact) {
        heroPoseKey = 'hurt';
        if (!rm && impactElapsed < 420) {
          heroDx = Math.round(Math.sin(impactElapsed * 0.06) * 12) - 8;
        }
      }

      // Enemy pose (note: shield_cast & pure heal do NOT hurt enemy!)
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
        else if (
          battleEndRef.current === 'victory' ||
          (anim.active && (anim.kind === 'player' || anim.kind === 'ultimate' || anim.kind === 'shield_cast') && isImpact)
        ) {
          petPose = 'cheer';
        }
        const pFrames = petInfo.poses?.[petPose] || [0, 1, 2, 3];
        const pFr = rm ? pFrames[0] : pFrames[Math.floor(t * 6) % pFrames.length];
        const hopY = rm ? 0 : Math.round(Math.abs(Math.sin(t * 3.5)) * -6);
        drawSoftShadow(ctx, petX, BATTLE_FOOT_Y, 24, 6, 0.54);
        drawScenePet(ctx, manifest, activePet.id, `s${petStage}`, pFr, petX, BATTLE_FOOT_Y + hopY, false, 78);
      }

      // 3. Hero Sprite + Persistent Damage-Reduction Shield Aura!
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

      const curShield = shieldTurnsRef.current;
      const isShieldCasting = anim.active && anim.kind === 'shield_cast';
      if (curShield > 0 || isShieldCasting) {
        const castExpand = isShieldCasting ? Math.sin(Math.min(1, elapsed / 650) * Math.PI) : 0;
        drawHeroShieldAura(ctx, heroX, BATTLE_FOOT_Y - 56, t, Math.max(1, curShield), castExpand);
      }

      // 4. Monster / Boss Sprite (grounded at BATTLE_FOOT_Y on cobblestone road)
      const enemyX = 706 + enemyDx;
      const mInfo = manifest.monsters[enemy.spriteId];
      if (mInfo && (enemyHpRef.current > 0 || anim.active)) {
        if (bossPhase2Ref.current && enemy.spriteId === 'lord_mute') {
          drawBossPhase2Aura(ctx, enemyX, BATTLE_FOOT_Y - 66, t);
        }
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

      // 5. Distinct Skill Projectiles: Sword Crescent Wave vs Roaring Spell Fireball vs Boss Projectiles
      const fxAnimInfo = manifest.props?.fxAnim;
      const fxAnimImg = fxAnimInfo ? manifest._images[fxAnimInfo.sheet] : null;
      const fxW = fxAnimInfo?.frameW || 32;
      const fxH = fxAnimInfo?.frameH || 32;
      const bossFxInfo = manifest.props?.bossFx;
      const bossFxImg = bossFxInfo ? manifest._images[bossFxInfo.sheet] : null;
      const bFxW = bossFxInfo?.frameW || 32;
      const bFxH = bossFxInfo?.frameH || 32;

      const slashTheme = { glow: '#ffd24c', core: '#fffdf2', aura: 'rgba(255, 224, 102, 0.38)' };

      if (anim.active) {
        // 5a. Melee Sword-Swing Crescent Slash Trail (Listen Slash & Rainbow Ultimate)
        if (isSwordSlash && elapsed >= 110 && elapsed <= 430) {
          const swingProg = (elapsed - 110) / 320;
          drawMeleeSlashArc(ctx, heroX + 36, BATTLE_FOOT_Y - 54, swingProg, slashTheme);
        }

        // 5b. Spell Fireball Conjure Sparks (0..240ms)
        if (isSpellFireball && elapsed < 240) {
          const cp = elapsed / 240;
          ctx.save();
          ctx.fillStyle = `rgba(255, 132, 42, ${(0.35 + cp * 0.5).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(heroX + 38, BATTLE_FOOT_Y - 62, 10 + cp * 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff6c4';
          ctx.beginPath();
          ctx.arc(heroX + 38, BATTLE_FOOT_Y - 62, 6 + cp * 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 5c. Flying Projectile Phase
        if (isFly && anim.kind !== 'heal' && anim.kind !== 'shield_cast' && anim.kind !== 'purify') {
          const p = Math.max(0, Math.min(1, (elapsed - 240) / (anim.impactMs - 240)));
          if (isSwordSlash) {
            const waveX = Math.round(344 + (676 - 344) * p);
            const waveY = BATTLE_FOOT_Y - 56;
            drawCrescentWave(
              ctx,
              waveX,
              waveY,
              anim.kind === 'ultimate' ? 60 : 44,
              slashTheme,
              anim.kind === 'ultimate',
              t
            );
          } else if (isSpellFireball) {
            const fbX = Math.round(320 + (684 - 320) * p);
            const fbY = Math.round(BATTLE_FOOT_Y - 60 - Math.sin(p * Math.PI) * 26);
            drawBlazingFireball(ctx, fbX, fbY, t);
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
              ctx.imageSmoothingEnabled = bFxW > 32;
              ctx.drawImage(bossFxImg, bf * bFxW, 0, bFxW, bFxH, curX - 40, arcY - 40, 80, 80);
            } else if (fxAnimImg) {
              const frames = fxAnimInfo.poses?.fireball || [6, 7, 8];
              const ff = frames[Math.floor(elapsed / 85) % frames.length];
              ctx.imageSmoothingEnabled = fxW > 32;
              ctx.drawImage(fxAnimImg, ff * fxW, 0, fxW, fxH, curX - 36, arcY - 36, 72, 72);
            }
            ctx.restore();
          }
        }

        ctx.save();
        ctx.imageSmoothingEnabled = fxW > 32;
        if (anim.kind === 'heal' && fxAnimImg && elapsed < 1200) {
          const hFrames = fxAnimInfo.poses?.heal || [12, 13, 14, 15];
          const hf = hFrames[Math.floor(elapsed / 120) % hFrames.length];
          const lift = Math.floor((elapsed / 1200) * 36);
          ctx.drawImage(fxAnimImg, hf * fxW, 0, fxW, fxH, heroX - 38, BATTLE_FOOT_Y - 92 - lift, 76, 76);
        }

        if (anim.kind === 'purify' && fxAnimImg) {
          const pFrames = fxAnimInfo.poses?.purify || [20, 21, 22, 23];
          const pf = pFrames[Math.floor(elapsed / 140) % pFrames.length];
          ctx.drawImage(fxAnimImg, pf * fxW, 0, fxW, fxH, enemyX - 44, BATTLE_FOOT_Y - 96, 88, 88);
        }
        ctx.restore();

        // Impact Effects + Floating Damage/Buff Badge
        if (isImpact && anim.kind !== 'purify') {
          const onHero = anim.kind === 'enemy' || anim.kind === 'heal' || anim.kind === 'shield_cast';
          const targetX = onHero ? heroX : enemyX;
          const targetY = BATTLE_FOOT_Y - 54;
          if (impactElapsed < 500 && anim.kind !== 'shield_cast') {
            const sp = impactElapsed / 500;
            if (isSwordSlash && sp < 0.65) {
              ctx.save();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = Math.max(2, 7 * (1 - sp));
              ctx.beginPath();
              ctx.moveTo(targetX - 36, targetY - 34);
              ctx.lineTo(targetX + 36, targetY + 34);
              ctx.stroke();
              ctx.restore();
            } else if (isSpellFireball) {
              // Blazing fireball explosion ring!
              ctx.save();
              ctx.globalAlpha = Math.max(0, 1 - sp);
              ctx.fillStyle = '#ff6d24';
              ctx.beginPath();
              ctx.arc(targetX, targetY, 18 + sp * 54, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#fff5b8';
              ctx.beginPath();
              ctx.arc(targetX, targetY, 10 + sp * 30, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
            const rad = 16 + sp * 48;
            const sparkCols =
              anim.kind === 'enemy'
                ? ['#ee5656', '#a670e8']
                : isSpellFireball
                  ? ['#ff4d1c', '#ffa62b', '#fff5b8']
                  : ['#ffd24c', '#ff923e', '#fff8eb'];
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

      if (mistActiveRef.current) {
        drawBattleMistOverlay(ctx, t, rm);
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [manifest, chapter, activePet.id, petStage, save.equipped, enemy.spriteId, enemy.isBoss]);

  const loadQuestion = useCallback(
    (skillType, { autoSpeak = true } = {}) => {
      activeSkillRef.current = skillType;
      setActiveSkill(skillType);
      setDisabledChoices([]);
      setRevealedSyllable(false);
      setQuestionWrongCount(0);
      setGentleHint(null);
      setFeedback(null);
      spellBoostRef.current = false;
      if (bossGimmick?.type === 'quick_bonus') {
        setClockBonusLeftMs(bossGimmick.windowMs);
      }
      let q;
      const recent = recentIdsRef.current;
      const review = { ...reviewRef.current, recentIds: recent };
      if (skillType === 'listen') {
        q = genListenQuestion(chapter.id, save.difficulty, review);
        recentIdsRef.current = [...recent, q.target.id].slice(-6);
        if (autoSpeak) speakEnglish(q.target.word, { slow: save.speechSlow });
      } else if (skillType === 'spell') {
        q = genSpellQuestion(chapter.id, save.difficulty, review);
        recentIdsRef.current = [...recent, q.target.id].slice(-6);
        const initSlots = q.letters.map((_, idx) =>
          idx === q.prefilledIndex ? { id: `pre-${idx}`, ch: q.letters[idx], locked: true } : null
        );
        setSpellSlots(initSlots);
        if (autoSpeak) speakEnglish(q.target.word, { slow: save.speechSlow });
      } else if (skillType === 'sentence') {
        q = genSentenceQuestion(chapter.id, save.difficulty, review);
        recentIdsRef.current = [...recent, q.sentence.id].slice(-6);
      } else {
        q = genCategoryQuestion(chapter.id, save.difficulty, review);
        recentIdsRef.current = [...recent, q.target.id].slice(-6);
      }
      setQuestion(q);
    },
    [chapter.id, save.difficulty, save.speechSlow, bossGimmick]
  );

  useEffect(() => {
    initialSpokenRef.current = false;
    setMistActive(Boolean(enemy.isBoss && enemy.spriteId === 'bear_king'));
    mistTurnsRef.current = 0;
    lastCorrectSkillRef.current = null;
    setBossPhase2(false);
    setPetRescueUsed(false);
    petRescueUsedRef.current = false;
    setBossBonusGold(0);
    bonusGoldRef.current = 0;
    loadQuestion('listen', { autoSpeak: false });
  }, [enemy.id, enemy.isBoss, enemy.spriteId, loadQuestion]);

  useEffect(() => {
    if (bossGimmick?.type !== 'quick_bonus' || cutscene || isAnimating || battleEnd || !question) {
      return undefined;
    }
    const id = setInterval(() => {
      setClockBonusLeftMs((ms) => Math.max(0, ms - 200));
    }, 200);
    return () => clearInterval(id);
  }, [bossGimmick, cutscene, isAnimating, battleEnd, question]);

  // Wait until Boss intro cutscene closes + smooth entry beat before speaking the 1st English word!
  useEffect(() => {
    if (cutscene || initialSpokenRef.current || !question?.target?.word) return;
    initialSpokenRef.current = true;
    const delayMs = enemy.isBoss ? 680 : 380;
    const timerId = setTimeout(() => {
      speakEnglish(question.target.word, { slow: save.speechSlow });
    }, delayMs);
    return () => clearTimeout(timerId);
  }, [cutscene, question, enemy.isBoss, save.speechSlow]);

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

      const { level: newLevel, xp: newXp, levelsGained } = applyXpGain(save.level, save.xp, xpEarned);

      const nextBaseMaxHp = save.baseMaxHp + levelsGained * LEVEL.maxHpPerLevel;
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
          pipBonusXp = PET_GROWTH.pipBossBonusXp;
        }
      }

      const nextPets = { ...save.pets };
      if (unlockedPet) {
        nextPets[unlockedPet.id] = { unlocked: true, xp: 0, affection: 1 };
      }
      if (nextPets[activePet.id]?.unlocked) {
        nextPets[activePet.id] = {
          ...nextPets[activePet.id],
          xp:
            (nextPets[activePet.id].xp || 0) +
            PET_GROWTH.victoryXp +
            (activePet.id === 'pip' ? pipBonusXp : 0),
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
          const epiloguePages = [
            ...(chapStory?.bossPostPurify || []),
            ...(EPILOGUE_SCRIPT.pages || []),
          ].filter((p) => p.speakerType !== 'pet');
          if (epiloguePages.length > 0) {
            setCutscene({
              title: EPILOGUE_SCRIPT.title,
              pages: epiloguePages,
              kind: 'epilogue',
            });
          }
        } else if (chapStory?.bossPostPurify) {
          const postPages = chapStory.bossPostPurify.filter((p) => p.speakerType !== 'pet');
          if (postPages.length > 0) {
            setCutscene({
              title: `${enemy.name} 的心聲`,
              pages: postPages,
              kind: 'post',
            });
          }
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

      let extraUlt = 0;
      let gimmickHeal = 0;
      const gimmickNotes = [];

      if (bossGimmick?.type === 'fruit_cheer' && nextCombo % bossGimmick.comboInterval === 0) {
        gimmickHeal = bossGimmick.healAmount;
        gimmickNotes.push(`果香應援 +${gimmickHeal} HP`);
      }

      if (bossGimmick?.type === 'mist_clear') {
        if (mistActiveRef.current) {
          setMistActive(false);
          mistTurnsRef.current = 0;
          gimmickNotes.push('迷霧破散 x1.25');
        } else {
          mistTurnsRef.current += 1;
          if (mistTurnsRef.current >= bossGimmick.mistReturnInterval) {
            mistTurnsRef.current = 0;
            setMistActive(true);
          }
        }
      }

      const switchedSkill =
        bossGimmick?.type === 'skill_switch' &&
        lastCorrectSkillRef.current &&
        lastCorrectSkillRef.current !== skillKind;
      if (bossGimmick?.type === 'skill_switch') {
        if (switchedSkill) {
          extraUlt = bossGimmick.extraUltCharge;
          gimmickNotes.push('換招連擊 x1.2 & +1大絕');
        }
        lastCorrectSkillRef.current = skillKind;
      }

      const quickBonusActive = bossGimmick?.type === 'quick_bonus' && clockBonusRef.current > 0;
      if (quickBonusActive) {
        bonusGoldRef.current += bossGimmick.bonusGold;
        setBossBonusGold((g) => g + bossGimmick.bonusGold);
        gimmickNotes.push(`黃金快答 x1.25 & +${bossGimmick.bonusGold}G`);
      }

      setUltimateCharge((c) => Math.min(ULTIMATE.chargeNeeded, c + 1 + extraUlt));
      if (petCooldown > 0) setPetCooldown((c) => c - 1);

      // Sentence Shield: Pure defensive Aura around Hero (no attack / zero monster damage!)
      if (skillKind === 'sentence') {
        const barrierHeal = SKILLS.sentence.heal + gimmickHeal;
        const nextHeroHp = Math.min(maxHp, heroHp + barrierHeal);
        playSfx('heal');
        setShieldTurns(SKILLS.sentence.shieldTurns);
        setHeroHp(nextHeroHp);
        const extraMsg = gimmickNotes.length ? `｜${gimmickNotes.join('・')}` : '';
        setFeedback({
          ok: true,
          title: `句型護盾 AURA 展開！（減傷 60% 持續 3 次受擊 + 回復 ${barrierHeal} HP${extraMsg}）`,
          detail,
        });

        animRef.current = {
          active: true,
          kind: 'shield_cast',
          fxKey: 'shield',
          startMs: performance.now(),
          durationMs: 1150,
          impactMs: 220,
          popText: `護盾 AURA +${barrierHeal}HP`,
          popColor: '#8ce0ff',
        };

        scheduleTimer(() => {
          setIsAnimating(false);
          loadQuestion(activeSkillRef.current);
        }, 1150);
        return;
      }

      const boosted = spellBoostRef.current;
      spellBoostRef.current = false;
      const isHeal = skillKind === 'category';
      let normalDmg = isHeal
        ? categoryDamage(heroAtk)
        : attackDamage({ heroAtk, skillKind, combo: nextCombo, boosted });
      if (bossGimmick?.type === 'mist_clear' && gimmickNotes.some((n) => n.startsWith('迷霧破散'))) {
        normalDmg = applyBossBonusDamage(normalDmg, bossGimmick.bonusMult);
      } else if (switchedSkill) {
        normalDmg = applyBossBonusDamage(normalDmg, bossGimmick.bonusMult);
      } else if (quickBonusActive) {
        normalDmg = applyBossBonusDamage(normalDmg, bossGimmick.bonusMult);
      }

      const dmg = adminCheats.oneHitKill ? enemyHp : normalDmg;
      const healAmt = (isHeal ? SKILLS.category.heal : 0) + gimmickHeal;
      const nextEnemyHp = Math.max(0, enemyHp - dmg);
      const triggeredPhase2 =
        bossGimmick?.type === 'starlight_phase2' &&
        shouldTriggerLordMutePhase2(enemyHp, nextEnemyHp, enemy.hp, bossPhase2Ref.current);
      const p2Heal = triggeredPhase2 ? bossGimmick.blessingHeal : 0;
      const nextHeroHp =
        healAmt + p2Heal > 0 ? Math.min(maxHp, heroHp + healAmt + p2Heal) : heroHp;

      if (triggeredPhase2) {
        setBossPhase2(true);
        setShieldTurns((s) => Math.max(s, bossGimmick.blessingShieldTurns));
        setUltimateCharge(ULTIMATE.chargeNeeded);
        gimmickNotes.push(`五水晶覺醒！+${p2Heal} HP & 護盾 & 大絕全滿`);
      }

      const fxKey = skillKind === 'spell' ? 'fireball' : isHeal ? 'heal' : 'slash';

      playSfx('tap');
      setFeedback({
        ok: true,
        title: gimmickNotes.length ? `${title}（${gimmickNotes.join('・')}）` : title,
        detail,
      });

      animRef.current = {
        active: true,
        kind: isHeal ? 'heal' : 'player',
        fxKey,
        startMs: performance.now(),
        durationMs: ANIM_TOTAL_MS,
        impactMs: ANIM_IMPACT_MS,
        popText: healAmt + p2Heal > 0 ? `+${healAmt + p2Heal}HP -${dmg}` : `-${dmg}!`,
        popColor: healAmt + p2Heal > 0 ? '#a8ea84' : '#ffd24c',
      };

      scheduleTimer(() => {
        if (isHeal || healAmt + p2Heal > 0) {
          playSfx('heal');
          setHeroHp(nextHeroHp);
        }
        if (!isHeal) {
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

      if (bossGimmick?.type === 'mist_clear' && !mistActiveRef.current) {
        mistTurnsRef.current += 1;
        if (mistTurnsRef.current >= bossGimmick.mistReturnInterval) {
          mistTurnsRef.current = 0;
          setMistActive(true);
        }
      }

      const nextWrong = questionWrongCount + 1;
      setQuestionWrongCount(nextWrong);
      setRevealedSyllable(true);

      if (nextWrong >= 2 && question) {
        if (question.type === 'spell') {
          const idx = spellSlots.findIndex((s, i) => !s || s.ch !== question.letters[i]);
          if (idx >= 0) {
            setGentleHint(`溫柔提示：第 ${idx + 1} 格字母是「${question.letters[idx].toUpperCase()}」喔！`);
          }
        } else if (question.type === 'listen' || question.type === 'category') {
          setGentleHint(
            `溫柔提示：「${question.target.word}」開頭是 ${question.target.word[0].toUpperCase()}，意思是「${question.target.zh}」`
          );
        } else if (question.type === 'sentence') {
          setGentleHint(`溫柔提示：這句意思是「${question.sentence.zh}」`);
        }
      }

      const shielded = shieldTurns > 0;
      const taken = enemyHitDamage(enemy.atk, shielded);
      if (shielded) {
        setShieldTurns((s) => Math.max(0, s - 1));
      }
      const rawNextHeroHp = Math.max(0, heroHp - taken);
      const rescueThreshold = Math.ceil(maxHp * LOW_FRUSTRATION.rescueHpRatio);
      const canAutoRescue = !petRescueUsedRef.current && rawNextHeroHp <= rescueThreshold;
      const rescueHealAmt = canAutoRescue ? LOW_FRUSTRATION.rescueHeal + affectionHealBonus : 0;
      const finalHeroHp = canAutoRescue
        ? Math.min(maxHp, rawNextHeroHp + rescueHealAmt)
        : rawNextHeroHp;

      if (canAutoRescue) {
        petRescueUsedRef.current = true;
        setPetRescueUsed(true);
        setShieldTurns((s) => s + 1);
      }

      setFeedback({
        ok: false,
        title: canAutoRescue
          ? `${title}（${activePet.name.split(' ')[0]} 緊急救援 +${rescueHealAmt} HP & 護盾！）`
          : title,
        detail,
      });

      animRef.current = {
        active: true,
        kind: 'enemy',
        fxKey: 'fireball',
        startMs: performance.now(),
        durationMs: ANIM_TOTAL_MS,
        impactMs: ANIM_IMPACT_MS,
        popText: canAutoRescue
          ? `夥伴救援 +${rescueHealAmt}HP`
          : shielded
            ? `護盾減傷 -${taken}`
            : `-${taken} HP`,
        popColor: canAutoRescue ? '#a8ea84' : shielded ? '#8ce0ff' : '#ffa2b2',
      };

      scheduleTimer(() => {
        playSfx(canAutoRescue ? 'pet' : 'wrong');
        setHeroHp(finalHeroHp);
      }, ANIM_IMPACT_MS);

      scheduleTimer(() => {
        setIsAnimating(false);
        if (finalHeroHp <= 0) {
          onUpdateSave((prev) => ({
            hp: maxHp,
            gold: prev.gold + LOW_FRUSTRATION.defeatEncourageGold,
          }));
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
    if (cutscene || !question || isAnimating || battleEnd) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (question.type === 'ultimate_scramble') {
      if (e.key === 'Backspace' && ultBlocks.length > 0) {
        handleRemoveUltBlock(ultBlocks.length - 1);
      }
      return;
    }
    if (question.type !== 'spell') return;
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
    setPetCooldown(PET_SKILL.cooldownTurns);
    const cheer = activePet.cheers[0];
    speakChinese(cheer.zh, { slow: save.speechSlow });

    const st = activePet.skillType || 'hint_letter';
    let popText = '';
    let heal = petSkillHeal(petStage) + affectionHealBonus;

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
        popText = `魔法 +${SKILLS.spellBoost}傷`;
      } else {
        spellBoostRef.current = true;
        popText = `魔法 +${SKILLS.spellBoost}傷 +${heal}HP`;
      }
    } else if (st === 'shield_heal') {
      // Ticky: Big heal +1 combo +1 ultimate charge!
      heal = PET_SKILL.shieldHealBase + petStage * PET_SKILL.shieldHealPerStage + affectionHealBonus;
      setCombo((c) => c + 1);
      setUltimateCharge((u) => Math.min(ULTIMATE.chargeNeeded, u + 1));
      popText = `+${heal}HP COMBO!`;
    } else if (st === 'gold_combo') {
      // Lumi: Direct starlight damage + bonus gold + heal!
      heal = PET_SKILL.starHeal + affectionHealBonus;
      bonusGoldRef.current += PET_SKILL.starGold;
      setBossBonusGold((g) => g + PET_SKILL.starGold);
      const starDmg = Math.round(heroAtk * PET_SKILL.starAtkMult);
      const nextEnemyHp = Math.max(0, enemyHp - starDmg);
      setHeroHp((h) => Math.min(maxHp, h + heal));
      setIsAnimating(true);
      setFeedback({
        ok: true,
        title: `${activePet.name} 施放星光共鳴！`,
        detail: `造成 ${starDmg} 點星光傷害、回復 ${heal} HP，勝利金幣 +${PET_SKILL.starGold} G！`,
      });
      animRef.current = {
        active: true,
        kind: 'pet',
        fxKey: 'rainbow',
        startMs: performance.now(),
        durationMs: 1300,
        impactMs: 650,
        popText: `-${starDmg}! +${PET_SKILL.starGold}G`,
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

  // Limit Break Ultimate: Opens Word-Block Sentence Scramble Trial!
  const handleUltimate = () => {
    if (ultimateCharge < ULTIMATE.chargeNeeded || isAnimating || battleEnd) return;
    unlockAudio();
    playSfx('evolve');
    const uq = genUltimateScrambleQuestion(save.difficulty, recentUltIdsRef.current, chapter.id);
    recentUltIdsRef.current = [...recentUltIdsRef.current, uq.id].slice(-5);
    setActiveSkill('ultimate');
    setUltBlocks([]);
    setUltMistakes(0);
    setFeedback(null);
    setQuestion(uq);
    speakChinese(`彩虹終結技試煉！請拼出：${uq.zh}`, { slow: save.speechSlow });
  };

  const fireUltimateAttack = (uq, perfectFirstTry) => {
    setIsAnimating(true);
    setUltimateCharge(0);
    onUpdateSave((prev) => ({
      stats: { ...prev.stats, ultimatesUsed: (prev.stats.ultimatesUsed || 0) + 1 },
    }));
    speakEnglish(uq.fullSentence, { slow: save.speechSlow });

    const bonusHeal = perfectFirstTry ? ULTIMATE.perfectHeal : 0;
    const dmg = ultimateDamage(heroAtk, perfectFirstTry);
    const nextEnemyHp = Math.max(0, enemyHp - dmg);
    const triggeredPhase2 =
      bossGimmick?.type === 'starlight_phase2' &&
      shouldTriggerLordMutePhase2(enemyHp, nextEnemyHp, enemy.hp, bossPhase2Ref.current);
    const p2Heal = triggeredPhase2 ? bossGimmick.blessingHeal : 0;
    const nextHeroHp = Math.min(maxHp, heroHp + bonusHeal + p2Heal);

    if (triggeredPhase2) {
      setBossPhase2(true);
      setShieldTurns((s) => Math.max(s, bossGimmick.blessingShieldTurns));
      setUltimateCharge(ULTIMATE.chargeNeeded);
    }

    setFeedback({
      ok: true,
      title: perfectFirstTry
        ? `完美一擊詠唱！彩虹終結技 MAX OVERDRIVE！（-${dmg} 傷害 / +${bonusHeal + p2Heal} HP）`
        : `彩虹單字終結技發動！（-${dmg} 傷害${p2Heal > 0 ? ` / 五水晶覺醒 +${p2Heal} HP` : ''}）`,
      detail: `${uq.fullSentence}（${uq.zh}）`,
    });

    animRef.current = {
      active: true,
      kind: 'ultimate',
      fxKey: 'rainbow',
      startMs: performance.now(),
      durationMs: ANIM_TOTAL_MS,
      impactMs: ANIM_IMPACT_MS,
      popText: perfectFirstTry ? `MAX -${dmg}!` : `-${dmg}!`,
      popColor: '#ffd24c',
    };

    scheduleTimer(() => {
      playSfx('ultimate');
      if (bonusHeal + p2Heal > 0) setHeroHp(nextHeroHp);
      setEnemyHp(nextEnemyHp);
    }, ANIM_IMPACT_MS);

    scheduleTimer(() => {
      setIsAnimating(false);
      if (nextEnemyHp <= 0) {
        handleVictory(nextHeroHp);
      } else {
        loadQuestion(activeSkillRef.current || 'listen');
      }
    }, ANIM_TOTAL_MS);
  };

  const handlePickUltBlock = (blk) => {
    if (!question || question.type !== 'ultimate_scramble' || isAnimating || battleEnd) return;
    if (ultBlocks.some((b) => b.id === blk.id)) return;
    playSfx('tap');
    const next = [...ultBlocks, blk];
    setUltBlocks(next);

    if (next.length === question.targetWords.length) {
      const formed = next.map((b) => b.word).join(' ');
      const expected = question.targetWords.join(' ');
      if (formed === expected) {
        fireUltimateAttack(question, ultMistakes === 0);
      } else {
        playSfx('wrong');
        setUltMistakes((m) => m + 1);
        // Keep any consecutively correct leading words locked in place to guide the student!
        const keepPrefix = [];
        for (let i = 0; i < next.length; i += 1) {
          if (next[i].word === question.targetWords[i]) {
            keepPrefix.push(next[i]);
          } else {
            break;
          }
        }
        setUltBlocks(keepPrefix);
        speakEnglish(question.targetWords.slice(0, Math.min(3, question.targetWords.length)).join(' '), {
          slow: true,
        });
        setFeedback({
          ok: false,
          title: '語序或單字差一點點喔！（大絕能量已保留，前面排對的字已幫你留住！）',
          detail: `提示開頭：「${question.targetWords.slice(0, 2).join(' ')} ...」— 注意排除多餘的干擾單字塊！`,
        });
      }
    }
  };

  const handleRemoveUltBlock = (idx) => {
    if (isAnimating || battleEnd) return;
    playSfx('tap');
    setUltBlocks((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleChoiceOption = (opt) => {
    unlockAudio();
    if (!question || battleEnd || isAnimating || feedback?.ok) return;
    if (question.type === 'listen' || question.type === 'category') {
      const ok = opt.id === question.target.id;
      if (!ok) {
        setDisabledChoices((prev) => (prev.includes(opt.id) ? prev : [...prev, opt.id]));
      }
      speakEnglish(question.target.word, { slow: !ok || save.speechSlow });
      triggerTurnOutcome({
        ok,
        wordId: question.target.id,
        skillKind: question.type === 'listen' ? 'listen' : 'category',
        title: ok ? `答對了！「${question.target.word}」` : '再聽一次發音，已幫你排除錯誤選項！',
        detail: `${question.target.word}（${question.target.syllables}）= ${question.target.zh}`,
      });
    } else if (question.type === 'sentence') {
      const ok = opt === question.sentence.answer;
      if (!ok) {
        setDisabledChoices((prev) => (prev.includes(opt) ? prev : [...prev, opt]));
      }
      speakEnglish(question.sentence.fullSentence, { slow: !ok || save.speechSlow });
      triggerTurnOutcome({
        ok,
        wordId: null,
        skillKind: 'sentence',
        title: ok ? '句型護盾展開！' : '聽聽正確的完整句子吧！（已排除錯誤選項）',
        detail: `${question.sentence.fullSentence}（${question.sentence.zh}）`,
      });
    }
  };

  const handleRetryBattle = () => {
    playSfx('heal');
    setBattleEnd(null);
    setVictoryRewards(null);
    setHeroHp(maxHp);
    setHeroTrailHp(maxHp);
    setEnemyHp(enemy.hp);
    setEnemyTrailHp(enemy.hp);
    setCombo(0);
    setShieldTurns(0);
    setPetCooldown(0);
    setUltimateCharge(adminCheats.fullUltimate ? ULTIMATE.chargeNeeded : 0);
    setMistActive(Boolean(enemy.isBoss && enemy.spriteId === 'bear_king'));
    mistTurnsRef.current = 0;
    lastCorrectSkillRef.current = null;
    setBossPhase2(false);
    setPetRescueUsed(false);
    petRescueUsedRef.current = false;
    setBossBonusGold(0);
    bonusGoldRef.current = 0;
    loadQuestion('listen');
  };

  return (
    <div className={`battle-shell ${save.reduceMotion ? 'reduce-motion' : ''}`}>
      {/* TOP BATTLE ARENA */}
      <section className="battle-arena pixel-panel">
        <div className="battle-top-hud">
          <div className="fighter-hud">
            <div className="fighter-name-line">
              <strong>{save.heroName}</strong>
              {shieldTurns > 0 && (
                <span className="shield-aura-pill" title="句型護盾減傷 60% 生效中">
                  <PixelIcon name="shield" size={14} />
                  <span>護盾 x{shieldTurns}</span>
                </span>
              )}
            </div>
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
                <div className="pixel-bar-fill bar-ult" style={{ width: `${(ultimateCharge / ULTIMATE.chargeNeeded) * 100}%` }} />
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

        {bossGimmick && !battleEnd && (
          <div className="boss-gimmick-bar">
            <span className="status-tag status-equipped">
              {bossPhase2 ? '星光覺醒 Phase 2' : bossGimmick.badge}
            </span>
            <span className="boss-gimmick-text">
              <strong>{bossGimmick.name}：</strong>
              {bossGimmick.desc}
            </span>
            {bossGimmick.type === 'quick_bonus' && (
              <div className="clock-bonus-bar" aria-label="黃金快答倒數">
                <div
                  className="clock-bonus-fill"
                  style={{ width: `${Math.round((clockBonusLeftMs / bossGimmick.windowMs) * 100)}%` }}
                />
                <span>{clockBonusLeftMs > 0 ? `${Math.ceil(clockBonusLeftMs / 1000)}s 黃金獎勵` : '安心慢答中'}</span>
              </div>
            )}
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
              disabled={petCooldown > 0 || isAnimating || question?.type === 'ultimate_scramble'}
              className="pixel-btn pixel-btn-sm pixel-btn-gold"
              onClick={handlePetHelper}
            >
              <PixelIcon name="sparkle" size={18} />
              <span>{petCooldown > 0 ? `夥伴冷卻 (${petCooldown})` : `${activePet.name.split(' ')[0]} 支援`}</span>
            </button>

            {ultimateCharge >= ULTIMATE.chargeNeeded && (
              <button
                type="button"
                disabled={isAnimating}
                className={`pixel-btn pixel-btn-sm pixel-btn-rainbow ${activeSkill === 'ultimate' ? 'is-active' : ''}`}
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
                {question.type === 'ultimate_scramble' && (
                  <div className="audio-replay-row">
                    <button
                      type="button"
                      className="pixel-btn pixel-btn-sm pixel-btn-secondary"
                      onClick={() => {
                        unlockAudio();
                        speakEnglish(question.targetWords.slice(0, 2).join(' '), { slow: true });
                      }}
                    >
                      <PixelIcon name="speaker" size={18} />
                      <span>聽開頭提示</span>
                    </button>
                    <button
                      type="button"
                      className="pixel-btn pixel-btn-sm pixel-btn-ghost"
                      onClick={() => {
                        playSfx('tap');
                        setUltBlocks([]);
                      }}
                    >
                      <span>清空重排</span>
                    </button>
                    <button
                      type="button"
                      className="pixel-btn pixel-btn-sm"
                      onClick={() => {
                        playSfx('tap');
                        loadQuestion(activeSkillRef.current || 'listen');
                      }}
                    >
                      <span>返回一般招式</span>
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
                      const nextMissingIdx = spellSlots.findIndex(
                        (s, i) => !s || s.ch !== question.letters[i]
                      );
                      const isHintTile =
                        questionWrongCount >= 2 &&
                        !used &&
                        nextMissingIdx >= 0 &&
                        tile.ch === question.letters[nextMissingIdx];
                      return (
                        <button
                          key={tile.id}
                          type="button"
                          disabled={used || isAnimating}
                          className={`letter-tile pixel-btn ${used ? 'is-used' : 'pixel-btn-gold'} ${isHintTile ? 'is-hint-pulse' : ''}`}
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

              {question.type === 'ultimate_scramble' && (
                <div className="ultimate-scramble-arena">
                  <div className="ultimate-zh-banner pixel-subpanel">
                    <PixelIcon name="rainbow" size={24} />
                    <div>
                      <span className="ult-badge-label">請用英文單字塊拼出這句話（一次拼對觸發 2.8倍 超級傷害 + 回血！）：</span>
                      <strong className="ult-zh-target">「{question.zh}」</strong>
                    </div>
                  </div>

                  <div className="ult-sentence-tray">
                    {question.targetWords.map((_, idx) => {
                      const placed = ultBlocks[idx];
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={!placed || isAnimating}
                          onClick={() => placed && handleRemoveUltBlock(idx)}
                          className={`ult-word-slot ${placed ? 'is-filled' : ''}`}
                        >
                          {placed ? placed.word : `第 ${idx + 1} 字`}
                        </button>
                      );
                    })}
                    <span className="ult-punct-mark">{question.punct}</span>
                  </div>

                  <div className="ult-blocks-bank">
                    {question.blocks.map((blk) => {
                      const used = ultBlocks.some((b) => b.id === blk.id);
                      return (
                        <button
                          key={blk.id}
                          type="button"
                          disabled={used || isAnimating}
                          className={`pixel-btn pixel-btn-md ult-word-block ${used ? 'is-used' : 'pixel-btn-gold'}`}
                          onClick={() => handlePickUltBlock(blk)}
                        >
                          {blk.word}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {gentleHint && (
                <div className="gentle-hint-box" role="note">
                  <PixelIcon name="sparkle" size={18} />
                  <span>{gentleHint}</span>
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
              <h2>勇者先休息一下，再接再厲！</h2>
              <p>
                別擔心！收集到的單字與熟練度都完整保留，還獲得 <strong>+{LOW_FRUSTRATION.defeatEncourageGold} 鼓勵金幣</strong>，體力也已全滿囉！
              </p>
            </div>
          </div>
          <div className="defeat-actions-row">
            <button type="button" className="pixel-btn pixel-btn-lg pixel-btn-gold" onClick={handleRetryBattle}>
              <PixelIcon name="sword" size={22} />
              <span>再試一次！(滿血重戰)</span>
            </button>
            <button type="button" className="pixel-btn pixel-btn-lg pixel-btn-primary" onClick={onFinish}>
              <PixelIcon name="home" size={22} />
              <span>恢復元氣返回地圖</span>
            </button>
          </div>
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
