import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PixelIcon,
  drawSceneHero,
  drawScenePet,
  drawSoftShadow,
  useAssetManifest,
} from '../art/spriteLoader.js';
import { PETS } from '../data/itemsAndPets.js';
import { getPetStage } from '../data/balance.js';
import { playSfx } from '../utils/audio.js';

const LOGICAL_W = 480;
const LOGICAL_H = 224;
const S = 2;
const CANVAS_W = 960;
const CANVAS_H = 448;
const FLOOR_Y = 194;
const FLOOR_Y_PX = FLOOR_Y * S;

const HOTSPOTS = {
  rest: [
    { id: 'bed', label: '休息床鋪 (冒險日記)', icon: 'book', x: 92, box: [36, 92, 140, 194] },
    { id: 'tea', label: '暖心茶桌 (補滿體力)', icon: 'heart', x: 186, box: [146, 108, 224, 188] },
    { id: 'window', label: '風景窗 (聆聽單字故事)', icon: 'sparkle', x: 252, box: [208, 42, 312, 136] },
    { id: 'exit', label: '走出小屋', icon: 'home', x: 422, box: [390, 68, 454, 196] },
  ],
  wardrobe: [
    { id: 'outfit', label: '服裝衣架', icon: 'wardrobe', x: 82, box: [32, 74, 124, 202] },
    { id: 'hat', label: '帽子展示架', icon: 'wardrobe', x: 166, box: [128, 78, 198, 194] },
    { id: 'showcase', label: '勇者展示台 (切換動作)', icon: 'sparkle', x: 240, box: [202, 86, 282, 208] },
    { id: 'weapon', label: '武器陳列架', icon: 'sword', x: 332, box: [292, 66, 372, 124] },
    { id: 'style', label: '髮型梳妝台', icon: 'star', x: 338, box: [298, 126, 372, 194] },
    { id: 'exit', label: '離開試衣間', icon: 'home', x: 426, box: [402, 72, 456, 200] },
  ],
  pets: [
    { id: 'nest', label: '孵化暖巢', icon: 'egg', x: 84, box: [44, 134, 126, 186] },
    { id: 'chime', label: '溫室風鈴 (精靈齊舞)', icon: 'music', x: 328, box: [308, 28, 348, 88] },
    { id: 'feed', label: '單字果實籃 (餵食精靈)', icon: 'berry', x: 348, box: [330, 134, 366, 170] },
    { id: 'water', label: '銅製澆水壺 (澆花彩蛋)', icon: 'sparkle', x: 382, box: [364, 142, 400, 192] },
    { id: 'exit', label: '離開精靈溫室', icon: 'home', x: 422, box: [400, 72, 446, 178] },
  ],
};

const MIRROR_POSES = ['idle', 'happy', 'attack', 'walk', 'idle_alt'];

const WINDOW_BEAM_RGB = {
  orchard: '255, 246, 196',
  forest: '214, 248, 192',
  academy: '234, 224, 255',
  town: '255, 214, 158',
  castle: '198, 218, 255',
};

