// Snow Globe of Chaos
//
// The 3D side: Grandma's living room as a 360 panorama, the globe on its
// base, a tiny town inside, the glitter, and what happens when you shake it.
// Page chrome lives in page.js, music in audio.js, and the post-crack
// glitter flood in flood.js.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { Carol, VOICE_DELAY_MS } from "./audio.js";
import { Flood } from "./flood.js";
import { Page, PRESSES_TO_CRACK } from "./page.js";
import { tiltAngle } from "./tilt.js";

// ---------- Tunables ----------

const PANORAMA = "content/panoramas/living_room.jpg";
const PANORAMA_PORTAL = "content/panoramas/portal.jpg";  // the room tears open at the crack
const PANORAMA_FINAL = "content/panoramas/final.jpg";    // what comes through when the crystal breaks
const FINALE_PRESSES = 10;    // presses on the crystal before the last one shatters it
const GLOBE_R = 1;            // glass radius
const FLOOR_Y = -0.38;        // top of the snowy ground inside the globe
const GLITTER_COUNT = 2600;

// Glitter starts as tasteful white and turns into Grandma's carpet.
const UGLY = ["#6e4a2a", "#8b5a2b", "#d9c21b", "#c9b037", "#a6d10f", "#b5e61d"].map((c) => new THREE.Color(c));
const SNOW = new THREE.Color("#f4f6ff");
// The "snow" was never quite clean: about 30% of the flakes are brown
// from the very first frame.
const SNOW_BROWNS = ["#3a2210", "#4a2c14", "#5a3618"].map((c) => new THREE.Color(c));
const BROWN_SHARE = 0.3;
// Christmas lights: warm white while classy, then the same ugly set.
const WARM = new THREE.Color("#ffd89a");

// What the townsfolk scream, one tier per Grandma verdict (5 presses each).
// They start alarmed, get grossed out by the brown snow, and end in pure terror.
const PANIC_TIERS = [
  [ // Lovely, dear.
    "WHOA WHOA WHOA!", "IS IT SNOWING INDOORS?!", "HOLD ONTO YOUR HATS!",
    "SOMEBODY'S SHAKING US AGAIN!", "WHY IS SOME OF THE SNOW BROWN?", "EW. THAT ONE WAS WARM.",
  ],
  [ // Careful now.
    "IT'S IN MY SCARF!", "THE SNOW IS CRUNCHY. WHY IS IT CRUNCHY?", "WHO PUT GRAVY IN THE SNOW?!",
    "I JUST SHOVELED THAT!", "MY MOUTH WAS OPEN!!", "NOT AGAIN!!",
  ],
  [ // That was a gift.
    "DON'T EAT THE YELLOW ONES!", "WHY IS IT BROWN?!", "IT SMELLS LIKE OLD CARPET!",
    "I'M GONNA BE SICK!", "NOT THE GINGERBREAD!", "IT'S IN MY SOCKS!!",
  ],
  [ // Put it DOWN.
    "IT'S GREEN NOW?! WHY IS IT GREEN?!", "THE SKY IS FALLING AND IT'S SPARKLY!", "WHY IS IT STINKY?",
    "I CAN TASTE COLORS!", "SAVE THE FRUITCAKE!", "WHO KEEPS DOING THIS?!",
  ],
  [ // I'm calling your mother.
    "WE'RE ALL GONNA DIE (FESTIVELY)!", "EVERY ELF FOR HIMSELF!", "I'M SNEEZING SEQUINS!",
    "I'VE SWALLOWED SO MUCH GLITTER!", "I CAN'T SEE!!", "MOMMY!!",
  ],
  [ // Out of the will.
    "THE DOME IS CRACKING!!", "THIS IS HOW IT ENDS!", "IT'S ALL BROWN! IT'S ALL SO BROWN!",
    "I CAN SEE THE BIG ROOM!!", "AAAAAAAAAAAAAH!!", "TELL THE SNOWMAN I'M SORRY!!",
  ],
];
const recentLines = [];   // so the same line doesn't come back right away

