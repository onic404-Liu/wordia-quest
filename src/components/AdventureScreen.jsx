import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BALANCE_CONFIG } from '../data/balanceConfig.js';
import { CHAPTERS, WORDS } from '../data/curriculum.js';
import { CHAPTER_STORIES, EPILOGUE_SCRIPT, PROLOGUE_SCRIPT } from '../data/storyData.js';
import { PETS, getHeroCombatStats, getPetStage } from '../data/itemsAndPets.js';
import {
  HeroSpriteCanvas,
  NpcSpriteCanvas,
  PixelIcon,
  PixelWordIcon,
  useAssetManifest,
} from '../art/spriteLoader.js';
import {
  bgmPlayer,
  playSfx,
  setSfxMuted,
  speakChinese,
  speakEnglish,
  unlockAudio,
} from '../utils/audio.js';
import { genListenQuestion } from '../utils/questionGen.js';
import { xpForNextLevel } from '../utils/storage.js';
import { createChapterWeather, drawChapterWeather } from '../utils/weatherParticles.js';
import StoryDialog from './StoryDialog.jsx';
import StoryCutsceneModal from './StoryCutsceneModal.jsx';
import InteriorScene from './InteriorScene.jsx';
import { WardrobePanel } from './WardrobeModal.jsx';
import { PetPanel, feedPetOneBerry } from './PetModal.jsx';
import WordBookModal from './WordBookModal.jsx';
import AchievementModal from './AchievementModal.jsx';
import MinigameModal from './MinigameModal.jsx';
import AccountSwitchModal from './AccountSwitchModal.jsx';

const LANE_WIDTH = 1800;
const CANVAS_W = 480;
const CANVAS_H = 224;
const ROAD_Y = 189;
const FOOT_Y = 206;

// Interactive Backdrop Easter Egg Hotspots (chapter-specific parallax-locked 640x224 backdrop coords)
const SCENERY_HOTSPOTS_BY_CHAPTER = {
  orchard: [
    { id: 'orch_win', kind: 'window', bgX: 118, bgY: 84, w: 34, h: 32, word: 'window', zh: '窗戶小貓打招呼！' },
    { id: 'orch_bush', kind: 'bush', bgX: 220, bgY: 168, w: 42, h: 28, word: 'squirrel', zh: '草叢跳出小松鼠！' },
    { id: 'orch_tree', kind: 'far_tree', bgX: 230, bgY: 88, w: 46, h: 52, word: 'bird', zh: '遠方大樹飛出小鳥！' },
    { id: 'orch_apple1', kind: 'apple_tree', bgX: 465, bgY: 85, w: 64, h: 66, word: 'apple', zh: '搖落一顆紅蘋果！' },
    { id: 'orch_apple2', kind: 'apple_tree', bgX: 575, bgY: 75, w: 64, h: 66, word: 'fruit', zh: '樹上掉下香甜果實！' },
  ],
  forest: [
    { id: 'for_mush', kind: 'bush', bgX: 60, bgY: 162, w: 48, h: 34, word: 'mushroom', zh: '蘑菇旁跳出小松鼠！' },
    { id: 'for_pine1', kind: 'far_tree', bgX: 115, bgY: 88, w: 58, h: 72, word: 'bird', zh: '松樹搖晃飛出小鳥！' },
    { id: 'for_bridge', kind: 'bush', bgX: 265, bgY: 162, w: 54, h: 32, word: 'squirrel', zh: '石橋旁探出小松鼠！' },
    { id: 'for_pine2', kind: 'far_tree', bgX: 415, bgY: 86, w: 58, h: 72, word: 'owl', zh: '森林樹梢飛出小鳥！' },
    { id: 'for_house', kind: 'window', bgX: 500, bgY: 64, w: 42, h: 38, word: 'tree', zh: '樹屋裡有小貓打招呼！' },
  ],
  academy: [
    { id: 'acad_win', kind: 'window', bgX: 100, bgY: 72, w: 36, h: 42, word: 'window', zh: '鐘樓彩繪窗亮起來了！' },
    { id: 'acad_flower', kind: 'bush', bgX: 215, bgY: 164, w: 48, h: 32, word: 'rabbit', zh: '花圃跳出毛茸茸小夥伴！' },
    { id: 'acad_lamp', kind: 'far_tree', bgX: 315, bgY: 110, w: 44, h: 50, word: 'star', zh: '路燈旁飛過小鳥與星光！' },
    { id: 'acad_garden', kind: 'bush', bgX: 475, bgY: 158, w: 52, h: 34, word: 'bird', zh: '庭園草叢跳出驚喜！' },
  ],
  town: [
    { id: 'town_win1', kind: 'window', bgX: 64, bgY: 132, w: 40, h: 36, word: 'window', zh: '麵包坊窗戶打開了！' },
    { id: 'town_hedge', kind: 'bush', bgX: 200, bgY: 174, w: 48, h: 28, word: 'squirrel', zh: '圍牆花叢跳出小松鼠！' },
    { id: 'town_clock', kind: 'far_tree', bgX: 418, bgY: 84, w: 54, h: 54, word: 'clock', zh: '鐘樓報時飛出小鳥！' },
    { id: 'town_win2', kind: 'window', bgX: 585, bgY: 128, w: 40, h: 36, word: 'star', zh: '街角窗戶亮起溫暖燈光！' },
  ],
  castle: [
    { id: 'cast_moon', kind: 'far_tree', bgX: 168, bgY: 26, w: 56, h: 44, word: 'moon', zh: '彎月閃耀星光！' },
    { id: 'cast_pine', kind: 'bush', bgX: 85, bgY: 145, w: 54, h: 36, word: 'owl', zh: '夜色松林跳出小夥伴！' },
    { id: 'cast_win1', kind: 'window', bgX: 368, bgY: 110, w: 32, h: 34, word: 'star', zh: '城堡窗格閃耀金光！' },
    { id: 'cast_win2', kind: 'window', bgX: 490, bgY: 110, w: 32, h: 34, word: 'window', zh: '城堡窗戶探出小貓！' },
  ],
};

