// Everything that happens to the web page itself: Grandma's verdicts, the
// stage classes that make the CSS progressively worse, popups, and the
// cursor glitter trail.

import { makeRuneSprites } from "./runes.js";

export const PRESSES_TO_CRACK = 30;

// The jagged, sideways shard the button becomes at the crack (percent coords).
const SHARD = [
  [0, 56], [5, 34], [16, 26], [27, 10], [41, 20], [55, 0], [68, 15], [81, 8], [93, 24], [100, 48],
  [95, 68], [84, 86], [70, 80], [56, 100], [42, 88], [28, 94], [15, 82], [6, 74],
];
// A few inner facet lines so it reads as cut crystal.
const FACETS = [
  [[16, 26], [30, 55]], [[30, 55], [55, 0]], [[30, 55], [42, 88]], [[30, 55], [5, 34]],
  [[55, 0], [70, 52]], [[70, 52], [93, 24]], [[70, 52], [84, 86]], [[70, 52], [56, 100]], [[30, 55], [70, 52]],
];

export const VERDICTS = [
  "Lovely, dear.",
  "Careful now.",
  "That was a gift.",
  "Put it DOWN.",
  "I'm calling your mother.",
  "Out of the will.",
];

const BUTTON_LABELS = ["Shake", "Shake", "SHAKE", "SHAKE!", "SHAKE!!!", "SHAKE!!!!!"];

const GRANDMA_LINES = [
  "That globe was a gift from your great-aunt Mildred.",
  "I can hear you shaking it from the kitchen.",
  "Put it DOWN, sweetheart.",
  "Do you know what glitter does to a shag carpet?",
  "I'm not mad. I'm disappointed.",
  "I'm writing this down.",
  "That's coming out of your inheritance.",
  "Your cousin never shakes the globe.",
  "This is why we can't have nice things.",
  "I've had that globe since 1974.",
];

const AFTER_CRACK_LINES = [
  "I'll be in the car.",
  "The carpet is a different color now.",
  "Mildred is rolling in her grave.",
  "I'm updating the will. Again.",
  "There's glitter in the fruitcake.",
  "Get the Shop-Vac. Get TWO Shop-Vacs.",
];

const TRAIL_COLORS = ["#6e4a2a", "#8b5a2b", "#d9c21b", "#a6d10f", "#b5e61d"];

const $ = (id) => document.getElementById(id);

export class Page {
  constructor() {
    this.stage = 0;
    this.popupCount = 0;
    this.trailOn = false;
    this.lastTrail = 0;

    window.addEventListener("pointermove", (e) => this.trail(e));
  }

  // Called after every press with the new press count.
  update(presses, cracked, overflow) {
    const stage = cracked ? 6 : Math.min(5, Math.floor(presses / 5));
    const body = document.body;
    for (let i = 0; i <= 5; i++) body.classList.toggle(`stage-${i}`, i === Math.min(stage, 5));
    body.classList.toggle("cracked", cracked);
    this.stage = stage;

    $("verdict-text").textContent = VERDICTS[Math.min(stage, 5)];
    $("meter-fill").style.width = `${Math.min(100, (presses / PRESSES_TO_CRACK) * 100)}%`;
    if (cracked) {
      if (!this.crystal) this.makeCrystal();
      this.crystal.kick();
    } else {
      $("shake").textContent = BUTTON_LABELS[Math.min(stage, 5)];
    }

    this.trailOn = stage >= 1;

    // Popups start at "Put it DOWN" and multiply.
    if (stage >= 3) {
      const count = cracked ? 1 + Math.min(3, Math.floor(overflow / 5)) : stage - 2;
      for (let i = 0; i < count; i++) if (Math.random() < 0.7) this.popup(cracked);
    }
  }

