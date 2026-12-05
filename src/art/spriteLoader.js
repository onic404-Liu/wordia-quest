import React, { useEffect, useRef, useState } from 'react';

let manifestPromise = null;
let manifestCache = null;
const imageCache = new Map();

// Single shared animation timer to avoid spawning multiple setIntervals across sprites
const TICK_MS = 100;
let sharedTick = 0;
let sharedTimerId = null;
const tickListeners = new Set();

function startSharedTickerIfNeeded() {
  if (sharedTimerId !== null || tickListeners.size === 0) return;
  sharedTimerId = setInterval(() => {
    sharedTick += 1;
    for (const cb of tickListeners) {
      cb(sharedTick);
    }
  }, TICK_MS);
}

function stopSharedTickerIfEmpty() {
  if (sharedTimerId !== null && tickListeners.size === 0) {
    clearInterval(sharedTimerId);
    sharedTimerId = null;
  }
}

export function useSharedTick(active = true) {
  const [tick, setTick] = useState(sharedTick);
  useEffect(() => {
    if (!active) return undefined;
    const listener = (nextTick) => setTick(nextTick);
    tickListeners.add(listener);
    startSharedTickerIfNeeded();
    return () => {
      tickListeners.delete(listener);
      stopSharedTickerIfEmpty();
    };
  }, [active]);
  return active ? tick : 0;
}

export function loadImage(src) {
  if (!src) return Promise.resolve(null);
  if (imageCache.has(src)) return imageCache.get(src);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
  imageCache.set(src, p);
  return p;
}

export async function loadGameAssets() {
  if (manifestCache) return manifestCache;
  if (!manifestPromise) {
    manifestPromise = fetch('/assets/manifest.json')
      .then((res) => res.json())
      .then(async (manifest) => {
        manifestCache = manifest;
        const urls = new Set([
          ...Object.values(manifest.backgrounds || {}),
          ...Object.values(manifest.interiors || {}),
          manifest.hero?.body,
          ...Object.values(manifest.hero?.layers || {}),
          ...Object.values(manifest.pets || {}).flatMap((p) => [p.egg, p.s1, p.s2, p.s3]),
          ...Object.values(manifest.monsters || {}).map((m) => m.sheet),
          ...Object.values(manifest.npcs || {}).map((n) => n.sheet),
          ...Object.values(manifest.props || {}).map((p) => p.sheet),
          manifest.props?.fxAnim?.sheet,
          manifest.props?.bossFx?.sheet,
          manifest.uiAtlas?.src,
          manifest.wordAtlas?.src,
        ]);
        const loadedPairs = await Promise.all(
          [...urls].filter(Boolean).map(async (u) => {
            const img = await loadImage(u);
            return [u, img];
          })
        );
        manifest._images = Object.fromEntries(loadedPairs);
        return manifest;
      });
  }
  return manifestPromise;
}

export function useAssetManifest() {
  const [manifest, setManifest] = useState(manifestCache);
  useEffect(() => {
    if (!manifestCache) {
      loadGameAssets().then((m) => setManifest(m));
    }
  }, []);
  return manifest;
}

export function PixelIcon({ name, size = 24, className = '', title = '' }) {
  const manifest = useAssetManifest();
  const cell = manifest?.uiAtlas?.icons?.[name];
  if (!cell) {
    return React.createElement('span', {
      className: `pixel-icon-placeholder ${className}`,
      style: { width: size, height: size, display: 'inline-block' },
      'aria-hidden': true,
    });
  }
  const cw = cell.w || 16;
  const ch = cell.h || 16;
  const scale = size / cw;
  const imgW = (manifest._images?.[manifest.uiAtlas.src]?.width || 192) * scale;
  const imgH = (manifest._images?.[manifest.uiAtlas.src]?.height || 80) * scale;
  return React.createElement('span', {
    className: `${cw > 16 ? 'hibit-sprite' : 'pixel-art'} pixel-atlas-icon ${className}`,
    role: title ? 'img' : undefined,
    'aria-label': title || undefined,
    'aria-hidden': title ? undefined : true,
    style: {
      width: size,
      height: size * (ch / cw),
      display: 'inline-block',
      flexShrink: 0,
      backgroundImage: `url(${manifest.uiAtlas.src})`,
      backgroundPosition: `-${cell.x * scale}px -${cell.y * scale}px`,
      backgroundSize: `${imgW}px ${imgH}px`,
      backgroundRepeat: 'no-repeat',
      imageRendering: cw > 16 ? 'auto' : 'pixelated',
    },
  });
}

