import type { TemplateData } from '../components/templates/types';
import sampleStargazers from '../data/sampleStargazers.json';
import { easeOutCount } from './countEasing';
import type { PreloadedAssets } from './canvasRenderer';

export interface ExtraRendererHelpers {
  easeOut: (t: number) => number;
  ellipsize: (ctx: CanvasRenderingContext2D, text: string, width: number) => string;
  drawStar: (ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number) => void;
  drawRoundedRect: (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ) => void;
  drawCircularAvatar: (
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement | undefined,
    fallbackText: string,
    cx: number,
    cy: number,
    r: number,
    ringColor?: string,
    ringWidth?: number
  ) => void;
}

const CONFETTI_PALETTE = ['#FACC15', '#E87443', '#38BDF8', '#A78BFA', '#34D399', '#FB7185'] as const;

// Cache Atkinson-dithered offscreen canvases per image and theme for 60fps performance.
const ditherCache = new Map<string, HTMLCanvasElement>();

function getAtkinsonDitheredCanvas(
  img: HTMLImageElement,
  isDark: boolean,
  highlight: boolean
): HTMLCanvasElement | null {
  const key = `${img.src}|${isDark ? 'd' : 'l'}|${highlight ? 'h' : 'n'}`;
  const cached = ditherCache.get(key);
  if (cached) return cached;

  const size = 40;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d', { willReadFrequently: true });
  if (!octx) return null;

  octx.drawImage(img, 0, 0, size, size);

  let imageData: ImageData;
  try {
    imageData = octx.getImageData(0, 0, size, size);
  } catch {
    return null;
  }

  const data = imageData.data;
  const lum = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    const raw = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
    lum[i] = Math.max(0, Math.min(1, (raw - 0.5) * 1.25 + 0.5));
  }

  const fg: [number, number, number] = highlight
    ? isDark ? [250, 204, 21] : [232, 116, 67]
    : isDark ? [226, 217, 210] : [24, 24, 27];
  const bg: [number, number, number] = isDark ? [15, 14, 16] : [255, 255, 255];

  const offsets = [
    [1, 0],
    [2, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
    [0, 2],
  ] as const;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const oldVal = lum[i];
      const newVal = oldVal >= 0.5 ? 1 : 0;
      const err = (oldVal - newVal) / 8;

      for (const [ox, oy] of offsets) {
        const nx = x + ox;
        const ny = y + oy;
        if (nx >= 0 && nx < size && ny >= 0 && ny < size) {
          lum[ny * size + nx] += err;
        }
      }

      const useInk = isDark ? newVal === 1 : newVal === 0;
      const rgb = useInk ? fg : bg;
      const p = i * 4;
      data[p] = rgb[0];
      data[p + 1] = rgb[1];
      data[p + 2] = rgb[2];
      data[p + 3] = 255;
    }
  }

  octx.putImageData(imageData, 0, 0);
  ditherCache.set(key, off);
  return off;
}

function getStargazers(data: TemplateData) {
  return data.stargazers && data.stargazers.length > 0 ? data.stargazers : sampleStargazers;
}

function getLoadedAvatars(
  stargazers: ReturnType<typeof getStargazers>,
  assets: PreloadedAssets
) {
  const loaded = stargazers
    .map((u) => ({
      user: u,
      img: u.avatarUrl ? assets.avatarImages.get(u.avatarUrl) : undefined,
    }))
    .filter((entry) => entry.img && entry.img.naturalWidth > 0);

  if (loaded.length > 0) return loaded;
  return stargazers.map((u) => ({ user: u, img: undefined }));
}

