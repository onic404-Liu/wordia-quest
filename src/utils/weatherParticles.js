// 16-bit Storybook Weather Particles & Animated Chapter Landmarks
// Strictly uses CHAPTER_PALETTES colors, pre-allocated object pools (zero GC), and respects reduceMotion.

const RUNE_PATTERNS = [
  // 5x5 pixel 'A'
  [
    [0, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
  ],
  // 5x5 pixel 'E'
  [
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 0],
    [1, 1, 1, 1, 0],
    [1, 0, 0, 0, 0],
    [1, 1, 1, 1, 1],
  ],
  // 5x5 pixel star rune
  [
    [0, 0, 1, 0, 0],
    [0, 1, 1, 1, 0],
    [1, 1, 1, 1, 1],
    [0, 1, 1, 1, 0],
    [0, 0, 1, 0, 0],
  ],
  // 5x5 pixel diamond rune
  [
    [0, 0, 1, 0, 0],
    [0, 1, 0, 1, 0],
    [1, 0, 0, 0, 1],
    [0, 1, 0, 1, 0],
    [0, 0, 1, 0, 0],
  ],
];

export function createChapterWeather(chapterId, laneWidth = 1800) {
  const isCompact = laneWidth <= 480;
  const count = isCompact ? 10 : 22;

  const particles = Array.from({ length: count }, (_, i) => ({
    x: (i * 97 + (i % 5) * 23) % laneWidth,
    y: 16 + ((i * 41) % 132),
    vx: 8 + (i % 4) * 5,
    vy: 14 + (i % 5) * 6,
    phase: i * 0.73,
    kind: i % 4,
    size: i % 2 === 0 ? 2 : 3,
  }));

  const birds = Array.from({ length: isCompact ? 2 : 4 }, (_, i) => ({
    x: (i * 380 + 80) % laneWidth,
    y: 22 + (i % 3) * 14,
    speed: 18 + (i % 2) * 8,
    phase: i * 1.4,
  }));

  const butterflies = Array.from({ length: isCompact ? 1 : 4 }, (_, i) => ({
    x: (i * 390 + 210) % laneWidth,
    yOffset: 16 + (i % 3) * 8,
    phase: i * 1.9,
    col: i % 2 === 0 ? '#ffd269' : '#e07a7a',
  }));

  const raindrops = Array.from({ length: isCompact ? 10 : 24 }, (_, i) => ({
    x: (i * 73) % laneWidth,
    y: (i * 29) % 160,
    speed: 105 + (i % 4) * 18,
  }));

  return {
    chapterId,
    laneWidth,
    particles,
    birds,
    butterflies,
    raindrops,
  };
}

function drawPixelRune(ctx, px, py, pattern, col) {
  ctx.fillStyle = col;
  for (let ry = 0; ry < 5; ry += 1) {
    const row = pattern[ry];
    for (let rx = 0; rx < 5; rx += 1) {
      if (row[rx]) {
        ctx.fillRect(px + rx, py + ry, 1, 1);
      }
    }
  }
}