// ---------- Renderer, camera, controls ----------

const canvas = document.getElementById("viewer");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(80, window.innerWidth / window.innerHeight, 0.05, 1000);
camera.position.set(0, 0.3, 2.75);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, -0.32, 0);
controls.enablePan = false;
controls.enableDamping = true;
controls.minDistance = 2.1;
controls.maxDistance = 3.8;
controls.minPolarAngle = Math.PI * 0.18;
controls.maxPolarAngle = Math.PI * 0.62;
controls.autoRotate = false;
controls.update();

// Until the player first drags, the camera sways gently left and right on its
// own to show the scene can be turned, and the "Drag to look around" pill
// stays up. The first drag ends both.
let hasDragged = false;
controls.addEventListener("start", () => {
  hasDragged = true;
  controls.autoRotate = false;
  document.getElementById("hint").classList.add("gone");
});
controls.autoRotate = true;

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  roomCamera.aspect = camera.aspect;
  roomCamera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- The room (360 panorama) ----------

// Same gray-grid placeholder idea as Cold Case, so the scene works before the
// Panopulse art exists. Drop the .jpg in content/panoramas/ and it appears.
function makePlaceholder(label, sub) {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 1024;
  const g = c.getContext("2d");
  g.fillStyle = "#3b3430";
  g.fillRect(0, 0, 2048, 1024);
  g.fillStyle = "#2f2925";
  g.fillRect(0, 512, 2048, 512);
  g.strokeStyle = "rgba(255,255,255,0.1)";
  g.lineWidth = 2;
  for (let x = 0; x <= 2048; x += 2048 / 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke(); }
  for (let y = 0; y <= 1024; y += 1024 / 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(2048, y); g.stroke(); }
  g.textAlign = "center";
  g.fillStyle = "rgba(240,230,210,0.85)";
  g.font = "600 56px system-ui, sans-serif";
  g.fillText(label, 1024, 430);
  g.fillStyle = "rgba(220,210,190,0.6)";
  g.font = "300 28px system-ui, sans-serif";
  g.fillText(sub, 1024, 476);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Depth of field, The Room style: the globe stays sharp and the room behind
// it is pushed just out of focus. The image is drawn three times side by side
// before blurring so the left/right seam blurs into itself instead of into
// black, then the middle copy is kept.
const ROOM_BLUR_PX = 1.2;        // blur radius at the panorama's own resolution
const ROOM_BRIGHTNESS = 0.85;  // slightly dimmer so the lit globe pops
function softFocus(image) {
  const w = image.width, h = image.height;
  const wide = document.createElement("canvas");
  wide.width = w * 3;
  wide.height = h;
  const wg = wide.getContext("2d");
  wg.filter = `blur(${ROOM_BLUR_PX}px) brightness(${ROOM_BRIGHTNESS})`;
  for (let i = 0; i < 3; i++) wg.drawImage(image, i * w, 0);
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  out.getContext("2d").drawImage(wide, w, 0, w, h, 0, 0, w, h);
  const t = new THREE.CanvasTexture(out);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const loader = new THREE.TextureLoader();
function loadPanorama(path, label) {
  return new Promise((resolve) => {
    loader.load(
      path,
      (t) => resolve(softFocus(t.image)),
      undefined,
      () => resolve(makePlaceholder(label, "panorama placeholder, awaiting art"))
    );
  });
}

const roomMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const roomGeo = new THREE.SphereGeometry(200, 64, 40);
roomGeo.scale(-1, 1, 1);              // view the inside of the sphere
const room = new THREE.Mesh(roomGeo, roomMat);
room.rotation.y = -Math.PI / 2;       // image center sits behind the globe at the start

// The room is drawn first in its own pass, through a wider lens than the
// globe's camera, so it reads as farther back. It turns with the main camera.
const ROOM_FOV = 100;
const roomScene = new THREE.Scene();
roomScene.add(room);
const roomCamera = new THREE.PerspectiveCamera(ROOM_FOV, window.innerWidth / window.innerHeight, 1, 1000);
renderer.autoClear = false;

function setRoom(tex) {
  roomMat.map = tex;
  roomMat.needsUpdate = true;
  // The same picture lights and reflects in the glass.
  const env = tex.clone();
  env.mapping = THREE.EquirectangularReflectionMapping;
  env.needsUpdate = true;
  scene.environment = env;
}

const roomReady = loadPanorama(PANORAMA, "Grandma's living room").then(setRoom);
const portalReady = loadPanorama(PANORAMA_PORTAL, "The portal");
const finalReady = loadPanorama(PANORAMA_FINAL, "The end");

// ---------- Lights ----------

scene.add(new THREE.HemisphereLight(0xfff1dc, 0x2a1d14, 0.9));
const key = new THREE.DirectionalLight(0xffe2b8, 1.6);
key.position.set(2.5, 4, 3);
scene.add(key);
const fire = new THREE.PointLight(0xff9a4a, 2, 8);
fire.position.set(-2, 0.4, 1.5);
scene.add(fire);

// ---------- The globe ----------

// Everything that jolts when shaken lives in this group.
const globe = new THREE.Group();
scene.add(globe);

// Wooden base with a brass ring.
const wood = new THREE.MeshStandardMaterial({ color: 0x4a2a17, roughness: 0.45, metalness: 0.05 });
const brass = new THREE.MeshStandardMaterial({ color: 0xc8a24a, roughness: 0.3, metalness: 0.9 });
const base = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.0, 0.42, 48), wood);
base.position.y = -0.98;
globe.add(base);
const ring = new THREE.Mesh(new THREE.TorusGeometry(0.83, 0.035, 12, 64), brass);
ring.rotation.x = Math.PI / 2;
ring.position.y = -0.77;
globe.add(ring);
const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.06, 0.08, 48), wood);
foot.position.y = -1.21;
globe.add(foot);

