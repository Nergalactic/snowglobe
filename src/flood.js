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

  // The finale: wipe every grain and rune off the page, then play the
  // crystal breaking. Shards fly out from the button; its runes rise and
  // shrink into `target` (the maw of the final panorama).
  finale(rect, target) {
    this.active = false;
    this.grains = [];
    this.pctx.clearRect(0, 0, this.w, this.h);
    this.heights.fill(0);

    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const shards = Array.from({ length: 28 }, () => {
      const a = Math.random() * Math.PI * 2;
      const sp = 150 + Math.random() * 450;
      return {
        x: cx + (Math.random() - 0.5) * rect.width * 0.8,
        y: cy + (Math.random() - 0.5) * rect.height * 0.5,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 200,
        rot: Math.random() * 6, spin: (Math.random() - 0.5) * 10,
        size: 8 + Math.random() * 22,
        pts: [[0, -1], [0.6 + Math.random() * 0.5, 0.4], [-0.5 - Math.random() * 0.4, 0.7]],
      };
    });
    const runes = Array.from({ length: 16 }, (_, i) => ({
      x0: cx + (Math.random() - 0.5) * rect.width * 0.8,
      y0: cy + (Math.random() - 0.5) * rect.height * 0.5,
      delay: Math.random() * 0.6,
      dur: 2.6 + Math.random() * 1.4,
      sway: (Math.random() - 0.5) * 160,
      rot: Math.random() * 6,
      spin: (Math.random() - 0.5) * 3,
      sprite: this.runes[i % this.runes.length],
    }));

    const ctx = this.ctx;
    const start = performance.now();
    const step = (now) => {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, this.w, this.h);
      let alive = false;

      for (const s of shards) {
        const life = 1 - t / 1.6;
        if (life <= 0) continue;
        alive = true;
        s.vy += 900 * (1 / 60);
        s.x += s.vx / 60; s.y += s.vy / 60; s.rot += s.spin / 60;
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.globalAlpha = life;
        ctx.beginPath();
        s.pts.forEach(([px, py], i) => (i ? ctx.lineTo(px * s.size, py * s.size) : ctx.moveTo(px * s.size, py * s.size)));
        ctx.closePath();
        ctx.fillStyle = "rgba(60, 20, 100, 0.75)";
        ctx.fill();
        ctx.strokeStyle = "rgba(214, 170, 255, 0.9)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      for (const r of runes) {
        const k = (t - r.delay) / r.dur;
        if (k >= 1) continue;
        alive = true;
        if (k < 0) continue;
        const e = k * k * (3 - 2 * k);                  // ease in-out
        const x = r.x0 + (target.x - r.x0) * e + Math.sin(k * Math.PI) * r.sway;
        const y = r.y0 + (target.y - r.y0) * e;
        const size = RUNE_PX * 1.4 * (1 - 0.8 * e);
        ctx.globalAlpha = Math.min(1, (1 - k) * 2.5);
        drawRune(ctx, { rune: r.sprite, x, y, rot: r.rot + r.spin * t, scale: size / RUNE_PX });
      }
      ctx.globalAlpha = 1;
      if (alive) requestAnimationFrame(step);
      else ctx.clearRect(0, 0, this.w, this.h);
    };
    requestAnimationFrame(step);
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
