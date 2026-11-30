import React, { useEffect, useRef, useState } from 'react';

let manifestPromise = null;
let manifestCache = null;
const imageCache = new Map();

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

export function getLoadedImage(src) {
  const img = imageCache.get(src);
  return img && img.__loadedImg ? img.__loadedImg : null;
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
          manifest.hero?.body,
          ...Object.values(manifest.hero?.layers || {}),
          ...Object.values(manifest.pets || {}).flatMap((p) => [p.egg, p.s1, p.s2, p.s3]),
          ...Object.values(manifest.monsters || {}).map((m) => m.sheet),
          ...Object.values(manifest.npcs || {}).map((n) => n.sheet),
          ...Object.values(manifest.props || {}).map((p) => p.sheet),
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
  const scale = size / 16;
  const imgW = (manifest._images?.[manifest.uiAtlas.src]?.width || 192) * scale;
  const imgH = (manifest._images?.[manifest.uiAtlas.src]?.height || 48) * scale;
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
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    if (paused || frameCount <= 1) {
      setIdx(0);
      return;
    }
    const ms = Math.max(80, Math.round(1000 / fps));
    const t = setInterval(() => {
      setIdx((v) => (v + 1) % frameCount);
    }, ms);
    return () => clearInterval(t);
  }, [frameCount, fps, paused]);
  return idx;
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
  const poseFrames = manifest?.hero?.poses?.[pose] || [0, 1, 2, 3];
  const fps = pose === 'walk' ? 8 : pose === 'attack' ? 9 : 4;
  const animStep = useFrameIndex(poseFrames.length, fps, paused);
  const frameIdx = poseFrames[animStep % poseFrames.length] ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !manifest?._images) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 32, 32);

    ctx.save();
    if (flipX) {
      ctx.translate(32, 0);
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
        ctx.drawImage(img, frameIdx * 32, 0, 32, 32, 0, 0, 32, 32);
      }
    }
    ctx.restore();
  }, [manifest, equipped, frameIdx, flipX]);

  return React.createElement('canvas', {
    ref: canvasRef,
    width: 32,
    height: 32,
    className: `pixel-art ${className}`,
    style: { width: 32 * scale, height: 32 * scale, imageRendering: 'pixelated' },
    'aria-hidden': true,
  });
}

export function PetSpriteCanvas({
  petId,
  stage = 1,
  scale = 3,
  flipX = false,
  paused = false,
  className = '',
}) {
  const manifest = useAssetManifest();
  const canvasRef = useRef(null);
  const petInfo = manifest?.pets?.[petId];
  const frameIdx = useFrameIndex(petInfo?.frames || 4, 5, paused);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !manifest?._images || !petInfo) return;
    const key = stage === 'egg' ? 'egg' : `s${stage}`;
    const img = manifest._images[petInfo[key]];
    if (!img) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 24, 24);
    ctx.save();
    if (flipX) {
      ctx.translate(24, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(img, frameIdx * 24, 0, 24, 24, 0, 0, 24, 24);
    ctx.restore();
  }, [manifest, petInfo, stage, frameIdx, flipX]);

  return React.createElement('canvas', {
    ref: canvasRef,
    width: 24,
    height: 24,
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
  const fw = info?.frameW || (isBoss ? 48 : 32);
  const fh = info?.frameH || (isBoss ? 48 : 32);
  const poseFrames = info?.poses?.[pose] || [0, 1, 2, 3];
  const step = useFrameIndex(poseFrames.length, pose === 'idle' ? 4 : 8, paused);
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
    className: `pixel-art ${className}`,
    style: { width: fw * scale, height: fh * scale, imageRendering: 'pixelated' },
    'aria-hidden': true,
  });
}

export function NpcSpriteCanvas({ npcId, scale = 3, paused = false, className = '' }) {
  const manifest = useAssetManifest();
  const canvasRef = useRef(null);
  const info = manifest?.npcs?.[npcId];
  const frameIdx = useFrameIndex(info?.frames || 4, 3, paused);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !manifest?._images || !info) return;
    const img = manifest._images[info.sheet];
    if (!img) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 32, 32);
    ctx.drawImage(img, frameIdx * 32, 0, 32, 32, 0, 0, 32, 32);
  }, [manifest, info, frameIdx]);

  return React.createElement('canvas', {
    ref: canvasRef,
    width: 32,
    height: 32,
    className: `pixel-art ${className}`,
    style: { width: 32 * scale, height: 32 * scale, imageRendering: 'pixelated' },
    'aria-hidden': true,
  });
}
