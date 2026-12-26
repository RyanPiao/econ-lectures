import { qrSvg } from "./qr.js";
const Net = window.NightNet, $ = (id) => document.getElementById(id), qs = new URLSearchParams(location.search), calm = matchMedia("(prefers-reduced-motion: reduce)"), SEATS = ["#E0703F", "#22A67E", "#3F8FE8", "#8C78E6", "#D9A21B"], esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]), many = (n, one, more) => n.toLocaleString("en-US") + " " + (n === 1 ? one : more || one + "s"), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (t) => (t = clamp(t), t * t * (3 - 2 * t)), rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296, shuffled = (n) => {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}, rem = () => Math.min(innerWidth / 192, innerHeight / 108), Rules = window.NightRules, net = Net.forGame(Rules), LETTERS = net.LETTERS, st = Net.pickStore(location), timing = {};
for (const k of ["talk1", "talk", "lead", "act", "dawn"]) parseFloat(qs.get(k)) > 0 && (timing[k] = parseFloat(qs.get(k)));
const dice = st.practice ? (qs.get("dice") || "").split(",").map(Number).filter((n) => n >= 1 && n <= 6) : [], B = new net.Board({ store: st, storage: localStorage, timing, dice, lock: !0, onChange: () => {
  hud();
} }), KEEP = "night-board" + (st.practice ? "-practice" : "");
window.NIGHT_BOARD = { board: B, view: () => B.view(), world: "loading", drawn: () => world && world.drawn() };
function rowsOf(n, cols) {
  const rows = Math.ceil(n / cols), out = [];
  for (let r = 0, left = n; r < rows; r++) {
    const k = Math.ceil(left / (rows - r));
    out.push(k), left -= k;
  }
  return out;
}
function roomSpots(n) {
  const rows = n <= 6 ? 1 : n <= 14 ? 2 : n <= 27 ? 3 : n <= 44 ? 4 : 5, R0 = 19, STEP = 2.75, GAP = 2.4, rad = Array.from({ length: rows }, (_, k2) => R0 + k2 * STEP), all = rad.reduce((a, b) => a + b), k = rad.map((r) => Math.floor(n * r / all)), rest = rad.map((r, i) => [n * r / all - k[i], i]).sort((a, b) => b[0] - a[0]);
  for (let i = 0, left = n - k.reduce((a, b) => a + b); i < left; i++) k[rest[i % rows][1]]++;
  const span = Math.max(...k.map((c, i) => (c - 1) * GAP / rad[i])), at = [], polar = (r, a) => ({ x: Math.sin(a) * r, z: -Math.cos(a) * r });
  k.forEach((c, i) => {
    const da = c > 1 ? Math.min(span / (c - 1), GAP * 1.16 / rad[i]) : 0;
    for (let j = 0; j < c; j++) {
      const a = (j - (c - 1) / 2) * da;
      at.push({ ...polar(rad[i], a), rot: -a * 0.8, a: Math.abs(a) });
    }
  }), at.sort((p, q) => p.a - q.a || p.z - q.z);
  const back = rad[rows - 1], half = Math.max(span / 2, 0.1), watch = (n < 12 ? [[-0.72, 2.5, 1], [0.06, 2.3, 4], [0.66, 2.7, 2]] : [[-0.66, 2.5, 1], [-0.5, 2.9, 3], [-0.06, 2.4, 0], [0.36, 2.8, 4], [0.74, 2.45, 2]]).map(([u, d, c]) => ({ ...polar(back + d, u * half), color: SEATS[c], face: -u * half * 0.8 })), P2 = [...at, ...watch], z0 = Math.min(...P2.map((p) => p.z)), z1 = Math.max(...P2.map((p) => p.z)), mid = (z0 + z1) / 2 + 0.3;
  return P2.forEach((p) => {
    p.z -= mid;
  }), { at, watch, hw: Math.max(...P2.map((p) => Math.abs(p.x))) + 1.7, hd: (z1 - z0) / 2 + 1.3 };
}
const R = 3.35, WIDE = 1.26, DX = 12.3, DZ = 9.7, PITCH = 0.79, LOW = 0.6, FOV = 22, SEA = 1600;
class World3D {
  constructor(THREE, W) {
    Object.assign(this, { THREE, W, tables: new Map(), kept: new Map(), sky: null, t: 0, slow: 0, lost: !1, hall: null, hush: 0 });
    const r = this.r = W.setupRenderer(new THREE.WebGLRenderer({ antialias: !0, powerPreference: "high-performance" }));
    r.autoClear = !1, r.setClearColor("#142a58"), r.domElement.addEventListener("webglcontextlost", (e) => {
      e.preventDefault(), this.lost = !0;
    }), $("world").append(r.domElement), this.scene = new THREE.Scene(), this.above = new THREE.Scene(), this.cam = new THREE.PerspectiveCamera(FOV, 1, 1, 4e3), this.skyCam = new THREE.PerspectiveCamera(50, 1, 0.1, 50), this.lights = W.makeLights(this.scene, { reach: 30, shadowSize: 4096 }), this.above.add(this.lights.dome, this.lights.stars), this.sea = W.sea(SEA), this.scene.add(this.sea), this.crowd = W.crowd({ robots: 60, panels: 60 }), this.scene.add(this.crowd);
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const x = cv.getContext("2d"), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, 1], [0.16, 0.85], [0.34, 0.34], [0.66, 0.09], [1, 0]].forEach(([at, a]) => gr.addColorStop(at, `rgba(255,255,255,${a})`)), x.fillStyle = gr, x.fillRect(0, 0, 128, 128), this.beam = new THREE.CanvasTexture(cv);
    const c2 = document.createElement("canvas");
    c2.width = c2.height = 128;
    const y = c2.getContext("2d"), g2 = y.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let i = 0; i <= 10; i++) g2.addColorStop(i / 10, `rgba(255,255,255,${(0.5 + 0.5 * Math.cos(Math.PI * i / 10)) ** 1.4})`);
    y.fillStyle = g2, y.fillRect(0, 0, 128, 128), this.soft = new THREE.CanvasTexture(c2), this.view = null, this.ratio = Math.min(devicePixelRatio || 1, 1.5), this.home(), this.resize();
  }
  resize() {
    this.r.setPixelRatio(this.ratio), this.r.setSize(innerWidth, innerHeight), this.view = null;
  }
  home() {
    const { THREE, W } = this, g = this.homeG = new THREE.Group();
    this.scene.add(g);
    const isle = W.slabIsland({ radius: 5.4, seed: 5, aspect: 1.2, layers: 4 }), top = isle.userData.topY;
    g.add(isle), this.shoreR = isle.userData.shoreR, this.homeR = [[-3.3, -0.9, 0], [-0.9, -1.6, 1], [1.7, -1.4, 2]].map(([x, z, c]) => {
      const r = W.robot(SEATS[c]);
      return r.position.set(x, top, z), r.scale.setScalar(1.25), g.add(r), r;
    }), this.homeP = [0, 1, 2, 3].map((i) => {
      const p = W.solarPanel();
      return p.position.set((i - 1.5) * 1.75 - 0.6, top, 2.3), p.scale.setScalar(0.82), g.add(p), p;
    }), this.floater = W.float(), g.add(this.floater), this.floater.scale.setScalar(1.15), this.rider = W.robot(SEATS[3]), this.rider.position.y = this.floater.userData.deckY, this.floater.userData.rig.add(this.rider);
  }
  sail(t) {
    const p = calm.matches ? 0.62 : t / 21 % 1, go = ease((p - 0.1) / 0.8), a = 0.42 - go * Math.PI * 2, far = Math.sin(Math.PI * clamp((p - 0.1) / 0.8)) ** 0.55, rx = (0.93 + 0.36 * far) * this.shoreR * 0.98, rz = (0.93 + 0.36 * far) * this.shoreR * 0.86, at = (q) => [Math.cos(q) * rx, Math.sin(q) * rz], [x, z] = at(a), [x2, z2] = at(a - 0.02);
    this.W.poseFloat(this.floater, { x, z, rot: Math.atan2(-(z2 - z), x2 - x), bob: t * 1.3 }), this.floater.position.y = 0.32 * (1 - far);
  }
  table(id) {
    if (this.tables.has(id)) return this.tables.get(id);
    const { THREE, W } = this;
    let T = this.kept.get(id);
    if (!T) {
      const g = new THREE.Group(), isle = W.slabIsland({ radius: R, seed: 3 + LETTERS.indexOf(id) * 2, aspect: WIDE, layers: 3 }), deck = new THREE.Group();
      deck.position.y = isle.userData.topY, g.add(isle, deck);
      const sign = W.signPost(id);
      sign.position.set(-R * WIDE - 1.2, 0.1, 2.35), sign.rotation.set(-0.32, 0.12, 0), sign.scale.setScalar(1.75), g.add(sign), T = { id, g, deck, isle, top: isle.userData.topY, shore: isle.userData.shoreR }, this.kept.set(id, T);
    }
    return Object.assign(T, { robots: new Map(), panels: [], rise: 0, x: null, z: null, tx: 0, tz: 0, gone: !1 }), T.g.visible = !0, this.scene.add(T.g), this.tables.set(id, T), T;
  }
  unseat(T, s) {
    const q = T.robots.get(s);
    this.drop(this.crowd.userData.robots, q.node), q.glow.removeFromParent(), q.glow.material.dispose(), T.robots.delete(s);
  }
  drop(list, o) {
    const i = list.indexOf(o);
    i >= 0 && list.splice(i, 1), o.removeFromParent();
  }
  remove(T) {
    for (const s of [...T.robots.keys()]) this.unseat(T, s);
    for (const p of T.panels) this.drop(this.crowd.userData.panels, p);
    T.g.removeFromParent(), this.tables.delete(T.id);
  }
  plan(n, safe) {
    let best = null;
    for (let cols = 1; cols <= Math.min(6, n); cols++) {
      const rows = rowsOf(n, cols);
      if (Math.max(...rows) !== cols) continue;
      const at = [];
      rows.forEach((k, r) => {
        for (let i = 0; i < k; i++) at.push([(i - (k - 1) / 2) * DX, (r - (rows.length - 1) / 2) * DZ]);
      });
      const f = this.fit(at.flatMap(([x, z]) => this.corners(x, z)), safe);
      (!best || f.dist < best.f.dist - 0.5) && (best = { at, f });
    }
    return best;
  }
  corners(x, z) {
    const w = R * WIDE + 1.75, l = R * WIDE + 2.4;
    return [[x - l, 0, z + 3.3], [x - l, 3.4, z + 2.3], [x + w, 0, z + 3.1], [x, 0, z + R + 1.55], [x - w, 0, z - 3], [x + w, 0, z - 3], [x - 3.6, 3.5, z - 1.2], [x + 3.6, 3.5, z - 1.2]];
  }
  room(n) {
    if (this.hall && this.hall.n === n) return this.hall;
    this.unroom();
    const { THREE, W } = this, L = roomSpots(n), g = new THREE.Group(), crowd = W.crowd({ robots: 6, panels: Math.max(60, n) }), feet = [...L.at.flatMap((p) => [[p.x - 1.1, p.z - 0.6], [p.x + 1.1, p.z - 0.6], [p.x - 1.1, p.z + 0.9], [p.x + 1.1, p.z + 0.9]]), ...L.watch.map((p) => [p.x, p.z])], r = Math.max(3.4, L.hw / 1.35), isle = W.slabIsland({ radius: r, seed: 9, aspect: Math.min(1.35, L.hw / r), layers: 4 }), wide = 1.05 * L.hw / (r * Math.min(1.35, L.hw / r)), top = isle.userData.topY, h = isle.userData.heightAt, far = isle.userData.shoreR, z1s = [-1, 1].flatMap((q) => [-1, 1].map((o) => {
      let z = 0;
      for (; h(o * (L.hw - 0.6) / wide, q * (z + 0.05)) === top; ) z += 0.05;
      return z;
    })), arm = Math.max(1, Math.min(...z1s)), a = Math.max(...feet.map(([, z]) => Math.abs(z)), 1) / arm, squeeze = (z) => Math.sign(z) * (a * Math.min(Math.abs(z), arm) + 0.42 * Math.max(0, Math.abs(z) - arm));
    isle.traverse((o) => {
      const q = o.geometry && o.geometry.attributes.position;
      if (q) {
        for (let i = 0; i < q.count; i++) q.setXYZ(i, q.getX(i) * wide, q.getY(i), squeeze(q.getZ(i)));
        o.geometry.computeBoundingSphere();
      }
    });
    const tone = isle.userData.land.geometry.attributes.color;
    for (let i = 0; i < tone.count; i++) tone.setXYZ(i, tone.getX(i) * 0.66, tone.getY(i) * 0.68, tone.getZ(i) * 0.82);
    const deck = new THREE.Group();
    deck.position.y = top, g.add(isle, deck);
    const land = { x0: 0, x1: 0, z0: 0, z1: 0 };
    for (let x = -far; x <= far; x += 0.4) for (let z = -far; z <= far; z += 0.4) h(x, z) > 0 && (land.x0 = Math.min(land.x0, x * wide), land.x1 = Math.max(land.x1, x * wide), land.z0 = Math.min(land.z0, squeeze(z)), land.z1 = Math.max(land.z1, squeeze(z)));
    land.arm = a * arm;
    const panels = L.at.map((p) => {
      const o = crowd.userData.panel();
      return o.position.set(p.x, 0, p.z), o.rotation.y = p.rot, deck.add(o), o;
    }), robots = L.watch.map((p) => {
      const o = crowd.userData.robot(p.color);
      return o.position.set(p.x, 0, p.z), deck.add(o), o;
    }), light = (geo, y, z) => {
      const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: this.soft, blending: THREE.AdditiveBlending, depthWrite: !1, transparent: !0, fog: !1 }), n), M = new THREE.Matrix4();
      return L.at.forEach((p, i) => {
        m.setMatrixAt(i, M.makeTranslation(p.x + Math.sin(p.rot) * z, y, p.z + Math.cos(p.rot) * z)), m.setColorAt(i, new THREE.Color(0));
      }), m.frustumCulled = !1, m.renderOrder = 3, deck.add(m), m;
    }, pool = light(new THREE.PlaneGeometry(7, 6).rotateX(-Math.PI / 2), 0.05, 1.7), haze = light(new THREE.PlaneGeometry(5.6, 4.6).rotateX(-LOW), 1, -0.4);
    return this.scene.add(g, crowd), this.hall = { n, g, crowd, isle, panels, robots, at: L.at, watch: L.watch, pool, haze, land, top, lit: Array(n).fill(0) };
  }
  unroom() {
    const H = this.hall;
    if (H) {
      this.hall = null, H.g.removeFromParent(), H.crowd.removeFromParent(), H.crowd.userData.clear();
      for (const o of [H.isle, H.pool, H.haze]) o.traverse((q) => q.geometry && q.geometry.dispose());
    }
  }
  roomFit(n, safe) {
    const { land: l, watch, top } = this.room(n), P2 = [[l.x0 - 1, 0, l.arm], [l.x1 + 1, 0, l.arm], ...watch.map((p) => [p.x, top + 2.9, p.z])];
    for (const x of [l.x0 * 0.62, l.x1 * 0.62]) P2.push([x, 0, l.z0], [x, 0, l.z1 + 2.6]);
    return this.fit(P2, safe, 32, LOW);
  }
  poseRoom(R2, s, rings, radii, glow) {
    const H = this.room(R2.n), c = new this.THREE.Color(), up = ease(R2.rise), l = H.land;
    let sum = 0;
    if (H.g.visible = R2.rise > 0, !H.g.visible) return;
    H.g.position.y = -5.4 * (1 - up);
    const bins = Array.from({ length: 12 }, () => 0), w = (l.x1 - l.x0) * 0.74, deep = (l.z1 - l.z0) / 2, zc = (l.z0 + l.z1) / 2;
    H.panels.forEach((p, i) => {
      const lit = H.lit[i] = R2.lit[i], here = R2.here[i];
      p.visible = here > 0, p.scale.setScalar(Math.max(1e-3, here)), this.W.posePanel(p, { lit }), sum += lit, H.pool.setColorAt(i, c.set("#ff8430").multiplyScalar((R2.n > 44 ? 0.2 : 0.24) * lit)), H.haze.setColorAt(i, c.set("#ff8f3a").multiplyScalar(0.05 * lit)), bins[Math.max(0, Math.min(11, Math.floor((H.at[i].x / w + 0.5) * 12)))] += lit;
    }), H.pool.instanceColor.needsUpdate = H.haze.instanceColor.needsUpdate = !0;
    const share = sum / Math.max(1, R2.seats), stand = ease((R2.rise - 0.72) / 0.28);
    H.robots.forEach((r, i) => {
      r.visible = stand > 0, r.scale.setScalar(Math.max(1e-3, 1.2 * stand)), this.W.poseRobot(r, { lamp: 0, face: H.watch[i].face, dim: 0.3 * (1 - share) });
    });
    const m = Math.max(1, Math.min(9, Math.round((l.x1 - l.x0) / deep))), side = Math.max(0, (l.x1 - l.x0) / 2 - deep);
    for (let i = 0; i < m; i++)
      rings.push({ x: m > 1 ? -side + 2 * side * i / (m - 1) : 0, z: zc }), radii.push(deep * 0.98 * up);
    bins.forEach((b, i) => {
      b > 0.01 && glow.push({ pos: { x: ((i + 0.5) / 12 - 0.5) * w, y: 1.5, z: l.z1 - 0.4 }, color: "#ffab4e", power: 0.72 * (1 - Math.exp(-0.42 * b)) * (0.3 + 0.7 * s.moon), size: 2.5 });
    });
  }
  fit(P2, safe, near = 30, pitch = PITCH) {
    const tan = Math.tan(FOV * Math.PI / 360), asp = safe.w / safe.h, s = Math.sin(pitch), c = Math.cos(pitch), look = (D, tx2, tz2) => {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [x, y, z] of P2) {
        const d = (D + -y * s - (z - tz2) * c) * tan, u = (x - tx2) / (d * asp), v = (y * c - (z - tz2) * s) / d;
        x0 = Math.min(x0, u), x1 = Math.max(x1, u), y0 = Math.min(y0, v), y1 = Math.max(y1, v);
      }
      return [x0, x1, y0, y1];
    };
    let lo = near, hi = 400, tx = 0, tz = 0;
    const settle = (D) => {
      let b;
      for (let i = 0; i < 5; i++)
        b = look(D, tx, tz), tx += (b[0] + b[1]) / 2 * D * tan * asp, tz -= (b[2] + b[3]) / 2 * D * tan / s;
      return look(D, tx, tz);
    };
    for (let i = 0; i < 22; i++) {
      const D = (lo + hi) / 2, b = settle(D);
      b[1] - b[0] <= 2 && b[3] - b[2] <= 2 ? hi = D : lo = D;
    }
    return settle(hi), { dist: hi, tx, tz, pitch };
  }
  set(M) {
    const now = !this.model || M.jump || calm.matches;
    if (M.jump)
      for (const T of [...this.tables.values()]) this.remove(T);
    M.room || this.unroom();
    const ids = M.tables.map((t) => t.id);
    for (const T of [...this.tables.values()]) {
      T.gone = !ids.includes(T.id);
      const here = T.gone ? [] : M.tables[ids.indexOf(T.id)].seats;
      for (const [s, q] of [...T.robots])
        q.gone = !here.includes(s), q.gone && now && this.unseat(T, s);
    }
    const sig = (M.scene ? M.scene.key : "") + ids.join("") + "|" + [M.safe.x, M.safe.y, M.safe.w, M.safe.h].map(Math.round) + M.mode + (M.room ? M.room.n : "");
    sig !== this.sig && (this.sig = sig, this.planned = M.mode === "ready" || M.home ? { f: this.fit([0, 1, 2, 3, 4, 5, 6, 7].map((i) => [Math.cos(i * 0.785) * this.shoreR * 1.36, i % 4 ? 0 : 1.5, Math.sin(i * 0.785) * this.shoreR * 1.2]), M.safe) } : M.room ? { at: [], f: this.roomFit(M.room.n, M.safe) } : ids.length ? this.plan(ids.length, M.safe) : { at: [], f: this.fit(this.corners(0, 0), M.safe, 44) }), M.tables.forEach((t, i) => {
      const T = this.table(t.id), [x, z] = this.planned.at[i];
      T.tx = x, T.tz = z, T.x === null && (T.x = x, T.z = z), now && (T.rise = 1, T.x = x, T.z = z);
      const n = t.seats.length, np = t.panels.length, gap = Math.min(1.75, 7 / Math.max(1, n - 1));
      for (t.seats.forEach((s, k) => {
        let q = T.robots.get(s);
        q || (q = {
          glow: new this.THREE.Sprite(new this.THREE.SpriteMaterial({ map: this.beam, color: new this.THREE.Color(SEATS[+s - 1]).lerp(new this.THREE.Color("#fff0c8"), 0.55), blending: this.THREE.AdditiveBlending, depthWrite: !1, transparent: !0, fog: !1 })),
          node: this.crowd.userData.robot(SEATS[+s - 1]),
          grow: now ? 1 : 0,
          wait: 0,
          lamp: t.lamps[s] ? 1 : 0,
          hop: 1,
          x: null
        }, T.deck.add(q.node, q.glow), q.shade = 0, T.robots.set(s, q));
        const m = k - (n - 1) / 2, bow = n > 1 ? (m / ((n - 1) / 2)) ** 2 : 0;
        q.tx = m * gap - 0.2, q.tz = -1.2 + 0.7 * bow, q.face = -m * 0.16, (q.x === null || now) && (q.x = q.tx, q.z = q.tz);
        const on = t.lamps[s] ? 1 : 0;
        on && !q.on && !now && (q.hop = 0), q.on = on, now && (q.lamp = on), q.dim = M.stage === "act" && !on ? 0.62 : 0;
      }); T.panels.length > np; ) this.drop(this.crowd.userData.panels, T.panels.pop());
      for (; T.panels.length < np; ) {
        const p = this.crowd.userData.panel();
        p.scale.setScalar(0.6), T.deck.add(p), T.panels.push(p);
      }
      T.panels.forEach((p, k) => {
        p.position.set((k - (np - 1) / 2) * 1.23 + 0.85, 0, 2.15);
      }), T.lit = t.panels;
    }), this.model = M, (now || this.sky === null) && (this.sky = M.sky, this.view = null);
  }
  frame(now, dt) {
    const { W, model: M } = this;
    if (!M) return;
    if (this.lost) throw new Error("the 3D picture was lost");
    const still = calm.matches;
    this.t += dt;
    const t = still ? 6 : this.t, k = still ? 1 : 1 - Math.exp(-dt * 2.6), quick = still ? 1 : 1 - Math.exp(-dt * 7);
    Math.abs(M.sky - this.sky) > 1e-3 ? this.sky += clamp((M.sky - this.sky) * k, -dt * 1.6, dt * 1.6) : this.sky = M.sky;
    const s = W.applySky(this.scene, this.lights, this.sky);
    if (M.dome) {
      const d = W.skyAt(this.sky + M.dome), U = this.lights.U;
      U.uTop.value.set(d.top), U.uMid.value.set(d.mid), U.uLow.value.set(d.bottom);
    }
    this.scene.fog.color.lerp(new this.THREE.Color(s.bottom), 0.35), this.hush += ((M.room ? 1 : 0) - this.hush) * (still || M.jump ? 1 : k), this.lights.hemi.intensity *= 1 - 0.66 * this.hush, this.lights.sun.intensity *= 1 - 0.6 * this.hush, this.homeG.visible = M.mode === "ready" || !!M.home;
    const rings = [], radii = [], glow = [];
    this.homeG.visible && (this.sail(t), rings.push({ x: 0, z: 0 }), radii.push(this.shoreR * 0.94), this.homeR.forEach((r) => W.poseRobot(r, { lamp: 0.75, face: Math.atan2(this.floater.position.x - r.position.x, Math.max(2.5, this.floater.position.z - r.position.z + 9)) })), W.poseRobot(this.rider, { lamp: 1, face: 0 }), this.homeP.forEach((p) => W.posePanel(p, { lit: 1 })), glow.push({ pos: { x: this.floater.position.x, y: 2.6, z: this.floater.position.z }, color: SEATS[3], power: 0.7, size: 1.4 }));
    for (const T of [...this.tables.values()]) {
      if (T.rise = T.gone ? T.rise - (T.robots.size ? 0 : dt * 1.2) : Math.min(1, T.rise + dt * 0.75), T.rise <= 0 || T.gone && still) {
        this.remove(T);
        continue;
      }
      T.x += (T.tx - T.x) * k, T.z += (T.tz - T.z) * k, T.g.position.set(T.x, -3.4 * (1 - ease(T.rise)), T.z);
      for (const [s2, q] of [...T.robots]) {
        if (q.gone) {
          if (q.grow -= dt * 3, q.grow <= 0) {
            this.unseat(T, s2);
            continue;
          }
        } else T.rise > 0.8 && (q.grow = Math.min(1, q.grow + dt * 2.2));
        q.x += (q.tx - q.x) * quick, q.z += (q.tz - q.z) * quick, q.lamp += (q.on - q.lamp) * quick, q.hop = Math.min(1, q.hop + dt * 1.7), q.shade += (q.dim - q.shade) * quick;
        const g = Math.max(1e-3, 1.2 * (1 - (1 - q.grow) ** 3));
        q.node.scale.setScalar(g), q.node.visible = q.grow > 0, q.node.position.set(q.x, 0, q.z), W.poseRobot(q.node, { lamp: q.lamp, face: q.face, dim: q.shade, hop: q.hop < 1 ? q.hop : 0 }), q.glow.visible = q.lamp > 0.02, q.glow.material.opacity = q.lamp * 0.8, q.glow.scale.setScalar(3.9), q.glow.position.set(q.x, 2.25 + (q.hop < 1 ? 0.6 * Math.sin(Math.PI * q.hop) : 0), q.z + 0.5);
      }
      let sum = 0;
      T.panels.forEach((p, i) => {
        const want = T.lit[i] ?? 0;
        p.lit = p.lit === void 0 || still ? want : p.lit + (want - p.lit) * quick, W.posePanel(p, { lit: p.lit }), sum += p.lit;
      }), rings.push({ x: T.x, z: T.z }), radii.push(T.shore * 0.95 * ease(T.rise)), glow.push({ pos: { x: T.x, y: 1.3, z: T.z + 3.2 }, color: "#ffab4e", power: (0.1 + 0.34 * s.moon) * sum / 5, size: 2.4 });
    }
    M.room && this.poseRoom(M.room, s, rings, radii, glow);
    const target = this.planned.f, V = this.view || (this.view = { ...target, ...M.safe });
    for (const [key, v] of Object.entries({ ...target, ...M.safe })) V[key] += (v - V[key]) * k;
    const drift = still ? 0 : Math.sin(t * 0.09) * 0.35, cam = this.cam, w = innerWidth, h = innerHeight, D = V.dist * (M.room && !still ? 1.07 - 0.07 * M.room.push : 1), hi = Math.sin(V.pitch) * D, back = Math.cos(V.pitch) * D;
    cam.aspect = V.w / V.h, cam.setViewOffset(V.w, V.h, -V.x, -V.y, w, h), cam.position.set(V.tx + drift, hi, V.tz + back), cam.lookAt(V.tx + drift, 0, V.tz);
    const f = V.h / 2 / Math.tan(FOV * Math.PI / 360), yh = M.horizon, up = Math.atan((V.y + V.h / 2 - yh) / f), dip = V.pitch - up, edge = hi / Math.sin(dip), depth = edge * Math.cos(up);
    this.sea.position.z = cam.position.z - hi / Math.tan(dip) + SEA / 2, this.scene.fog.near = depth - (depth - D) * 0.42, this.scene.fog.far = depth * 1.015, W.poseSea(this.sea, { clock: t, ringCenters: rings, ringRadius: radii, ringGap: M.mode === "ready" ? 1.5 : 0.95, lights: glow }), this.lights.sun.target.position.set(V.tx, 0, V.tz), this.lights.sun.position.x += V.tx, this.lights.sun.position.z += V.tz, W.setMoon(new this.THREE.Vector3((0.62 * w - w / 2) / (0.42 * h), (yh - 0.082 * h) / (0.42 * h), -1));
    const sc = this.skyCam;
    sc.aspect = w / h, sc.fov = 2 * Math.atan(0.5 / 0.42) * 180 / Math.PI, sc.setViewOffset(w, h, 0, h / 2 - yh, w, h), sc.position.set(0, 0, 0), sc.lookAt(0, 0, -1), this.r.clear(), this.r.render(this.above, sc), this.r.clearDepth(), this.r.render(this.scene, cam), this.slow = dt > 0.045 ? this.slow + dt : Math.max(0, this.slow - dt * 2), this.slow > 3 && this.ratio > 1 && (this.ratio = 1, this.slow = 0, this.resize());
  }
  drawn() {
    const o = Object.fromEntries([...this.tables].map(([id, T]) => [id, [T.robots.size, T.panels.length]])), H = this.hall;
    return H && (o.room = { panels: H.panels.filter((p) => p.visible).length, lit: H.lit.filter((x) => x > 0.5).length }), ((o2) => o2)(o, this);
  }
  spot(id) {
    const T = this.tables.get(id);
    if (!T || T.rise < 0.9) return null;
    const v = new this.THREE.Vector3(T.x + 0.2, 0, T.z + R + 0.6).project(this.cam);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };
  }
  end() {
    try {
      this.r.dispose();
    } catch {
    }
    $("world").replaceChildren();
  }
}
class Die3D {
  constructor(W, THREE, host) {
    const r = this.r = W.setupRenderer(new THREE.WebGLRenderer({ antialias: !0 }));
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)), r.setSize(880, 660, !1), host.replaceChildren(r.domElement), this.W = W, this.scene = new THREE.Scene(), this.cam = new THREE.PerspectiveCamera(27, 880 / 660, 0.5, 400), this.lights = W.makeLights(this.scene, { reach: 8, fogNear: 30, fogFar: 90, shadowSize: 2048 }), this.sea = W.sea(400);
    const isle = W.slabIsland({ radius: 3.7, seed: 8, aspect: 1.3, layers: 3 });
    this.shore = isle.userData.shoreR, this.die = W.die(2.5), this.die.position.set(0, isle.userData.topY, -0.2), this.scene.add(this.sea, isle, this.die);
  }
  draw(face, u, sky, t) {
    this.W.applySky(this.scene, this.lights, sky), this.W.poseDie(this.die, { face, spin: u, drop: 5.2, tilt: 0.86, lift: 0.35 }), this.W.poseSea(this.sea, { clock: t, ringCenters: [{ x: 0, z: 0 }], ringRadius: this.shore * 0.95, ringGap: 1.2 });
    const k = ease((u - 0.62) / 0.38), top = this.die.position.y, c = this.cam;
    c.position.set(0, 10.6 + (top + 8.3 - 10.6) * k, 13.4 + (8.2 - 13.4) * k), c.lookAt(0, 1.55 + (top + 1.95 - 1.55) * k, -0.2 * k), this.r.render(this.scene, c);
  }
}
const FLAT_SKY = { ready: ["#a58bb0", "#1f4f82"], lobby: ["#a58bb0", "#1f4f82"], talk: ["#7d5f95", "#1d376a"], act: ["#16244f", "#132650"], dawn: ["#e9c3ad", "#2a5a88"], end: ["#16244f", "#132650"] }, pipAt = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] }, flatRobot = (c, x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-9" y="-9" width="7" height="9" fill="#454d63"/><rect x="2" y="-9" width="7" height="9" fill="#454d63"/>
  <rect x="-13" y="-31" width="26" height="23" rx="3" fill="${c}"/><rect x="-18" y="-62" width="36" height="30" rx="4" fill="${c}"/><rect x="-18" y="-62" width="36" height="30" rx="4" fill="#fff" opacity=".28"/>
  <rect x="-14" y="-54" width="28" height="14" rx="2.5" fill="#141a2b"/><rect x="-9" y="-51" width="5" height="8" fill="#e9f7ff"/><rect x="4" y="-51" width="5" height="8" fill="#e9f7ff"/>
  <circle class="lamp halo" cx="0" cy="-70" r="15" fill="#ffd27a" opacity="0"/><rect class="lamp bulb" x="-5" y="-76" width="10" height="13" rx="2" fill="${c}" opacity=".55"/></g>`, flatIsle = (w, h) => `<rect x="4" y="16" width="${w - 8}" height="${h - 14}" rx="30" fill="none" stroke="#cfe6ee" stroke-opacity=".28" stroke-width="3"/>
  <rect x="14" y="40" width="${w - 28}" height="${h - 50}" rx="22" fill="#c3ad83"/><rect x="24" y="34" width="${w - 48}" height="${h - 56}" rx="18" fill="#e3d2ae"/><rect x="36" y="28" width="${w - 72}" height="${h - 66}" rx="14" fill="#f3ecdf"/>
  <rect class="dark" x="14" y="28" width="${w - 28}" height="${h - 38}" rx="22" fill="#132650" opacity="0"/>`;
class Flat {
  constructor() {
    this.el = document.createElement("div"), this.el.className = "flat", $("world").replaceChildren(this.el), this.t = new Map(), this.flat = !0;
  }
  resize() {
    this.sig = null, this.model && this.set(this.model);
  }
  set(M) {
    this.model = M;
    const [air, sea] = FLAT_SKY[M.stage] || FLAT_SKY.act, u = rem();
    this.el.style.backgroundColor = sea, this.el.style.backgroundImage = `linear-gradient(${air}, ${air})`, this.el.style.backgroundSize = `100% ${M.horizon}px`, this.el.style.backgroundRepeat = "no-repeat";
    const ids = M.tables.map((t) => t.id);
    for (const [id, o] of [...this.t]) (!ids.includes(id) || M.jump) && (o.el.remove(), this.t.delete(id));
    M.mode === "ready" || M.home ? this.home || this.title() : this.home && (this.home.remove(), this.home = null), this.hall(M), this.home && Object.assign(this.home.style, { left: M.safe.x + "px", top: M.safe.y + "px", width: M.safe.w + "px", height: M.safe.h + "px" });
    let best = { s: 0 };
    for (let c = 1; c <= Math.min(6, ids.length); c++) {
      const rows = rowsOf(ids.length, c), s = Math.min(M.safe.w / (c * 372), M.safe.h / (rows.length * 232), 2.1 * u / 10);
      s > best.s + 1e-6 && (best = { s, rows });
    }
    let i = 0;
    (best.rows || []).forEach((k, r) => {
      for (let c = 0; c < k; c++, i++) {
        const t = M.tables[i], n = t.seats.length, key = t.seats.join("");
        let o = this.t.get(t.id);
        o || (o = { el: document.createElementNS("http://www.w3.org/2000/svg", "svg") }, o.el.setAttribute("class", "isle"), o.el.setAttribute("viewBox", "0 0 360 222"), this.el.append(o.el), this.t.set(t.id, o)), o.key !== key && (o.key = key, o.el.innerHTML = flatIsle(360, 222) + `<rect x="30" y="118" width="6" height="34" fill="#8f6d49"/><rect x="8" y="68" width="52" height="56" rx="5" fill="#1c2946"/><rect x="13" y="73" width="42" height="46" rx="2" fill="#fbf4e4"/><text x="34" y="111" text-anchor="middle" font-size="42" font-weight="800" fill="#16213d">${t.id}</text>` + t.seats.map((s, j) => flatRobot(SEATS[+s - 1], 196 + (j - (n - 1) / 2) * (n > 4 ? 52 : 58), 128, 1.08)).join("") + t.seats.map((s, j) => `<g transform="translate(${196 + (j - (n - 1) / 2) * 47} 157) skewX(-6)"><rect x="-21" y="-15" width="42" height="30" rx="3" fill="#2b4a86"/><rect class="cell" x="-17" y="-11" width="34" height="22" fill="#06080f"/><path d="M-6 -11V11M6 -11V11M-17 0H17" stroke="#0d1730" stroke-width="2"/></g>`).join(""), o.lamps = [...o.el.querySelectorAll("g > .halo")], o.bots = o.lamps.map((e) => e.parentNode), o.dark = o.el.querySelector(".dark"), o.bulbs = [...o.el.querySelectorAll("g > .bulb")], o.cells = [...o.el.querySelectorAll(".cell")]), t.seats.forEach((s, j) => {
          o.lamps[j].style.opacity = t.lamps[s] ? 0.95 : 0, o.bulbs[j].style.opacity = t.lamps[s] ? 1 : 0.55, o.bulbs[j].style.fill = t.lamps[s] ? "#fff1cf" : "";
        }), o.dark.style.opacity = M.stage === "act" || M.stage === "end" ? 0.6 : 0, o.bots.forEach((e, j) => {
          e.style.opacity = M.stage === "act" && !t.lamps[t.seats[j]] ? 0.42 : 1;
        }), o.cells.forEach((e, j) => {
          const l = t.panels[j] ?? 0;
          e.style.fill = l > 0.6 ? "#ffc65e" : l > 0.1 ? "#a87a35" : "#06080f";
        });
        const w = 360 * best.s, h = 222 * best.s, x = M.safe.x + M.safe.w / 2 + (c - (k - 1) / 2) * 372 * best.s - w / 2, y = M.safe.y + M.safe.h / 2 + (r - (best.rows.length - 1) / 2) * 232 * best.s - h / 2;
        Object.assign(o.el.style, { width: w + "px", height: h + "px", left: x + "px", top: y + "px" }), o.at = { x: x + w * 0.545, y: y + h * 0.93 };
      }
    });
  }
  hall(M) {
    if (!M.room) {
      this.big && (this.big.el.remove(), this.big = null);
      return;
    }
    const R2 = M.room;
    let o = this.big;
    if (!o || o.n !== R2.n) {
      o && o.el.remove();
      const L = roomSpots(R2.n), U = 26, Y = 17.5, w2 = 2 * (L.hw + 2.6) * U, h2 = 2 * (L.hd + 2.2) * Y + 40, cx = w2 / 2, cy = h2 / 2 + 14, el = document.createElementNS("http://www.w3.org/2000/svg", "svg"), box = (d, c, rx, more = "") => `<rect x="${d}" y="${d * 0.62 + 6}" width="${w2 - 2 * d}" height="${h2 - d * 1.24 - 12}" rx="${rx}" fill="${c}" ${more}/>`;
      el.setAttribute("class", "isle"), el.setAttribute("viewBox", `0 0 ${w2} ${h2}`), el.innerHTML = `<defs><radialGradient id="warm"><stop offset="0" stop-color="#ffb558" stop-opacity=".62"/><stop offset=".45" stop-color="#ff9a3c" stop-opacity=".24"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient></defs>
        ${box(-14, "none", 62, 'stroke="#cfe6ee" stroke-opacity=".26" stroke-width="3"')}${box(6, "#6f6b74", 50)}${box(20, "#85817f", 42)}${box(34, "#9a958e", 34)}` + L.watch.map((p) => flatRobot(p.color, cx + p.x * U, cy + p.z * Y, 0.86)).join("") + L.at.map((p, i) => ({ p, i })).sort((a, b) => a.p.z - b.p.z).map(({ p, i }) => `<g data-i="${i}"><ellipse class="sun" cx="${cx + p.x * U}" cy="${cy + p.z * Y + 4}" rx="66" ry="46" fill="url(#warm)"/><g transform="translate(${cx + p.x * U} ${cy + p.z * Y - 14}) rotate(${-p.rot * 14})">
          <rect x="-3" y="10" width="6" height="12" fill="#22304f"/><rect x="-25" y="-17" width="50" height="34" rx="3.5" fill="#2b4a86"/><rect x="-21" y="-13" width="42" height="26" fill="#06080f"/><rect class="sun" x="-21" y="-13" width="42" height="26" fill="#ffc65e"/><path d="M-7 -13V13M7 -13V13M-21 0H21" stroke="#0d1730" stroke-width="2"/></g></g>`).join(""), this.el.append(el), o = this.big = { el, n: R2.n, w: w2, h: h2, lit: Array(R2.n).fill(null), spots: [...el.querySelectorAll("g[data-i]")].map((g) => ({ g, i: +g.dataset.i, sun: [...g.querySelectorAll(".sun")] })) };
    }
    const s = Math.min(M.safe.w / o.w, M.safe.h / o.h, 0.26 * rem()), w = o.w * s, h = o.h * s;
    Object.assign(o.el.style, { width: w + "px", height: h + "px", left: M.safe.x + (M.safe.w - w) / 2 + "px", top: M.safe.y + (M.safe.h - h) / 2 + 40 * (1 - ease(R2.rise)) + "px", opacity: ease(R2.rise) });
    for (const p of o.spots) {
      const l = Math.round(R2.lit[p.i] * 50) / 50 + (R2.here[p.i] ? 0 : 2);
      o.lit[p.i] !== l && (o.lit[p.i] = l, p.g.style.visibility = R2.here[p.i] ? "" : "hidden", p.sun.forEach((e) => {
        e.style.opacity = R2.lit[p.i];
      }));
    }
  }
  title() {
    const go = calm.matches ? 'transform="translate(500 330)"' : "";
    this.home = document.createElementNS("http://www.w3.org/2000/svg", "svg"), this.home.setAttribute("class", "isle"), this.home.setAttribute("viewBox", "0 0 620 420"), this.home.innerHTML = `<ellipse cx="300" cy="225" rx="285" ry="170" fill="none" stroke="#cfe6ee" stroke-opacity=".35" stroke-width="3"/><g transform="translate(110 90) scale(1.08 1.12)">${flatIsle(360, 222)}</g>
      ${flatRobot(SEATS[0], 220, 222, 1.3)}${flatRobot(SEATS[1], 300, 212, 1.3)}${flatRobot(SEATS[2], 380, 222, 1.3)}
      <g ${go}>${calm.matches ? "" : '<animateMotion dur="21s" repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;.1;.9;1" calcMode="linear" path="M470 305 C560 250 640 120 480 70 C330 20 60 60 25 200 C0 340 200 400 330 392 C420 388 450 340 470 305"/>'}
        <rect x="-46" y="-8" width="92" height="16" rx="4" fill="#c9a77a"/><rect x="-46" y="-1" width="92" height="2" fill="#8f6d49"/>${flatRobot(SEATS[3], 0, -8, 1.15)}</g>`, this.el.append(this.home);
  }
  frame() {
  }
  drawn() {
    const o = Object.fromEntries([...this.t].map(([id, x]) => [id, [x.bots.length, x.cells.length]])), H = this.big;
    return H && (o.room = { panels: H.lit.filter((x) => x < 1.5).length, lit: H.lit.filter((x) => x > 0.5 && x < 1.5).length }), ((o2) => o2)(o, this);
  }
  spot(id) {
    const o = this.t.get(id);
    return o && o.at;
  }
}
class DieFlat {
  constructor(host) {
    host.innerHTML = '<svg viewBox="0 0 880 660"><rect width="880" height="660" fill="#1d376a"/><rect x="150" y="120" width="580" height="480" rx="60" fill="#e3d2ae"/><rect x="180" y="100" width="520" height="460" rx="48" fill="#f3ecdf"/><g id="fd"><rect x="-150" y="-150" width="300" height="300" rx="44" fill="#fff" stroke="#101a35" stroke-width="10"/><g></g></g></svg>', this.g = host.querySelector("#fd");
  }
  draw(face, u) {
    const roll = u < 0.8, f = roll ? 1 + Math.floor(u * 17 * (1.6 - u)) % 6 : face, a = roll ? (1 - u) * 340 : 0;
    this.g.setAttribute("transform", `translate(440 ${330 - (roll ? Math.abs(Math.sin(u * 9)) * 90 * (1 - u) : 0)}) rotate(${a})`), this.f !== f && (this.f = f, this.g.lastChild.innerHTML = pipAt[f].map(([x, y]) => `<circle cx="${x * 78}" cy="${y * 78}" r="27" fill="#101a35"/>`).join(""));
  }
}
let world = null, dieView = null;
const page = { key: null, resumed: !0, roll: null, game: null, show: null, flash: null }, ROLL = 3e3, OPEN = 5400, AGAIN = 2800, NIGHT_MS = 1500, QUIET = 1800, STAY = 3400;
function startShow(v, again) {
  const n = Math.max(0, ...v.replay.map((N) => N.seats)), nights = v.replay.map((N) => {
    const out = Array(n).fill(1 / 0), d = N.dark, from = N.last ? QUIET : 480, span = d < 2 ? 0 : N.last ? Math.min(8600, 440 * (d - 1)) : 430;
    return shuffled(N.seats).slice(0, d).forEach((p, j) => {
      const x = d < 2 ? 0 : j / (d - 1);
      out[p] = from + span * (N.last ? x + 0.55 * Math.sin(2 * Math.PI * x) / (2 * Math.PI) : x);
    }), { n: N.n, last: N.last, seats: N.seats, out, ms: N.last ? from + span + STAY : NIGHT_MS };
  });
  page.show = { t0: performance.now(), n, nights, open: again ? AGAIN : OPEN, again: !!again, card: !n }, page.show.all = page.show.open + nights.reduce((a, N) => a + N.ms, 0);
}
function showAt(now) {
  const S = page.show;
  if (!S) return null;
  if (S.card) return { part: "card" };
  let t = now - S.t0;
  if (t < S.open) return { part: "open", ms: t };
  t -= S.open;
  for (let i = 0; i < S.nights.length; i++) {
    const d = S.nights[i].ms;
    if (t < d) return { part: "night", i, ms: t };
    t -= d;
  }
  return S.card = !0, { part: "card" };
}
function roomAt(now) {
  const at = showAt(now), S = page.show;
  if (!at || !S.n) return null;
  const go = (t, d) => calm.matches ? +(t >= 0) : ease(t / d), i = at.part === "open" ? 0 : at.part === "card" ? S.nights.length - 1 : at.i, N = S.nights[i], was = S.nights[i - 1], rise = calm.matches || S.again || at.part !== "open" ? 1 : clamp((at.ms - 1e3) / 1500), lit = [], here = [];
  for (let p = 0; p < S.n; p++)
    here.push(p < N.seats ? 1 : 0), lit.push(p >= N.seats ? 0 : at.part === "open" ? go(at.ms - (S.again ? 200 : 2500) - p / S.n * 1200, 600) : at.part === "card" ? N.out[p] < 1 / 0 ? 0 : 1 : (was && was.out[p] < 1 / 0 ? go(at.ms, N.last ? 700 : 300) : 1) * (1 - go(at.ms - N.out[p], N.last ? 700 : 260)));
  return { n: S.n, seats: N.seats, rise, lit, here, push: clamp((now - S.t0) / S.all) };
}
const filled = (j) => Object.fromEntries(Object.entries(j).filter(([, s]) => s.length)), SKY = { ready: 0.62, lobby: 0.62, talk: 1.14, act: 2, dawn: 2.86, end: 2 };
function model(v, now) {
  const u = rem(), W = innerWidth, H = innerHeight, side = v.stage === "lobby", title = v.stage === "ready", safe = title ? { x: W * 0.42, y: 24 * u, w: W * 0.565, h: H - 27 * u } : side ? { x: 78 * u, y: 20 * u, w: W - 80.5 * u, h: H - 31.5 * u } : { x: 4 * u, y: 24.5 * u, w: W - 8 * u, h: H - 27.5 * u };
  if (v.stage, v.stage === "end") return { mode: "room", stage: "end", tables: [], room: roomAt(now), safe: { x: 4 * u, y: 25 * u, w: W - 8 * u, h: H - 28 * u }, horizon: 21.5 * u, sky: v.night * 4 + SKY.end, dome: 0, jump: !1 };
  const list = title ? {} : side || v.night === 0 ? filled(v.joined) : Object.fromEntries(Object.keys(v.tables).map((t) => [t, v.tables[t].seats])), base = v.stage === "act" ? 0.5 : v.stage === "dawn" ? 0.42 : 1, tables = Object.keys(list).sort().map((id) => {
    const seats = list[id], T = v.tables[id], lamps = {};
    return seats.forEach((s) => {
      lamps[s] = v.stage === "act" && !!(T && T.tapped[s]);
    }), { id, seats, lamps, alone: seats.length < 2, panels: Array(seats.length).fill(base) };
  }), day = v.stage === "ready" || v.stage === "lobby" ? 0 : Math.max(0, v.night);
  return { mode: title ? "ready" : "game", stage: v.stage, tables, safe, horizon: (title ? 18 : side ? 17.5 : 21.5) * u, sky: day * 4 + SKY[v.stage], dome: v.stage === "ready" || side ? 0.36 : 0, jump: !1 };
}
const set = (id, s) => {
  const e = $(id);
  e.textContent !== s && (e.textContent = s);
}, show = (id, on) => {
  const e = $(id);
  e.hidden === on && (e.hidden = !on);
};
function words(v, now) {
  const night = v.practice ? "Practice night" : "Night " + v.night, rolling = page.roll && now < page.roll.until;
  if (v.stage === "ready") return { head: "The Island Sends You Back", sub: "Press the right arrow to open the lobby." };
  const name = v.last ? night + ", the last night" : night;
  if (v.stage === "talk")
    return rolling ? { kick: night, head: "The die is rolling.", sub: "A six means tonight is the last night." } : { kick: v.called ? "Class time is up." : v.die === 6 ? "The die rolled a six." : v.die ? "Not a six. There will be another night." : "", head: name, sub: "Talk out loud. Whisper on your phone." };
  if (v.stage === "act") return { head: name, html: `Choose on your phone. <b>${v.tapped}</b> of <b>${v.total}</b> locked in` };
  if (v.stage === "dawn") return v.waiting ? { head: "Practice is over. Any questions?", sub: "Look at your phone.", small: "Right arrow: start night 1" } : { head: name, sub: "It is morning. Look at your phone." };
  const at = showAt(now);
  if (at && at.part === "night") {
    const N = page.show.nights[at.i];
    return { kick: "The game is over.", head: "Night " + N.n + (N.last ? ", the last night" : ""), sub: "A dark panel was robbed." };
  }
  return { kick: "", head: "The game is over.", sub: at && at.part === "open" && at.ms > (page.show.again ? 0 : 2300) ? "Every panel in the room, in no order." : "" };
}
const flatPanel = (x, y, k, on) => `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-3" y="12" width="6" height="12" fill="#8d95a8"/><rect x="-14" y="23" width="28" height="4" fill="#a8925f"/><path d="M-25 -17H25L31 14H-31z" fill="#3a5c9e"/><path d="M-22 -14H22L27 11H-27z" fill="${on ? "#ffbe55" : "#0b1020"}"/><path d="M-7.6 -14L-9.4 11M7.6 -14L9.4 11M-24.5 -2H24.5" stroke="#14244c" stroke-width="2.4"/></g>`, PICS = {
  stay: () => flatRobot(SEATS[0], 20, 62, 0.8) + flatPanel(82, 33, 1.1, !0),
  steal: () => flatRobot(SEATS[0], 20, 62, 0.8) + flatRobot(SEATS[1], 78, 62, 0.5) + flatPanel(112, 45, 0.62, !0) + '<path d="M112 22C96 4 66 4 48 16" fill="none" stroke="#c2491d" stroke-width="5" stroke-linecap="round"/><path d="M39 22l16-1-9-13z" fill="#c2491d"/>',
  robbed: () => flatRobot(SEATS[0], 20, 62, 0.8) + flatPanel(82, 33, 1.1, !1)
}, ruleBoard = (P2) => P2.pictures.map((p) => `<li class="pic"><svg viewBox="0 0 136 64" aria-hidden="true">${PICS[p.id]()}</svg><span><b>${esc(p.head)}</b>${esc(p.text)}</span><i>${esc(p.n)}</i></li>`).join("") + P2.lines.map((l) => `<li class="line">${esc(l.text)}</li>`).join("");
let qrUrl = null;
function lobby(v) {
  const u = new URL("play.html", location.href);
  if (u.search = "?b=" + v.fp + (qs.has("practice") ? "&practice" : ""), qrUrl !== u.href) {
    qrUrl = u.href, $("url").textContent = u.href.replace(/^https?:\/\//, ""), $("rules").innerHTML = Rules.ruleParts ? ruleBoard(Rules.ruleParts()) : Rules.ruleCard().map((l) => "<li>" + esc(l) + "</li>").join("");
    const J = $("join");
    J.classList.toggle("tight", !1), !Rules.ruleParts && $("rules").getBoundingClientRect().bottom > J.getBoundingClientRect().bottom - 2.1 * rem() && J.classList.add("tight");
    try {
      $("qr").innerHTML = qrSvg(qrUrl);
    } catch {
      $("qr").textContent = "Type the address below.";
    }
  }
  const t = Object.keys(filled(v.joined)), n = t.reduce((a, k) => a + v.joined[k].length, 0);
  n && /Nobody has joined/.test($("toast").textContent) && (toastUntil = 0);
  const two = t.filter((k) => v.joined[k].length === 2).length;
  set("joined", n ? many(n, "player") + " at " + many(t.length, "table") : "Waiting for the first table"), set("typing", v.typed ? "Whispers: ready-made lines, or type your own." : "Whispers: ready-made lines only.");
}
function chart(S) {
  const N = S.byNight, W = 940, H = 660, L = 20, base = 566, top = 60, max = Math.max(1, ...N.map((r) => r.thefts)), step = (W - 2 * L) / N.length, w = Math.min(96, step * 0.66), every = Math.ceil(N.length / 16);
  let s = `<title>Thefts each night: ${N.map((r) => "night " + r.n + ", " + r.thefts).join("; ")}</title>`;
  N.forEach((r, i) => {
    const x = L + step * (i + 0.5), h = (base - top) * r.thefts / max, q = Math.min(8, h), f = N.length > 14 && !r.last ? 28 : 40;
    h > 0 && (s += `<path d="M${x - w / 2} ${base}V${base - h + q}q0 ${-q} ${q} ${-q}H${x + w / 2 - q}q${q} 0 ${q} ${q}V${base}z" fill="${r.last ? "#c2491d" : "#2f6c98"}"/>`), s += `<text x="${x}" y="${base - h - 16}" text-anchor="middle" font-size="${f}" font-weight="800">${r.thefts}</text>`, (i % every === 0 || r.last) && (s += `<text x="${x}" y="${base + 40}" text-anchor="middle" font-size="32" font-weight="700">${N.length <= 6 ? "Night " : ""}${r.n}</text>`), r.last && (s += `<text x="${Math.min(x, W - 78)}" y="${base + 80}" text-anchor="middle" font-size="30" font-weight="800">last night</text>`);
  }), s += `<path d="M0 ${base}H${W}" stroke="#101a35" stroke-width="3"/>`, N.length > 6 && (s += `<text x="0" y="${base + 80}" font-size="30" font-weight="600" style="fill:#46506b">Night</text>`), $("chart").innerHTML = s;
}
function card(v) {
  const S = v.summary, b = S.beforeLast, l = S.lastNight, row = (a, x, c) => `<div><span>${a}</span> <b>${x}</b>${c ? " <small>" + c + "</small>" : ""}</div>`;
  chart(S), $("facts").innerHTML = (b.choices ? row("Before the last night:", many(b.thefts, "theft") + " in " + many(b.choices, "choice")) : "") + (l ? row("Last night:", l.thefts + " of " + l.choices + " stole", l.robbed === 1 ? "1 panel went dark" : l.robbed + " panels went dark") : "") + row("Promises to stay:", `${S.promises} made, ${S.broken} broken`, "using the ready-made line") + row("Average points:", S.average.toFixed(1)) + row("If everyone had always stayed:", S.allStay);
}
let toastUntil = 0, lastError = null;
function toast(msg, bad, ms = 5e3) {
  $("toast").textContent = msg, $("toast").className = bad ? "bad" : "", show("toast", !0), toastUntil = performance.now() + ms;
}
function track(v, now) {
  const key = v.gameId + "|" + v.stage + "|" + v.night;
  if (key === page.key) return;
  const loaded = page.key === null || page.resumed;
  page.key = key, page.roll = null, page.game !== v.gameId && (page.game && (page.fresh = !0), page.game = v.gameId, page.show = null), v.stage === "talk" && v.die && (page.roll = { face: v.die, from: now, until: loaded ? now : now + (calm.matches ? 1200 : ROLL) }), v.stage === "talk" && !v.die && !loaded && ($("curtain").className = v.practice ? "on practice" : "on", set("newnight", v.practice ? "Practice night" : "Night " + v.night), set("newnote", v.practice ? "Try it out. No points." : v.last ? "This is the last one." : v.night === 1 ? "Now your points count." : ""), page.curtain = now + 1900), v.stage === "end" ? startShow(v) : page.show = null, v.stage === "end" && card(v);
}
function hud() {
  if (!B || !page.on) return;
  const v = B.view(), now = performance.now();
  track(v, now);
  const w = words(v, now), side = v.stage === "lobby", at = v.stage === "end" ? showAt(now) : null;
  page.curtain && (now >= page.curtain || v.stage !== "talk") && (page.curtain = 0, $("curtain").className = ""), show("band", !!v.practice && ["talk", "lead", "act", "dawn"].includes(v.stage)), show("join", side), show("lobbytop", side), show("lobbyfoot", side), show("top", !side), side ? lobby(v) : (set("kicker", w.kick || ""), $("kicker").style.display = w.kick || v.stage !== "ready" ? "" : "none", set("head", w.head), set("small", w.small || ""), show("small", !!w.small), w.html ? $("sub").innerHTML !== w.html && ($("sub").innerHTML = w.html) : set("sub", w.sub || "")), show("news", !!w.news), w.news && ($("news").firstChild.textContent = w.news[0], $("news").lastChild.textContent = w.news[1]), document.body.className = [v.stage, "", page.roll && now >= page.roll.until ? "die" : "", at && at.part === "card" ? "card" : "", $("band").hidden ? "" : "practice"].filter(Boolean).join(" "), $("card").classList.toggle("on", !!at && at.part === "card");
  const timed = (v.stage === "talk" || v.stage === "lead" || v.stage === "act" || v.stage === "dawn" && !v.waiting) && v.left !== null;
  show("clock", timed || v.paused), set("time", timed ? Math.floor(v.left / 60) + ":" + String(v.left % 60).padStart(2, "0") : ""), $("time").className = timed && v.left <= 5 ? "low" : "", set("clocknote", v.paused ? "Paused" : ""), show("lastmark", v.lastCalled);
  const wrong = v.error && /^Connection/.test(v.error) ? "Connection problem. Trying again." : v.error;
  wrong && (wrong !== lastError || now > toastUntil && !/^Nobody/.test(wrong)) && toast(wrong, !0, /^Nobody/.test(wrong) ? 5e3 : 1e9), !wrong && lastError && (toastUntil = /^Connection/.test(lastError) ? now + 2200 : 0), lastError = wrong, now > toastUntil && show("toast", !1);
}
let before = 0;
function tick(now) {
  const t = performance.now(), dt = clamp((t - before) / 1e3, 1e-3, 0.1);
  if (before = t, page.on) {
    const v = B.view();
    if (track(v, t), (v.stage === "end" || page.roll) && hud(), world) {
      const M = model(v, t);
      M.jump = !!page.resumed || !!page.fresh, page.resumed = page.fresh = !1;
      try {
        world.set(M), world.frame(t, dt);
      } catch (e) {
        goFlat(e);
      }
      tags(M);
    }
    rollDie(v, t);
  }
  requestAnimationFrame(tick);
}
function rollDie(v, now) {
  const D = $("dice"), P2 = page.roll;
  if (D.classList.toggle("on", !!P2 && !!dieView), !P2 || !dieView) return;
  const done = now >= P2.until;
  if (D.classList.toggle("slot", done), P2.drawn) return;
  const len = P2.until - P2.from, u = len ? (now - P2.from - 250) / (len - 700) : 1;
  try {
    dieView.draw(P2.face, clamp(u), world.sky ?? 1, now / 1e3);
  } catch {
    dieView = new DieFlat(D), dieView.draw(P2.face, clamp(u));
  }
  u >= 1 && done && (P2.drawn = !0);
}
const tagEls = new Map();
function tags(M) {
  const want = new Set(M.tables.filter((t) => t.alone).map((t) => t.id));
  for (const [id, e] of tagEls) want.has(id) || (e.remove(), tagEls.delete(id));
  for (const id of want) {
    const p = world.spot(id);
    let e = tagEls.get(id);
    if (!p) {
      e && (e.hidden = !0);
      continue;
    }
    e || (e = document.createElement("div"), e.className = "tag", e.textContent = "needs 2", $("tags").append(e), tagEls.set(id, e)), e.hidden = !1, e.style.left = p.x + "px", e.style.top = p.y + "px";
  }
}
function goFlat(why) {
  why && console.warn("Flat drawing: " + (why.message || why)), world && world.end && world.end(), world = new Flat(), dieView = new DieFlat($("dice")), window.NIGHT_BOARD.world = "flat", page.roll && (page.roll.drawn = !1);
}
function openWorld() {
  if (qs.has("flat")) return goFlat();
  const late = new Promise((_, no) => setTimeout(() => no(new Error("the 3D parts took too long")), 12e3));
  return Promise.race([Promise.all([import("three"), import("./night-world.js"), null]), late]).then(([THREE, W]) => {
    world = new World3D(THREE, W), dieView = new Die3D(W, THREE, $("dice")), window.NIGHT_BOARD.world = "3d";
  }).catch(goFlat);
}
let over = null;
function pop(html, yes) {
  over = { yes: yes || null }, $("box").innerHTML = html + (yes ? '<div><button class="yes" type="button">Yes (Y)</button><button type="button">No (Esc)</button></div>' : ""), yes && ($("box").querySelector(".yes").onclick = (e) => {
    e.stopPropagation(), say();
  }), show("overlay", !0);
}
function shut() {
  const f = over && over.after;
  over = null, show("overlay", !1), f && f();
}
function say() {
  const f = over && over.yes;
  shut(), f && f();
}
$("overlay").addEventListener("click", () => {
  over && !over.busy && shut();
});
const HELP = [
  ["Right arrow, Space", "next step"],
  ["P", "stop or restart the clock"],
  ["T", "lobby: typed whispers on or off"],
  ["F", "before night 1: free a seat"],
  ["L", "make the next night the last one (small dot, bottom right); L again cancels"],
  ["V", "after the game: show the nights again"],
  ["R", "raffle"],
  ["S", "save the class totals"],
  ["Shift + W", "save the whispers to a file"],
  ["Shift + D", "delete the game from the class table (after S)"],
  ["N", "new game"],
  ["Esc", "close this box"]
], help = () => pop("<h2>Keys</h2><table>" + HELP.map(([k, t]) => `<tr><td>${k}</td><td>${t}</td></tr>`).join("") + "</table>");
function raffle() {
  const T = B.tickets(), all = T.reduce((a, x) => a + x.points, 0);
  if (!all) return pop("<p>No tickets yet.</p>");
  let k = rand() * all, win = null;
  for (const x of T) {
    if (k < x.points) {
      win = x;
      break;
    }
    k -= x.points;
  }
  win = win || T.filter((x) => x.points).pop(), pop(`<div class="center"><p>${many(all, "ticket")} in the hat</p><p class="big">Table ${win.table}, Seat ${win.seat}</p></div>`);
}
const stamp = () => {
  const d = new Date(), p = (x) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
};
function file(name, data) {
  const a = document.createElement("a");
  return a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" })), a.download = name + "-" + stamp() + (st.practice ? "-practice" : "") + ".json", document.body.appendChild(a), a.click(), a.remove(), setTimeout(() => URL.revokeObjectURL(a.href), 4e3), a.download;
}
const mark = () => (B.view().gameId || "none") + ":" + B.realNights().length;
let saved = null, savedW = 0;
function save() {
  const f = file("island-night-totals", B.save());
  saved = mark(), toast("Saved " + f);
}
function saveWhispers() {
  const n = B.whispers().length;
  pop(`<h2>Save the whispers?</h2><p>${many(n, "whisper")} from this game will go to a file on this computer. They are not shown on the screen.</p>`, () => {
    const f = file("island-night-whispers", B.whispers());
    savedW = n, toast("Saved " + f);
  });
}
const MINE = "island-night-test-", P = net.ERASE_PREFIX, DEL_FILTER = "poll_id=like." + P + "*";
function erase() {
  if (saved !== mark()) return pop("<p>Save the class totals first (S).</p>");
  if (!/^island-night-test-$/.test(MINE || "") || P !== MINE || DEL_FILTER !== "poll_id=like." + MINE + "*") return pop("<p>The delete filter is wrong. Nothing was deleted.</p>");
  const n = B.whispers().length, lost = n > savedW ? `<p>${many(n - savedW, "whisper")} not saved yet. To keep them, press Esc, then Shift + W.</p>` : "";
  pop(`<h2>Delete the game?</h2><p>Every row that starts with ${esc(P)} will be deleted from the ${st.practice ? "practice" : "class"} table. The class totals are saved. This cannot be undone.</p>${lost}`, reallyErase);
}
function reallyErase() {
  const running = !["ready", "end"].includes(B.view().stage);
  let calmed = Promise.resolve();
  running && !B.view().paused && (B.pause(), calmed = new Promise((ok) => setTimeout(ok, 1500)));
  const req = st.req, test = P + "DELTEST", json = (r) => r.json(), busy = (t) => {
    pop("<p>" + t + "</p>"), over.busy = !0;
  }, count = () => req("GET", "poll_votes?" + DEL_FILTER + "&select=id").then(json).then((a) => a.length);
  let had;
  return busy("Deleting. Step 1: a test row"), calmed.then(count).then((n) => (had = n, req("POST", "poll_votes", { poll_id: test, choice: "TEST", voter_id: "board" }, { Prefer: "return=representation" }))).then((r) => {
    if (!r.ok) throw new Error("test row not written (" + r.status + ")");
    return r.json();
  }).then((a) => {
    const id = a && a[0] && a[0].id;
    if (!id) throw new Error("test row has no id");
    return req("DELETE", "poll_votes?poll_id=eq." + test + "&id=eq." + id).then((r) => {
      if (!r.ok) throw new Error("test delete failed (" + r.status + ")");
      return req("GET", "poll_votes?poll_id=eq." + test + "&id=eq." + id + "&select=id");
    }).then(json).then((left) => {
      if (left.length) throw new Error("test row still there");
    });
  }).then(() => (busy("Step 2: deleting " + many(had, "game row")), req("DELETE", "poll_votes?" + DEL_FILTER))).then((r) => {
    if (!r.ok) throw new Error("delete failed (" + r.status + ")");
    return count();
  }).then((n) => {
    n === 0 && running && B.stop(), n === 0 && localStorage.removeItem(KEEP), pop(`<div class="center"><p class="big">${n === 0 ? "Deleted" : "Check!"}</p></div><p>${many(had, "row")} before, ${n} left. Nothing else was touched.</p>` + (n ? "<p>Press Shift + D again.</p>" : "")), n === 0 && running && (over.after = () => location.reload());
  }).catch((e) => pop(`<h2>Stopped</h2><p>${esc(e.message)}</p><p>Nothing more was deleted.</p>`));
}
function newGame() {
  const v = B.view();
  if (v.stage === "ready") return openLobby();
  const open = B.realNights().length && saved !== mark() ? "<p>The class totals are not saved yet. To keep them, press Esc, then S.</p>" : "";
  pop("<h2>Start a new game?</h2><p>The screen goes back to the lobby and everyone joins again.</p>" + open, () => {
    saved = null, savedW = 0, B.newGame({ typed: v.typed });
  });
}
let opening = !1;
function openLobby() {
  return opening ? null : (opening = !0, B.newGame({ typed: !0 }).catch(() => {
    opening = !1;
  }));
}
const begun = (v) => v.stage === "end" || v.night >= 1, LATE = "<p>The game has started. Seats cannot change now.</p>";
function freeBox() {
  const v = B.view();
  if (v.stage === "ready") return pop("<p>Open the lobby first.</p>");
  if (begun(v)) return pop(LATE);
  pop('<h2>Free a seat</h2><p>Type the table and the seat, for example C2.</p><p>Enter: free the seat. Esc: close this box.</p><p class="big code" id="code"></p><p id="why"></p>'), over.code = "", typed("");
}
function typed(code, why = "") {
  over.code = code, $("code").textContent = code.padEnd(2, "_"), $("why").textContent = why;
}
function freeKey(k, up) {
  const c = over.code, box = over;
  if (/^[A-Z]$/.test(up)) return typed(up);
  if (/^\d$/.test(k)) return typed(c.slice(0, 1) + k);
  if (k === "Backspace") return typed(c.slice(0, -1));
  if (k !== "Enter") return;
  if (!LETTERS.includes(c[0]) || !(+c[1] >= 1 && +c[1] <= Rules.MAX_SEATS)) return typed(c, `Type one letter from A to ${LETTERS[LETTERS.length - 1]}, then one number from 1 to ${Rules.MAX_SEATS}.`);
  const has = () => (B.view().joined[c[0]] || []).includes(c[1]), stay = (why) => {
    over === box && (box.busy = !1, typed(c, why));
  };
  return begun(B.view()) ? pop(LATE) : has() ? (box.busy = !0, typed(c, "Freeing seat " + c), B.freeSeat(c[0], c[1]).then((ok) => new Promise((done) => {
    const t0 = Date.now(), look = () => has() ? ok ? begun(B.view()) ? done("late") : Date.now() - t0 > 6e3 ? done("unsent") : setTimeout(look, 100) : done("unsent") : done("free");
    look();
  })).then((r) => {
    r === "free" ? (over === box && shut(), toast("Seat " + c + " is free.")) : r === "late" ? over === box && pop(LATE) : stay("That did not send. Press Enter again.");
  })) : typed(c, "Seat " + c + " is empty.");
}
function forward() {
  const v = B.view();
  return v.stage === "ready" ? openLobby() : v.stage === "end" ? (page.show && !page.show.card && (page.show.card = !0, hud()), null) : B.press().then((ok) => {
    !ok && /^Nobody/.test(B.view().error || "") && toast(B.view().error, !0);
  });
}
document.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key, up = k.toUpperCase(), next = k === "ArrowRight" || k === " " || k === "PageDown";
  if ((next || k === "PageUp") && e.preventDefault(), !(e.repeat || !page.on)) {
    if (over) {
      if (over.busy) return;
      if (over.code !== void 0 && !next && k !== "Escape") return freeKey(k, up);
      if (over.yes && up === "Y") return say();
      if (next || k === "Escape" || over.after || over.yes && up === "N") return shut();
      if (over.yes || (shut(), k === "?")) return;
    }
    if (next) return forward();
    if (e.shiftKey && up === "W") return saveWhispers();
    if (e.shiftKey && up === "D") return erase();
    if (k === "?") return help();
    if (!(e.shiftKey && up !== k)) {
      if (up === "P") return B.pause();
      if (up === "T") {
        const v = B.view();
        v.stage === "lobby" && B.setTyped(!v.typed);
        return;
      }
      if (up === "L") return B.callLast();
      if (up === "F") return freeBox();
      if (up === "V") {
        const v = B.view();
        v.stage === "end" && (startShow(v, !0), hud());
        return;
      }
      if (up === "R") return raffle();
      if (up === "S") return save();
      if (up === "N") return newGame();
    }
  }
});
addEventListener("resize", () => {
  world && world.resize();
});
Net.ok || pop("<h2>This page needs a safe address</h2><p>Open it with https, or on this computer with localhost.</p>");
openWorld();
B.start().then((resumed) => {
  if (window.NIGHT_BOARD.resumed = resumed, B.view().stage === "busy") {
    show("busy", !0);
    return;
  }
  if (!resumed)
    try {
      const old = JSON.parse(localStorage.getItem(KEEP) || "null");
      old && old.day !== (new Date()).toDateString() && localStorage.removeItem(KEEP);
    } catch {
      localStorage.removeItem(KEEP);
    }
  page.on = !0, page.resumed = !0, hud();
});
requestAnimationFrame(tick);