  // At the crack the button becomes a translucent purple-black crystal shard
  // with red runes swirling inside it. No text; it fades in with a glow.
  makeCrystal() {
    const btn = $("shake");
    btn.classList.add("crystal");
    btn.setAttribute("aria-label", "Shake");
    const poly = SHARD.map(([x, y]) => `${x}% ${y}%`).join(", ");
    const pts = SHARD.map(([x, y]) => `${x},${y}`).join(" ");
    const lines = FACETS.map(([[x1, y1], [x2, y2]]) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`).join("");
    btn.innerHTML = `
      <span class="crystal-body" style="clip-path: polygon(${poly})"><canvas></canvas></span>
      <svg class="crystal-edges" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <g class="facets">${lines}</g><polygon points="${pts}"/>
      </svg>`;
    this.crystal = new RuneSwirl(btn.querySelector("canvas"));
  }

  popup(cracked) {
    const layer = $("popups");
    // Oldest popups get cleared so the page never locks up.
    while (layer.children.length >= 6) layer.firstElementChild.remove();

    const lines = cracked && Math.random() < 0.6 ? AFTER_CRACK_LINES : GRANDMA_LINES;
    const el = document.createElement("div");
    el.className = "popup";
    el.innerHTML = `<div class="popup-bar"><span>Message from Grandma</span><button aria-label="Close">x</button></div><div class="popup-body"></div>`;
    el.querySelector(".popup-body").textContent = lines[(Math.random() * lines.length) | 0];
    el.querySelector("button").addEventListener("click", () => el.remove());

    // Keep clear of the SHAKE button at the bottom center.
    const w = Math.min(250, window.innerWidth * 0.6);
    const maxX = window.innerWidth - w - 10;
    const maxY = window.innerHeight - 220;
    // Favor the left and right edges so the globe stays mostly visible.
    const side = Math.random() < 0.5 ? 0 : 1;
    const band = Math.max(0, Math.min(maxX - 10, window.innerWidth * 0.3 - w * 0.5));
    const x = side === 0 ? 10 + Math.random() * band : maxX - Math.random() * band;
    el.style.left = `${Math.max(10, x)}px`;
    el.style.top = `${60 + Math.random() * Math.max(0, maxY - 60)}px`;
    layer.appendChild(el);
    this.popupCount++;
  }

  trail(e) {
    if (!this.trailOn) return;
    const now = performance.now();
    if (now - this.lastTrail < 30) return;
    this.lastTrail = now;
    const n = this.stage >= 4 ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const s = document.createElement("div");
      s.className = "trail";
      s.style.left = `${e.clientX + (Math.random() - 0.5) * 14}px`;
      s.style.top = `${e.clientY + (Math.random() - 0.5) * 14}px`;
      s.style.background = TRAIL_COLORS[(Math.random() * TRAIL_COLORS.length) | 0];
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 950);
    }
  }
}

// Red runes orbiting inside the crystal on a flattened ellipse, nearer ones
// bigger and brighter. Each press spins them faster for a moment.
class RuneSwirl {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.sprites = makeRuneSprites(44);
    this.boost = 0;
    this.runes = Array.from({ length: 16 }, () => ({
      a: Math.random() * Math.PI * 2,
      r: 0.35 + Math.random() * 0.65,
      speed: (0.5 + Math.random() * 0.7) * (Math.random() < 0.85 ? 1 : -1),
      sprite: this.sprites[(Math.random() * this.sprites.length) | 0],
      rot: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 2,
    }));
    this.last = performance.now();
    const loop = (now) => {
      this.frame(Math.min(0.05, (now - this.last) / 1000));
      this.last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  kick() { this.boost = Math.min(6, this.boost + 2.5); }

  frame(dt) {
    const { canvas, ctx } = this;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    this.boost *= Math.exp(-dt * 1.5);
    const cx = w / 2, cy = h / 2;
    for (const r of this.runes) {
      r.a += r.speed * (1 + this.boost) * dt;
      r.rot += r.spin * (1 + this.boost) * dt;
      const depth = (Math.sin(r.a) + 1) / 2;          // 0 = far, 1 = near
      const x = cx + Math.cos(r.a) * r.r * w * 0.42;
      const y = cy + Math.sin(r.a) * r.r * h * 0.3;
      const size = h * (0.32 + 0.3 * depth);
      ctx.globalAlpha = 0.3 + 0.7 * depth;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(r.rot);
      ctx.drawImage(r.sprite, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
}
