import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BALANCE_CONFIG,
  calcEnemyCounterDamage,
  calcSkillOutcome,
  calcWordMasteryFactor,
} from '../data/balanceConfig.js';
import { CHAPTERS } from '../data/curriculum.js';
import { CHAPTER_STORIES, EPILOGUE_SCRIPT } from '../data/storyData.js';
import { PETS, getHeroCombatStats, getPetStage } from '../data/itemsAndPets.js';
import { PixelIcon, PixelWordIcon, useAssetManifest } from '../art/spriteLoader.js';
import {
  computeBattleDefeatPatch,
  computeBattleVictoryResult,
  computeWordResultPatch,
} from '../gameplay/saveUpdater.js';
import {
  bgmPlayer,
  playSfx,
  speakChinese,
  speakEnglish,
  unlockAudio,
} from '../utils/audio.js';
import {
  genCategoryQuestion,
  genListenQuestion,
  genSentenceQuestion,
  genSpellQuestion,
  genUltimateQuestion,
} from '../utils/questionGen.js';
import { createChapterWeather, drawChapterWeather } from '../utils/weatherParticles.js';
import StoryCutsceneModal from './StoryCutsceneModal.jsx';

const BATTLE_W = 360;
const BATTLE_H = 132;
const ROAD_TOP_Y = 104;
const BATTLE_FOOT_Y = 119;
const ANIM_IMPACT_MS = 680;
const ANIM_TOTAL_MS = 1180;
const PURIFY_TOTAL_MS = 1350;
const REDUCED_IMPACT_MS = 120;
const REDUCED_TOTAL_MS = 340;

const SHIELD_THEMES = {
  1: {
    ringOuter: '#38bdf8',
    ringInner: '#bae6fd',
    glowStart: 'rgba(125, 211, 252, 0.36)',
    glowEnd: 'rgba(56, 189, 248, 0.04)',
    badgeBg: '#7dd3fc',
    label: '+1',
  },
  2: {
    ringOuter: '#34d399',
    ringInner: '#fde047',
    glowStart: 'rgba(110, 231, 183, 0.42)',
    glowEnd: 'rgba(250, 204, 21, 0.06)',
    badgeBg: '#6ee7b7',
    label: '+2',
  },
  3: {
    ringOuter: '#c084fc',
    ringInner: '#fde047',
    glowStart: 'rgba(216, 180, 254, 0.48)',
    glowEnd: 'rgba(244, 114, 182, 0.08)',
    badgeBg: '#e9d5ff',
    label: '+3 MAX',
  },
};

