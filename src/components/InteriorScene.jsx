import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PixelIcon, useAssetManifest } from '../art/spriteLoader.js';
import { PETS, getPetStage } from '../data/itemsAndPets.js';
import { playSfx } from '../utils/audio.js';

const CANVAS_W = 480;
const CANVAS_H = 224;
const FLOOR_Y = 186;

const HOTSPOTS = {
  rest: [
    { id: 'bed', label: '休息床鋪 (冒險日記)', icon: 'book', x: 86, box: [48, 108, 124, 172] },
    { id: 'tea', label: '暖心茶桌 (補滿體力)', icon: 'heart', x: 178, box: [144, 114, 212, 172] },
    { id: 'window', label: '風景窗 (聆聽單字故事)', icon: 'sparkle', x: 276, box: [240, 40, 312, 104] },
    { id: 'exit', label: '走出小屋', icon: 'home', x: 416, box: [392, 72, 444, 178] },
  ],
  wardrobe: [
    { id: 'hat', label: '帽子展示架', icon: 'wardrobe', x: 78, box: [44, 72, 112, 166] },
    { id: 'outfit', label: '服裝衣架', icon: 'wardrobe', x: 156, box: [122, 82, 190, 166] },
    { id: 'mirror', label: '全身試衣鏡 (切換動作)', icon: 'sparkle', x: 240, box: [204, 46, 276, 188] },
    { id: 'weapon', label: '武器陳列架', icon: 'sword', x: 320, box: [290, 68, 350, 144] },
    { id: 'style', label: '髮型梳妝台', icon: 'star', x: 372, box: [350, 108, 396, 170] },
    { id: 'exit', label: '離開試衣間', icon: 'home', x: 422, box: [400, 72, 446, 178] },
  ],
  pets: [
    { id: 'nest', label: '孵化暖巢（放置戰利品精靈蛋）', icon: 'egg', x: 84, box: [44, 134, 126, 186] },
    { id: 'chime', label: '溫室風鈴（精靈齊舞）', icon: 'music', x: 328, box: [308, 28, 348, 88] },
    { id: 'feed', label: '單字果實籃（餵食 +15 XP 助精靈進化！）', icon: 'berry', x: 348, box: [330, 134, 366, 170] },
    { id: 'water', label: '銅製澆水壺（澆花彩蛋）', icon: 'sparkle', x: 382, box: [364, 142, 400, 192] },
    { id: 'exit', label: '離開精靈溫室', icon: 'home', x: 422, box: [400, 72, 446, 178] },
  ],
};