export function PixelWordIcon({ wordId, size = 48, className = '', alt = '' }) {
  const manifest = useAssetManifest();
  const cell = manifest?.wordAtlas?.words?.[wordId];
  if (!cell) {
    return React.createElement('span', {
      className: `pixel-icon-placeholder ${className}`,
      style: { width: size, height: size, display: 'inline-block' },
      'aria-hidden': true,
    });
  }
  const cw = cell.w || 16;
  const ch = cell.h || 16;
  const scale = size / cw;
  const imgW = (manifest._images?.[manifest.wordAtlas.src]?.width || 160) * scale;
  const imgH = (manifest._images?.[manifest.wordAtlas.src]?.height || 160) * scale;
  return React.createElement('span', {
    className: `${cw > 16 ? 'hibit-sprite' : 'pixel-art'} pixel-atlas-icon ${className}`,
    role: alt ? 'img' : undefined,
    'aria-label': alt || undefined,
    'aria-hidden': alt ? undefined : true,
    style: {
      width: size,
      height: size * (ch / cw),
      display: 'inline-block',
      flexShrink: 0,
      backgroundImage: `url(${manifest.wordAtlas.src})`,
      backgroundPosition: `-${cell.x * scale}px -${cell.y * scale}px`,
      backgroundSize: `${imgW}px ${imgH}px`,
      backgroundRepeat: 'no-repeat',
      imageRendering: cw > 16 ? 'auto' : 'pixelated',
    },
  });
}

function useFrameIndex(frameCount, fps, paused) {
  const active = !paused && frameCount > 1;
  const tick = useSharedTick(active);
  if (!active) return 0;
  return Math.floor((tick * TICK_MS * fps) / 1000) % frameCount;
}

export function HeroSpriteCanvas({
  equipped,
  pose = 'idle',
  scale = 3,
  flipX = false,
  paused = false,
  className = '',
}) {
  const manifest = useAssetManifest();
  const canvasRef = useRef(null);
  const fw = manifest?.hero?.frameW || 32;
  const fh = manifest?.hero?.frameH || 32;
  const isHiBit = Boolean(manifest?.hero?.hiBit || fw > 64);
  const poseFrames = manifest?.hero?.poses?.[pose] || manifest?.hero?.poses?.idle || [0, 1, 2, 3];
  const fps =
    pose === 'walk'
      ? 12
      : pose === 'attack'
        ? 10
        : pose === 'cast' || pose === 'happy'
          ? 6
          : pose === 'rest'
            ? 2
            : 4;
  const animStep = useFrameIndex(poseFrames.length, fps, paused);
  const frameIdx = poseFrames[animStep % poseFrames.length] ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !manifest?._images) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, fw, fh);

    ctx.save();
    if (flipX) {
      ctx.translate(fw, 0);
      ctx.scale(-1, 1);
    }
    const order = [
      manifest.hero.body,
      manifest.hero.layers[equipped?.style],
      manifest.hero.layers[equipped?.outfit],
      manifest.hero.layers[equipped?.hat],
      manifest.hero.layers[equipped?.weapon],
    ];
    for (const src of order) {
      const img = src ? manifest._images[src] : null;
      if (img) {
        ctx.drawImage(img, frameIdx * fw, 0, fw, fh, 0, 0, fw, fh);
      }
    }
    ctx.restore();
  }, [manifest, equipped, frameIdx, flipX, fw, fh]);

  return React.createElement('canvas', {
    ref: canvasRef,
    width: fw,
    height: fh,
    className: `${isHiBit ? 'hibit-sprite' : 'pixel-art'} ${className}`,
    style: {
      width: 32 * scale,
      height: 32 * scale,
      imageRendering: isHiBit ? 'auto' : 'pixelated',
    },
    'aria-hidden': true,
  });
}

