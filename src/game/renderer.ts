import { AGES, BASE_WIDTH, LEFT_BASE_X, RIGHT_BASE_X, WORLD_WIDTH } from './config';
import { FactionState, GameWorldState, Side, UnitEntity, WeatherParticle } from './types';

export interface CloudProp {
  x: number;
  y: number;
  w: number;
  speed: number;
}

export interface TreeProp {
  x: number;
  scale: number;
}

export interface HeadOptions {
  skin?: string;
  skinShade?: string;
  hair?: string;
  beard?: 'full-white' | 'stubble' | null;
  glasses?: boolean;
  cap?: string | null;
  mood?: 'normal' | 'attack' | 'cheer' | 'hurt';
  blink?: boolean;
  helmetColor?: string | null;
}

export function getTurretCoords(side: Side, slot: number, groundY: number): { x: number; y: number } {
  const bx = side === 'left' ? LEFT_BASE_X : RIGHT_BASE_X;
  const xOffset = side === 'left' ? 38 + slot * 30 : BASE_WIDTH - 38 - slot * 30;
  const yOffset = 104 + slot * 19;
  return { x: bx + xOffset, y: groundY - yOffset };
}

export function createSceneryProps(): {
  clouds: CloudProp[];
  trees: TreeProp[];
  weather: WeatherParticle[];
} {
  const clouds: CloudProp[] = Array.from({ length: 14 }, (_, i) => ({
    x: i * 190 + Math.random() * 70,
    y: 92 + (i % 4) * 34,
    w: 90 + (i % 3) * 35,
    speed: 7 + (i % 3) * 4,
  }));

  const trees: TreeProp[] = Array.from({ length: 26 }, (_, i) => ({
    x: 100 + i * 92 + (i % 2) * 18,
    scale: 0.78 + (i % 3) * 0.24,
  }));

  const weather: WeatherParticle[] = Array.from({ length: 72 }, () => ({
    x: Math.random() * 1600,
    y: Math.random() * 680,
    vx: -24 + Math.random() * 48,
    vy: 15 + Math.random() * 65,
    size: 1.5 + Math.random() * 2.5,
    alpha: 0.3 + Math.random() * 0.5,
  }));

  return { clouds, trees, weather };
}

