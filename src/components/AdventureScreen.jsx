import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTERS, WORDS } from '../data/curriculum.js';
import { CHAPTER_STORIES, EPILOGUE_SCRIPT, PROLOGUE_SCRIPT } from '../data/storyData.js';
import { getHeroBonusStats, getPetStage } from '../data/itemsAndPets.js';
import {
  HeroSpriteCanvas,
  NpcSpriteCanvas,
  PixelIcon,
  PixelWordIcon,
  useAssetManifest,
} from '../art/spriteLoader.js';
import { bgmPlayer, playSfx, setSfxMuted, speakChinese, speakEnglish, unlockAudio } from '../utils/audio.js';
import { genListenQuestion } from '../utils/questionGen.js';
import { xpForNextLevel } from '../utils/storage.js';
import { createChapterWeather, drawChapterWeather } from '../utils/weatherParticles.js';
import StoryDialog from './StoryDialog.jsx';
import StoryCutsceneModal from './StoryCutsceneModal.jsx';
import InteriorScene from './InteriorScene.jsx';
import { WardrobePanel } from './WardrobeModal.jsx';
import { PetPanel } from './PetModal.jsx';
import WordBookModal from './WordBookModal.jsx';
import AchievementModal from './AchievementModal.jsx';
import MinigameModal from './MinigameModal.jsx';
import AccountSwitchModal from './AccountSwitchModal.jsx';