// Glass: mostly transparent, with environment reflections doing the work.
const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  roughness: 0.04,
  metalness: 0,
  transparent: true,
  opacity: 0.16,
  clearcoat: 1,
  clearcoatRoughness: 0.03,
  envMapIntensity: 1.4,
  depthWrite: false,
});
const glass = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_R, 64, 48), glassMat);
glass.renderOrder = 10;
globe.add(glass);

// ---------- The tiny town ----------

const lightBulbs = [];
const folks = [];
let townGroup = null;

function buildTown() {
  const town = new THREE.Group();
  globe.add(town);
  townGroup = town;

  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf3f5fb, roughness: 0.9 });
  const ground = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.62, 0.4, 48), snowMat);
  ground.position.y = FLOOR_Y - 0.2;
  town.add(ground);

  const windowMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });

  function house(x, z, rotY, wallColor, roofColor, scale = 1) {
    const h = new THREE.Group();
    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.2, 0.22),
      new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.8 })
    );
    walls.position.y = 0.1;
    h.add(walls);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(0.21, 0.16, 4),
      new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.7 })
    );
    roof.position.y = 0.28;
    roof.rotation.y = Math.PI / 4;
    h.add(roof);
    // Snow cap on the roof.
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.07, 4), snowMat);
    cap.position.y = 0.335;
    cap.rotation.y = Math.PI / 4;
    h.add(cap);
    // Glowing windows and a door.
    for (const wx of [-0.07, 0.07]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 0.045), windowMat);
      w.position.set(wx, 0.12, 0.111);
      h.add(w);
    }
    const door = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.09), new THREE.MeshStandardMaterial({ color: 0x3a2214 }));
    door.position.set(0, 0.045, 0.112);
    h.add(door);
    // A string of lights along the eaves.
    for (let i = 0; i < 9; i++) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: WARM }));
      bulb.position.set(-0.13 + i * 0.0325, 0.205, 0.118);
      bulb.userData.phase = Math.random();
      h.add(bulb);
      lightBulbs.push(bulb);
    }
    h.position.set(x, FLOOR_Y, z);
    h.rotation.y = rotY;
    h.scale.setScalar(scale);
    town.add(h);
  }

  function tree(x, z, s = 1) {
    const t = new THREE.Group();
    const green = new THREE.MeshStandardMaterial({ color: 0x1f4d2b, roughness: 0.8 });
    for (let i = 0; i < 3; i++) {
      const tier = new THREE.Mesh(new THREE.ConeGeometry(0.1 - i * 0.022, 0.13, 10), green);
      tier.position.y = 0.08 + i * 0.07;
      t.add(tier);
    }
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.05), new THREE.MeshStandardMaterial({ color: 0x4a2a17 }));
    trunk.position.y = 0.02;
    t.add(trunk);
    t.position.set(x, FLOOR_Y, z);
    t.scale.setScalar(s);
    town.add(t);
  }

  function snowman(x, z) {
    const s = new THREE.Group();
    [[0.055, 0.05], [0.04, 0.13], [0.03, 0.195]].forEach(([r, y]) => {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), snowMat);
      ball.position.y = y;
      s.add(ball);
    });
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.04, 6), new THREE.MeshStandardMaterial({ color: 0xe07020 }));
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.195, 0.045);
    s.add(nose);
    s.position.set(x, FLOOR_Y, z);
    town.add(s);
  }

  house(-0.36, -0.12, 0.35, 0x8e2b2b, 0x3b2a22);
  house(0.06, -0.42, 0, 0xe8dcc0, 0x2c3d2e, 1.15);
  house(0.42, -0.05, -0.45, 0x2e4a3a, 0x5a2222, 0.95);
  tree(-0.12, -0.55, 1.1);
  tree(-0.6, 0.2, 0.9);
  tree(0.62, 0.32, 1);
  tree(0.3, -0.58, 0.8);
  snowman(0.2, 0.3);

  // Townsfolk: little people in coats and hats who will panic.
  const coatColors = [0x7a1f2b, 0x24456b, 0x5a6b2a, 0x6b4a8a];
  const spots = [[-0.15, 0.25], [0.38, 0.38], [-0.42, 0.42], [0.05, 0.05]];
  spots.forEach(([x, z], i) => {
    const f = new THREE.Group();
    const coat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.032, 0.08, 10),
      new THREE.MeshStandardMaterial({ color: coatColors[i], roughness: 0.8 })
    );
    coat.position.y = 0.04;
    f.add(coat);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 10), new THREE.MeshStandardMaterial({ color: 0xf0c8a0 }));
    head.position.y = 0.1;
    f.add(head);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.04, 10), new THREE.MeshStandardMaterial({ color: 0xc0392b }));
    hat.position.y = 0.135;
    f.add(hat);
    f.position.set(x, FLOOR_Y, z);
    f.userData = { home: new THREE.Vector2(x, z), angle: Math.random() * Math.PI * 2, r: 0.06 + Math.random() * 0.05, bubble: null, bubbleUntil: 0 };
    town.add(f);
    folks.push(f);
  });
}
buildTown();