function drawDetailedHead(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  dir: 1 | -1,
  opts: HeadOptions = {}
): void {
  const {
    skin = '#e8b48a',
    skinShade = '#c98e62',
    hair = '#1e293b',
    beard = null,
    glasses = false,
    cap = null,
    mood = 'normal',
    blink = false,
    helmetColor = null,
  } = opts;

  ctx.save();
  ctx.translate(cx, cy);

  const headGrad = ctx.createRadialGradient(-r * 0.25 * dir, -r * 0.25, r * 0.15, 0, 0, r * 1.1);
  headGrad.addColorStop(0, skin);
  headGrad.addColorStop(1, skinShade);
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.92, r * 1.04, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = skinShade;
  ctx.beginPath();
  ctx.ellipse(-r * 0.85 * dir, r * 0.08, r * 0.2, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  if (helmetColor) {
    ctx.fillStyle = helmetColor;
    ctx.beginPath();
    ctx.arc(0, -r * 0.15, r * 1.05, Math.PI, 0);
    ctx.fill();
  } else if (cap) {
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(-r * 0.2 * dir, -r * 0.1, r * 0.95, Math.PI * 0.9, Math.PI * 1.9);
    ctx.fill();
    ctx.fillStyle = cap;
    ctx.beginPath();
    ctx.moveTo(-r * 1.02, -r * 0.35);
    ctx.lineTo(0, -r * 1.35);
    ctx.lineTo(r * 1.02, -r * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else {
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.48, r * 0.96, r * 0.62, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-r * 0.92 * dir, -r * 0.45, r * 0.24, r * 0.48);
  }

  if (beard === 'full-white') {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(r * 0.08 * dir, r * 0.22, r * 0.88, 0.05 * Math.PI, 0.95 * Math.PI);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.ellipse(r * 0.22 * dir, r * 0.36, r * 0.42, r * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (beard === 'stubble') {
    ctx.fillStyle = 'rgba(30, 41, 59, 0.42)';
    ctx.beginPath();
    ctx.arc(r * 0.08 * dir, r * 0.26, r * 0.84, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.fill();
  }

  const fx = r * 0.26 * dir;

  ctx.strokeStyle = beard === 'full-white' ? '#f1f5f9' : '#1e293b';
  ctx.lineWidth = Math.max(1.3, r * 0.14);
  ctx.lineCap = 'round';
  const browTilt = mood === 'attack' ? 0.22 * dir : mood === 'cheer' ? -0.18 * dir : 0;
  ctx.beginPath();
  ctx.moveTo(fx - r * 0.42, -r * 0.26 - browTilt * r);
  ctx.lineTo(fx - r * 0.1, -r * 0.28 + browTilt * r);
  ctx.moveTo(fx + r * 0.1, -r * 0.28 - browTilt * r);
  ctx.lineTo(fx + r * 0.42, -r * 0.26 + browTilt * r);
  ctx.stroke();

  if (blink || mood === 'hurt') {
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(fx - r * 0.38, -r * 0.08);
    ctx.lineTo(fx - r * 0.14, -r * 0.08);
    ctx.moveTo(fx + r * 0.14, -r * 0.08);
    ctx.lineTo(fx + r * 0.38, -r * 0.08);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(fx - r * 0.26, -r * 0.08, r * 0.16, r * 0.12, 0, 0, Math.PI * 2);
    ctx.ellipse(fx + r * 0.24, -r * 0.08, r * 0.16, r * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(fx - r * 0.24 + dir * 0.8, -r * 0.08, r * 0.08, 0, Math.PI * 2);
    ctx.arc(fx + r * 0.26 + dir * 0.8, -r * 0.08, r * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = skinShade;
  ctx.lineWidth = Math.max(1.2, r * 0.12);
  ctx.beginPath();
  ctx.moveTo(fx + r * 0.02, -r * 0.08);
  ctx.lineTo(fx + r * 0.12 * dir, r * 0.16);
  ctx.lineTo(fx, r * 0.2);
  ctx.stroke();

  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = Math.max(1.3, r * 0.12);
  ctx.beginPath();
  if (mood === 'cheer') {
    ctx.fillStyle = '#ffffff';
    ctx.arc(fx + r * 0.05 * dir, r * 0.42, r * 0.25, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  } else if (mood === 'attack') {
    ctx.fillStyle = '#7f1d1d';
    ctx.ellipse(fx + r * 0.05 * dir, r * 0.46, r * 0.2, r * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.moveTo(fx - r * 0.16, r * 0.44);
    ctx.quadraticCurveTo(fx + r * 0.05 * dir, r * 0.52, fx + r * 0.22, r * 0.43);
    ctx.stroke();
  }

  if (glasses) {
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = Math.max(1.2, r * 0.11);
    ctx.strokeRect(fx - r * 0.45, -r * 0.22, r * 0.36, r * 0.26);
    ctx.strokeRect(fx + r * 0.08, -r * 0.22, r * 0.36, r * 0.26);
    ctx.beginPath();
    ctx.moveTo(fx - r * 0.09, -r * 0.1);
    ctx.lineTo(fx + r * 0.08, -r * 0.1);
    ctx.stroke();
  }

  ctx.restore();
}

function drawArticulatedLimb(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  len1: number,
  len2: number,
  ang1: number,
  ang2: number,
  w1: number,
  w2: number,
  col1: string,
  col2: string,
  footColor: string | null = null
): { x: number; y: number } {
  const jx = x0 + Math.sin(ang1) * len1;
  const jy = y0 + Math.cos(ang1) * len1;
  const ex = jx + Math.sin(ang1 + ang2) * len2;
  const ey = jy + Math.cos(ang1 + ang2) * len2;

  ctx.lineCap = 'round';
  ctx.strokeStyle = col1;
  ctx.lineWidth = w1;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(jx, jy);
  ctx.stroke();

  ctx.strokeStyle = col2;
  ctx.lineWidth = w2;
  ctx.beginPath();
  ctx.moveTo(jx, jy);
  ctx.lineTo(ex, ey);
  ctx.stroke();

  if (footColor) {
    ctx.fillStyle = footColor;
    ctx.beginPath();
    ctx.ellipse(ex + 2, ey, w2 * 0.9, w2 * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return { x: ex, y: ey };
}

function drawLeader(
  ctx: CanvasRenderingContext2D,
  side: Side,
  x: number,
  y: number,
  cheerTimer: number,
  nowMs: number
): void {
  const isCheering = cheerTimer > 0;
  const bob = isCheering ? Math.abs(Math.sin(nowMs * 0.014)) * 6 : Math.sin(nowMs * 0.004) * 1.6;
  const dir: 1 | -1 = side === 'left' ? 1 : -1;

  ctx.save();
  ctx.translate(x, y - bob);

  if (side === 'left') {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-7, -18, 6, 18);
    ctx.fillRect(1, -18, 6, 18);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(-11, -44, 22, 28, 5);
    ctx.fill();
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.roundRect(-11, -44, 22, 22, 4);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(3, -38, 5, 3);
    const armAng = isCheering ? -2.4 + Math.sin(nowMs * 0.015) * 0.35 : -1.9;
    drawArticulatedLimb(ctx, 10, -40, 11, 10, armAng, -0.4, 5, 4, '#f8fafc', '#e8b48a');
    drawArticulatedLimb(ctx, -10, -40, 11, 9, 0.2, 0.2, 5, 4, '#f8fafc', '#e8b48a');

    drawDetailedHead(ctx, 0, -56, 11.5, dir, {
      hair: '#f8fafc',
      beard: 'full-white',
      glasses: true,
      mood: isCheering ? 'cheer' : 'normal',
    });

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(-34, -82, 68, 15, 5);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N. Modi', 0, -71);
  } else {
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(-7, -18, 6, 18);
    ctx.fillRect(1, -18, 6, 18);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(-11, -44, 22, 27, 5);
    ctx.fill();
    const armAng = isCheering ? 2.4 - Math.sin(nowMs * 0.015) * 0.35 : 1.9;
    drawArticulatedLimb(ctx, -10, -40, 11, 10, armAng, 0.4, 5, 4, '#f8fafc', '#e8b48a');
    drawArticulatedLimb(ctx, 10, -40, 11, 9, -0.2, -0.2, 5, 4, '#f8fafc', '#e8b48a');

    drawDetailedHead(ctx, 0, -56, 11.5, dir, {
      hair: '#1e293b',
      beard: 'stubble',
      mood: isCheering ? 'cheer' : 'normal',
    });

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(-34, -82, 68, 15, 5);
    ctx.fill();
    ctx.fillStyle = '#2dd4bf';
    ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('R. Gandhi', 0, -71);
  }
  ctx.restore();
}

export function renderBattlefield(
  ctx: CanvasRenderingContext2D,
  game: GameWorldState,
  viewW: number,
  viewH: number,
  groundY: number,
  clouds: CloudProp[],
  trees: TreeProp[],
  nowMs: number
): void {
  ctx.save();
  if (game.screenShake > 0) {
    const mag = game.screenShake * 11;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  drawBackground(ctx, game, viewW, viewH, groundY, clouds, trees, nowMs);
  drawScorchMarks(ctx, game, groundY);
  drawBase(ctx, game, game.left, viewW, groundY, nowMs);
  drawBase(ctx, game, game.right, viewW, groundY, nowMs);
  for (const u of game.units) {
    drawUnit(ctx, game, u, viewW, groundY);
  }
  drawProjectiles(ctx, game, viewW);
  drawEffects(ctx, game, viewW, groundY);
  drawWeather(ctx, game, viewW, groundY);

  ctx.restore();
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  game: GameWorldState,
  viewW: number,
  viewH: number,
  groundY: number,
  clouds: CloudProp[],
  trees: TreeProp[],
  nowMs: number
): void {
  const ageIdx = game.left.age;
  const age = AGES[ageIdx];

  // 1. Multi-stop Atmospheric Sky
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  sky.addColorStop(0, age.skyTop);
  sky.addColorStop(0.55, age.skyMid);
  sky.addColorStop(1, age.skyBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, viewW, groundY);

  // Starfield / Nebula for Orbital & Galactic Eras (Era 7-8)
  if (ageIdx >= 6) {
    ctx.save();
    for (let i = 0; i < 65; i++) {
      const sx = ((i * 257 - game.cameraX * 0.06) % (viewW + 100) + viewW + 100) % (viewW + 100) - 50;
      const sy = 24 + ((i * 97) % Math.max(120, groundY - 120));
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(nowMs * 0.002 + i));
      ctx.fillStyle = `rgba(255, 255, 255, ${twinkle})`;
      ctx.fillRect(sx, sy, (i % 3) + 1, (i % 3) + 1);
    }
    if (ageIdx === 7) {
      const neb = ctx.createRadialGradient(viewW * 0.5, groundY * 0.35, 30, viewW * 0.5, groundY * 0.35, 340);
      neb.addColorStop(0, 'rgba(232, 121, 249, 0.32)');
      neb.addColorStop(0.5, 'rgba(245, 158, 11, 0.16)');
      neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, viewW, groundY);
    }
    ctx.restore();
  }

  // Sun / Planet / Orbital Ring
  const sunX = viewW * 0.54 - game.cameraX * 0.08;
  const sunY = 148;
  ctx.save();
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 240);
  glow.addColorStop(
    0,
    ageIdx >= 5 ? 'rgba(56, 189, 248, 0.45)' : 'rgba(254, 249, 195, 0.72)'
  );
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 260, 0, 520, groundY);

  ctx.fillStyle = ageIdx === 7 ? '#f472b6' : ageIdx >= 5 ? '#a5f3fc' : '#fef08a';
  ctx.beginPath();
  ctx.arc(sunX, sunY, ageIdx >= 6 ? 46 : 34, 0, Math.PI * 2);
  ctx.fill();

  if (ageIdx >= 6) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(sunX, sunY, 82, 16, -0.22, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Studio / Rally Searchlights (Eras 4-6)
  if (ageIdx >= 3 && ageIdx <= 5) {
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const lx = viewW * (0.2 + i * 0.22) + Math.sin(nowMs * 0.001 + i) * 40;
      const sway = Math.sin(nowMs * 0.0014 + i * 1.3) * 140;
      const beam = ctx.createLinearGradient(lx, groundY, lx + sway, 0);
      beam.addColorStop(0, ageIdx === 4 ? 'rgba(232, 121, 249, 0.24)' : 'rgba(251, 191, 36, 0.2)');
      beam.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(lx - 12, groundY);
      ctx.lineTo(lx + sway - 70, 0);
      ctx.lineTo(lx + sway + 70, 0);
      ctx.lineTo(lx + 12, groundY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Soft Layered Clouds
  ctx.save();
  for (const c of clouds) {
    const cx = c.x - game.cameraX * 0.32;
    if (cx < -160 || cx > viewW + 160) continue;
    ctx.fillStyle = ageIdx >= 4 ? 'rgba(148, 163, 184, 0.16)' : 'rgba(255, 255, 255, 0.48)';
    ctx.beginPath();
    ctx.ellipse(cx, c.y, c.w * 0.52, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - c.w * 0.24, c.y + 4, c.w * 0.34, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + c.w * 0.24, c.y + 5, c.w * 0.34, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 3. Far Parallax Mountain Ridge & Era Landmark Silhouettes
  ctx.save();
  const farX = -game.cameraX * 0.16;
  ctx.fillStyle =
    ageIdx >= 6
      ? 'rgba(15, 23, 42, 0.78)'
      : ageIdx >= 4
        ? 'rgba(49, 16, 78, 0.58)'
        : ageIdx === 0
          ? 'rgba(120, 53, 15, 0.42)'
          : 'rgba(51, 82, 65, 0.36)';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  for (let x = -100; x <= WORLD_WIDTH + 300; x += 140) {
    const peak = 58 + Math.abs(Math.sin(x * 0.006)) * 88;
    ctx.lineTo(x + farX, groundY - peak);
  }
  ctx.lineTo(viewW + 200, groundY);
  ctx.closePath();
  ctx.fill();

  // Midfield Monument Silhouette (Temple Spire in Era 1-2, India Gate in Era 3-5, Citadel Spire in Era 6-8)
  const monX = WORLD_WIDTH * 0.5 - game.cameraX * 0.24;
  ctx.fillStyle = ageIdx >= 4 ? 'rgba(15, 23, 42, 0.72)' : 'rgba(71, 85, 105, 0.38)';
  if (ageIdx <= 1) {
    // Ancient Temple / Stepwell Gate
    ctx.fillRect(monX - 48, groundY - 90, 96, 90);
    ctx.beginPath();
    ctx.moveTo(monX - 38, groundY - 90);
    ctx.lineTo(monX, groundY - 165);
    ctx.lineTo(monX + 38, groundY - 90);
    ctx.closePath();
    ctx.fill();
  } else if (ageIdx <= 4) {
    // Monument Arch
    ctx.fillRect(monX - 42, groundY - 125, 26, 125);
    ctx.fillRect(monX + 16, groundY - 125, 26, 125);
    ctx.fillRect(monX - 48, groundY - 142, 96, 22);
    ctx.beginPath();
    ctx.arc(monX, groundY - 70, 18, Math.PI, 0);
    ctx.fill();
  } else {
    // Futuristic Citadel Spire
    ctx.beginPath();
    ctx.moveTo(monX - 36, groundY);
    ctx.lineTo(monX - 10, groundY - 185);
    ctx.lineTo(monX + 10, groundY - 185);
    ctx.lineTo(monX + 36, groundY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = age.ultColor;
    ctx.beginPath();
    ctx.arc(monX, groundY - 192, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 4. Midground Props (Trees / Bazaar Lanterns / City Towers / Cyber Monoliths)
  ctx.save();
  const midPara = -game.cameraX * 0.45;
  if (ageIdx >= 4) {
    for (let x = -120; x < WORLD_WIDTH; x += 145) {
      const sx = x + midPara;
      if (sx < -120 || sx > viewW + 120) continue;
      const h = 90 + ((Math.abs(x) * 43) % 115);
      ctx.fillStyle = ageIdx >= 6 ? '#090d16' : '#2e1065';
      ctx.fillRect(sx, groundY - h, 82, h);
      ctx.fillStyle = ageIdx >= 6 ? 'rgba(34, 211, 238, 0.32)' : 'rgba(244, 114, 182, 0.25)';
      for (let wy = groundY - h + 12; wy < groundY - 16; wy += 16) {
        ctx.fillRect(sx + 10, wy, 12, 7);
        ctx.fillRect(sx + 34, wy, 12, 7);
        ctx.fillRect(sx + 58, wy, 12, 7);
      }
    }
  } else {
    for (const t of trees) {
      const sx = t.x + midPara;
      if (sx < -60 || sx > viewW + 60) continue;
      const s = t.scale;
      ctx.fillStyle = '#5c4033';
      ctx.fillRect(sx - 4 * s, groundY - 36 * s, 8 * s, 36 * s);
      ctx.fillStyle = ageIdx === 0 ? '#4d7c0f' : ageIdx === 3 ? '#14532d' : '#15803d';
      ctx.beginPath();
      ctx.arc(sx, groundY - 46 * s, 22 * s, 0, Math.PI * 2);
      ctx.arc(sx - 12 * s, groundY - 38 * s, 15 * s, 0, Math.PI * 2);
      ctx.arc(sx + 12 * s, groundY - 38 * s, 15 * s, 0, Math.PI * 2);
      ctx.fill();

      // Bazaar festival lanterns in Era 2
      if (ageIdx === 1) {
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(sx + 18 * s, groundY - 30 * s, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  // 5. Textured Ground, Grass Verge & Road
  const grassGrad = ctx.createLinearGradient(0, groundY - 4, 0, viewH);
  grassGrad.addColorStop(0, age.groundColor);
  grassGrad.addColorStop(1, '#030712');
  ctx.fillStyle = grassGrad;
  ctx.fillRect(0, groundY - 4, viewW, viewH - groundY + 4);

  ctx.fillStyle = ageIdx >= 4 ? '#475569' : '#a8a29e';
  ctx.fillRect(0, groundY + 4, viewW, 4);
  const roadGrad = ctx.createLinearGradient(0, groundY + 8, 0, groundY + 52);
  roadGrad.addColorStop(0, ageIdx >= 4 ? '#1e293b' : ageIdx === 0 ? '#78350f' : '#57534e');
  roadGrad.addColorStop(1, ageIdx >= 4 ? '#0f172a' : ageIdx === 0 ? '#451a03' : '#44403c');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, groundY + 8, viewW, 44);

  ctx.fillStyle = ageIdx >= 4 ? 'rgba(34, 211, 238, 0.72)' : 'rgba(253, 224, 71, 0.75)';
  for (let wx = 0; wx < WORLD_WIDTH; wx += 84) {
    const sx = wx - game.cameraX;
    if (sx > -50 && sx < viewW + 50) {
      ctx.fillRect(sx, groundY + 28, 36, 3.5);
    }
  }

  ctx.fillStyle = ageIdx >= 4 ? '#334155' : '#22c55e';
  for (let wx = 20; wx < WORLD_WIDTH; wx += 48) {
    const sx = wx - game.cameraX;
    if (sx > -20 && sx < viewW + 20) {
      ctx.beginPath();
      ctx.moveTo(sx, groundY + 4);
      ctx.lineTo(sx + 4, groundY - 6);
      ctx.lineTo(sx + 8, groundY + 4);
      ctx.fill();
    }
  }
}

function drawScorchMarks(
  ctx: CanvasRenderingContext2D,
  game: GameWorldState,
  groundY: number
): void {
  for (const sm of game.scorchMarks) {
    const sx = sm.x - game.cameraX;
    const alpha = Math.min(0.65, (sm.life / sm.maxLife) * 0.65);
    ctx.save();
    ctx.fillStyle = `rgba(10, 10, 14, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(sx, groundY + 18, sm.radius, sm.radius * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawWeather(
  ctx: CanvasRenderingContext2D,
  game: GameWorldState,
  viewW: number,
  groundY: number
): void {
  const weather = AGES[game.left.age].weather;
  ctx.save();
  for (const wp of game.weatherParticles) {
    const px = ((wp.x - game.cameraX * 0.6) % viewW + viewW) % viewW;
    const py = wp.y % (groundY + 20);
    ctx.globalAlpha = wp.alpha;

    if (weather === 'rain') {
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 4, py + 12);
      ctx.stroke();
    } else if (weather === 'embers') {
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(px, py, wp.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (weather === 'neon') {
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(px, py, 2, 7);
    } else if (weather === 'starlight') {
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(px, py, wp.size * 0.85, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(254, 243, 199, 0.55)';
      ctx.beginPath();
      ctx.arc(px, py, wp.size * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBase(
  ctx: CanvasRenderingContext2D,
  game: GameWorldState,
  faction: FactionState,
  viewW: number,
  groundY: number,
  nowMs: number
): void {
  const isLeft = faction.side === 'left';
  const bx = (isLeft ? LEFT_BASE_X : RIGHT_BASE_X) - game.cameraX;
  if (bx + BASE_WIDTH < -80 || bx > viewW + 80) return;

  const age = faction.age;
  const baseHeight = 138 + age * 10;
  const primary = isLeft ? '#d97706' : '#0d9488';
  const secondary = isLeft ? '#fbbf24' : '#2dd4bf';

  ctx.save();
  const wallGrad = ctx.createLinearGradient(bx, groundY - baseHeight, bx + BASE_WIDTH, groundY);
  wallGrad.addColorStop(
    0,
    age >= 6 ? '#312e81' : age >= 4 ? '#4c1d95' : age === 0 ? '#92400e' : '#475569'
  );
  wallGrad.addColorStop(1, age >= 4 ? '#090d16' : age === 0 ? '#451a03' : '#1e293b');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(bx, groundY - baseHeight, BASE_WIDTH, baseHeight);

  // Damage Cracks & Smoke when Base HP < 50%
  const hpPct = Math.max(0, faction.hp / faction.maxHp);
  if (hpPct < 0.5) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx + 26, groundY - baseHeight + 30);
    ctx.lineTo(bx + 44, groundY - baseHeight + 55);
    ctx.lineTo(bx + 32, groundY - baseHeight + 82);
    ctx.stroke();
  }

  ctx.fillStyle = primary;
  ctx.fillRect(bx - 6, groundY - baseHeight, BASE_WIDTH + 12, 16);
  ctx.fillRect(bx + 10, groundY - baseHeight + 16, 14, baseHeight - 16);
  ctx.fillRect(bx + BASE_WIDTH - 24, groundY - baseHeight + 16, 14, baseHeight - 16);

  // Animated Flag
  const flagX = bx + (isLeft ? 20 : BASE_WIDTH - 20);
  const wave = Math.sin(nowMs * 0.006) * 4;
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(flagX, groundY - baseHeight);
  ctx.lineTo(flagX, groundY - baseHeight - 36);
  ctx.stroke();
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(flagX, groundY - baseHeight - 36);
  ctx.lineTo(flagX + (isLeft ? 24 : -24), groundY - baseHeight - 29 + wave);
  ctx.lineTo(flagX, groundY - baseHeight - 20);
  ctx.closePath();
  ctx.fill();

  // Archway Gate
  ctx.fillStyle = '#020617';
  ctx.beginPath();
  const doorX = isLeft ? bx + BASE_WIDTH - 50 : bx + 16;
  ctx.roundRect(doorX, groundY - 58, 36, 58, [18, 18, 0, 0]);
  ctx.fill();

  ctx.fillStyle = secondary;
  ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`ERA ${age + 1}`, bx + BASE_WIDTH / 2, groundY - baseHeight + 36);

  // 4 Turret Slots
  for (let s = 0; s < 4; s++) {
    const pos = getTurretCoords(faction.side, s, groundY);
    const sx = pos.x - game.cameraX;
    const sy = pos.y;

    ctx.fillStyle = faction.slotsUnlocked[s] ? '#334155' : 'rgba(51,65,85,0.35)';
    ctx.strokeStyle = isLeft && game.selectedSlot === s ? '#fbbf24' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(sx - 12, sy - 6, 24, 12, 4);
    ctx.fill();
    ctx.stroke();

    const t = faction.turrets[s];
    if (t) {
      ctx.save();
      ctx.translate(sx, sy - 2);
      ctx.rotate(t.angle);
      const rec = -t.recoil * 5;
      ctx.fillStyle = t.color;
      if (t.age >= 5) {
        ctx.fillRect(rec, -6, 24, 4);
        ctx.fillRect(rec, 2, 24, 4);
      } else {
        ctx.fillRect(rec, -5, 21, 10);
      }
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const leaderX = bx + (isLeft ? 56 : BASE_WIDTH - 56);
  drawLeader(ctx, faction.side, leaderX, groundY - baseHeight, faction.leaderCheer, nowMs);

  // Base HP Bar above base
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.beginPath();
  ctx.roundRect(bx, groundY - baseHeight - 98, BASE_WIDTH, 11, 4);
  ctx.fill();
  ctx.fillStyle = hpPct < 0.3 ? '#ef4444' : secondary;
  ctx.beginPath();
  ctx.roundRect(bx + 1, groundY - baseHeight - 97, (BASE_WIDTH - 2) * hpPct, 9, 3);
  ctx.fill();

  ctx.restore();
}

function drawUnit(
  ctx: CanvasRenderingContext2D,
  game: GameWorldState,
  u: UnitEntity,
  viewW: number,
  groundY: number
): void {
  const sx = u.x - game.cameraX;
  if (sx < -100 || sx > viewW + 100) return;

  const s = u.def.size;
  const isLeft = u.side === 'left';
  const primary = u.isSpecial ? '#0284c7' : isLeft ? '#e11d48' : '#0d9488';
  const secondary = u.isSpecial ? '#f8fafc' : isLeft ? '#fbbf24' : '#99f6e4';
  const trouserCol = isLeft ? '#334155' : '#1e293b';

  ctx.save();
  ctx.translate(sx, groundY);
  if (u.hitFlash > 0) ctx.filter = 'brightness(1.75)';

  // Star Tier Aura Ring on Ground
  if (u.starLevel >= 2) {
    ctx.strokeStyle = u.starLevel === 3 ? 'rgba(251, 191, 36, 0.78)' : 'rgba(56, 189, 248, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 2, 20 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ground Contact Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 16 * s, 4.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  const isVehicle =
    (u.def.class === 'heavy' && u.age >= 2) || u.def.class === 'siege';

  if (isVehicle) {
    const wheelSpin = u.walkPhase * 1.5;
    const bounce = u.isWalking ? Math.abs(Math.sin(u.walkPhase * 2)) * 1.5 : 0;
    ctx.save();
    ctx.translate(0, -bounce);
    ctx.rotate(u.attackAnim * 0.14 * u.dir);

    const bodyGrad = ctx.createLinearGradient(0, -40 * s, 0, -8 * s);
    bodyGrad.addColorStop(0, u.def.class === 'siege' ? '#d97706' : primary);
    bodyGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(-26 * s, -38 * s, 52 * s, 29 * s, u.age >= 5 ? [16, 16, 6, 6] : 8);
    ctx.fill();

    // Siege Turret / Cannon Barrel
    if (u.def.class === 'siege') {
      ctx.fillStyle = '#fbbf24';
      ctx.save();
      ctx.translate(4 * s * u.dir, -34 * s);
      ctx.rotate(-0.35 * u.dir);
      ctx.fillRect(0, -4 * s, 22 * s * u.dir, 8 * s);
      ctx.restore();
    } else {
      ctx.fillStyle = '#bae6fd';
      const winX = isLeft ? 6 * s : -20 * s;
      ctx.beginPath();
      ctx.roundRect(winX, -33 * s, 15 * s, 11 * s, 3);
      ctx.fill();
    }

    for (const wx of [-15 * s, 15 * s]) {
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.arc(wx, -7 * s, 7.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(wx + Math.cos(wheelSpin) * 4 * s, -7 * s + Math.sin(wheelSpin) * 4 * s);
      ctx.lineTo(wx - Math.cos(wheelSpin) * 4 * s, -7 * s - Math.sin(wheelSpin) * 4 * s);
      ctx.stroke();
    }
    ctx.restore();
  } else {
    const stride = u.isWalking ? Math.sin(u.walkPhase) : 0;
    const lift = u.isWalking ? Math.abs(Math.sin(u.walkPhase)) * 2.6 * s : 0;
    const torsoLean = (u.isWalking ? 0.08 : 0.02) * u.dir + u.attackAnim * 0.25 * u.dir;

    const hipY = -20 * s - lift;
    const shoulderY = -40 * s - lift;

    const leg1Ang = stride * 0.52 * u.dir;
    const knee1Ang = stride > 0 ? -0.35 * u.dir : -0.1 * u.dir;
    drawArticulatedLimb(
      ctx,
      -2 * s * u.dir,
      hipY,
      10 * s,
      10 * s,
      leg1Ang,
      knee1Ang,
      4.8 * s,
      4.0 * s,
      trouserCol,
      '#1e293b',
      '#020617'
    );

    const armBackAng = -stride * 0.45 * u.dir;
    drawArticulatedLimb(
      ctx,
      -4 * s * u.dir,
      shoulderY,
      9.5 * s,
      9 * s,
      armBackAng,
      0.25 * u.dir,
      4.0 * s,
      3.4 * s,
      primary,
      '#d9a074'
    );

    ctx.save();
    ctx.translate(0, hipY);
    ctx.rotate(torsoLean);
    const shirtGrad = ctx.createLinearGradient(-9 * s, -22 * s, 9 * s, 0);
    shirtGrad.addColorStop(0, primary);
    shirtGrad.addColorStop(1, isLeft ? '#881337' : '#115e59');
    ctx.fillStyle = u.isSpecial ? '#f8fafc' : shirtGrad;
    ctx.beginPath();
    ctx.roundRect(-8.5 * s, -22 * s, 17 * s, 23 * s, 5);
    ctx.fill();

    if (u.isSpecial) {
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(-9.5 * s, -23 * s, 19 * s, 5 * s);
      ctx.fillRect(-7 * s * u.dir, -20 * s, 5 * s, 15 * s);
    } else {
      ctx.fillStyle = secondary;
      ctx.fillRect(-5 * s, -22 * s, 10 * s, 5 * s);
    }
    ctx.restore();

    const leg2Ang = -stride * 0.52 * u.dir;
    const knee2Ang = stride < 0 ? -0.35 * u.dir : -0.1 * u.dir;
    drawArticulatedLimb(
      ctx,
      2 * s * u.dir,
      hipY,
      10 * s,
      10 * s,
      leg2Ang,
      knee2Ang,
      4.8 * s,
      4.0 * s,
      trouserCol,
      '#0f172a',
      '#020617'
    );

    const mood = u.hitFlash > 0 ? 'hurt' : u.attackAnim > 0.2 ? 'attack' : 'normal';
    drawDetailedHead(ctx, torsoLean * 14, shoulderY - 9.5 * s, 8.8 * s, u.dir, {
      hair: u.age >= 5 ? '#22d3ee' : '#1e293b',
      cap: u.isSpecial ? '#ffffff' : null,
      glasses: u.isSpecial || u.def.style === 'strategist',
      helmetColor: u.age >= 5 && !u.isSpecial ? '#a78bfa' : null,
      mood,
      blink: u.blinkTimer < 0,
    });

    const atkSwing = u.attackAnim > 0 ? Math.sin(u.attackAnim * Math.PI) * 1.45 * u.dir : 0;
    const armFrontAng =
      stride * 0.45 * u.dir - atkSwing + (u.def.class === 'ranged' ? -0.55 * u.dir : 0);
    const hand = drawArticulatedLimb(
      ctx,
      4 * s * u.dir,
      shoulderY,
      9.5 * s,
      9 * s,
      armFrontAng,
      0.35 * u.dir,
      4.2 * s,
      3.5 * s,
      primary,
      '#e8b48a'
    );

    if (u.isSpecial) {
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2.4 * s;
      ctx.beginPath();
      ctx.moveTo(hand.x, hand.y);
      ctx.lineTo(hand.x + 16 * s * u.dir, hand.y - 12 * s);
      ctx.stroke();
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.moveTo(hand.x + 14 * s * u.dir, hand.y - 10 * s);
      ctx.lineTo(hand.x + 23 * s * u.dir, hand.y - 18 * s);
      ctx.lineTo(hand.x + 19 * s * u.dir, hand.y - 7 * s);
      ctx.closePath();
      ctx.fill();
    } else if (u.def.class === 'heavy' && u.age < 2) {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(hand.x - 2 * s, hand.y - 14 * s, 7 * s, 22 * s, 3);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.font = `${Math.round(13 * s)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(u.def.icon, hand.x + 5 * s * u.dir, hand.y + 4);
    }
  }

  // Unit Health Bar + Star Tier Pips
  const barW = 32 * s;
  const hpPct = Math.max(0, u.hp / u.maxHp);
  const barY = (isVehicle ? -50 : -68) * s;
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.beginPath();
  ctx.roundRect(-barW / 2, barY, barW, 4.5, 2);
  ctx.fill();
  ctx.fillStyle = u.isSpecial ? '#38bdf8' : isLeft ? '#fbbf24' : '#2dd4bf';
  ctx.beginPath();
  ctx.roundRect(-barW / 2, barY, barW * hpPct, 4.5, 2);
  ctx.fill();

  if (u.starLevel > 1) {
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★'.repeat(u.starLevel), 0, barY - 4);
  } else if (u.isSpecial) {
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 9.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Kejriwal', 0, barY - 4);
  }

  ctx.restore();
}

function drawProjectiles(ctx: CanvasRenderingContext2D, game: GameWorldState, viewW: number): void {
  for (const p of game.projectiles) {
    const sx = p.x - game.cameraX;
    if (sx < -40 || sx > viewW + 40) continue;

    if (p.trail.length > 1) {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.type === 'laser' || p.type === 'antimatter' ? 3.5 : 2;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.moveTo(p.trail[0].x - game.cameraX, p.trail[0].y);
      for (const pt of p.trail) {
        ctx.lineTo(pt.x - game.cameraX, pt.y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = p.color;
    if (p.type === 'sonic') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sx, p.y, 7.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.type === 'laser' || p.type === 'plasma' || p.type === 'antimatter') {
      ctx.fillRect(sx - 9, p.y - 2.5, 18, 5);
    } else if (p.type === 'boulder' || p.type === 'shell') {
      ctx.beginPath();
      ctx.arc(sx, p.y, 6.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(sx, p.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawEffects(
  ctx: CanvasRenderingContext2D,
  game: GameWorldState,
  viewW: number,
  groundY: number
): void {
  for (const sw of game.shockwaves) {
    const sx = sw.x - game.cameraX;
    const alpha = Math.max(0, sw.life / sw.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const ue of game.ultEffects) {
    const alpha = Math.min(1, ue.timer / ue.duration);
    ctx.save();
    ctx.fillStyle = ue.color;
    ctx.globalAlpha = 0.22 * alpha;
    ctx.fillRect(0, 0, viewW, groundY);

    ctx.strokeStyle = ue.color;
    ctx.globalAlpha = 0.78 * alpha;
    ctx.lineWidth = 4;
    for (let bx = 40; bx < viewW; bx += 92) {
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + (ue.side === 'left' ? 34 : -34), groundY);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const pt of game.particles) {
    const sx = pt.x - game.cameraX;
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(sx, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const ft of game.floatTexts) {
    const sx = ft.x - game.cameraX;
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.font = `bold ${ft.size}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000';
    ctx.fillText(ft.text, sx + 1, ft.y + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, sx, ft.y);
  }
  ctx.globalAlpha = 1;

  for (const sb of game.speechBubbles) {
    const sx = sb.x - game.cameraX;
    if (sx < -140 || sx > viewW + 140) continue;
    const alpha = Math.min(1, sb.life * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 12px "Plus Jakarta Sans", sans-serif';
    const tw = ctx.measureText(sb.text).width;
    const bw = tw + 20;
    const bh = 26;
    const bx = Math.max(12, Math.min(viewW - bw - 12, sx - bw / 2));
    const by = Math.max(145, sb.y);

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = sb.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.fillText(sb.text, bx + bw / 2, by + 17);
    ctx.restore();
  }
}

export function renderMinimap(
  miniCtx: CanvasRenderingContext2D,
  mw: number,
  mh: number,
  game: GameWorldState,
  viewW: number
): void {
  miniCtx.clearRect(0, 0, mw, mh);

  miniCtx.fillStyle = '#1e1b2e';
  miniCtx.fillRect(0, mh - 8, mw, 8);

  const scale = mw / WORLD_WIDTH;
  miniCtx.fillStyle = '#f59e0b';
  miniCtx.fillRect(LEFT_BASE_X * scale, 10, BASE_WIDTH * scale, mh - 18);

  miniCtx.fillStyle = '#14b8a6';
  miniCtx.fillRect(RIGHT_BASE_X * scale, 10, BASE_WIDTH * scale, mh - 18);

  for (const u of game.units) {
    miniCtx.fillStyle = u.isSpecial ? '#38bdf8' : u.side === 'left' ? '#fb7185' : '#2dd4bf';
    miniCtx.fillRect(u.x * scale - 1.5, mh - 14, 3, 6);
  }

  miniCtx.strokeStyle = '#fde047';
  miniCtx.lineWidth = 1.5;
  miniCtx.strokeRect(game.cameraX * scale, 1, Math.min(mw, viewW * scale), mh - 2);
}
