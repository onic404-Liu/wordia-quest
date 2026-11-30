import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTERS } from '../data/curriculum.js';
import { PETS, getHeroBonusStats, getPetStage } from '../data/itemsAndPets.js';
import {
  PixelIcon,
  PixelWordIcon,
  useAssetManifest,
} from '../art/spriteLoader.js';
import { playSfx, speakChinese, speakEnglish } from '../utils/audio.js';
import {
  genCategoryQuestion,
  genListenQuestion,
  genSentenceQuestion,
  genSpellQuestion,
} from '../utils/questionGen.js';
import { xpForNextLevel } from '../utils/storage.js';

const BATTLE_W = 360;
const BATTLE_H = 132;
const ROAD_TOP_Y = 104;
const BATTLE_FOOT_Y = 119;
const ANIM_IMPACT_MS = 950;
const ANIM_TOTAL_MS = 1700;

export default function BattleScreen({ enemy, save, onUpdateSave, onFinish }) {
  const manifest = useAssetManifest();
  const canvasRef = useRef(null);
  const timersRef = useRef([]);

  const chapter = useMemo(
    () => CHAPTERS.find((c) => c.id === save.currentChapter) || CHAPTERS[0],
    [save.currentChapter]
  );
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
  const [ultimateCharge, setUltimateCharge] = useState(0); // 0..3
  const [petCooldown, setPetCooldown] = useState(0);
  const [activeSkill, setActiveSkill] = useState('listen');
  const [question, setQuestion] = useState(null);
  const [spellSlots, setSpellSlots] = useState([]);
  const [disabledChoices, setDisabledChoices] = useState([]);
  const [spellBoost, setSpellBoost] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [feedback, setFeedback] = useState(null); // { ok, title, detail }
  const [battleEnd, setBattleEnd] = useState(null); // 'victory' | 'defeat' | null
  const [victoryRewards, setVictoryRewards] = useState(null);

  const activeSkillRef = useRef('listen');
  const wrongWordsRef = useRef(save.wrongWords);
  wrongWordsRef.current = save.wrongWords;

  // Staged canvas animation state
  const animRef = useRef({
    active: false,
    kind: 'idle', // 'player' | 'enemy' | 'heal' | 'ultimate' | 'pet'
    fxFrame: 1, // 0 slash, 1 fireball, 2 shield, 3 heal, 4 rainbow, 5 heart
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

  useEffect(() => {
    return () => {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, []);

  // Sync ghost-trail HP bar slightly after real HP bar drops
  useEffect(() => {
    const t = setTimeout(() => setEnemyTrailHp(enemyHp), 420);
    return () => clearTimeout(t);
  }, [enemyHp]);

  useEffect(() => {
    const t = setTimeout(() => setHeroTrailHp(heroHp), 420);
    return () => clearTimeout(t);
  }, [heroHp]);

  // Unified 360x132 Pixel Battle Canvas Render Loop (Backdrop + Grounded Sprites + Projectiles + Impacts)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !manifest?._images) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    let rafId = 0;

    const drawShadow = (cx, y, w) => {
      ctx.fillStyle = 'rgba(43, 27, 36, 0.42)';
      ctx.fillRect(Math.floor(cx - w / 2), y - 2, w, 4);
    };

    const drawPixelTextBadge = (cx, cy, text, bgColor) => {
      ctx.font = 'bold 10px monospace';
      const tw = Math.max(26, ctx.measureText(text).width + 10);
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

    const render = (now) => {
      const t = save.reduceMotion ? 0 : now / 1000;
      const anim = animRef.current;
      let elapsed = 0;
      if (anim.active) {
        elapsed = now - anim.startMs;
        if (elapsed >= anim.durationMs) {
          anim.active = false;
        }
      }

      // 1. Chapter Pixel Backdrop & Ground Road
      ctx.clearRect(0, 0, BATTLE_W, BATTLE_H);
      const bg = manifest._images[chapter.bgPath];
      if (bg) {
        ctx.drawImage(bg, 140, 26, 360, 162, 0, 0, BATTLE_W, ROAD_TOP_Y);
      }
      ctx.fillStyle = '#2b1b24';
      ctx.fillRect(0, ROAD_TOP_Y - 2, BATTLE_W, 2);
      ctx.fillStyle = chapter.grassColor;
      ctx.fillRect(0, ROAD_TOP_Y - 5, BATTLE_W, 3);
      ctx.fillStyle = chapter.roadColor;
      ctx.fillRect(0, ROAD_TOP_Y, BATTLE_W, BATTLE_H - ROAD_TOP_Y);

      // Road cobblestones
      for (let x = 14; x < BATTLE_W; x += 38) {
        ctx.fillStyle = 'rgba(255, 248, 235, 0.2)';
        ctx.fillRect(x, BATTLE_FOOT_Y + 3, 12, 3);
        ctx.fillStyle = 'rgba(43, 27, 36, 0.14)';
        ctx.fillRect(x + 18, BATTLE_FOOT_Y + 7, 9, 2);
      }

      // Determine animation phases
      const isCast = anim.active && elapsed < 420;
      const isFly = anim.active && elapsed >= 380 && elapsed <= anim.impactMs;
      const isImpact = anim.active && elapsed >= anim.impactMs;
      const impactElapsed = isImpact ? elapsed - anim.impactMs : 0;

      // Hero pose & offset
      let heroPoseKey = battleEnd === 'victory' ? 'happy' : 'idle';
      let heroDx = 0;
      let heroDy = 0;
      if (anim.active && (anim.kind === 'player' || anim.kind === 'ultimate' || anim.kind === 'heal')) {
        if (elapsed < 500) {
          heroPoseKey = 'attack';
          heroDx = Math.round(Math.sin((elapsed / 500) * Math.PI) * 14);
        }
      } else if (anim.active && anim.kind === 'enemy' && isImpact) {
        heroPoseKey = 'hurt';
        if (!save.reduceMotion && impactElapsed < 420) {
          heroDx = Math.round(Math.sin(impactElapsed * 0.06) * 5) - 3;
        }
      }

      // Enemy pose & offset
      let enemyPoseKey = 'idle';
      let enemyDx = 0;
      if (anim.active && anim.kind === 'enemy' && elapsed < 500) {
        enemyPoseKey = 'attack';
        enemyDx = -Math.round(Math.sin((elapsed / 500) * Math.PI) * 14);
      } else if (anim.active && (anim.kind === 'player' || anim.kind === 'ultimate') && isImpact) {
        enemyPoseKey = 'hurt';
        if (!save.reduceMotion && impactElapsed < 480) {
          enemyDx = Math.round(Math.sin(impactElapsed * 0.06) * 6) + 3;
        }
      }

      // 2. Pet Sprite (grounded at BATTLE_FOOT_Y)
      const petX = 52;
      const petInfo = manifest.pets[activePet.id];
      const petImg = petInfo ? manifest._images[petInfo[`s${petStage}`]] : null;
      if (petImg) {
        const pFr = save.reduceMotion ? 0 : Math.floor(t * 5) % 4;
        const hopY = save.reduceMotion ? 0 : Math.round(Math.abs(Math.sin(t * 3.5)) * -2);
        drawShadow(petX, BATTLE_FOOT_Y, 16);
        ctx.drawImage(petImg, pFr * 24, 0, 24, 24, petX - 12, BATTLE_FOOT_Y - 20 + hopY, 24, 24);
      }

      // 3. Hero Sprite (grounded at BATTLE_FOOT_Y)
      const heroX = 96 + heroDx;
      const heroFrames = manifest.hero.poses[heroPoseKey] || [0, 1, 2, 3];
      let heroFr = heroFrames[0];
      if (!save.reduceMotion) {
        heroFr =
          heroPoseKey === 'attack'
            ? heroFrames[Math.min(heroFrames.length - 1, Math.floor((elapsed / 420) * heroFrames.length))]
            : heroFrames[Math.floor(t * (heroPoseKey === 'happy' ? 6 : 4)) % heroFrames.length];
      }
      drawShadow(heroX, BATTLE_FOOT_Y, 22);
      const layers = [
        manifest.hero.body,
        manifest.hero.layers[save.equipped?.style],
        manifest.hero.layers[save.equipped?.outfit],
        manifest.hero.layers[save.equipped?.hat],
        manifest.hero.layers[save.equipped?.weapon],
      ];
      for (const src of layers) {
        const lImg = src ? manifest._images[src] : null;
        if (lImg) {
          ctx.drawImage(lImg, heroFr * 32, 0, 32, 32, heroX - 16, BATTLE_FOOT_Y - 27 + heroDy, 32, 32);
        }
      }

      // 4. Monster / Boss Sprite (grounded at BATTLE_FOOT_Y)
      const enemyX = 266 + enemyDx;
      const mInfo = manifest.monsters[enemy.spriteId];
      const mImg = mInfo ? manifest._images[mInfo.sheet] : null;
      if (mImg) {
        const fw = mInfo.frameW || (enemy.isBoss ? 48 : 32);
        const fh = mInfo.frameH || (enemy.isBoss ? 48 : 32);
        const footRow = enemy.isBoss ? 43 : 27;
        const mFrames = mInfo.poses[enemyPoseKey] || [0, 1, 2, 3];
        const mFr = save.reduceMotion
          ? mFrames[0]
          : mFrames[Math.floor(t * (enemyPoseKey === 'idle' ? 4 : 8)) % mFrames.length];
        drawShadow(enemyX, BATTLE_FOOT_Y, enemy.isBoss ? 36 : 24);
        if (enemyHp > 0 || (anim.active && anim.kind !== 'idle')) {
          ctx.drawImage(
            mImg,
            mFr * fw,
            0,
            fw,
            fh,
            Math.floor(enemyX - fw / 2),
            BATTLE_FOOT_Y - footRow,
            fw,
            fh
          );
        }
      }

      // 5. Cast Glow, Flying Pixel Projectile & Impact Explosion FX
      const fxImg = manifest._images[manifest.props.fx.sheet];
      if (anim.active) {
        if (isCast && (anim.kind === 'player' || anim.kind === 'ultimate')) {
          // Weapon charge pixels
          const pulse = Math.floor(elapsed / 90) % 2;
          ctx.fillStyle = anim.kind === 'ultimate' ? '#ffd24c' : '#ff923e';
          ctx.fillRect(heroX + 12, BATTLE_FOOT_Y - 19 - pulse, 5, 5);
          ctx.fillStyle = '#fff8eb';
          ctx.fillRect(heroX + 13, BATTLE_FOOT_Y - 18 - pulse, 3, 3);
        }

        if (isFly && anim.kind !== 'heal' && anim.kind !== 'pet') {
          const p = Math.max(0, Math.min(1, (elapsed - 380) / (anim.impactMs - 380)));
          const fromHero = anim.kind !== 'enemy';
          const startX = fromHero ? 114 : 248;
          const endX = fromHero ? 256 : 102;
          const curX = Math.floor(startX + (endX - startX) * p);
          const arcY = Math.floor(BATTLE_FOOT_Y - 18 - Math.sin(p * Math.PI) * 18);

          // Ember / magic trail behind projectile
          const trailCols =
            anim.kind === 'enemy'
              ? ['#a670e8', '#ee5656']
              : anim.kind === 'ultimate'
                ? ['#ee5656', '#ffd24c', '#4ea8de']
                : anim.fxFrame === 1
                  ? ['#ee5656', '#ff923e', '#ffd24c']
                  : ['#b0e4ff', '#ffd24c'];
          for (let tr = 1; tr <= 4; tr += 1) {
            const tp = Math.max(0, p - tr * 0.06);
            const tx = Math.floor(startX + (endX - startX) * tp);
            const ty = Math.floor(BATTLE_FOOT_Y - 18 - Math.sin(tp * Math.PI) * 18);
            ctx.fillStyle = trailCols[tr % trailCols.length];
            ctx.fillRect(tx - 2, ty - 2 + (tr % 2) * 2, 5 - tr, 5 - tr);
          }

          if (fxImg) {
            const cell = anim.kind === 'enemy' ? 1 : anim.fxFrame;
            ctx.drawImage(fxImg, cell * 32, 0, 32, 32, curX - 16, arcY - 16, 32, 32);
          }
        }

        if (anim.kind === 'heal' && fxImg && elapsed < 1200) {
          const lift = Math.floor((elapsed / 1200) * 16);
          ctx.drawImage(fxImg, 3 * 32, 0, 32, 32, heroX - 16, BATTLE_FOOT_Y - 34 - lift, 32, 32);
          ctx.fillStyle = '#a8ea84';
          ctx.fillRect(heroX - 10, BATTLE_FOOT_Y - 22 - lift, 3, 3);
          ctx.fillRect(heroX + 8, BATTLE_FOOT_Y - 26 - lift, 3, 3);
        }

        if (isImpact) {
          const targetX = anim.kind === 'enemy' ? heroX : anim.kind === 'heal' || anim.kind === 'pet' ? heroX : enemyX;
          const targetY = BATTLE_FOOT_Y - 18;
          // Expanding pixel explosion sparks during first 450ms after hit
          if (impactElapsed < 480) {
            const sp = impactElapsed / 480;
            const rad = 6 + sp * 18;
            if (fxImg && impactElapsed < 280) {
              ctx.drawImage(fxImg, anim.fxFrame * 32, 0, 32, 32, targetX - 16, targetY - 16, 32, 32);
            }
            const sparkCols = anim.kind === 'enemy' ? ['#ee5656', '#a670e8'] : ['#ffd24c', '#ff923e', '#fff8eb'];
            for (let k = 0; k < 8; k += 1) {
              const ang = (k / 8) * Math.PI * 2;
              const sx = Math.floor(targetX + Math.cos(ang) * rad);
              const sy = Math.floor(targetY + Math.sin(ang) * rad);
              ctx.fillStyle = sparkCols[k % sparkCols.length];
              ctx.fillRect(sx - 2, sy - 2, 4, 4);
            }
          }

          // Floating pixel damage / heal popup
          if (anim.popText) {
            const rise = Math.min(22, Math.floor((impactElapsed / 650) * 20));
            drawPixelTextBadge(targetX, targetY - 18 - rise, anim.popText, anim.popColor);
          }
        }
      }

      if (!save.reduceMotion || anim.active) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [manifest, chapter, activePet.id, petStage, save.equipped, save.reduceMotion, enemy.spriteId, enemy.isBoss, enemyHp, battleEnd, isAnimating]);

  const loadQuestion = useCallback(
    (skillType) => {
      activeSkillRef.current = skillType;
      setActiveSkill(skillType);
      setDisabledChoices([]);
      setFeedback(null);
      setSpellBoost(false);
      let q;
      if (skillType === 'listen') {
        q = genListenQuestion(chapter.id, save.difficulty, wrongWordsRef.current);
        speakEnglish(q.target.word, { slow: save.speechSlow });
      } else if (skillType === 'spell') {
        q = genSpellQuestion(chapter.id, save.difficulty, wrongWordsRef.current);
        const initSlots = q.letters.map((_, idx) =>
          idx === q.prefilledIndex ? { id: `pre-${idx}`, ch: q.letters[idx], locked: true } : null
        );
        setSpellSlots(initSlots);
        speakEnglish(q.target.word, { slow: save.speechSlow });
      } else if (skillType === 'sentence') {
        q = genSentenceQuestion(chapter.id, save.difficulty);
      } else {
        q = genCategoryQuestion(chapter.id, save.difficulty);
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
    const prevMastery = save.wordMastery?.[wordId] || 0;
    const nextMastery = isCorrect ? prevMastery + 1 : prevMastery;
    const nextCollected =
      isCorrect && !save.collectedWords.includes(wordId)
        ? [...save.collectedWords, wordId]
        : save.collectedWords;
    const nextWrong = isCorrect
      ? save.wrongWords.filter((id) => id !== wordId)
      : save.wrongWords.includes(wordId)
        ? save.wrongWords
        : [...save.wrongWords, wordId];

    onUpdateSave({
      collectedWords: nextCollected,
      wrongWords: nextWrong,
      wordMastery: { ...save.wordMastery, [wordId]: nextMastery },
      stats: {
        ...save.stats,
        totalCorrect: save.stats.totalCorrect + (isCorrect ? 1 : 0),
        totalWrong: save.stats.totalWrong + (isCorrect ? 0 : 1),
      },
    });
  };

  const handleVictory = (finalHp) => {
    playSfx('victory');
    speakChinese(`太厲害了！打敗${enemy.name}了！`, { slow: save.speechSlow });
    const goldEarned = enemy.gold + bonuses.goldBonus;
    const xpEarned = enemy.xp;
    const berriesEarned = enemy.berries;

    let newLevel = save.level;
    let newXp = save.xp + xpEarned;
    while (newXp >= xpForNextLevel(newLevel)) {
      newXp -= xpForNextLevel(newLevel);
      newLevel += 1;
    }

    const defeatedNodes = save.defeatedNodes.includes(enemy.id)
      ? save.defeatedNodes
      : [...save.defeatedNodes, enemy.id];

    const unlockedChapters = [...save.unlockedChapters];
    let unlockedNextChapter = null;
    let unlockedPet = null;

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
      }
    }

    const nextPets = { ...save.pets };
    if (unlockedPet) {
      nextPets[unlockedPet.id] = { unlocked: true, xp: 0, affection: 1 };
    }
    if (nextPets[activePet.id]?.unlocked) {
      nextPets[activePet.id] = {
        ...nextPets[activePet.id],
        xp: (nextPets[activePet.id].xp || 0) + 6,
      };
    }

    onUpdateSave({
      hp: Math.max(20, finalHp),
      gold: save.gold + goldEarned,
      berries: save.berries + berriesEarned,
      level: newLevel,
      xp: newXp,
      defeatedNodes,
      unlockedChapters,
      pets: nextPets,
      stats: { ...save.stats, battlesWon: save.stats.battlesWon + 1 },
    });

    setVictoryRewards({
      goldEarned,
      xpEarned,
      berriesEarned,
      leveledUp: newLevel > save.level,
      newLevel,
      unlockedNextChapter,
      unlockedPet,
    });
    setBattleEnd('victory');
  };

  const triggerTurnOutcome = ({ ok, wordId, skillKind, title, detail }) => {
    if (battleEnd || isAnimating) return;
    recordWordResult(wordId, ok);
    setIsAnimating(true);

    if (ok) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setUltimateCharge((c) => Math.min(3, c + 1));
      if (petCooldown > 0) setPetCooldown((c) => c - 1);

      const dmg = Math.round(
        (heroAtk + (skillKind === 'spell' ? 10 : 4) + (spellBoost ? 8 : 0)) *
          (1 + (nextCombo - 1) * 0.15)
      );
      const isHeal = skillKind === 'category';
      const healAmt = 26;
      const nextEnemyHp = isHeal ? enemyHp : Math.max(0, enemyHp - dmg);
      const nextHeroHp = isHeal ? Math.min(maxHp, heroHp + healAmt) : heroHp;

      const fxFrame =
        skillKind === 'spell' ? 1 : skillKind === 'sentence' ? 2 : skillKind === 'category' ? 3 : 0;

      // Cast SFX immediately at t=0
      playSfx('tap');
      setFeedback({ ok: true, title, detail });

      animRef.current = {
        active: true,
        kind: isHeal ? 'heal' : 'player',
        fxFrame,
        startMs: performance.now(),
        durationMs: ANIM_TOTAL_MS,
        impactMs: ANIM_IMPACT_MS,
        popText: isHeal ? `+${healAmt} HP` : `-${dmg}!`,
        popColor: isHeal ? '#a8ea84' : '#ffd24c',
      };

      // Impact & HP Bar Drain right when projectile lands (950ms)
      scheduleTimer(() => {
        if (isHeal) {
          playSfx('heal');
          setHeroHp(nextHeroHp);
        } else {
          playSfx(skillKind === 'spell' ? 'crit' : 'hit');
          setEnemyHp(nextEnemyHp);
        }
      }, ANIM_IMPACT_MS);

      // End of 1.7s choreography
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
      if (petCooldown > 0) setPetCooldown((c) => c - 1);
      const taken = Math.max(5, Math.round(enemy.atk * 0.75));
      const nextHeroHp = Math.max(0, heroHp - taken);
      setFeedback({ ok: false, title, detail });

      animRef.current = {
        active: true,
        kind: 'enemy',
        fxFrame: 1,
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
  const handlePickTile = (tile) => {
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
  };

  const handleRemoveSlot = (idx) => {
    if (!spellSlots[idx] || spellSlots[idx].locked || isAnimating || battleEnd) return;
    playSfx('tap');
    const next = [...spellSlots];
    next[idx] = null;
    setSpellSlots(next);
  };

  // Optional physical keyboard support for Spell Fireball
  useEffect(() => {
    if (!question || question.type !== 'spell' || isAnimating || battleEnd) return;
    const onKey = (e) => {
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
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Pet Helper Skill
  const handlePetHelper = () => {
    if (petCooldown > 0 || !question || isAnimating || battleEnd) return;
    playSfx('pet');
    setPetCooldown(2);
    const cheer = activePet.cheers[0];
    speakChinese(cheer.zh, { slow: save.speechSlow });

    if (question.type === 'spell') {
      const emptyIdx = spellSlots.findIndex((s) => s === null);
      if (emptyIdx !== -1) {
        const neededCh = question.letters[emptyIdx];
        const matchTile = question.tiles.find(
          (t) => t.ch === neededCh && !spellSlots.some((s) => s?.id === t.id)
        );
        if (matchTile) {
          setSpellBoost(true);
          handlePickTile(matchTile);
          return;
        }
      }
    }

    if (question.type === 'listen' || question.type === 'category') {
      const wrong = question.options.filter(
        (o) => o.id !== question.target.id && !disabledChoices.includes(o.id)
      );
      if (wrong.length > 0) {
        setDisabledChoices((prev) => [...prev, wrong[0].id]);
      }
    } else if (question.type === 'sentence') {
      const wrong = question.options.filter(
        (c) => c !== question.sentence.answer && !disabledChoices.includes(c)
      );
      if (wrong.length > 0) {
        setDisabledChoices((prev) => [...prev, wrong[0]]);
      }
    }

    const heal = 14 + petStage * 4;
    setHeroHp((h) => Math.min(maxHp, h + heal));
    animRef.current = {
      active: true,
      kind: 'pet',
      fxFrame: 5,
      startMs: performance.now(),
      durationMs: 1100,
      impactMs: 120,
      popText: `+${heal} HP`,
      popColor: '#a8ea84',
    };
  };

  // Limit Break Ultimate (1.7s Rainbow Finisher)
  const handleUltimate = () => {
    if (ultimateCharge < 3 || isAnimating || battleEnd) return;
    setIsAnimating(true);
    setUltimateCharge(0);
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
      fxFrame: 4,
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

        <div className="battle-stage-view">
          <canvas
            ref={canvasRef}
            width={BATTLE_W}
            height={BATTLE_H}
            className="battle-bg-canvas pixel-art"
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
                      onClick={() => speakEnglish(question.target.word, { slow: false })}
                    >
                      <PixelIcon name="speaker" size={18} />
                      <span>重播發音</span>
                    </button>
                    <button
                      type="button"
                      className="pixel-btn pixel-btn-sm"
                      onClick={() => speakEnglish(question.target.word, { slow: true })}
                    >
                      <PixelIcon name="turtle" size={18} />
                      <span>慢速</span>
                    </button>
                  </div>
                )}
              </div>

              {/* LISTEN OR CATEGORY CHOICES */}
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

              {/* SPELL FIREBALL */}
              {question.type === 'spell' && (
                <div className="spell-arena">
                  <div className="spell-clue-row">
                    <div className="word-pixel-frame">
                      <PixelWordIcon wordId={question.target.id} size={56} alt={question.target.zh} />
                    </div>
                    <div>
                      <strong className="spell-zh">{question.target.zh}</strong>
                      <p className="spell-hint-line">
                        音節線索：{question.target.syllables.replace(/[a-z]/g, (c, i) => (i === 0 ? c : '*'))}（共 {question.target.word.length} 個字母）
                      </p>
                    </div>
                  </div>

                  <div className="spell-slots-row">
                    {spellSlots.map((slot, idx) => (
                      <button
                        key={idx}
                        type="button"
                        disabled={isAnimating}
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

              {/* SENTENCE SHIELD */}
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
                <div className={`battle-feedback ${feedback.ok ? 'is-ok' : 'is-wrong'}`}>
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
        <section className="battle-result-card pixel-panel">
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
              {victoryRewards.leveledUp && (
                <span className="status-tag status-equipped">勇者升級至 Lv.{victoryRewards.newLevel}！</span>
              )}
              {victoryRewards.unlockedNextChapter && (
                <span className="status-tag status-equipped">解鎖新章節：{victoryRewards.unlockedNextChapter}！</span>
              )}
              {victoryRewards.unlockedPet && (
                <span className="status-tag status-equipped">獲得精靈蛋：{victoryRewards.unlockedPet.name}！</span>
              )}
            </div>
          )}

          <button type="button" className="pixel-btn pixel-btn-lg pixel-btn-primary" onClick={onFinish}>
            <PixelIcon name="map" size={22} />
            <span>返回冒險地圖</span>
          </button>
        </section>
      ) : (
        <section className="battle-result-card pixel-panel">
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
    </div>
  );
}