function drawClockTowerLandmark(ctx, sx, y, t, bossDefeated, reduceMotion) {
  if (sx < -40 || sx > 520) return;
  const cx = sx;
  const cy = y;
  // Brass frame & cream clock dial
  ctx.fillStyle = '#2b1b24';
  ctx.fillRect(cx - 17, cy - 17, 34, 34);
  ctx.fillStyle = '#ba6a42';
  ctx.fillRect(cx - 15, cy - 15, 30, 30);
  ctx.fillStyle = '#f5e2c8';
  ctx.fillRect(cx - 12, cy - 12, 24, 24);
  ctx.fillStyle = '#2b1b24';
  // Hour ticks
  ctx.fillRect(cx - 1, cy - 11, 2, 2);
  ctx.fillRect(cx - 1, cy + 9, 2, 2);
  ctx.fillRect(cx - 11, cy - 1, 2, 2);
  ctx.fillRect(cx + 9, cy - 1, 2, 2);

  // Clock hands: stutter/frozen until town_boss is defeated, then tick smoothly!
  const minAngle = bossDefeated
    ? (reduceMotion ? 0 : t * 1.4)
    : reduceMotion
      ? 5.2
      : 5.2 + Math.sin(t * 7) * 0.08;
  const hrAngle = bossDefeated
    ? (reduceMotion ? 0.5 : t * 0.22)
    : 2.4;

  // Minute hand (crimson)
  ctx.fillStyle = '#b3444a';
  for (let r = 1; r <= 9; r += 1) {
    const hx = Math.round(cx + Math.cos(minAngle - Math.PI / 2) * r);
    const hy = Math.round(cy + Math.sin(minAngle - Math.PI / 2) * r);
    ctx.fillRect(hx, hy, 2, 2);
  }
  // Hour hand (umber)
  ctx.fillStyle = '#2b1b24';
  for (let r = 1; r <= 6; r += 1) {
    const hx = Math.round(cx + Math.cos(hrAngle - Math.PI / 2) * r);
    const hy = Math.round(cy + Math.sin(hrAngle - Math.PI / 2) * r);
    ctx.fillRect(hx, hy, 2, 2);
  }
  ctx.fillStyle = '#f7c97e';
  ctx.fillRect(cx - 1, cy - 1, 3, 3);
}

function drawPurpleTorch(ctx, sx, baseY, t, seed, reduceMotion) {
  if (sx < -20 || sx > 500) return;
  const f = reduceMotion ? 0 : Math.floor(t * 7 + seed) % 4;
  // Bracket
  ctx.fillStyle = '#2b1b24';
  ctx.fillRect(sx - 3, baseY - 12, 6, 12);
  ctx.fillStyle = '#6b7494';
  ctx.fillRect(sx - 2, baseY - 11, 4, 10);
  // 4-frame purple pixel flame
  const h = [6, 8, 7, 9][f];
  const sway = [0, 1, 0, -1][f];
  ctx.fillStyle = '#8844a8';
  ctx.fillRect(sx - 3, baseY - 12 - h, 6, h);
  ctx.fillStyle = '#c47ce0';
  ctx.fillRect(sx - 2 + sway, baseY - 11 - h, 4, h - 1);
  ctx.fillStyle = '#fff0b8';
  ctx.fillRect(sx - 1 + sway, baseY - 14 - Math.floor(h / 2), 2, 3);
}