// ---------- Glitter ----------

// A soft dot with a tiny cross-glint, drawn once into a texture.
function glitterSprite() {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.9)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  g.fillStyle = "rgba(255,255,255,0.8)";
  g.fillRect(15, 2, 2, 28);
  g.fillRect(2, 15, 28, 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const pos = new Float32Array(GLITTER_COUNT * 3);
const col = new Float32Array(GLITTER_COUNT * 3);
const vel = new Float32Array(GLITTER_COUNT * 3);
const uglyAt = new Float32Array(GLITTER_COUNT);   // each flake turns ugly at its own threshold
const uglyColor = [];
const snowColor = [];   // each flake's starting color: white, or one of the browns

for (let i = 0; i < GLITTER_COUNT; i++) {
  // Start settled on the ground, like a globe that's been sitting on a shelf.
  const a = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.random()) * 0.88;
  pos[i * 3] = Math.cos(a) * r;
  pos[i * 3 + 1] = FLOOR_Y + Math.random() * 0.01;
  pos[i * 3 + 2] = Math.sin(a) * r;
  snowColor.push(Math.random() < BROWN_SHARE ? SNOW_BROWNS[(Math.random() * SNOW_BROWNS.length) | 0] : SNOW);
  snowColor[i].toArray(col, i * 3);
  uglyAt[i] = Math.random() * 0.95 + 0.03;
  uglyColor.push(UGLY[(Math.random() * UGLY.length) | 0]);
}