const SKILL_CARDS = [
  {
    id: 'listen',
    icon: 'sword',
    label: '聽力斬',
    sub: '標準攻擊・蓄力 +1',
  },
  {
    id: 'spell',
    icon: 'fireball',
    label: '拼字火球',
    sub: '1.35x 高威力・蓄力 +2',
  },
  {
    id: 'sentence',
    icon: 'shield',
    label: '句型護盾',
    sub: '0 傷純防禦・疊加最高 +3',
  },
  {
    id: 'category',
    icon: 'potion',
    label: '分類治癒',
    sub: '0 傷專職補血・Hover 聽音',
  },
];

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
  const combatStats = getHeroCombatStats(save);
  const maxHp = combatStats.maxHp;
  const heroAtk = combatStats.atk;
  const heroDef = combatStats.def;

  const activePet = PETS.find((p) => p.id === save.activePetId) || PETS[0];
  const petData = save.pets?.[activePet.id] || { unlocked: true, xp: 0 };
  const petStage = getPetStage(petData.xp || 0);

  const [heroHp, setHeroHp] = useState(save.hp);
  const [heroTrailHp, setHeroTrailHp] = useState(save.hp);
  const [enemyMaxHp, setEnemyMaxHp] = useState(enemy.hp);
  const [enemyHp, setEnemyHp] = useState(enemy.hp);
  const [enemyTrailHp, setEnemyTrailHp] = useState(enemy.hp);
  const [combo, setCombo] = useState(() => save.currentCombo || 0);
  const [shieldCharges, setShieldCharges] = useState(0);
  const [bossPhase2, setBossPhase2] = useState(false);
  const [ultimateCharge, setUltimateCharge] = useState(0);
  const [petCooldown, setPetCooldown] = useState(0);
  const [petUsedThisTurn, setPetUsedThisTurn] = useState(false);

  // Active Pet Buff States (5 distinct non-healing pet powers!)
  const [evadeCharges, setEvadeCharges] = useState(0);
  const [echoAmpMult, setEchoAmpMult] = useState(1);
  const [enemyVulnBonus, setEnemyVulnBonus] = useState(0);
  const [enemyWeakened, setEnemyWeakened] = useState(false);

  // Anti-cherry-picking turn flow: 'choose_skill' -> 'answer'
  const [turnPhase, setTurnPhase] = useState('choose_skill');
  const [activeSkill, setActiveSkill] = useState(null);
  const [question, setQuestion] = useState(null);
  const [spellSlots, setSpellSlots] = useState([]);
  const [scrambleSlots, setScrambleSlots] = useState([]);
  const [dualPickedIds, setDualPickedIds] = useState([]);
  const [disabledChoices, setDisabledChoices] = useState([]);
  const [pickedChoiceKey, setPickedChoiceKey] = useState(null);
  const [revealedSyllable, setRevealedSyllable] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [battleEnd, setBattleEnd] = useState(null); // null | 'victory' | 'defeat'
  const [victoryRewards, setVictoryRewards] = useState(null);
  const [bossBonusGold, setBossBonusGold] = useState(0);

  const [cutscene, setCutscene] = useState(() => {
    const prePages = chapStory?.bossIntro || chapStory?.bossPreBattle;
    if (enemy.isBoss && prePages) {
      return {
        title: `${enemy.name} 登場！`,
        pages: prePages,
        kind: 'pre',
      };
    }
    return null;
  });

  const monsterQuipBase = useMemo(() => {
    const quips = chapStory?.monsterQuips?.[enemy.id] || chapStory?.monsterQuips?.[enemy.spriteId];
    if (Array.isArray(quips) && quips.length > 0) return quips[0];
    if (typeof quips === 'string') return quips;
    return null;
  }, [chapStory, enemy.id, enemy.spriteId]);

  const [monsterQuip, setMonsterQuip] = useState(monsterQuipBase);

  // Refs for synchronous access inside timers and rAF
  const heroHpRef = useRef(heroHp);
  heroHpRef.current = heroHp;
  const enemyHpRef = useRef(enemyHp);
  enemyHpRef.current = enemyHp;
  const comboRef = useRef(combo);
  comboRef.current = combo;
  const shieldRef = useRef(shieldCharges);
  shieldRef.current = shieldCharges;
  const evadeRef = useRef(evadeCharges);
  evadeRef.current = evadeCharges;
  const echoAmpRef = useRef(echoAmpMult);
  echoAmpRef.current = echoAmpMult;
  const enemyVulnRef = useRef(enemyVulnBonus);
  enemyVulnRef.current = enemyVulnBonus;
  const enemyWeakRef = useRef(enemyWeakened);
  enemyWeakRef.current = enemyWeakened;

  const wrongWordsRef = useRef(save.wrongWords);
  wrongWordsRef.current = save.wrongWords;
  const collectedWordsRef = useRef(save.collectedWords);
  collectedWordsRef.current = save.collectedWords;
  const wordMasteryRef = useRef(save.wordMastery || {});
  wordMasteryRef.current = save.wordMastery || {};
  const sessionWordSeenRef = useRef({});
  const recentIdsRef = useRef([]);
  const bonusGoldRef = useRef(0);
  const bonusBerriesRef = useRef(0);
  const lumiBerryDroppedRef = useRef(false);
  const bossPhase2TriggeredRef = useRef(false);
  const reduceMotionRef = useRef(save.reduceMotion);
  reduceMotionRef.current = save.reduceMotion;
  const equippedRef = useRef(save.equipped);
  equippedRef.current = save.equipped;
  const battleEndRef = useRef(battleEnd);
  battleEndRef.current = battleEnd;
  const bossPhase2Ref = useRef(bossPhase2);
  bossPhase2Ref.current = bossPhase2;
  const lastHoverSpeakRef = useRef({ word: '', ts: 0 });

  // Shield shatter animation ref — keeps shield visible until monster impact, then shakes & shatters!
  const shieldShatterRef = useRef({
    active: false,
    startMs: 0,
    durationMs: 520,
    tier: 1,
  });

  const animRef = useRef({
    active: false,
    kind: 'player',
    fxKey: 'slash',
    startMs: 0,
    durationMs: ANIM_TOTAL_MS,
    impactMs: ANIM_IMPACT_MS,
    popText: '',
    popColor: '#ffd24c',
  });

  const scheduleTimer = useCallback((fn, ms) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    const t = setTimeout(() => setHeroTrailHp(heroHp), 280);
    return () => clearTimeout(t);
  }, [heroHp]);

  useEffect(() => {
    const t = setTimeout(() => setEnemyTrailHp(enemyHp), 280);
    return () => clearTimeout(t);
  }, [enemyHp]);

  // 16-bit Pixel Battle Canvas Renderer
  useEffect(() => {
    if (cutscene) return undefined;
    const canvas = canvasRef.current;
    if (!canvas || !manifest?._images) return undefined;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    let rafId = 0;

    const drawPixelTextBadge = (cx, cy, text, bgColor) => {
      if (!text) return;
      ctx.font = "bold 10px 'Silkscreen', monospace";
      const tw = Math.max(28, Math.ceil(ctx.measureText(text).width) + 10);
      const bx = Math.floor(cx - tw / 2);
      const by = Math.floor(cy - 12);
      ctx.fillStyle = '#2b1b24';
      ctx.fillRect(bx - 1, by - 1, tw + 2, 15);
      ctx.fillStyle = bgColor;
      ctx.fillRect(bx, by, tw, 13);
      ctx.fillStyle = '#2b1b24';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, Math.floor(cx), by + 7);
    };

    const drawGlowingShieldBarrier = (cx, footY, layers, now, rm) => {
      const theme = SHIELD_THEMES[Math.min(3, Math.max(1, layers))];
      const pulse = rm ? 0 : Math.sin(now * 0.005) * 1.5;
      const rx = 21 + pulse;
      const ry = 25 + pulse;
      const cy = footY - 22;

      ctx.save();
      const grad = ctx.createRadialGradient(cx, cy - 4, 4, cx, cy, ry + 4);
      grad.addColorStop(0, theme.glowEnd);
      grad.addColorStop(0.68, theme.glowStart);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx + 5, ry + 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Outer glowing ring
      ctx.strokeStyle = theme.ringOuter;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Inner bright shimmer arc
      ctx.strokeStyle = theme.ringInner;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx - 3, ry - 3, 0, -Math.PI * 0.82, -Math.PI * 0.18);
      ctx.stroke();

      // Orbiting rune sparkles corresponding to shield layer count (1..3)
      for (let i = 0; i < Math.min(3, layers); i += 1) {
        const ang = (rm ? 0.5 : now * 0.0032) + (i * Math.PI * 2) / Math.min(3, layers);
        const sx = Math.round(cx + Math.cos(ang) * rx);
        const sy = Math.round(cy + Math.sin(ang) * ry);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
        ctx.fillStyle = theme.ringOuter;
        ctx.fillRect(sx - 1, sy - 1, 2, 2);
      }

      drawPixelTextBadge(cx, cy - ry - 2, theme.label, theme.badgeBg);
      ctx.restore();
    };

    const drawShieldShatter = (cx, footY, shatter, now) => {
      const elapsed = now - shatter.startMs;
      if (elapsed >= shatter.durationMs) {
        shatter.active = false;
        return;
      }
      const p = elapsed / shatter.durationMs;
      const theme = SHIELD_THEMES[Math.min(3, Math.max(1, shatter.tier || 1))];
      const cy = footY - 22;

      ctx.save();
      // First 160ms: violent cracking shake of the dome; then 10 crystal shards burst outward!
      if (p < 0.32) {
        const shakeX = Math.round(Math.sin(elapsed * 0.14) * 4);
        const shakeY = Math.round(Math.cos(elapsed * 0.17) * 3);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(cx + shakeX, cy + shakeY, 22, 25, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Jagged crack lines across barrier
        ctx.beginPath();
        ctx.moveTo(cx - 12 + shakeX, cy - 14 + shakeY);
        ctx.lineTo(cx + 2 + shakeX, cy - 2 + shakeY);
        ctx.lineTo(cx - 5 + shakeX, cy + 8 + shakeY);
        ctx.lineTo(cx + 11 + shakeX, cy + 16 + shakeY);
        ctx.stroke();
      }

      const shardProgress = Math.max(0, (p - 0.15) / 0.85);
      ctx.globalAlpha = Math.max(0, 1 - shardProgress);
      for (let i = 0; i < 10; i += 1) {
        const ang = (i / 10) * Math.PI * 2 + 0.25;
        const dist = 10 + shardProgress * 28;
        const sx = Math.round(cx + Math.cos(ang) * dist);
        const sy = Math.round(cy + Math.sin(ang) * dist + shardProgress * shardProgress * 10);
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : theme.ringOuter;
        ctx.fillRect(sx - 3, sy - 2, 5, 4);
      }
      ctx.restore();
    };

    const sparkColsEnemy = ['#ee5656', '#a670e8'];
    const sparkColsPlayer = ['#ffd24c', '#ff923e', '#fff8eb'];

    const render = (now) => {
      const rm = reduceMotionRef.current;
      const t = rm ? 0 : now / 1000;
      const anim = animRef.current;
      let elapsed = 0;
      if (anim.active) {
        elapsed = now - anim.startMs;
        if (elapsed >= anim.durationMs) {
          anim.active = false;
        }
      }

      let camShakeX = 0;
      let camShakeY = 0;
      if (
        !rm &&
        anim.active &&
        anim.kind === 'enemy' &&
        elapsed >= anim.impactMs - 60 &&
        elapsed < anim.impactMs + 220
      ) {
        camShakeX = Math.round(Math.sin(elapsed * 0.1) * (enemy.isBoss ? 2.5 : 1.5));
        camShakeY = Math.round(Math.cos(elapsed * 0.12) * 1);
      }

      ctx.save();
      ctx.translate(camShakeX, camShakeY);
      ctx.clearRect(-4, -4, BATTLE_W + 8, BATTLE_H + 8);

      const bg = manifest._images[chapter.bgPath];
      if (bg) {
        ctx.drawImage(bg, 140, 26, 360, 162, 0, 0, BATTLE_W, ROAD_TOP_Y);
      }
      ctx.fillStyle = '#442b2d';
      ctx.fillRect(0, ROAD_TOP_Y - 2, BATTLE_W, 2);
      ctx.fillStyle = chapter.grassColor;
      ctx.fillRect(0, ROAD_TOP_Y, BATTLE_W, 5);
      ctx.fillStyle = chapter.roadColor;
      ctx.fillRect(0, ROAD_TOP_Y + 5, BATTLE_W, BATTLE_H - ROAD_TOP_Y - 5);
      ctx.fillStyle = 'rgba(68, 43, 45, 0.24)';
      ctx.fillRect(0, ROAD_TOP_Y + 5, BATTLE_W, 2);
      for (let rx = 8; rx < BATTLE_W; rx += 24) {
        ctx.fillStyle = 'rgba(68, 43, 45, 0.26)';
        ctx.fillRect(rx, ROAD_TOP_Y + 11, 10, 4);
        ctx.fillStyle = 'rgba(255, 245, 224, 0.28)';
        ctx.fillRect(rx, ROAD_TOP_Y + 10, 9, 3);
        ctx.fillStyle = 'rgba(255, 248, 235, 0.38)';
        ctx.fillRect(rx + 1, ROAD_TOP_Y + 10, 6, 1);
      }

      const isCast = !rm && anim.active && elapsed < 240;
      const isFly = !rm && anim.active && elapsed >= 240 && elapsed < anim.impactMs;
      const isImpact = anim.active && elapsed >= anim.impactMs;
      const impactElapsed = isImpact ? elapsed - anim.impactMs : 0;

      let heroPoseKey = battleEndRef.current === 'victory' ? 'happy' : 'idle';
      let heroDx = 0;
      if (!rm && anim.active && (anim.kind === 'player' || anim.kind === 'ultimate' || anim.kind === 'heal')) {
        if (elapsed < 240) {
          heroPoseKey = 'cast';
        } else if (elapsed < 560) {
          heroPoseKey = anim.kind === 'heal' ? 'happy' : 'attack';
          heroDx = anim.kind === 'heal' ? 0 : Math.round(Math.sin(((elapsed - 240) / 320) * Math.PI) * 14);
        }
      } else if (anim.active && anim.kind === 'enemy' && isImpact) {
        heroPoseKey = anim.evaded ? 'walk' : 'hurt';
        if (!rm && impactElapsed < 360) {
          heroDx = anim.evaded ? -8 : Math.round(Math.sin(impactElapsed * 0.06) * 4) - 2;
        }
      }

      let enemyPoseKey = 'idle';
      let enemyDx = 0;
      let enemyLiftY = 0;
      let enemyAlpha = 1;
      const isPurifying = anim.active && anim.kind === 'purify';
      const isPurifiedGone = battleEndRef.current === 'victory' && !isPurifying;

      if (isPurifying) {
        enemyPoseKey = 'purify';
        const p = Math.min(1, elapsed / Math.max(1, anim.durationMs));
        enemyLiftY = rm ? 12 : Math.round(p * p * 36);
        enemyAlpha = rm ? 0.25 : Math.max(0, 1 - p * 1.08);
      } else if (!rm && anim.active && anim.kind === 'enemy') {
        if (elapsed < 240) {
          enemyPoseKey = 'windup';
        } else if (elapsed < 540) {
          enemyPoseKey = 'attack';
          enemyDx = -Math.round(Math.sin(((elapsed - 240) / 300) * Math.PI) * 14);
        }
      } else if (anim.active && (anim.kind === 'player' || anim.kind === 'ultimate' || anim.kind === 'pet') && isImpact) {
        enemyPoseKey = 'hurt';
        if (!rm && impactElapsed < 380) {
          enemyDx = Math.round(Math.sin(impactElapsed * 0.06) * 6) + 3;
        }
      }

      // Pet Sprite
      const petX = 48;
      const petInfo = manifest.pets[activePet.id];
      const petImg = petInfo ? manifest._images[petInfo[`s${petStage}`]] : null;
      const pw = petInfo?.frameW || 32;
      const ph = petInfo?.frameH || 32;
      if (petImg) {
        const petPoseKey =
          anim.active && anim.kind === 'pet'
            ? 'skill'
            : battleEndRef.current === 'victory'
              ? 'cheer'
              : 'idle';
        const pArr = petInfo.poses?.[petPoseKey] || [0, 1, 2, 3];
        const pFrame = rm ? pArr[0] : pArr[Math.floor(t * 5) % pArr.length];
        const hop = rm ? 0 : Math.round(Math.abs(Math.sin(t * 4.5)) * -2);
        ctx.fillStyle = 'rgba(43, 27, 36, 0.3)';
        ctx.fillRect(petX - 9, BATTLE_FOOT_Y - 2, 18, 4);
        ctx.drawImage(petImg, pFrame * pw, 0, pw, ph, petX - Math.floor(pw / 2), BATTLE_FOOT_Y - 29 + hop, pw, ph);
      }

      // Hero Layered Sprite
      const heroX = 102 + heroDx;
      const hw = manifest.hero?.frameW || 48;
      const hh = manifest.hero?.frameH || 48;
      const hFrames = manifest.hero?.poses?.[heroPoseKey] || [0, 1, 2, 3];
      const hFrame = rm ? hFrames[0] : hFrames[Math.floor(t * 6) % hFrames.length];
      ctx.fillStyle = 'rgba(43, 27, 36, 0.32)';
      ctx.fillRect(heroX - 13, BATTLE_FOOT_Y - 2, 26, 4);

      // Hooty Mist Evade Cloak shimmer behind Hero
      if (evadeRef.current > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
        ctx.beginPath();
        ctx.ellipse(heroX, BATTLE_FOOT_Y - 22, 22, 24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const eq = equippedRef.current;
      const hBody = manifest._images[manifest.hero.body];
      const hStyle = manifest._images[manifest.hero.layers[eq?.style]];
      const hOutfit = manifest._images[manifest.hero.layers[eq?.outfit]];
      const hHat = manifest._images[manifest.hero.layers[eq?.hat]];
      const hWeapon = manifest._images[manifest.hero.layers[eq?.weapon]];
      for (const layerImg of [hBody, hStyle, hOutfit, hHat, hWeapon]) {
        if (layerImg) {
          ctx.drawImage(layerImg, hFrame * hw, 0, hw, hh, heroX - Math.floor(hw / 2), BATTLE_FOOT_Y - 45, hw, hh);
        }
      }

      // Luminous 3-Layer Gradient Shield Dome + Impact Shake/Shatter!
      if (shieldRef.current > 0) {
        drawGlowingShieldBarrier(heroX, BATTLE_FOOT_Y, shieldRef.current, now, rm);
      }
      if (shieldShatterRef.current.active) {
        drawShieldShatter(heroX, BATTLE_FOOT_Y, shieldShatterRef.current, now);
      }

      // Monster / Boss Sprite & Golden Purification Ascension
      const mInfo = manifest.monsters[enemy.spriteId];
      const enemyX = (enemy.isBoss ? 272 : 266) + enemyDx;

      if (isPurifiedGone) {
        // After purification finishes, monster has ascended! Draw gentle warm golden spirit crystal in its place
        ctx.save();
        const floatY = BATTLE_FOOT_Y - 30 + (rm ? 0 : Math.sin(t * 3.2) * 3);
        const orbGrad = ctx.createRadialGradient(enemyX, floatY, 2, enemyX, floatY, 18);
        orbGrad.addColorStop(0, 'rgba(255, 255, 240, 0.95)');
        orbGrad.addColorStop(0.5, 'rgba(255, 214, 72, 0.55)');
        orbGrad.addColorStop(1, 'rgba(255, 214, 72, 0)');
        ctx.fillStyle = orbGrad;
        ctx.beginPath();
        ctx.arc(enemyX, floatY, 18, 0, Math.PI * 2);
        ctx.fill();
        drawPixelTextBadge(enemyX, floatY - 12, 'PURIFIED!', '#fff29c');
        ctx.restore();
      } else if (mInfo) {
        const mImg = manifest._images[mInfo.sheet];
        const mw = mInfo.frameW || (enemy.isBoss ? 64 : 48);
        const mh = mInfo.frameH || (enemy.isBoss ? 64 : 48);
        const footRow = enemy.isBoss ? 60 : 44;
        const mFrames = mInfo.poses?.[enemyPoseKey] || [0, 1, 2, 3];
        const mFrame = rm ? mFrames[0] : mFrames[Math.floor(t * 5) % mFrames.length];
        const shadowW = Math.max(10, Math.round((enemy.isBoss ? 44 : 28) * enemyAlpha));
        ctx.fillStyle = `rgba(43, 27, 36, ${0.34 * enemyAlpha})`;
        ctx.fillRect(enemyX - shadowW / 2, BATTLE_FOOT_Y - 2, shadowW, 5);

        // Boss Phase 2 Rage Vortex (replaces confusing plain yellow rectangle; hidden once defeated!)
        if (bossPhase2Ref.current && enemy.isBoss && !isPurifying && enemyHpRef.current > 0) {
          ctx.save();
          const rageGrad = ctx.createRadialGradient(
            enemyX,
            BATTLE_FOOT_Y - 28,
            6,
            enemyX,
            BATTLE_FOOT_Y - 28,
            36
          );
          rageGrad.addColorStop(0, 'rgba(192, 132, 252, 0.42)');
          rageGrad.addColorStop(0.65, 'rgba(238, 86, 86, 0.25)');
          rageGrad.addColorStop(1, 'rgba(192, 132, 252, 0)');
          ctx.fillStyle = rageGrad;
          ctx.beginPath();
          ctx.arc(enemyX, BATTLE_FOOT_Y - 28, 36, 0, Math.PI * 2);
          ctx.fill();

          if (!rm) {
            for (let k = 0; k < 4; k += 1) {
              const a = t * 3.2 + (k * Math.PI) / 2;
              const fx = Math.round(enemyX + Math.cos(a) * 26);
              const fy = Math.round(BATTLE_FOOT_Y - 28 + Math.sin(a) * 18);
              ctx.fillStyle = k % 2 === 0 ? '#e879f9' : '#fb7185';
              ctx.fillRect(fx - 2, fy - 3, 4, 5);
            }
          }
          ctx.restore();
        }

        // Purify Golden Pillar & Rising Light Rays behind ascending monster
        if (isPurifying) {
          ctx.save();
          const p = Math.min(1, elapsed / Math.max(1, anim.durationMs));
          const rayGrad = ctx.createLinearGradient(enemyX, 6, enemyX, BATTLE_FOOT_Y);
          rayGrad.addColorStop(0, 'rgba(255, 248, 196, 0)');
          rayGrad.addColorStop(0.45, `rgba(255, 224, 102, ${(1 - p * 0.5) * 0.65})`);
          rayGrad.addColorStop(1, 'rgba(255, 255, 255, 0.85)');
          ctx.fillStyle = rayGrad;
          ctx.fillRect(enemyX - 24, 6, 48, BATTLE_FOOT_Y - 6);
          ctx.restore();
        }

        if (mImg && enemyAlpha > 0.02) {
          ctx.save();
          ctx.globalAlpha = enemyAlpha;
          if (isPurifying) {
            ctx.filter = 'brightness(2.1) sepia(0.7) saturate(2.4)';
          }
          ctx.drawImage(
            mImg,
            mFrame * mw,
            0,
            mw,
            mh,
            enemyX - Math.floor(mw / 2),
            BATTLE_FOOT_Y - footRow - enemyLiftY,
            mw,
            mh
          );
          ctx.restore();
        }

        // Golden ascending sparkles during purification
        if (isPurifying && !rm) {
          for (let i = 0; i < 10; i += 1) {
            const ang = (i / 10) * Math.PI * 2 + elapsed * 0.005;
            const rad = 8 + (i % 3) * 8;
            const sx = Math.round(enemyX + Math.cos(ang) * rad);
            const sy = Math.round(BATTLE_FOOT_Y - 24 - enemyLiftY - ((elapsed * 0.05 + i * 7) % 34));
            ctx.fillStyle = i % 2 === 0 ? '#fffbeb' : '#ffd24c';
            ctx.fillRect(sx - 2, sy - 2, 4, 4);
          }
        }
      }

      drawChapterWeather(
        ctx,
        weatherRef.current,
        chapter.id,
        0,
        t,
        BATTLE_W,
        ROAD_TOP_Y + 5,
        battleEndRef.current === 'victory',
        rm
      );

      const fxAnimInfo = manifest.props?.fxAnim;
      const fxAnimImg = fxAnimInfo ? manifest._images[fxAnimInfo.sheet] : null;
      const bossFxInfo = manifest.props?.bossFx;
      const bossFxImg = bossFxInfo ? manifest._images[bossFxInfo.sheet] : null;

      if (anim.active) {
        if (isCast && (anim.kind === 'player' || anim.kind === 'ultimate') && fxAnimImg) {
          const chFrames = fxAnimInfo.poses?.charge || [0, 1, 2];
          const cf = chFrames[Math.floor(elapsed / 90) % chFrames.length];
          ctx.drawImage(fxAnimImg, cf * 32, 0, 32, 32, heroX - 16, BATTLE_FOOT_Y - 38, 32, 32);
        }

        if (isFly && anim.kind !== 'heal' && anim.kind !== 'purify' && anim.fxKey !== 'shield_cast') {
          const p = Math.max(0, Math.min(1, (elapsed - 240) / Math.max(1, anim.impactMs - 240)));
          const fromHero = anim.kind !== 'enemy';
          const startX = anim.kind === 'pet' ? petX + 12 : fromHero ? 114 : 248;
          const endX = fromHero ? 256 : 102;
          const curX = Math.floor(startX + (endX - startX) * p);
          let arcY = Math.floor(BATTLE_FOOT_Y - 22 - Math.sin(p * Math.PI) * 18);

          if (anim.kind === 'enemy' && enemy.isBoss) {
            if (enemy.spriteId === 'bear_king') {
              arcY = BATTLE_FOOT_Y - 12;
            } else if (enemy.spriteId === 'chalk_boss' || enemy.spriteId === 'lord_mute') {
              arcY = Math.floor(24 + p * (BATTLE_FOOT_Y - 40));
            }
          }

          if (anim.kind === 'enemy' && enemy.isBoss && bossFxImg && bossFxInfo.bosses?.[enemy.spriteId]) {
            const bFrames = bossFxInfo.bosses[enemy.spriteId];
            const bf = bFrames[Math.floor(elapsed / 85) % bFrames.length];
            ctx.drawImage(bossFxImg, bf * 32, 0, 32, 32, curX - 16, arcY - 16, 32, 32);
          } else if (fxAnimImg) {
            const group =
              anim.fxKey === 'fireball'
                ? fxAnimInfo.poses?.fireball
                : anim.fxKey === 'shield'
                  ? fxAnimInfo.poses?.shield
                  : anim.fxKey === 'rainbow'
                    ? fxAnimInfo.poses?.rainbow
                    : fxAnimInfo.poses?.slash;
            const gArr = group || [4, 5, 6, 7];
            const gf = gArr[Math.floor(elapsed / 80) % gArr.length];
            ctx.drawImage(fxAnimImg, gf * 32, 0, 32, 32, curX - 16, arcY - 16, 32, 32);
          }
        }

        if (!rm && anim.kind === 'heal' && fxAnimImg && elapsed < 950) {
          const hFrames = fxAnimInfo.poses?.heal || [12, 13, 14, 15];
          const hf = hFrames[Math.floor(elapsed / 110) % hFrames.length];
          const lift = Math.floor((elapsed / 950) * 14);
          ctx.drawImage(fxAnimImg, hf * 32, 0, 32, 32, heroX - 16, BATTLE_FOOT_Y - 38 - lift, 32, 32);
        }

        if (isImpact && anim.kind !== 'purify') {
          const targetX =
            anim.kind === 'enemy' || anim.kind === 'heal' || anim.fxKey === 'shield_cast'
              ? heroX
              : enemyX;
          const targetY = BATTLE_FOOT_Y - 22;
          if (!rm && impactElapsed < 380 && anim.fxKey !== 'shield_cast') {
            const sp = impactElapsed / 380;
            const rad = 6 + sp * 18;
            const sparkCols = anim.kind === 'enemy' ? sparkColsEnemy : sparkColsPlayer;
            for (let k = 0; k < 8; k += 1) {
              const ang = (k / 8) * Math.PI * 2;
              ctx.fillStyle = sparkCols[k % sparkCols.length];
              ctx.fillRect(
                Math.floor(targetX + Math.cos(ang) * rad) - 2,
                Math.floor(targetY + Math.sin(ang) * rad) - 2,
                4,
                4
              );
            }
          }
          if (anim.popText) {
            const rise = rm ? 8 : Math.min(20, Math.floor((impactElapsed / 500) * 18));
            drawPixelTextBadge(targetX, targetY - 18 - rise, anim.popText, anim.popColor);
          }
        }
      }

      ctx.restore();
      if (!rm || anim.active || shieldShatterRef.current.active) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [manifest, chapter, enemy, activePet.id, petStage, cutscene, save.reduceMotion]);

  const selectAndLoadQuestion = useCallback(
    (skillType, { preferUnseen = false } = {}) => {
      setActiveSkill(skillType);
      setTurnPhase('answer');
      setDisabledChoices([]);
      setPickedChoiceKey(null);
      setRevealedSyllable(false);
      setScrambleSlots([]);
      setDualPickedIds([]);
      setFeedback(null);

      const recent = recentIdsRef.current;
      const extraOpts = {
        collectedWords: collectedWordsRef.current,
        wordMastery: wordMasteryRef.current,
        preferUnseen,
        isBoss: Boolean(enemy.isBoss),
      };

      let q;
      if (skillType === 'listen') {
        q = genListenQuestion(chapter.id, save.difficulty, wrongWordsRef.current, recent, extraOpts);
        recentIdsRef.current = [...recent, q.target.id].slice(-6);
        speakEnglish(q.target.word, { slow: save.speechSlow, priority: 'high' });
      } else if (skillType === 'spell') {
        q = genSpellQuestion(chapter.id, save.difficulty, wrongWordsRef.current, recent, extraOpts);
        recentIdsRef.current = [...recent, q.target.id].slice(-6);
        const lockedSet = new Set(q.lockedIndices || (q.prefilledIndex >= 0 ? [q.prefilledIndex] : []));
        const initSlots = q.letters.map((_, idx) =>
          lockedSet.has(idx) ? { id: `pre-${idx}`, ch: q.letters[idx], locked: true } : null
        );
        setSpellSlots(initSlots);
        speakEnglish(q.target.word, { slow: save.speechSlow, priority: 'high' });
      } else if (skillType === 'sentence') {
        q = genSentenceQuestion(chapter.id, save.difficulty, wrongWordsRef.current, recent, extraOpts);
        recentIdsRef.current = [...recent, q.sentence.id].slice(-6);
        if (save.difficulty === 'low') {
          speakChinese(q.sentence.zh, { slow: save.speechSlow, priority: 'normal' });
        } else {
          speakEnglish(q.sentence.prompt.replace('___', 'hmm'), {
            slow: save.speechSlow,
            priority: 'high',
          });
        }
      } else if (skillType === 'category') {
        q = genCategoryQuestion(chapter.id, save.difficulty, wrongWordsRef.current, recent, extraOpts);
        recentIdsRef.current = [...recent, q.target.id].slice(-6);
        speakChinese(`請挑出屬於${q.categoryZh}的英文單字！`, {
          slow: save.speechSlow,
          priority: 'normal',
        });
      } else if (skillType === 'ultimate') {
        q = genUltimateQuestion(chapter.id, save.difficulty, extraOpts);
        if (q.type === 'ult_scramble') {
          setScrambleSlots(Array(q.tokens.length).fill(null));
          speakChinese(q.zh, { slow: save.speechSlow, priority: 'normal' });
        } else {
          speakEnglish(q.spokenSentence, { slow: save.speechSlow, priority: 'high' });
        }
      }
      setQuestion(q);
    },
    [chapter.id, enemy.isBoss, save.difficulty, save.speechSlow]
  );

  const recordWordResult = (wordId, isCorrect, skillKind) => {
    onUpdateSave((prev) => computeWordResultPatch(prev, { wordId, isCorrect, skillKind }));
  };

  const applyDamageWithBossPhaseCheck = (currentHp, dmg) => {
    if (dmg <= 0) return { nextEnemyHp: currentHp, awakenedNow: false };
    let nextHp = Math.max(0, currentHp - dmg);
    let awakenedNow = false;
    if (
      enemy.isBoss &&
      !bossPhase2TriggeredRef.current &&
      nextHp > 0 &&
      nextHp <= Math.round(enemy.hp * BALANCE_CONFIG.enemy.bossPhase2HpRatio)
    ) {
      bossPhase2TriggeredRef.current = true;
      awakenedNow = true;
      const barrier = Math.round(enemy.hp * BALANCE_CONFIG.enemy.bossPhase2BarrierRatio);
      nextHp = Math.max(barrier, nextHp + barrier);
      setBossPhase2(true);
      setEnemyMaxHp((m) => Math.max(m, nextHp));
      setMonsterQuip('還沒結束呢！魔王展開半血狂暴防線！');
    }
    return { nextEnemyHp: nextHp, awakenedNow };
  };

  const handleVictory = (finalHp, finalCombo) => {
    const purifyDur = save.reduceMotion ? 320 : PURIFY_TOTAL_MS;
    setBossPhase2(false);
    playSfx('evolve');
    animRef.current = {
      active: true,
      kind: 'purify',
      fxKey: 'purify',
      startMs: performance.now(),
      durationMs: purifyDur,
      impactMs: 60,
      popText: 'PURIFY!',
      popColor: '#fff29c',
    };

    scheduleTimer(() => {
      playSfx('victory');
      speakChinese(`太厲害了！成功淨化了${enemy.name}！`, {
        slow: save.speechSlow,
        priority: 'normal',
      });

      let computedRewards = null;
      onUpdateSave((prev) => {
        const { patch, rewardsSummary } = computeBattleVictoryResult(prev, {
          enemy,
          chapterId: chapter.id,
          finalHp,
          bonusGold: bonusGoldRef.current,
          bonusBerries: bonusBerriesRef.current,
          activePetId: activePet.id,
          nextCombo: finalCombo,
        });
        computedRewards = rewardsSummary;
        return patch;
      });

      if (computedRewards) {
        setVictoryRewards(computedRewards);
      }
      setIsAnimating(false);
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
    }, purifyDur);
  };

  // Executes Monster Counterattack beat with proper Shield-Shatter-At-Impact timing!
  const runEnemyCounterAttack = ({ afterCounterPhase = 'choose_skill', onAfterSurvive }) => {
    const impactMs = save.reduceMotion ? REDUCED_IMPACT_MS : ANIM_IMPACT_MS;
    const totalMs = save.reduceMotion ? REDUCED_TOTAL_MS : ANIM_TOTAL_MS;

    const currentShields = shieldRef.current;
    const currentEvades = evadeRef.current;
    const wasWeakened = enemyWeakRef.current;

    const counter = calcEnemyCounterDamage({
      enemyAtk: enemy.atk,
      heroDef,
      shieldCharges: currentShields,
      isBoss: Boolean(enemy.isBoss),
      evadeCharges: currentEvades,
      enemyWeakened: wasWeakened,
    });

    if (wasWeakened) {
      enemyWeakRef.current = false;
      setEnemyWeakened(false);
    }

    const popLabel = counter.evaded
      ? 'MISS!'
      : counter.shieldConsumed
        ? counter.damage > 0
          ? `SHIELD! -${counter.damage}`
          : 'BLOCKED!'
        : `-${counter.damage} HP`;

    const popColor = counter.evaded
      ? '#fde047'
      : counter.shieldConsumed
        ? '#7dd3fc'
        : '#ffa2b2';

    animRef.current = {
      active: true,
      kind: 'enemy',
      fxKey: 'fireball',
      evaded: counter.evaded,
      startMs: performance.now(),
      durationMs: totalMs,
      impactMs,
      popText: popLabel,
      popColor,
    };

    // IMPORTANT: Decrement shield & trigger shatter VFX ONLY at impactMs when monster actually hits!
    scheduleTimer(() => {
      if (counter.evaded) {
        playSfx('step');
        setEvadeCharges((e) => Math.max(0, e - 1));
      } else if (counter.shieldConsumed) {
        playSfx('shield');
        shieldShatterRef.current = {
          active: true,
          startMs: performance.now(),
          durationMs: 520,
          tier: currentShields,
        };
        setShieldCharges((s) => Math.max(0, s - 1));
        if (counter.damage > 0) {
          setHeroHp((h) => Math.max(0, h - counter.damage));
        }
      } else {
        playSfx('wrong');
        setHeroHp((h) => Math.max(0, h - counter.damage));
      }

      const nextHp = Math.max(0, heroHpRef.current - counter.damage);
      heroHpRef.current = nextHp;

      setFeedback((prev) => {
        const counterLine = counter.evaded
          ? `（迷霧閃避成功！${enemy.name} 的反擊揮空 0 傷害！）`
          : counter.shieldConsumed
            ? `（魔法護盾在受擊瞬間震動碎裂 1 層，成功擋下攻擊並保住連擊！）`
            : `（${enemy.name} 反擊造成 ${counter.damage} 點傷害，防禦力已減免部分傷害）`;
        return prev
          ? { ...prev, detail: `${prev.detail} ${counterLine}` }
          : { ok: true, title: `${enemy.name} 發動反擊！`, detail: counterLine };
      });
    }, impactMs);

    scheduleTimer(() => {
      setPickedChoiceKey(null);
      if (heroHpRef.current <= 0) {
        setIsAnimating(false);
        onUpdateSave((prev) => computeBattleDefeatPatch(prev, { chapterId: chapter.id }));
        setBattleEnd('defeat');
        return;
      }
      onAfterSurvive?.();
      if (afterCounterPhase === 'choose_skill') {
        setPetUsedThisTurn(false);
        setTurnPhase('choose_skill');
        setActiveSkill(null);
        setQuestion(null);
      }
      setIsAnimating(false);
    }, totalMs);
  };

  // Correct answer handler -> Hero acts -> if offensive & monster survives, Monster counterattacks!
  const resolvePlayerSuccess = ({ wordId, skillKind, title, detail }) => {
    if (battleEnd || isAnimating) return;
    const prevMastery = wordId ? wordMasteryRef.current?.[wordId] || 0 : 0;
    const prevSessionSeen = wordId ? sessionWordSeenRef.current?.[wordId] || 0 : 0;
    if (wordId) {
      sessionWordSeenRef.current[wordId] = prevSessionSeen + 1;
    }

    recordWordResult(wordId, true, skillKind);
    setIsAnimating(true);

    const nextCombo = comboRef.current + 1;
    comboRef.current = nextCombo;
    setCombo(nextCombo);
    onUpdateSave((prev) => ({
      currentCombo: nextCombo,
      stats: {
        ...prev.stats,
        maxCombo: Math.max(prev.stats?.maxCombo || 0, nextCombo),
      },
    }));

    const outcome = calcSkillOutcome({
      skillKind,
      heroAtk,
      maxHp,
      comboCount: nextCombo,
      masteryCount: prevMastery,
      sessionRepeatCount: prevSessionSeen,
      echoAmpMult: echoAmpRef.current,
      enemyVulnBonus: enemyVulnRef.current,
    });

    // Consume one-shot offensive buffs when an attack lands
    if (outcome.dmg > 0) {
      if (echoAmpRef.current > 1) {
        echoAmpRef.current = 1;
        setEchoAmpMult(1);
      }
      if (enemyVulnRef.current > 0) {
        enemyVulnRef.current = 0;
        setEnemyVulnBonus(0);
      }
    }

    if (skillKind === 'ultimate') {
      setUltimateCharge(0);
      onUpdateSave((prev) => ({
        stats: { ...prev.stats, ultimatesUsed: (prev.stats?.ultimatesUsed || 0) + 1 },
      }));
    } else {
      setUltimateCharge((c) =>
        Math.min(BALANCE_CONFIG.skills.ultimate.requiredCharge, c + outcome.ultGain)
      );
    }

    if (petCooldown > 0) setPetCooldown((c) => c - 1);

    const impactMs = save.reduceMotion ? REDUCED_IMPACT_MS : ANIM_IMPACT_MS;
    const totalMs = save.reduceMotion ? REDUCED_TOTAL_MS : ANIM_TOTAL_MS;

    const isHeal = skillKind === 'category';
    const isShield = skillKind === 'sentence';
    const { nextEnemyHp, awakenedNow } = applyDamageWithBossPhaseCheck(enemyHpRef.current, outcome.dmg);
    const nextHeroHp = isHeal ? Math.min(maxHp, heroHpRef.current + outcome.healAmt) : heroHpRef.current;

    const maxLayers = BALANCE_CONFIG.skills.sentence.maxShieldLayers;
    const nextShields = isShield
      ? Math.min(maxLayers, shieldRef.current + outcome.shieldGain)
      : shieldRef.current;

    const masteryNote =
      outcome.dmg > 0 && outcome.masteryInfo?.label ? `【${outcome.masteryInfo.label}】` : '';
    const shieldNote = isShield ? `（魔法護盾疊加至 +${nextShields} 層！）` : '';
    const healNote = isHeal ? `（回復 +${outcome.healAmt} HP！）` : '';
    const phaseNote = awakenedNow ? ` ⚡ ${enemy.name} 半血狂暴覺醒！` : '';

    setFeedback({
      ok: true,
      title: `${title}${masteryNote}${shieldNote}${healNote}`,
      detail: `${detail}${phaseNote}`,
    });

    const fxKey =
      skillKind === 'ultimate'
        ? 'rainbow'
        : skillKind === 'spell'
          ? 'fireball'
          : isShield
            ? 'shield_cast'
            : isHeal
              ? 'heal'
              : 'slash';

    animRef.current = {
      active: true,
      kind: skillKind === 'ultimate' ? 'ultimate' : isHeal || isShield ? 'heal' : 'player',
      fxKey,
      startMs: performance.now(),
      durationMs: totalMs,
      impactMs,
      popText: isHeal
        ? `+${outcome.healAmt} HP`
        : isShield
          ? `SHIELD +${nextShields}`
          : `-${outcome.dmg}!`,
      popColor: isHeal ? '#a8ea84' : isShield ? '#7dd3fc' : '#ffd24c',
    };

    scheduleTimer(() => {
      if (isHeal) {
        playSfx('heal');
        heroHpRef.current = nextHeroHp;
        setHeroHp(nextHeroHp);
      } else if (isShield) {
        playSfx('shield');
        shieldRef.current = nextShields;
        setShieldCharges(nextShields);
      } else {
        playSfx(skillKind === 'ultimate' ? 'ultimate' : skillKind === 'spell' ? 'crit' : 'hit');
        enemyHpRef.current = nextEnemyHp;
        setEnemyHp(nextEnemyHp);
      }
    }, impactMs);

    scheduleTimer(() => {
      if (nextEnemyHp <= 0) {
        handleVictory(nextHeroHp, nextCombo);
        return;
      }
      // After attacking, the monster counterattacks! (Pure shield/heal turns finish cleanly so shields can stack +1/+2/+3)
      if (outcome.triggersCounter) {
        runEnemyCounterAttack({ afterCounterPhase: 'choose_skill' });
      } else {
        setPetUsedThisTurn(false);
        setTurnPhase('choose_skill');
        setActiveSkill(null);
        setQuestion(null);
        setIsAnimating(false);
      }
    }, totalMs);
  };

  // Wrong answer handler -> NEVER spoil answer! Lock out wrong option / auto-fill 1 spell letter -> Monster attacks!
  const resolvePlayerMistake = ({
    wordId,
    skillKind,
    wrongOptionKey = null,
    hintTitle,
    hintDetail,
    returnToSkillSelect = false,
    onRecoverState,
  }) => {
    if (battleEnd || isAnimating) return;
    recordWordResult(wordId, false, skillKind);
    setIsAnimating(true);

    if (wrongOptionKey !== null) {
      setDisabledChoices((prev) =>
        prev.includes(wrongOptionKey) ? prev : [...prev, wrongOptionKey]
      );
    }

    if (shieldRef.current <= 0 && evadeRef.current <= 0) {
      comboRef.current = 0;
      setCombo(0);
      onUpdateSave(() => ({ currentCombo: 0 }));
    }

    if (skillKind === 'ultimate') {
      setUltimateCharge(BALANCE_CONFIG.skills.ultimate.failRefundCharge);
    }

    setFeedback({
      ok: false,
      title: hintTitle,
      detail: hintDetail,
    });

    runEnemyCounterAttack({
      afterCounterPhase: returnToSkillSelect ? 'choose_skill' : 'stay_question',
      onAfterSurvive: onRecoverState,
    });
  };

  // Choice options: Listen / Category / Sentence Shield
  const handleChoiceOption = (opt) => {
    unlockAudio();
    if (!question || battleEnd || isAnimating) return;

    if (question.type === 'listen' || question.type === 'category') {
      if (disabledChoices.includes(opt.id)) return;
      setPickedChoiceKey(opt.id);
      const ok = opt.id === question.target.id;
      if (ok) {
        speakEnglish(question.target.word, { slow: save.speechSlow, priority: 'high' });
        resolvePlayerSuccess({
          wordId: question.target.id,
          skillKind: question.type === 'listen' ? 'listen' : 'category',
          title:
            question.type === 'category'
              ? `分類正確！「${question.target.word}」治癒生效`
              : `聽力斬命中！「${question.target.word}」`,
          detail: `${question.target.word}（${question.target.syllables}）= ${question.target.zh}`,
        });
      } else {
        // NEVER reveal the right answer on wrong pick! Dim the wrong button & replay prompt clue!
        if (question.type === 'listen') {
          speakEnglish(question.target.word, { slow: true, priority: 'high' });
        } else {
          speakChinese(`再找找看哪一個是${question.categoryZh}喔！`, {
            slow: save.speechSlow,
            priority: 'normal',
          });
        }
        resolvePlayerMistake({
          wordId: question.target.id,
          skillKind: question.type === 'listen' ? 'listen' : 'category',
          wrongOptionKey: opt.id,
          hintTitle: '還沒選對喔！錯誤選項已變暗鎖定',
          hintDetail:
            question.type === 'listen'
              ? '已為你慢速重播英文發音，請從剩下的選項中找出正確答案！'
              : `滑鼠移到卡片上聽聽發音，挑出屬於「${question.categoryZh}」的單字吧！`,
        });
      }
    } else if (question.type === 'sentence') {
      if (disabledChoices.includes(opt)) return;
      setPickedChoiceKey(opt);
      const ok = opt === question.sentence.answer;
      if (ok) {
        speakEnglish(question.sentence.fullSentence, {
          slow: save.speechSlow,
          priority: 'high',
        });
        resolvePlayerSuccess({
          wordId: question.targetWordId,
          skillKind: 'sentence',
          title: '句型詠唱成功！展開純防禦魔法護盾',
          detail: `${question.sentence.fullSentence}（${question.sentence.zh}）`,
        });
      } else {
        speakChinese(question.sentence.zh, { slow: true, priority: 'normal' });
        resolvePlayerMistake({
          wordId: question.targetWordId,
          skillKind: 'sentence',
          wrongOptionKey: opt,
          hintTitle: '這個單字放進句子不太通順喔！',
          hintDetail: '錯誤選項已變暗鎖定，對照中文句意再試一次剩下的單字吧！',
        });
      }
    }
  };

  // Spell Fireball: auto-locks 1 random unrevealed correct letter on wrong attempt without spoiling the full word!
  const handlePickTile = useCallback(
    (tile) => {
      if (!question || question.type !== 'spell' || isAnimating || battleEnd) return;
      if (disabledChoices.includes(tile.id)) return;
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
          speakEnglish(target.word, { slow: save.speechSlow, priority: 'high' });
          resolvePlayerSuccess({
            wordId: target.id,
            skillKind: 'spell',
            title: `拼字火球強勢命中！「${target.word}」`,
            detail: `${target.zh} — ${target.example}`,
          });
        } else {
          speakEnglish(target.word, { slow: true, priority: 'high' });
          resolvePlayerMistake({
            wordId: target.id,
            skillKind: 'spell',
            hintTitle: '字母順序差一點點！已自動幫你拼上一顆正確字母！',
            hintDetail: '仔細聽慢速發音，把剩下的空格補齊就能發射火球囉！',
            onRecoverState: () => {
              setSpellSlots((cur) => {
                // Keep previously locked slots, clear wrong manual picks, and auto-lock 1 random unrevealed slot!
                const cleaned = cur.map((s) => (s?.locked ? s : null));
                const openIndices = cleaned
                  .map((s, i) => (s === null ? i : -1))
                  .filter((i) => i >= 0);

                if (openIndices.length >= 2) {
                  const helpIdx = openIndices[Math.floor(Math.random() * openIndices.length)];
                  const neededCh = target.word[helpIdx];
                  const matchTile = question.tiles.find(
                    (t) =>
                      !t.isDecoy &&
                      t.ch === neededCh &&
                      !cleaned.some((s) => s?.id === t.id)
                  );
                  if (matchTile) {
                    cleaned[helpIdx] = { ...matchTile, locked: true };
                  }
                } else if (openIndices.length === 1) {
                  // Only 1 slot left (high-grade decoy tile picked): dim & lock out the decoy tile!
                  const decoy = question.tiles.find((t) => t.isDecoy);
                  if (decoy) {
                    setDisabledChoices((d) => (d.includes(decoy.id) ? d : [...d, decoy.id]));
                  }
                }
                return cleaned;
              });
            },
          });
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [question, isAnimating, battleEnd, spellSlots, disabledChoices, save.speechSlow]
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

  // Rainbow Ultimate Mode 1: Sentence Scramble
  const handlePickScrambleCard = (card) => {
    if (!question || question.type !== 'ult_scramble' || isAnimating || battleEnd) return;
    if (scrambleSlots.some((s) => s?.id === card.id)) return;
    const emptyIdx = scrambleSlots.findIndex((s) => s === null);
    if (emptyIdx === -1) return;
    playSfx('tap');
    speakEnglish(card.token.replace(/[.!?]/g, ''), { slow: false, priority: 'high' });
    const next = [...scrambleSlots];
    next[emptyIdx] = card;
    setScrambleSlots(next);

    if (next.every((s) => s !== null)) {
      const formed = next.map((s) => s.token).join(' ');
      if (formed === question.fullSentence) {
        speakEnglish(question.fullSentence, { slow: save.speechSlow, priority: 'high' });
        resolvePlayerSuccess({
          wordId: question.targetWordId,
          skillKind: 'ultimate',
          title: '彩虹句子魔法陣完成！發射終極光砲！',
          detail: `${question.fullSentence}（${question.zh}）`,
        });
      } else {
        speakChinese('詞語順序還差一點點喔！已為你保留兩格彩虹能量，下回合可再挑戰！', {
          slow: save.speechSlow,
          priority: 'normal',
        });
        resolvePlayerMistake({
          wordId: question.targetWordId,
          skillKind: 'ultimate',
          returnToSkillSelect: true,
          hintTitle: '終結技詠唱中斷（已保留 2/3 彩虹蓄力！）',
          hintDetail: `提示句意：「${question.zh}」，再蓄力 1 點即可重新發動終結技！`,
        });
      }
    }
  };

  const handleRemoveScrambleSlot = (idx) => {
    if (!scrambleSlots[idx] || scrambleSlots[idx].locked || isAnimating || battleEnd) return;
    playSfx('tap');
    const next = [...scrambleSlots];
    next[idx] = null;
    setScrambleSlots(next);
  };

  // Rainbow Ultimate Mode 2: Dual-Keyword Listening
  const handlePickDualWord = (opt) => {
    if (!question || question.type !== 'ult_dual_listen' || isAnimating || battleEnd) return;
    if (disabledChoices.includes(opt.id)) return;
    playSfx('tap');

    if (dualPickedIds.includes(opt.id)) {
      setDualPickedIds((prev) => prev.filter((id) => id !== opt.id));
      return;
    }

    const nextPicked = [...dualPickedIds, opt.id];
    setDualPickedIds(nextPicked);

    if (nextPicked.length === 2) {
      const targetSet = new Set(question.targetIds);
      const allCorrect = nextPicked.every((id) => targetSet.has(id));
      if (allCorrect) {
        speakEnglish(question.spokenSentence, { slow: save.speechSlow, priority: 'high' });
        resolvePlayerSuccess({
          wordId: question.targetWordId,
          skillKind: 'ultimate',
          title: '雙重關鍵字全數命中！彩虹終結技爆發！',
          detail: `${question.targets.map((w) => `${w.word} (${w.zh})`).join(' ＋ ')}`,
        });
      } else {
        speakEnglish(question.spokenSentence, { slow: true, priority: 'high' });
        resolvePlayerMistake({
          wordId: question.targetWordId,
          skillKind: 'ultimate',
          returnToSkillSelect: true,
          hintTitle: '終結技聽力差一個字（已保留 2/3 彩虹蓄力！）',
          hintDetail: '已慢速重播句子，再蓄力 1 點就能再次挑戰彩虹終結技喔！',
        });
      }
    }
  };

  // 5 Distinct Non-Healing Pet Abilities (Max 1 use per turn!)
  const handlePetHelper = () => {
    if (petUsedThisTurn || petCooldown > 0 || isAnimating || battleEnd) return;
    unlockAudio();
    playSfx('pet');
    setPetUsedThisTurn(true);
    setPetCooldown(BALANCE_CONFIG.pets.cooldownTurns);

    const cheer = activePet.cheers[0];
    speakChinese(cheer.zh, { slow: save.speechSlow, priority: 'normal' });

    const st = activePet.skillType;
    let popText = 'PARTNER!';
    let feedbackTitle = `${activePet.name} 發動「${activePet.skillName}」！`;
    let feedbackDetail = '';

    if (st === 'hint_lens') {
      // Pip: Magic Lens — eliminates wrong choices or locks correct letters (if still in choose_skill, auto-opens Listen with hint!)
      if (!question) {
        setRevealedSyllable(true);
        selectAndLoadQuestion('listen');
        feedbackDetail = '已為你開啟聽力斬並準備好音節透視提示！';
      } else if (question.type === 'spell') {
        const countToFill = petStage >= 3 ? 2 : 1;
        setSpellSlots((cur) => {
          const working = [...cur];
          let filled = 0;
          for (let i = 0; i < question.letters.length && filled < countToFill; i += 1) {
            if (!working[i] || working[i].ch !== question.letters[i]) {
              const needed = question.letters[i];
              const tile = question.tiles.find(
                (t) => !t.isDecoy && t.ch === needed && !working.some((s) => s?.id === t.id)
              );
              if (tile) {
                working[i] = { ...tile, locked: true };
                filled += 1;
              }
            }
          }
          return working;
        });
        setRevealedSyllable(true);
        feedbackDetail = `魔力透視鏡已幫你鎖定正確字母磚！`;
      } else if (question.type === 'listen' || question.type === 'category') {
        const maxRem = petStage >= 3 ? 2 : 1;
        const activeOpts = question.options.filter((o) => !disabledChoices.includes(o.id));
        const canRem = Math.max(0, Math.min(maxRem, activeOpts.length - 2));
        const wrongs = activeOpts.filter((o) => o.id !== question.target.id).slice(0, canRem);
        if (wrongs.length > 0) {
          setDisabledChoices((prev) => [...prev, ...wrongs.map((w) => w.id)]);
        }
        setRevealedSyllable(true);
        feedbackDetail = `已幫你戳破 ${wrongs.length || 1} 個錯誤干擾選項！`;
      } else if (question.type === 'sentence') {
        const maxRem = petStage >= 3 ? 2 : 1;
        const activeOpts = question.options.filter((c) => !disabledChoices.includes(c));
        const canRem = Math.max(0, Math.min(maxRem, activeOpts.length - 2));
        const wrongs = activeOpts.filter((c) => c !== question.sentence.answer).slice(0, canRem);
        if (wrongs.length > 0) {
          setDisabledChoices((prev) => [...prev, ...wrongs]);
        }
        feedbackDetail = `已幫你排除錯誤句型選項！`;
      } else if (question.type === 'ult_scramble') {
        const firstCard = question.cards.find((c) => c.origIdx === 0);
        if (firstCard) {
          setScrambleSlots((cur) => {
            const next = cur.map((s) => (s?.id === firstCard.id ? null : s));
            next[0] = { ...firstCard, locked: true };
            return next;
          });
        }
        feedbackDetail = '已幫你排好句子的第 1 個開頭單字！';
      } else if (question.type === 'ult_dual_listen') {
        const wrong = question.options.find(
          (o) => !question.targetIds.includes(o.id) && !disabledChoices.includes(o.id)
        );
        if (wrong) setDisabledChoices((prev) => [...prev, wrong.id]);
        feedbackDetail = '已幫你排除干擾單字卡！';
      }
      popText = 'HINT LENS!';
    } else if (st === 'mist_evade') {
      // Hooty: Forest Mist Cloak — 100% evasion on next 1-2 monster attacks!
      const gainEvade = petStage >= 3 ? 2 : 1;
      evadeRef.current += gainEvade;
      setEvadeCharges((e) => e + gainEvade);
      if (petStage >= 2) {
        setUltimateCharge((u) => Math.min(BALANCE_CONFIG.skills.ultimate.requiredCharge, u + 1));
      }
      popText = `MIST x${evadeRef.current}!`;
      feedbackDetail = `森林迷霧展開！接下來 ${gainEvade} 次怪物攻擊將 100% 揮空 MISS（不扣血、保連擊）！`;
    } else if (st === 'echo_amp') {
      // Puff: Twin Echo Amp — boosts next attack damage & grants Ultimate charge!
      const mult = BALANCE_CONFIG.pets.echoAmpMultByStage[petStage] || 1.45;
      const ultPlus = BALANCE_CONFIG.pets.echoAmpUltBonusByStage[petStage] || 1;
      echoAmpRef.current = mult;
      setEchoAmpMult(mult);
      setUltimateCharge((u) =>
        Math.min(BALANCE_CONFIG.skills.ultimate.requiredCharge, u + ultPlus)
      );
      popText = `AMP x${mult}!`;
      feedbackDetail = `星雲雙重回音就緒！下一次攻擊威力 x${mult}，並獲得 +${ultPlus} 格彩虹蓄力！`;
    } else if (st === 'reroll_armor_break') {
      // Ticky: Clockwork Reroll & Armor Break — rerolls current question into high-power unseen word + weakens monster!
      const vuln = BALANCE_CONFIG.pets.tickyVulnBonusByStage[petStage] || 0.2;
      enemyVulnRef.current = vuln;
      setEnemyVulnBonus(vuln);
      if (petStage >= 2) {
        enemyWeakRef.current = true;
        setEnemyWeakened(true);
      }
      if (activeSkill && activeSkill !== 'ultimate') {
        selectAndLoadQuestion(activeSkill, { preferUnseen: true });
        feedbackDetail = `已免費刷新為高威力新單字題，並使 ${enemy.name} 破甲易傷 +${Math.round(vuln * 100)}%！`;
      } else {
        feedbackDetail = `發條鐘聲敲暈了 ${enemy.name}！受到傷害 +${Math.round(vuln * 100)}%${
          petStage >= 2 ? ' 且下次攻擊減半' : ''
        }！`;
      }
      popText = `BREAK +${Math.round(vuln * 100)}%!`;
    } else if (st === 'star_shield_gold') {
      // Lumi: Starlight Shield & Treasure Dust — instant shield layers + bonus victory gold/berry!
      const addLayers = BALANCE_CONFIG.pets.lumiShieldByStage[petStage] || 1;
      const maxLayers = BALANCE_CONFIG.skills.sentence.maxShieldLayers;
      const nextS = Math.min(maxLayers, shieldRef.current + addLayers);
      shieldRef.current = nextS;
      setShieldCharges(nextS);

      const rawGold = BALANCE_CONFIG.pets.lumiGoldByStage[petStage] || 8;
      const addGold = Math.max(
        0,
        Math.min(rawGold, BALANCE_CONFIG.pets.lumiMaxGoldPerBattle - bonusGoldRef.current)
      );
      bonusGoldRef.current += addGold;
      setBossBonusGold(bonusGoldRef.current);

      let berryText = '';
      if (petStage >= 3 && !lumiBerryDroppedRef.current) {
        lumiBerryDroppedRef.current = true;
        bonusBerriesRef.current += 1;
        berryText = ' 與 +1 顆單字果實';
      }

      popText = `SHIELD +${nextS}!`;
      feedbackDetail = `星光聖盾展開至 +${nextS} 層！本場勝利額外獲得 +${addGold} 金幣${berryText}！`;
    }

    setFeedback({ ok: true, title: feedbackTitle, detail: feedbackDetail });
    animRef.current = {
      active: true,
      kind: 'pet',
      fxKey: 'rainbow',
      startMs: performance.now(),
      durationMs: save.reduceMotion ? 300 : 760,
      impactMs: 120,
      popText,
      popColor: '#fde047',
    };
  };

  // Keyboard shortcuts
  const keyHandlerRef = useRef(null);
  keyHandlerRef.current = (e) => {
    if (cutscene || isAnimating || battleEnd) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (turnPhase === 'choose_skill') {
      if (e.key === '1') selectAndLoadQuestion('listen');
      else if (e.key === '2') selectAndLoadQuestion('spell');
      else if (e.key === '3') selectAndLoadQuestion('sentence');
      else if (e.key === '4') selectAndLoadQuestion('category');
      else if (
        e.key === '5' &&
        ultimateCharge >= BALANCE_CONFIG.skills.ultimate.requiredCharge
      ) {
        selectAndLoadQuestion('ultimate');
      }
      return;
    }

    if (!question) return;
    if (question.type === 'spell') {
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
          (t) =>
            t.ch === ch &&
            !disabledChoices.includes(t.id) &&
            !spellSlots.some((s) => s?.id === t.id)
        );
        if (avail) handlePickTile(avail);
      }
      return;
    }

    if (/^[1-6]$/.test(e.key)) {
      const idx = Number(e.key) - 1;
      const opt = question.options?.[idx];
      if (!opt) return;
      if (question.type === 'ult_dual_listen') {
        handlePickDualWord(opt);
        return;
      }
      const optId = question.type === 'sentence' ? opt : opt.id;
      if (!disabledChoices.includes(optId)) {
        handleChoiceOption(opt);
      }
    } else if (e.key === 'r' || e.key === 'R') {
      if (question.target?.word) {
        speakEnglish(question.target.word, { slow: save.speechSlow, priority: 'high' });
      } else if (question.spokenSentence) {
        speakEnglish(question.spokenSentence, { slow: save.speechSlow, priority: 'high' });
      } else if (question.sentence?.zh) {
        speakChinese(question.sentence.zh, { slow: save.speechSlow });
      }
    }
  };

  useEffect(() => {
    const onKey = (e) => keyHandlerRef.current?.(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleBattleBgm = () => {
    unlockAudio();
    const next = !save.bgmEnabled;
    if (next) bgmPlayer.start();
    else bgmPlayer.stop();
    onUpdateSave({ bgmEnabled: next });
  };

  const handleCategoryHoverSpeak = (word) => {
    const now = performance.now();
    if (
      lastHoverSpeakRef.current.word === word &&
      now - lastHoverSpeakRef.current.ts < 450
    ) {
      return;
    }
    if (now - lastHoverSpeakRef.current.ts < 140) return;
    lastHoverSpeakRef.current = { word, ts: now };
    unlockAudio();
    speakEnglish(word, { slow: save.speechSlow, priority: 'high' });
  };

  const ultReady = ultimateCharge >= BALANCE_CONFIG.skills.ultimate.requiredCharge;

  return (
    <div className={`battle-shell ${save.reduceMotion ? 'reduce-motion' : ''}`}>
      {/* TOP BATTLE ARENA */}
      <section className="battle-arena pixel-panel">
        <div className="battle-top-hud">
          <div className="fighter-hud">
            <div className="fighter-name-line">
              <strong>{save.heroName}</strong>
              {shieldCharges > 0 && (
                <span className={`shield-pill tier-${shieldCharges}`}>
                  <PixelIcon name="shield" size={14} /> 護盾 +{shieldCharges}
                </span>
              )}
              {evadeCharges > 0 && (
                <span className="status-tag status-equipped">迷霧閃避 x{evadeCharges}</span>
              )}
              {echoAmpMult > 1 && (
                <span className="status-tag status-owned">回音 x{echoAmpMult}</span>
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
            <div className="fighter-stat-line">
              <span>HP {heroHp} / {maxHp}</span>
              <span className="combat-stat-chip">
                <PixelIcon name="sword" size={13} /> 攻擊 {heroAtk}
              </span>
              <span className="combat-stat-chip">
                <PixelIcon name="shield" size={13} /> 防禦 {heroDef}
              </span>
            </div>
          </div>

          <div className="combo-center">
            {combo > 0 && <span className="combo-pill">COMBO x{combo}</span>}
            <div className="ult-gauge-wrap" title={`彩虹終結技蓄力：${ultimateCharge} / 3`}>
              <PixelIcon name="rainbow" size={18} />
              <div className="pixel-bar ult-bar">
                <div
                  className="pixel-bar-fill bar-ult"
                  style={{
                    width: `${
                      (ultimateCharge / BALANCE_CONFIG.skills.ultimate.requiredCharge) * 100
                    }%`,
                  }}
                />
              </div>
              <small className="en-latin" style={{ fontWeight: 900 }}>
                {ultimateCharge}/3
              </small>
            </div>
          </div>

          <div className="fighter-hud fighter-enemy">
            <div className="fighter-name-line">
              {bossPhase2 && enemyHp > 0 && <span className="phase2-pill">⚡ 狂暴防線</span>}
              {enemyVulnBonus > 0 && (
                <span className="status-tag">破甲 +{Math.round(enemyVulnBonus * 100)}%</span>
              )}
              <strong>{enemy.name}</strong>
            </div>
            <div className="pixel-bar hp-bar-track">
              <div
                className="pixel-bar-trail"
                style={{ width: `${Math.max(0, Math.min(100, (enemyTrailHp / enemyMaxHp) * 100))}%` }}
              />
              <div
                className="pixel-bar-fill bar-enemy"
                style={{ width: `${Math.max(0, Math.min(100, (enemyHp / enemyMaxHp) * 100))}%` }}
              />
            </div>
            <div className="fighter-stat-line fighter-stat-right">
              <span className="combat-stat-chip">攻擊 {enemy.atk}</span>
              <span>HP {enemyHp} / {enemyMaxHp}</span>
            </div>
          </div>
        </div>

        {/* Fixed-aspect battle stage: monster quip overlaid inside canvas top-right so Ch.2 never shrinks! */}
        <div className="battle-stage-view">
          <canvas
            ref={canvasRef}
            width={BATTLE_W}
            height={BATTLE_H}
            className="battle-bg-canvas pixel-art"
            aria-label={`${enemy.name} 像素戰鬥舞台`}
          />
          {monsterQuip && !battleEnd && (
            <div className="monster-quip-overlay">
              <PixelIcon name="sparkle" size={14} />
              <span>{enemy.name}：「{monsterQuip}」</span>
            </div>
          )}
        </div>
      </section>

      {/* BOTTOM COMMAND & QUESTION DECK */}
      {!battleEnd ? (
        <section className="battle-deck pixel-panel">
          {/* Top Utility & Partner Bar — uniform button heights & clean baseline alignment */}
          <div className="battle-toolbar-row">
            <div className="battle-toolbar-left">
              {turnPhase === 'answer' && activeSkill && (
                <span className="active-skill-locked-pill">
                  <PixelIcon
                    name={
                      activeSkill === 'ultimate'
                        ? 'rainbow'
                        : SKILL_CARDS.find((s) => s.id === activeSkill)?.icon || 'sword'
                    }
                    size={16}
                  />
                  <span>
                    本回合招式：
                    {activeSkill === 'ultimate'
                      ? '彩虹終結技'
                      : SKILL_CARDS.find((s) => s.id === activeSkill)?.label}
                  </span>
                </span>
              )}

              <button
                type="button"
                disabled={petUsedThisTurn || petCooldown > 0 || isAnimating}
                className="pixel-btn pixel-btn-xs pixel-btn-gold"
                onClick={handlePetHelper}
                title={`${activePet.name} — ${activePet.skillName}：${activePet.skillDesc}`}
              >
                <PixelIcon name="sparkle" size={16} />
                <span>
                  {petUsedThisTurn
                    ? '本回合已支援'
                    : petCooldown > 0
                      ? `夥伴冷卻 (${petCooldown})`
                      : `${activePet.name.split(' ')[0]}：${activePet.skillName}`}
                </span>
              </button>
            </div>

            <div className="battle-toolbar-right">
              <button
                type="button"
                aria-pressed={Boolean(save.zhuyinEnabled)}
                className={`pixel-btn pixel-btn-xs ${save.zhuyinEnabled ? 'pixel-btn-gold' : ''}`}
                onClick={() => {
                  playSfx('tap');
                  onUpdateSave({ zhuyinEnabled: !save.zhuyinEnabled });
                }}
              >
                <span>{save.zhuyinEnabled ? '注音開' : '注音'}</span>
              </button>

              <button
                type="button"
                aria-pressed={Boolean(save.bgmEnabled)}
                className={`pixel-btn pixel-btn-xs ${save.bgmEnabled ? 'pixel-btn-primary' : ''}`}
                onClick={toggleBattleBgm}
                aria-label={save.bgmEnabled ? '關閉背景音樂' : '開啟背景音樂'}
              >
                <PixelIcon name={save.bgmEnabled ? 'music' : 'musicOff'} size={16} />
              </button>

              <button
                type="button"
                aria-pressed={Boolean(save.reduceMotion)}
                className={`pixel-btn pixel-btn-xs ${save.reduceMotion ? 'pixel-btn-secondary' : ''}`}
                onClick={() => onUpdateSave({ reduceMotion: !save.reduceMotion })}
              >
                <span>{save.reduceMotion ? '快節奏' : '全動畫'}</span>
              </button>

              <button
                type="button"
                disabled={isAnimating}
                className="pixel-btn pixel-btn-xs pixel-btn-ghost"
                onClick={() => {
                  playSfx('tap');
                  onUpdateSave({
                    hp: Math.max(15, heroHp),
                    currentCombo: 0,
                  });
                  onFinish();
                }}
              >
                <span>撤退回地圖</span>
              </button>
            </div>
          </div>

          {/* PHASE 1: CHOOSE SKILL FIRST (Prevents cherry-picking easy questions!) */}
          {turnPhase === 'choose_skill' ? (
            <div className="skill-select-stage">
              <p className="question-prompt">
                請先選擇這回合要施展的招式（選定招式後才會揭曉考題喔！）：
              </p>

              <div className="skill-cards-grid">
                {SKILL_CARDS.map((sk, i) => (
                  <button
                    key={sk.id}
                    type="button"
                    disabled={isAnimating}
                    className="skill-pick-card pixel-subpanel"
                    onClick={() => {
                      unlockAudio();
                      playSfx('tap');
                      selectAndLoadQuestion(sk.id);
                    }}
                  >
                    <div className="skill-pick-head">
                      <PixelIcon name={sk.icon} size={22} />
                      <strong>
                        {i + 1}. {sk.label}
                      </strong>
                    </div>
                    <small>{sk.sub}</small>
                  </button>
                ))}

                {ultReady && (
                  <button
                    type="button"
                    disabled={isAnimating}
                    className="skill-pick-card skill-pick-ult pixel-btn-rainbow"
                    onClick={() => {
                      unlockAudio();
                      playSfx('ultimate');
                      selectAndLoadQuestion('ultimate');
                    }}
                  >
                    <div className="skill-pick-head">
                      <PixelIcon name="rainbow" size={22} />
                      <strong>5. 彩虹終結技！</strong>
                    </div>
                    <small>蓄力全滿・挑戰進階英文大招造成 2.35x 光砲傷害！</small>
                  </button>
                )}
              </div>
            </div>
          ) : (
            question && (
              <div className="question-stage">
                <div className="question-header-row">
                  <div className="question-prompt-wrap">
                    <p className="question-prompt">{question.promptZh}</p>
                    {question.target && (question.type === 'listen' || question.type === 'spell') && (
                      <span className="word-power-badge">
                        {
                          calcWordMasteryFactor(
                            save.wordMastery?.[question.target.id] || 0,
                            sessionWordSeenRef.current?.[question.target.id] || 0
                          ).label || '標準威力 x1.0'
                        }
                      </span>
                    )}
                  </div>

                  <div className="audio-replay-row">
                    {(question.type === 'listen' || question.type === 'spell') && (
                      <>
                        <button
                          type="button"
                          className="pixel-btn pixel-btn-xs pixel-btn-secondary"
                          onClick={() => {
                            unlockAudio();
                            speakEnglish(question.target.word, { slow: false, priority: 'high' });
                          }}
                        >
                          <PixelIcon name="speaker" size={16} />
                          <span>重播單字</span>
                        </button>
                        <button
                          type="button"
                          className="pixel-btn pixel-btn-xs"
                          onClick={() => {
                            unlockAudio();
                            speakEnglish(question.target.word, { slow: true, priority: 'high' });
                          }}
                        >
                          <PixelIcon name="turtle" size={16} />
                          <span>慢速</span>
                        </button>
                      </>
                    )}

                    {question.type === 'sentence' && (
                      <>
                        <button
                          type="button"
                          className="pixel-btn pixel-btn-xs pixel-btn-secondary"
                          onClick={() => {
                            unlockAudio();
                            speakEnglish(
                              question.sentence.prompt.replace('___', 'hmm'),
                              { slow: save.speechSlow, priority: 'high' }
                            );
                          }}
                        >
                          <PixelIcon name="speaker" size={16} />
                          <span>聽英文題目</span>
                        </button>
                        <button
                          type="button"
                          className="pixel-btn pixel-btn-xs"
                          onClick={() => {
                            unlockAudio();
                            speakChinese(question.sentence.zh, {
                              slow: save.speechSlow,
                              priority: 'normal',
                            });
                          }}
                        >
                          <PixelIcon name="book" size={16} />
                          <span>唸中文句意</span>
                        </button>
                      </>
                    )}

                    {question.type === 'category' && (
                      <button
                        type="button"
                        className="pixel-btn pixel-btn-xs pixel-btn-secondary"
                        onClick={() => {
                          unlockAudio();
                          speakChinese(question.promptZh, {
                            slow: save.speechSlow,
                            priority: 'normal',
                          });
                        }}
                      >
                        <PixelIcon name="speaker" size={16} />
                        <span>唸題目要求</span>
                      </button>
                    )}

                    {question.type === 'ult_scramble' && (
                      <button
                        type="button"
                        className="pixel-btn pixel-btn-xs pixel-btn-secondary"
                        onClick={() => {
                          unlockAudio();
                          speakEnglish(question.fullSentence, { slow: true, priority: 'high' });
                        }}
                      >
                        <PixelIcon name="speaker" size={16} />
                        <span>聽句子發音提示</span>
                      </button>
                    )}

                    {question.type === 'ult_dual_listen' && (
                      <button
                        type="button"
                        className="pixel-btn pixel-btn-xs pixel-btn-secondary"
                        onClick={() => {
                          unlockAudio();
                          speakEnglish(question.spokenSentence, {
                            slow: save.speechSlow,
                            priority: 'high',
                          });
                        }}
                      >
                        <PixelIcon name="speaker" size={16} />
                        <span>重播完整英文句</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Listen & Category Cards (Category speaks automatically on Hover — no extra button row!) */}
                {(question.type === 'listen' || question.type === 'category') && (
                  <div className="battle-options-grid">
                    {question.options.map((opt, idx) => {
                      const isOff = disabledChoices.includes(opt.id);
                      const isPicked = pickedChoiceKey === opt.id;
                      const showCategoryZhAfterWin =
                        question.type === 'category' && (Boolean(feedback?.ok) || revealedSyllable);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={isOff || isAnimating}
                          className={`choice-card pixel-subpanel ${isOff ? 'is-dimmed' : ''} ${
                            isPicked ? 'is-picked' : ''
                          }`}
                          onMouseEnter={() => {
                            if (question.type === 'category' && !isOff && !isAnimating) {
                              handleCategoryHoverSpeak(opt.word);
                            }
                          }}
                          onFocus={() => {
                            if (question.type === 'category' && !isOff && !isAnimating) {
                              handleCategoryHoverSpeak(opt.word);
                            }
                          }}
                          onClick={() => handleChoiceOption(opt)}
                        >
                          <PixelWordIcon wordId={opt.id} size={42} alt={opt.word} />
                          <strong className={question.type === 'category' ? 'en-latin' : ''}>
                            {idx + 1}. {question.type === 'category' ? opt.word : opt.zh}
                          </strong>
                          {showCategoryZhAfterWin && <small>{opt.zh}</small>}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Spell Fireball */}
                {question.type === 'spell' && (
                  <div className="spell-arena">
                    <div className="spell-clue-row">
                      <div className="word-pixel-frame">
                        <PixelWordIcon wordId={question.target.id} size={48} alt={question.target.zh} />
                      </div>
                      <div>
                        <strong className="spell-zh">{question.target.zh}</strong>
                        <p className="spell-hint-line">
                          音節線索：
                          <span className="en-latin">
                            {revealedSyllable || save.difficulty === 'low'
                              ? question.target.syllables.replace(/[a-z]/g, (c, i) => (i === 0 ? c : '*'))
                              : question.target.syllables.replace(/[a-z]/g, '*')}
                          </span>
                          （共 {question.target.word.length} 個字母）
                        </p>
                      </div>
                    </div>

                    <div className="spell-slots-row">
                      {spellSlots.map((slot, idx) => (
                        <button
                          key={idx}
                          type="button"
                          disabled={isAnimating || slot?.locked}
                          aria-label={`第 ${idx + 1} 格字母：${slot ? slot.ch.toUpperCase() : '空白'}`}
                          onClick={() => handleRemoveSlot(idx)}
                          className={`letter-slot ${slot ? 'is-filled' : ''} ${
                            slot?.locked ? 'is-locked' : ''
                          }`}
                        >
                          {slot ? slot.ch.toUpperCase() : '_'}
                        </button>
                      ))}
                    </div>

                    <div className="spell-tiles-row">
                      {question.tiles.map((tile) => {
                        const used = spellSlots.some((s) => s?.id === tile.id);
                        const isOff = disabledChoices.includes(tile.id);
                        return (
                          <button
                            key={tile.id}
                            type="button"
                            disabled={used || isOff || isAnimating}
                            className={`letter-tile pixel-btn ${
                              used || isOff ? 'is-used is-dimmed' : 'pixel-btn-gold'
                            }`}
                            onClick={() => handlePickTile(tile)}
                          >
                            {tile.ch.toUpperCase()}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Sentence Shield */}
                {question.type === 'sentence' && (
                  <div className="sentence-arena">
                    <div className="sentence-card pixel-subpanel">
                      <p className="sentence-en">{question.sentence.prompt}</p>
                      <p className="sentence-zh">{question.sentence.zh}</p>
                    </div>
                    <div className="sentence-choices-row">
                      {question.options.map((choice, idx) => {
                        const isOff = disabledChoices.includes(choice);
                        const isPicked = pickedChoiceKey === choice;
                        return (
                          <button
                            key={choice}
                            type="button"
                            disabled={isOff || isAnimating}
                            className={`pixel-btn pixel-btn-md en-latin ${
                              isOff ? 'is-dimmed' : 'pixel-btn-secondary'
                            } ${isPicked ? 'is-picked' : ''}`}
                            onClick={() => handleChoiceOption(choice)}
                          >
                            {idx + 1}. {choice}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Rainbow Ultimate Mode 1: Sentence Scramble */}
                {question.type === 'ult_scramble' && (
                  <div className="spell-arena">
                    <div className="sentence-card pixel-subpanel" style={{ width: '100%' }}>
                      <p className="sentence-zh" style={{ margin: 0, fontWeight: 900 }}>
                        目標句意：{question.zh}
                      </p>
                    </div>
                    <div className="spell-slots-row">
                      {scrambleSlots.map((slot, idx) => (
                        <button
                          key={idx}
                          type="button"
                          disabled={isAnimating || slot?.locked}
                          onClick={() => handleRemoveScrambleSlot(idx)}
                          className={`pixel-btn pixel-btn-sm en-latin ${
                            slot ? 'pixel-btn-primary' : 'pixel-btn-ghost'
                          }`}
                        >
                          {slot ? slot.token : `第 ${idx + 1} 字`}
                        </button>
                      ))}
                    </div>
                    <div className="spell-tiles-row">
                      {question.cards.map((card) => {
                        const used = scrambleSlots.some((s) => s?.id === card.id);
                        return (
                          <button
                            key={card.id}
                            type="button"
                            disabled={used || isAnimating}
                            className={`pixel-btn pixel-btn-sm en-latin ${
                              used ? 'is-dimmed' : 'pixel-btn-gold'
                            }`}
                            onClick={() => handlePickScrambleCard(card)}
                          >
                            {card.token}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Rainbow Ultimate Mode 2: Dual-Keyword Listening */}
                {question.type === 'ult_dual_listen' && (
                  <div className="battle-options-grid">
                    {question.options.map((opt, idx) => {
                      const isOff = disabledChoices.includes(opt.id);
                      const isPicked = dualPickedIds.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={isOff || isAnimating}
                          className={`choice-card pixel-subpanel ${isOff ? 'is-dimmed' : ''} ${
                            isPicked ? 'is-picked' : ''
                          }`}
                          onClick={() => handlePickDualWord(opt)}
                        >
                          <PixelWordIcon wordId={opt.id} size={36} alt={opt.word} />
                          <strong className="en-latin">
                            {idx + 1}. {opt.word}
                          </strong>
                          <small>{opt.zh}</small>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )
          )}

          {feedback && (
            <div
              className={`battle-feedback ${feedback.ok ? 'is-ok' : 'is-wrong'}`}
              role="status"
              aria-live="polite"
            >
              <PixelIcon name={feedback.ok ? 'check' : 'hint'} size={20} />
              <div>
                <strong>{feedback.title}</strong>
                <p>{feedback.detail}</p>
              </div>
            </div>
          )}
        </section>
      ) : battleEnd === 'victory' ? (
        <section className="battle-result-card pixel-panel" role="status">
          <div className="result-head">
            <PixelIcon name="trophy" size={40} />
            <div>
              <h2>戰鬥勝利！{enemy.name} 已化為金光淨化升空！</h2>
              <p>
                你用英文單字的力量守護了 {chapter.name}！（目前連擊：COMBO x{combo}）
              </p>
            </div>
          </div>

          {victoryRewards && (
            <div className="reward-pills-row">
              <span className="res-pill">
                <PixelIcon name="coin" size={20} /> +{victoryRewards.goldEarned} 金幣
              </span>
              <span className="res-pill">
                <PixelIcon name="berry" size={20} /> +{victoryRewards.berriesEarned} 果實
              </span>
              <span className="res-pill">
                <PixelIcon name="star" size={20} /> +{victoryRewards.xpEarned} XP
              </span>
              {bossBonusGold > 0 && (
                <span className="status-tag status-equipped">
                  Lumi 星塵聚寶 +{bossBonusGold} G
                </span>
              )}
              {victoryRewards.droppedEggPet && (
                <span className="status-tag status-equipped">
                  驚喜掉落神祕精靈蛋：「{victoryRewards.droppedEggPet.name}」！快回精靈溫室看看！
                </span>
              )}
              {victoryRewards.extraGoldRefund > 0 && (
                <span className="status-tag status-equipped">
                  已孵蛋守護禮包：退還 +{victoryRewards.extraGoldRefund} G 並獲 +{victoryRewards.bonusPetXp} 精靈 XP！
                </span>
              )}
              {victoryRewards.leveledUp && (
                <span className="status-tag status-equipped">
                  勇者升級至 Lv.{victoryRewards.newLevel}（生命／攻擊／防禦提升並回滿血！）
                </span>
              )}
              {victoryRewards.unlockedNextChapter && (
                <span className="status-tag status-equipped">
                  前方石門已開啟傳送漩渦：可前往「{victoryRewards.unlockedNextChapter}」！
                </span>
              )}
              {victoryRewards.unlockedPet && (
                <span className="status-tag status-equipped">
                  成功孵化夥伴：{victoryRewards.unlockedPet.name}！
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            className="pixel-btn pixel-btn-lg pixel-btn-primary"
            onClick={onFinish}
          >
            <PixelIcon name="map" size={22} />
            <span>返回冒險地圖</span>
          </button>
        </section>
      ) : (
        <section className="battle-result-card pixel-panel" role="status">
          <div className="result-head">
            <PixelIcon name="heart" size={40} />
            <div>
              <h2>勇者已回到休憩小屋補滿體力！</h2>
              <p>別擔心，金幣與收集到的單字都完整保留，準備好隨時再出發！</p>
            </div>
          </div>
          <button
            type="button"
            className="pixel-btn pixel-btn-lg pixel-btn-primary"
            onClick={onFinish}
          >
            <PixelIcon name="home" size={22} />
            <span>從村莊小屋重新出發</span>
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