function seededRand(i: number, seed: number) {
  let h = (i * 374761393 + seed * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Stargazer framed avatar chip matching Revolve / Hyperdrive / Blackhole chips. */
function drawChipAvatar(
  ctx: CanvasRenderingContext2D,
  helpers: ExtraRendererHelpers,
  img: HTMLImageElement | undefined,
  fallbackText: string,
  cx: number,
  cy: number,
  size: number,
  isDark: boolean,
  highlightColor?: string
) {
  const half = size / 2;
  const x = cx - half;
  const y = cy - half;
  const r = size * 0.28;

  ctx.save();
  ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.55)' : 'rgba(15, 23, 42, 0.08)';
  ctx.shadowBlur = size * 0.2;
  ctx.shadowOffsetY = size * 0.06;
  helpers.drawRoundedRect(ctx, x, y, size, size, r);
  ctx.fillStyle = isDark ? 'rgba(22, 20, 30, 0.95)' : '#FFFFFF';
  ctx.fill();
  ctx.restore();

  ctx.save();
  helpers.drawRoundedRect(ctx, x, y, size, size, r);
  ctx.strokeStyle =
    highlightColor ?? (isDark ? 'rgba(255, 255, 255, 0.13)' : 'rgba(15, 23, 42, 0.09)');
  ctx.lineWidth = highlightColor ? 2.5 : 1.5;
  ctx.stroke();
  ctx.restore();

  const pad = Math.max(3, Math.round(size * 0.055));
  const inner = size - pad * 2;
  const innerR = r * 0.7;
  const ix = x + pad;
  const iy = y + pad;

  ctx.save();
  helpers.drawRoundedRect(ctx, ix, iy, inner, inner, innerR);
  ctx.clip();
  if (img && img.naturalWidth > 0) {
    ctx.drawImage(img, ix, iy, inner, inner);
  } else {
    ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.04)';
    ctx.fillRect(ix, iy, inner, inner);
    ctx.fillStyle = isDark ? '#E2E8F0' : '#475569';
    ctx.font = `bold ${Math.round(inner * 0.38)}px 'DM Sans', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((fallbackText || '?').charAt(0).toUpperCase(), cx, cy);
  }
  ctx.restore();
}

/** Shared frameless center hero (circle or squircle owner avatar + bold title + star count). */
function drawEditorialCenterHero(
  ctx: CanvasRenderingContext2D,
  helpers: ExtraRendererHelpers,
  data: TemplateData,
  assets: PreloadedAssets,
  isDark: boolean,
  cx: number,
  cy: number,
  curStars: number,
  alpha: number,
  maxRepoW = 860,
  align: 'center' | 'left' = 'center',
  avatarShape: 'circle' | 'squircle' = 'circle',
  avatarSize = 108
) {
  if (alpha <= 0) return;

  const titleColor = isDark ? '#F5EDE7' : '#050505';
  const countColor = isDark ? '#F5EDE7' : '#0F0E10';
  const labelColor = isDark ? '#A1958D' : '#64748B';
  const ringCol = isDark ? '#342A27' : '#E2E8F0';
  const repoFullName = data.owner ? `${data.owner}/${data.repo}` : data.repo;

  ctx.save();
  ctx.globalAlpha = alpha;

  const avatarR = avatarSize / 2;
  const avatarCx = align === 'center' ? cx : cx + avatarR;
  const titleOffset = avatarSize > 130 ? 32 : 8;
  const countOffset = avatarSize > 130 ? 126 : 98;
  const avatarCy = cy + titleOffset - 46 - avatarR;

  if (avatarShape === 'squircle') {
    const cornerR = Math.round(avatarSize * 0.23);
    const left = avatarCx - avatarR;
    const top = avatarCy - avatarR;

    ctx.save();
    ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.55)' : 'rgba(15, 23, 42, 0.12)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 14;
    helpers.drawRoundedRect(ctx, left, top, avatarSize, avatarSize, cornerR);
    ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.09)' : '#FFFFFF';
    ctx.fill();
    ctx.restore();

    ctx.save();
    helpers.drawRoundedRect(ctx, left, top, avatarSize, avatarSize, cornerR);
    ctx.clip();
    if (assets.ownerImg && assets.ownerImg.naturalWidth > 0) {
      ctx.drawImage(assets.ownerImg, left, top, avatarSize, avatarSize);
    } else {
      ctx.fillStyle = isDark ? '#1D1C24' : '#E2E8F0';
      ctx.fillRect(left, top, avatarSize, avatarSize);
      ctx.fillStyle = titleColor;
      ctx.font = `bold ${Math.round(avatarSize * 0.38)}px 'DM Sans', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((data.repo || data.owner || 'S').charAt(0).toUpperCase(), avatarCx, avatarCy);
    }
    ctx.restore();

    ctx.save();
    helpers.drawRoundedRect(ctx, left, top, avatarSize, avatarSize, cornerR);
    ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(15, 23, 42, 0.10)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  } else {
    helpers.drawCircularAvatar(
      ctx,
      assets.ownerImg || undefined,
      data.owner || data.repo,
      avatarCx,
      avatarCy,
      avatarR,
      ringCol,
      3.5
    );
  }

  // Repo title
  ctx.font = `700 62px 'DM Sans', sans-serif`;
  ctx.letterSpacing = '-1.55px';
  ctx.fillStyle = titleColor;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(helpers.ellipsize(ctx, repoFullName, maxRepoW), cx, cy + titleOffset);

  // Star count row
  const starCountStr = curStars.toLocaleString();
  ctx.font = `900 84px 'DM Sans', sans-serif`;
  ctx.letterSpacing = '-2.8px';
  const numW = ctx.measureText(starCountStr).width;
  ctx.font = `500 34px 'DM Sans', sans-serif`;
  ctx.letterSpacing = '0px';
  const labelW = ctx.measureText('stars').width;

  const starSz = 64;
  const starGap = 16;
  const textGap = 14;
  const totalW = starSz + starGap + numW + textGap + labelW;
  const startX = align === 'center' ? cx - totalW / 2 : cx;
  const countCy = cy + countOffset;

  helpers.drawStar(ctx, startX + starSz / 2, countCy - 3, starSz / 2);

  ctx.font = `900 84px 'DM Sans', sans-serif`;
  ctx.letterSpacing = '-2.8px';
  ctx.fillStyle = countColor;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(starCountStr, startX + starSz + starGap, countCy + 28);

  ctx.font = `500 34px 'DM Sans', sans-serif`;
  ctx.letterSpacing = '0px';
  ctx.fillStyle = labelColor;
  ctx.fillText('stars', startX + starSz + starGap + numW + textGap, countCy + 26);

  ctx.restore();
}

