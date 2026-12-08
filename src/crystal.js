// The crystal that replaces the SHAKE button at the crack.
//
// A real 3D quartz-style shard (six-sided, pointed ends) lying sideways,
// rendered in its own small WebGL canvas inside the button. Faceted glass
// material, reflections of the portal, and red runes drifting in a helix
// inside it. Draw order does the trick: inner (back) faces first, then the
// runes, then the outer faces on top, partly see-through.

import * as THREE from "three";
import { makeRuneSprites } from "./runes.js";
import { tiltAngle } from "./tilt.js";

const PORTAL = "content/panoramas/portal.jpg";

export class Crystal {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: false });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(22, 1, 0.1, 50);
    this.camera.position.set(0, 0.25, 9);
    this.camera.lookAt(0, 0, 0);

    // Reflections come from the portal itself.
    new THREE.TextureLoader().load(PORTAL, (t) => {
      t.mapping = THREE.EquirectangularReflectionMapping;
      t.colorSpace = THREE.SRGBColorSpace;
      this.scene.environment = t;
    });

    this.scene.add(new THREE.AmbientLight(0x5a2a80, 0.6));
    const key = new THREE.DirectionalLight(0xe6d0ff, 2.2);
    key.position.set(-3, 4, 5);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xff3020, 1.4);
    rim.position.set(4, -2, -3);
    this.scene.add(rim);
    this.core = new THREE.PointLight(0xff2a10, 6, 4);
    this.scene.add(this.core);

    this.group = new THREE.Group();
    this.group.rotation.z = Math.PI / 2 + 0.08;   // lying sideways, slightly tilted
    this.scene.add(this.group);

    this.buildShards();
    this.buildRunes();

    this.spin = 0.25;     // slow roll around the long axis so facets catch light
    this.boost = 0;
    this.t = 0;
    this.last = performance.now();
    this.running = true;
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.frame(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // A quartz point: a six-sided column with a pyramid on each end. Vertices
  // get nudged a little so it isn't a perfect machined prism.
  shardGeometry(length, radius, tip) {
    const half = length / 2;
    const profile = [
      new THREE.Vector2(0.0001, -half - tip),
      new THREE.Vector2(radius * 0.92, -half),
      new THREE.Vector2(radius, half * 0.2),
      new THREE.Vector2(radius * 0.96, half),
      new THREE.Vector2(0.0001, half + tip * 1.4),
    ];
    const geo = new THREE.LatheGeometry(profile, 6);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (Math.abs(Math.hypot(pos.getX(i), pos.getZ(i))) < 0.01) continue; // keep the tips sharp
      const k = 1 + (Math.sin(y * 3.1 + i) * 0.05);
      pos.setX(i, pos.getX(i) * k);
      pos.setZ(i, pos.getZ(i) * k);
    }
    geo.computeVertexNormals();
    return geo.toNonIndexed();
  }

  buildShards() {
    const outer = new THREE.MeshPhysicalMaterial({
      color: 0x3a1260,
      metalness: 0,
      roughness: 0.06,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      ior: 1.55,
      reflectivity: 1,
      iridescence: 0.5,
      iridescenceIOR: 1.3,
      envMapIntensity: 2.4,
      flatShading: true,
      depthWrite: false,
      specularIntensity: 1,
      specularColor: new THREE.Color(0xf0dcff),
    });
    const inner = new THREE.MeshStandardMaterial({
      color: 0x0c0016,
      emissive: 0x1a0430,
      roughness: 0.3,
      metalness: 0.2,
      transparent: true,
      opacity: 0.75,
      side: THREE.BackSide,
      flatShading: true,
      depthWrite: false,
    });

    // One big point plus two small ones growing off it, like a broken cluster.
    const parts = [
      { len: 2.1, r: 0.42, tip: 0.55, pos: [0, 0, 0], rot: [0, 0, 0] },
      { len: 0.7, r: 0.17, tip: 0.25, pos: [0.3, -0.55, 0.12], rot: [0.2, 0.4, -0.5] },
      { len: 0.5, r: 0.13, tip: 0.2, pos: [-0.28, 0.75, -0.1], rot: [-0.3, 0, 0.6] },
    ];
    for (const p of parts) {
      const geo = this.shardGeometry(p.len, p.r, p.tip);
      const back = new THREE.Mesh(geo, inner);
      back.renderOrder = 0;
      const front = new THREE.Mesh(geo, outer);
      front.renderOrder = 2;
      for (const m of [back, front]) {
        m.position.set(...p.pos);
        m.rotation.set(...p.rot);
        this.group.add(m);
      }
    }
  }

  buildRunes() {
    const textures = makeRuneSprites(64).map((c) => {
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    });
    this.runes = [];
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.SpriteMaterial({
        map: textures[i % textures.length],
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      });
      const s = new THREE.Sprite(mat);
      s.renderOrder = 1;
      s.userData = {
        y: (Math.random() - 0.5) * 2.2,          // position along the long axis
        a: Math.random() * Math.PI * 2,          // angle around it
        r: 0.08 + Math.random() * 0.2,
        speed: 0.6 + Math.random() * 0.8,
        drift: (Math.random() < 0.5 ? -1 : 1) * (0.15 + Math.random() * 0.2),
        size: 0.34 + Math.random() * 0.14,
      };
      this.group.add(s);
      this.runes.push(s);
    }
  }

  stop() {
    this.running = false;
    this.renderer.dispose();
  }

  kick() {
    this.boost = Math.min(6, this.boost + 2.5);
  }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    if (this.w === w && this.h === h) return;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Fit the shard's length to the button's width.
    const halfLen = 1.9;
    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const dist = halfLen / (Math.tan(vFov / 2) * this.camera.aspect) * 1.08;
    this.camera.position.set(0, 0.25, dist);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
  }

  frame(dt) {
    this.resize();
    this.t += dt;
    this.boost *= Math.exp(-dt * 1.5);
    const speed = 1 + this.boost;

    // Roll around the long axis (local y) and bob a little.
    this.group.rotation.y += this.spin * speed * dt * 0.6;
    this.group.rotation.x = Math.sin(this.t * 0.7) * 0.12;
    this.core.intensity = 5 + Math.sin(this.t * 2.3) * 1.5 + this.boost;

    for (const s of this.runes) {
      const u = s.userData;
      u.a += u.speed * speed * dt;
      u.y += u.drift * speed * dt;
      if (u.y > 1.1) u.y = -1.1;
      if (u.y < -1.1) u.y = 1.1;
      // Taper toward the tips so runes stay inside the crystal.
      const taper = 1 - Math.min(1, Math.abs(u.y) / 1.25) ** 2;
      s.position.set(Math.cos(u.a) * u.r * taper, u.y, Math.sin(u.a) * u.r * taper);
      s.scale.setScalar(u.size * (0.6 + 0.4 * taper));
      s.material.rotation += dt * u.speed * 0.5;
      s.material.opacity = 0.75 + 0.25 * taper;
    }
    // Lean with the rest of the scene.
    this.camera.lookAt(0, 0, 0);
    this.camera.rotateZ(-tiltAngle());
    this.renderer.render(this.scene, this.camera);
  }
}
