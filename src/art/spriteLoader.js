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
    if (typeof document !== 'undefined' && document.hidden) return;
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

export function loadImage(src, retries = 1) {
  if (!src) return Promise.resolve(null);
  if (imageCache.has(src)) return imageCache.get(src);
  const attemptLoad = (remaining) =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        if (remaining > 0) {
          setTimeout(() => resolve(attemptLoad(remaining - 1)), 250);
        } else {
          imageCache.delete(src);
          resolve(null);
        }
      };
      img.src = src;
    });
  const p = attemptLoad(retries);
  imageCache.set(src, p);
  return p;
}

export async function loadGameAssets() {
  if (manifestCache) return manifestCache;
  if (!manifestPromise) {
    manifestPromise = fetch('/assets/manifest.json')
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Manifest HTTP ${res.status}`);
        }
        return res.json();
      })
      .then(async (manifest) => {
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
        manifestCache = manifest;
        return manifest;
      })
      .catch((err) => {
        manifestPromise = null;
        throw err;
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
  const scale = size / 16;
  const imgW = (manifest._images?.[manifest.uiAtlas.src]?.width || 192) * scale;
  const imgH = (manifest._images?.[manifest.uiAtlas.src]?.height || 80) * scale;
  return React.createElement('span', {
    className: `pixel-art pixel-atlas-icon ${className}`,
    role: title ? 'img' : undefined,
    'aria-label': title || undefined,
    'aria-hidden': title ? undefined : true,
    style: {
      width: size,
      height: size,
      display: 'inline-block',
      flexShrink: 0,
      backgroundImage: `url(${manifest.uiAtlas.src})`,
      backgroundPosition: `-${cell.x * scale}px -${cell.y * scale}px`,
      backgroundSize: `${imgW}px ${imgH}px`,
      backgroundRepeat: 'no-repeat',
      imageRendering: 'pixelated',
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
  const scale = size / 16;
  const imgW = (manifest._images?.[manifest.wordAtlas.src]?.width || 160) * scale;
  const imgH = (manifest._images?.[manifest.wordAtlas.src]?.height || 160) * scale;
  return React.createElement('span', {
    className: `pixel-art pixel-atlas-icon ${className}`,
    role: alt ? 'img' : undefined,
    'aria-label': alt || undefined,
    'aria-hidden': alt ? undefined : true,
    style: {
      width: size,
      height: size,
      display: 'inline-block',
      flexShrink: 0,
      backgroundImage: `url(${manifest.wordAtlas.src})`,
      backgroundPosition: `-${cell.x * scale}px -${cell.y * scale}px`,
      backgroundSize: `${imgW}px ${imgH}px`,
      backgroundRepeat: 'no-repeat',
      imageRendering: 'pixelated',
    },
  });
}

function useFrameIndex(frameCount, fps, paused) {
  const active = !paused && frameCount > 1;
  const [frameIdx, setFrameIdx] = useState(0);
  useEffect(() => {
    if (!active) {
      setFrameIdx(0);
      return undefined;
    }
    const compute = (t) => Math.floor((t * TICK_MS * fps) / 1000) % frameCount;
    setFrameIdx(compute(sharedTick));
    const listener = (nextTick) => {
      const next = compute(nextTick);
      setFrameIdx((prev) => (prev === next ? prev : next));
    };
    tickListeners.add(listener);
    startSharedTickerIfNeeded();
    return () => {
      tickListeners.delete(listener);
      stopSharedTickerIfEmpty();
    };
  }, [active, frameCount, fps]);
  return active ? frameIdx : 0;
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
  const fw = manifest?.hero?.frameW || 48;
  const fh = manifest?.hero?.frameH || 48;
  const poseFrames = manifest?.hero?.poses?.[pose] || manifest?.hero?.poses?.idle || [0, 1, 2, 3];
  const fps =
    pose === 'walk'
      ? 8
      : pose === 'attack'
        ? 9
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
    className: `pixel-art ${className}`,
    style: { width: 32 * scale, height: 32 * scale, imageRendering: 'pixelated' },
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
  const fw = petInfo?.frameW || 32;
  const fh = petInfo?.frameH || 32;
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
    className: `pixel-art ${className}`,
    style: { width: 24 * scale, height: 24 * scale, imageRendering: 'pixelated' },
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
  const fw = info?.frameW || (isBoss ? 64 : 48);
  const fh = info?.frameH || (isBoss ? 64 : 48);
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

  const baseCss = isBoss ? 48 : 32;
  return React.createElement('canvas', {
    ref: canvasRef,
    width: fw,
    height: fh,
    className: `pixel-art ${className}`,
    style: { width: baseCss * scale, height: baseCss * scale, imageRendering: 'pixelated' },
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
  const fw = info?.frameW || 48;
  const fh = info?.frameH || 48;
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
  }, [manifest, info, frameIdx, fw, fh]);

  return React.createElement('canvas', {
    ref: canvasRef,
    width: fw,
    height: fh,
    className: `pixel-art ${className}`,
    style: { width: 32 * scale, height: 32 * scale, imageRendering: 'pixelated' },
    'aria-hidden': true,
  });
}