export default function InteriorScene({
  type = 'rest',
  chapter,
  save,
  previewEquipped,
  selectedPetId,
  onHealRest,
  onBedStats,
  onWindowWord,
  onSelectTab,
  onSelectPet,
  onPetCheer,
  onFeedAnimTrigger,
  onExit,
}) {
  const manifest = useAssetManifest();
  const canvasRef = useRef(null);

  const heroXRef = useRef(type === 'wardrobe' ? 240 : 350);
  const petXRef = useRef(type === 'wardrobe' ? 196 : 386);
  const facingRef = useRef(-1);
  const walkTargetRef = useRef(null);
  const keysRef = useRef({ left: false, right: false });
  const heroPoseOverrideRef = useRef({ pose: null, until: 0 });
  const mirrorPoseIdxRef = useRef(0);

  // Interactive FX state refs (zero React re-renders inside RAF loop)
  const fxBurstRef = useRef([]); // { x, y, vx, vy, col, life, maxLife }
  const berryThrowRef = useRef(null); // { startMs, targetX, targetY, evolve }
  const chimeUntilRef = useRef(0);
  const flowerBloomRef = useRef(0); // 0..3 bloomed flowers
  const petCheerUntilRef = useRef({}); // { [petId]: timestamp }
  const prevPetXpRef = useRef({});

  const [curtainPhase, setCurtainPhase] = useState(save?.reduceMotion ? 'open' : 'entering');
  const [hoverLabel, setHoverLabel] = useState(null);
  const [nearSpot, setNearSpot] = useState(null);
  const [staticRedraw, setStaticRedraw] = useState(0);

  const activeEquipped = previewEquipped || save?.equipped || {};
  const activePetId = save?.activePetId || 'pip';
  const activePetData = save?.pets?.[activePetId] || { unlocked: true, xp: 0 };
  const activePetStage = getPetStage(activePetData.xp || 0);
  const currentSelectedPet = selectedPetId || activePetId;

  // Reset hero anchor & play curtain open animation when interior type changes
  useEffect(() => {
    heroXRef.current = type === 'wardrobe' ? 240 : 350;
    petXRef.current = type === 'wardrobe' ? 196 : 386;
    walkTargetRef.current = null;
    if (save?.reduceMotion) {
      setCurtainPhase('open');
      return undefined;
    }
    setCurtainPhase('entering');
    const timer = setTimeout(() => setCurtainPhase('open'), 340);
    return () => clearTimeout(timer);
  }, [type, save?.reduceMotion]);

  // Detect external XP increase (e.g. PetModal feed button) to launch berry arc + evolve cascade
  useEffect(() => {
    const pets = save?.pets || {};
    for (const p of PETS) {
      const prevXp = prevPetXpRef.current[p.id];
      const curXp = pets[p.id]?.xp || 0;
      if (typeof prevXp === 'number' && curXp > prevXp) {
        const evolved = getPetStage(curXp) > getPetStage(prevXp);
        const pIdx = PETS.findIndex((item) => item.id === p.id);
        const targetX = 165 + pIdx * 36;
        berryThrowRef.current = {
          startMs: performance.now(),
          targetX,
          targetY: FLOOR_Y - 14,
          evolve: evolved,
          petId: p.id,
        };
        petCheerUntilRef.current[p.id] = performance.now() + (evolved ? 2200 : 1400);
      }
      prevPetXpRef.current[p.id] = curXp;
    }
  }, [save?.pets]);

  // Also trigger berry throw if parent passes a numeric feed trigger
  useEffect(() => {
    if (typeof onFeedAnimTrigger === 'number' && onFeedAnimTrigger > 0) {
      const pIdx = Math.max(0, PETS.findIndex((item) => item.id === currentSelectedPet));
      berryThrowRef.current = {
        startMs: performance.now(),
        targetX: 165 + pIdx * 36,
        targetY: FLOOR_Y - 14,
        evolve: false,
        petId: currentSelectedPet,
      };
      petCheerUntilRef.current[currentSelectedPet] = performance.now() + 1400;
    }
  }, [onFeedAnimTrigger, currentSelectedPet]);

  const spawnBurst = useCallback((x, y, colors, count = 10) => {
    const now = performance.now();
    for (let i = 0; i < count; i += 1) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const sp = 22 + Math.random() * 32;
      fxBurstRef.current.push({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 24,
        col: colors[i % colors.length],
        born: now,
        life: 650 + Math.random() * 300,
      });
    }
  }, []);

  const triggerExit = useCallback(() => {
    playSfx('tap');
    if (save?.reduceMotion) {
      onExit?.();
      return;
    }
    setCurtainPhase('leaving');
    setTimeout(() => {
      onExit?.();
    }, 260);
  }, [onExit, save?.reduceMotion]);

  const activateHotspot = useCallback(
    (spotId) => {
      const now = performance.now();
      if (spotId === 'exit') {
        triggerExit();
        return;
      }

      if (type === 'rest') {
        if (spotId === 'tea') {
          playSfx('rest');
          heroXRef.current = 186;
          facingRef.current = -1;
          heroPoseOverrideRef.current = { pose: 'happy', until: now + 1500 };
          spawnBurst(178, 126, ['#ee5656', '#ffa2b2', '#ffd269'], 12);
          onHealRest?.();
        } else if (spotId === 'bed') {
          playSfx('tap');
          heroXRef.current = 86;
          facingRef.current = 1;
          heroPoseOverrideRef.current = { pose: 'rest', until: now + 2600 };
          onBedStats?.();
        } else if (spotId === 'window') {
          playSfx('pet');
          spawnBurst(276, 72, ['#b0e4ff', '#ffd269', '#fff8eb'], 10);
          onWindowWord?.();
        }
        return;
      }

      if (type === 'wardrobe') {
        if (spotId === 'showcase') {
          playSfx('tap');
          mirrorPoseIdxRef.current = (mirrorPoseIdxRef.current + 1) % MIRROR_POSES.length;
          heroXRef.current = 240;
          facingRef.current = 1;
          const nextPose = MIRROR_POSES[mirrorPoseIdxRef.current];
          heroPoseOverrideRef.current = { pose: nextPose, until: now + 2200 };
          spawnBurst(240, 132, ['#ffd269', '#fff8eb', '#b0e4ff'], 10);
        } else {
          playSfx('tap');
          onSelectTab?.(spotId);
        }
        return;
      }

      if (type === 'pets') {
        if (spotId === 'chime') {
          playSfx('evolve');
          chimeUntilRef.current = now + 1800;
          for (const p of PETS) {
            if (save?.pets?.[p.id]?.unlocked) {
              petCheerUntilRef.current[p.id] = now + 1800;
            }
          }
          spawnBurst(328, 60, ['#ffd269', '#a8ea84', '#ffa2b2', '#b0e4ff'], 14);
        } else if (spotId === 'water') {
          playSfx('heal');
          flowerBloomRef.current = Math.min(3, flowerBloomRef.current + 1);
          spawnBurst(364, 170, ['#b0e4ff', '#92c48c', '#ffa2b2'], 10);
        } else if (spotId === 'feed') {
          playSfx('pet');
          const pIdx = Math.max(0, PETS.findIndex((item) => item.id === currentSelectedPet));
          berryThrowRef.current = {
            startMs: now,
            targetX: 165 + pIdx * 36,
            targetY: FLOOR_Y - 14,
            evolve: false,
            petId: currentSelectedPet,
          };
          petCheerUntilRef.current[currentSelectedPet] = now + 1400;
          if (typeof onFeedAnimTrigger === 'function') {
            onFeedAnimTrigger(currentSelectedPet);
          }
        } else if (spotId === 'nest') {
          playSfx('tap');
          const lockedPet = PETS.find((p) => !save?.pets?.[p.id]?.unlocked);
          if (lockedPet) {
            onSelectPet?.(lockedPet.id);
          }
        }
      }
      if (save?.reduceMotion) {
        setStaticRedraw((v) => v + 1);
      }
    },
    [
      type,
      triggerExit,
      spawnBurst,
      onHealRest,
      onBedStats,
      onWindowWord,
      onSelectTab,
      save?.pets,
      save?.reduceMotion,
      currentSelectedPet,
      onFeedAnimTrigger,
      onSelectPet,
    ]
  );

  // Keyboard walking + Esc to exit + Enter/Space to interact
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        triggerExit();
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysRef.current.left = true;
        walkTargetRef.current = null;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysRef.current.right = true;
        walkTargetRef.current = null;
      } else if ((e.key === ' ' || e.key === 'Enter') && nearSpot) {
        e.preventDefault();
        activateHotspot(nearSpot.id);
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
  }, [nearSpot, activateHotspot, triggerExit]);

  // Main 960x448 32-bit Hi-Bit Interior Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !manifest?._images) return undefined;
    const ctx = canvas.getContext('2d');
    let rafId = 0;
    let lastTs = performance.now();

    const interiorKey =
      type === 'rest'
        ? `rest_${chapter?.id || 'orchard'}`
        : type === 'wardrobe'
          ? 'wardrobe_room'
          : 'pet_greenhouse';

    const isHiBitInt = Boolean(manifest.hiBitInteriors?.[interiorKey]);
    const spots = HOTSPOTS[type] || HOTSPOTS.rest;

    const drawHeroAtLogical = (hx, hy, poseKey, flip, alpha = 1, customSize = null) => {
      const heroFrames = manifest.hero?.poses?.[poseKey] || manifest.hero?.poses?.idle || [0, 1, 2, 3];
      const t = save?.reduceMotion ? 0 : performance.now() / 1000;
      const fps = poseKey === 'walk' ? 12 : poseKey === 'attack' ? 10 : poseKey === 'rest' ? 2 : 4;
      const fr = save?.reduceMotion ? heroFrames[0] : heroFrames[Math.floor(t * fps) % heroFrames.length];
      const sizePx = customSize || (type === 'wardrobe' ? 216 : 118);
      drawSceneHero(ctx, manifest, activeEquipped, fr, hx * S, hy * S, flip, sizePx, alpha);
    };

    const render = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const t = save?.reduceMotion ? 0 : now / 1000;

      // Movement update (logical 0..480 space)
      let moving = false;
      const speed = 135;
      if (keysRef.current.left) {
        heroXRef.current = Math.max(60, heroXRef.current - speed * dt);
        facingRef.current = -1;
        moving = true;
      } else if (keysRef.current.right) {
        heroXRef.current = Math.min(425, heroXRef.current + speed * dt);
        facingRef.current = 1;
        moving = true;
      } else if (walkTargetRef.current !== null) {
        const diff = walkTargetRef.current - heroXRef.current;
        if (Math.abs(diff) <= 5) {
          heroXRef.current = walkTargetRef.current;
          walkTargetRef.current = null;
        } else {
          facingRef.current = diff > 0 ? 1 : -1;
          heroXRef.current += Math.sign(diff) * speed * dt;
          moving = true;
        }
      }

      const petGap = type === 'wardrobe' ? 68 : 38;
      const desiredPetX = Math.max(52, Math.min(410, heroXRef.current - facingRef.current * petGap));
      petXRef.current += (desiredPetX - petXRef.current) * Math.min(1, dt * 6);

      // Nearest hotspot check
      let bestSpot = null;
      let bestDist = 48;
      for (const sp of spots) {
        const d = Math.abs(heroXRef.current - sp.x);
        if (d < bestDist) {
          bestDist = d;
          bestSpot = sp;
        }
      }
      setNearSpot((prev) => (prev?.id === bestSpot?.id ? prev : bestSpot));

      // 1. Background Interior Backdrop (960x448)
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      const bgImg = manifest._images[manifest.interiors?.[interiorKey]];
      if (bgImg) {
        ctx.imageSmoothingEnabled = isHiBitInt;
        if (isHiBitInt) ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bgImg, 0, 0, CANVAS_W, CANVAS_H);
      }

      // 2. Scene-specific animated lighting & props
      if (type === 'rest') {
        if (isHiBitInt) {
          // Hi-Bit Cozy Lighting: Warm radial hearth firelight + rising embers + sunlit window beam + cider steam
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          const pulse = save?.reduceMotion ? 0.22 : 0.18 + Math.sin(t * 7.5) * 0.04 + Math.cos(t * 13) * 0.02;
          const fireGrad = ctx.createRadialGradient(666, 312, 8, 666, 312, 135);
          fireGrad.addColorStop(0, `rgba(255, 196, 98, ${(pulse * 1.35).toFixed(3)})`);
          fireGrad.addColorStop(0.5, `rgba(255, 132, 48, ${(pulse * 0.7).toFixed(3)})`);
          fireGrad.addColorStop(1, 'rgba(255, 110, 30, 0)');
          ctx.fillStyle = fireGrad;
          ctx.fillRect(520, 175, 290, 265);

          // Diagonal sunlight shaft streaming from chapter window onto central rug
          const winRgb = WINDOW_BEAM_RGB[chapter?.id] || WINDOW_BEAM_RGB.orchard;
          const winPulse = save?.reduceMotion ? 0.12 : 0.10 + (Math.sin(t * 1.1) + 1) * 0.025;
          const sunGrad = ctx.createLinearGradient(460, 120, 520, 410);
          sunGrad.addColorStop(0, `rgba(${winRgb}, ${winPulse.toFixed(3)})`);
          sunGrad.addColorStop(1, `rgba(${winRgb}, 0)`);
          ctx.fillStyle = sunGrad;
          ctx.beginPath();
          ctx.moveTo(432, 130);
          ctx.lineTo(548, 130);
          ctx.lineTo(610, 412);
          ctx.lineTo(445, 412);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          if (!save?.reduceMotion) {
            // Tiny glowing hearth embers
            for (let i = 0; i < 4; i += 1) {
              const ep = (t * 0.85 + i * 0.25) % 1;
              ctx.fillStyle = `rgba(255, 224, 130, ${(1 - ep) * 0.9})`;
              ctx.fillRect(
                Math.round(654 + Math.sin(ep * 7 + i) * 12 + i * 5),
                Math.round(318 - ep * 36),
                3,
                3
              );
            }
            // Warm apple cider steam wisps above pitcher (x~374, y~246)
            for (let i = 0; i < 3; i += 1) {
              const ph = (t * 0.85 + i * 0.33) % 1;
              ctx.fillStyle = `rgba(255, 250, 240, ${(1 - ph) * 0.68})`;
              ctx.beginPath();
              ctx.arc(374 + Math.sin(ph * 6 + i) * 5, 244 - ph * 26, 3 + ph * 2, 0, Math.PI * 2);
              ctx.fill();
            }
            // Floating golden dust motes in window sunbeam
            for (let i = 0; i < 6; i += 1) {
              const mx = Math.round(448 + ((i * 23 + Math.sin(t * 1.4 + i) * 14) % 130));
              const my = Math.round(160 + ((i * 39 + t * 10) % 220));
              ctx.fillStyle = 'rgba(255, 248, 205, 0.72)';
              ctx.fillRect(mx, my, 3, 3);
            }
          }
        } else {
          // Legacy procedural interior fireplace & tea steam scaled 2x
          const flick = save?.reduceMotion ? 0 : Math.floor(t * 8) % 3;
          const fh = (10 + flick * 3) * S;
          ctx.fillStyle = '#ff923e';
          ctx.fillRect(344 * S, 148 * S - fh, 24 * S, fh);
          ctx.fillStyle = '#ffd269';
          ctx.fillRect((348 + (flick % 2)) * S, 148 * S - fh + 6, 16 * S, fh - 6);
          ctx.fillStyle = '#fff8eb';
          ctx.fillRect(353 * S, 148 * S - Math.max(8, fh - 12), 6 * S, 4 * S);

          if (!save?.reduceMotion) {
            for (let i = 0; i < 3; i += 1) {
              const ph = (t * 0.9 + i * 0.33) % 1;
              ctx.fillStyle = `rgba(255, 248, 235, ${(1 - ph) * 0.85})`;
              ctx.fillRect(
                Math.floor((166 + Math.sin(ph * 6 + i) * 3) * S),
                Math.floor((114 - ph * 14) * S),
                6,
                6
              );
            }
          }
        }
      } else if (type === 'wardrobe') {
        // Warm boutique spotlight beam onto central crimson showcase rug (no mirror!)
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const pulse = save?.reduceMotion ? 0.14 : 0.12 + (Math.sin(t * 2.2) + 1) * 0.025;
        const spotGrad = ctx.createLinearGradient(480, 56, 480, 424);
        spotGrad.addColorStop(0, `rgba(255, 236, 175, ${(pulse * 1.25).toFixed(3)})`);
        spotGrad.addColorStop(0.75, `rgba(255, 224, 150, ${(pulse * 0.65).toFixed(3)})`);
        spotGrad.addColorStop(1, 'rgba(255, 224, 150, 0)');
        ctx.fillStyle = spotGrad;
        ctx.beginPath();
        ctx.moveTo(418, 56);
        ctx.lineTo(542, 56);
        ctx.lineTo(638, 424);
        ctx.lineTo(322, 424);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (type === 'pets') {
        if (!save?.reduceMotion) {
          ctx.fillStyle = 'rgba(255, 245, 220, 0.68)';
          for (let i = 0; i < 10; i += 1) {
            const mx = Math.floor((70 + ((i * 53 + t * 8) % 340)) * S);
            const my = Math.floor((42 + ((i * 31 + Math.sin(t * 2 + i) * 10) % 110)) * S);
            ctx.fillRect(mx, my, 4, 4);
          }
        }

        const bloomColors = ['#ffa2b2', '#ffd269', '#78a6e8'];
        for (let b = 0; b < flowerBloomRef.current; b += 1) {
          const fx = (346 + b * 14) * S;
          ctx.fillStyle = '#44944c';
          ctx.fillRect(fx + 4, 169 * S, 4, 14);
          ctx.fillStyle = bloomColors[b % bloomColors.length];
          ctx.fillRect(fx, 164 * S, 12, 10);
          ctx.fillStyle = '#fff8eb';
          ctx.fillRect(fx + 4, 166 * S, 4, 4);
        }

        if (!save?.reduceMotion && chimeUntilRef.current > now) {
          ctx.fillStyle = '#ffd269';
          ctx.fillRect((320 + Math.round(Math.sin(t * 18) * 3)) * S, 46 * S, 28, 6);
        }

        // Locked Eggs in Left Straw Nest + Unlocked Pets Roaming Central Meadow
        let eggSlot = 0;
        let petSlot = 0;
        for (const p of PETS) {
          const pInfo = manifest.pets?.[p.id];
          if (!pInfo) continue;
          const pState = save?.pets?.[p.id];
          const unlocked = Boolean(pState?.unlocked);
          const isSelected = currentSelectedPet === p.id;

          if (!unlocked) {
            const ex = (62 + eggSlot * 22) * S;
            const ey = 174 * S;
            eggSlot += 1;
            const eFr = save?.reduceMotion ? 0 : Math.floor(t * 3 + eggSlot) % 4;
            if (isSelected) {
              ctx.fillStyle = 'rgba(255, 214, 72, 0.5)';
              ctx.beginPath();
              ctx.ellipse(ex, ey, 22, 6, 0, 0, Math.PI * 2);
              ctx.fill();
            }
            drawScenePet(ctx, manifest, p.id, 'egg', eFr, ex, ey, false, 56);
          } else {
            const st = getPetStage(pState.xp || 0);
            const basePx = 165 + petSlot * 36;
            const wander = save?.reduceMotion ? 0 : Math.round(Math.sin(t * 1.1 + petSlot * 1.7) * 14);
            const px = (basePx + wander) * S;
            const py = (FLOOR_Y - (petSlot % 2 === 0 ? 2 : 6)) * S;
            petSlot += 1;

            const isCheering = (petCheerUntilRef.current[p.id] || 0) > now;
            const pPoseKey = isCheering ? 'cheer' : 'idle';
            const poseArr = pInfo.poses?.[pPoseKey] || [0, 1, 2, 3];
            const pFr = save?.reduceMotion
              ? poseArr[0]
              : poseArr[Math.floor(t * (isCheering ? 6 : 4) + petSlot) % poseArr.length];

            drawSoftShadow(ctx, px, py, 20, 4, 0.32);
            if (isSelected) {
              ctx.fillStyle = 'rgba(255, 214, 72, 0.55)';
              ctx.beginPath();
              ctx.ellipse(px, py, 24, 5, 0, 0, Math.PI * 2);
              ctx.fill();
            }
            const faceLeft = !save?.reduceMotion && Math.cos(t * 1.1 + petSlot * 1.7) < 0;
            drawScenePet(ctx, manifest, p.id, `s${st}`, pFr, px, py, faceLeft, 66);

            if (activePetId === p.id) {
              const bobS = save?.reduceMotion ? 0 : Math.round(Math.sin(t * 4) * 4);
              ctx.fillStyle = '#2b1b24';
              ctx.fillRect(px - 6, py - 66 + bobS, 12, 12);
              ctx.fillStyle = '#ffd269';
              ctx.fillRect(px - 4, py - 64 + bobS, 8, 8);
            }
          }
        }

        // Flying Berry Arc Animation -> Evolution Waterfall
        const bThrow = berryThrowRef.current;
        if (bThrow) {
          const el = now - bThrow.startMs;
          if (el < 520) {
            const p = el / 520;
            const bx = Math.floor((346 + (bThrow.targetX - 346) * p) * S);
            const by = Math.floor((148 + (bThrow.targetY - 148) * p - Math.sin(p * Math.PI) * 46) * S);
            ctx.fillStyle = '#2b1b24';
            ctx.beginPath();
            ctx.arc(bx, by, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#e05688';
            ctx.beginPath();
            ctx.arc(bx, by, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#70ce6c';
            ctx.fillRect(bx - 4, by - 10, 8, 4);
          } else {
            spawnBurst(
              bThrow.targetX,
              bThrow.targetY - 10,
              bThrow.evolve
                ? ['#ffd269', '#fff8eb', '#b0e4ff', '#ffa2b2']
                : ['#a8ea84', '#ffd269', '#ffa2b2'],
              bThrow.evolve ? 22 : 10
            );
            berryThrowRef.current = null;
          }
        }
      }

      // 3. Companion Pet (in rest & wardrobe rooms)
      if (type !== 'pets') {
        const pFr = save?.reduceMotion ? 0 : Math.floor(t * 5) % 4;
        const hop = save?.reduceMotion ? 0 : Math.round(Math.abs(Math.sin(t * 4)) * -5);
        const px = Math.round(petXRef.current * S);
        drawSoftShadow(ctx, px, FLOOR_Y_PX, 20, 4, 0.32);
        drawScenePet(
          ctx,
          manifest,
          activePetId,
          `s${activePetStage}`,
          pFr,
          px,
          FLOOR_Y_PX + hop,
          facingRef.current === -1,
          70
        );
      }

      // 4. Hero Sprite (enlarged 216px showcase on center rug in wardrobe mode!)
      const override = heroPoseOverrideRef.current;
      const activePose =
        moving
          ? 'walk'
          : override.until > now && override.pose
            ? override.pose
            : type === 'wardrobe'
              ? MIRROR_POSES[mirrorPoseIdxRef.current]
              : 'idle';
      const baseFloorY = type === 'wardrobe' ? FLOOR_Y + 9 : FLOOR_Y;
      const heroDrawY = activePose === 'rest' ? FLOOR_Y - 26 : baseFloorY;
      const heroDrawX = activePose === 'rest' ? 92 : heroXRef.current;
      if (activePose !== 'rest') {
        const shRx = type === 'wardrobe' ? 52 : 30;
        const shRy = type === 'wardrobe' ? 10 : 7;
        drawSoftShadow(ctx, heroDrawX * S, heroDrawY * S, shRx, shRy, 0.56);
      }
      drawHeroAtLogical(heroDrawX, heroDrawY, activePose, facingRef.current === -1, 1);

      // 5. Pixel Burst FX Particles
      const alive = [];
      for (const pt of fxBurstRef.current) {
        const age = now - pt.born;
        if (age < pt.life) {
          const sec = age / 1000;
          const px = Math.floor((pt.x + pt.vx * sec) * S);
          const py = Math.floor((pt.y + pt.vy * sec + 36 * sec * sec) * S);
          ctx.fillStyle = pt.col;
          ctx.fillRect(px, py, 6, 6);
          alive.push(pt);
        }
      }
      fxBurstRef.current = alive;

      // 6. Subtle Glowing Exit Indicator at Door
      const exitBob = save?.reduceMotion ? 0 : Math.round(Math.sin(t * 4) * 4);
      const ex = (type === 'rest' ? 422 : 422) * S;
      ctx.fillStyle = '#2b1b24';
      ctx.fillRect(ex - 9, 148 * S + exitBob, 18, 14);
      ctx.fillStyle = '#ffd269';
      ctx.fillRect(ex - 7, 149 * S + exitBob, 14, 10);

      if (!save?.reduceMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [
    manifest,
    type,
    chapter?.id,
    save?.reduceMotion,
    save?.pets,
    activeEquipped,
    activePetId,
    activePetStage,
    currentSelectedPet,
    spawnBurst,
    staticRedraw,
  ]);

  const toCanvasCoords = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * LOGICAL_W,
      y: ((e.clientY - rect.top) / rect.height) * LOGICAL_H,
    };
  };

  const handleCanvasClick = (e) => {
    const { x, y } = toCanvasCoords(e);

    // Check individual pets/eggs directly in greenhouse
    if (type === 'pets') {
      let eggIdx = 0;
      let petIdx = 0;
      for (const p of PETS) {
        const unlocked = Boolean(save?.pets?.[p.id]?.unlocked);
        if (!unlocked) {
          const ex = 62 + eggIdx * 22;
          eggIdx += 1;
          if (Math.abs(x - ex) <= 13 && y >= 144 && y <= 194) {
            playSfx('tap');
            onSelectPet?.(p.id);
            return;
          }
        } else {
          const basePx = 165 + petIdx * 36;
          petIdx += 1;
          if (Math.abs(x - basePx) <= 22 && y >= 146 && y <= 204) {
            playSfx('pet');
            petCheerUntilRef.current[p.id] = performance.now() + 1400;
            spawnBurst(basePx, FLOOR_Y - 18, ['#ee5656', '#ffa2b2', '#ffd269'], 8);
            onSelectPet?.(p.id);
            onPetCheer?.(p.id);
            return;
          }
        }
      }
    }

    const spots = HOTSPOTS[type] || [];
    const hit = spots.find(
      (s) => x >= s.box[0] && x <= s.box[2] && y >= s.box[1] && y <= s.box[3]
    );
    if (hit) {
      activateHotspot(hit.id);
      return;
    }

    // Walk hero inside room floor
    walkTargetRef.current = Math.max(60, Math.min(425, x));
    playSfx('tap');
  };

  const handleCanvasMove = (e) => {
    const { x, y } = toCanvasCoords(e);
    const spots = HOTSPOTS[type] || [];
    const hit = spots.find(
      (s) => x >= s.box[0] && x <= s.box[2] && y >= s.box[1] && y <= s.box[3]
    );
    setHoverLabel(hit ? hit.label : null);
  };

  const titleText =
    type === 'rest'
      ? chapter?.restBuilding?.name || '休憩小屋室內'
      : type === 'wardrobe'
        ? chapter?.shopStall?.name || '換裝精品屋試衣間'
        : '精靈溫室小屋';

  return (
    <div className={`interior-stage-wrap pixel-subpanel ${curtainPhase !== 'open' ? 'is-transitioning' : ''}`}>
      <div className="world-canvas-container">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onClick={handleCanvasClick}
          onMouseMove={handleCanvasMove}
          onMouseLeave={() => setHoverLabel(null)}
          className="world-canvas hibit-canvas"
          aria-label={`${titleText} 互動場景`}
        />

        {(hoverLabel || nearSpot) && (
          <button
            type="button"
            className="floating-interact-pill pixel-btn pixel-btn-gold"
            onClick={() => nearSpot && activateHotspot(nearSpot.id)}
          >
            <PixelIcon name={nearSpot?.icon || 'sparkle'} size={18} />
            <span>{hoverLabel || nearSpot?.label}</span>
          </button>
        )}

        {curtainPhase !== 'open' && (
          <div
            className={`door-transition-curtain ${curtainPhase === 'leaving' ? 'is-closing' : 'is-opening'}`}
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  );
}