export function PetSpriteCanvas({
  petId,
  stage = 1,
  pose = 'idle',
  scale = 3,
  flipX = false,
  paused = false,
  className = '',
}) {
  const manifest = useAssetManifest();
  const canvasRef = useRef(null);
  const petInfo = manifest?.pets?.[petId];
  const fw = petInfo?.frameW || 24;
  const fh = petInfo?.frameH || 24;
  const isHiBit = Boolean(petInfo?.hiBit || fw > 48);
  const isEgg = stage === 'egg';
  const poseFrames = isEgg
    ? petInfo?.eggPoses?.[pose === 'hatch' ? 'hatch' : 'wobble'] || [0, 1, 2, 3]
    : petInfo?.poses?.[pose] || petInfo?.poses?.idle || [0, 1, 2, 3];
  const fps = pose === 'cheer' || pose === 'skill' || pose === 'hatch' ? 6 : 5;
  const animStep = useFrameIndex(poseFrames.length, fps, paused);
  const frameIdx = poseFrames[animStep % poseFrames.length] ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !manifest?._images || !petInfo) return;
    const key = isEgg ? 'egg' : `s${stage}`;
    const img = manifest._images[petInfo[key]];
    if (!img) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, fw, fh);
    ctx.save();
    if (flipX) {
      ctx.translate(fw, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(img, frameIdx * fw, 0, fw, fh, 0, 0, fw, fh);
    ctx.restore();
  }, [manifest, petInfo, isEgg, stage, frameIdx, flipX, fw, fh]);

  return React.createElement('canvas', {
    ref: canvasRef,
    width: fw,
    height: fh,
    className: `${isHiBit ? 'hibit-sprite' : 'pixel-art'} ${className}`,
    style: {
      width: 24 * scale,
      height: 24 * scale,
      imageRendering: isHiBit ? 'auto' : 'pixelated',
    },
    'aria-hidden': true,
  });
}

export function MonsterSpriteCanvas({
  spriteId,
  isBoss = false,
  pose = 'idle',
  scale = 3,
  paused = false,
  className = '',
}) {
  const manifest = useAssetManifest();
  const canvasRef = useRef(null);
  const info = manifest?.monsters?.[spriteId];
  const baseBox = isBoss ? 48 : 32;
  const fw = info?.frameW || baseBox;
  const fh = info?.frameH || baseBox;
  const isHiBit = Boolean(info?.hiBit || fw > 64);
  const poseFrames = info?.poses?.[pose] || info?.poses?.idle || [0, 1, 2, 3];
  const fps = pose === 'idle' ? 4 : pose === 'purify' ? 5 : 8;
  const step = useFrameIndex(poseFrames.length, fps, paused);
  const frameIdx = poseFrames[step % poseFrames.length] ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !manifest?._images || !info) return;
    const img = manifest._images[info.sheet];
    if (!img) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, fw, fh);
    ctx.drawImage(img, frameIdx * fw, 0, fw, fh, 0, 0, fw, fh);
  }, [manifest, info, fw, fh, frameIdx]);

  return React.createElement('canvas', {
    ref: canvasRef,
    width: fw,
    height: fh,
    className: `${isHiBit ? 'hibit-sprite' : 'pixel-art'} ${className}`,
    style: {
      width: baseBox * scale,
      height: baseBox * scale,
      imageRendering: isHiBit ? 'auto' : 'pixelated',
    },
    'aria-hidden': true,
  });
}