const LANE_WIDTH = 1800;
const CANVAS_W = 480;
const CANVAS_H = 224;
const ROAD_Y = 189;
const FOOT_Y = 206;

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

  const [modal, setModal] = useState(null); // 'map' | 'wordbook' | 'achievements' | 'minigame' | 'accounts'
  const [interiorType, setInteriorType] = useState(null); // null | 'rest' | 'wardrobe' | 'pets'
  const [wardrobeTab, setWardrobeTab] = useState('hat');
  const [previewEquipped, setPreviewEquipped] = useState(save.equipped);
  const [selectedPetId, setSelectedPetId] = useState(save.activePetId || 'pip');
  const [npcDialog, setNpcDialog] = useState(null);
  const [restBanner, setRestBanner] = useState(null);
  const [chestQuiz, setChestQuiz] = useState(null);
  const [chestFeedback, setChestFeedback] = useState('');
  const [nearPrompt, setNearPrompt] = useState(null);
  const [cutscene, setCutscene] = useState(null); // { title, pages, seenId? }

  const chapter = useMemo(
    () => CHAPTERS.find((c) => c.id === save.currentChapter) || CHAPTERS[0],
    [save.currentChapter]
  );
  const bossDefeated = save.defeatedNodes.includes(chapter.boss.id);
  const weatherRef = useRef(createChapterWeather(chapter.id, LANE_WIDTH));

  const bonuses = getHeroBonusStats(save.equipped);
  const maxHp = save.baseMaxHp + bonuses.maxHp;
  const nextXp = xpForNextLevel(save.level);
  const petData = save.pets?.[save.activePetId] || { unlocked: true, xp: 0 };
  const petStage = getPetStage(petData.xp || 0);
  const unclaimedAchCount = Math.max(
    0,
    (save.achievements?.unlocked?.length || 0) - (save.achievements?.claimed?.length || 0)
  );

  // Refs to keep main rAF loop stable without frequent teardown
  const saveRef = useRef(save);
  saveRef.current = save;
  const chapterPositionsRef = useRef(save.chapterPositions || {});
  chapterPositionsRef.current = save.chapterPositions || {};
  const blockedRef = useRef(false);
  blockedRef.current = Boolean(modal || interiorType || chestQuiz || npcDialog || cutscene);

  useEffect(() => {
    setPreviewEquipped(save.equipped);
  }, [save.equipped]);

  useEffect(() => {
    setSfxMuted(save.sfxMuted);
  }, [save.sfxMuted]);

  useEffect(() => {
    if (save.bgmEnabled) bgmPlayer.start();
  }, [save.bgmEnabled]);

  // Clear movement keys when any overlay opens or window loses focus (P0 touch/key fix)
  const clearKeys = useCallback(() => {
    keysRef.current.left = false;
    keysRef.current.right = false;
  }, []);

  useEffect(() => {
    if (modal || interiorType || chestQuiz || npcDialog || cutscene) {
      clearKeys();
    }
  }, [modal, interiorType, chestQuiz, npcDialog, cutscene, clearKeys]);

  useEffect(() => {
    window.addEventListener('blur', clearKeys);
    return () => window.removeEventListener('blur', clearKeys);
  }, [clearKeys]);

  // Rebuild weather pool & restore saved hero position + trigger story cutscenes on chapter change
  useEffect(() => {
    weatherRef.current = createChapterWeather(chapter.id, LANE_WIDTH);
    const savedX = chapterPositionsRef.current?.[chapter.id] ?? 250;
    heroXRef.current = savedX;
    petXRef.current = Math.max(55, savedX - 44);
    walkTargetRef.current = null;
    pendingInteractRef.current = null;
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
  }, [chapter.id, chapter.name, chapter.order]);

  const persistCurrentPosition = useCallback(() => {
    const curX = Math.round(heroXRef.current);
    onUpdateSave((prev) => ({
      chapterPositions: { ...(prev.chapterPositions || {}), [chapter.id]: curX },
    }));
  }, [chapter.id, onUpdateSave]);

  // Build interactive world nodes for current chapter
  const nodes = useMemo(() => {
    return [
      { kind: 'rest', id: `${chapter.id}_rest`, label: chapter.restBuilding.name, x: chapter.restBuilding.x },
      { kind: 'npc', id: chapter.npc.id, label: chapter.npc.name, x: chapter.npc.x },
      { kind: 'shop', id: `${chapter.id}_shop`, label: chapter.shopStall.name, x: chapter.shopStall.x },
      {
        kind: 'chest',
        id: chapter.chest.id,
        label: save.openedChests.includes(chapter.chest.id) ? '已開啟的寶箱' : '單字寶箱',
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
        defeated: save.defeatedNodes.includes(chapter.boss.id),
      },
    ];
  }, [chapter, save.openedChests, save.defeatedNodes]);

  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;

  const triggerNodeInteraction = useCallback(
    (node) => {
      if (!node) return;
      unlockAudio();
      if (node.kind === 'rest') {
        playSfx('tap');
        setInteriorType('rest');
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
        // Castle post-game Mote easter egg!
        if (chapter.id === 'castle' && isCleared && EPILOGUE_SCRIPT?.revisitEasterEgg) {
          const egg = EPILOGUE_SCRIPT.revisitEasterEgg;
          linesZh = [...linesZh, `${egg.speakerName}：${egg[gradeKey]}`];
        }
        const cleaned = linesZh.map((l) => l.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, '$1'));
        speakChinese(cleaned.join(' '), { slow: saveRef.current.speechSlow });
        setNpcDialog({
          ...chapter.npc,
          linesZh: cleaned,
        });
      } else if (node.kind === 'shop') {
        playSfx('tap');
        setInteriorType('wardrobe');
      } else if (node.kind === 'chest') {
        if (node.opened) {
          playSfx('tap');
          setRestBanner({
            title: '空寶箱',
            zh: '這個寶箱的金幣與果實已經收進背包囉！',
          });
          return;
        }
        playSfx('tap');
        chestSubmittingRef.current = false;
        const q = genListenQuestion(chapter.id, saveRef.current.difficulty, saveRef.current.wrongWords);
        speakEnglish(q.target.word, { slow: saveRef.current.speechSlow });
        setChestFeedback('');
        setChestQuiz({ q, chest: chapter.chest });
      } else if (node.kind === 'monster' || node.kind === 'boss') {
        if (node.defeated) return;
        playSfx('hit');
        persistCurrentPosition();
        onStartBattle(node.enemy);
      }
    },
    [chapter, onStartBattle, persistCurrentPosition]
  );

  const triggerNodeRef = useRef(triggerNodeInteraction);
  triggerNodeRef.current = triggerNodeInteraction;

  // Keyboard movement listeners
  useEffect(() => {
    const onKeyDown = (e) => {
      if (blockedRef.current) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysRef.current.left = true;
        walkTargetRef.current = null;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysRef.current.right = true;
        walkTargetRef.current = null;
      } else if (e.key === ' ' || e.key === 'Enter') {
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
  }, [nearPrompt]);

  // Main 16-bit Pixel World Render & Movement Loop (480x224) — decoupled from modal/save churn!
  useEffect(() => {
    if (interiorType) return undefined;
    const canvas = canvasRef.current;
    if (!canvas || !manifest?._images) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    let rafId = 0;
    let lastTs = performance.now();

    const frameLoop = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const curSave = saveRef.current;
      const t = curSave.reduceMotion ? 0 : now / 1000;
      const curNodes = nodesRef.current;

      let moving = false;
      const speed = 155;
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
      petXRef.current += (desiredPetX - petXRef.current) * Math.min(1, dt * 6.5);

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
      if (bgImg) {
        const bgMaxScroll = bgImg.width - CANVAS_W;
        const bgOffset = Math.floor((camX / (LANE_WIDTH - CANVAS_W)) * bgMaxScroll);
        ctx.drawImage(bgImg, bgOffset, 0, CANVAS_W, CANVAS_H, 0, 0, CANVAS_W, CANVAS_H);
      }

      // --- LAYER 2: 16-bit Cobblestone Road & Tufted Wildflower Verge ---
      ctx.fillStyle = 'rgba(43, 27, 36, 0.25)';
      ctx.fillRect(0, ROAD_Y - 12, CANVAS_W, 2);
      ctx.fillStyle = chapter.grassColor;
      ctx.fillRect(0, ROAD_Y - 10, CANVAS_W, 7);
      ctx.fillStyle = chapter.roadColor;
      ctx.fillRect(0, ROAD_Y - 3, CANVAS_W, CANVAS_H - (ROAD_Y - 3));
      ctx.fillStyle = '#2b1b24';
      ctx.fillRect(0, ROAD_Y - 4, CANVAS_W, 2);

      const startTile = Math.floor(camX / 24) * 24;
      for (let wx = startTile; wx < camX + CANVAS_W + 24; wx += 24) {
        const sx = Math.floor(wx - camX);
        const tileIdx = Math.abs(Math.floor(wx / 24));
        // Rounded cobblestone stepping stones with warm dark bottom edge
        ctx.fillStyle = 'rgba(43, 27, 36, 0.28)';
        ctx.fillRect(sx + 3, ROAD_Y + 7, 11, 5);
        ctx.fillStyle = 'rgba(255, 245, 224, 0.34)';
        ctx.fillRect(sx + 3, ROAD_Y + 5, 10, 5);
        ctx.fillStyle = 'rgba(232, 217, 197, 0.24)';
        ctx.fillRect(sx + 4, ROAD_Y + 6, 6, 2);
        if (tileIdx % 2 === 1) {
          ctx.fillStyle = 'rgba(43, 27, 36, 0.22)';
          ctx.fillRect(sx + 15, ROAD_Y + 18, 9, 4);
          ctx.fillStyle = 'rgba(255, 245, 224, 0.24)';
          ctx.fillRect(sx + 15, ROAD_Y + 16, 8, 4);
        } else {
          ctx.fillStyle = 'rgba(43, 27, 36, 0.22)';
          ctx.fillRect(sx + 6, ROAD_Y + 23, 5, 3);
        }
        // Tufted grass blades overhanging road border + tiny wildflowers
        ctx.fillStyle = chapter.grassColor;
        ctx.fillRect(sx + 2, ROAD_Y - 4, 4, 3);
        ctx.fillRect(sx + 14, ROAD_Y - 4, 3, 2);
        if (tileIdx % 2 === 0) {
          ctx.fillStyle = '#2b1b24';
          ctx.fillRect(sx + 8, ROAD_Y - 9, 5, 5);
          ctx.fillStyle = tileIdx % 4 === 0 ? '#fff5dc' : '#ffa2b2';
          ctx.fillRect(sx + 9, ROAD_Y - 8, 3, 3);
          ctx.fillStyle = '#ffd269';
          ctx.fillRect(sx + 10, ROAD_Y - 7, 1, 1);
        }
      }

      const drawShadow = (sx, y, w) => {
        ctx.fillStyle = 'rgba(43, 27, 36, 0.35)';
        ctx.fillRect(Math.floor(sx - w / 2), y - 2, w, 4);
      };

      // --- LAYER 3: Integrated Scene Markers, NPC, Chest, Monsters, Boss ---
      for (const nd of curNodes) {
        const sx = Math.floor(nd.x - camX);
        if (sx < -90 || sx > CANVAS_W + 90) continue;

        if (nd.kind === 'rest') {
          const signInfo = manifest.props.rest_signpost || manifest.props.rest_house;
          const signImg = signInfo ? manifest._images[signInfo.sheet] : null;
          const sw = signInfo?.frameW || 40;
          const sh = signInfo?.frameH || 48;
          const sFr = curSave.reduceMotion ? 0 : Math.floor(t * 4) % (signInfo?.frames || 4);
          drawShadow(sx, ROAD_Y + 3, 26);
          if (!curSave.reduceMotion) {
            const pulse = 0.14 + Math.sin(t * 3.5) * 0.05;
            ctx.fillStyle = `rgba(255, 226, 128, ${pulse})`;
            ctx.fillRect(sx - 18, ROAD_Y - 34, 14, 14);
          }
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
          const fr = nd.opened
            ? curSave.reduceMotion
              ? 2
              : 2 + (Math.floor(t * 3) % 2)
            : curSave.reduceMotion
              ? 0
              : Math.floor(t * 2.5) % 2;
          drawShadow(sx, FOOT_Y, 24);
          if (chImg) {
            ctx.drawImage(chImg, fr * cw, 0, cw, ch, sx - Math.floor(cw / 2), FOOT_Y - 30, cw, ch);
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
          const bInfo = manifest.monsters[nd.enemy.spriteId];
          const bImg = bInfo ? manifest._images[bInfo.sheet] : null;
          const bw = bInfo?.frameW || 64;
          const bh = bInfo?.frameH || 64;
          if (!nd.defeated && bImg) {
            const fr = curSave.reduceMotion ? 0 : Math.floor(t * 4) % 4;
            drawShadow(sx + 2, FOOT_Y, 40);
            ctx.drawImage(bImg, fr * bw, 0, bw, bh, sx - Math.floor(bw / 2), FOOT_Y - 60, bw, bh);
          }
        }
      }

      // --- LAYER 4: Companion Pet + Hero (grounded at FOOT_Y) ---
      const petSx = Math.floor(petXRef.current - camX);
      const curPetId = curSave.activePetId || 'pip';
      const curPetStage = getPetStage(curSave.pets?.[curPetId]?.xp || 0);
      const petInfo = manifest.pets[curPetId];
      const petImg = petInfo ? manifest._images[petInfo[`s${curPetStage}`]] : null;
      const pw = petInfo?.frameW || 32;
      const ph = petInfo?.frameH || 32;
      if (petImg) {
        const pFr = curSave.reduceMotion ? 0 : Math.floor(t * 5) % 4;
        const hopY = curSave.reduceMotion ? 0 : Math.round(Math.abs(Math.sin(t * 4)) * -2);
        drawShadow(petSx, FOOT_Y, 18);
        ctx.save();
        if (facingRef.current === -1) {
          ctx.translate(petSx + Math.floor(pw / 2), FOOT_Y - 29 + hopY);
          ctx.scale(-1, 1);
          ctx.drawImage(petImg, pFr * pw, 0, pw, ph, 0, 0, pw, ph);
        } else {
          ctx.drawImage(petImg, pFr * pw, 0, pw, ph, petSx - Math.floor(pw / 2), FOOT_Y - 29 + hopY, pw, ph);
        }
        ctx.restore();
      }

      const heroSx = Math.floor(heroXRef.current - camX);
      const hw = manifest.hero.frameW || 48;
      const hh = manifest.hero.frameH || 48;
      const heroPose = moving ? manifest.hero.poses.walk : manifest.hero.poses.idle;
      const heroFr = curSave.reduceMotion
        ? heroPose[0]
        : heroPose[Math.floor(t * (moving ? 8 : 4)) % heroPose.length];

      drawShadow(heroSx, FOOT_Y, 26);
      ctx.save();
      if (facingRef.current === -1) {
        ctx.translate(heroSx + Math.floor(hw / 2), FOOT_Y - 45);
        ctx.scale(-1, 1);
      } else {
        ctx.translate(heroSx - Math.floor(hw / 2), FOOT_Y - 45);
      }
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
          ctx.drawImage(lImg, heroFr * hw, 0, hw, hh, 0, 0, hw, hh);
        }
      }
      ctx.restore();

      if (moving && !curSave.reduceMotion) {
        ctx.fillStyle = 'rgba(255, 248, 235, 0.7)';
        ctx.fillRect(heroSx - facingRef.current * 12, FOOT_Y - 3, 4, 3);
      }

      // --- LAYER 5: Dynamic Chapter Weather & Animated Landmarks ---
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

      if (!curSave.reduceMotion) {
        rafId = requestAnimationFrame(frameLoop);
      }
    };

    rafId = requestAnimationFrame(frameLoop);
    return () => cancelAnimationFrame(rafId);
  }, [manifest, chapter, save.reduceMotion, interiorType]);

  const handleCanvasClick = (e) => {
    unlockAudio();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickCanvasX = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const camX = Math.max(0, Math.min(LANE_WIDTH - CANVAS_W, heroXRef.current - CANVAS_W / 2));
    const worldX = Math.max(55, Math.min(LANE_WIDTH - 65, camX + clickCanvasX));

    const hitNode = nodes.find(
      (nd) =>
        !((nd.kind === 'monster' || nd.kind === 'boss') && nd.defeated) &&
        Math.abs(worldX - nd.x) <= 46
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
      speakEnglish(chestQuiz.q.target.word, { slow: true });
      setChestFeedback(`再聽一次喔！提示：這個單字唸作「${chestQuiz.q.target.word}」（${chestQuiz.q.target.syllables}）`);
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
    const msg = `冒險日記：目前已收集 ${save.collectedWords.length} 個單字、戰勝 ${save.stats.battlesWon} 場戰鬥、最高連擊 COMBO x${save.stats.maxCombo || 0}！`;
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
      unlockAudio();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      walkTargetRef.current = null;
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

  return (
    <div className={`game-shell ${save.reduceMotion ? 'reduce-motion' : ''}`}>
      {/* TOP PIXEL HUD */}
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
                <PixelIcon name="heart" size={18} />
                <div className="pixel-bar hud-bar">
                  <div
                    className="pixel-bar-fill bar-hp"
                    style={{ width: `${Math.max(0, Math.min(100, (save.hp / maxHp) * 100))}%` }}
                  />
                </div>
                <span className="bar-num">{save.hp}/{maxHp}</span>
              </div>
              <div className="hud-bar-item">
                <PixelIcon name="star" size={18} />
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
          <span className="res-pill">
            <PixelIcon name="coin" size={20} />
            <strong>{save.gold}</strong>
          </span>
          <span className="res-pill">
            <PixelIcon name="berry" size={20} />
            <strong>{save.berries}</strong>
          </span>
        </div>

        <div className="hud-toggles">
          <button
            type="button"
            className="pixel-btn pixel-btn-xs"
            onClick={() => {
              playSfx('tap');
              onUpdateSave({ difficulty: save.difficulty === 'high' ? 'low' : 'high' });
            }}
            title="切換年級難度"
          >
            <PixelIcon name="bolt" size={16} />
            <span>{save.difficulty === 'high' ? '3-6年級' : '1-2年級'}</span>
          </button>

          <button
            type="button"
            className={`pixel-btn pixel-btn-xs ${save.speechSlow ? 'pixel-btn-secondary' : ''}`}
            onClick={() => {
              playSfx('tap');
              onUpdateSave({ speechSlow: !save.speechSlow });
            }}
            title="切換英文朗讀速度"
          >
            <PixelIcon name={save.speechSlow ? 'turtle' : 'speaker'} size={16} />
            <span>{save.speechSlow ? '慢速' : '正常'}</span>
          </button>

          <button
            type="button"
            className="pixel-btn pixel-btn-xs"
            onClick={() => onUpdateSave({ sfxMuted: !save.sfxMuted })}
            aria-label={save.sfxMuted ? '開啟音效' : '靜音音效'}
            title="音效開關"
          >
            <PixelIcon name={save.sfxMuted ? 'sfxOff' : 'sfx'} size={16} />
          </button>

          <button
            type="button"
            className={`pixel-btn pixel-btn-xs ${save.bgmEnabled ? 'pixel-btn-primary' : ''}`}
            onClick={toggleBgm}
            aria-label={save.bgmEnabled ? '暫停背景音樂' : '播放背景音樂'}
            title="背景音樂開關"
          >
            <PixelIcon name={save.bgmEnabled ? 'music' : 'musicOff'} size={16} />
          </button>

          <button
            type="button"
            className={`pixel-btn pixel-btn-xs ${save.reduceMotion ? 'pixel-btn-gold' : ''}`}
            onClick={() => onUpdateSave({ reduceMotion: !save.reduceMotion })}
            aria-label={save.reduceMotion ? '恢復場景動態' : '暫停場景動態'}
            title="暫停或開啟背景動態效果"
          >
            <PixelIcon name={save.reduceMotion ? 'play' : 'pause'} size={16} />
            <span>{save.reduceMotion ? '靜態' : '動態'}</span>
          </button>

          <button
            type="button"
            className="pixel-btn pixel-btn-xs"
            onClick={() => {
              playSfx('tap');
              persistCurrentPosition();
              setModal('accounts');
            }}
            aria-label="切換玩家檔案"
            title="切換帳號檔案"
          >
            <PixelIcon name="switchUser" size={16} />
          </button>

          <button
            type="button"
            className="pixel-btn pixel-btn-xs"
            onClick={() => {
              playSfx('tap');
              persistCurrentPosition();
              onReturnTitle();
            }}
            aria-label="回到主畫面"
            title="回到主畫面"
          >
            <PixelIcon name="home" size={16} />
          </button>
        </div>
      </header>

      {/* MAIN WORLD OR ENTERABLE INTERIOR STAGE */}
      {interiorType ? (
        <main className="stage-card pixel-panel">
          <div className="stage-banner-strip">
            <div>
              <strong>
                {interiorType === 'rest' && chapter.restBuilding.name}
                {interiorType === 'wardrobe' && '勇者換裝試衣間'}
                {interiorType === 'pets' && '精靈溫室花房'}
              </strong>
              <span className="banner-en"> — 點擊室內家具或走動按空白鍵互動</span>
            </div>
            <button
              type="button"
              className="pixel-btn pixel-btn-xs pixel-btn-danger"
              onClick={() => {
                playSfx('tap');
                setInteriorType(null);
              }}
            >
              <PixelIcon name="home" size={16} />
              <span>走出小屋</span>
            </button>
          </div>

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
            onPetCheer={(pid) => {
              const p = save.pets?.[pid];
              if (p?.unlocked) playSfx('pet');
            }}
            onExit={() => {
              playSfx('tap');
              setInteriorType(null);
            }}
          />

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

          {interiorType === 'wardrobe' && (
            <WardrobePanel
              save={save}
              onUpdateSave={onUpdateSave}
              activeTab={wardrobeTab}
              onTabChange={setWardrobeTab}
              previewEquipped={previewEquipped}
              onPreviewChange={setPreviewEquipped}
              showPreviewCard={false}
            />
          )}

          {interiorType === 'pets' && (
            <PetPanel
              save={save}
              onUpdateSave={onUpdateSave}
              selectedId={selectedPetId}
              onSelectId={setSelectedPetId}
              showShowcase={false}
            />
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
              點擊場景建築／怪物，或使用鍵盤方向鍵移動並按空白鍵互動
            </span>
          </div>

          <div className="world-canvas-container">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onClick={handleCanvasClick}
              className="world-canvas pixel-art"
              aria-label={`${chapter.name} 橫向冒險舞台`}
            />

            {nearPrompt && !npcDialog && !chestQuiz && !cutscene && (
              <button
                type="button"
                className="floating-interact-pill pixel-btn pixel-btn-gold"
                onClick={() => triggerNodeInteraction(nearPrompt)}
              >
                <PixelIcon
                  name={
                    nearPrompt.kind === 'rest'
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
                  {nearPrompt.kind === 'npc' && `對話：${nearPrompt.label}`}
                  {nearPrompt.kind === 'shop' && `走進 ${nearPrompt.label}`}
                  {nearPrompt.kind === 'chest' && (nearPrompt.opened ? '已開啟的寶箱' : '打開單字寶箱')}
                  {(nearPrompt.kind === 'monster' || nearPrompt.kind === 'boss') && `挑戰 ${nearPrompt.label}`}
                </span>
              </button>
            )}
          </div>

          <div className="stage-bottom-bar">
            <div className="walk-controls">
              <button type="button" className="pixel-btn pixel-btn-md" {...bindWalkHandlers('left')}>
                <PixelIcon name="arrowLeft" size={20} />
                <span>往左走</span>
              </button>
              <button type="button" className="pixel-btn pixel-btn-md" {...bindWalkHandlers('right')}>
                <span>往右走</span>
                <PixelIcon name="arrowRight" size={20} />
              </button>
            </div>

            <nav className="main-nav-buttons" aria-label="遊戲功能選單">
              <button
                type="button"
                className="pixel-btn pixel-btn-md pixel-btn-secondary"
                onClick={() => {
                  playSfx('tap');
                  setModal('map');
                }}
              >
                <PixelIcon name="map" size={20} />
                <span>世界地圖</span>
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn-md pixel-btn-primary"
                onClick={() => {
                  playSfx('tap');
                  setInteriorType('wardrobe');
                }}
              >
                <PixelIcon name="wardrobe" size={20} />
                <span>換裝試衣間</span>
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn-md pixel-btn-gold"
                onClick={() => {
                  playSfx('tap');
                  setInteriorType('pets');
                }}
              >
                <PixelIcon name="egg" size={20} />
                <span>精靈溫室</span>
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn-md"
                onClick={() => {
                  playSfx('tap');
                  setModal('wordbook');
                }}
              >
                <PixelIcon name="book" size={20} />
                <span>單字圖鑑 ({save.collectedWords.length})</span>
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn-md"
                onClick={() => {
                  playSfx('tap');
                  setModal('minigame');
                }}
              >
                <PixelIcon name="gamepad" size={20} />
                <span>複習遊戲</span>
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn-md"
                onClick={() => {
                  playSfx('tap');
                  setModal('achievements');
                }}
              >
                <PixelIcon name="trophy" size={20} />
                <span>獎盃{unclaimedAchCount > 0 ? ` (${unclaimedAchCount}可領)` : ''}</span>
              </button>
            </nav>
          </div>
        </main>
      )}

      {/* REST / TREASURE BANNER */}
      {restBanner && (
        <div className="toast-banner pixel-panel" role="status" aria-live="polite">
          <PixelIcon name="heart" size={24} />
          <div>
            <strong>{restBanner.title}</strong>
            <p>{restBanner.zh}</p>
          </div>
          <button type="button" className="pixel-btn pixel-btn-xs" onClick={() => setRestBanner(null)}>
            太棒了
          </button>
        </div>
      )}

      {/* NPC DIALOGUE POPUP */}
      {npcDialog && (
        <section className="npc-dialogue-box pixel-panel" aria-label="NPC 對話" role="status">
          <div className="npc-portrait-wrap">
            <NpcSpriteCanvas npcId={npcDialog.id} pose="talk" scale={3} paused={save.reduceMotion} />
          </div>
          <div className="npc-text-col">
            <h2>{npcDialog.name}</h2>
            {npcDialog.linesZh.map((line, i) => (
              <p key={i} className="npc-zh-main">{line}</p>
            ))}
          </div>
          <div className="npc-actions">
            <button
              type="button"
              className="pixel-btn pixel-btn-sm pixel-btn-secondary"
              onClick={() => speakChinese(npcDialog.linesZh.join(' '), { slow: save.speechSlow })}
            >
              <PixelIcon name="speaker" size={18} />
              <span>再聽一次</span>
            </button>
            <button
              type="button"
              className="pixel-btn pixel-btn-sm pixel-btn-primary"
              onClick={() => {
                playSfx('tap');
                setNpcDialog(null);
              }}
            >
              我知道了
            </button>
          </div>
        </section>
      )}

      {/* CHEST MINI RIDDLE POPUP */}
      <StoryDialog
        open={Boolean(chestQuiz)}
        onClose={() => setChestQuiz(null)}
        title="單字寶箱小考驗"
        iconName="chest"
        maxWidth="620px"
      >
        {chestQuiz && (
          <div className="chest-quiz-wrap">
            <p className="chest-lead">聽聽寶箱裡的英文咒語，選對圖案即可開啟寶藏！</p>
            <div className="audio-replay-row">
              <button
                type="button"
                className="pixel-btn pixel-btn-secondary"
                onClick={() => speakEnglish(chestQuiz.q.target.word, { slow: false })}
              >
                <PixelIcon name="speaker" size={20} />
                <span>播放單字</span>
              </button>
              <button
                type="button"
                className="pixel-btn"
                onClick={() => speakEnglish(chestQuiz.q.target.word, { slow: true })}
              >
                <PixelIcon name="turtle" size={20} />
                <span>慢速發音</span>
              </button>
            </div>

            <div className="chest-options-grid">
              {chestQuiz.q.options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className="choice-card pixel-subpanel"
                  onClick={() => handleChestAnswer(opt)}
                >
                  <PixelWordIcon wordId={opt.id} size={48} alt={opt.word} />
                  <strong>{opt.zh}</strong>
                </button>
              ))}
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
          <div className="map-top-actions">
            <button
              type="button"
              className="pixel-btn pixel-btn-xs"
              onClick={() => {
                playSfx('tap');
                setModal(null);
                setCutscene({ title: '序章：失聲的 Wordia 王國', pages: PROLOGUE_SCRIPT });
              }}
            >
              重看序章故事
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
                        <PixelIcon name="crown" size={14} /> 已通關
                      </span>
                    )}
                  </div>
                  <p className="item-en">{ch.enName}</p>
                  <p className="map-desc">{ch.themeDesc}</p>
                  <button
                    type="button"
                    disabled={!unlocked}
                    className={`pixel-btn pixel-btn-sm ${isCur ? 'pixel-btn-ghost' : 'pixel-btn-primary'}`}
                    onClick={() => {
                      playSfx('tap');
                      persistCurrentPosition();
                      onUpdateSave({ currentChapter: ch.id });
                      setModal(null);
                    }}
                  >
                    {!unlocked ? (
                      <>
                        <PixelIcon name="lock" size={16} />
                        <span>打敗前一關 Boss 解鎖</span>
                      </>
                    ) : isCur ? (
                      '目前所在章節'
                    ) : (
                      '傳送前往此章節'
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
                      重置本章怪物
                    </button>
                  )}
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
        onSwitchSlot={(slotId) => {
          setModal(null);
          onSwitchSlot(slotId, { goTitleIfNew: true });
        }}
        onResetSlot={onResetSlot}
        reduceMotion={save.reduceMotion}
      />
    </div>
  );
}