const glitterGeo = new THREE.BufferGeometry();
glitterGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
glitterGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
const glitterMat = new THREE.PointsMaterial({
  size: 0.032,
  map: glitterSprite(),
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  alphaTest: 0.05,
});
const glitter = new THREE.Points(glitterGeo, glitterMat);
glitter.frustumCulled = false;
glitter.renderOrder = 5;
globe.add(glitter);

function recolorGlitter(ugliness) {
  for (let i = 0; i < GLITTER_COUNT; i++) {
    (ugliness >= uglyAt[i] ? uglyColor[i] : snowColor[i]).toArray(col, i * 3);
  }
  glitterGeo.attributes.color.needsUpdate = true;
}

// ---------- Cracks and shattering ----------

const crackMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
const cracks = new THREE.Group();
globe.add(cracks);

// A crack is a random walk across the glass surface, starting on the side
// facing the camera so the player actually sees it.
function addCrack() {
  const toCam = camera.position.clone().sub(globe.position).normalize();
  let p = toCam.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(0.6)).normalize();
  const pts = [p.clone().multiplyScalar(GLOBE_R * 1.002)];
  let dir = new THREE.Vector3().randomDirection();
  const steps = 6 + ((Math.random() * 6) | 0);
  for (let i = 0; i < steps; i++) {
    dir.add(new THREE.Vector3().randomDirection().multiplyScalar(0.8)).normalize();
    p = p.clone().add(dir.clone().multiplyScalar(0.09)).normalize();
    pts.push(p.clone().multiplyScalar(GLOBE_R * 1.002));
    // Occasional branch.
    if (Math.random() < 0.3) {
      const b = p.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(0.12)).normalize().multiplyScalar(GLOBE_R * 1.002);
      cracks.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p.clone().multiplyScalar(GLOBE_R * 1.002), b]), crackMat));
    }
  }
  cracks.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), crackMat));
}

const shards = [];
function shatter() {
  // The whole snow globe goes: glass, base, and town. The rune crystal takes
  // its place, hanging in the air (see page.js / crystal.js).
  glass.visible = false;
  cracks.visible = false;
  for (const m of [base, ring, foot, townGroup]) m.visible = false;
  for (const f of folks) if (f.userData.bubble) { f.userData.bubble.remove(); f.userData.bubble = null; }
  const shardMat = glassMat.clone();
  shardMat.opacity = 0.35;
  shardMat.side = THREE.DoubleSide;
  for (let i = 0; i < 70; i++) {
    const n = new THREE.Vector3().randomDirection();
    if (n.y < -0.45) n.y = -n.y * 0.5;  // the bottom is inside the base
    const s = 0.08 + Math.random() * 0.12;
    const g = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(s, Math.random() * s * 0.5, 0), new THREE.Vector3(Math.random() * s, s, 0),
    ]);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, shardMat);
    m.position.copy(n.clone().multiplyScalar(GLOBE_R));
    m.lookAt(n.clone().multiplyScalar(5));
    m.userData = {
      v: n.clone().multiplyScalar(2 + Math.random() * 3).add(new THREE.Vector3(0, 1.5, 0)),
      spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
    };
    globe.add(m);
    shards.push(m);
  }
  // Glitter bursts outward.
  for (let i = 0; i < GLITTER_COUNT; i++) {
    const d = new THREE.Vector3(pos[i * 3], pos[i * 3 + 1] - FLOOR_Y, pos[i * 3 + 2]).normalize();
    vel[i * 3] = d.x * (2 + Math.random() * 4);
    vel[i * 3 + 1] = 2 + Math.random() * 4;
    vel[i * 3 + 2] = d.z * (2 + Math.random() * 4);
  }
}