export function NpcSpriteCanvas({
  npcId,
  pose = 'idle',
  scale = 3,
  paused = false,
  className = '',
}) {
  const manifest = useAssetManifest();
  const canvasRef = useRef(null);
  const info = manifest?.npcs?.[npcId];
  const fw = info?.frameW || 32;
  const fh = info?.frameH || 32;
  const isHiBit = Boolean(info?.hiBit || fw > 64);
  const poseFrames = info?.poses?.[pose] || info?.poses?.idle || [0, 1, 2, 3];
  const step = useFrameIndex(poseFrames.length, pose === 'talk' ? 5 : 3, paused);
  const frameIdx = poseFrames[step % poseFrames.length] ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !manifest?._images || !info) return;
    const img = manifest._images[info.sheet];
    if (!img) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, fw, fh);
    ctx.drawImage(img, frameIdx * fw, 0, fw, fh, 0, 0, fw, fh);
  }, [manifest, info, fw, fh, frameIdx]);

  return React.createElement('canvas', {
    ref: canvasRef,
    width: fw,
    height: fh,
    className: `${isHiBit ? 'hibit-sprite' : 'pixel-art'} ${className}`,
    style: {
      width: 32 * scale,
      height: 32 * scale,
      imageRendering: isHiBit ? 'auto' : 'pixelated',
    },
    'aria-hidden': true,
  });
}

// --- Shared 32-bit Hi-Bit Scene Canvas Renderers (grounded at footX, footY) ---

