// The whole 3D view rocks slowly like a ship: 10 degrees right, back to level,
// 10 degrees left, back to level, forever. One full cycle takes 20 seconds.
// main.js (the room and globe) and crystal.js (the crystal's own canvas) both
// read this same clock, so they always lean together. Page text stays level.

const MAX_TILT = (10 * Math.PI) / 180;
const CYCLE_SECONDS = 20;

// Roll angle in radians for right now. Positive means the view leans right.
export function tiltAngle() {
  return MAX_TILT * Math.sin((2 * Math.PI * performance.now()) / 1000 / CYCLE_SECONDS);
}