// ---------- Shake state ----------

const carol = new Carol();
const page = new Page();
const flood = new Flood(document.getElementById("flood"));

let presses = 0;
let overflow = 0;        // presses after the crack
let cracked = false;
let turbulence = 0;      // how stirred up the glitter is right now (decays)
const jolt = { p: new THREE.Vector3(), v: new THREE.Vector3(), rot: 0, rotV: 0 };
let camKick = 0;

function sayLine(folk) {
  // Mostly lines from the current verdict, sometimes one from the tier before.
  const tier = Math.min(5, Math.floor(presses / 5));
  const pool = tier > 0 && Math.random() < 0.25 ? PANIC_TIERS[tier - 1] : PANIC_TIERS[tier];
  const fresh = pool.filter((l) => !recentLines.includes(l));
  const line = (fresh.length ? fresh : pool)[(Math.random() * (fresh.length || pool.length)) | 0];
  recentLines.push(line);
  if (recentLines.length > 6) recentLines.shift();
  const el = document.createElement("div");
  el.className = "bubble";
  el.textContent = line;
  document.getElementById("bubbles").appendChild(el);
  if (folk.userData.bubble) folk.userData.bubble.remove();
  folk.userData.bubble = el;
  folk.userData.bubbleUntil = performance.now() + 1700;
}

let finished = false;

function shake() {
  if (finished) return;
  carol.start();
  if (!cracked) presses++;
  else overflow++;

  const level = Math.min(presses, PRESSES_TO_CRACK);
  carol.level = level;
  carol.overflow = overflow;

  // Physical jolt: the globe lurches sideways and springs back.
  const strength = 1.2 + level * 0.06 + Math.min(overflow, 30) * 0.03;
  const dir = new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 0.6, (Math.random() - 0.5) * 2).normalize();
  jolt.v.addScaledVector(dir, strength);
  jolt.rotV += (Math.random() - 0.5) * strength * 0.8;
  camKick = Math.min(1, camKick + 0.25 + level * 0.01);
  turbulence = Math.min(3 + level * 0.1, turbulence + 1.1);

  // Glitter gets flung opposite to the jolt (it lags behind the glass).
  if (!cracked) {
    for (let i = 0; i < GLITTER_COUNT; i++) {
      vel[i * 3] += -dir.x * strength * (0.6 + Math.random()) + (Math.random() - 0.5) * 1.2;
      vel[i * 3 + 1] += 0.8 + Math.random() * 1.6 * strength;
      vel[i * 3 + 2] += -dir.z * strength * (0.6 + Math.random()) + (Math.random() - 0.5) * 1.2;
    }
    recolorGlitter(level / PRESSES_TO_CRACK);
  }

  // Townsfolk scream. More of them as it gets worse.
  const talkers = cracked ? 0 : 1 + Math.floor(level / 10);   // the town is gone after the crack
  for (let i = 0; i < talkers; i++) sayLine(folks[(Math.random() * folks.length) | 0]);

  // Last verdict: the glass starts cracking with each press.
  if (!cracked && level >= 25) addCrack();

  if (!cracked && presses >= PRESSES_TO_CRACK) {
    cracked = true;
    carol.cracked = true;
    shatter();
    const sp = globe.position.clone().project(camera);
    flood.burst((sp.x * 0.5 + 0.5) * window.innerWidth, (-sp.y * 0.5 + 0.5) * window.innerHeight);
    portalReady.then(setRoom);
  } else if (cracked && overflow >= FINALE_PRESSES) {
    finale();
    return;
  } else if (cracked) {
    flood.intensify();
  }

  page.update(presses, cracked, overflow);
}