const centerTitleMaxWidth = 920;

function measureCenterTitle(ctx: CanvasRenderingContext2D, data: TemplateData) {
  // Reserve the title's actual footprint so long names stay readable without a glow.
  ctx.save();
  ctx.font = "700 62px 'DM Sans', sans-serif";
  ctx.letterSpacing = '-1.55px';
  const name = data.owner ? `${data.owner}/${data.repo}` : data.repo;
  const titleHalfWidth = Math.min(ctx.measureText(name).width, centerTitleMaxWidth) / 2;
  ctx.restore();
  return titleHalfWidth;
}

function centerFieldOpacity(x: number, y: number, radius: number, titleHalfWidth: number) {
  if (Math.abs(y - 482) < radius + 36 && Math.abs(x - 800) < radius + titleHalfWidth + 12) {
    return 0;
  }
  const distance = Math.hypot((x - 800) / 315, (y - 455) / 210);
  return Math.max(0, Math.min(1, (distance - 0.85) / 0.24));
}

function drawRoundCenter(
  ctx: CanvasRenderingContext2D,
  helpers: ExtraRendererHelpers,
  data: TemplateData,
  assets: PreloadedAssets,
  isDark: boolean,
  tSec: number,
  curStars: number,
  heroStart = 0.12,
  heroDur = 0.5
) {
  // Frameless center hero with large 156px owner PFP
  const heroEase = helpers.easeOut(Math.max(0, Math.min(1, (tSec - heroStart) / heroDur)));
  drawEditorialCenterHero(
    ctx,
    helpers,
    data,
    assets,
    isDark,
    800,
    450 + 14 * (1 - heroEase),
    curStars,
    heroEase,
    centerTitleMaxWidth,
    'center',
    'circle',
    156
  );
}

