// Sunpetal Garden renderer: every pixel is drawn on one canvas — garden beds,
// crops at four growth stages, the gardener with her watering can, the HUD,
// the season calendar, seed & harvest inventories, title and end screens.
import {
  CANVAS_WIDTH, CANVAS_HEIGHT, COLS, ROWS, CROPS, CROP_ORDER, SEASONS,
  DAYS_PER_SEASON, TOTAL_DAYS, GOAL_COINS, LAYOUT, TOOLS, TOOL_ORDER,
  FESTIVAL_DAY, FESTIVAL_BONUS, FESTIVAL_HARVEST_TARGET,
} from './config.js';
import { seasonOf, dayInSeason } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const G = LAYOUT.garden;
const PLOT_W = 98;
const PLOT_H = 132;
const GAP_X = 9;
const GAP_Y = 14;
const GRID_X = G.x + 8;
const GRID_Y = G.y + 10;

export function plotRect(col, row) {
  return {
    x: GRID_X + col * (PLOT_W + GAP_X),
    y: GRID_Y + row * (PLOT_H + GAP_Y),
    w: PLOT_W,
    h: PLOT_H,
  };
}

export function plotAtPoint(x, y) {
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const r = plotRect(col, row);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { col, row };
    }
  }
  return null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.floaters = [];
    this.mouse = { x: -100, y: -100, inside: false };
    this.hoverPlot = null;
    this.time = 0;
  }

  burst(x, y, kind, n = 10) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = 30 + Math.random() * 70;
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
        life: 0.6 + Math.random() * 0.4, max: 1, kind,
      });
    }
  }

  waterAt(x, y) {
    for (let i = 0; i < 14; i += 1) {
      this.particles.push({
        x: x - 12 + Math.random() * 24, y: y - 30,
        vx: (Math.random() - 0.5) * 20, vy: 90 + Math.random() * 60,
        life: 0.5 + Math.random() * 0.3, max: 0.8, kind: 'drop',
      });
    }
  }

  floater(x, y, text, color) {
    this.floaters.push({ x, y, text, color: color || '#fff', life: 1.4, max: 1.4 });
  }

  step(dt) {
    this.time += dt;
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'drop') p.vy += 260 * dt;
      else p.vy += 30 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) { f.life -= dt; f.y -= 34 * dt; }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  // ---- crop drawing: one function per crop, four stages each ----
  drawCrop(ctx, key, stage, cx, baseY, scale, t) {
    const crop = CROPS[key];
    const s = scale || 1;
    const sway = Math.sin(t * 1.6 + cx * 0.05) * 2 * s;
    ctx.save();
    ctx.translate(cx + sway, baseY);
    ctx.scale(s, s);
    if (stage === 0) {
      // Seeds: three dots in the soil, one tiny sprout tip.
      ctx.fillStyle = '#5d4037';
      ellipse(ctx, -8, -4, 3, 2.5); ellipse(ctx, 2, -2, 3, 2.5); ellipse(ctx, 9, -5, 3, 2.5);
      ctx.strokeStyle = '#7cbf4d'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(2, -4); ctx.quadraticCurveTo(4, -10, 8, -11); ctx.stroke();
    } else if (stage === 1) {
      // Sprout: two bright leaves.
      ctx.strokeStyle = '#4c9a3f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -12); ctx.stroke();
      ctx.fillStyle = '#7cbf4d';
      ctx.beginPath(); ctx.ellipse(-7, -13, 8, 4, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(7, -13, 8, 4, 0.5, 0, Math.PI * 2); ctx.fill();
    } else if (stage === 2) {
      this.drawPlantBody(ctx, key, crop, false, t);
    } else {
      this.drawPlantBody(ctx, key, crop, true, t);
    }
    ctx.restore();
  }

  drawPlantBody(ctx, key, crop, mature, t) {
    ctx.fillStyle = crop.leaf;
    if (key === 'sunflower') {
      ctx.strokeStyle = '#4d8f3a'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(3, -26, 0, -52); ctx.stroke();
      ctx.fillStyle = '#4d8f3a';
      ctx.beginPath(); ctx.ellipse(-12, -24, 11, 5, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(12, -32, 11, 5, 0.6, 0, Math.PI * 2); ctx.fill();
      const r = mature ? 17 : 11;
      ctx.fillStyle = crop.fruit;
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath(); ctx.ellipse(Math.cos(a) * r, -56 + Math.sin(a) * r * 0.9, 6, 3.5, a, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#8d5a2b';
      ellipse(ctx, 0, -56, mature ? 11 : 7, mature ? 11 : 7);
      ctx.fillStyle = '#5d4037';
      ellipse(ctx, -3, -58, 1.6, 1.6); ellipse(ctx, 4, -55, 1.6, 1.6); ellipse(ctx, 0, -52, 1.6, 1.6);
    } else if (key === 'pumpkin') {
      ctx.strokeStyle = crop.leaf; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-14, -14, -24, -8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(14, -16, 26, -10); ctx.stroke();
      ctx.fillStyle = crop.leaf;
      for (const [lx, ly, lr] of [[-16, -12, 9], [14, -14, 9], [0, -18, 8]]) {
        ctx.beginPath(); ctx.ellipse(lx, ly, lr + 4, lr * 0.6, 0.4, 0, Math.PI * 2); ctx.fill();
      }
      if (mature) {
        ctx.fillStyle = crop.fruit;
        ellipse(ctx, -8, -6, 17, 13); ellipse(ctx, 10, -6, 15, 12);
        ctx.strokeStyle = '#d35400'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-8, -18); ctx.quadraticCurveTo(-8, -6, -8, 6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(10, -17); ctx.quadraticCurveTo(10, -6, 10, 5); ctx.stroke();
        ctx.strokeStyle = '#6d8f3f'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, -16); ctx.quadraticCurveTo(2, -24, 7, -25); ctx.stroke();
      } else {
        ctx.fillStyle = '#ffb347';
        ellipse(ctx, 0, -6, 9, 7);
      }
    } else if (key === 'tomato' || key === 'strawberry') {
      ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -34); ctx.stroke();
      ctx.fillStyle = crop.leaf;
      for (const [lx, ly] of [[-13, -14], [13, -20], [-10, -28], [10, -30]]) {
        ctx.beginPath(); ctx.ellipse(lx, ly, 10, 5, lx < 0 ? -0.5 : 0.5, 0, Math.PI * 2); ctx.fill();
      }
      if (mature) {
        ctx.fillStyle = crop.fruit;
        const spots = key === 'tomato'
          ? [[-9, -12, 7], [9, -22, 7], [0, -30, 6]]
          : [[-9, -12, 4.5], [9, -22, 4.5], [0, -30, 4], [-3, -18, 4]];
        for (const [fx, fy, fr] of spots) ellipse(ctx, fx, fy, fr, fr);
        if (key === 'strawberry') {
          ctx.fillStyle = '#fff8e1';
          ellipse(ctx, -9, -13, 1, 1); ellipse(ctx, 9, -23, 1, 1); ellipse(ctx, 0, -31, 1, 1);
        }
      } else {
        ctx.fillStyle = crop.fruit;
        ellipse(ctx, -8, -14, 4, 4); ellipse(ctx, 8, -24, 4, 4);
      }
    } else if (key === 'lettuce') {
      ctx.fillStyle = crop.leaf;
      for (let i = 0; i < 5; i += 1) {
        const a = -Math.PI / 2 + (i - 2) * 0.5;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 10, -12 + Math.sin(a) * 8, 9, 13, a * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = crop.fruit;
      ellipse(ctx, 0, -14, mature ? 12 : 8, mature ? 10 : 7);
    } else { // carrot
      ctx.strokeStyle = '#3f9e4d'; ctx.lineWidth = 3;
      for (const dx of [-8, 0, 8]) {
        ctx.beginPath(); ctx.moveTo(dx * 0.4, 0);
        ctx.quadraticCurveTo(dx, -16, dx * 1.3, -26); ctx.stroke();
      }
      ctx.fillStyle = crop.leaf;
      for (const dx of [-9, 0, 9]) {
        ctx.beginPath(); ctx.ellipse(dx, -26, 5, 9, dx * 0.03, 0, Math.PI * 2); ctx.fill();
      }
      if (mature) {
        ctx.fillStyle = crop.fruit;
        ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.lineTo(0, 14); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e65100';
        ellipse(ctx, -3, 5, 4.5, 2); ellipse(ctx, 3, 9, 4, 2);
      }
    }
  }

  drawWeed(ctx, cx, baseY, t) {
    const sway = Math.sin(t * 2 + cx) * 2;
    ctx.save();
    ctx.translate(cx + sway, baseY);
    ctx.strokeStyle = '#558b2f'; ctx.lineWidth = 3;
    for (const dx of [-10, -3, 5, 11]) {
      ctx.beginPath(); ctx.moveTo(dx * 0.5, 0);
      ctx.quadraticCurveTo(dx, -14, dx * 1.2, -24 - Math.abs(dx) * 0.4); ctx.stroke();
    }
    ctx.fillStyle = '#7cb342';
    ellipse(ctx, 0, -26, 5, 4);
    ctx.restore();
  }

  drawSnail(ctx, cx, baseY, t) {
    const bob = Math.sin(t * 3 + cx) * 1.5;
    ctx.save();
    ctx.translate(cx, baseY + bob);
    ctx.fillStyle = '#c98f5f';
    ellipse(ctx, 0, -6, 13, 6);
    ctx.fillStyle = '#b5651d';
    ctx.beginPath(); ctx.arc(0, -12, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8d5a2b'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, -12, 4.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(10, -8); ctx.lineTo(13, -16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(13, -8); ctx.lineTo(16, -15); ctx.stroke();
    ctx.restore();
  }

  // ---- sidebar hit regions (shared with input.js) ----
  static sidebarRegions() {
    const S = LAYOUT.sidebar;
    const regions = { seedRows: [], toolButtons: [] };
    const toolY = S.y + 128;
    TOOL_ORDER.forEach((tool, i) => {
      regions.toolButtons.push({ tool, x: S.x + 8 + i * 70, y: toolY, w: 62, h: 52 });
    });
    const seedY = S.y + 198;
    CROP_ORDER.forEach((key, i) => {
      regions.seedRows.push({
        key, x: S.x + 8, y: seedY + i * 30, w: 344, h: 28,
        buy: { x: S.x + 306, y: seedY + i * 30 + 3, w: 38, h: 22 },
      });
    });
    regions.sellButton = { x: S.x + 8, y: S.y + 454, w: 168, h: 34 };
    regions.endDayButton = { x: S.x + 184, y: S.y + 454, w: 168, h: 34 };
    regions.muteButton = { x: 1212, y: 12, w: 56, h: 40 };
    return regions;
  }

  static pointIn(r, x, y) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  // ---- full frame ----
  draw(world, ui) {
    const ctx = this.ctx;
    const season = SEASONS[world.season];
    const t = this.time;
    // Sky + ground.
    ctx.fillStyle = season.sky;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    // Soft sun and drifting clouds.
    ctx.fillStyle = 'rgba(255, 244, 180, 0.9)';
    ellipse(ctx, 1150, 90, 42, 42);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (const [cx, cy, s] of [[220, 46, 1], [520, 30, 0.7], [820, 52, 0.85]]) {
      const drift = ((t * 6 + cx) % 1400) - 100;
      ellipse(ctx, drift, cy, 46 * s, 16 * s);
      ellipse(ctx, drift + 30 * s, cy + 4, 34 * s, 13 * s);
    }
    // Garden lawn.
    ctx.fillStyle = season.ground;
    roundRect(ctx, G.x - 6, G.y - 6, G.w + 12, G.h + 12, 18);
    ctx.fill();
    // Decorative flowers and stones on the lawn edges.
    ctx.fillStyle = '#fff';
    for (const [fx, fy, c] of [[40, 700, '#ff8fb3'], [860, 120, '#ffd21f'], [30, 120, '#c58cff'], [872, 690, '#ff8fb3']]) {
      ctx.fillStyle = c;
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        ellipse(ctx, fx + Math.cos(a) * 6, fy + Math.sin(a) * 6, 4, 4);
      }
      ctx.fillStyle = '#ffb300';
      ellipse(ctx, fx, fy, 3.5, 3.5);
    }

    this.drawGarden(world, ui, t);
    this.drawGardener(world, ui, t);
    this.drawTopBar(world, ui);
    this.drawSidebar(world, ui, t);
    this.drawBottomBar(world, ui);
    this.drawParticles(ctx);
    if (ui.screen === SCREEN_TITLE) this.drawTitle(world, ui, t);
    if (ui.screen === SCREEN_OVER) this.drawOver(world, ui, t);
    this.drawCursor(world, ui);
  }

  drawGarden(world, ui, t) {
    const ctx = this.ctx;
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        const plot = world.plotAt(col, row);
        const r = plotRect(col, row);
        const cx = r.x + r.w / 2;
        const baseY = r.y + r.h - 26;
        // Bed.
        ctx.fillStyle = plot.tilled ? '#7a5230' : '#6da34a';
        roundRect(ctx, r.x, r.y, r.w, r.h, 12);
        ctx.fill();
        if (!plot.tilled) {
          // Grass tufts.
          ctx.strokeStyle = '#558b2f'; ctx.lineWidth = 2;
          for (const [gx, gy] of [[-30, -20], [20, -30], [0, 10], [-15, 30], [28, 20]]) {
            ctx.beginPath(); ctx.moveTo(r.x + r.w / 2 + gx, r.y + r.h / 2 + gy);
            ctx.lineTo(r.x + r.w / 2 + gx - 3, r.y + r.h / 2 + gy - 10); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(r.x + r.w / 2 + gx, r.y + r.h / 2 + gy);
            ctx.lineTo(r.x + r.w / 2 + gx + 3, r.y + r.h / 2 + gy - 10); ctx.stroke();
          }
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('grass — hoe it!', cx, r.y + r.h - 8);
        } else {
          // Soil: darker and glossier when wet.
          const wet = plot.moisture;
          ctx.fillStyle = wet > 0.5 ? '#5d3f22' : (wet > 0.15 ? '#6d4c2a' : '#8a6136');
          roundRect(ctx, r.x + 6, r.y + 6, r.w - 12, r.h - 12, 9);
          ctx.fill();
          // Furrows.
          ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 3;
          for (let fy = r.y + 26; fy < r.y + r.h - 14; fy += 18) {
            ctx.beginPath(); ctx.moveTo(r.x + 12, fy); ctx.lineTo(r.x + r.w - 12, fy); ctx.stroke();
          }
          if (wet > 0.5) {
            ctx.fillStyle = 'rgba(90,160,255,0.35)';
            ellipse(ctx, cx - 18, r.y + r.h - 16, 14, 4);
            ellipse(ctx, cx + 20, r.y + r.h - 14, 11, 3.5);
          }
          if (plot.crop) this.drawCrop(ctx, plot.crop, plot.stage, cx, baseY, 1, t);
          if (plot.weed) this.drawWeed(ctx, cx - 30, baseY, t);
          if (plot.snail) this.drawSnail(ctx, cx + 30, baseY + 6, t);
          if (plot.crop && plot.stage >= 3) {
            // Ripe glow + bobbing "ready" tag.
            const pulse = 0.6 + Math.sin(t * 4 + col) * 0.25;
            ctx.fillStyle = `rgba(255, 213, 79, ${pulse})`;
            ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('✦ READY ✦', cx, r.y + 18);
          } else if (plot.crop && plot.moisture <= 0.15) {
            ctx.fillStyle = 'rgba(255, 120, 60, 0.95)';
            ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('💧 thirsty', cx, r.y + 18);
          }
        }
        // Hover highlight.
        if (this.hoverPlot && this.hoverPlot.col === col && this.hoverPlot.row === row && ui.screen === SCREEN_PLAY) {
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
          roundRect(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 12);
          ctx.stroke();
        }
      }
    }
    // Bed labels.
  }

  drawGardener(world, ui, t) {
    const ctx = this.ctx;
    const gx = 60;
    const gy = G.y + G.h - 18;
    const bob = Math.sin(t * 2) * 1.5;
    ctx.save();
    ctx.translate(gx, gy + bob);
    // Body: apron overalls.
    ctx.fillStyle = '#4a7ec2';
    roundRect(ctx, -16, -34, 32, 36, 10); ctx.fill();
    ctx.fillStyle = '#f7c98b';
    ellipse(ctx, 0, -44, 14, 13); // head
    // Straw hat.
    ctx.fillStyle = '#f2c94c';
    ellipse(ctx, 0, -52, 22, 6);
    ctx.fillStyle = '#e0a92e';
    ctx.beginPath(); ctx.arc(0, -54, 12, Math.PI, 0); ctx.fill();
    // Eyes + smile.
    ctx.fillStyle = '#333';
    ellipse(ctx, -5, -45, 1.8, 2.4); ellipse(ctx, 5, -45, 1.8, 2.4);
    ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, -40, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    // Arm holding the selected tool.
    ctx.strokeStyle = '#f7c98b'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(10, -26); ctx.lineTo(26, -14); ctx.stroke();
    this.drawToolIcon(ctx, ui.tool, 34, -16, 1);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('Mira the gardener', gx + 52, gy - 8);
    ctx.font = '12px sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(`holding: ${TOOLS[ui.tool].name}`, gx + 52, gy + 8);
  }

  drawToolIcon(ctx, tool, x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.lineWidth = 2;
    if (tool === 'hoe') {
      ctx.strokeStyle = '#8d5a2b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, -10); ctx.stroke();
      ctx.fillStyle = '#9aa0a6';
      ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(14, -4); ctx.lineTo(0, -2); ctx.closePath(); ctx.fill();
    } else if (tool === 'water') {
      // The watering can, in hand.
      ctx.fillStyle = '#4db6e8';
      roundRect(ctx, -12, -8, 22, 16, 5); ctx.fill();
      ctx.fillStyle = '#3a9bc4';
      ctx.fillRect(-2, -13, 10, 5);
      ctx.strokeStyle = '#3a9bc4'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(10, -2); ctx.lineTo(20, -10); ctx.stroke();
      ctx.fillStyle = '#7fd4f7';
      ellipse(ctx, 22, -11, 4, 3);
      ctx.strokeStyle = '#2f7ea8'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(-14, 0, 7, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
      // Droplets falling from the spout.
      ctx.fillStyle = '#7fd4f7';
      ellipse(ctx, 24, -2, 2.5, 4); ellipse(ctx, 27, 7, 2.5, 4); ellipse(ctx, 21, 14, 2, 3.5);
    } else if (tool === 'basket') {
      ctx.fillStyle = '#b5651d';
      ctx.beginPath(); ctx.moveTo(-12, -2); ctx.lineTo(12, -2); ctx.lineTo(8, 12); ctx.lineTo(-8, 12); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8d5a2b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -2, 9, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#e53935'; ellipse(ctx, -5, -6, 4, 4);
      ctx.fillStyle = '#ff8c2e'; ellipse(ctx, 4, -6, 4, 4);
    } else if (tool === 'shovel') {
      ctx.strokeStyle = '#8d5a2b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, -6); ctx.stroke();
      ctx.fillStyle = '#9aa0a6';
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.quadraticCurveTo(9, -6, 0, 2); ctx.quadraticCurveTo(-9, -6, 0, -14); ctx.fill();
    } else { // seed
      ctx.fillStyle = '#fff3e0';
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(10, 2); ctx.lineTo(6, 12); ctx.lineTo(-6, 12); ctx.lineTo(-10, 2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e65100'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#7cbf4d';
      ellipse(ctx, 0, 2, 5, 7);
    }
    ctx.restore();
  }

  drawTopBar(world, ui) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(43, 63, 35, 0.92)';
    roundRect(ctx, 8, 8, 1264, 52, 14); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe082';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('🌻 Sunpetal Garden', 24, 42);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px sans-serif';
    const season = SEASONS[world.season];
    const showDay = Math.min(world.day, TOTAL_DAYS);
    ctx.fillText(`${season.emoji} ${season.name} · Day ${showDay} of ${TOTAL_DAYS} (day ${dayInSeason(showDay)}/${DAYS_PER_SEASON})`, 300, 41);
    // Day-progress sun arc.
    const px = 640, py = 40;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py, 14, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#ffd21f';
    const a = Math.PI + (1 - ui.dayProgress) * Math.PI;
    ellipse(ctx, px + Math.cos(a) * 14, py - Math.sin(a) * 14, 5, 5);
    ctx.fillStyle = '#fff';
    ctx.font = '15px sans-serif';
    ctx.fillText('🪙 ' + world.coins + ' coins', 700, 41);
    ctx.fillText('🧺 ' + world.harvestTotal + ' harvested', 830, 41);
    ctx.fillText(`🎯 Goal ${GOAL_COINS} coins`, 990, 41);
    // Goal progress bar.
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, 990, 48, 150, 6, 3); ctx.fill();
    ctx.fillStyle = '#ffd21f';
    roundRect(ctx, 990, 48, 150 * Math.min(1, world.coins / GOAL_COINS), 6, 3); ctx.fill();
    ctx.fillStyle = world.muted ? '#9e9e9e' : '#fff';
    ctx.font = '15px sans-serif';
    ctx.fillText(world.muted ? '🔇 muted (M)' : '🔊 sound (M)', 1150, 41);
  }

  drawSidebar(world, ui, t) {
    const ctx = this.ctx;
    const S = LAYOUT.sidebar;
    ctx.fillStyle = 'rgba(255, 251, 240, 0.96)';
    roundRect(ctx, S.x, S.y, S.w, S.h, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(120, 90, 40, 0.35)'; ctx.lineWidth = 1.5;
    roundRect(ctx, S.x, S.y, S.w, S.h, 16); ctx.stroke();
    let y = S.y + 8;
    // --- Season calendar ---
    ctx.fillStyle = '#5d4037';
    ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText("📅 Season calendar", S.x + 12, y + 14);
    y += 26;
    const cellW = 20, cellH = 15, gapX = 3, gapY = 3;
    SEASONS.forEach((season, si) => {
      const colX = S.x + 12 + si * 88;
      ctx.fillStyle = '#5d4037';
      ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(season.name, colX + 40, y + 10);
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const dayNum = si * DAYS_PER_SEASON + d + 1;
        const cx = colX + (d % 4) * (cellW + gapX);
        const cy = y + 16 + Math.floor(d / 4) * (cellH + gapY);
        const isCurrent = dayNum === world.day;
        const isPast = dayNum < world.day;
        ctx.fillStyle = isCurrent ? '#ffd21f' : (isPast ? season.color : '#fff');
        roundRect(ctx, cx, cy, cellW, cellH, 3); ctx.fill();
        ctx.strokeStyle = isCurrent ? '#e65100' : 'rgba(93,64,55,0.4)';
        ctx.lineWidth = isCurrent ? 2 : 1;
        roundRect(ctx, cx, cy, cellW, cellH, 3); ctx.stroke();
        ctx.fillStyle = isPast ? '#fff' : '#5d4037';
        ctx.font = '10px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(String(d + 1), cx + cellW / 2, cy + 11);
      }
    });
    y += 16 + 2 * (cellH + gapY) + 14;
    // Festival marker.
    ctx.fillStyle = '#e65100';
    ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`🎪 Festival end of Day ${FESTIVAL_DAY}: ${FESTIVAL_HARVEST_TARGET}+ harvests = +${FESTIVAL_BONUS}🪙 bonus`, S.x + 12, y);
    y += 20;
    // --- Tools ---
    ctx.fillStyle = '#5d4037';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('🧰 Tools', S.x + 12, y);
    y += 8;
    const regions = Renderer.sidebarRegions();
    regions.toolButtons.forEach(({ tool, x, y: by, w, h }) => {
      const selected = ui.tool === tool;
      ctx.fillStyle = selected ? '#ffe082' : '#fff';
      roundRect(ctx, x, by, w, h, 8); ctx.fill();
      ctx.strokeStyle = selected ? '#e65100' : 'rgba(93,64,55,0.4)';
      ctx.lineWidth = selected ? 2.5 : 1;
      roundRect(ctx, x, by, w, h, 8); ctx.stroke();
      this.drawToolIcon(ctx, tool, x + w / 2, by + 20, 1);
      ctx.fillStyle = '#5d4037';
      ctx.font = '10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(TOOLS[tool].name, x + w / 2, by + 42);
      ctx.fillStyle = '#9e9e9e';
      ctx.fillText(TOOLS[tool].key, x + w / 2, by + 51);
    });
    y += 62;
    // --- Seed inventory ---
    ctx.fillStyle = '#5d4037';
    ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('🌱 Seeds — click a row to plant it', S.x + 12, y);
    y += 8;
    regions.seedRows.forEach(({ key, x, y: ry, w, h, buy }) => {
      const crop = CROPS[key];
      const selected = ui.tool === 'seed' && ui.selectedSeed === key;
      const inSeason = crop.season === world.season;
      ctx.fillStyle = selected ? '#e8f5e9' : (inSeason ? '#fffde7' : '#fff');
      roundRect(ctx, x, ry, w, h, 7); ctx.fill();
      ctx.strokeStyle = selected ? '#2e7d32' : 'rgba(93,64,55,0.25)';
      ctx.lineWidth = selected ? 2 : 1;
      roundRect(ctx, x, ry, w, h, 7); ctx.stroke();
      this.drawCrop(ctx, key, 3, x + 24, ry + 24, 0.55, t);
      ctx.fillStyle = '#5d4037';
      ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(crop.name + (inSeason ? ' ★ in season' : ''), x + 44, ry + 18);
      ctx.fillStyle = '#9e9e9e';
      ctx.font = '11px sans-serif';
      ctx.fillText(`${crop.days}d · sells ${crop.sell}🪙`, x + 200, ry + 18);
      ctx.fillStyle = '#2e7d32';
      ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'right';
      ctx.fillText('×' + (world.seeds[key] || 0), x + 292, ry + 19);
      // Buy button.
      const afford = world.coins >= crop.seedCost;
      ctx.fillStyle = afford ? '#2e7d32' : '#bdbdbd';
      roundRect(ctx, buy.x, buy.y, buy.w, buy.h, 5); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('+' + crop.seedCost + '🪙', buy.x + buy.w / 2, buy.y + 15);
    });
    y += CROP_ORDER.length * 30 + 10;
    // --- Harvest inventory ---
    ctx.fillStyle = '#5d4037';
    ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('🧺 Harvest basket', S.x + 12, y);
    ctx.fillStyle = '#9e9e9e';
    ctx.font = '12px sans-serif';
    ctx.fillText(`worth ${world.harvestValue()}🪙 — sell it!`, S.x + 150, y);
    y += 8;
    let hx = S.x + 12;
    CROP_ORDER.forEach((key) => {
      const crop = CROPS[key];
      this.drawCrop(ctx, key, 3, hx + 12, y + 26, 0.5, t);
      ctx.fillStyle = '#5d4037';
      ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('×' + world.harvest[key], hx + 12, y + 40);
      ctx.fillStyle = '#9e9e9e';
      ctx.font = '10px sans-serif';
      ctx.fillText(crop.name.slice(0, 5), hx + 12, y + 52);
      hx += 58;
    });
    y += 58;
    // --- Buttons ---
    const { sellButton, endDayButton } = regions;
    const hv = world.harvestValue();
    ctx.fillStyle = hv > 0 ? '#2e7d32' : '#bdbdbd';
    roundRect(ctx, sellButton.x, sellButton.y, sellButton.w, sellButton.h, 8); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`💰 Sell harvest (+${hv}🪙)`, sellButton.x + sellButton.w / 2, sellButton.y + 22);
    ctx.fillStyle = '#e65100';
    roundRect(ctx, endDayButton.x, endDayButton.y, endDayButton.w, endDayButton.h, 8); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText('🌙 End day (Space)', endDayButton.x + endDayButton.w / 2, endDayButton.y + 22);
    // Goal line.
    ctx.fillStyle = '#5d4037';
    ctx.font = '12px sans-serif'; ctx.textAlign = 'left';
    const left = Math.max(0, GOAL_COINS - world.coins);
    ctx.fillText(left > 0
      ? `Goal: ${GOAL_COINS} coins by end of Winter — ${left}🪙 to go!`
      : `🎉 Goal reached! Keep growing for a bigger final score.`, S.x + 12, endDayButton.y + 54);
  }

  drawBottomBar(world, ui) {
    const ctx = this.ctx;
    const B = LAYOUT.bottomBar;
    ctx.fillStyle = 'rgba(43, 63, 35, 0.85)';
    roundRect(ctx, B.x, B.y, B.w, B.h, 12); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '14px sans-serif'; ctx.textAlign = 'left';
    const hint = ui.screen === SCREEN_PLAY
      ? `${TOOLS[ui.tool].name}: ${TOOLS[ui.tool].hint}  ·  Keys: H hoe · W can · B basket · X shovel · 1–6 seeds · Space end day`
      : (ui.screen === SCREEN_OVER ? 'Press R or click to play again' : 'Press Enter to start');
    ctx.fillText(hint, B.x + 16, B.y + 22);
    if (world.log[0]) {
      ctx.fillStyle = '#ffe082';
      ctx.fillText(world.log[0], B.x + 16, B.y + 42);
    }
    if (world.rainToday && ui.screen === SCREEN_PLAY) {
      ctx.fillStyle = '#90caf9';
      ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'right';
      ctx.fillText('🌧️ Rain today — everything is watered!', B.x + B.w - 16, B.y + 22);
    }
  }

  drawParticles(ctx) {
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === 'drop') {
        ctx.fillStyle = `rgba(90, 170, 255, ${a})`;
        ellipse(ctx, p.x, p.y, 3, 5);
      } else if (p.kind === 'spark') {
        ctx.fillStyle = `rgba(255, 213, 79, ${a})`;
        ellipse(ctx, p.x, p.y, 4, 4);
      } else {
        ctx.fillStyle = `rgba(124, 191, 77, ${a})`;
        ellipse(ctx, p.x, p.y, 3, 3);
      }
    }
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      const a = Math.max(0, f.life / f.max);
      ctx.fillStyle = f.color;
      ctx.globalAlpha = a;
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(f.text, f.x, f.y);
      ctx.globalAlpha = 1;
    }
  }

  drawTitle(world, ui, t) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(30, 50, 25, 0.55)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.fillStyle = 'rgba(255, 251, 240, 0.97)';
    roundRect(ctx, 290, 130, 700, 520, 24); ctx.fill();
    ctx.strokeStyle = '#e65100'; ctx.lineWidth = 3;
    roundRect(ctx, 290, 130, 700, 520, 24); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#2e7d32';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText('🌻 Sunpetal Garden', 640, 215);
    ctx.fillStyle = '#5d4037';
    ctx.font = '20px sans-serif';
    ctx.fillText('Grow a garden through four seasons — plant, water, harvest,', 640, 258);
    ctx.fillText('sell your crops and reach 300 coins before Winter ends!', 640, 286);
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'left';
    const lines = [
      '🌱  1–6 pick a seed, click a tilled plot to plant it',
      '💧  W for the watering can — thirsty crops stop growing',
      '🧺  B for the basket — pick crops when they shine READY',
      '🪙  Sell your basket to buy more seeds and win the season',
      '🌧️  Rain waters everything · 🐌 snails nibble growth — shoo them!',
      '🎪  Harvest Festival bonus at the end of Autumn',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 360, 330 + i * 30));
    const pulse = 0.75 + Math.sin(t * 3) * 0.25;
    ctx.fillStyle = `rgba(230, 81, 0, ${pulse})`;
    ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('▶  Click or press Enter to start  ◀', 640, 560);
    ctx.fillStyle = '#9e9e9e';
    ctx.font = '13px sans-serif';
    ctx.fillText('An original game — art, names and music made for Sunpetal Garden', 640, 610);
  }

  drawOver(world, ui, t) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(30, 50, 25, 0.6)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.fillStyle = 'rgba(255, 251, 240, 0.97)';
    roundRect(ctx, 340, 170, 600, 440, 24); ctx.fill();
    ctx.strokeStyle = world.won ? '#2e7d32' : '#e65100'; ctx.lineWidth = 3;
    roundRect(ctx, 340, 170, 600, 440, 24); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = world.won ? '#2e7d32' : '#e65100';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(world.won ? '🏆 Harvest Champion!' : '🌾 Season Over', 640, 250);
    ctx.fillStyle = '#5d4037';
    ctx.font = '19px sans-serif';
    ctx.fillText(world.won
      ? `You grew ${GOAL_COINS}+ coins — the garden fed the whole village!`
      : `You finished with ${world.coins} coins — ${GOAL_COINS} was the goal.`, 640, 292);
    ctx.font = '17px sans-serif'; ctx.textAlign = 'left';
    const rows = [
      ['🪙 Final coins', String(world.coins)],
      ['🧺 Crops harvested', String(world.harvestTotal)],
      ['🌱 Seeds planted', String(world.stats.planted)],
      ['💧 Times watered', String(world.stats.watered)],
      ['🐌 Snails shooed', String(world.stats.snailsShooed)],
      ['🌿 Weeds cleared', String(world.stats.weedsCleared)],
      ['🎪 Festival bonus', world.festivalBonus ? `+${world.festivalBonus} coins` : 'not earned'],
    ];
    rows.forEach(([label, value], i) => {
      ctx.fillStyle = '#5d4037';
      ctx.fillText(label, 420, 336 + i * 32);
      ctx.fillStyle = '#2e7d32';
      ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'right';
      ctx.fillText(value, 860, 336 + i * 32);
      ctx.font = '17px sans-serif'; ctx.textAlign = 'left';
    });
    const pulse = 0.75 + Math.sin(t * 3) * 0.25;
    ctx.fillStyle = `rgba(230, 81, 0, ${pulse})`;
    ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('↻  Press R or click to play again', 640, 580);
  }

  drawCursor(world, ui) {
    if (!this.mouse.inside || ui.screen !== SCREEN_PLAY) return;
    const ctx = this.ctx;
    if (ui.tool === 'water') {
      this.drawToolIcon(ctx, 'water', this.mouse.x, this.mouse.y - 6, 1.6);
    } else if (ui.tool === 'seed') {
      ctx.save();
      ctx.globalAlpha = 0.9;
      this.drawCrop(ctx, ui.selectedSeed, 1, this.mouse.x, this.mouse.y, 0.9, this.time);
      ctx.restore();
    } else {
      this.drawToolIcon(ctx, ui.tool, this.mouse.x, this.mouse.y, 1.3);
    }
  }
}
