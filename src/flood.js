// The glitter that escapes after the crack and buries the website.
//
// A full-screen 2D canvas sits above the page. Falling grains are simulated
// individually; when one lands it's painted permanently onto an offscreen
// "pile" canvas and that column's height goes up. Drawing the pile is then a
// single drawImage per frame, no matter how much glitter has landed.

import { makeRuneSprites } from "./runes.js";

const RUNE_SHARE = 0.03;  // fraction of flood grains that are red runes
const RUNE_PX = 48;  // sprite size, including the glow around the glyph

const COLORS = ["#6e4a2a", "#8b5a2b", "#d9c21b", "#c9b037", "#a6d10f", "#b5e61d", "#f2eee0"];
const COL_W = 3;          // pixel width of a pile column
const MAX_GRAINS = 6000;  // cap on grains in the air at once

export class Flood {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.active = false;
    this.rate = 0;        // grains per second
    this.grains = [];
    this.spawnDebt = 0;
    this.runes = makeRuneSprites(RUNE_PX);
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = this.w * dpr;
    this.canvas.height = this.h * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Keep whatever pile exists, stretched to the new size.
    const old = this.pile;
    this.pile = document.createElement("canvas");
    this.pile.width = this.w;
    this.pile.height = this.h;
    this.pctx = this.pile.getContext("2d");
    if (old) this.pctx.drawImage(old, 0, 0, this.w, this.h);
    const cols = Math.ceil(this.w / COL_W);
    const oldHeights = this.heights;
    this.heights = new Float32Array(cols);
    if (oldHeights) for (let i = 0; i < cols; i++) this.heights[i] = oldHeights[Math.floor(i * oldHeights.length / cols)] || 0;
  }

  // A big burst at the moment of the crack, then a steady pour.
  burst(x, y) {
    this.active = true;
    this.rate = Math.max(this.rate, 900);
    for (let i = 0; i < 900; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 150 + Math.random() * 650;
      this.spawn(x, y, Math.cos(a) * s, Math.sin(a) * s - 200);
    }
  }

  // Every press after the crack pours harder (capped so phones survive).
  intensify() {
    this.rate = Math.min(4500, this.rate + 250);
    for (let i = 0; i < 120; i++) this.spawn(Math.random() * this.w, -10, (Math.random() - 0.5) * 80, Math.random() * 120);
  }

  spawn(x, y, vx, vy) {
    if (this.grains.length >= MAX_GRAINS) return;
    const g = { x, y, vx, vy, c: COLORS[(Math.random() * COLORS.length) | 0], s: 1.5 + Math.random() * 2.5 };
    if (Math.random() < RUNE_SHARE) {
      // A rune: bigger, tumbling, and it drifts down a little slower.
      g.rune = this.runes[(Math.random() * this.runes.length) | 0];
      g.scale = 0.7 + Math.random() * 0.6;
      g.rot = Math.random() * Math.PI * 2;
      g.spin = (Math.random() - 0.5) * 8;
    }
    this.grains.push(g);
  }

  update(dt) {
    if (!this.active) return;
    const { ctx, w, h } = this;

    this.spawnDebt += this.rate * dt;
    while (this.spawnDebt >= 1) {
      this.spawnDebt--;
      this.spawn(Math.random() * w, -8, (Math.random() - 0.5) * 60, 40 + Math.random() * 120);
    }

    const g = 900;
    const maxPile = h * 0.92;
    const alive = [];
    for (const p of this.grains) {
      p.vy += (p.rune ? g * 0.55 : g) * dt;
      if (p.rune) p.rot += p.spin * dt;
      p.vx *= 0.995;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < 0 || p.x >= w) { p.vx *= -0.5; p.x = Math.max(0, Math.min(w - 1, p.x)); }
      const col = Math.min(this.heights.length - 1, Math.max(0, (p.x / COL_W) | 0));
      const ground = h - this.heights[col];
      if (p.y >= ground && p.vy > 0) {
        this.land(col, p);
      } else {
        alive.push(p);
      }
    }
    this.grains = alive;

    // Draw: pile first, then the grains still in the air.
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.pile, 0, 0);
    for (const p of this.grains) {
      if (p.rune) {
        drawRune(ctx, p);
      } else {
        ctx.fillStyle = p.c;
        ctx.fillRect(p.x, p.y, p.s, p.s);
      }
    }

    // Twinkle a few random specks on the pile so it reads as glitter.
    for (let i = 0; i < 40; i++) {
      const col = (Math.random() * this.heights.length) | 0;
      const ph = this.heights[col];
      if (ph < 2) continue;
      ctx.fillStyle = "rgba(255,255,240,0.9)";
      ctx.fillRect(col * COL_W, h - Math.random() * ph, 2, 2);
    }
    this.maxPile = maxPile;
  }

  land(col, p) {
    // Let grains slide off steep spots so the pile spreads like a dune.
    const hts = this.heights;
    for (let k = 0; k < 3; k++) {
      const l = col > 0 ? hts[col - 1] : Infinity;
      const r = col < hts.length - 1 ? hts[col + 1] : Infinity;
      if (hts[col] - Math.min(l, r) > 3) col = l < r ? col - 1 : col + 1;
      else break;
    }
    if (p.rune) {
      // Half-buried where it lands, and it raises the pile under its width.
      const y = this.h - hts[col];
      drawRune(this.pctx, { ...p, x: col * COL_W, y });
      const half = Math.ceil((RUNE_PX * p.scale * 0.35) / COL_W);
      for (let i = Math.max(0, col - half); i <= Math.min(hts.length - 1, col + half); i++) {
        if (hts[i] < this.h * 0.92) hts[i] += 2.5;
      }
      return;
    }
    if (hts[col] < this.h * 0.92) hts[col] += p.s * 1.4;
    const y = this.h - hts[col];
    this.pctx.fillStyle = p.c;
    this.pctx.fillRect(col * COL_W, y, COL_W, p.s);
  }

  // Average pile height as a 0..1 fraction of the screen.
  get level() {
    if (!this.heights) return 0;
    let sum = 0;
    for (const v of this.heights) sum += v;
    return sum / this.heights.length / this.h;
  }
}

function drawRune(ctx, p) {
  const size = RUNE_PX * p.scale;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.drawImage(p.rune, -size / 2, -size / 2, size, size);
  ctx.restore();
}