export function renderConstellation(
  ctx: CanvasRenderingContext2D,
  data: TemplateData,
  theme: 'dark' | 'light',
  tSec: number,
  assets: PreloadedAssets,
  helpers: ExtraRendererHelpers
) {
  const isDark = theme === 'dark';
  ctx.fillStyle = isDark ? '#0F0E10' : '#FFFFFF';
  ctx.fillRect(0, 0, 1600, 900);

  const titleHalfWidth = measureCenterTitle(ctx, data);
  // Reserve the final count width throughout the animation so nearby avatars never pop out.
  ctx.save();
  ctx.font = "900 84px 'DM Sans', sans-serif";
  ctx.letterSpacing = '-2.8px';
  const numberWidth = ctx.measureText(data.stars.toLocaleString()).width;
  ctx.font = "500 34px 'DM Sans', sans-serif";
  ctx.letterSpacing = '0px';
  const countHalfWidth = (64 + 16 + numberWidth + 14 + ctx.measureText('stars').width) / 2;
  ctx.restore();
  const users = getStargazers(data);
  const ringColor = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)';
  let countElapsed = 0;
  for (const point of assets.constellationPoints ?? []) {
    const radius = point.size / 2;
    if (Math.abs(point.y - 576) < radius + 49 && Math.abs(point.x - 800) < countHalfWidth + radius + 12) continue;
    if (Math.hypot(point.x - 800, point.y - 358) < radius + 90) continue;
    const clearance = centerFieldOpacity(point.x, point.y, radius + 5, titleHalfWidth);
    const elapsed = tSec - point.revealAt;
    const reveal = helpers.easeOut(elapsed / 0.45);
    if (reveal === 0 || clearance === 0) continue;
    countElapsed = Math.max(countElapsed, elapsed);

    // The wave lights nearby profiles first. Each stays close to its seeded position.
    const phase = point.phase + tSec * Math.PI / 4;
    const driftX = 3 * Math.cos(phase);
    const driftY = 3 * Math.sin(phase);
    const user = users[point.stargazerIndex];
    ctx.save();
    ctx.globalAlpha = clearance * reveal * point.baseAlpha * (0.96 + 0.04 * Math.cos(phase));
    helpers.drawCircularAvatar(
      ctx, assets.avatarImages.get(user.avatarUrl), user.login,
      point.x + driftX, point.y + driftY, radius * (0.76 + 0.24 * reveal), ringColor, 2
    );
    ctx.restore();
  }

  const curStars = countElapsed > 0 && data.stars > 0
    ? Math.max(1, Math.round(data.stars * easeOutCount(countElapsed / 1.8)))
    : 0;
  drawRoundCenter(ctx, helpers, data, assets, isDark, tSec, curStars, 0.04, 0.28);
}

// -------------------------------------------------------------
// TEMPLATE: DITHER (2X DITHER SWEEP -> FULL-COLOR REVEAL + LARGE PFP HUB)
// -------------------------------------------------------------
export function renderDither(
  ctx: CanvasRenderingContext2D,
  data: TemplateData,
  theme: 'dark' | 'light',
  tSec: number,
  assets: PreloadedAssets,
  helpers: ExtraRendererHelpers
) {
  const isDark = theme === 'dark';
  const width = 1600;
  const height = 900;
  const bgColor = isDark ? '#0F0E10' : '#FFFFFF';

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);

  const stargazers = getStargazers(data);
  const loadedPool = getLoadedAvatars(stargazers, assets);

  const cols = 18;
  const rows = 10;
  const tileSize = 76;
  const gap = 10;
  const pitch = tileSize + gap;
  const startX = (width - (cols * tileSize + (cols - 1) * gap)) / 2;
  const startY = (height - (rows * tileSize + (rows - 1) * gap)) / 2;
  const borderCol = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.10)';
  const accentColor = isDark ? '#EAB308' : '#E87443';
  // Start both original two-second sweeps after the title's entrance.
  // Time zero is when the leading edge reaches the first tile.
  const elapsed = tSec - 0.67;
  const waveEdge = 2.2;
  const sweepSec = 2;
  const sweepPosition = (seconds: number) => seconds / sweepSec * 32 - waveEdge;
  const firstWave = sweepPosition(elapsed);
  const secondWave = sweepPosition(elapsed - sweepSec);
  const activeWave = elapsed < sweepSec ? firstWave : secondWave;

  const titleHalfWidth = measureCenterTitle(ctx, data);

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const tileCx = startX + col * pitch + tileSize / 2;
      const tileCy = startY + row * pitch + tileSize / 2;

      const heroClearFactor = centerFieldOpacity(tileCx, tileCy, tileSize / 2, titleHalfWidth);
      if (heroClearFactor <= 0.01) continue;

      const diagonal = row + col;
      const distanceFromFront = activeWave - diagonal;
      const reveal = helpers.easeOut((firstWave - diagonal + waveEdge) / 3.2);
      if (reveal === 0) continue;

      const shimmer = Math.max(0, 1 - Math.abs(distanceFromFront) / waveEdge);
      const isLit = shimmer > 0.38;
      const entry = loadedPool[(row * cols + col) % loadedPool.length];
      const colorMix = entry.img ? helpers.easeOut((secondWave - diagonal) / 3.2) : 0;

      const centerDist = Math.hypot((tileCx - 800) / 800, (tileCy - 450) / 450);
      const baseAlpha = isDark
        ? 0.56 * Math.max(0.45, 1 - centerDist * 0.28) + colorMix * 0.24
        : 0.88 * Math.max(0.78, 1 - centerDist * 0.14) + colorMix * 0.10;
      const alpha = Math.min(isDark ? 0.95 : 0.98, baseAlpha + shimmer * 0.38) * reveal * heroClearFactor;
      const scale = (0.78 + 0.22 * reveal) * (1 + shimmer * 0.04);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(tileCx, tileCy);
      ctx.scale(scale, scale);

      const half = tileSize / 2;
      helpers.drawRoundedRect(ctx, -half, -half, tileSize, tileSize, 16);
      ctx.save();
      ctx.clip();

      if (colorMix < 1) {
        const dithered = entry.img ? getAtkinsonDitheredCanvas(entry.img, isDark, isLit) : null;
        ctx.globalAlpha = alpha * (1 - colorMix);
        if (dithered) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(dithered, -half, -half, tileSize, tileSize);
        } else {
          ctx.fillStyle = isDark ? '#1D1C22' : '#E2E8F0';
          ctx.fillRect(-half, -half, tileSize, tileSize);
        }
      }

      if (colorMix > 0 && entry.img && entry.img.naturalWidth > 0) {
        ctx.save();
        ctx.globalAlpha = alpha * colorMix;
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(entry.img, -half, -half, tileSize, tileSize);
        ctx.restore();
      }
      ctx.restore();

      helpers.drawRoundedRect(ctx, -half, -half, tileSize, tileSize, 16);
      ctx.strokeStyle = isLit ? accentColor : borderCol;
      ctx.lineWidth = isLit ? 2 : 1;
      ctx.stroke();

      ctx.restore();
    }
  }

  const curStars = Math.round(data.stars * easeOutCount(elapsed / sweepSec));
  drawRoundCenter(ctx, helpers, data, assets, isDark, tSec, curStars);
}