const MIRROR_POSES = ['idle', 'happy', 'attack', 'walk', 'idle_alt'];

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
  const petHitboxesRef = useRef([]); // Exact rendered { id, unlocked, x, y } per frame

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
        if (spotId === 'mirror') {
          playSfx('tap');
          mirrorPoseIdxRef.current = (mirrorPoseIdxRef.current + 1) % MIRROR_POSES.length;
          heroXRef.current = 240;
          facingRef.current = 1;
          const nextPose = MIRROR_POSES[mirrorPoseIdxRef.current];
          heroPoseOverrideRef.current = { pose: nextPose, until: now + 1800 };
          spawnBurst(240, 108, ['#ffd269', '#fff8eb', '#b0e4ff'], 8);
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
          const foundEggPet = PETS.find(
            (p) => !save?.pets?.[p.id]?.unlocked && save?.pets?.[p.id]?.eggObtained
          );
          if (foundEggPet) {
            onSelectPet?.(foundEggPet.id);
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

  // Main 480x224 Interior Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !manifest?._images) return undefined;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    let rafId = 0;
    let lastTs = performance.now();

    const interiorKey =
      type === 'rest'
        ? `rest_${chapter?.id || 'orchard'}`
        : type === 'wardrobe'
          ? 'wardrobe_room'
          : 'pet_greenhouse';

    const spots = HOTSPOTS[type] || HOTSPOTS.rest;

    const drawShadow = (cx, y, w) => {
      ctx.fillStyle = 'rgba(43, 27, 36, 0.35)';
      ctx.fillRect(Math.floor(cx - w / 2), y - 2, w, 4);
    };

    const drawHeroAt = (hx, hy, poseKey, flip, alpha = 1) => {
      const heroFrames = manifest.hero?.poses?.[poseKey] || manifest.hero?.poses?.idle || [0, 1, 2, 3];
      const hw = manifest.hero?.frameW || 48;
      const hh = manifest.hero?.frameH || 48;
      const t = save?.reduceMotion ? 0 : performance.now() / 1000;
      const fps = poseKey === 'walk' ? 8 : poseKey === 'attack' ? 9 : poseKey === 'rest' ? 2 : 4;
      const fr = save?.reduceMotion ? heroFrames[0] : heroFrames[Math.floor(t * fps) % heroFrames.length];

      ctx.save();
      ctx.globalAlpha = alpha;
      if (flip) {
        ctx.translate(Math.floor(hx + Math.floor(hw / 2)), Math.floor(hy - 45));
        ctx.scale(-1, 1);
      } else {
        ctx.translate(Math.floor(hx - Math.floor(hw / 2)), Math.floor(hy - 45));
      }
      const layers = [
        manifest.hero?.body,
        manifest.hero?.layers?.[activeEquipped.style],
        manifest.hero?.layers?.[activeEquipped.outfit],
        manifest.hero?.layers?.[activeEquipped.hat],
        manifest.hero?.layers?.[activeEquipped.weapon],
      ];
      for (const src of layers) {
        const img = src ? manifest._images[src] : null;
        if (img) {
          ctx.drawImage(img, fr * hw, 0, hw, hh, 0, 0, hw, hh);
        }
      }
      ctx.restore();
    };

    const render = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const t = save?.reduceMotion ? 0 : now / 1000;

      // Movement update
      let moving = false;
      const speed = 135;
      if (keysRef.current.left) {
        heroXRef.current = Math.max(60, heroXRef.current - speed * dt);
        facingRef.current = -1;
        moving = true;
      } else if (keysRef.current.right) {
        heroXRef.current = Math.min(420, heroXRef.current + speed * dt);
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

      const desiredPetX = heroXRef.current - facingRef.current * 36;
      const followAlpha = 1 - Math.exp(-6 * dt);
      petXRef.current += (desiredPetX - petXRef.current) * followAlpha;

      // Nearest hotspot check
      let bestSpot = null;
      let bestDist = 46;
      for (const sp of spots) {
        const d = Math.abs(heroXRef.current - sp.x);
        if (d < bestDist) {
          bestDist = d;
          bestSpot = sp;
        }
      }
      setNearSpot((prev) => (prev?.id === bestSpot?.id ? prev : bestSpot));

      // 1. Background Interior Backdrop
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      const bgImg = manifest._images[manifest.interiors?.[interiorKey]];
      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, CANVAS_W, CANVAS_H);
      }

      // 2. Scene-specific animated props
      if (type === 'rest') {
        // Animated fireplace flames (x=342..370, y=118..148)
        const flick = save?.reduceMotion ? 0 : Math.floor(t * 8) % 3;
        const fh = 10 + flick * 3;
        ctx.fillStyle = '#ff923e';
        ctx.fillRect(344, 148 - fh, 24, fh);
        ctx.fillStyle = '#ffd269';
        ctx.fillRect(348 + (flick % 2), 148 - fh + 3, 16, fh - 3);
        ctx.fillStyle = '#fff8eb';
        ctx.fillRect(353, 148 - Math.max(4, fh - 6), 6, 4);

        // Warm tea steam pixels above teapot
        if (!save?.reduceMotion) {
          for (let i = 0; i < 3; i += 1) {
            const ph = (t * 0.9 + i * 0.33) % 1;
            ctx.fillStyle = `rgba(255, 248, 235, ${(1 - ph) * 0.85})`;
            ctx.fillRect(
              Math.floor(166 + Math.sin(ph * 6 + i) * 3),
              Math.floor(114 - ph * 14),
              3,
              3
            );
          }
        }

        // Window mini weather shimmer
        if (!save?.reduceMotion) {
          ctx.fillStyle = 'rgba(255, 248, 235, 0.7)';
          const wx = 250 + Math.floor((t * 14) % 52);
          ctx.fillRect(wx, 58 + (Math.floor(t * 4) % 16), 2, 2);
        }
      } else if (type === 'wardrobe') {
        // Full-length mirror reflection inside (x=214..266, y=58..146)
        const mirrorPose =
          heroPoseOverrideRef.current.until > now && heroPoseOverrideRef.current.pose
            ? heroPoseOverrideRef.current.pose
            : moving
              ? 'walk'
              : MIRROR_POSES[mirrorPoseIdxRef.current];
        ctx.save();
        ctx.beginPath();
        ctx.rect(214, 58, 52, 88);
        ctx.clip();
        drawHeroAt(240, 140, mirrorPose, facingRef.current === 1, 0.42);
        ctx.restore();

        // Gentle sparkle on mirror glass
        if (!save?.reduceMotion && Math.floor(t * 3) % 2 === 0) {
          ctx.fillStyle = '#fff8eb';
          ctx.fillRect(222, 66, 3, 3);
          ctx.fillRect(254, 124, 2, 2);
        }
      } else if (type === 'pets') {
        // Greenhouse floating sun-motes
        if (!save?.reduceMotion) {
          ctx.fillStyle = 'rgba(255, 245, 220, 0.68)';
          for (let i = 0; i < 8; i += 1) {
            const mx = Math.floor(70 + ((i * 53 + t * 8) % 340));
            const my = Math.floor(42 + ((i * 31 + Math.sin(t * 2 + i) * 10) % 110));
            ctx.fillRect(mx, my, 2, 2);
          }
        }

        // Bloomed flowers in soil planter (x=344..388, y=172)
        const bloomColors = ['#ffa2b2', '#ffd269', '#78a6e8'];
        for (let b = 0; b < flowerBloomRef.current; b += 1) {
          const fx = 346 + b * 14;
          ctx.fillStyle = '#44944c';
          ctx.fillRect(fx + 2, 169, 2, 7);
          ctx.fillStyle = bloomColors[b % bloomColors.length];
          ctx.fillRect(fx, 164, 6, 5);
          ctx.fillStyle = '#fff8eb';
          ctx.fillRect(fx + 2, 166, 2, 2);
        }

        // Hanging Wind Chime sway
        if (!save?.reduceMotion && chimeUntilRef.current > now) {
          ctx.fillStyle = '#ffd269';
          ctx.fillRect(320 + Math.round(Math.sin(t * 18) * 3), 46, 14, 3);
        }

        // Locked Eggs in Left Straw Nest + Unlocked Pets Roaming Central Meadow
        let eggSlot = 0;
        let petSlot = 0;
        const nextBoxes = [];
        for (const p of PETS) {
          const pInfo = manifest.pets?.[p.id];
          if (!pInfo) continue;
          const pw = pInfo.frameW || 32;
          const ph = pInfo.frameH || 32;
          const pState = save?.pets?.[p.id];
          const unlocked = Boolean(pState?.unlocked);
          const isSelected = currentSelectedPet === p.id;

          if (!unlocked) {
            // Only display eggs that the player has actually obtained from battles!
            if (!pState?.eggObtained && p.id !== 'pip') continue;
            const ex = 56 + eggSlot * 24;
            const ey = 172;
            eggSlot += 1;
            nextBoxes.push({ id: p.id, unlocked: false, x: ex, y: ey });
            const eggImg = manifest._images[pInfo.egg];
            const eFr = save?.reduceMotion ? 0 : Math.floor(t * 3 + eggSlot) % 4;
            if (isSelected) {
              ctx.fillStyle = 'rgba(255, 214, 72, 0.5)';
              ctx.fillRect(ex - 13, ey - 3, 26, 5);
            }
            if (eggImg) {
              ctx.drawImage(eggImg, eFr * pw, 0, pw, ph, ex - Math.floor(pw / 2), ey - 29, pw, ph);
            }
          } else {
            const st = getPetStage(pState.xp || 0);
            const pImg = manifest._images[pInfo[`s${st}`]];
            const basePx = 165 + petSlot * 36;
            const wander = save?.reduceMotion ? 0 : Math.round(Math.sin(t * 1.1 + petSlot * 1.7) * 14);
            const px = basePx + wander;
            const py = FLOOR_Y - (petSlot % 2 === 0 ? 2 : 6);
            petSlot += 1;
            nextBoxes.push({ id: p.id, unlocked: true, x: px, y: py });

            const isCheering = (petCheerUntilRef.current[p.id] || 0) > now;
            const pPoseKey = isCheering ? 'cheer' : 'idle';
            const poseArr = pInfo.poses?.[pPoseKey] || [0, 1, 2, 3];
            const pFr = save?.reduceMotion
              ? poseArr[0]
              : poseArr[Math.floor(t * (isCheering ? 6 : 4) + petSlot) % poseArr.length];

            drawShadow(px, py, 18);
            if (isSelected) {
              ctx.fillStyle = 'rgba(255, 214, 72, 0.55)';
              ctx.fillRect(px - 11, py - 2, 22, 3);
            }
            if (pImg) {
              ctx.save();
              const faceLeft = Math.cos(t * 1.1 + petSlot * 1.7) < 0;
              if (faceLeft && !save?.reduceMotion) {
                ctx.translate(px + Math.floor(pw / 2), py - 29);
                ctx.scale(-1, 1);
                ctx.drawImage(pImg, pFr * pw, 0, pw, ph, 0, 0, pw, ph);
              } else {
                ctx.drawImage(pImg, pFr * pw, 0, pw, ph, px - Math.floor(pw / 2), py - 29, pw, ph);
              }
              ctx.restore();
            }

            // Active companion golden crown-star marker
            if (activePetId === p.id) {
              const bobS = save?.reduceMotion ? 0 : Math.round(Math.sin(t * 4) * 2);
              ctx.fillStyle = '#2b1b24';
              ctx.fillRect(px - 3, py - 35 + bobS, 6, 6);
              ctx.fillStyle = '#ffd269';
              ctx.fillRect(px - 2, py - 34 + bobS, 4, 4);
            }
          }
        }
        petHitboxesRef.current = nextBoxes;

        // Flying Berry Arc Animation -> Evolution Waterfall
        const bThrow = berryThrowRef.current;
        if (bThrow) {
          const el = now - bThrow.startMs;
          if (el < 520) {
            const p = el / 520;
            const bx = Math.floor(346 + (bThrow.targetX - 346) * p);
            const by = Math.floor(148 + (bThrow.targetY - 148) * p - Math.sin(p * Math.PI) * 46);
            ctx.fillStyle = '#2b1b24';
            ctx.fillRect(bx - 4, by - 4, 8, 8);
            ctx.fillStyle = '#e05688';
            ctx.fillRect(bx - 3, by - 3, 6, 6);
            ctx.fillStyle = '#70ce6c';
            ctx.fillRect(bx - 2, by - 5, 4, 2);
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

      // 3. Companion Pet (in rest & wardrobe rooms; pets room renders all pets in meadow)
      if (type !== 'pets') {
        const petInfo = manifest.pets?.[activePetId];
        const petImg = petInfo ? manifest._images[petInfo[`s${activePetStage}`]] : null;
        const pw = petInfo?.frameW || 32;
        const ph = petInfo?.frameH || 32;
        if (petImg) {
          const pFr = save?.reduceMotion ? 0 : Math.floor(t * 5) % 4;
          const hop = save?.reduceMotion ? 0 : Math.round(Math.abs(Math.sin(t * 4)) * -2);
          drawShadow(petXRef.current, FLOOR_Y, 18);
          ctx.save();
          if (facingRef.current === -1) {
            ctx.translate(Math.floor(petXRef.current + Math.floor(pw / 2)), FLOOR_Y - 29 + hop);
            ctx.scale(-1, 1);
            ctx.drawImage(petImg, pFr * pw, 0, pw, ph, 0, 0, pw, ph);
          } else {
            ctx.drawImage(petImg, pFr * pw, 0, pw, ph, Math.floor(petXRef.current - Math.floor(pw / 2)), FLOOR_Y - 29 + hop, pw, ph);
          }
          ctx.restore();
        }
      }

      // 4. Hero Sprite
      const override = heroPoseOverrideRef.current;
      const activePose =
        moving
          ? 'walk'
          : override.until > now && override.pose
            ? override.pose
            : type === 'wardrobe'
              ? MIRROR_POSES[mirrorPoseIdxRef.current]
              : 'idle';
      const heroDrawY = activePose === 'rest' ? FLOOR_Y - 26 : FLOOR_Y;
      const heroDrawX = activePose === 'rest' ? 84 : heroXRef.current;
      if (activePose !== 'rest') {
        drawShadow(heroDrawX, FLOOR_Y, 26);
      }
      drawHeroAt(heroDrawX, heroDrawY, activePose, facingRef.current === -1, 1);

      // 5. Pixel Burst FX Particles
      const alive = [];
      for (const pt of fxBurstRef.current) {
        const age = now - pt.born;
        if (age < pt.life) {
          const sec = age / 1000;
          const px = Math.floor(pt.x + pt.vx * sec);
          const py = Math.floor(pt.y + pt.vy * sec + 36 * sec * sec);
          ctx.fillStyle = pt.col;
          ctx.fillRect(px, py, 3, 3);
          alive.push(pt);
        }
      }
      fxBurstRef.current = alive;

      // 6. Subtle Glowing Exit Arrow at Door
      const exitBob = save?.reduceMotion ? 0 : Math.round(Math.sin(t * 4) * 2);
      const ex = type === 'rest' ? 416 : 422;
      ctx.fillStyle = '#2b1b24';
      ctx.fillRect(ex - 5, 146 + exitBob, 10, 8);
      ctx.fillStyle = '#ffd269';
      ctx.fillRect(ex - 4, 147 + exitBob, 8, 6);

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
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const handleCanvasClick = (e) => {
    const { x, y } = toCanvasCoords(e);

    // Check individual pets/eggs using exact rendered coordinates (CCGS P2-3 fix)
    if (type === 'pets') {
      for (const box of petHitboxesRef.current) {
        if (!box.unlocked) {
          if (Math.abs(x - box.x) <= 14 && y >= 142 && y <= 186) {
            playSfx('tap');
            onSelectPet?.(box.id);
            return;
          }
        } else if (Math.abs(x - box.x) <= 20 && y >= 146 && y <= 202) {
          onSelectPet?.(box.id);
          const curPat = save?.pets?.[box.id]?.patCount || 0;
          if (curPat < 3) {
            playSfx('pet');
            petCheerUntilRef.current[box.id] = performance.now() + 1400;
            spawnBurst(box.x, FLOOR_Y - 18, ['#ee5656', '#ffa2b2', '#ffd269'], 8);
            onPetCheer?.(box.id);
          } else {
            playSfx('tap');
          }
          return;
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
    walkTargetRef.current = Math.max(60, Math.min(420, x));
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
      <div className="stage-banner-strip">
        <div>
          <strong>{titleText}</strong>
          <span className="banner-en"> — 點擊室內家具互動，或點擊木門離開</span>
        </div>
        <button
          type="button"
          className="pixel-btn pixel-btn-xs pixel-btn-danger"
          onClick={triggerExit}
        >
          <PixelIcon name="home" size={16} />
          <span>走出小屋</span>
        </button>
      </div>

      <div className="world-canvas-container">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onClick={handleCanvasClick}
          onMouseMove={handleCanvasMove}
          onMouseLeave={() => setHoverLabel(null)}
          className="world-canvas pixel-art"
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