// The last press on the crystal: it shatters, the runes inside drift up into
// whatever is coming through the portal, and everything else is wiped away.
// Only the final panorama is left.
function finale() {
  finished = true;
  const rect = document.getElementById("shake").getBoundingClientRect();

  // Where the runes go: the center of the panorama (the maw), projected onto
  // the screen. If the player has turned away from it, they rise to the top.
  const maw = new THREE.Vector3(0, 0, -200).project(camera);
  const target = maw.z < 1 && Math.abs(maw.x) < 1.2 && Math.abs(maw.y) < 1.2
    ? { x: (maw.x * 0.5 + 0.5) * window.innerWidth, y: (-maw.y * 0.5 + 0.5) * window.innerHeight }
    : { x: window.innerWidth / 2, y: -60 };

  globe.visible = false;
  for (const f of folks) if (f.userData.bubble) { f.userData.bubble.remove(); f.userData.bubble = null; }
  carol.end();
  page.finale();
  setTimeout(() => page.showCaption(), VOICE_DELAY_MS);   // caption lands with the voice
  flood.finale(rect, target);
  finalReady.then(setRoom);
}

document.getElementById("shake").addEventListener("click", shake);

const muteBtn = document.getElementById("mute");
muteBtn.addEventListener("click", () => {
  const muted = !carol.muted;
  carol.setMuted(muted);
  muteBtn.setAttribute("aria-pressed", String(muted));
  muteBtn.textContent = muted ? "Sound: off" : "Sound: on";
});

// ---------- Animation loop ----------

const clock = new THREE.Clock();
const tmp = new THREE.Vector3();

function updateGlitter(dt) {
  const brown = turbulence * (1 + presses / 15);   // Brownian jitter strength
  for (let i = 0; i < GLITTER_COUNT; i++) {
    const ix = i * 3, iy = ix + 1, iz = ix + 2;
    if (cracked) {
      // Free flight out into the room, then gone.
      vel[iy] -= 6 * dt;
      pos[ix] += vel[ix] * dt;
      pos[iy] += vel[iy] * dt;
      pos[iz] += vel[iz] * dt;
      continue;
    }
    vel[ix] += (Math.random() - 0.5) * brown * dt * 6;
    vel[iy] += (Math.random() - 0.5) * brown * dt * 6 - 0.35 * dt; // slow snow-globe settling
    vel[iz] += (Math.random() - 0.5) * brown * dt * 6;
    const drag = Math.exp(-dt * 2.2);   // the "water" in the globe
    vel[ix] *= drag; vel[iy] *= drag; vel[iz] *= drag;
    pos[ix] += vel[ix] * dt;
    pos[iy] += vel[iy] * dt;
    pos[iz] += vel[iz] * dt;

    // Keep inside the glass.
    tmp.set(pos[ix], pos[iy], pos[iz]);
    const len = tmp.length();
    if (len > GLOBE_R * 0.95) {
      tmp.multiplyScalar((GLOBE_R * 0.95) / len);
      pos[ix] = tmp.x; pos[iy] = tmp.y; pos[iz] = tmp.z;
      const n = tmp.normalize();
      const vn = vel[ix] * n.x + vel[iy] * n.y + vel[iz] * n.z;
      if (vn > 0) { vel[ix] -= 1.6 * vn * n.x; vel[iy] -= 1.6 * vn * n.y; vel[iz] -= 1.6 * vn * n.z; }
    }
    // Land on the snow.
    if (pos[iy] < FLOOR_Y) {
      pos[iy] = FLOOR_Y + Math.random() * 0.005;
      if (vel[iy] < 0) vel[iy] = 0;
      vel[ix] *= 0.5; vel[iz] *= 0.5;
    }
  }
  glitterGeo.attributes.position.needsUpdate = true;
}

