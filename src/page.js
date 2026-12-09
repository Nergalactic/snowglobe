// Everything that happens to the web page itself: Grandma's verdicts, the
// stage classes that make the CSS progressively worse, popups, and the
// cursor glitter trail.

import { Crystal } from "./crystal.js";

export const PRESSES_TO_CRACK = 30;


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

  // At the crack the button becomes a 3D crystal shard (crystal.js) with red
  // runes drifting inside it. No text; it fades in with a glow.
  makeCrystal() {
    const btn = $("shake");
    btn.classList.add("crystal");
    btn.setAttribute("aria-label", "Shake");
    btn.innerHTML = '<canvas class="crystal-canvas"></canvas>';
    this.crystal = new Crystal(btn.querySelector("canvas"));
    if (window.matchMedia("(pointer: coarse)").matches) {
      document.querySelector("#crystal-hint span").textContent = "Keep tapping to break the crystal";
    }
  }

  // Clear the page for the finale: only the panorama is left.
  finale() {
    this.trailOn = false;
    if (this.crystal) this.crystal.stop();
    document.body.classList.add("finale");
    $("popups").innerHTML = "";
    for (const t of document.querySelectorAll(".trail")) t.remove();
    // A single flash as the crystal breaks.
    const flash = document.createElement("div");
    flash.id = "flash";
    document.body.appendChild(flash);
    setTimeout(() => flash.remove(), 1400);
  }

  // Closed caption for the finale voice, for anyone playing with the sound
  // off. Shown every time (a page can't tell if the laptop is muted), and it
  // stays up over the final panorama.
  showCaption() {
    const el = $("caption");
    el.textContent = "Merry Christmas, ya filthy animal!";
    el.classList.add("show");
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
    const w = window.innerWidth <= 600 ? 260 : 340;   // matches .popup width in style.css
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