export default function AdventureScreen({
  save,
  activeSlotId,
  accountsMeta,
  onUpdateSave,
  onSwitchSlot,
  onResetSlot,
  onStartBattle,
  onReturnTitle,
}) {
  const manifest = useAssetManifest();
  const canvasRef = useRef(null);

  const initialChapter = save.currentChapter || 'orchard';
  const initialX = save.chapterPositions?.[initialChapter] ?? 250;
  const heroXRef = useRef(initialX);
  const petXRef = useRef(Math.max(55, initialX - 44));
  const facingRef = useRef(1);
  const walkTargetRef = useRef(null);
  const pendingInteractRef = useRef(null);
  const keysRef = useRef({ left: false, right: false });
  const lastStepSfxRef = useRef(0);
  const chestSubmittingRef = useRef(false);

  // Interactive background easter egg animations (zero React state churn!)
  const sceneryFxRef = useRef({
    windowOpenUntil: {},
    treeShakeUntil: {},
    fallingApples: [], // { x, y, vy, born, landedY, text }
    critters: [], // { kind: 'squirrel' | 'bird', x, y, vx, vy, born, text }
    rewardCooldownUntil: {},
  });

  // Super Mario Portal Warp state: null | { phase: 'entering' | 'emerging', startMs, nextChap }
  const [portalWarp, setPortalWarp] = useState(null);
  const portalWarpRef = useRef(null);
  portalWarpRef.current = portalWarp;

  const [modal, setModal] = useState(null); // 'map' | 'wordbook' | 'achievements' | 'minigame' | 'accounts' | 'settings'
  const [interiorType, setInteriorType] = useState(null); // null | 'rest' | 'wardrobe' | 'pets'
  const [wardrobeTab, setWardrobeTab] = useState('hat');
  const [previewEquipped, setPreviewEquipped] = useState(save.equipped);
  const [selectedPetId, setSelectedPetId] = useState(save.activePetId || 'pip');
  const [npcDialog, setNpcDialog] = useState(null);
  const [restBanner, setRestBanner] = useState(null);
  const [chestQuiz, setChestQuiz] = useState(null);
  const [chestFeedback, setChestFeedback] = useState('');
  const [disabledChestIds, setDisabledChestIds] = useState([]);
  const [nearPrompt, setNearPrompt] = useState(null);
  const [cutscene, setCutscene] = useState(null);

  const chapter = useMemo(
    () => CHAPTERS.find((c) => c.id === save.currentChapter) || CHAPTERS[0],
    [save.currentChapter]
  );
  const chapIdx = CHAPTERS.findIndex((c) => c.id === chapter.id);
  const nextChapter =
    chapIdx >= 0 && chapIdx + 1 < CHAPTERS.length ? CHAPTERS[chapIdx + 1] : CHAPTERS[0];
  const bossDefeated = save.defeatedNodes.includes(chapter.boss.id);
  const weatherRef = useRef(createChapterWeather(chapter.id, LANE_WIDTH));

  const combatStats = getHeroCombatStats(save);
  const maxHp = combatStats.maxHp;
  const nextXp = xpForNextLevel(save.level);
  const unclaimedAchCount = Math.max(
    0,
    (save.achievements?.unlocked?.length || 0) - (save.achievements?.claimed?.length || 0)
  );

  const saveRef = useRef(save);
  saveRef.current = save;
  const chapterPositionsRef = useRef(save.chapterPositions || {});
  chapterPositionsRef.current = save.chapterPositions || {};
  // Note: npcDialog NO LONGER permanently traps player if they press walk!
  const blockedRef = useRef(false);
  blockedRef.current = Boolean(modal || interiorType || chestQuiz || cutscene || portalWarp);

  useEffect(() => {
    setPreviewEquipped(save.equipped);
  }, [save.equipped]);

  useEffect(() => {
    setSfxMuted(save.sfxMuted);
  }, [save.sfxMuted]);

  useEffect(() => {
    if (save.bgmEnabled) bgmPlayer.start();
  }, [save.bgmEnabled]);

  const clearMovementAndPending = useCallback(() => {
    keysRef.current.left = false;
    keysRef.current.right = false;
    walkTargetRef.current = null;
    pendingInteractRef.current = null;
  }, []);

  // Enter/exit interior cleanly — NEVER leave stale pendingInteractRef or NPC dialog open!
  const openInterior = useCallback(
    (kind) => {
      clearMovementAndPending();
      setNpcDialog(null);
      setRestBanner(null);
      setInteriorType(kind);
    },
    [clearMovementAndPending]
  );

  const closeInterior = useCallback(() => {
    clearMovementAndPending();
    setNpcDialog(null);
    setInteriorType(null);
  }, [clearMovementAndPending]);

  useEffect(() => {
    if (modal || interiorType || chestQuiz || cutscene || portalWarp) {
      clearMovementAndPending();
    }
  }, [modal, interiorType, chestQuiz, cutscene, portalWarp, clearMovementAndPending]);

  useEffect(() => {
    window.addEventListener('blur', clearMovementAndPending);
    return () => window.removeEventListener('blur', clearMovementAndPending);
  }, [clearMovementAndPending]);

  // Rebuild weather pool & restore saved hero position + trigger story cutscenes on chapter change
  useEffect(() => {
    weatherRef.current = createChapterWeather(chapter.id, LANE_WIDTH);
    const savedX = chapterPositionsRef.current?.[chapter.id] ?? (chapter.order > 1 ? 120 : 250);
    heroXRef.current = savedX;
    petXRef.current = Math.max(55, savedX - 44);
    clearMovementAndPending();
    setNpcDialog(null);
    setRestBanner(null);
    setChestQuiz(null);
    setInteriorType(null);

    const seen = saveRef.current.seenStories || [];
    const chapStory = CHAPTER_STORIES[chapter.id];
    if (!seen.includes('prologue')) {
      setCutscene({ title: '序章：失聲的 Wordia 王國', pages: PROLOGUE_SCRIPT, seenId: 'prologue' });
    } else if (chapStory?.intro && !seen.includes(`intro_${chapter.id}`)) {
      setCutscene({
        title: `Ch.${chapter.order} ${chapter.name}`,
        pages: chapStory.intro,
        seenId: `intro_${chapter.id}`,
      });
    }
  }, [chapter.id, chapter.name, chapter.order, clearMovementAndPending]);

  const persistCurrentPosition = useCallback(() => {
    const curX = Math.round(heroXRef.current);
    onUpdateSave((prev) => ({
      chapterPositions: { ...(prev.chapterPositions || {}), [chapter.id]: curX },
    }));
  }, [chapter.id, onUpdateSave]);

  // Trigger Mario-style Spin-Shrink -> Vortex -> Unspin Emerge Portal Transition!
  const startMarioPortalTransition = useCallback(
    (targetChap) => {
      if (portalWarpRef.current) return;
      clearMovementAndPending();
      setNpcDialog(null);
      setRestBanner(null);
      playSfx('ultimate');
      speakChinese(`啟動星光傳送門！前往${targetChap.name}！`, {
        slow: saveRef.current.speechSlow,
        priority: 'normal',
      });

      const portalCenter = chapter.boss.x + 40;
      heroXRef.current = portalCenter;
      petXRef.current = portalCenter - 22;

      if (saveRef.current.reduceMotion) {
        onUpdateSave((prev) => ({
          currentChapter: targetChap.id,
          chapterPositions: { ...(prev.chapterPositions || {}), [targetChap.id]: 116 },
        }));
        return;
      }

      const phaseDur = 860;
      setPortalWarp({ phase: 'entering', startMs: performance.now(), targetChap });

      setTimeout(() => {
        onUpdateSave((prev) => ({
          currentChapter: targetChap.id,
          chapterPositions: { ...(prev.chapterPositions || {}), [targetChap.id]: 116 },
        }));
        heroXRef.current = 116;
        petXRef.current = 78;
        facingRef.current = 1;
        playSfx('evolve');
        setPortalWarp({ phase: 'emerging', startMs: performance.now(), targetChap });

        setTimeout(() => {
          setPortalWarp(null);
        }, phaseDur);
      }, phaseDur);
    },
    [chapter.boss.x, clearMovementAndPending, onUpdateSave]
  );

  // Build interactive world nodes for current chapter (includes Post-Boss Swirling Portal!)
  const nodes = useMemo(() => {
    const talkedSet = new Set(save.talkedNpcs || []);
    const list = [
      { kind: 'rest', id: `${chapter.id}_rest`, label: chapter.restBuilding.name, x: chapter.restBuilding.x },
      {
        kind: 'npc',
        id: chapter.npc.id,
        label: chapter.npc.name,
        x: chapter.npc.x,
        talked: talkedSet.has(chapter.npc.id),
      },
      { kind: 'shop', id: `${chapter.id}_shop`, label: chapter.shopStall.name, x: chapter.shopStall.x },
      {
        kind: 'chest',
        id: chapter.chest.id,
        label: save.openedChests.includes(chapter.chest.id) ? '空寶箱' : '單字寶箱',
        x: chapter.chest.x,
        opened: save.openedChests.includes(chapter.chest.id),
      },
      ...chapter.monsters.map((m) => ({
        kind: 'monster',
        id: m.id,
        label: m.name,
        x: m.x,
        enemy: m,
        defeated: save.defeatedNodes.includes(m.id),
      })),
      {
        kind: 'boss',
        id: chapter.boss.id,
        label: chapter.boss.name,
        x: chapter.boss.x,
        enemy: chapter.boss,
        defeated: bossDefeated,
      },
    ];

    if (bossDefeated) {
      list.push({
        kind: 'portal',
        id: `${chapter.id}_portal`,
        label: `傳送前往 Ch.${nextChapter.order} ${nextChapter.name}`,
        x: chapter.boss.x + 40,
        targetChapter: nextChapter,
      });
    }
    return list;
  }, [chapter, nextChapter, bossDefeated, save.openedChests, save.defeatedNodes, save.talkedNpcs]);

  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;

  const triggerNodeInteraction = useCallback(
    (node) => {
      if (!node || portalWarpRef.current) return;
      unlockAudio();
      if (node.kind === 'rest') {
        playSfx('tap');
        openInterior('rest');
      } else if (node.kind === 'npc') {
        playSfx('tap');
        const chapStory = CHAPTER_STORIES[chapter.id];
        const gradeKey = saveRef.current.difficulty === 'low' ? 'low' : 'high';
        const isCleared = saveRef.current.defeatedNodes.includes(chapter.boss.id);
        let linesZh = chapter.npc.linesZh;
        if (isCleared && chapStory?.npcPostBoss?.[gradeKey]) {
          linesZh = chapStory.npcPostBoss[gradeKey];
        } else if (chapStory?.npcByGrade?.[gradeKey]) {
          linesZh = chapStory.npcByGrade[gradeKey];
        }
        if (chapter.id === 'castle' && isCleared && EPILOGUE_SCRIPT?.revisitEasterEgg) {
          const egg = EPILOGUE_SCRIPT.revisitEasterEgg;
          linesZh = [...linesZh, `${egg.speakerName}：${egg[gradeKey]}`];
        }
        const cleaned = linesZh.map((l) => l.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, '$1'));
        speakChinese(cleaned.join(' '), { slow: saveRef.current.speechSlow });
        onUpdateSave((prev) => ({
          talkedNpcs: (prev.talkedNpcs || []).includes(chapter.npc.id)
            ? prev.talkedNpcs
            : [...(prev.talkedNpcs || []), chapter.npc.id],
        }));
        setNpcDialog({
          ...chapter.npc,
          linesZh: cleaned,
        });
      } else if (node.kind === 'shop') {
        playSfx('tap');
        openInterior('wardrobe');
      } else if (node.kind === 'chest') {
        if (node.opened) {
          playSfx('tap');
          setRestBanner({
            title: '空空如也的木寶箱',
            zh: '這個寶箱裡的金幣與單字果實已經被你收進背包囉！',
          });
          return;
        }
        playSfx('tap');
        chestSubmittingRef.current = false;
        const q = genListenQuestion(
          chapter.id,
          saveRef.current.difficulty,
          saveRef.current.wrongWords,
          [],
          {
            collectedWords: saveRef.current.collectedWords,
            wordMastery: saveRef.current.wordMastery,
          }
        );
        speakEnglish(q.target.word, { slow: saveRef.current.speechSlow, priority: 'high' });
        setChestFeedback('');
        setDisabledChestIds([]);
        setChestQuiz({ q, chest: chapter.chest });
      } else if (node.kind === 'portal') {
        startMarioPortalTransition(node.targetChapter);
      } else if (node.kind === 'monster' || node.kind === 'boss') {
        if (node.defeated) return;
        if (node.kind === 'boss' && !saveRef.current.freeExploreAll) {
          const clearedCount = chapter.monsters.filter((m) =>
            saveRef.current.defeatedNodes.includes(m.id)
          ).length;
          if (clearedCount < chapter.monsters.length) {
            playSfx('wrong');
            const gateMsg = `魔王大門還被封印著！請先幫忙淨化前方的 ${chapter.monsters.length} 隻迷糊小怪（目前已淨化 ${clearedCount}/${chapter.monsters.length}），就能挑戰 ${node.label} 囉！`;
            speakChinese(gateMsg, { slow: saveRef.current.speechSlow });
            setRestBanner({ title: '魔王封印提示', zh: gateMsg });
            return;
          }
        }
        playSfx('hit');
        persistCurrentPosition();
        onStartBattle(node.enemy);
      }
    },
    [chapter, onStartBattle, onUpdateSave, openInterior, persistCurrentPosition, startMarioPortalTransition]
  );

  const triggerNodeRef = useRef(triggerNodeInteraction);
  triggerNodeRef.current = triggerNodeInteraction;

  // Keyboard movement — pressing Left/Right automatically dismisses centered NPC bubble so Hero NEVER gets stuck!
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && (npcDialog || restBanner)) {
        setNpcDialog(null);
        setRestBanner(null);
        return;
      }
      if (blockedRef.current) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        if (npcDialog) setNpcDialog(null);
        keysRef.current.left = true;
        walkTargetRef.current = null;
        pendingInteractRef.current = null;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        if (npcDialog) setNpcDialog(null);
        keysRef.current.right = true;
        walkTargetRef.current = null;
        pendingInteractRef.current = null;
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (npcDialog) {
          e.preventDefault();
          setNpcDialog(null);
          return;
        }
        if (nearPrompt) {
          e.preventDefault();
          triggerNodeRef.current(nearPrompt);
        }
      }
    };
    const onKeyUp = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [nearPrompt, npcDialog, restBanner]);

  const canvasPausedByOverlay = Boolean(modal || interiorType || chestQuiz || cutscene);

  // Main 16-bit Pixel World Render & Movement Loop (480x224)
  useEffect(() => {
    if (interiorType) return undefined;
    const canvas = canvasRef.current;
    if (!canvas || !manifest?._images) return undefined;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    let rafId = 0;
    let lastTs = performance.now();

    const drawPortalSwirl = (cx, cy, t, rm) => {
      ctx.save();
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, '#a855f7');
      grad.addColorStop(0.72, '#38bdf8');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 17, 25, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 6; i += 1) {
        const ang = (rm ? 0 : t * 4.2) + (i * Math.PI) / 3;
        const rx = 10 + (i % 2) * 4;
        const ry = 16 + (i % 2) * 5;
        const px = Math.round(cx + Math.cos(ang) * rx);
        const py = Math.round(cy + Math.sin(ang) * ry);
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#f472b6';
        ctx.fillRect(px - 2, py - 2, 3, 3);
      }
      ctx.restore();
    };

    const frameLoop = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const curSave = saveRef.current;
      const t = curSave.reduceMotion ? 0 : now / 1000;
      const curNodes = nodesRef.current;
      const warp = portalWarpRef.current;

      let moving = false;
      const speed = 160;
      if (!blockedRef.current) {
        if (keysRef.current.left) {
          heroXRef.current = Math.max(55, heroXRef.current - speed * dt);
          facingRef.current = -1;
          moving = true;
        } else if (keysRef.current.right) {
          heroXRef.current = Math.min(LANE_WIDTH - 65, heroXRef.current + speed * dt);
          facingRef.current = 1;
          moving = true;
        } else if (walkTargetRef.current !== null) {
          const diff = walkTargetRef.current - heroXRef.current;
          if (Math.abs(diff) <= 6) {
            heroXRef.current = walkTargetRef.current;
            walkTargetRef.current = null;
            if (pendingInteractRef.current) {
              const targetNode = pendingInteractRef.current;
              pendingInteractRef.current = null;
              triggerNodeRef.current(targetNode);
            }
          } else {
            facingRef.current = diff > 0 ? 1 : -1;
            heroXRef.current += Math.sign(diff) * speed * dt;
            moving = true;
          }
        }
      }

      if (moving && now - lastStepSfxRef.current > 240) {
        lastStepSfxRef.current = now;
        playSfx('step');
      }

      const desiredPetX = heroXRef.current - facingRef.current * 44;
      const followAlpha = 1 - Math.exp(-6.5 * dt);
      petXRef.current += (desiredPetX - petXRef.current) * followAlpha;

      let nearest = null;
      let minDist = 64;
      for (const nd of curNodes) {
        if ((nd.kind === 'monster' || nd.kind === 'boss') && nd.defeated) continue;
        const d = Math.abs(heroXRef.current - nd.x);
        if (d < minDist) {
          minDist = d;
          nearest = nd;
        }
      }
      setNearPrompt((prev) =>
        prev?.id === nearest?.id && prev?.opened === nearest?.opened && prev?.defeated === nearest?.defeated
          ? prev
          : nearest
      );

      const camX = Math.max(0, Math.min(LANE_WIDTH - CANVAS_W, heroXRef.current - CANVAS_W / 2));

      // --- LAYER 0 & 1: Parallax Pixel Backdrop ---
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      const bgImg = manifest._images[chapter.bgPath];
      const bgMaxScroll = bgImg ? Math.max(0, bgImg.width - CANVAS_W) : 160;
      const bgOffset = Math.floor((camX / (LANE_WIDTH - CANVAS_W)) * bgMaxScroll);
      if (bgImg) {
        ctx.drawImage(bgImg, bgOffset, 0, CANVAS_W, CANVAS_H, 0, 0, CANVAS_W, CANVAS_H);
      }

      // --- LAYER 1.5: Interactive Scenery Easter Eggs (Transient active FX only — ZERO static overlays!) ---
      const sfx = sceneryFxRef.current;
      const chapterHotspots = SCENERY_HOTSPOTS_BY_CHAPTER[chapter.id] || [];
      for (const sp of chapterHotspots) {
        const sx = Math.floor(sp.bgX - bgOffset);
        if (sx < -60 || sx > CANVAS_W + 60) continue;

        if (sp.kind === 'window' && (sfx.windowOpenUntil[sp.id] || 0) > now) {
          // Glowing open window + cute orange pixel cat peeking out only when clicked!
          const wy = sp.bgY - 9;
          ctx.fillStyle = '#2b1b24';
          ctx.fillRect(sx - 11, wy - 2, 22, 22);
          ctx.fillStyle = '#ffd648';
          ctx.fillRect(sx - 9, wy, 18, 18);
          ctx.fillStyle = '#e08222';
          ctx.fillRect(sx - 4, wy + 8, 8, 8);
          ctx.fillRect(sx - 4, wy + 5, 2, 3);
          ctx.fillRect(sx + 2, wy + 5, 2, 3);
          ctx.fillStyle = '#2b1b24';
          ctx.fillRect(sx - 2, wy + 10, 1, 2);
          ctx.fillRect(sx + 1, wy + 10, 1, 2);
        }

        const shakeRem = Math.max(0, (sfx.treeShakeUntil[sp.id] || 0) - now);
        if (shakeRem > 0) {
          // Crisp animated golden pixel sparkles around the clicked landmark
          const phase = now * 0.015;
          for (let i = 0; i < 4; i += 1) {
            const ang = phase + (i * Math.PI) / 2;
            const px = Math.round(sx + Math.cos(ang) * 14);
            const py = Math.round(sp.bgY + Math.sin(ang) * 10);
            ctx.fillStyle = '#2b1b24';
            ctx.fillRect(px - 2, py - 2, 4, 4);
            ctx.fillStyle = i % 2 === 0 ? '#ffd24c' : '#fff8eb';
            ctx.fillRect(px - 1, py - 1, 2, 2);
          }
        }
      }

      // --- LAYER 2: 16-bit Cobblestone Road & Organic Tufted Verge ---
      ctx.fillStyle = 'rgba(68, 43, 45, 0.35)';
      ctx.fillRect(0, ROAD_Y - 12, CANVAS_W, 2);
      ctx.fillStyle = chapter.grassColor;
      ctx.fillRect(0, ROAD_Y - 10, CANVAS_W, 7);
      ctx.fillStyle = chapter.roadColor;
      ctx.fillRect(0, ROAD_Y - 3, CANVAS_W, CANVAS_H - (ROAD_Y - 3));
      ctx.fillStyle = '#442b2d';
      ctx.fillRect(0, ROAD_Y - 4, CANVAS_W, 2);
      // Warm mortar shadow lip right below curb
      ctx.fillStyle = 'rgba(68, 43, 45, 0.22)';
      ctx.fillRect(0, ROAD_Y - 2, CANVAS_W, 3);

      const startTile = Math.floor(camX / 24) * 24;
      for (let wx = startTile; wx < camX + CANVAS_W + 24; wx += 24) {
        const sx = Math.floor(wx - camX);
        const tileIdx = Math.abs(Math.floor(wx / 24));
        // Tufted grass overhang + tiny wildflowers
        ctx.fillStyle = chapter.grassColor;
        ctx.fillRect(sx + 2, ROAD_Y - 4, 5, 2);
        ctx.fillRect(sx + 13, ROAD_Y - 4, 4, 2);
        if (tileIdx % 3 === 0) {
          ctx.fillStyle = '#442b2d';
          ctx.fillRect(sx + 7, ROAD_Y - 8, 4, 4);
          ctx.fillStyle = tileIdx % 6 === 0 ? '#fff8eb' : '#ffa2b2';
          ctx.fillRect(sx + 8, ROAD_Y - 7, 2, 2);
        }

        // Rounded 16-bit cobble paver (upper row)
        ctx.fillStyle = 'rgba(68, 43, 45, 0.34)';
        ctx.fillRect(sx + 3, ROAD_Y + 6, 12, 6);
        ctx.fillStyle = 'rgba(255, 245, 224, 0.30)';
        ctx.fillRect(sx + 3, ROAD_Y + 5, 11, 5);
        ctx.fillStyle = 'rgba(255, 248, 235, 0.42)';
        ctx.fillRect(sx + 4, ROAD_Y + 5, 8, 2);

        // Staggered lower cobble paver & micro pebbles
        if (tileIdx % 2 === 1) {
          ctx.fillStyle = 'rgba(68, 43, 45, 0.28)';
          ctx.fillRect(sx + 14, ROAD_Y + 17, 10, 5);
          ctx.fillStyle = 'rgba(255, 245, 224, 0.24)';
          ctx.fillRect(sx + 14, ROAD_Y + 16, 9, 4);
          ctx.fillStyle = 'rgba(255, 248, 235, 0.34)';
          ctx.fillRect(sx + 15, ROAD_Y + 16, 6, 1);
        } else {
          ctx.fillStyle = 'rgba(68, 43, 45, 0.24)';
          ctx.fillRect(sx + 6, ROAD_Y + 21, 6, 3);
          ctx.fillStyle = 'rgba(255, 245, 224, 0.22)';
          ctx.fillRect(sx + 6, ROAD_Y + 20, 5, 2);
        }
      }

      const drawShadow = (sx, y, w) => {
        ctx.fillStyle = 'rgba(43, 27, 36, 0.35)';
        ctx.fillRect(Math.floor(sx - w / 2), y - 2, w, 4);
      };

      // Arrival Portal Archway at start of Ch.2-5 so emerging from Mario Warp matches a real stone door!
      if (chapter.order > 1) {
        const arrSx = Math.floor(112 - camX);
        if (arrSx > -80 && arrSx < CANVAS_W + 80) {
          const gateInfo = manifest.props.boss_gate;
          const gateImg = gateInfo ? manifest._images[gateInfo.sheet] : null;
          const gw = gateInfo?.frameW || 64;
          const gh = gateInfo?.frameH || 72;
          if (gateImg) {
            ctx.drawImage(gateImg, 0, 0, gw, gh, arrSx - Math.floor(gw / 2), ROAD_Y + 4 - gh + 2, gw, gh);
          }
          if (warp?.phase === 'emerging') {
            drawPortalSwirl(arrSx, ROAD_Y - 26, t, curSave.reduceMotion);
          }
        }
      }

      // --- LAYER 3: World Nodes, Empty Chests, Monsters, Boss & Swirling Next-Stage Portal ---
      for (const nd of curNodes) {
        if (nd.kind === 'portal') continue; // Rendered with boss_gate below
        const sx = Math.floor(nd.x - camX);
        if (sx < -90 || sx > CANVAS_W + 90) continue;

        if (nd.kind === 'rest') {
          const signInfo = manifest.props.rest_signpost || manifest.props.rest_house;
          const signImg = signInfo ? manifest._images[signInfo.sheet] : null;
          const sw = signInfo?.frameW || 40;
          const sh = signInfo?.frameH || 48;
          const sFr = curSave.reduceMotion ? 0 : Math.floor(t * 4) % (signInfo?.frames || 4);
          drawShadow(sx, ROAD_Y + 3, 26);
          if (signImg) {
            ctx.drawImage(signImg, sFr * sw, 0, sw, sh, sx - Math.floor(sw / 2), ROAD_Y + 3 - sh + 2, sw, sh);
          }
        } else if (nd.kind === 'shop') {
          const rackInfo = manifest.props.wardrobe_rack || manifest.props.shop_stall;
          const rackImg = rackInfo ? manifest._images[rackInfo.sheet] : null;
          const rw = rackInfo?.frameW || 48;
          const rh = rackInfo?.frameH || 48;
          const rFr = curSave.reduceMotion ? 0 : Math.floor(t * 4) % (rackInfo?.frames || 4);
          drawShadow(sx, ROAD_Y + 3, 38);
          if (rackImg) {
            ctx.drawImage(rackImg, rFr * rw, 0, rw, rh, sx - Math.floor(rw / 2), ROAD_Y + 3 - rh + 2, rw, rh);
          }
        } else if (nd.kind === 'npc') {
          const npcInfo = manifest.npcs[nd.id];
          const npcImg = npcInfo ? manifest._images[npcInfo.sheet] : null;
          const nw = npcInfo?.frameW || 48;
          const nh = npcInfo?.frameH || 48;
          const fr = curSave.reduceMotion ? 0 : Math.floor(t * 3) % 4;
          drawShadow(sx, FOOT_Y, 26);
          if (npcImg) {
            ctx.drawImage(npcImg, fr * nw, 0, nw, nh, sx - Math.floor(nw / 2), FOOT_Y - 45, nw, nh);
          }
        } else if (nd.kind === 'chest') {
          const chInfo = manifest.props.chest;
          const chImg = chInfo ? manifest._images[chInfo.sheet] : null;
          const cw = chInfo?.frameW || 32;
          const ch = chInfo?.frameH || 32;
          const fr = nd.opened ? 2 : curSave.reduceMotion ? 0 : Math.floor(t * 2.5) % 2;
          drawShadow(sx, FOOT_Y, 24);
          if (chImg) {
            ctx.drawImage(chImg, fr * cw, 0, cw, ch, sx - Math.floor(cw / 2), FOOT_Y - 30, cw, ch);
            // Explicitly paint dark empty wooden interior when chest has been opened (no leftover gold/ruby!)
            if (nd.opened) {
              ctx.fillStyle = '#2b1b24';
              ctx.fillRect(sx - 9, FOOT_Y - 19, 18, 8);
              ctx.fillStyle = '#4a2c1d';
              ctx.fillRect(sx - 8, FOOT_Y - 18, 16, 6);
              ctx.fillStyle = '#6b3e26';
              ctx.fillRect(sx - 8, FOOT_Y - 13, 16, 2);
            }
          }
        } else if (nd.kind === 'monster') {
          const mInfo = manifest.monsters[nd.enemy.spriteId];
          const mImg = mInfo ? manifest._images[mInfo.sheet] : null;
          const mw = mInfo?.frameW || 48;
          const mh = mInfo?.frameH || 48;
          if (!nd.defeated && mImg) {
            const patrolX = sx + (curSave.reduceMotion ? 0 : Math.round(Math.sin(t * 1.4 + nd.x) * 14));
            const fr = curSave.reduceMotion ? 0 : Math.floor(t * 4) % 4;
            drawShadow(patrolX, FOOT_Y, 26);
            ctx.drawImage(mImg, fr * mw, 0, mw, mh, patrolX - Math.floor(mw / 2), FOOT_Y - 44, mw, mh);
          }
        } else if (nd.kind === 'boss') {
          const gateInfo = manifest.props.boss_gate;
          const gateImg = gateInfo ? manifest._images[gateInfo.sheet] : null;
          const gw = gateInfo?.frameW || 64;
          const gh = gateInfo?.frameH || 72;
          const gateFr = curSave.reduceMotion ? 0 : Math.floor(t * 2) % 2;
          if (gateImg) {
            ctx.drawImage(gateImg, gateFr * gw, 0, gw, gh, sx + 8, ROAD_Y + 4 - gh + 2, gw, gh);
          }
          if (nd.defeated) {
            // Boss defeated -> Gate becomes a glowing Swirling Portal Vortex to the next world!
            drawPortalSwirl(sx + 40, ROAD_Y - 26, t, curSave.reduceMotion);
          } else {
            const bInfo = manifest.monsters[nd.enemy.spriteId];
            const bImg = bInfo ? manifest._images[bInfo.sheet] : null;
            const bw = bInfo?.frameW || 64;
            const bh = bInfo?.frameH || 64;
            if (bImg) {
              const fr = curSave.reduceMotion ? 0 : Math.floor(t * 4) % 4;
              drawShadow(sx + 2, FOOT_Y, 40);
              ctx.drawImage(bImg, fr * bw, 0, bw, bh, sx - Math.floor(bw / 2), FOOT_Y - 60, bw, bh);
            }
          }
        }
      }

      // --- LAYER 3.5: Falling Apples & Jumping Critters from Backdrop Easter Eggs ---
      const nextApples = [];
      for (const ap of sfx.fallingApples) {
        const age = (now - ap.born) / 1000;
        if (age < 1.8) {
          const curY = Math.min(FOOT_Y - 4, ap.y + age * 85);
          const asx = Math.floor(ap.x - camX);
          ctx.fillStyle = '#2b1b24';
          ctx.fillRect(asx - 4, Math.floor(curY) - 4, 8, 8);
          ctx.fillStyle = '#ee5656';
          ctx.fillRect(asx - 3, Math.floor(curY) - 3, 6, 6);
          ctx.fillStyle = '#58b868';
          ctx.fillRect(asx - 1, Math.floor(curY) - 6, 3, 2);
          if (age < 1.3) {
            ctx.font = "bold 9px 'Silkscreen', monospace";
            ctx.fillStyle = '#ffd24c';
            ctx.fillText(ap.text, asx - 14, Math.floor(curY) - 10);
          }
          nextApples.push(ap);
        }
      }
      sfx.fallingApples = nextApples;

      const nextCritters = [];
      for (const cr of sfx.critters) {
        const age = (now - cr.born) / 1000;
        if (age < 1.6) {
          const csx = Math.floor(cr.x + cr.vx * age - camX);
          const csy = Math.floor(
            cr.kind === 'squirrel'
              ? cr.y - Math.abs(Math.sin(age * 9)) * 14
              : cr.y + cr.vy * age - Math.sin(age * 12) * 4
          );
          if (cr.kind === 'squirrel') {
            // Fluffy pixel squirrel + acorn
            ctx.fillStyle = '#2b1b24';
            ctx.fillRect(csx - 6, csy - 6, 12, 8);
            ctx.fillStyle = '#c28454';
            ctx.fillRect(csx - 5, csy - 5, 7, 6);
            ctx.fillStyle = '#e8b87e';
            ctx.fillRect(csx - 9, csy - 9, 5, 7); // bushy tail!
          } else {
            // Flapping pixel bluebird
            const wingY = Math.sin(age * 24) > 0 ? -3 : 1;
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(csx - 4, csy - 2, 8, 5);
            ctx.fillStyle = '#bae6fd';
            ctx.fillRect(csx - 2, csy + wingY, 4, 3);
          }
          ctx.font = "bold 9px 'Silkscreen', monospace";
          ctx.fillStyle = '#fff8eb';
          ctx.fillText(cr.text, csx - 14, csy - 12);
          nextCritters.push(cr);
        }
      }
      sfx.critters = nextCritters;

      // --- LAYER 4: Companion Pet + Hero (with Mario Portal Spin-Shrink / Emerge Scale!) ---
      let warpScale = 1;
      let warpSpinRad = 0;
      if (warp) {
        const wp = Math.min(1, (now - warp.startMs) / 860);
        if (warp.phase === 'entering') {
          warpScale = Math.max(0.06, 1 - wp * 0.94);
          warpSpinRad = wp * Math.PI * 4;
        } else {
          warpScale = Math.min(1, 0.08 + wp * 0.92);
          warpSpinRad = (1 - wp) * -Math.PI * 4;
        }
      }

      const petSx = Math.floor(petXRef.current - camX);
      const curPetId = curSave.activePetId || 'pip';
      const curPetStage = getPetStage(curSave.pets?.[curPetId]?.xp || 0);
      const petInfo = manifest.pets[curPetId];
      const petImg = petInfo ? manifest._images[petInfo[`s${curPetStage}`]] : null;
      const pw = petInfo?.frameW || 32;
      const ph = petInfo?.frameH || 32;
      if (petImg && warpScale > 0.12) {
        const pFr = curSave.reduceMotion ? 0 : Math.floor(t * 5) % 4;
        const hopY = curSave.reduceMotion ? 0 : Math.round(Math.abs(Math.sin(t * 4)) * -2);
        drawShadow(petSx, FOOT_Y, Math.round(18 * warpScale));
        ctx.save();
        ctx.translate(petSx, FOOT_Y - 14 + hopY);
        ctx.rotate(warpSpinRad);
        ctx.scale((facingRef.current === -1 ? -1 : 1) * warpScale, warpScale);
        ctx.drawImage(petImg, pFr * pw, 0, pw, ph, -Math.floor(pw / 2), -Math.floor(ph / 2), pw, ph);
        ctx.restore();
      }

      const heroSx = Math.floor(heroXRef.current - camX);
      const hw = manifest.hero.frameW || 48;
      const hh = manifest.hero.frameH || 48;
      const heroPose = moving ? manifest.hero.poses.walk : manifest.hero.poses.idle;
      const heroFr = curSave.reduceMotion
        ? heroPose[0]
        : heroPose[Math.floor(t * (moving ? 8 : 4)) % heroPose.length];

      drawShadow(heroSx, FOOT_Y, Math.round(26 * warpScale));
      ctx.save();
      ctx.translate(heroSx, FOOT_Y - ( warp ? 26 : 22 ));
      ctx.rotate(warpSpinRad);
      ctx.scale((facingRef.current === -1 ? -1 : 1) * warpScale, warpScale);
      const layers = [
        manifest.hero.body,
        manifest.hero.layers[curSave.equipped?.style],
        manifest.hero.layers[curSave.equipped?.outfit],
        manifest.hero.layers[curSave.equipped?.hat],
        manifest.hero.layers[curSave.equipped?.weapon],
      ];
      for (const src of layers) {
        const lImg = src ? manifest._images[src] : null;
        if (lImg) {
          ctx.drawImage(lImg, heroFr * hw, 0, hw, hh, -Math.floor(hw / 2), -23, hw, hh);
        }
      }
      ctx.restore();

      // --- LAYER 5: Dynamic Chapter Weather ---
      const isBossDown = curSave.defeatedNodes.includes(chapter.boss.id);
      drawChapterWeather(
        ctx,
        weatherRef.current,
        chapter.id,
        camX,
        t,
        CANVAS_W,
        ROAD_Y,
        isBossDown,
        curSave.reduceMotion
      );

      if (!curSave.reduceMotion && !canvasPausedByOverlay) {
        rafId = requestAnimationFrame(frameLoop);
      }
    };

    rafId = requestAnimationFrame(frameLoop);
    return () => cancelAnimationFrame(rafId);
  }, [manifest, chapter, save.reduceMotion, interiorType, canvasPausedByOverlay]);

  const handleCanvasClick = (e) => {
    if (portalWarpRef.current) return;
    unlockAudio();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickCanvasX = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const clickCanvasY = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
    const camX = Math.max(0, Math.min(LANE_WIDTH - CANVAS_W, heroXRef.current - CANVAS_W / 2));
    const worldX = Math.max(55, Math.min(LANE_WIDTH - 65, camX + clickCanvasX));

    // Clicking on the canvas when NPC dialog is open dismisses the dialog and lets you move!
    if (npcDialog) {
      setNpcDialog(null);
    }

    // 1. Check Interactive Scenery Easter Eggs first (parallax-locked to actual chapter backdrop landmarks)
    const bgMaxScroll = (manifest?._images?.[chapter.bgPath]?.width || 640) - CANVAS_W;
    const bgOffset = Math.floor((camX / (LANE_WIDTH - CANVAS_W)) * Math.max(0, bgMaxScroll));
    const clickBgX = bgOffset + clickCanvasX;
    const chapterHotspots = SCENERY_HOTSPOTS_BY_CHAPTER[chapter.id] || [];
    const hitScenery = chapterHotspots.find(
      (sp) =>
        Math.abs(clickBgX - sp.bgX) <= sp.w / 2 &&
        Math.abs(clickCanvasY - sp.bgY) <= sp.h / 2
    );
    if (hitScenery) {
      const now = performance.now();
      const sfx = sceneryFxRef.current;
      const canReward = (sfx.rewardCooldownUntil[hitScenery.id] || 0) < now;
      const spawnWorldX = camX + (hitScenery.bgX - bgOffset);
      speakEnglish(hitScenery.word, { slow: false, priority: 'high' });

      if (hitScenery.kind === 'apple_tree') {
        playSfx('coin');
        sfx.treeShakeUntil[hitScenery.id] = now + 550;
        sfx.fallingApples.push({
          x: spawnWorldX,
          y: hitScenery.bgY,
          born: now,
          text: canReward ? 'apple! +1G' : 'apple!',
        });
        if (canReward) {
          sfx.rewardCooldownUntil[hitScenery.id] = now + 25000;
          onUpdateSave((prev) => ({ gold: (prev.gold || 0) + 1 }));
        }
      } else if (hitScenery.kind === 'far_tree') {
        playSfx('pet');
        sfx.treeShakeUntil[hitScenery.id] = now + 600;
        sfx.critters.push({
          kind: 'bird',
          x: spawnWorldX,
          y: hitScenery.bgY,
          vx: 46,
          vy: -28,
          born: now,
          text: `${hitScenery.word}!`,
        });
      } else if (hitScenery.kind === 'window') {
        playSfx('chest');
        sfx.windowOpenUntil[hitScenery.id] = now + 3200;
      } else if (hitScenery.kind === 'bush') {
        playSfx('pet');
        sfx.treeShakeUntil[hitScenery.id] = now + 500;
        sfx.critters.push({
          kind: 'squirrel',
          x: spawnWorldX,
          y: ROAD_Y - 8,
          vx: 54,
          vy: 0,
          born: now,
          text: canReward ? `${hitScenery.word}! +2G` : `${hitScenery.word}!`,
        });
        if (canReward) {
          sfx.rewardCooldownUntil[hitScenery.id] = now + 30000;
          onUpdateSave((prev) => ({ gold: (prev.gold || 0) + 2 }));
        }
      }
      return;
    }

    // 2. Check Interactive World Nodes (prefer Portal when Boss is defeated!)
    const hitNode = [...nodes]
      .reverse()
      .find(
        (nd) =>
          !((nd.kind === 'monster' || nd.kind === 'boss') && nd.defeated) &&
          Math.abs(worldX - nd.x) <= 44
      );

    if (hitNode) {
      if (Math.abs(heroXRef.current - hitNode.x) <= 58) {
        triggerNodeInteraction(hitNode);
      } else {
        const stopX =
          hitNode.kind === 'monster' || hitNode.kind === 'boss' ? hitNode.x - 42 : hitNode.x;
        walkTargetRef.current = stopX;
        pendingInteractRef.current = hitNode;
        playSfx('tap');
      }
    } else {
      walkTargetRef.current = worldX;
      pendingInteractRef.current = null;
      playSfx('tap');
    }
  };

  const toggleBgm = () => {
    unlockAudio();
    const next = !save.bgmEnabled;
    if (next) bgmPlayer.start();
    else bgmPlayer.stop();
    onUpdateSave({ bgmEnabled: next });
  };

  const handleChestAnswer = (opt) => {
    if (!chestQuiz || chestSubmittingRef.current) return;
    if (disabledChestIds.includes(opt.id)) return;
    if (opt.id === chestQuiz.q.target.id) {
      chestSubmittingRef.current = true;
      playSfx('chest');
      speakChinese(`太棒了！答對了，${opt.zh}，寶箱打開囉！`, { slow: save.speechSlow });
      onUpdateSave((prev) => ({
        gold: prev.gold + chestQuiz.chest.gold,
        berries: prev.berries + chestQuiz.chest.berries,
        openedChests: prev.openedChests.includes(chestQuiz.chest.id)
          ? prev.openedChests
          : [...prev.openedChests, chestQuiz.chest.id],
        collectedWords: prev.collectedWords.includes(opt.id)
          ? prev.collectedWords
          : [...prev.collectedWords, opt.id],
        stats: { ...prev.stats, totalCorrect: prev.stats.totalCorrect + 1 },
      }));
      setChestQuiz(null);
      setRestBanner({
        title: '寶箱打開了！',
        zh: `${opt.word}（${opt.zh}）— 獲得 ${chestQuiz.chest.gold} 金幣與 ${chestQuiz.chest.berries} 顆單字果實！`,
      });
    } else {
      playSfx('wrong');
      setDisabledChestIds((prev) => [...prev, opt.id]);
      const wid = chestQuiz.q.target.id;
      onUpdateSave((prev) => ({
        wrongWords: prev.wrongWords.includes(wid) ? prev.wrongWords : [...prev.wrongWords, wid],
        stats: { ...prev.stats, totalWrong: (prev.stats?.totalWrong || 0) + 1 },
      }));
      speakEnglish(chestQuiz.q.target.word, { slow: true, priority: 'high' });
      // Do NOT print the answer word; dim the wrong choice and let the child listen again!
      setChestFeedback('不是這個喔！錯誤選項已變暗，再聽一次慢速發音選選看吧！');
    }
  };

  // Interior Rest Cottage callbacks
  const handleHealRest = () => {
    playSfx('rest');
    onUpdateSave({ hp: maxHp });
    speakChinese(chapter.restBuilding.greetingZh, { slow: save.speechSlow });
    setRestBanner({ title: chapter.restBuilding.name, zh: chapter.restBuilding.greetingZh });
  };

  const handleBedStats = () => {
    playSfx('tap');
    const msg = `冒險日記：已收集 ${save.collectedWords.length} 個單字、戰勝 ${save.stats.battlesWon} 場戰鬥、最高連擊 COMBO x${save.stats.maxCombo || 0}！`;
    speakChinese(msg, { slow: save.speechSlow });
    setRestBanner({ title: '小勇者冒險日記', zh: msg });
  };

  const handleWindowWord = () => {
    const chapWords = WORDS.filter((w) => w.chapterId === chapter.id);
    const uncollected = chapWords.filter((w) => !save.collectedWords.includes(w.id));
    const pickPool = uncollected.length > 0 ? uncollected : chapWords;
    const w = pickPool[Math.floor(Math.random() * pickPool.length)];
    if (!w) return;
    playSfx('tap');
    speakEnglish(w.word, { slow: save.speechSlow });
    setRestBanner({
      title: `窗外的小發現：${w.word}（${w.syllables}）`,
      zh: `${w.zh} — ${w.example}（${w.exampleZh}）`,
    });
  };

  const closeCutscene = () => {
    const seenId = cutscene?.seenId;
    setCutscene(null);
    if (seenId && !save.seenStories.includes(seenId)) {
      onUpdateSave((prev) => ({
        seenStories: prev.seenStories.includes(seenId) ? prev.seenStories : [...prev.seenStories, seenId],
      }));
    }
  };

  const bindWalkHandlers = (dir) => ({
    onPointerDown: (e) => {
      if (portalWarpRef.current) return;
      unlockAudio();
      if (npcDialog) setNpcDialog(null);
      e.currentTarget.setPointerCapture?.(e.pointerId);
      walkTargetRef.current = null;
      pendingInteractRef.current = null;
      keysRef.current[dir] = true;
    },
    onPointerUp: () => {
      keysRef.current[dir] = false;
    },
    onPointerCancel: () => {
      keysRef.current[dir] = false;
    },
    onPointerLeave: () => {
      keysRef.current[dir] = false;
    },
    onContextMenu: (e) => e.preventDefault(),
  });

  const previewCombat = getHeroCombatStats(save, previewEquipped);

  const isSplitInterior = interiorType === 'wardrobe' || interiorType === 'pets';

  return (
    <div
      className={`game-shell ${isSplitInterior ? 'has-split-interior' : ''} ${
        save.reduceMotion ? 'reduce-motion' : ''
      }`}
    >
      {/* TOP PIXEL HUD — Clearly displays Hero HP, XP, ATK, DEF, Gold, Berries */}
      <header className="pixel-hud pixel-panel">
        <div className="hud-hero-group">
          <div className="hud-portrait-frame">
            <HeroSpriteCanvas equipped={save.equipped} pose="idle" scale={2} paused={save.reduceMotion} />
          </div>
          <div className="hud-hero-stats">
            <div className="hud-name-row">
              <strong>{save.heroName}</strong>
              <span className="lv-badge">Lv.{save.level}</span>
              <span className="chapter-pill">
                Ch.{chapter.order} {chapter.name}
              </span>
            </div>
            <div className="hud-bars-row">
              <div className="hud-bar-item">
                <PixelIcon name="heart" size={16} />
                <div className="pixel-bar hud-bar">
                  <div
                    className="pixel-bar-fill bar-hp"
                    style={{ width: `${Math.max(0, Math.min(100, (save.hp / maxHp) * 100))}%` }}
                  />
                </div>
                <span className="bar-num">{save.hp}/{maxHp}</span>
              </div>
              <div className="hud-bar-item">
                <PixelIcon name="star" size={16} />
                <div className="pixel-bar hud-bar">
                  <div
                    className="pixel-bar-fill bar-xp"
                    style={{ width: `${Math.min(100, (save.xp / nextXp) * 100)}%` }}
                  />
                </div>
                <span className="bar-num">XP {save.xp}/{nextXp}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="hud-resources">
          <span className="res-pill" title="勇者目前總攻擊力">
            <PixelIcon name="sword" size={17} />
            <span>攻 {combatStats.atk}</span>
          </span>
          <span className="res-pill" title="勇者目前總防禦力（減免怪物反擊傷害）">
            <PixelIcon name="shield" size={17} />
            <span>防 {combatStats.def}</span>
          </span>
          <span className="res-pill">
            <PixelIcon name="coin" size={18} />
            <strong>{save.gold}</strong>
          </span>
          <span className="res-pill">
            <PixelIcon name="berry" size={18} />
            <strong>{save.berries}</strong>
          </span>
        </div>

        <div className="hud-toggles">
          <button
            type="button"
            aria-pressed={Boolean(save.zhuyinEnabled)}
            className={`pixel-btn pixel-btn-xs ${save.zhuyinEnabled ? 'pixel-btn-gold' : ''}`}
            onClick={() => {
              playSfx('tap');
              onUpdateSave({ zhuyinEnabled: !save.zhuyinEnabled });
            }}
          >
            <PixelIcon name="book" size={16} />
            <span>{save.zhuyinEnabled ? '注音開' : '注音'}</span>
          </button>

          <button
            type="button"
            className="pixel-btn pixel-btn-xs"
            onClick={() => {
              playSfx('tap');
              const nextDiff = save.difficulty === 'high' ? 'low' : 'high';
              onUpdateSave({
                difficulty: nextDiff,
                ...(nextDiff === 'low' ? { zhuyinEnabled: true } : {}),
              });
            }}
          >
            <PixelIcon name="bolt" size={16} />
            <span>{save.difficulty === 'high' ? '3-6年級' : '1-2年級'}</span>
          </button>

          <button
            type="button"
            aria-pressed={Boolean(save.bgmEnabled)}
            className={`pixel-btn pixel-btn-xs ${save.bgmEnabled ? 'pixel-btn-primary' : ''}`}
            onClick={toggleBgm}
            aria-label={save.bgmEnabled ? '暫停背景音樂' : '播放背景音樂'}
          >
            <PixelIcon name={save.bgmEnabled ? 'music' : 'musicOff'} size={16} />
          </button>

          <button
            type="button"
            className="pixel-btn pixel-btn-xs pixel-btn-secondary"
            onClick={() => {
              playSfx('tap');
              persistCurrentPosition();
              setModal('settings');
            }}
          >
            <PixelIcon name="sparkle" size={16} />
            <span>設定／暫停</span>
          </button>
        </div>
      </header>

      {/* ENTERABLE INTERIORS: Side-by-Side Split Layout for Wardrobe & Pet Greenhouse (Zero Page Scroll!) */}
      {interiorType ? (
        <main
          className={`stage-card pixel-panel ${
            interiorType === 'wardrobe' || interiorType === 'pets' ? 'interior-split-shell' : ''
          }`}
        >
          <div className="interior-left-col">
            <InteriorScene
              type={interiorType}
              chapter={chapter}
              save={save}
              previewEquipped={previewEquipped}
              selectedPetId={selectedPetId}
              onHealRest={handleHealRest}
              onBedStats={handleBedStats}
              onWindowWord={handleWindowWord}
              onSelectTab={(tab) => setWardrobeTab(tab)}
              onSelectPet={(pid) => setSelectedPetId(pid)}
              onFeedAnimTrigger={(pid) => {
                const res = feedPetOneBerry(save, pid, { onUpdateSave });
                if (res.message) {
                  setRestBanner({ title: '單字果實籃餵食', zh: res.message });
                }
              }}
              onPetCheer={(pid) => {
                onUpdateSave((prev) => {
                  const curPet = prev.pets?.[pid];
                  if (!curPet?.unlocked) return {};
                  if ((curPet.patCount || 0) >= BALANCE_CONFIG.pets.maxPatsPerCycle) return {};
                  return {
                    pets: {
                      ...prev.pets,
                      [pid]: {
                        ...curPet,
                        affection: (curPet.affection || 1) + 1,
                        patCount: (curPet.patCount || 0) + 1,
                      },
                    },
                  };
                });
              }}
              onExit={closeInterior}
            />

            {interiorType === 'wardrobe' && (
              <div className="interior-left-summary pixel-subpanel">
                <div className="stat-summary-chips">
                  <span className="res-pill">
                    <PixelIcon name="heart" size={16} /> 生命上限 {previewCombat.maxHp}
                  </span>
                  <span className="res-pill">
                    <PixelIcon name="sword" size={16} /> 總攻擊 {previewCombat.atk}
                  </span>
                  <span className="res-pill">
                    <PixelIcon name="shield" size={16} /> 總防禦 {previewCombat.def}
                  </span>
                  <span className="res-pill">
                    <PixelIcon name="coin" size={16} /> 勝利金幣 +{previewCombat.goldBonus} G
                  </span>
                </div>
                <small className="hint-note">
                  小提示：點擊左側試衣鏡可切換勇者動作，右側捲動挑選裝備不會把整頁往下推喔！
                </small>
              </div>
            )}

            {interiorType === 'pets' && (
              <div className="interior-left-summary pixel-subpanel">
                <small className="hint-note">
                  小提示：溫室暖巢只會出現你從「戰鬥中獲得的精靈蛋」；點擊果實籃或右側按鈕餵食果實可讓精靈進化升級！
                </small>
              </div>
            )}

            {interiorType === 'rest' && (
              <div className="interior-rest-actions">
                <button type="button" className="pixel-btn pixel-btn-sm pixel-btn-primary" onClick={handleHealRest}>
                  <PixelIcon name="heart" size={18} />
                  <span>在茶桌休息補滿體力</span>
                </button>
                <button type="button" className="pixel-btn pixel-btn-sm pixel-btn-secondary" onClick={handleBedStats}>
                  <PixelIcon name="book" size={18} />
                  <span>翻開冒險日記</span>
                </button>
                <button type="button" className="pixel-btn pixel-btn-sm pixel-btn-gold" onClick={handleWindowWord}>
                  <PixelIcon name="sparkle" size={18} />
                  <span>窗外單字小故事</span>
                </button>
              </div>
            )}

            {restBanner && (
              <div className="toast-banner pixel-subpanel" role="status">
                <PixelIcon name="sparkle" size={20} />
                <div style={{ flex: 1 }}>
                  <strong>{restBanner.title}</strong>
                  <p>{restBanner.zh}</p>
                </div>
                <button type="button" className="pixel-btn pixel-btn-xs" onClick={() => setRestBanner(null)}>
                  <span>知道了</span>
                </button>
              </div>
            )}
          </div>

          {interiorType === 'wardrobe' && (
            <div className="interior-right-scroll-col">
              <WardrobePanel
                save={save}
                onUpdateSave={onUpdateSave}
                activeTab={wardrobeTab}
                onTabChange={setWardrobeTab}
                previewEquipped={previewEquipped}
                onPreviewChange={setPreviewEquipped}
                showPreviewCard={false}
                inSplitInterior
              />
            </div>
          )}

          {interiorType === 'pets' && (
            <div className="interior-right-scroll-col">
              <PetPanel
                save={save}
                onUpdateSave={onUpdateSave}
                selectedId={selectedPetId}
                onSelectId={setSelectedPetId}
                showShowcase={false}
                inSplitInterior
              />
            </div>
          )}
        </main>
      ) : (
        <main className="stage-card pixel-panel">
          <div className="stage-banner-strip">
            <div>
              <strong>Ch.{chapter.order} {chapter.name}</strong>
              <span className="banner-en"> — {chapter.enName} ({chapter.themeDesc})</span>
            </div>
            <span className="banner-tip">
              點擊道路行走／點擊背景樹果窗戶草叢有隱藏彩蛋！
            </span>
          </div>

          <div
            className={`world-canvas-container ${
              portalWarp?.phase === 'entering'
                ? 'is-mario-warp-in'
                : portalWarp?.phase === 'emerging'
                  ? 'is-mario-warp-out'
                  : ''
            }`}
          >
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onClick={handleCanvasClick}
              className="world-canvas pixel-art"
              aria-label={`${chapter.name} 橫向冒險舞台`}
            />

            {/* Floating Interaction Prompt */}
            {nearPrompt && !npcDialog && !chestQuiz && !cutscene && !portalWarp && (
              <button
                type="button"
                className={`floating-interact-pill pixel-btn ${
                  nearPrompt.kind === 'portal' ? 'pixel-btn-rainbow' : 'pixel-btn-gold'
                }`}
                onClick={() => triggerNodeInteraction(nearPrompt)}
              >
                <PixelIcon
                  name={
                    nearPrompt.kind === 'portal'
                      ? 'rainbow'
                      : nearPrompt.kind === 'rest'
                        ? 'home'
                        : nearPrompt.kind === 'shop'
                          ? 'wardrobe'
                          : nearPrompt.kind === 'chest'
                            ? 'chest'
                            : nearPrompt.kind === 'npc'
                              ? 'book'
                              : 'sword'
                  }
                  size={18}
                />
                <span>
                  {nearPrompt.kind === 'rest' && `進入 ${nearPrompt.label}`}
                  {nearPrompt.kind === 'npc' &&
                    `對話：${nearPrompt.label}${nearPrompt.talked ? '（已聊過）' : ''}`}
                  {nearPrompt.kind === 'shop' && `走進 ${nearPrompt.label}`}
                  {nearPrompt.kind === 'chest' && (nearPrompt.opened ? '查看空寶箱' : '打開單字寶箱')}
                  {nearPrompt.kind === 'portal' && `走進傳送門：${nearPrompt.label}`}
                  {(nearPrompt.kind === 'monster' || nearPrompt.kind === 'boss') &&
                    `挑戰 ${nearPrompt.label}`}
                </span>
              </button>
            )}

            {/* CENTERED STAGE OVERLAY: NPC Dialogue right in the middle of the screen (Zero bottom page scroll!) */}
            {npcDialog && (
              <section
                className="npc-center-overlay pixel-panel"
                aria-label="NPC 對話"
                role="status"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="npc-portrait-wrap">
                  <NpcSpriteCanvas
                    npcId={npcDialog.id}
                    pose="talk"
                    scale={2.5}
                    paused={save.reduceMotion}
                  />
                </div>
                <div className="npc-text-col">
                  <h2>{npcDialog.name}</h2>
                  {npcDialog.linesZh.map((line, i) => (
                    <p key={i} className="npc-zh-main">
                      {line}
                    </p>
                  ))}
                </div>
                <div className="npc-actions">
                  <button
                    type="button"
                    className="pixel-btn pixel-btn-xs pixel-btn-secondary"
                    onClick={() =>
                      speakChinese(npcDialog.linesZh.join(' '), { slow: save.speechSlow })
                    }
                  >
                    <PixelIcon name="speaker" size={16} />
                    <span>再聽一次</span>
                  </button>
                  <button
                    type="button"
                    className="pixel-btn pixel-btn-xs pixel-btn-primary"
                    onClick={() => {
                      playSfx('tap');
                      setNpcDialog(null);
                    }}
                  >
                    <span>我知道了</span>
                  </button>
                </div>
              </section>
            )}

            {/* CENTERED STAGE OVERLAY: Rest / Gate / Treasure Toast Banner */}
            {restBanner && !npcDialog && (
              <div
                className="npc-center-overlay pixel-panel"
                role="status"
                aria-live="polite"
                onClick={(e) => e.stopPropagation()}
              >
                <PixelIcon name="sparkle" size={26} />
                <div className="npc-text-col">
                  <h2>{restBanner.title}</h2>
                  <p className="npc-zh-main">{restBanner.zh}</p>
                </div>
                <button
                  type="button"
                  className="pixel-btn pixel-btn-xs pixel-btn-primary"
                  onClick={() => setRestBanner(null)}
                >
                  <span>知道了</span>
                </button>
              </div>
            )}
          </div>

          <div className="stage-bottom-bar">
            <div className="walk-controls">
              <button type="button" className="pixel-btn pixel-btn-sm" {...bindWalkHandlers('left')}>
                <PixelIcon name="arrowLeft" size={18} />
                <span>往左走</span>
              </button>
              <button type="button" className="pixel-btn pixel-btn-sm" {...bindWalkHandlers('right')}>
                <span>往右走</span>
                <PixelIcon name="arrowRight" size={18} />
              </button>
            </div>

            <nav className="main-nav-buttons" aria-label="遊戲功能選單">
              <button
                type="button"
                className="pixel-btn pixel-btn-sm pixel-btn-secondary"
                onClick={() => {
                  playSfx('tap');
                  setModal('map');
                }}
              >
                <PixelIcon name="map" size={18} />
                <span>世界地圖</span>
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn-sm pixel-btn-primary"
                onClick={() => {
                  playSfx('tap');
                  openInterior('wardrobe');
                }}
              >
                <PixelIcon name="wardrobe" size={18} />
                <span>換裝試衣間</span>
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn-sm pixel-btn-gold"
                onClick={() => {
                  playSfx('tap');
                  openInterior('pets');
                }}
              >
                <PixelIcon name="egg" size={18} />
                <span>精靈溫室</span>
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn-sm"
                onClick={() => {
                  playSfx('tap');
                  setModal('wordbook');
                }}
              >
                <PixelIcon name="book" size={18} />
                <span>單字圖鑑 ({save.collectedWords.length})</span>
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn-sm"
                onClick={() => {
                  playSfx('tap');
                  setModal('minigame');
                }}
              >
                <PixelIcon name="gamepad" size={18} />
                <span>複習遊戲</span>
              </button>
              <button
                type="button"
                className={`pixel-btn pixel-btn-sm ${unclaimedAchCount > 0 ? 'pixel-btn-gold' : ''}`}
                onClick={() => {
                  playSfx('tap');
                  setModal('achievements');
                }}
              >
                <PixelIcon name="trophy" size={18} />
                <span>獎盃{unclaimedAchCount > 0 ? ` (${unclaimedAchCount}可領)` : ''}</span>
              </button>
            </nav>
          </div>
        </main>
      )}

      {/* CHEST MINI RIDDLE POPUP */}
      <StoryDialog
        open={Boolean(chestQuiz)}
        onClose={() => setChestQuiz(null)}
        title="單字寶箱小考驗"
        iconName="chest"
        maxWidth="620px"
        lightDismiss={false}
      >
        {chestQuiz && (
          <div className="chest-quiz-wrap">
            <p className="chest-lead">聽聽寶箱裡的英文咒語，選對圖案即可開啟寶藏！</p>
            <div className="audio-replay-row">
              <button
                type="button"
                className="pixel-btn pixel-btn-sm pixel-btn-secondary"
                onClick={() => speakEnglish(chestQuiz.q.target.word, { slow: false })}
              >
                <PixelIcon name="speaker" size={18} />
                <span>播放單字</span>
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn-sm"
                onClick={() => speakEnglish(chestQuiz.q.target.word, { slow: true })}
              >
                <PixelIcon name="turtle" size={18} />
                <span>慢速發音</span>
              </button>
            </div>

            <div className="chest-options-grid">
              {chestQuiz.q.options.map((opt) => {
                const isOff = disabledChestIds.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isOff}
                    className={`choice-card pixel-subpanel ${isOff ? 'is-dimmed' : ''}`}
                    onClick={() => handleChestAnswer(opt)}
                  >
                    <PixelWordIcon wordId={opt.id} size={44} alt={opt.word} />
                    <strong>{opt.zh}</strong>
                  </button>
                );
              })}
            </div>
            {chestFeedback && <p className="gentle-feedback" role="status">{chestFeedback}</p>}
          </div>
        )}
      </StoryDialog>

      {/* WORLD MAP MODAL */}
      <StoryDialog
        open={modal === 'map'}
        onClose={() => setModal(null)}
        title="Wordia 世界地圖"
        iconName="map"
        maxWidth="860px"
      >
        <div className="map-top-bar">
          <p>選擇想前往冒險的章節地區，或開啟自由探索模式直接遊玩全部主題！</p>
          <div className="pixel-tabs">
            <button
              type="button"
              className="pixel-btn pixel-btn-sm"
              onClick={() => {
                playSfx('tap');
                setModal(null);
                setCutscene({ title: '序章：失聲的 Wordia 王國', pages: PROLOGUE_SCRIPT });
              }}
            >
              <span>重看序章故事</span>
            </button>
            <button
              type="button"
              className={`pixel-btn pixel-btn-sm ${save.freeExploreAll ? 'pixel-btn-gold' : ''}`}
              onClick={() => {
                playSfx('tap');
                onUpdateSave({ freeExploreAll: !save.freeExploreAll });
              }}
            >
              <PixelIcon name={save.freeExploreAll ? 'check' : 'lock'} size={18} />
              <span>{save.freeExploreAll ? '已開啟：自由探索全部章節' : '開啟全部章節自由探索'}</span>
            </button>
          </div>
        </div>

        <div className="world-map-grid">
          {CHAPTERS.map((ch) => {
            const unlocked = save.freeExploreAll || save.unlockedChapters.includes(ch.id);
            const bossDown = save.defeatedNodes.includes(ch.boss.id);
            const isCur = save.currentChapter === ch.id;
            const chapNodeIds = [...ch.monsters.map((m) => m.id), ch.boss.id];
            const chapterClearedAny = chapNodeIds.some((id) => save.defeatedNodes.includes(id));
            return (
              <article
                key={ch.id}
                className={`map-chapter-card pixel-subpanel ${isCur ? 'is-current' : ''} ${!unlocked ? 'is-locked' : ''}`}
              >
                <img src={ch.bgPath} alt={ch.name} className="map-thumb pixel-art" />
                <div className="map-card-body">
                  <div className="map-card-head">
                    <h2>Ch.{ch.order} {ch.name}</h2>
                    {bossDown && (
                      <span className="status-tag status-equipped">
                        <PixelIcon name="crown" size={14} />
                        <span>已通關</span>
                      </span>
                    )}
                  </div>
                  <p className="item-en">{ch.enName}</p>
                  <p className="map-desc">{ch.themeDesc}</p>
                  <div className="pixel-tabs">
                    <button
                      type="button"
                      disabled={!unlocked}
                      className={`pixel-btn pixel-btn-xs ${isCur ? 'pixel-btn-ghost' : 'pixel-btn-primary'}`}
                      onClick={() => {
                        playSfx('tap');
                        persistCurrentPosition();
                        onUpdateSave({ currentChapter: ch.id });
                        setModal(null);
                      }}
                    >
                      {!unlocked ? (
                        <>
                          <PixelIcon name="lock" size={15} />
                          <span>打敗前一關 Boss 解鎖</span>
                        </>
                      ) : isCur ? (
                        <span>目前所在章節</span>
                      ) : (
                        <span>傳送前往</span>
                      )}
                    </button>
                    {unlocked && chapterClearedAny && (
                      <button
                        type="button"
                        className="pixel-btn pixel-btn-xs"
                        onClick={() => {
                          playSfx('tap');
                          onUpdateSave((prev) => ({
                            defeatedNodes: prev.defeatedNodes.filter((id) => !chapNodeIds.includes(id)),
                            chapterPositions: { ...(prev.chapterPositions || {}), [ch.id]: 250 },
                          }));
                          if (isCur) {
                            heroXRef.current = 250;
                            petXRef.current = 206;
                          }
                        }}
                      >
                        <span>重置本章怪物</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </StoryDialog>

      <StoryCutsceneModal
        open={Boolean(cutscene)}
        onClose={closeCutscene}
        title={cutscene?.title || '王國故事'}
        pages={cutscene?.pages || []}
        difficulty={save.difficulty}
        speechSlow={save.speechSlow}
        reduceMotion={save.reduceMotion}
        heroEquipped={save.equipped}
      />

      <WordBookModal
        open={modal === 'wordbook'}
        onClose={() => setModal(null)}
        save={save}
        onOpenMinigame={() => setModal('minigame')}
      />
      <AchievementModal
        open={modal === 'achievements'}
        onClose={() => setModal(null)}
        save={save}
        onUpdateSave={onUpdateSave}
      />
      <MinigameModal
        open={modal === 'minigame'}
        onClose={() => setModal(null)}
        save={save}
        onUpdateSave={onUpdateSave}
      />
      <AccountSwitchModal
        open={modal === 'accounts'}
        onClose={() => setModal(null)}
        activeSlotId={activeSlotId}
        accountsMeta={accountsMeta}
        save={save}
        onUpdateSave={onUpdateSave}
        onSwitchSlot={(slotId) => {
          setModal(null);
          onSwitchSlot(slotId, { goTitleIfNew: true });
        }}
        onResetSlot={onResetSlot}
        reduceMotion={save.reduceMotion}
      />

      {/* UNIFIED SETTINGS & PAUSE DIALOG */}
      <StoryDialog
        open={modal === 'settings'}
        onClose={() => setModal(null)}
        title="遊戲設定與暫停選單"
        iconName="sparkle"
        maxWidth="720px"
      >
        <p className="hint-note">
          遊戲目前已暫停！你可以在這裡調整注音輔助、年級難度、發音速度、音樂音效，或切換勇者檔案。
        </p>
        <div className="settings-grid">
          <div className="settings-row-card pixel-subpanel">
            <strong>ㄅㄆㄇㄈ 注音符號輔助</strong>
            <small>開啟後全站國字自動顯示可愛注音</small>
            <button
              type="button"
              aria-pressed={Boolean(save.zhuyinEnabled)}
              className={`pixel-btn pixel-btn-sm ${save.zhuyinEnabled ? 'pixel-btn-gold' : ''}`}
              onClick={() => {
                playSfx('tap');
                onUpdateSave({ zhuyinEnabled: !save.zhuyinEnabled });
              }}
            >
              <PixelIcon name="book" size={18} />
              <span>{save.zhuyinEnabled ? '注音：開啟中' : '注音：已關閉'}</span>
            </button>
          </div>

          <div className="settings-row-card pixel-subpanel">
            <strong>英文朗讀語速</strong>
            <small>慢速模式適合初學聽辨每個音節</small>
            <button
              type="button"
              aria-pressed={Boolean(save.speechSlow)}
              className={`pixel-btn pixel-btn-sm ${save.speechSlow ? 'pixel-btn-secondary' : ''}`}
              onClick={() => {
                playSfx('tap');
                onUpdateSave({ speechSlow: !save.speechSlow });
              }}
            >
              <PixelIcon name={save.speechSlow ? 'turtle' : 'speaker'} size={18} />
              <span>{save.speechSlow ? '慢速清晰朗讀' : '正常自然語速'}</span>
            </button>
          </div>

          <div className="settings-row-card pixel-subpanel">
            <strong>背景音樂與音效</strong>
            <small>發音朗讀時背景音樂會自動降低音量</small>
            <div className="pixel-tabs">
              <button
                type="button"
                aria-pressed={Boolean(save.bgmEnabled)}
                className={`pixel-btn pixel-btn-sm ${save.bgmEnabled ? 'pixel-btn-primary' : ''}`}
                onClick={toggleBgm}
              >
                <PixelIcon name={save.bgmEnabled ? 'music' : 'musicOff'} size={18} />
                <span>{save.bgmEnabled ? '音樂開' : '音樂關'}</span>
              </button>
              <button
                type="button"
                aria-pressed={!save.sfxMuted}
                className={`pixel-btn pixel-btn-sm ${!save.sfxMuted ? 'pixel-btn-primary' : ''}`}
                onClick={() => onUpdateSave({ sfxMuted: !save.sfxMuted })}
              >
                <PixelIcon name={save.sfxMuted ? 'sfxOff' : 'sfx'} size={18} />
                <span>{save.sfxMuted ? '音效關' : '音效開'}</span>
              </button>
            </div>
          </div>

          <div className="settings-row-card pixel-subpanel">
            <strong>動態與無障礙減敏模式</strong>
            <small>減少天氣粒子與戰鬥等待時間</small>
            <button
              type="button"
              aria-pressed={Boolean(save.reduceMotion)}
              className={`pixel-btn pixel-btn-sm ${save.reduceMotion ? 'pixel-btn-gold' : ''}`}
              onClick={() => onUpdateSave({ reduceMotion: !save.reduceMotion })}
            >
              <PixelIcon name={save.reduceMotion ? 'play' : 'pause'} size={18} />
              <span>{save.reduceMotion ? '快節奏減敏模式' : '完整像素動態'}</span>
            </button>
          </div>

          <div className="settings-row-card pixel-subpanel">
            <strong>切換玩家存檔／修改名字</strong>
            <small>目前勇者：{save.heroName}（連擊 x{save.currentCombo || 0}）</small>
            <button
              type="button"
              className="pixel-btn pixel-btn-sm"
              onClick={() => {
                playSfx('tap');
                setModal('accounts');
              }}
            >
              <PixelIcon name="switchUser" size={18} />
              <span>管理檔案與改名</span>
            </button>
          </div>

          <div className="settings-row-card pixel-subpanel">
            <strong>返回標題主畫面</strong>
            <small>進度已自動儲存於瀏覽器</small>
            <button
              type="button"
              className="pixel-btn pixel-btn-sm pixel-btn-ghost"
              onClick={() => {
                playSfx('tap');
                setModal(null);
                persistCurrentPosition();
                onReturnTitle();
              }}
            >
              <PixelIcon name="home" size={18} />
              <span>回到主畫面</span>
            </button>
          </div>
        </div>
      </StoryDialog>
    </div>
  );
}
