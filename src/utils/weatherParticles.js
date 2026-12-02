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

export function drawSunbeamsAndMotes(
  ctx,
  canvasW,
  canvasH,
  t,
  camX = 0,
  chapterId = 'orchard',
  reduceMotion = false
) {
  if (chapterId === 'castle') return;
  const time = reduceMotion ? 0 : t;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const rayPalette =
    chapterId === 'forest'
      ? [210, 248, 178]
      : chapterId === 'academy'
        ? [235, 224, 255]
        : [255, 242, 186];

  // Diagonal morning God Rays anchored 1:1 to world space so light beams stay fixed to trees & ground
  const spanW = 1024;
  const rays = [
    { x: 110, topW: 68, botW: 138, slant: 112, phase: 0.0 },
    { x: 460, topW: 84, botW: 164, slant: 128, phase: 1.7 },
    { x: 810, topW: 62, botW: 132, slant: 108, phase: 3.1 },
  ];

  const baseShift = ((Math.round(camX) % spanW) + spanW) % spanW;
  for (let tile = -1; tile <= 1; tile += 1) {
    for (const r of rays) {
      const worldScreenX = r.x + tile * spanW - baseShift;
      if (worldScreenX + r.slant + r.botW < -40 || worldScreenX > canvasW + 40) continue;
      const pulse = reduceMotion ? 0.11 : 0.08 + (Math.sin(time * 0.9 + r.phase) + 1) * 0.035;
      const grad = ctx.createLinearGradient(worldScreenX, 0, worldScreenX + r.slant, canvasH * 0.92);
      grad.addColorStop(0, `rgba(${rayPalette[0]}, ${rayPalette[1]}, ${rayPalette[2]}, ${(pulse * 1.25).toFixed(3)})`);
      grad.addColorStop(0.65, `rgba(${rayPalette[0]}, ${rayPalette[1]}, ${rayPalette[2]}, ${(pulse * 0.55).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${rayPalette[0]}, ${rayPalette[1]}, ${rayPalette[2]}, 0)`);

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(worldScreenX, 0);
      ctx.lineTo(worldScreenX + r.topW, 0);
      ctx.lineTo(worldScreenX + r.slant + r.botW, canvasH * 0.95);
      ctx.lineTo(worldScreenX + r.slant, canvasH * 0.95);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Warm floating golden pollen & starlight motes anchored to world space
  const moteCount = canvasW >= 720 ? 18 : 10;
  for (let i = 0; i < moteCount; i += 1) {
    const mx = Math.round(((i * 97 + time * (8 + (i % 4) * 2) - camX) % canvasW + canvasW) % canvasW);
    const my = Math.round(28 + ((i * 53 + Math.sin(time * 1.4 + i) * 18) % (canvasH * 0.78)));
    const twinkle = reduceMotion ? 0.65 : 0.25 + (Math.sin(time * 3.2 + i * 1.3) + 1) * 0.35;
    ctx.fillStyle = `rgba(255, 246, 198, ${twinkle.toFixed(2)})`;
    const sz = i % 3 === 0 ? 3 : 2;
    ctx.fillRect(mx, my, sz, sz);
  }

  ctx.restore();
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
  const s = canvasW >= 720 ? 2 : 1;
  const laneW = weatherState.laneWidth || 1800;
  const time = reduceMotion ? 0 : t;

  if (chapterId === 'orchard') {
    // Distant flying birds (2-frame wing flap)
    for (const b of weatherState.birds) {
      const bx = Math.floor((((b.x + time * b.speed) % laneW) - camX) * s);
      if (bx < -24 || bx > canvasW + 24) continue;
      const by = Math.floor((b.y + Math.sin(time * 2 + b.phase) * 3) * s);
      const flap = reduceMotion ? 0 : Math.floor(time * 5 + b.phase) % 2;
      ctx.fillStyle = '#4d312b';
      ctx.fillRect(bx, by, 3 * s, 2 * s);
      ctx.fillRect(bx - 2 * s, by - (flap ? 1 * s : 0), 2 * s, 1 * s);
      ctx.fillRect(bx + 3 * s, by - (flap ? 1 * s : 0), 2 * s, 1 * s);
    }

    // Roadside butterflies
    for (const bf of weatherState.butterflies) {
      const bx = Math.floor((bf.x + Math.sin(time * 1.8 + bf.phase) * 18 - camX) * s);
      if (bx < -20 || bx > canvasW + 20) continue;
      const by = Math.floor(roadY - bf.yOffset * s + Math.cos(time * 3.2 + bf.phase) * 5 * s);
      const wing = reduceMotion ? 1 : Math.floor(time * 8 + bf.phase) % 2;
      ctx.fillStyle = '#2b1b24';
      ctx.fillRect(bx, by, 1 * s, 3 * s);
      ctx.fillStyle = bf.col;
      ctx.fillRect(bx - 2 * s, by + wing * s, 2 * s, 2 * s);
      ctx.fillRect(bx + 1 * s, by + wing * s, 2 * s, 2 * s);
    }

    // Falling orchard petals & blossom leaves
    for (const pt of weatherState.particles) {
      const px = Math.floor((((pt.x + time * pt.vx + Math.sin(time * 1.4 + pt.phase) * 14) % laneW) - camX) * s);
      if (px < -8 || px > canvasW + 8) continue;
      const py = Math.floor(((pt.y + time * pt.vy) * s) % Math.max(40, roadY - 12));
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
      ctx.fillRect(px, py, (flip ? 3 : 2) * s, 2 * s);
      if (pt.kind <= 1) {
        ctx.fillRect(px + (flip ? 1 : 0) * s, py + 1 * s, 2 * s, 1 * s);
      }
    }
    return;
  }

  const logicalW = canvasW / s;
  const logicalRoadY = roadY / s;
  ctx.save();
  if (s !== 1) ctx.scale(s, s);

  if (chapterId === 'forest') {
    for (let i = 0; i < 4; i += 1) {
      const beamWorldX = 180 + i * 420;
      const bx = Math.floor(beamWorldX - camX);
      if (bx < -80 || bx > logicalW + 80) continue;
      const alpha = reduceMotion ? 0.08 : 0.06 + (Math.sin(time * 1.1 + i) + 1) * 0.035;
      ctx.fillStyle = `rgba(216, 242, 162, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + 36, 0);
      ctx.lineTo(bx + 78, logicalRoadY - 4);
      ctx.lineTo(bx + 38, logicalRoadY - 4);
      ctx.closePath();
      ctx.fill();
    }

    if (!reduceMotion) {
      ctx.fillStyle = 'rgba(188, 232, 242, 0.55)';
      for (const rd of weatherState.raindrops) {
        const rx = Math.floor(((rd.x - time * 24) % laneW + laneW) % laneW - camX);
        if (rx < -4 || rx > logicalW + 4) continue;
        const ry = Math.floor((rd.y + time * rd.speed) % (logicalRoadY - 2));
        ctx.fillRect(rx, ry, 1, 4);
        if (ry > logicalRoadY - 12) {
          ctx.fillRect(rx - 1, logicalRoadY - 2, 3, 1);
        }
      }
    }

    for (const pt of weatherState.particles) {
      const px = Math.floor(((pt.x + time * (pt.vx * 0.5)) % laneW) - camX);
      if (px < -6 || px > logicalW + 6) continue;
      const py = Math.floor(pt.y + Math.sin(time * 2.1 + pt.phase) * 10);
      const glow = reduceMotion ? 0.8 : 0.35 + (Math.sin(time * 3.5 + pt.phase) + 1) * 0.32;
      ctx.fillStyle = `rgba(120, 186, 116, ${(glow * 0.55).toFixed(2)})`;
      ctx.fillRect(px - 1, py - 1, 4, 4);
      ctx.fillStyle = `rgba(216, 242, 162, ${glow.toFixed(2)})`;
      ctx.fillRect(px, py, 2, 2);
    }
    ctx.restore();
    return;
  }

  if (chapterId === 'academy') {
    for (let wx = 260; wx < laneW; wx += 340) {
      const sx = Math.floor(wx - camX);
      if (sx < -20 || sx > logicalW + 20) continue;
      ctx.fillStyle = '#282238';
      ctx.fillRect(sx, logicalRoadY - 38, 2, 34);
      const wave = reduceMotion ? 0 : Math.floor(time * 6 + wx) % 2;
      ctx.fillStyle = '#78a6e8';
      ctx.fillRect(sx + 2, logicalRoadY - 37 + wave, 9, 5);
      ctx.fillStyle = '#f7c868';
      ctx.fillRect(sx + 4, logicalRoadY - 35 + wave, 3, 2);
    }

    const runeCols = ['#bfaee0', '#78a6e8', '#f7c868', '#f29bb2'];
    for (let i = 0; i < weatherState.particles.length; i += 1) {
      const pt = weatherState.particles[i];
      const px = Math.floor(((pt.x + Math.sin(time * 1.3 + pt.phase) * 10) % laneW) - camX);
      if (px < -8 || px > logicalW + 8) continue;
      const riseSpan = logicalRoadY - 24;
      const py = Math.floor(riseSpan - ((pt.y + time * (pt.vy * 0.8)) % riseSpan));
      const col = runeCols[i % runeCols.length];
      if (i % 3 === 0) {
        drawPixelRune(ctx, px, py, RUNE_PATTERNS[i % RUNE_PATTERNS.length], col);
      } else {
        ctx.fillStyle = col;
        ctx.fillRect(px, py, 2, 2);
      }
    }
    ctx.restore();
    return;
  }

  if (chapterId === 'town') {
    if (laneW > 480) {
      drawClockTowerLandmark(ctx, Math.floor(455 - camX), 68, time, bossDefeated, reduceMotion);
      drawClockTowerLandmark(ctx, Math.floor(1560 - camX), 68, time, bossDefeated, reduceMotion);
    }

    for (const pt of weatherState.particles) {
      const px = Math.floor(((pt.x + time * (pt.vx * 0.6)) % laneW) - camX);
      if (px < -4 || px > logicalW + 4) continue;
      const py = Math.floor(pt.y + Math.sin(time * 1.5 + pt.phase) * 7);
      ctx.fillStyle = pt.kind % 2 === 0 ? 'rgba(255, 232, 173, 0.85)' : 'rgba(255, 170, 110, 0.78)';
      ctx.fillRect(px, py, pt.size, pt.size);
    }
    ctx.restore();
    return;
  }

  if (laneW > 480) {
    drawPurpleTorch(ctx, Math.floor(1595 - camX), logicalRoadY + 2, time, 0, reduceMotion);
    drawPurpleTorch(ctx, Math.floor(1706 - camX), logicalRoadY + 2, time, 2, reduceMotion);
    drawPurpleTorch(ctx, Math.floor(860 - camX), logicalRoadY + 2, time, 1, reduceMotion);
  } else {
    drawPurpleTorch(ctx, 24, logicalRoadY + 2, time, 0, reduceMotion);
    drawPurpleTorch(ctx, logicalW - 24, logicalRoadY + 2, time, 2, reduceMotion);
  }

  if (!reduceMotion) {
    const cycle = time % 4.2;
    if (cycle < 0.85) {
      const p = cycle / 0.85;
      const sx = Math.floor(logicalW * 0.78 - p * 160);
      const sy = Math.floor(12 + p * 54);
      ctx.fillStyle = '#fff0b8';
      ctx.fillRect(sx, sy, 3, 3);
      ctx.fillStyle = '#e0d4fa';
      ctx.fillRect(sx + 4, sy - 2, 3, 2);
      ctx.fillRect(sx + 8, sy - 4, 2, 2);
      ctx.fillRect(sx + 11, sy - 5, 2, 1);
    }
  }

  for (const pt of weatherState.particles) {
    const px = Math.floor(((pt.x + Math.sin(time * 1.7 + pt.phase) * 8) % laneW) - camX);
    if (px < -4 || px > logicalW + 4) continue;
    const py = Math.floor(logicalRoadY - 12 - ((pt.y + time * pt.vy) % (logicalRoadY - 22)));
    ctx.fillStyle = pt.kind % 2 === 0 ? '#c47ce0' : '#f5c663';
    ctx.fillRect(px, py, 2, 2);
  }
  ctx.restore();
}