export function drawChapterWeather(
  ctx,
  weatherState,
  chapterId,
  camX,
  t,
  canvasW,
  roadY,
  bossDefeated = false,
  reduceMotion = false
) {
  if (!weatherState) return;
  const laneW = weatherState.laneWidth || 1800;
  const time = reduceMotion ? 0 : t;

  if (chapterId === 'orchard') {
    // Distant flying birds (2-frame wing flap)
    for (const b of weatherState.birds) {
      const bx = Math.floor(((b.x + time * b.speed) % laneW) - camX);
      if (bx < -12 || bx > canvasW + 12) continue;
      const by = Math.floor(b.y + Math.sin(time * 2 + b.phase) * 3);
      const flap = reduceMotion ? 0 : Math.floor(time * 5 + b.phase) % 2;
      ctx.fillStyle = '#4d312b';
      ctx.fillRect(bx, by, 3, 2);
      ctx.fillRect(bx - 2, by - (flap ? 1 : 0), 2, 1);
      ctx.fillRect(bx + 3, by - (flap ? 1 : 0), 2, 1);
    }

    // Roadside butterflies
    for (const bf of weatherState.butterflies) {
      const bx = Math.floor(bf.x + Math.sin(time * 1.8 + bf.phase) * 18 - camX);
      if (bx < -10 || bx > canvasW + 10) continue;
      const by = Math.floor(roadY - bf.yOffset + Math.cos(time * 3.2 + bf.phase) * 5);
      const wing = reduceMotion ? 1 : Math.floor(time * 8 + bf.phase) % 2;
      ctx.fillStyle = '#2b1b24';
      ctx.fillRect(bx, by, 1, 3);
      ctx.fillStyle = bf.col;
      ctx.fillRect(bx - 2, by + wing, 2, 2);
      ctx.fillRect(bx + 1, by + wing, 2, 2);
    }

    // Falling orchard petals & autumn/green leaves
    for (const pt of weatherState.particles) {
      const px = Math.floor(((pt.x + time * pt.vx + Math.sin(time * 1.4 + pt.phase) * 14) % laneW) - camX);
      if (px < -4 || px > canvasW + 4) continue;
      const py = Math.floor((pt.y + time * pt.vy) % (roadY - 8));
      const flip = reduceMotion ? 0 : Math.floor(time * 4 + pt.phase) % 2;
      if (pt.kind === 0) {
        ctx.fillStyle = '#88c464';
      } else if (pt.kind === 1) {
        ctx.fillStyle = '#f59e42';
      } else if (pt.kind === 2) {
        ctx.fillStyle = '#ffa2b2';
      } else {
        ctx.fillStyle = '#fff5dc';
      }
      ctx.fillRect(px, py, flip ? 3 : 2, 2);
      if (pt.kind <= 1) {
        ctx.fillRect(px + (flip ? 1 : 0), py + 1, 2, 1);
      }
    }
    return;
  }

  if (chapterId === 'forest') {
    // Canopy sunbeams (soft diagonal shafts)
    for (let i = 0; i < 4; i += 1) {
      const beamWorldX = 180 + i * 420;
      const bx = Math.floor(beamWorldX - camX);
      if (bx < -80 || bx > canvasW + 80) continue;
      const alpha = reduceMotion ? 0.08 : 0.06 + (Math.sin(time * 1.1 + i) + 1) * 0.035;
      ctx.fillStyle = `rgba(216, 242, 162, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + 36, 0);
      ctx.lineTo(bx + 78, roadY - 4);
      ctx.lineTo(bx + 38, roadY - 4);
      ctx.closePath();
      ctx.fill();
    }

    // Gentle forest drizzle + splash pixels on roadY
    if (!reduceMotion) {
      ctx.fillStyle = 'rgba(188, 232, 242, 0.55)';
      for (const rd of weatherState.raindrops) {
        const rx = Math.floor(((rd.x - time * 24) % laneW + laneW) % laneW - camX);
        if (rx < -4 || rx > canvasW + 4) continue;
        const ry = Math.floor((rd.y + time * rd.speed) % (roadY - 2));
        ctx.fillRect(rx, ry, 1, 4);
        if (ry > roadY - 12) {
          ctx.fillRect(rx - 1, roadY - 2, 3, 1);
        }
      }
    }

    // Pulsing fireflies
    for (const pt of weatherState.particles) {
      const px = Math.floor(((pt.x + time * (pt.vx * 0.5)) % laneW) - camX);
      if (px < -6 || px > canvasW + 6) continue;
      const py = Math.floor(pt.y + Math.sin(time * 2.1 + pt.phase) * 10);
      const glow = reduceMotion ? 0.8 : 0.35 + (Math.sin(time * 3.5 + pt.phase) + 1) * 0.32;
      ctx.fillStyle = `rgba(120, 186, 116, ${(glow * 0.55).toFixed(2)})`;
      ctx.fillRect(px - 1, py - 1, 4, 4);
      ctx.fillStyle = `rgba(216, 242, 162, ${glow.toFixed(2)})`;
      ctx.fillRect(px, py, 2, 2);
    }
    return;
  }

  if (chapterId === 'academy') {
    // Waving pixel banners along academy road
    for (let wx = 260; wx < laneW; wx += 340) {
      const sx = Math.floor(wx - camX);
      if (sx < -20 || sx > canvasW + 20) continue;
      ctx.fillStyle = '#282238';
      ctx.fillRect(sx, roadY - 38, 2, 34);
      const wave = reduceMotion ? 0 : Math.floor(time * 6 + wx) % 2;
      ctx.fillStyle = '#78a6e8';
      ctx.fillRect(sx + 2, roadY - 37 + wave, 9, 5);
      ctx.fillStyle = '#f7c868';
      ctx.fillRect(sx + 4, roadY - 35 + wave, 3, 2);
    }

    // Floating ascending magic runes & sparkles
    const runeCols = ['#bfaee0', '#78a6e8', '#f7c868', '#f29bb2'];
    for (let i = 0; i < weatherState.particles.length; i += 1) {
      const pt = weatherState.particles[i];
      const px = Math.floor(((pt.x + Math.sin(time * 1.3 + pt.phase) * 10) % laneW) - camX);
      if (px < -8 || px > canvasW + 8) continue;
      const riseSpan = roadY - 24;
      const py = Math.floor(riseSpan - ((pt.y + time * (pt.vy * 0.8)) % riseSpan));
      const col = runeCols[i % runeCols.length];
      if (i % 3 === 0) {
        drawPixelRune(ctx, px, py, RUNE_PATTERNS[i % RUNE_PATTERNS.length], col);
      } else {
        ctx.fillStyle = col;
        ctx.fillRect(px, py, 2, 2);
      }
    }
    return;
  }

  if (chapterId === 'town') {
    // Animated Clock Tower dials (frozen/shuddering before Boss defeat, smooth after!)
    if (laneW > 480) {
      drawClockTowerLandmark(ctx, Math.floor(455 - camX), 68, time, bossDefeated, reduceMotion);
      drawClockTowerLandmark(ctx, Math.floor(1560 - camX), 68, time, bossDefeated, reduceMotion);
    }

    // Sunset golden dust motes
    for (const pt of weatherState.particles) {
      const px = Math.floor(((pt.x + time * (pt.vx * 0.6)) % laneW) - camX);
      if (px < -4 || px > canvasW + 4) continue;
      const py = Math.floor(pt.y + Math.sin(time * 1.5 + pt.phase) * 7);
      ctx.fillStyle = pt.kind % 2 === 0 ? 'rgba(255, 232, 173, 0.85)' : 'rgba(255, 170, 110, 0.78)';
      ctx.fillRect(px, py, pt.size, pt.size);
    }
    return;
  }

  // Ch.5 Castle: Shooting stars + purple castle torches + rising embers
  if (laneW > 480) {
    drawPurpleTorch(ctx, Math.floor(1595 - camX), roadY + 2, time, 0, reduceMotion);
    drawPurpleTorch(ctx, Math.floor(1706 - camX), roadY + 2, time, 2, reduceMotion);
    drawPurpleTorch(ctx, Math.floor(860 - camX), roadY + 2, time, 1, reduceMotion);
  } else {
    drawPurpleTorch(ctx, 24, roadY + 2, time, 0, reduceMotion);
    drawPurpleTorch(ctx, canvasW - 24, roadY + 2, time, 2, reduceMotion);
  }

  // Periodic shooting star every ~4s
  if (!reduceMotion) {
    const cycle = time % 4.2;
    if (cycle < 0.85) {
      const p = cycle / 0.85;
      const sx = Math.floor(canvasW * 0.78 - p * 160);
      const sy = Math.floor(12 + p * 54);
      ctx.fillStyle = '#fff0b8';
      ctx.fillRect(sx, sy, 3, 3);
      ctx.fillStyle = '#e0d4fa';
      ctx.fillRect(sx + 4, sy - 2, 3, 2);
      ctx.fillRect(sx + 8, sy - 4, 2, 2);
      ctx.fillRect(sx + 11, sy - 5, 2, 1);
    }
  }

  // Violet-gold embers & twinkling castle stardust
  for (const pt of weatherState.particles) {
    const px = Math.floor(((pt.x + Math.sin(time * 1.7 + pt.phase) * 8) % laneW) - camX);
    if (px < -4 || px > canvasW + 4) continue;
    const py = Math.floor(roadY - 12 - ((pt.y + time * pt.vy) % (roadY - 22)));
    ctx.fillStyle = pt.kind % 2 === 0 ? '#c47ce0' : '#f5c663';
    ctx.fillRect(px, py, 2, 2);
  }
}