// -------------------------------------------------------------
// TEMPLATE: CASCADE (FAST-BURST -> COUNTER-SYNCED DECEL + 168PX SQUIRCLE)
// -------------------------------------------------------------
export function renderCascade(
  ctx: CanvasRenderingContext2D,
  data: TemplateData,
  theme: 'dark' | 'light',
  tSec: number,
  assets: PreloadedAssets,
  helpers: ExtraRendererHelpers
) {
  const isDark = theme === 'dark';
  const width = 1600;
  const height = 900;
  const bgColor = isDark ? '#0F0E10' : '#FFFFFF';

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  const subtleGlow = ctx.createRadialGradient(380, 450, 0, 380, 450, 520);
  subtleGlow.addColorStop(0, isDark ? 'rgba(255, 255, 255, 0.035)' : 'rgba(0, 0, 0, 0.02)');
  subtleGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = subtleGlow;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  const stargazers = getStargazers(data);
  const loadedPool = getLoadedAvatars(stargazers, assets);

  // Fast initial cascade burst synced to the 2.0s count-up ease, slowing into calm parallax drift
  const countDurationSec = 2.0;
  const burstProgress = easeOutCount(Math.min(1, tSec / countDurationSec));
  const columnConfigs = [
    { x: 855, chipSize: 136, pitchY: 164, baseSpeed: 105, burstPx: 1280, alpha: 1.0 },
    { x: 1030, chipSize: 118, pitchY: 148, baseSpeed: 74, burstPx: 920, alpha: 0.74 },
    { x: 1200, chipSize: 136, pitchY: 164, baseSpeed: 116, burstPx: 1420, alpha: 1.0 },
    { x: 1375, chipSize: 118, pitchY: 148, baseSpeed: 82, burstPx: 1020, alpha: 0.74 },
  ];

  const streamFadeIn = helpers.easeOut(Math.min(1, tSec / 0.35));

  for (let c = 0; c < columnConfigs.length; c++) {
    const col = columnConfigs[c];
    const direction = c % 2 === 0 ? -1 : 1;
    const offset = direction * (col.baseSpeed * tSec + col.burstPx * burstProgress);
    const firstRow = Math.ceil((-col.chipSize - offset) / col.pitchY);
    const lastRow = Math.floor((height + col.chipSize - offset) / col.pitchY);

    ctx.save();
    ctx.globalAlpha = col.alpha * streamFadeIn;

    // A row keeps its profile throughout its trip, including across the viewport edges.
    for (let row = firstRow; row <= lastRow; row++) {
      const cy = row * col.pitchY + offset;
      const profileIndex = c * 8 + row;
      const idx = ((profileIndex % loadedPool.length) + loadedPool.length) % loadedPool.length;
      const entry = loadedPool[idx];
      drawChipAvatar(ctx, helpers, entry.img, entry.user.login, col.x, cy, col.chipSize, isDark);
    }

    ctx.restore();
  }

  const fadeH = 170;
  const fadeTransparent = isDark ? 'rgba(15, 14, 16, 0)' : 'rgba(255, 255, 255, 0)';
  const topFade = ctx.createLinearGradient(0, 0, 0, fadeH);
  topFade.addColorStop(0, bgColor);
  topFade.addColorStop(1, fadeTransparent);
  ctx.fillStyle = topFade;
  ctx.fillRect(760, 0, 840, fadeH);

  const botFade = ctx.createLinearGradient(0, height - fadeH, 0, height);
  botFade.addColorStop(0, fadeTransparent);
  botFade.addColorStop(1, bgColor);
  ctx.fillStyle = botFade;
  ctx.fillRect(760, height - fadeH, 840, fadeH);

  const heroEase = helpers.easeOut(Math.max(0, Math.min(1, (tSec - 0.10) / 0.55)));
  const curStars = Math.round(data.stars * burstProgress);
  drawEditorialCenterHero(
    ctx,
    helpers,
    data,
    assets,
    isDark,
    415,
    450 + 14 * (1 - heroEase),
    curStars,
    heroEase,
    620,
    'center',
    'squircle',
    168
  );
}

