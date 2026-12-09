// Jingle Bells, synthesized live with the Web Audio API. No sound files.
//
// The song is laid out on a grid of sixteenth-note "ticks". A small scheduler
// looks a little ahead of the audio clock and queues whatever falls in that
// window. Because tempo and every "badness" knob are read at schedule time,
// raising the chaos level changes the music on the very next note.

const FINALE_LINE = "content/audio/finale_line.mp3";  // "Merry Christmas, ya filthy animal!"
export const VOICE_DELAY_MS = 250;   // gap between the crystal breaking and the voice (the caption uses it too)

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

// Partials of a small jingle bell: [frequency ratio, loudness]. The ratios
// are inharmonic on purpose.
const BELL_PARTIALS = [[1, 1], [2.32, 0.6], [4.25, 0.35], [6.63, 0.2]];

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
    // The finale voice plays through a plain <audio> element instead of the
    // synth graph, so it doesn't depend on the music's audio context. It's
    // preloaded here, on the first press, so it's ready long before press 40.
    this.voiceLine = new Audio(FINALE_LINE);
    this.voiceLine.preload = "auto";
    this.voiceLine.load();

    // One reusable second of white noise for the sleigh bells.
    const len = this.ctx.sampleRate;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // Bells get their own channel, louder than the synth so they cut through.
    this.bellBus = this.ctx.createGain();
    this.bellBus.gain.value = 4;
    this.bellBus.connect(this.master);

    this.buildWeirdBus();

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
    setTimeout(() => {
      this.voiceLine.muted = this.muted;
      this.voiceLine.currentTime = 0;
      this.voiceLine.play().catch((err) => console.warn("[snowglobe] finale voice could not play:", err));
    }, VOICE_DELAY_MS);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.22, this.ctx.currentTime, 0.05);
    if (this.voiceLine) this.voiceLine.muted = muted;
  }

  // Rank 0..5 from the level, 6 once cracked.
  get rank() {
    return this.cracked ? 6 : Math.min(5, Math.floor(this.level / 5));
  }

  get bpm() {
    const base = 104 + this.level * 6;                 // 104 -> 284
    const bpm = Math.min(400, base + this.overflow * 4);  // keeps creeping after the crack
    if (!this.cracked || !this.ctx) return bpm;
    // After the crack the tempo warps like a stretched tape: it drifts, and
    // every few seconds it sags almost to a stop before lurching back.
    const t = this.ctx.currentTime;
    const drift = 1 + 0.3 * Math.sin(t * 0.9) + 0.15 * Math.sin(t * 2.3);
    const sag = Math.sin(t * 0.45) > 0.85 ? 0.3 : 1;
    return Math.max(50, bpm * 0.75 * drift * sag);
  }

  // Everything that plays after the crack goes through this chain:
  // bit-crush distortion -> a resonant filter that sweeps up and down ->
  // half dry, half ring-modulated (that metallic, robotic warble) -> a
  // warbling feedback echo. It's built at the start but stays silent
  // until notes are routed into it.
  buildWeirdBus() {
    const ctx = this.ctx;
    this.weird = ctx.createGain();
    this.weird.gain.value = 0.35;   // the fuzz adds a lot of loudness, so it goes in quieter

    const crush = ctx.createWaveShaper();
    const n = 1024, steps = 6, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.round(Math.tanh(x * 2.5) * steps) / steps;  // fuzz, then chunky steps
    }
    crush.curve = curve;

    const sweep = ctx.createBiquadFilter();
    sweep.type = "lowpass";
    sweep.frequency.value = 1400;
    sweep.Q.value = 12;
    const sweepLfo = ctx.createOscillator();
    const sweepDepth = ctx.createGain();
    sweepLfo.frequency.value = 0.35;
    sweepDepth.gain.value = 1200;
    sweepLfo.connect(sweepDepth).connect(sweep.frequency);
    sweepLfo.start();

    const dry = ctx.createGain();
    dry.gain.value = 0.3;
    const ring = ctx.createGain();
    ring.gain.value = 0;                       // the oscillator below does all the work
    this.ringOsc = ctx.createOscillator();
    this.ringOsc.type = "sine";
    this.ringOsc.frequency.value = 80;
    this.ringOsc.connect(ring.gain);
    this.ringOsc.start();
    const ringOut = ctx.createGain();
    ringOut.gain.value = 0.5;

    const mix = ctx.createGain();
    this.weird.connect(crush).connect(sweep);
    sweep.connect(dry).connect(mix);
    sweep.connect(ring).connect(ringOut).connect(mix);

    // Echo whose delay time wobbles, so every repeat bends in pitch.
    const delay = ctx.createDelay(1.5);
    delay.delayTime.value = 0.31;
    const delayLfo = ctx.createOscillator();
    const delayDepth = ctx.createGain();
    delayLfo.frequency.value = 0.22;
    delayDepth.gain.value = 0.025;
    delayLfo.connect(delayDepth).connect(delay.delayTime);
    delayLfo.start();
    const feedback = ctx.createGain();
    feedback.gain.value = 0.5;
    const echoOut = ctx.createGain();
    echoOut.gain.value = 0.6;
    mix.connect(delay);
    delay.connect(feedback).connect(delay);
    delay.connect(echoOut).connect(this.master);
    mix.connect(this.master);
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

    // Retune the ring modulator now and then so the warble keeps changing.
    if (this.cracked && t % TICKS_PER_BAR === 0) {
      this.ringOsc.frequency.setTargetAtTime(30 + Math.random() * 300, when, 0.3);
    }

    const mel = melodyAt.get(t);
    if (mel && this.cracked) {
      this.weirdNote(mel, when, tickLen);
    } else if (mel) {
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
      const extra = Math.min(3, 1 + Math.floor(this.overflow / 4));
      for (let i = 0; i < extra; i++) if (Math.random() < 0.5) this.bell(when + Math.random() * tickLen, 0.08);
    }
  }

  // After the crack each melody note might jump an octave, slide off pitch,
  // stutter, or pick a random waveform, and the oddness grows with every
  // press on the crystal. Some notes get a ghost twin a weird interval away.
  weirdNote([note, ticks], when, tickLen) {
    const odd = Math.min(1, 0.45 + this.overflow * 0.06);
    const waves = ["sawtooth", "square", "triangle", "sine"];
    let n = note;
    if (Math.random() < 0.25 * odd) n += Math.random() < 0.5 ? 12 : -12;
    const dur = ticks * tickLen;
    const wave = waves[(Math.random() * waves.length) | 0];
    const bend = Math.random() < 0.4 * odd ? (Math.random() - 0.5) * 1200 : 0;
    if (Math.random() < 0.2 * odd) {
      // stutter: the note chops into quick repeats
      const parts = 3 + ((Math.random() * 3) | 0);
      for (let i = 0; i < parts; i++) {
        this.voice(midiToHz(n), when + (i * dur) / parts, dur / parts, wave, 0.25, 30, bend);
      }
    } else {
      this.voice(midiToHz(n), when, dur, wave, 0.28, 40 + this.overflow * 6, bend);
    }
    if (Math.random() < 0.35 * odd) {
      const interval = [1, 6, 11, -5, 13][(Math.random() * 5) | 0];
      this.voice(midiToHz(n + interval), when + tickLen * 0.5, dur, "square", 0.1, 60, -bend);
    }
  }

  voice(freq, when, dur, wave, gain, wobbleCents, bendCents = 0) {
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

    // Pitch slide across the note (only used after the crack).
    if (bendCents) {
      osc.detune.setValueAtTime(0, when);
      osc.detune.linearRampToValueAtTime(bendCents, when + dur);
    }

    const env = ctx.createGain();
    env.gain.setValueAtTime(0, when);
    env.gain.linearRampToValueAtTime(gain, when + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, when + Math.max(0.08, dur * 0.95));
    // After the crack, everything goes through the weird effects chain.
    osc.connect(env).connect(this.cracked ? this.weird : this.master);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  // One shake of sleigh bells: a handful of tiny bells struck a few
  // milliseconds apart. Each bell is a cluster of bright, slightly
  // out-of-tune partials (that's what makes metal ring instead of beep) with
  // a short ring-out, plus a tick of noise for the rattle of the clapper.
  bell(when, gain) {
    const ctx = this.ctx;
    // Fewer bells per shake when they're coming thick and fast, to spare the CPU.
    const bells = this.rank >= 4 ? 2 : 3 + ((Math.random() * 2) | 0);
    for (let b = 0; b < bells; b++) {
      const t = when + Math.random() * 0.03;
      const base = 2200 + Math.random() * 1800;
      const ring = 0.12 + Math.random() * 0.12;
      for (const [ratio, amp] of BELL_PARTIALS) {
        if (base * ratio > 15000) continue;   // above hearing range on most speakers, and it would alias
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = base * ratio * (1 + (Math.random() - 0.5) * 0.01);
        const env = ctx.createGain();
        env.gain.setValueAtTime(0, t);
        env.gain.linearRampToValueAtTime(gain * amp, t + 0.002);
        env.gain.exponentialRampToValueAtTime(0.0005, t + ring / ratio ** 0.3);
        osc.connect(env).connect(this.bellBus);
        osc.start(t);
        osc.stop(t + ring + 0.05);
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const band = ctx.createBiquadFilter();
    band.type = "highpass";
    band.frequency.value = 5000;
    const env = ctx.createGain();
    env.gain.setValueAtTime(gain * 0.6, when);
    env.gain.exponentialRampToValueAtTime(0.001, when + 0.05);
    src.connect(band).connect(env).connect(this.bellBus);
    src.start(when, Math.random() * 0.8, 0.06);
  }
}