function updateLights(t) {
  const rank = cracked ? 6 : Math.min(5, Math.floor(presses / 5));
  for (const b of lightBulbs) {
    if (rank === 0) {
      // Gentle warm twinkle.
      const k = 0.75 + 0.25 * Math.sin(t * 1.5 + b.userData.phase * 20);
      b.material.color.copy(WARM).multiplyScalar(k);
    } else {
      // Blinking in bad colors, never faster than 3 flashes a second.
      const hz = Math.min(3, 0.5 + rank * 0.45);
      const step = Math.floor(t * hz + b.userData.phase * 4);
      const on = (step + Math.floor(b.userData.phase * 2)) % 2 === 0;
      b.material.color.copy(UGLY[step % UGLY.length]).multiplyScalar(on ? 1.2 : 0.15);
    }
  }
}

function updateFolks(t, dt) {
  const now = performance.now();
  const w = window.innerWidth, h = window.innerHeight;
  const panic = Math.min(1, turbulence / 2);
  for (const f of folks) {
    const u = f.userData;
    // Panic means running in little circles.
    u.angle += dt * (0.4 + panic * 9);
    const r = u.r * (0.3 + panic);
    f.position.x = u.home.x + Math.cos(u.angle) * r;
    f.position.z = u.home.y + Math.sin(u.angle) * r;
    f.position.y = FLOOR_Y + Math.abs(Math.sin(u.angle * 3)) * 0.03 * panic;
    f.rotation.y = -u.angle;
    f.rotation.z = Math.sin(t * 20 + u.angle) * 0.25 * panic;

    if (u.bubble) {
      if (now > u.bubbleUntil) { u.bubble.remove(); u.bubble = null; continue; }
      f.getWorldPosition(tmp);
      tmp.y += 0.17;
      tmp.project(camera);
      const x = Math.max(80, Math.min(w - 80, (tmp.x * 0.5 + 0.5) * w));
      const y = Math.max(60, (-tmp.y * 0.5 + 0.5) * h);
      u.bubble.style.left = `${x}px`;
      u.bubble.style.top = `${y}px`;
    }
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;

  // Spring the globe back to rest after a jolt.
  jolt.v.addScaledVector(jolt.p, -60 * dt).multiplyScalar(Math.exp(-dt * 7));
  jolt.p.addScaledVector(jolt.v, dt);
  jolt.rotV += -jolt.rot * 50 * dt;
  jolt.rotV *= Math.exp(-dt * 6);
  jolt.rot += jolt.rotV * dt;
  globe.position.set(jolt.p.x * 0.12, jolt.p.y * 0.06, jolt.p.z * 0.12);
  globe.rotation.z = jolt.rot * 0.15;

  turbulence *= Math.exp(-dt * 0.55);

  updateGlitter(dt);
  updateLights(t);
  updateFolks(t, dt);

  for (const s of shards) {
    const u = s.userData;
    u.v.y -= 9 * dt;
    s.position.addScaledVector(u.v, dt);
    s.rotation.x += u.spin.x * dt;
    s.rotation.y += u.spin.y * dt;
    if (s.position.y < -6) s.visible = false;
  }

  if (!hasDragged) controls.autoRotateSpeed = Math.sin(t * 0.5) * 0.8;  // back-and-forth sway, about 10 degrees each way
  controls.update();
  // Camera kick on top of the orbit, decaying fast.
  camKick *= Math.exp(-dt * 6);
  const kx = (Math.random() - 0.5) * camKick * 0.06;
  const ky = (Math.random() - 0.5) * camKick * 0.06;
  camera.position.x += kx;
  camera.position.y += ky;
  camera.rotateZ(-tiltAngle());   // slow ship-like rock; controls.update() levels it again next frame
  roomCamera.quaternion.copy(camera.quaternion);
  renderer.clear();
  renderer.render(roomScene, roomCamera);
  renderer.clearDepth();
  renderer.render(scene, camera);
  camera.position.x -= kx;
  camera.position.y -= ky;

  flood.update(dt);
}

roomReady.then(() => animate());

// For testing from the console: window.__globe.shake()
window.__globe = { shake, get presses() { return presses; }, get flood() { return flood.level; } };