// -------------------------------------------------------------
// TEMPLATE: CONFETTI (DUAL-SIDE PROFILE CANNON BLAST + BALLISTIC PHYSICS)
// -------------------------------------------------------------
export function renderConfetti(
  ctx: CanvasRenderingContext2D,
  data: TemplateData,
  theme: 'dark' | 'light',
  tSec: number,
  assets: PreloadedAssets,
  helpers: ExtraRendererHelpers
) {
  const isDark = theme === 'dark';
  const width = 1600;
  const height = 900;
  const bgColor = isDark ? '#0F0E10' : '#FFFFFF';

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, width, height);

  // Subtle celebratory spotlight glow (pure crisp neutral tint in light mode)
  ctx.save();
  const glow = ctx.createRadialGradient(800, 430, 0, 800, 430, 640);
  if (isDark) {
    glow.addColorStop(0, 'rgba(250, 204, 21, 0.10)');
    glow.addColorStop(0.55, 'rgba(167, 139, 250, 0.04)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    glow.addColorStop(0, 'rgba(0, 0, 0, 0.025)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  const stargazers = getStargazers(data);
  const loadedPool = getLoadedAvatars(stargazers, assets);

  const burstTimes = [0.34, 3.2, 6.0];

  // Triangle party-popper confetti blasters enter from bottom corners first, then recoil on each blast
  const drawTriangleBlaster = (fromLeft: boolean) => {
    const entryEase = helpers.easeOut(Math.min(1, tSec / 0.32));
    let recoil = 0;
    for (const bt of burstTimes) {
      const dt = tSec - bt;
      if (dt >= 0 && dt < 0.45) {
        recoil = Math.max(recoil, Math.exp(-dt * 10) * Math.sin(dt * 18));
      }
    }

    const restX = fromLeft ? 44 : 1556;
    const startX = fromLeft ? -60 : 1660;
    const baseX = startX + (restX - startX) * entryEase;
    const baseY = 940 + (856 - 940) * entryEase;
    const aimAngle = fromLeft ? -Math.PI * 0.24 : -Math.PI * 0.76; // ~43deg inward/upward
    const coneLen = 108;
    const mouthHalfW = 34;

    ctx.save();
    ctx.globalAlpha = Math.min(1, tSec / 0.16);
    ctx.translate(baseX, baseY);
    ctx.rotate(aimAngle + Math.PI / 2);
    const scaleBase = 0.6 + 0.4 * entryEase;
    const scalePop = scaleBase * (1 + recoil * 0.14);
    ctx.scale(scalePop, scaleBase / (1 + recoil * 0.14));

    // Draw sleek triangular cone (tip at bottom (0, +24), mouth at top (0, -coneLen + 24))
    const tipY = 22;
    const mouthY = tipY - coneLen;
    const drawConePath = () => {
      ctx.beginPath();
      ctx.moveTo(0, tipY);
      ctx.lineTo(-mouthHalfW, mouthY);
      ctx.quadraticCurveTo(0, mouthY - 12, mouthHalfW, mouthY);
      ctx.closePath();
    };

    ctx.save();
    ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.55)' : 'rgba(15, 23, 42, 0.16)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    drawConePath();
    ctx.fillStyle = isDark ? '#1B1A22' : '#FFFFFF';
    ctx.fill();
    ctx.restore();

    // Diagonal festive stripes clipped inside the triangle cone
    ctx.save();
    drawConePath();
    ctx.clip();
    const stripeColors = ['#FACC15', '#E87443', '#A78BFA', '#38BDF8'];
    for (let s = 0; s < 5; s++) {
      ctx.fillStyle = stripeColors[s % stripeColors.length];
      ctx.globalAlpha = isDark ? 0.85 : 0.9;
      const sy = mouthY + 14 + s * 18;
      ctx.beginPath();
      ctx.moveTo(-48, sy);
      ctx.lineTo(48, sy - 14);
      ctx.lineTo(48, sy - 6);
      ctx.lineTo(-48, sy + 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Crisp cone rim + dark mouth opening ellipse
    drawConePath();
    ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(15, 23, 42, 0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, mouthY, mouthHalfW - 2, 7.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = isDark ? '#0B0A0F' : '#1E293B';
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  };

  // Ballistic bursts from the open mouths of both triangle blasters
  const drawCannonParticles = (burstStartSec: number, seedOffset: number) => {
    const dt = tSec - burstStartSec;
    if (dt < 0 || dt > 5.0) return;

    const drag = 1.38;
    const gravity = 470;

    // 1) Festive micro confetti strips
    const ribbonCount = 46;
    for (let i = 0; i < ribbonCount; i++) {
      const fromLeft = i % 2 === 0;
      const sideIdx = Math.floor(i / 2);
      const stagger = seededRand(sideIdx, 91 + seedOffset) * 0.24;
      const pDt = dt - stagger;
      if (pDt <= 0) continue;

      const ribbonDrag = 1.65;
      const pDrag = (1 - Math.exp(-ribbonDrag * pDt)) / ribbonDrag;
      const originX = fromLeft ? 102 : 1498;
      const originY = 796;
      const angle = fromLeft
        ? -Math.PI * (0.14 + seededRand(i, 12 + seedOffset) * 0.32)
        : -Math.PI * (0.54 + seededRand(i, 12 + seedOffset) * 0.32);
      const speed = 1080 + seededRand(i, 23 + seedOffset) * 1020;

      const flutterX = Math.sin(pDt * 5.2 + i) * 18 * Math.min(1, pDt);
      const px = originX + Math.cos(angle) * speed * pDrag + flutterX;
      const py = originY + Math.sin(angle) * speed * pDrag + 0.5 * 340 * pDt * pDt;
      if (py > height + 40) continue;

      const fade = pDt > 2.6 ? Math.max(0, 1 - (pDt - 2.6) / 0.8) : Math.min(1, pDt / 0.12);
      if (fade <= 0) continue;

      const rot = (seededRand(i, 34 + seedOffset) - 0.5) * 9 * pDt;
      const w = 14 + seededRand(i, 45 + seedOffset) * 10;
      const h = 6 + seededRand(i, 56 + seedOffset) * 5;
      const color = CONFETTI_PALETTE[i % CONFETTI_PALETTE.length];

      ctx.save();
      ctx.globalAlpha = fade * (isDark ? 0.88 : 0.82);
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.fillStyle = color;
      helpers.drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 2);
      ctx.fill();
      ctx.restore();
    }

    // 2) Dense blasted profile avatars (40 per wave: 20 left blaster + 20 right blaster)
    const avatarCount = 40;
    interface ConfettiAvatar {
      x: number;
      y: number;
      size: number;
      rot: number;
      alpha: number;
      entry: (typeof loadedPool)[number];
      ringColor: string;
    }
    const items: ConfettiAvatar[] = [];

    for (let i = 0; i < avatarCount; i++) {
      const fromLeft = i % 2 === 0;
      const sideIdx = Math.floor(i / 2);
      const stagger = sideIdx * 0.03;
      const pDt = dt - stagger;
      if (pDt <= 0) continue;

      const pDrag = (1 - Math.exp(-drag * pDt)) / drag;
      const originX = fromLeft ? 102 : 1498;
      const originY = 796;
      const spreadFrac = sideIdx / 19; // 0..1 across wide fan
      const launchDeg = fromLeft
        ? -20 - spreadFrac * 50 + (seededRand(i, 71 + seedOffset) - 0.5) * 8
        : -160 + spreadFrac * 50 + (seededRand(i, 71 + seedOffset) - 0.5) * 8;
      const rad = (launchDeg * Math.PI) / 180;
      const speed = 1120 + (sideIdx % 4) * 215 + seededRand(i, 82 + seedOffset) * 210;
      const sizeRand = seededRand(i, 93 + seedOffset);
      const gravityScale = 0.92 + sizeRand * 0.24;

      const vx = Math.cos(rad) * speed;
      const vy = Math.sin(rad) * speed;
      const x = originX + vx * pDrag;
      const y = originY + vy * pDrag + 0.5 * (gravity * gravityScale) * pDt * pDt;
      if (y > height + 120 || x < -140 || x > width + 140) continue;

      const popScale = helpers.easeOut(Math.min(1, pDt / 0.2));
      const fadeOut = pDt > 2.6 ? Math.max(0, 1 - (pDt - 2.6) / 0.75) : 1;
      const centerDist = Math.hypot((x - 800) / 340, (y - 450) / 220);
      const centerFade = isDark
        ? Math.max(0, Math.min(1, (centerDist - 0.84) / 0.35))
        : Math.max(0, Math.min(1, (centerDist - 0.92) / 0.16));
      const size = (68 + sizeRand * 28) * (0.65 + 0.35 * popScale);
      const rot = (fromLeft ? 1 : -1) * (0.25 * Math.sin(pDt * 2.4 + i) + (seededRand(i, 64) - 0.5) * 0.24);

      items.push({
        x,
        y,
        size,
        rot,
        alpha: fadeOut * centerFade * Math.min(1, pDt / 0.12),
        entry: loadedPool[(i + seedOffset) % loadedPool.length],
        ringColor: CONFETTI_PALETTE[i % CONFETTI_PALETTE.length],
      });
    }

    items.sort((a, b) => a.size - b.size);
    for (const item of items) {
      if (item.alpha <= 0.02) continue;
      ctx.save();
      ctx.globalAlpha = item.alpha;
      ctx.translate(item.x, item.y);
      ctx.rotate(item.rot);
      drawChipAvatar(
        ctx,
        helpers,
        item.entry.img,
        item.entry.user.login,
        0,
        0,
        item.size,
        isDark,
        item.ringColor
      );
      ctx.restore();
    }
  };

  burstTimes.forEach((bt, idx) => drawCannonParticles(bt, idx * 19));

  // Draw the two triangle blasters cleanly in the foreground corners
  drawTriangleBlaster(true);
  drawTriangleBlaster(false);

  // Tight radial backdrop behind hero (minimal white footprint so outer chips stay vivid in light mode)
  ctx.save();
  ctx.translate(800, 450);
  ctx.scale(isDark ? 1.65 : 1.25, isDark ? 1.0 : 0.78);
  const backdrop = ctx.createRadialGradient(0, 0, 40, 0, 0, 260);
  if (isDark) {
    backdrop.addColorStop(0, 'rgba(15, 14, 16, 0.96)');
    backdrop.addColorStop(0.55, 'rgba(15, 14, 16, 0.72)');
    backdrop.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    backdrop.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    backdrop.addColorStop(0.45, 'rgba(255, 255, 255, 0.85)');
    backdrop.addColorStop(0.75, 'rgba(255, 255, 255, 0.20)');
    backdrop.addColorStop(1, 'rgba(255, 255, 255, 0)');
  }
  ctx.fillStyle = backdrop;
  ctx.beginPath();
  ctx.arc(0, 0, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Appear after blasters enter & fire, incrementing as the blasted PFPs fill the sky
  const heroEase = helpers.easeOut(Math.max(0, Math.min(1, (tSec - 0.48) / 0.45)));
  const countProgress = easeOutCount(Math.max(0, Math.min(1, (tSec - 0.50) / 1.9)));
  const curStars = Math.round(data.stars * countProgress);
  drawEditorialCenterHero(
    ctx,
    helpers,
    data,
    assets,
    isDark,
    800,
    450 + 18 * (1 - heroEase),
    curStars,
    heroEase,
    780,
    'center',
    'squircle',
    152
  );
}