export function drawSoftShadow(ctx, cx, footY, rx, ry = 7, alpha = 0.56) {
  ctx.save();
  const x = Math.round(cx);
  const y = Math.round(footY - 1);
  const outerRx = Math.max(8, Math.round(rx * 1.25));
  const outerRy = Math.max(4, Math.round(ry * 1.35));
  const grad = ctx.createRadialGradient(x, y, Math.max(2, Math.round(rx * 0.15)), x, y, outerRx);
  grad.addColorStop(0, `rgba(28, 16, 22, ${Math.min(0.85, alpha * 1.15).toFixed(2)})`);
  grad.addColorStop(0.58, `rgba(38, 22, 30, ${(alpha * 0.72).toFixed(2)})`);
  grad.addColorStop(1, 'rgba(38, 22, 30, 0)');
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, outerRy / outerRx);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, outerRx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = `rgba(28, 16, 22, ${(alpha * 0.75).toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.round(rx * 0.76), Math.max(3, Math.round(ry * 0.72)), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawSceneHero(
  ctx,
  manifest,
  equipped,
  frameIdx,
  footX,
  footY,
  flipX = false,
  displaySize = 116,
  alpha = 1
) {
  if (!manifest?.hero || !manifest._images) return;
  const fw = manifest.hero.frameW || 32;
  const fh = manifest.hero.frameH || 32;
  const footAnchor = manifest.hero.footY || Math.round(fh * 0.85);
  const isHiBit = Boolean(manifest.hero.hiBit || fw > 64);
  const footOffset = Math.round((footAnchor / fh) * displaySize);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = isHiBit;
  if (isHiBit) ctx.imageSmoothingQuality = 'high';

  if (flipX) {
    ctx.translate(Math.round(footX + displaySize / 2), Math.round(footY - footOffset));
    ctx.scale(-1, 1);
  } else {
    ctx.translate(Math.round(footX - displaySize / 2), Math.round(footY - footOffset));
  }

  const layers = [
    manifest.hero.body,
    manifest.hero.layers?.[equipped?.style],
    manifest.hero.layers?.[equipped?.outfit],
    manifest.hero.layers?.[equipped?.hat],
    manifest.hero.layers?.[equipped?.weapon],
  ];
  for (const src of layers) {
    const img = src ? manifest._images[src] : null;
    if (img) {
      ctx.drawImage(img, frameIdx * fw, 0, fw, fh, 0, 0, displaySize, displaySize);
    }
  }
  ctx.restore();
}

export function drawScenePet(
  ctx,
  manifest,
  petId,
  stageKey,
  frameIdx,
  footX,
  footY,
  flipX = false,
  displaySize = 68
) {
  const pInfo = manifest?.pets?.[petId];
  const img = pInfo ? manifest._images?.[pInfo[stageKey]] : null;
  if (!pInfo || !img) return;
  const fw = pInfo.frameW || 24;
  const fh = pInfo.frameH || 24;
  const footAnchor = pInfo.footY || Math.round(fh * 0.84);
  const isHiBit = Boolean(pInfo.hiBit || fw > 48);
  const footOffset = Math.round((footAnchor / fh) * displaySize);

  ctx.save();
  ctx.imageSmoothingEnabled = isHiBit;
  if (isHiBit) ctx.imageSmoothingQuality = 'high';
  if (flipX) {
    ctx.translate(Math.round(footX + displaySize / 2), Math.round(footY - footOffset));
    ctx.scale(-1, 1);
  } else {
    ctx.translate(Math.round(footX - displaySize / 2), Math.round(footY - footOffset));
  }
  ctx.drawImage(img, frameIdx * fw, 0, fw, fh, 0, 0, displaySize, displaySize);
  ctx.restore();
}

export function drawSceneMonster(
  ctx,
  manifest,
  spriteId,
  isBoss,
  frameIdx,
  footX,
  footY,
  alpha = 1,
  displaySize = null
) {
  const info = manifest?.monsters?.[spriteId];
  const img = info ? manifest._images?.[info.sheet] : null;
  if (!info || !img) return;
  const fw = info.frameW || (isBoss ? 48 : 32);
  const fh = info.frameH || (isBoss ? 48 : 32);
  const footAnchor = info.footY || (isBoss ? Math.round(fh * 0.9) : Math.round(fh * 0.85));
  const isHiBit = Boolean(info.hiBit || fw > 64);
  const size = displaySize || (isBoss ? 136 : 86);
  const footOffset = Math.round((footAnchor / fh) * size);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = isHiBit;
  if (isHiBit) ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    img,
    frameIdx * fw,
    0,
    fw,
    fh,
    Math.round(footX - size / 2),
    Math.round(footY - footOffset),
    size,
    size
  );
  ctx.restore();
}

export function drawSceneNpc(ctx, manifest, npcId, frameIdx, footX, footY, displaySize = 86) {
  const info = manifest?.npcs?.[npcId];
  const img = info ? manifest._images?.[info.sheet] : null;
  if (!info || !img) return;
  const fw = info.frameW || 32;
  const fh = info.frameH || 32;
  const footAnchor = info.footY || Math.round(fh * 0.9);
  const isHiBit = Boolean(info.hiBit || fw > 64);
  const footOffset = Math.round((footAnchor / fh) * displaySize);

  ctx.save();
  ctx.imageSmoothingEnabled = isHiBit;
  if (isHiBit) ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    img,
    frameIdx * fw,
    0,
    fw,
    fh,
    Math.round(footX - displaySize / 2),
    Math.round(footY - footOffset),
    displaySize,
    displaySize
  );
  ctx.restore();
}

export function drawSceneProp(ctx, manifest, propKey, frameIdx, footX, footY, displayW, displayH) {
  const info = manifest?.props?.[propKey];
  const img = info ? manifest._images?.[info.sheet] : null;
  if (!info || !img) return;
  const fw = info.frameW || img.width;
  const fh = info.frameH || img.height;
  const footAnchor = info.footY || Math.round(fh * 0.93);
  const isHiBit = Boolean(info.hiBit || fw > 64);
  const footOffset = Math.round((footAnchor / fh) * displayH);

  ctx.save();
  ctx.imageSmoothingEnabled = isHiBit;
  if (isHiBit) ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    img,
    frameIdx * fw,
    0,
    fw,
    fh,
    Math.round(footX - displayW / 2),
    Math.round(footY - footOffset),
    displayW,
    displayH
  );
  ctx.restore();
}
