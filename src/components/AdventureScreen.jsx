import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTERS } from '../data/curriculum.js';
import { getHeroBonusStats, getPetStage } from '../data/itemsAndPets.js';
import {
  HeroSpriteCanvas,
  NpcSpriteCanvas,
  PixelIcon,
  PixelWordIcon,
  useAssetManifest,
} from '../art/spriteLoader.js';
import { bgmPlayer, playSfx, setSfxMuted, speakChinese, speakEnglish } from '../utils/audio.js';
import { genListenQuestion } from '../utils/questionGen.js';
import { xpForNextLevel } from '../utils/storage.js';
import StoryDialog from './StoryDialog.jsx';
import WardrobeModal from './WardrobeModal.jsx';
import PetModal from './PetModal.jsx';
import WordBookModal from './WordBookModal.jsx';

const LANE_WIDTH = 1800;
const CANVAS_W = 480;
const CANVAS_H = 224;
const ROAD_Y = 189;
const FOOT_Y = 206;

export default function AdventureScreen({ save, onUpdateSave, onStartBattle, onReturnTitle }) {
  const manifest = useAssetManifest();
  const canvasRef = useRef(null);
  const initialChapter = save.currentChapter || 'orchard';
  const initialX = save.chapterPositions?.[initialChapter] ?? 250;
  const heroXRef = useRef(initialX);
  const petXRef = useRef(Math.max(55, initialX - 44));
  const facingRef = useRef(1); // 1 right, -1 left
  const walkTargetRef = useRef(null);
  const pendingInteractRef = useRef(null);
  const keysRef = useRef({ left: false, right: false });
  const lastStepSfxRef = useRef(0);
  const chapterPositionsRef = useRef(save.chapterPositions || {});
  chapterPositionsRef.current = save.chapterPositions || {};

  const [modal, setModal] = useState(null); // 'map' | 'wardrobe' | 'pets' | 'wordbook'
  const [npcDialog, setNpcDialog] = useState(null);
  const [restBanner, setRestBanner] = useState(null);
  const [chestQuiz, setChestQuiz] = useState(null);
  const [chestFeedback, setChestFeedback] = useState('');
  const [nearPrompt, setNearPrompt] = useState(null);

  const chapter = useMemo(
    () => CHAPTERS.find((c) => c.id === save.currentChapter) || CHAPTERS[0],
    [save.currentChapter]
  );

  const bonuses = getHeroBonusStats(save.equipped);
  const maxHp = save.baseMaxHp + bonuses.maxHp;
  const nextXp = xpForNextLevel(save.level);
  const petData = save.pets?.[save.activePetId] || { unlocked: true, xp: 0 };
  const petStage = getPetStage(petData.xp || 0);

  // Sync SFX mute state
  useEffect(() => {
    setSfxMuted(save.sfxMuted);
  }, [save.sfxMuted]);

  // Restore saved hero position when switching chapters
  useEffect(() => {
    const savedX = chapterPositionsRef.current?.[chapter.id] ?? 250;
    heroXRef.current = savedX;
    petXRef.current = Math.max(55, savedX - 44);
    walkTargetRef.current = null;
    pendingInteractRef.current = null;
    setNpcDialog(null);
    setRestBanner(null);
    setChestQuiz(null);
  }, [chapter.id]);

  const persistCurrentPosition = useCallback(() => {
    const curX = Math.round(heroXRef.current);
    onUpdateSave((prev) => ({
      chapterPositions: { ...(prev.chapterPositions || {}), [chapter.id]: curX },
    }));
  }, [chapter.id, onUpdateSave]);

  // Build interactive world nodes for current chapter
  const nodes = useMemo(() => {
    const list = [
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
    return list;
  }, [chapter, save.openedChests, save.defeatedNodes]);

  const triggerNodeInteraction = useCallback(
    (node) => {
      if (!node) return;
      if (node.kind === 'rest') {
        playSfx('rest');
        onUpdateSave({ hp: maxHp });
        speakChinese(chapter.restBuilding.greetingZh, { slow: save.speechSlow });
        setRestBanner({
          title: chapter.restBuilding.name,
          en: chapter.restBuilding.greetingEn,
          zh: chapter.restBuilding.greetingZh,
        });
      } else if (node.kind === 'npc') {
        playSfx('tap');
        speakChinese(chapter.npc.linesZh.join(' '), { slow: save.speechSlow });
        setNpcDialog(chapter.npc);
      } else if (node.kind === 'shop') {
        playSfx('tap');
        setModal('wardrobe');
      } else if (node.kind === 'chest') {
        if (node.opened) {
          playSfx('tap');
          setRestBanner({
            title: '空寶箱',
            en: 'You already found this treasure!',
            zh: '這個寶箱的金幣與果實已經收進背包囉！',
          });
          return;
        }
        playSfx('tap');
        const q = genListenQuestion(chapter.id, save.difficulty, save.wrongWords);
        speakEnglish(q.target.word, { slow: save.speechSlow });
        setChestFeedback('');
        setChestQuiz({ q, chest: chapter.chest });
      } else if (node.kind === 'monster' || node.kind === 'boss') {
        if (node.defeated) return;
        playSfx('hit');
        persistCurrentPosition();
        onStartBattle(node.enemy);
      }
    },
    [chapter, maxHp, onStartBattle, onUpdateSave, persistCurrentPosition, save.difficulty, save.speechSlow, save.wrongWords]
  );

  // Keyboard movement listeners
  useEffect(() => {
    const onKeyDown = (e) => {
      if (modal || chestQuiz || npcDialog) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysRef.current.left = true;
        walkTargetRef.current = null;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysRef.current.right = true;
        walkTargetRef.current = null;
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (nearPrompt) {
          e.preventDefault();
          triggerNodeInteraction(nearPrompt);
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
  }, [modal, chestQuiz, npcDialog, nearPrompt, triggerNodeInteraction]);

  // Main 16-bit Pixel World Render & Movement Loop (480x224)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !manifest?._images) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    let rafId = 0;
    let lastTs = performance.now();

    const particles = Array.from({ length: 18 }, (_, i) => ({
      x: (i * 107) % LANE_WIDTH,
      y: 25 + ((i * 37) % 130),
      sp: 10 + (i % 4) * 4,
    }));

    const frameLoop = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const t = save.reduceMotion ? 0 : now / 1000;

      // Update Hero horizontal movement
      let moving = false;
      const speed = 155;
      if (!modal && !chestQuiz && !npcDialog) {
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
              triggerNodeInteraction(targetNode);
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

      // Smooth pet trailing behind Hero
      const desiredPetX = heroXRef.current - facingRef.current * 44;
      petXRef.current += (desiredPetX - petXRef.current) * Math.min(1, dt * 6.5);

      // Nearest active node detection (skip defeated monsters/bosses)
      let nearest = null;
      let minDist = 64;
      for (const nd of nodes) {
        if ((nd.kind === 'monster' || nd.kind === 'boss') && nd.defeated) continue;
        const d = Math.abs(heroXRef.current - nd.x);
        if (d < minDist) {
          minDist = d;
          nearest = nd;
        }
      }
      setNearPrompt((prev) => (prev?.id === nearest?.id && prev?.opened === nearest?.opened && prev?.defeated === nearest?.defeated ? prev : nearest));

      // Camera scroll
      const camX = Math.max(0, Math.min(LANE_WIDTH - CANVAS_W, heroXRef.current - CANVAS_W / 2));

      // --- DRAW LAYER 0 & 1: Parallax Pixel Backdrop (640x224) ---
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      const bgImg = manifest._images[chapter.bgPath];
      if (bgImg) {
        const bgMaxScroll = bgImg.width - CANVAS_W;
        const bgOffset = Math.floor((camX / (LANE_WIDTH - CANVAS_W)) * bgMaxScroll);
        ctx.drawImage(bgImg, bgOffset, 0, CANVAS_W, CANVAS_H, 0, 0, CANVAS_W, CANVAS_H);
      }

      // --- DRAW LAYER 2: Crisp Foreground Road Band & Roadside Foliage ---
      ctx.fillStyle = 'rgba(43, 27, 36, 0.25)';
      ctx.fillRect(0, ROAD_Y - 12, CANVAS_W, 2);
      ctx.fillStyle = chapter.grassColor;
      ctx.fillRect(0, ROAD_Y - 10, CANVAS_W, 7);
      ctx.fillStyle = chapter.roadColor;
      ctx.fillRect(0, ROAD_Y - 3, CANVAS_W, CANVAS_H - (ROAD_Y - 3));
      ctx.fillStyle = '#2b1b24';
      ctx.fillRect(0, ROAD_Y - 4, CANVAS_W, 2);

      // Scrolling pixel cobblestones & roadside tufts
      const startTile = Math.floor(camX / 24) * 24;
      for (let wx = startTile; wx < camX + CANVAS_W + 24; wx += 24) {
        const sx = Math.floor(wx - camX);
        ctx.fillStyle = 'rgba(255, 248, 235, 0.22)';
        ctx.fillRect(sx + 4, ROAD_Y + 4, 10, 4);
        ctx.fillStyle = 'rgba(43, 27, 36, 0.16)';
        ctx.fillRect(sx + 14, ROAD_Y + 14, 8, 3);
        // Little flower / grass pixel every 48px
        if ((wx / 24) % 2 === 0) {
          ctx.fillStyle = '#fff5dc';
          ctx.fillRect(sx + 9, ROAD_Y - 8, 3, 3);
        }
      }

      // --- DRAW LAYER 3: World Buildings, Props, NPC, Monsters, Boss ---
      const drawShadow = (sx, y, w) => {
        ctx.fillStyle = 'rgba(43, 27, 36, 0.35)';
        ctx.fillRect(Math.floor(sx - w / 2), y - 2, w, 4);
      };

      for (const nd of nodes) {
        const sx = Math.floor(nd.x - camX);
        if (sx < -80 || sx > CANVAS_W + 80) continue;

        if (nd.kind === 'rest') {
          const house = manifest._images[manifest.props.rest_house.sheet];
          drawShadow(sx, ROAD_Y + 4, 44);
          if (house) {
            ctx.drawImage(house, 0, 0, 56, 56, sx - 28, ROAD_Y + 4 - 52, 56, 56);
          }
          // Animated chimney smoke
          for (let i = 0; i < 3; i += 1) {
            const ph = (t * 0.65 + i * 0.33) % 1;
            ctx.fillStyle = `rgba(255, 248, 235, ${(1 - ph) * 0.85})`;
            ctx.fillRect(
              Math.floor(sx + 12 + Math.sin(ph * 6) * 3),
              Math.floor(ROAD_Y - 50 - ph * 22),
              5,
              4
            );
          }
        } else if (nd.kind === 'shop') {
          const stall = manifest._images[manifest.props.shop_stall.sheet];
          drawShadow(sx, ROAD_Y + 4, 40);
          if (stall) {
            ctx.drawImage(stall, 0, 0, 48, 48, sx - 24, ROAD_Y + 4 - 44, 48, 48);
          }
        } else if (nd.kind === 'npc') {
          const npcInfo = manifest.npcs[nd.id];
          const npcImg = npcInfo ? manifest._images[npcInfo.sheet] : null;
          const fr = save.reduceMotion ? 0 : Math.floor(t * 3) % 4;
          drawShadow(sx, FOOT_Y, 20);
          if (npcImg) {
            ctx.drawImage(npcImg, fr * 32, 0, 32, 32, sx - 16, FOOT_Y - 29, 32, 32);
          }
        } else if (nd.kind === 'chest') {
          const chImg = manifest._images[manifest.props.chest.sheet];
          const fr = nd.opened ? (save.reduceMotion ? 2 : 2 + (Math.floor(t * 3) % 2)) : save.reduceMotion ? 0 : Math.floor(t * 2.5) % 2;
          drawShadow(sx, FOOT_Y, 20);
          if (chImg) {
            ctx.drawImage(chImg, fr * 24, 0, 24, 24, sx - 12, FOOT_Y - 21, 24, 24);
          }
        } else if (nd.kind === 'monster') {
          const mInfo = manifest.monsters[nd.enemy.spriteId];
          const mImg = mInfo ? manifest._images[mInfo.sheet] : null;
          if (!nd.defeated && mImg) {
            const patrolX = sx + (save.reduceMotion ? 0 : Math.round(Math.sin(t * 1.4 + nd.x) * 14));
            const fr = save.reduceMotion ? 0 : Math.floor(t * 4) % 4;
            drawShadow(patrolX, FOOT_Y, 22);
            ctx.drawImage(mImg, fr * 32, 0, 32, 32, patrolX - 16, FOOT_Y - 27, 32, 32);
          }
        } else if (nd.kind === 'boss') {
          const gateImg = manifest._images[manifest.props.boss_gate.sheet];
          const gateFr = save.reduceMotion ? 0 : Math.floor(t * 2) % 2;
          if (gateImg) {
            ctx.drawImage(gateImg, gateFr * 48, 0, 48, 56, sx + 10, ROAD_Y + 4 - 52, 48, 56);
          }
          const bInfo = manifest.monsters[nd.enemy.spriteId];
          const bImg = bInfo ? manifest._images[bInfo.sheet] : null;
          if (!nd.defeated && bImg) {
            const fr = save.reduceMotion ? 0 : Math.floor(t * 4) % 4;
            drawShadow(sx + 4, FOOT_Y, 34);
            ctx.drawImage(bImg, fr * 48, 0, 48, 48, sx - 20, FOOT_Y - 43, 48, 48);
          }
        }
      }

      // --- DRAW LAYER 4: Companion Pet + Hero (grounded cleanly on road at FOOT_Y) ---
      const petSx = Math.floor(petXRef.current - camX);
      const petInfo = manifest.pets[save.activePetId || 'pip'];
      const petImg = petInfo ? manifest._images[petInfo[`s${petStage}`]] : null;
      if (petImg) {
        const pFr = save.reduceMotion ? 0 : Math.floor(t * 5) % 4;
        const hopY = save.reduceMotion ? 0 : Math.round(Math.abs(Math.sin(t * 4)) * -2);
        drawShadow(petSx, FOOT_Y, 16);
        ctx.save();
        if (facingRef.current === -1) {
          ctx.translate(petSx + 12, FOOT_Y - 20 + hopY);
          ctx.scale(-1, 1);
          ctx.drawImage(petImg, pFr * 24, 0, 24, 24, 0, 0, 24, 24);
        } else {
          ctx.drawImage(petImg, pFr * 24, 0, 24, 24, petSx - 12, FOOT_Y - 20 + hopY, 24, 24);
        }
        ctx.restore();
      }

      const heroSx = Math.floor(heroXRef.current - camX);
      const heroPose = moving ? manifest.hero.poses.walk : manifest.hero.poses.idle;
      const heroFr = save.reduceMotion
        ? heroPose[0]
        : heroPose[Math.floor(t * (moving ? 8 : 4)) % heroPose.length];

      drawShadow(heroSx, FOOT_Y, 20);
      ctx.save();
      if (facingRef.current === -1) {
        ctx.translate(heroSx + 16, FOOT_Y - 27);
        ctx.scale(-1, 1);
      } else {
        ctx.translate(heroSx - 16, FOOT_Y - 27);
      }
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
          ctx.drawImage(lImg, heroFr * 32, 0, 32, 32, 0, 0, 32, 32);
        }
      }
      ctx.restore();

      // Walking dust pixels
      if (moving && !save.reduceMotion) {
        ctx.fillStyle = 'rgba(255, 248, 235, 0.7)';
        ctx.fillRect(heroSx - facingRef.current * 12, FOOT_Y - 3, 4, 3);
      }

      // --- DRAW LAYER 5: Ambient Chapter Particles ---
      const pCol =
        chapter.ambientType === 'fireflies'
          ? '#d8f2a2'
          : chapter.ambientType === 'sparkles'
            ? '#b5e8ff'
            : chapter.ambientType === 'stars'
              ? '#fff0b8'
              : chapter.ambientType === 'embers'
                ? '#ffd269'
                : '#ffa2b2';
      ctx.fillStyle = pCol;
      for (const pt of particles) {
        const px = Math.floor(((pt.x + t * pt.sp) % LANE_WIDTH) - camX);
        if (px < 0 || px > CANVAS_W) continue;
        const py = Math.floor(pt.y + Math.sin(t * 2 + pt.x) * 8);
        ctx.fillRect(px, py, 2, 2);
      }

      if (!save.reduceMotion) {
        rafId = requestAnimationFrame(frameLoop);
      }
    };

    rafId = requestAnimationFrame(frameLoop);
    return () => cancelAnimationFrame(rafId);
  }, [manifest, chapter, nodes, save.equipped, save.activePetId, save.reduceMotion, petStage, modal, chestQuiz, npcDialog, triggerNodeInteraction]);

  // Click anywhere on canvas to walk to node or position
  const handleCanvasClick = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickCanvasX = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const camX = Math.max(0, Math.min(LANE_WIDTH - CANVAS_W, heroXRef.current - CANVAS_W / 2));
    const worldX = Math.max(55, Math.min(LANE_WIDTH - 65, camX + clickCanvasX));

    // Check if user clicked near an active node (ignore defeated monsters/bosses)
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
    const next = !save.bgmEnabled;
    if (next) bgmPlayer.start();
    else bgmPlayer.stop();
    onUpdateSave({ bgmEnabled: next });
  };

  const handleChestAnswer = (opt) => {
    if (!chestQuiz) return;
    if (opt.id === chestQuiz.q.target.id) {
      playSfx('chest');
      speakChinese(`太棒了！答對了，${opt.zh}，寶箱打開囉！`, { slow: save.speechSlow });
      const collected = save.collectedWords.includes(opt.id)
        ? save.collectedWords
        : [...save.collectedWords, opt.id];
      onUpdateSave({
        gold: save.gold + chestQuiz.chest.gold,
        berries: save.berries + chestQuiz.chest.berries,
        openedChests: [...save.openedChests, chestQuiz.chest.id],
        collectedWords: collected,
        stats: { ...save.stats, totalCorrect: save.stats.totalCorrect + 1 },
      });
      setChestQuiz(null);
      setRestBanner({
        title: '寶箱打開了！',
        en: `${opt.word} — ${opt.zh}`,
        zh: `獲得 ${chestQuiz.chest.gold} 金幣與 ${chestQuiz.chest.berries} 顆單字果實！`,
      });
    } else {
      playSfx('wrong');
      speakEnglish(chestQuiz.q.target.word, { slow: true });
      setChestFeedback(`再聽一次喔！提示：這個單字唸作「${chestQuiz.q.target.word}」（${chestQuiz.q.target.syllables}）`);
    }
  };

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
              onReturnTitle();
            }}
            title="回到主畫面"
          >
            <PixelIcon name="home" size={16} />
          </button>
        </div>
      </header>

      {/* HORIZONTAL PIXEL WORLD STAGE */}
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

          {nearPrompt && !npcDialog && !chestQuiz && (
            <button
              type="button"
              className="floating-interact-pill pixel-btn pixel-btn-gold"
              onClick={() => triggerNodeInteraction(nearPrompt)}
            >
              <PixelIcon
                name={
                  nearPrompt.kind === 'rest'
                    ? 'heart'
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
                {nearPrompt.kind === 'rest' && `進入 ${nearPrompt.label} (免費補滿血)`}
                {nearPrompt.kind === 'npc' && `對話：${nearPrompt.label}`}
                {nearPrompt.kind === 'shop' && `逛逛 ${nearPrompt.label}`}
                {nearPrompt.kind === 'chest' && (nearPrompt.opened ? '已開啟的寶箱' : '打開單字寶箱')}
                {(nearPrompt.kind === 'monster' || nearPrompt.kind === 'boss') &&
                  `${nearPrompt.defeated ? '再次挑戰' : '挑戰'} ${nearPrompt.label}`}
              </span>
            </button>
          )}
        </div>

        {/* WALK CONTROLS + QUICK MENU BAR */}
        <div className="stage-bottom-bar">
          <div className="walk-controls">
            <button
              type="button"
              className="pixel-btn pixel-btn-md"
              onPointerDown={() => {
                walkTargetRef.current = null;
                keysRef.current.left = true;
              }}
              onPointerUp={() => (keysRef.current.left = false)}
              onPointerLeave={() => (keysRef.current.left = false)}
            >
              <PixelIcon name="arrowLeft" size={20} />
              <span>往左走</span>
            </button>
            <button
              type="button"
              className="pixel-btn pixel-btn-md"
              onPointerDown={() => {
                walkTargetRef.current = null;
                keysRef.current.right = true;
              }}
              onPointerUp={() => (keysRef.current.right = false)}
              onPointerLeave={() => (keysRef.current.right = false)}
            >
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
                setModal('wardrobe');
              }}
            >
              <PixelIcon name="wardrobe" size={20} />
              <span>換裝商店</span>
            </button>
            <button
              type="button"
              className="pixel-btn pixel-btn-md pixel-btn-gold"
              onClick={() => {
                playSfx('tap');
                setModal('pets');
              }}
            >
              <PixelIcon name="egg" size={20} />
              <span>精靈小屋</span>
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
          </nav>
        </div>
      </main>

      {/* REST / TREASURE BANNER */}
      {restBanner && (
        <div className="toast-banner pixel-panel">
          <PixelIcon name="heart" size={24} />
          <div>
            <strong>{restBanner.title}</strong> — <span>{restBanner.en}</span>
            <p>{restBanner.zh}</p>
          </div>
          <button
            type="button"
            className="pixel-btn pixel-btn-xs"
            onClick={() => setRestBanner(null)}
          >
            太棒了
          </button>
        </div>
      )}

      {/* NPC DIALOGUE POPUP */}
      {npcDialog && (
        <section className="npc-dialogue-box pixel-panel" aria-label="NPC 對話">
          <div className="npc-portrait-wrap">
            <NpcSpriteCanvas npcId={npcDialog.id} scale={3} paused={save.reduceMotion} />
          </div>
          <div className="npc-text-col">
            <h2>{npcDialog.name}</h2>
            {npcDialog.linesEn.map((line, i) => (
              <div key={i} className="npc-line-pair">
                <p className="npc-en">{line}</p>
                <p className="npc-zh">{npcDialog.linesZh[i]}</p>
              </div>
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
            {chestFeedback && <p className="gentle-feedback">{chestFeedback}</p>}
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
                <img
                  src={ch.bgPath}
                  alt={ch.name}
                  className="map-thumb pixel-art"
                />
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

      <WardrobeModal open={modal === 'wardrobe'} onClose={() => setModal(null)} save={save} onUpdateSave={onUpdateSave} />
      <PetModal open={modal === 'pets'} onClose={() => setModal(null)} save={save} onUpdateSave={onUpdateSave} />
      <WordBookModal open={modal === 'wordbook'} onClose={() => setModal(null)} save={save} />
    </div>
  );
}
