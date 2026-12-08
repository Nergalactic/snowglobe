// Grandma's curse: eight made-up glyphs that pour out of the globe once it
// cracks. Each one is built from curves, hooks, circles and dots, with no
// straight-line "Germanic" shapes, so none of them can be mistaken for a real
// runic alphabet or any real symbol.
//
// Glyphs are drawn in a 0..1 box (y down) as a list of strokes. Then they're
// rendered once into small glowing sprites that flood.js stamps around.

const TAU = Math.PI * 2;

// Each glyph is a function that draws into ctx, already scaled to the unit box.
export const GLYPHS = [
  // 0. Pierced ring: a circle with a stem through its top, dot above
  (g) => { circle(g, 0.5, 0.58, 0.22); line(g, 0.5, 0.22, 0.5, 0.92); dot(g, 0.5, 0.1); },
  // 1. Crescent holding two seeds
  (g) => { arc(g, 0.5, 0.5, 0.36, 0.35 * Math.PI, 1.65 * Math.PI); dot(g, 0.58, 0.42); dot(g, 0.58, 0.62); },
  // 2. Hook ending in a small eye
  (g) => { arc(g, 0.42, 0.36, 0.22, Math.PI, 2.35 * Math.PI); line(g, 0.6, 0.48, 0.38, 0.8); circle(g, 0.33, 0.85, 0.07); },
  // 3. Double rainbow on a stem
  (g) => { arc(g, 0.5, 0.52, 0.34, Math.PI, TAU); arc(g, 0.5, 0.52, 0.2, Math.PI, TAU); line(g, 0.5, 0.52, 0.5, 0.92); },
  // 4. Watching eye over a bar
  (g) => {
    g.beginPath();
    g.moveTo(0.12, 0.45);
    g.quadraticCurveTo(0.5, 0.1, 0.88, 0.45);
    g.quadraticCurveTo(0.5, 0.8, 0.12, 0.45);
    g.stroke();
    dot(g, 0.5, 0.45);
    line(g, 0.3, 0.86, 0.7, 0.86);
  },
  // 5. Wave over three drops
  (g) => {
    g.beginPath();
    g.moveTo(0.12, 0.42);
    g.bezierCurveTo(0.3, 0.15, 0.45, 0.7, 0.62, 0.38);
    g.bezierCurveTo(0.7, 0.22, 0.82, 0.3, 0.88, 0.42);
    g.stroke();
    dot(g, 0.3, 0.72); dot(g, 0.5, 0.8); dot(g, 0.7, 0.72);
  },
  // 6. Shepherd's crook with a ring at its foot
  (g) => { arc(g, 0.58, 0.28, 0.16, Math.PI, 2.2 * Math.PI); line(g, 0.42, 0.28, 0.42, 0.74); circle(g, 0.42, 0.84, 0.09); },
  // 7. Snail: a single inward spiral
  (g) => {
    g.beginPath();
    for (let a = 0; a <= 2.6 * Math.PI; a += 0.08) {
      const r = 0.36 * (1 - a / (3 * Math.PI));
      const x = 0.5 + Math.cos(a) * r, y = 0.5 + Math.sin(a) * r;
      if (a === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  },
];

function line(g, x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
function arc(g, x, y, r, a0, a1) { g.beginPath(); g.arc(x, y, r, a0, a1); g.stroke(); }
function dot(g, x, y) { g.beginPath(); g.arc(x, y, 0.055, 0, TAU); g.fill(); }

export const RUNE_RED = "#e01b1b";

// Render every glyph into a glowing sprite `px` pixels square. The glyph
// only fills the middle of the sprite so the glow has room to spread.
export function makeRuneSprites(px = 28) {
  return GLYPHS.map((draw) => {
    const c = document.createElement("canvas");
    c.width = c.height = px;
    const g = c.getContext("2d");
    const pad = px * 0.27;
    g.translate(pad, pad);
    g.scale(px - pad * 2, px - pad * 2);
    g.lineCap = "round";
    g.lineJoin = "round";
    // Two soft halo passes, then the red stroke, then a hot core.
    g.strokeStyle = g.fillStyle = RUNE_RED;
    g.shadowColor = "rgba(255, 30, 10, 1)";
    g.lineWidth = 0.12;
    g.shadowBlur = px * 0.3;
    draw(g);
    g.shadowBlur = px * 0.15;
    draw(g);
    g.shadowBlur = 0;
    g.lineWidth = 0.1;
    draw(g);
    g.strokeStyle = g.fillStyle = "#ffc2a8";
    g.lineWidth = 0.035;
    draw(g);
    return c;
  });
}
