// Jingle Bells, synthesized live with the Web Audio API. No sound files.
//
// The song is laid out on a grid of sixteenth-note "ticks". A small scheduler
// looks a little ahead of the audio clock and queues whatever falls in that
// window. Because tempo and every "badness" knob are read at schedule time,
// raising the chaos level changes the music on the very next note.

const FINALE_LINE = "content/audio/finale_line.mp3";  // "Merry Christmas, ya filthy animal!"

const TICKS_PER_BEAT = 4;
const TICKS_PER_BAR = 16;

// Chorus melody as [midi note, length in beats]. G major.
const G4 = 67, A4 = 69, B4 = 71, C5 = 72, D5 = 74;
const LINE_A = [
  [B4, 1], [B4, 1], [B4, 2],
  [B4, 1], [B4, 1], [B4, 2],
  [B4, 1], [D5, 1], [G4, 1.5], [A4, 0.5],
  [B4, 4],
];
const MELODY = [
  ...LINE_A,
  [C5, 1], [C5, 1], [C5, 1.5], [C5, 0.5],
  [C5, 1], [B4, 1], [B4, 1], [B4, 0.5], [B4, 0.5],
  [B4, 1], [A4, 1], [A4, 1], [B4, 1],
  [A4, 2], [D5, 2],
  ...LINE_A,
  [C5, 1], [C5, 1], [C5, 1.5], [C5, 0.5],
  [C5, 1], [B4, 1], [B4, 1], [B4, 0.5], [B4, 0.5],
  [D5, 1], [D5, 1], [C5, 1], [A4, 1],
  [G4, 4],
];
// One bass root per bar (G2 = 43, C3 = 48, D3 = 50).
const BASS = [43, 43, 43, 43, 48, 43, 50, 50, 43, 43, 43, 43, 48, 43, 50, 43];

// Turn the melody into a tick -> [note, ticks] lookup.
const melodyAt = new Map();
let songTicks = 0;
for (const [note, beats] of MELODY) {
  melodyAt.set(songTicks, [note, beats * TICKS_PER_BEAT]);
  songTicks += beats * TICKS_PER_BEAT;
}

const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Carol {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.level = 0;      // 0..30 before the crack
    this.overflow = 0;   // presses after the crack (endless escalation)
    this.cracked = false;
  }

  // Browsers only allow audio after a user gesture, so main.js calls this
  // from the first SHAKE press.
  start() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.22;
    this.master.connect(this.ctx.destination);
    // The voice line gets its own channel at full volume; the music sits low.
    this.voiceGain = this.ctx.createGain();
    this.voiceGain.gain.value = this.muted ? 0 : 1;
    this.voiceGain.connect(this.ctx.destination);
    // Load the finale line now so it's ready long before press 40.
    this.finaleLine = fetch(FINALE_LINE)
      .then((r) => r.arrayBuffer())
      .then((b) => this.ctx.decodeAudioData(b))
      .catch(() => null);

    // One reusable second of white noise for the sleigh bells.
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.tick = 0;
    this.nextTime = this.ctx.currentTime + 0.05;
    this.timer = setInterval(() => this.schedule(), 25);
  }

  // The finale: the music stops dead under one low boom, then silence.
  end() {
    if (!this.ctx) return;
    clearInterval(this.timer);
    const ctx = this.ctx, now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 2.5);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.6, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 3);
    osc.connect(env).connect(this.master);
    osc.start(now);
    osc.stop(now + 3.1);

    // The demon's farewell, a beat after the crystal breaks.
    this.finaleLine.then((buf) => {
      if (!buf) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.voiceGain);
      src.start(Math.max(ctx.currentTime, now + 0.25));
    });
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.22, this.ctx.currentTime, 0.05);
    if (this.voiceGain) this.voiceGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.05);
  }

  // Rank 0..5 from the level, 6 once cracked.
  get rank() {
    return this.cracked ? 6 : Math.min(5, Math.floor(this.level / 5));
  }

  get bpm() {
    const base = 104 + this.level * 6;                 // 104 -> 284
    return Math.min(400, base + this.overflow * 4);    // keeps creeping after the crack
  }

  schedule() {
    const ctx = this.ctx;
    while (this.nextTime < ctx.currentTime + 0.12) {
      this.playTick(this.tick % songTicks, this.nextTime);
      // Past "Put it DOWN" the timing gets sloppy.
      const slop = this.rank >= 4 ? (Math.random() - 0.5) * 0.012 * (this.rank - 3) : 0;
      this.nextTime += 60 / this.bpm / TICKS_PER_BEAT + slop;
      this.tick++;
    }
  }

  playTick(t, when) {
    const rank = this.rank;
    const tickLen = 60 / this.bpm / TICKS_PER_BEAT;

    const mel = melodyAt.get(t);
    if (mel) {
      const [note, ticks] = mel;
      const dur = ticks * tickLen;
      // Music box -> chiptune -> buzzsaw.
      const wave = rank <= 1 ? "triangle" : rank <= 3 ? "square" : "sawtooth";
      this.voice(midiToHz(note), when, dur, wave, rank <= 1 ? 0.5 : 0.28, rank * 9 + this.overflow * 2);
      // From rank 4, a sour harmony a tritone up joins in.
      if (rank >= 4) this.voice(midiToHz(note + 6), when, dur, "square", 0.08 + 0.02 * (rank - 4), 25);
    }

    // Bass on beats 1 and 3.
    if (t % 8 === 0) {
      const bar = Math.floor(t / TICKS_PER_BAR) % BASS.length;
      const root = BASS[bar] + (t % TICKS_PER_BAR === 8 ? 7 : 0); // root, then fifth
      this.voice(midiToHz(root), when, tickLen * 6, rank >= 2 ? "square" : "sine", rank >= 2 ? 0.2 : 0.3, 0);
    }

    // Sleigh bells pile up with each verdict.
    const every = [4, 4, 2, 2, 1, 1, 1][rank];
    if (t % every === 0) this.bell(when, 0.12 + rank * 0.03);
    if (rank >= 3 && Math.random() < 0.25 + rank * 0.05) this.bell(when + tickLen * 0.5, 0.1);
    if (this.cracked) {
      const extra = Math.min(6, 1 + Math.floor(this.overflow / 4));
      for (let i = 0; i < extra; i++) if (Math.random() < 0.5) this.bell(when + Math.random() * tickLen, 0.08);
    }
  }

  voice(freq, when, dur, wave, gain, wobbleCents) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.value = freq;

    // Vibrato that grows into seasickness.
    if (wobbleCents > 0) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = 5 + wobbleCents / 20;
      depth.gain.value = wobbleCents;
      lfo.connect(depth).connect(osc.detune);
      lfo.start(when);
      lfo.stop(when + dur + 0.1);
    }

    const env = ctx.createGain();
    env.gain.setValueAtTime(0, when);
    env.gain.linearRampToValueAtTime(gain, when + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, when + Math.max(0.08, dur * 0.95));
    osc.connect(env).connect(this.master);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  bell(when, gain) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 7000 + Math.random() * 3000;
    band.Q.value = 2;
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, when);
    env.gain.exponentialRampToValueAtTime(0.001, when + 0.09);
    src.connect(band).connect(env).connect(this.master);
    src.start(when, Math.random() * 0.8, 0.1);
  }
}
