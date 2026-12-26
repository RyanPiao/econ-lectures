import * as THREE from "three";
const SEAT_COLORS = ["#E0703F", "#22A67E", "#3F8FE8", "#8C78E6", "#D9A21B"], lerp = (a, b, t) => a + (b - a) * t, clamp01 = (t) => t < 0 ? 0 : t > 1 ? 1 : t, seg = (v, a, b) => clamp01((v - a) / (b - a)), smooth = (t) => (t = clamp01(t), t * t * (3 - 2 * t));
function rng(seed) {
  let s = seed >>> 0;
  const f = () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296;
  return f(), f(), f;
}
const C = (c) => new THREE.Color(c), WHITE = C("#ffffff"), LOOK = {
  uSelf: { value: 0 },
  uDeep: { value: C("#123a63") },
  uShallow: { value: C("#2f6c98") },
  uLine: { value: C("#cfe6ee") },
  uSkyLow: { value: C("#dfeef2") },
  uMoonDir: { value: new THREE.Vector3(0.3, 0.3, -1).normalize() },
  uMoonCol: { value: C("#000000") }
};
class Solid {
  constructor() {
    this.p = [], this.n = [], this.c = [];
  }
  poly(pts, colorOf, out) {
    const a = pts[0], b = pts[1], c = pts[2], n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize(), mid = pts.reduce((s, q) => s.add(q), new THREE.Vector3()).multiplyScalar(1 / pts.length), flip = n.dot(mid.clone().sub(out)) < 0;
    flip && n.negate();
    const col = colorOf(n, mid);
    for (let i = 1; i < pts.length - 1; i++) {
      const tri = flip ? [pts[0], pts[i + 1], pts[i]] : [pts[0], pts[i], pts[i + 1]];
      for (const q of tri)
        this.p.push(q.x, q.y, q.z), this.n.push(n.x, n.y, n.z), this.c.push(col.r, col.g, col.b);
    }
    return this;
  }
  block(w, h, d, color, x = 0, y = 0, z = 0, e = 0.035, rot, even = !1) {
    const base = C(color), top = base.clone().lerp(WHITE, 0.1), low = base.clone().multiplyScalar(0.74), rim = base.clone().lerp(WHITE, 0.2), colorOf = (n) => even ? base : n.y > 0.95 ? top : n.y < -0.5 ? low : Math.max(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)) < 0.95 && n.y > 0 ? rim : base;
    e = Math.min(e, w * 0.3, h * 0.3, d * 0.3);
    const o = new THREE.Vector3(x, y, z), W = w / 2, H = h / 2, D = d / 2, at = (a, b, c) => {
      const v = new THREE.Vector3(a, b, c);
      return rot && v.applyEuler(rot), v.add(o);
    }, P = {};
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1])
      P[[i, j, k]] = [at(i * W, j * (H - e), k * (D - e)), at(i * (W - e), j * H, k * (D - e)), at(i * (W - e), j * (H - e), k * D)];
    const Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const s of [-1, 1])
      this.poly(Q.map(([a, b]) => P[[s, a, b]][0]), colorOf, o), this.poly(Q.map(([a, b]) => P[[a, s, b]][1]), colorOf, o), this.poly(Q.map(([a, b]) => P[[a, b, s]][2]), colorOf, o);
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      this.poly([P[[a, b, -1]][0], P[[a, b, 1]][0], P[[a, b, 1]][1], P[[a, b, -1]][1]], colorOf, o), this.poly([P[[a, -1, b]][0], P[[a, 1, b]][0], P[[a, 1, b]][2], P[[a, -1, b]][2]], colorOf, o), this.poly([P[[-1, a, b]][1], P[[1, a, b]][1], P[[1, a, b]][2], P[[-1, a, b]][2]], colorOf, o);
      for (const c of [-1, 1]) this.poly(P[[a, b, c]], colorOf, o);
    }
    return this;
  }
  geo(g, colorOf, m) {
    const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i), w.fromBufferAttribute(n, i), m && (v.applyMatrix4(m), w.transformDirection(m));
      const c = colorOf(w, v);
      this.p.push(v.x, v.y, v.z), this.n.push(w.x, w.y, w.z), this.c.push(c.r, c.g, c.b);
    }
    return this;
  }
  add(other, dx = 0, dy = 0, dz = 0) {
    for (let i = 0; i < other.p.length; i += 3) this.p.push(other.p[i] + dx, other.p[i + 1] + dy, other.p[i + 2] + dz);
    for (const q of other.n) this.n.push(q);
    for (const q of other.c) this.c.push(q);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    return g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)), g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)), g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3)), g;
  }
}
function toyMaterial(opts = {}, keep = 1) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: !0, ...opts });
  return m.onBeforeCompile = (s) => {
    s.uniforms.uSelf = LOOK.uSelf, s.uniforms.uKeep = { value: keep }, s.fragmentShader = `uniform float uSelf, uKeep;
` + s.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
 totalEmissiveRadiance += diffuseColor.rgb * uSelf * uKeep;`
    );
  }, m.customProgramCacheKey = () => "night-toy", m;
}
const flatMaterial = (opts = {}) => new THREE.MeshBasicMaterial({ vertexColors: !0, ...opts });
let TOY = null;
const toy = () => TOY = TOY || toyMaterial();
function glowMaterial(flat) {
  return new THREE.ShaderMaterial({
    transparent: !0,
    depthWrite: !1,
    blending: THREE.AdditiveBlending,
    toneMapped: !1,
    uniforms: { uPush: { value: flat ? 0 : 0.6 } },
    vertexShader: `
      uniform float uPush; varying vec2 vP; varying vec3 vCol;
      void main() {
        vP = position.xy; vCol = instanceColor;
        mat4 mm = modelViewMatrix * instanceMatrix;
        ${flat ? "vec4 mv = mm * vec4(position.x, 0.0, position.y, 1.0);" : "vec4 mv = mm * vec4(0.0, 0.0, 0.0, 1.0); float s = length(mm[0].xyz); mv.xy += position.xy * s; mv.xyz += normalize(-mv.xyz) * uPush * s;"}
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec2 vP; varying vec3 vCol;
      void main() {
        float r = length(vP); if (r > 1.0) discard;
        float k = 1.0 - r, a = ${flat ? "k * k * (3.0 - 2.0 * k)" : "k * k * k * 0.9 + pow(max(0.0, 1.0 - r * 2.2), 2.0) * 0.1"};
        gl_FragColor = vec4(sRGBTransferOETF(vec4(vCol, 1.0)).rgb * a, 1.0);   // falls off evenly on screen
      }`
  });
}
const GLOW_GEO = new THREE.PlaneGeometry(2, 2), MATS = {}, glowMat = (flat) => MATS[flat ? "pool" : "halo"] = MATS[flat ? "pool" : "halo"] || glowMaterial(flat);
function glowMesh(flat, n) {
  const m = new THREE.InstancedMesh(GLOW_GEO, glowMat(flat), n);
  return m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), m.frustumCulled = !1, m.renderOrder = flat ? 2 : 5, m.count = n, m;
}
const scaleM = (s, x = 0, y = 0, z = 0) => new THREE.Matrix4().makeScale(s, s, s).setPosition(x, y, z), ROBOT_GEO = {};
function robotGeo(color) {
  const key = C(color).getHexString();
  if (ROBOT_GEO[key]) return ROBOT_GEO[key];
  const col = C(color), dark = col.clone().multiplyScalar(0.5), light = col.clone().lerp(WHITE, 0.17), metal = "#454d63", ink = "#141a2b", bone = "#efe8da", body = new Solid();
  for (const x of [-0.19, 0.19])
    body.block(0.27, 0.13, 0.38, dark, x, 0.065, 0.03, 0.03), body.block(0.17, 0.2, 0.19, metal, x, 0.21, 0, 0.02);
  body.block(0.7, 0.56, 0.5, col, 0, 0.59, 0, 0.055), body.block(0.73, 0.09, 0.53, dark, 0, 0.37, 0, 0.025), body.block(0.3, 0.2, 0.05, bone, 0, 0.64, 0.25, 0.02), body.block(0.34, 0.07, 0.3, metal, 0, 0.9, 0, 0.015), body.block(0.96, 0.7, 0.8, light, 0, 1.28, 0, 0.075), body.block(0.1, 0.26, 0.28, dark, -0.51, 1.27, 0, 0.025), body.block(0.1, 0.26, 0.28, dark, 0.51, 1.27, 0, 0.025), body.block(0.76, 0.34, 0.06, ink, 0, 1.28, 0.395, 0.025), body.block(0.3, 0.06, 0.3, metal, 0, 1.66, 0, 0.015), body.block(0.3, 0.05, 0.3, metal, 0, 2.03, 0, 0.018);
  const eyes = new Solid();
  for (const x of [-0.18, 0.18]) eyes.block(0.13, 0.17, 0.03, "#ffffff", x, 1.285, 0.43, 0.02);
  const lamp = new Solid().block(0.25, 0.32, 0.25, "#ffffff", 0, 0, 0, 0.045), arm = new Solid().block(0.17, 0.42, 0.21, dark, 0, -0.17, 0, 0.035).block(0.19, 0.12, 0.23, light, 0, -0.42, 0, 0.03);
  return ROBOT_GEO[key] = { body: body.build(), eyes: eyes.build(), lamp: lamp.build(), arm: arm.build() };
}
function robotRig(r, color, make) {
  const rig = new THREE.Group(), g = robotGeo(color), parts = make(g);
  return parts.armL.position.set(-0.46, 0.82, 0), parts.armR.position.set(0.46, 0.82, 0), parts.lamp.position.set(0, 1.845, 0), rig.add(parts.body, parts.eyes, parts.lamp, parts.armL, parts.armR), r.add(rig), r.userData = {
    kind: "robot",
    color,
    rig,
    ...parts,
    height: 2.06,
    tone: C("#ffffff"),
    eyeTone: C("#ffffff"),
    lampTone: C(color),
    haloTone: C("#000000"),
    poolTone: C("#000000")
  }, r;
}
function robot(color = SEAT_COLORS[0], { light = !1 } = {}) {
  const r = new THREE.Group(), shell = toyMaterial();
  robotRig(r, color, (g) => {
    const mk = (geo, mat, shadow = !0) => {
      const m = new THREE.Mesh(geo, mat);
      return m.castShadow = shadow, m.receiveShadow = shadow, m;
    };
    return { body: mk(g.body, shell), eyes: mk(g.eyes, flatMaterial(), !1), lamp: mk(g.lamp, flatMaterial(), !1), armL: mk(g.arm, shell), armR: mk(g.arm, shell) };
  });
  const halo = glowMesh(!1, 1), pool = glowMesh(!0, 1);
  if (halo.setMatrixAt(0, scaleM(ROBOT_HALO)), pool.setMatrixAt(0, scaleM(ROBOT_POOL, 0, 0.03, 0)), r.userData.lamp.add(halo), r.add(pool), Object.assign(r.userData, { halo, pool, shell }), light) {
    const b = new THREE.PointLight("#ffffff", 0, 5.5, 1.6);
    b.position.set(0, 2.2, 0.55), r.userData.rig.add(b), r.userData.bulb = b;
  }
  return poseRobot(r);
}
const ROBOT_HALO = 1.05, ROBOT_POOL = 1.9;
function poseRobot(r, { lamp = 0, arm = 0, armL, armR, hop = 0, face, dim = 0 } = {}) {
  const u = r.userData, on = clamp01(lamp), d = clamp01(dim), h = clamp01(hop);
  face !== void 0 && (r.rotation.y = face);
  const air = seg(h, 0.12, 0.86), up = Math.sin(Math.PI * air), squash = h > 0 && h < 1 ? 0.12 * (Math.sin(Math.PI * seg(h, 0, 0.16)) + Math.sin(Math.PI * seg(h, 0.84, 1))) : 0;
  u.rig.position.y = up * 0.62, u.rig.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
  const aL = clamp01(armL ?? arm), aR = clamp01(armR ?? arm);
  u.armL.rotation.set(-smooth(aL) * 2.3 - up * 0.35, 0, -0.07 - up * 0.3 - aL * 0.5), u.armR.rotation.set(-smooth(aR) * 2.3 - up * 0.35, 0, 0.07 + up * 0.3 + aR * 0.5);
  const col = C(u.color);
  return u.tone.setScalar(1 - 0.66 * d), u.eyeTone.set("#e9f7ff").multiplyScalar(1 - 0.86 * d), u.lampTone.copy(col).multiplyScalar(0.3 * (1 - 0.5 * d)).lerp(col.clone().lerp(C("#fff1cf"), 0.3), on), u.haloTone.copy(col).lerp(C("#ffd9a0"), 0.25).multiplyScalar(on * 0.32), u.poolTone.copy(col).lerp(C("#ffc27a"), 0.45).multiplyScalar(on * (u.bulb ? 0.08 : 0.17) * (1 - 0.35 * up)), u.shell && (u.bulb && (u.bulb.color.copy(col).lerp(C("#ffc890"), 0.5), u.bulb.intensity = on * 2.6), u.shell.color.copy(u.tone), u.eyes.material.color.copy(u.eyeTone), u.lamp.material.color.copy(u.lampTone), u.halo.setColorAt(0, u.haloTone), u.halo.instanceColor.needsUpdate = !0, u.halo.visible = on > 4e-3, u.pool.setColorAt(0, u.poolTone), u.pool.instanceColor.needsUpdate = !0, u.pool.visible = on > 4e-3), r;
}
const PANEL = { w: 2, h: 1.36, tilt: 0.86, y: 0.86, cw: 0.565, ch: 0.56 }, CELL_AT = Array.from({ length: 6 }, (_, i) => [(i % 3 - 1) * 0.63, 0.31 - Math.floor(i / 3) * 0.62]);
let PANEL_GEO = null;
function panelGeo() {
  if (PANEL_GEO) return PANEL_GEO;
  const frame = new Solid(), e = new THREE.Euler(PANEL.tilt - Math.PI / 2, 0, 0), put = (w, h, d, c, x, y, z, b) => {
    const p = new THREE.Vector3(x, y, z).applyEuler(e);
    frame.block(w, h, d, c, p.x, p.y + PANEL.y, p.z, b, e);
  };
  put(PANEL.w, PANEL.h, 0.12, "#2b4a86", 0, 0, -0.03, 0.035), put(PANEL.w - 0.12, PANEL.h - 0.12, 0.02, "#0d1730", 0, 0, 0.036, 4e-3), put(0.7, 0.5, 0.1, "#1d2b4d", 0, 0, -0.12, 0.02), frame.block(1.15, 0.14, 0.8, "#cbb993", 0, 0.07, -0.06, 0.035), frame.block(0.22, 0.7, 0.2, "#8d95a8", 0, 0.45, -0.16, 0.025), frame.block(0.3, 0.2, 0.2, "#3a4766", 0.42, 0.2, 0.18, 0.025);
  const cell = new Solid(), W = PANEL.cw / 2, H = PANEL.ch / 2, V = (x, y, z) => new THREE.Vector3(x, y, z), c0 = C("#ffffff"), c1 = C("#ffe6c4"), away = V(0, 0, -5);
  for (const [k0, k1, a, b] of [[0, 0.84, c0, c0], [0.84, 1, c0, c1]])
    if (k0 === 0) cell.poly([V(-W * k1, -H * k1, 0.03), V(W * k1, -H * k1, 0.03), V(W * k1, H * k1, 0.03), V(-W * k1, H * k1, 0.03)], () => a, away);
    else {
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      q.forEach(([x, y], i) => {
        const [x2, y2] = q[(i + 1) % 4];
        cell.poly([V(x * W * k0, y * H * k0, 0.03), V(x2 * W * k0, y2 * H * k0, 0.03), V(x2 * W, y2 * H, 0.012), V(x * W, y * H, 0.012)], () => b, away);
      });
    }
  return PANEL_GEO = { frame: frame.build(), cell: cell.build() };
}
const PANEL_HALO = 2, PANEL_POOL = 2.5;
function panelRig(p, make) {
  const parts = make(panelGeo()), face = new THREE.Group();
  face.position.y = PANEL.y, face.rotation.x = PANEL.tilt - Math.PI / 2;
  const plug = new THREE.Object3D();
  return plug.position.set(0.42, 0.14, 0.32), p.add(parts.frame, face, plug), p.userData = {
    kind: "panel",
    ...parts,
    face,
    plug,
    height: 1.45,
    cellTone: CELL_AT.map(() => C("#000000")),
    frameTone: C("#ffffff"),
    haloTone: C("#000000"),
    poolTone: C("#000000")
  }, p;
}
const cellMatrix = CELL_AT.map(([x, y]) => new THREE.Matrix4().makeTranslation(x, y, 0.042));
function solarPanel({ light = !1 } = {}) {
  const p = new THREE.Group(), shell = toyMaterial();
  panelRig(p, (g) => {
    const frame = new THREE.Mesh(g.frame, shell);
    frame.castShadow = frame.receiveShadow = !0;
    const cells = new THREE.InstancedMesh(g.cell, flatMaterial(), 6);
    return cells.frustumCulled = !1, cellMatrix.forEach((m, i) => {
      cells.setMatrixAt(i, m), cells.setColorAt(i, WHITE);
    }), { frame, cells };
  });
  const u = p.userData, halo = glowMesh(!1, 1), pool = glowMesh(!0, 1);
  if (u.face.add(u.cells, halo), p.add(pool), halo.setMatrixAt(0, scaleM(PANEL_HALO)), pool.setMatrixAt(0, scaleM(PANEL_POOL, 0, 0.035, 0.9)), Object.assign(u, { halo, pool, shell }), light) {
    const b = new THREE.PointLight("#ffa850", 0, 9, 1.5);
    b.position.set(0, 1.25, 1.1), p.add(b), u.bulb = b;
  }
  return posePanel(p);
}
function posePanel(p, { lit = 0, bars = 6, dim = 0 } = {}) {
  const u = p.userData, L = clamp01(lit), black = C("#06080f"), warm = C("#ff9f2e"), hot = C("#ffc765");
  let sum = 0;
  for (let i = 0; i < 6; i++) {
    const a = clamp01(bars - i) * L;
    sum += a, u.cellTone[i].copy(black).lerp(warm.clone().lerp(hot, a), smooth(a));
  }
  const f = sum / 6;
  return u.frameTone.setScalar((0.62 + 0.38 * f) * (1 - 0.5 * clamp01(dim))), u.haloTone.set("#ff9d3c").multiplyScalar(0.07 * f), u.poolTone.set("#ffab52").multiplyScalar((u.bulb ? 0.08 : 0.22) * f), u.shell && (u.bulb && (u.bulb.intensity = f * 5.5), u.shell.color.copy(u.frameTone), u.cellTone.forEach((c, i) => u.cells.setColorAt(i, c)), u.cells.instanceColor.needsUpdate = !0, u.halo.setColorAt(0, u.haloTone), u.halo.instanceColor.needsUpdate = !0, u.halo.visible = f > 4e-3, u.pool.setColorAt(0, u.poolTone), u.pool.instanceColor.needsUpdate = !0, u.pool.visible = f > 4e-3), p;
}
function crowd({ robots = 60, panels = 60 } = {}) {
  const G = new THREE.Group();
  G.name = "crowd";
  const R = [], P = [], buckets = new Map(), inst = (geo, mat, n, shadow) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    return m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3), m.count = 0, m.frustumCulled = !1, m.castShadow = m.receiveShadow = shadow, G.add(m), m;
  }, any = robotGeo(SEAT_COLORS[0]), pg = panelGeo(), solid = toyMaterial(), light = flatMaterial(), eyes = inst(any.eyes, light, robots, !1), lamps = inst(any.lamp, light, robots, !1), frames = inst(pg.frame, solid, panels, !0), cells = inst(pg.cell, light, panels * 6, !1), halos = glowMesh(!1, robots + panels), pools = glowMesh(!0, robots + panels);
  G.add(halos, pools);
  const bucket = (color) => {
    const k = C(color).getHexString();
    if (!buckets.has(k)) {
      const g = robotGeo(color);
      buckets.set(k, { body: inst(g.body, solid, robots, !0), arms: inst(g.arm, solid, robots * 2, !0) });
    }
    return buckets.get(k);
  }, bare = () => new THREE.Object3D();
  G.userData = {
    robots: R,
    panels: P,
    robot(color = SEAT_COLORS[0]) {
      if (R.length >= robots) throw new Error("crowd: no room for another robot");
      const r = robotRig(new THREE.Group(), color, () => ({ body: bare(), eyes: bare(), lamp: bare(), armL: bare(), armR: bare() }));
      return r.userData.bucket = bucket(color), R.push(r), poseRobot(r);
    },
    panel() {
      if (P.length >= panels) throw new Error("crowd: no room for another panel");
      const p = panelRig(new THREE.Group(), () => ({ frame: bare(), cells: bare() }));
      return P.push(p), posePanel(p);
    },
    clear() {
      for (const o of [...R, ...P]) o.removeFromParent();
      R.length = P.length = 0;
    }
  };
  const M = new THREE.Matrix4(), shown = (o) => {
    for (let q = o; q; q = q.parent) if (!q.visible) return !1;
    return !0;
  }, push = (m, mat, col) => {
    const i = m.count++;
    m.setMatrixAt(i, mat), m.instanceColor.setXYZ(i, col.r, col.g, col.b);
  }, glow = (m, node, size, col, dx = 0, dy = 0, dz = 0) => {
    col.r + col.g + col.b < 4e-3 || push(m, M.copy(node.matrixWorld).multiply(scaleM(size, dx, dy, dz)), col);
  };
  function sync() {
    const all = [eyes, lamps, frames, cells, halos, pools];
    for (const b of buckets.values()) all.push(b.body, b.arms);
    for (const m of all) m.count = 0;
    for (const r of R) {
      if (!shown(r)) continue;
      r.updateWorldMatrix(!0, !0);
      const u = r.userData, b = u.bucket;
      push(b.body, u.body.matrixWorld, u.tone), push(b.arms, u.armL.matrixWorld, u.tone), push(b.arms, u.armR.matrixWorld, u.tone), push(eyes, u.eyes.matrixWorld, u.eyeTone), push(lamps, u.lamp.matrixWorld, u.lampTone), glow(halos, u.lamp, ROBOT_HALO, u.haloTone), glow(pools, r, ROBOT_POOL, u.poolTone, 0, 0.03, 0);
    }
    for (const p of P) {
      if (!shown(p)) continue;
      p.updateWorldMatrix(!0, !0);
      const u = p.userData;
      push(frames, u.frame.matrixWorld, u.frameTone), u.cellTone.forEach((c, i) => push(cells, M.copy(u.face.matrixWorld).multiply(cellMatrix[i]), c)), glow(halos, u.face, PANEL_HALO, u.haloTone), glow(pools, p, PANEL_POOL, u.poolTone, 0, 0.035, 0.9);
    }
    for (const m of all)
      m.instanceMatrix.needsUpdate = !0, m.instanceColor.needsUpdate = !0, m.visible = m.count > 0;
  }
  const base = G.updateMatrixWorld.bind(G);
  return G.updateMatrixWorld = (force) => {
    sync(), base(force);
  }, G;
}
function seatSpots(n, radius) {
  const gap = Math.min(radius * 0.52, radius * 1.64 / Math.max(1, n - 1)), out = [];
  for (let i = 0; i < n; i++) {
    const k = i - (n - 1) / 2, x = k * gap, bow = k * k / Math.max(1, ((n - 1) / 2) ** 2);
    out.push({
      robot: { x, z: radius * (0.5 - 0.08 * bow), face: -k * 0.08 },
      panel: { x: x * 1.02, z: radius * (-0.46 + 0.08 * bow), rot: -k * 0.06 }
    });
  }
  return out;
}
function traceLoops(cells, g) {
  const has = (i, k) => cells.has(`${i},${k}`), next = new Map(), link = (a, b) => {
    const s = a.join(",");
    next.has(s) || next.set(s, []), next.get(s).push(b);
  };
  for (const [i, k] of cells.values())
    has(i, k - 1) || link([i, k], [i + 1, k]), has(i + 1, k) || link([i + 1, k], [i + 1, k + 1]), has(i, k + 1) || link([i + 1, k + 1], [i, k + 1]), has(i - 1, k) || link([i, k + 1], [i, k]);
  const loops = [];
  for (; next.size; ) {
    const s0 = next.keys().next().value, start = s0.split(",").map(Number), loop = [start];
    let cur = start, dir = null;
    for (; ; ) {
      const key = cur.join(","), opts = next.get(key);
      let j = 0;
      opts.length > 1 && dir && (j = Math.max(0, opts.findIndex((o) => dir[0] * (o[1] - cur[1]) - dir[1] * (o[0] - cur[0]) > 0)));
      const to = opts.splice(j, 1)[0];
      if (opts.length || next.delete(key), dir = [to[0] - cur[0], to[1] - cur[1]], cur = to, cur[0] === start[0] && cur[1] === start[1]) break;
      loop.push(cur);
    }
    const n = loop.length, pts = loop.filter((p, q) => {
      const a = loop[(q + n - 1) % n], b = loop[(q + 1) % n];
      return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]);
    });
    pts.reduce((s, p, q) => {
      const b = pts[(q + 1) % pts.length];
      return s + p[0] * b[1] - b[0] * p[1];
    }, 0) > 0 && loops.push(pts.map(([x, z]) => [x * g, z * g]));
  }
  return loops;
}
const BONE = ["#f6f0e4", "#f2eadb", "#f9f4ea", "#efe6d6"], SAND = ["#ecd6b4", "#e6cda6", "#f0dcbe"], WET = ["#8d93a6", "#858b9f"];
function islandParts({ radius = 4, seed = 1, layers, aspect = 1 } = {}) {
  const r = rng(seed * 7919 + 13), pick = (a) => a[Math.floor(r() * a.length)], small = radius < 5, n = layers ?? (small ? 4 : 5), g = small ? radius / 6.5 : radius / 9, sg = r() < 0.5 ? -1 : 1, sk = r() < 0.5 ? -1 : 1, q = () => 0.94 + r() * 0.12, rects = [[0, 0, 1 * q(), 0.6 * q()], [0.08 * sg, 0, 0.6 * q(), 0.96 * q()], [0.5 * sg, 0.44 * sk, 0.34 * q(), 0.36 * q()]].map(([x, z, w, d]) => ({ x0: (x - w) * radius, x1: (x + w) * radius, z0: (z - d) * radius, z1: (z + d) * radius })), thick = Array.from({ length: n }, (_, i) => (small ? 0.26 : 0.32) + r() * 0.13 + (i === 0 ? 0.04 : 0)), step = small ? 0.5 : 0.85, topY = thick.reduce((s, t) => s + t, 0) - 0.12, solid = new Solid(), shade = { p: [], c: [] }, shore = { p: [], c: [] }, reach = Math.ceil((radius * 1.3 + step * n * 2) / g), tiers = [];
  let prev = new Map(), y = topY, shoreR = 0;
  const skirt = (T, loops, y0, bands) => {
    for (const L of loops) {
      const m = L.length, nor = L.map((p, i) => {
        const q2 = L[(i + 1) % m], d = Math.hypot(q2[0] - p[0], q2[1] - p[1]);
        return [(q2[1] - p[1]) / d, -(q2[0] - p[0]) / d];
      }), off = (i, d) => {
        const a = nor[(i + m - 1) % m], b = nor[i];
        return [L[i][0] + d * (a[0] + b[0]), y0, L[i][1] + d * (a[1] + b[1])];
      };
      for (const [d0, d1, col, a0, a1] of bands) for (let i = 0; i < m; i++) {
        const j = (i + 1) % m, A = off(i, d0), B = off(j, d0), Cc = off(j, d1), D = off(i, d1);
        for (const [q2, a] of [[A, a0], [Cc, a1], [B, a0], [A, a0], [D, a1], [Cc, a1]])
          T.p.push(...q2), T.c.push(col.r, col.g, col.b, a);
      }
    }
  };
  for (let l = 0; l < n; l++) {
    const cells = new Map(prev);
    if (l) for (const R of rects)
      R.x0 -= step * (0.35 + r() * 0.9), R.x1 += step * (0.35 + r() * 0.9), R.z0 -= step * (0.2 + r() * 0.7), R.z1 += step * (0.6 + r() * 1.1);
    for (let i = -reach; i < reach; i++) for (let k = -reach; k < reach; k++) {
      const x = (i + 0.5) * g / aspect, z = (k + 0.5) * g;
      rects.some((R) => x > R.x0 && x < R.x1 && z > R.z0 && z < R.z1) && cells.set(`${i},${k}`, [i, k]);
    }
    const cx = Math.round((r() - 0.5) * radius * 0.7 / g), ka = Math.round((r() - 0.5) * radius * 0.9 / g), kb = Math.round((r() - 0.5) * radius * 0.9 / g), parts = [new Map(), new Map(), new Map(), new Map()];
    for (const [key, [i, k]] of cells) parts[i < cx ? k < ka ? 0 : 1 : k < kb ? 2 : 3].set(key, [i, k]);
    const pal = l === n - 1 ? WET : l === 0 ? BONE : l % 2 ? SAND : BONE, t = thick[l], e = 0.05;
    for (const part of parts) {
      if (!part.size) continue;
      const base = C(pick(pal)), side = base.clone().lerp(C(l === n - 1 ? "#5f6880" : "#b98a6a"), 0.3), rim = base.clone().lerp(WHITE, 0.45);
      for (const loop of traceLoops(part, g)) {
        const sh = new THREE.Shape(loop.map(([x, z]) => new THREE.Vector2(x, -z))), geo = new THREE.ExtrudeGeometry(sh, { depth: t - 2 * e, bevelEnabled: !0, bevelSegments: 1, bevelSize: e, bevelThickness: e, bevelOffset: -e, curveSegments: 1 }), m = new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, y - t + e, 0);
        solid.geo(geo, (nn) => nn.y > 0.95 ? base : nn.y > 0.3 ? rim : side, m), geo.dispose();
      }
    }
    const loops = traceLoops(cells, g);
    if (l < n - 1) skirt(shade, loops, y - t + 0.018, [[0, g * 0.32, C("#2a2440"), 0.4, 0.17], [g * 0.32, g * 1.05, C("#2a2440"), 0.17, 0]]);
    else {
      skirt(shore, loops, 0.02, [[0, 0.07, C("#ffffff"), 0.95, 0.95], [0.07, 0.42, C("#a9d8e6"), 0.5, 0.16], [0.42, 1.5, C("#7fbfd8"), 0.16, 0]]);
      for (const L of loops) for (const [x, z] of L) shoreR = Math.max(shoreR, Math.hypot(x, z));
    }
    tiers.push([cells, y]), prev = cells, y -= t;
  }
  const stones = small ? 3 : 6;
  for (let i = 0; i < stones; i++) {
    const a = r() * 6.28, d = shoreR * (0.98 + r() * 0.2), w = step * (0.7 + r()), dd = step * (0.6 + r() * 0.7), h = 0.16 + r() * 0.2;
    solid.block(w, h, dd, pick(WET), Math.cos(a) * d * aspect, h / 2 - 0.08, Math.sin(a) * d, 0.04);
  }
  return { solid, shade, shore, topY, shoreR, radius, heightAt: (x, z) => {
    const key = `${Math.floor(x / g)},${Math.floor(z / g)}`;
    for (const [c, h] of tiers) if (c.has(key)) return h;
    return 0;
  } };
}
function rgbaGeo(T) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(T.p, 3)), g.setAttribute("color", new THREE.Float32BufferAttribute(T.c, 4));
  const n = new Float32Array(T.p.length);
  for (let i = 1; i < n.length; i += 3) n[i] = 1;
  return g.setAttribute("normal", new THREE.BufferAttribute(n, 3)), g;
}
function islandGroup(solid, shade, shore) {
  const G = new THREE.Group(), land = new THREE.Mesh(solid.build(), toy());
  land.castShadow = land.receiveShadow = !0;
  const soft = new THREE.Mesh(rgbaGeo(shade), MATS.shade = MATS.shade || new THREE.MeshBasicMaterial({ vertexColors: !0, transparent: !0, depthWrite: !1 })), foam = new THREE.Mesh(rgbaGeo(shore), MATS.foam = MATS.foam || toyMaterial({ transparent: !0, depthWrite: !1 }));
  return soft.renderOrder = 1, foam.renderOrder = 1, foam.receiveShadow = !0, G.add(land, soft, foam), Object.assign(G.userData, { land, soft, foam }), G;
}
function slabIsland(opts = {}) {
  const I = islandParts(opts), G = islandGroup(I.solid, I.shade, I.shore);
  return Object.assign(G.userData, { topY: I.topY, shoreR: I.shoreR, radius: I.radius, heightAt: I.heightAt }), G;
}
function islandField(list) {
  const S = new Solid(), shade = { p: [], c: [] }, shore = { p: [], c: [] }, info = [];
  for (const o of list) {
    const I = islandParts(o), x = o.x ?? 0, z = o.z ?? 0;
    S.add(I.solid, x, 0, z);
    for (const [A, B] of [[I.shade, shade], [I.shore, shore]]) {
      for (let i = 0; i < A.p.length; i += 3) B.p.push(A.p[i] + x, A.p[i + 1], A.p[i + 2] + z);
      for (const q of A.c) B.c.push(q);
    }
    info.push({ x, z, topY: I.topY, shoreR: I.shoreR, radius: I.radius, heightAt: I.heightAt });
  }
  const G = islandGroup(S, shade, shore);
  return G.userData.islands = info, G;
}
const CABLE_N = 90, CABLE_R = 0.075;
function cable({ bars = 4, color = "#39445f" } = {}) {
  const G = new THREE.Group(), geo = new THREE.BufferGeometry(), idx = [], pos = new Float32Array((CABLE_N + 1) * 6 * 3), nor = new Float32Array(pos.length), col = new Float32Array(pos.length).fill(1);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)), geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3)), geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  for (let i = 0; i < CABLE_N; i++) for (let k = 0; k < 6; k++) {
    const a = i * 6 + k, b = i * 6 + (k + 1) % 6;
    idx.push(a, b, a + 6, b, b + 6, a + 6);
  }
  geo.setIndex(idx);
  const tube = new THREE.Mesh(geo, toyMaterial({ color }));
  tube.castShadow = tube.receiveShadow = !0, tube.frustumCulled = !1;
  const plug = new THREE.Mesh(new Solid().block(0.26, 0.24, 0.3, "#5a6890", 0, 0, 0.02, 0.04).block(0.16, 0.14, 0.12, "#ffc46b", 0, 0, 0.2, 0.02).build(), toy());
  plug.castShadow = !0;
  const tail = new THREE.Mesh(plug.geometry, toy());
  tail.castShadow = !0;
  const light = new THREE.InstancedMesh(new Solid().block(0.27, 0.27, 0.5, "#ffffff", 0, 0, 0, 0.06).build(), flatMaterial({ color: "#ffb54a" }), bars);
  light.frustumCulled = !1;
  const halo = glowMesh(!1, bars), pool = glowMesh(!0, bars);
  return G.add(tube, plug, tail, light, halo, pool), G.userData = { kind: "cable", tube, plug, tail, light, halo, pool, bars }, G;
}
function poseCable(c, { from, to, grow = 0, flow = 0, bend = 1, back = !1 } = {}) {
  const u = c.userData, g = clamp01(grow);
  if (c.visible = g > 1e-3, !c.visible || !from || !to) return c;
  const D = new THREE.Vector3().subVectors(to, from), L = Math.max(1e-3, Math.hypot(D.x, D.z)), fx = D.x / L, fz = D.z / L, sx = -fz, sz = fx, amp = bend * Math.min(1.6, 0.18 * L), loose = 1 - smooth(g), at = (v, o = new THREE.Vector3()) => {
    const env = Math.sin(Math.PI * clamp01(v)), side = amp * env * (0.85 + 0.42 * Math.sin(v * Math.PI * 4 + 0.6)) + 0.22 * loose * Math.sin(v * 15 - g * 16) * Math.min(1, v * 6), head = 0.5 * Math.sin(Math.PI * Math.min(1, g * 1.02)) * Math.pow(seg(v, g - 1.5 / L, g), 2);
    return o.set(from.x + fx * v * L + sx * side, lerp(from.y, to.y, v) - 0.05 * env + head, from.z + fz * v * L + sz * side);
  }, pos = u.tube.geometry.attributes.position, nor = u.tube.geometry.attributes.normal, p = new THREE.Vector3(), q = new THREE.Vector3(), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= CABLE_N; i++) {
    const v = i / CABLE_N * g;
    at(v, p), at(v + 4e-3, q), t.subVectors(q, p).normalize(), a.crossVectors(UP, t).normalize(), b.crossVectors(t, a);
    for (let k = 0; k < 6; k++) {
      const w = k / 6 * Math.PI * 2, x = Math.cos(w), y = Math.sin(w), j = i * 6 + k;
      nor.setXYZ(j, a.x * x + b.x * y, a.y * x + b.y * y, a.z * x + b.z * y), pos.setXYZ(j, p.x + nor.getX(j) * CABLE_R, p.y + nor.getY(j) * CABLE_R, p.z + nor.getZ(j) * CABLE_R);
    }
  }
  pos.needsUpdate = nor.needsUpdate = !0;
  const local = (m, v, dir) => {
    at(v, p), at(v + 0.01, q), q.sub(p).multiplyScalar(dir), m.position.copy(p), m.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(q, new THREE.Vector3(), UP));
  };
  local(u.plug, g, 1), local(u.tail, 0, -1), u.tail.visible = g > 0.03;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), gap = 0.15, f = clamp01(flow) * (1 + gap * (u.bars - 1)), warm = C("#ff8f30"), dummy = new THREE.Object3D();
  for (let i = 0; i < u.bars; i++) {
    const s = f - i * gap, on = g > 0.98 && s > 0 && s < 1 ? smooth(s / 0.06) * smooth((1 - s) / 0.06) : 0, v = clamp01(back ? s : 1 - s) * g;
    local(dummy, v, 1), dummy.position.y += 0.06, S.setScalar(Math.max(1e-4, on)), Q.copy(dummy.quaternion), u.light.setMatrixAt(i, M.compose(dummy.position, Q, S)), u.halo.setMatrixAt(i, scaleM(0.9, dummy.position.x, dummy.position.y, dummy.position.z)), u.halo.setColorAt(i, warm.clone().multiplyScalar(on * 0.28)), u.pool.setMatrixAt(i, scaleM(1.3, dummy.position.x, Math.min(from.y, to.y) - 0.08, dummy.position.z)), u.pool.setColorAt(i, warm.clone().multiplyScalar(on * 0.2));
  }
  for (const m of [u.light, u.halo, u.pool])
    m.instanceMatrix.needsUpdate = !0, m.instanceColor && (m.instanceColor.needsUpdate = !0);
  return u.light.visible = u.halo.visible = u.pool.visible = f > 0 && flow < 1, c;
}
const NORMAL = { 1: [0, 0, 1], 6: [0, 0, -1], 2: [0, 1, 0], 5: [0, -1, 0], 3: [1, 0, 0], 4: [-1, 0, 0] }, FACES = {};
for (const [f, front] of [[1, 2], [2, 1], [3, 1], [4, 1], [5, 1], [6, 2]]) {
  const n = new THREE.Vector3(...NORMAL[f]);
  FACES[f] = [NORMAL[f], n.clone().cross(new THREE.Vector3(...NORMAL[front])).toArray()];
}
const PIPS = {
  1: [[0, 0]],
  2: [[-1, 1], [1, -1]],
  3: [[-1, 1], [0, 0], [1, -1]],
  4: [[-1, 1], [1, 1], [-1, -1], [1, -1]],
  5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]],
  6: [[-1, 1], [-1, 0], [-1, -1], [1, 1], [1, 0], [1, -1]]
};
function die(size = 1.6) {
  const G = new THREE.Group(), s = new Solid().block(1, 1, 1, "#fbf7ee", 0, 0, 0, 0.085, void 0, !0), ink = C("#1a2440"), pip = new THREE.CircleGeometry(0.098, 20).toNonIndexed();
  for (const f of [1, 2, 3, 4, 5, 6]) {
    const n = new THREE.Vector3(...FACES[f][0]), x = new THREE.Vector3(...FACES[f][1]), y = new THREE.Vector3().crossVectors(n, x);
    for (const [a, b] of PIPS[f]) {
      const m = new THREE.Matrix4().makeBasis(x, y, n).setPosition(n.clone().multiplyScalar(0.504).addScaledVector(x, a * 0.235).addScaledVector(y, b * 0.235));
      s.geo(pip, () => ink, m);
    }
  }
  const cube = new THREE.Mesh(s.build(), toyMaterial({}, 2.2));
  return cube.scale.setScalar(size), cube.castShadow = cube.receiveShadow = !0, G.add(cube), G.userData = { kind: "die", cube, size }, poseDie(G);
}
function poseDie(d, { face = 1, spin = 1, tilt = 0.72, yaw = 0, drop = 4, lift = 0.5 } = {}) {
  const { cube, size } = d.userData, k = clamp01(spin), f = Math.max(1, Math.min(6, Math.round(face))), n = new THREE.Vector3(...FACES[f][0]), x = new THREE.Vector3(...FACES[f][1]), y = new THREE.Vector3().crossVectors(n, x), own = new THREE.Matrix4().makeBasis(x, y, n).transpose(), show = smooth(seg(k, 0.82, 1)), lean = tilt * show, N = new THREE.Vector3(0, Math.cos(lean), Math.sin(lean)), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3().crossVectors(N, X), goal = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, N).multiply(own));
  goal.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
  const fall = seg(k, 0, 0.82), turn = Math.pow(1 - fall, 1.7) * 11.3, tumble = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0.74, 0.22, -0.63).normalize(), turn);
  cube.quaternion.copy(goal).premultiply(tumble);
  const hop = fall < 0.42 ? 1 - (fall / 0.42) ** 2 : fall < 0.74 ? 0.26 * Math.sin(Math.PI * (fall - 0.42) / 0.32) : fall < 0.94 ? 0.07 * Math.sin(Math.PI * (fall - 0.74) / 0.2) : 0, e = new THREE.Matrix4().makeRotationFromQuaternion(cube.quaternion).elements, half = (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9])) * size / 2;
  return cube.position.set(0, half + drop * hop + lift * size * show, 0), d;
}
function float() {
  const G = new THREE.Group(), s = new Solid(), r = rng(5), tones = ["#c9a77a", "#bd9869", "#d4b48a", "#b48f63"];
  for (let i = 0; i < 6; i++) {
    const len = 3.1 + r() * 0.35;
    s.block(len, 0.2, 0.44, tones[i % 4], (r() - 0.5) * 0.16, 0.22, (i - 2.5) * 0.47, 0.045);
  }
  for (const x of [-1.05, 1.05]) s.block(0.24, 0.16, 2.95, "#8f6d49", x, 0.08, 0, 0.035);
  for (const x of [-1.05, 1.05]) for (const z of [-1.1, 1.1]) s.block(0.3, 0.1, 0.16, "#efe4c8", x, 0.34, z, 0.025);
  const rig = new THREE.Group(), m = new THREE.Mesh(s.build(), toy());
  return m.castShadow = m.receiveShadow = !0, rig.add(m), G.add(rig), G.userData = { kind: "float", rig, deckY: 0.32 }, G;
}
function poseFloat(r, { x = 0, z = 0, rot = 0, bob = 0 } = {}) {
  return r.position.set(x, 0, z), r.rotation.y = rot, r.userData.rig.position.y = 0.05 * Math.sin(bob), r.userData.rig.rotation.set(0.035 * Math.sin(bob + 0.9), 0, 0.028 * Math.cos(bob * 0.8)), r;
}
function sea(size = 9e3) {
  const U = {
    uClock: { value: 0 },
    uCalm: { value: 0 },
    uN: { value: 0 },
    uC: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
    uLN: { value: 0 },
    uLP: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
    uLC: { value: Array.from({ length: 16 }, () => new THREE.Vector3()) },
    uDeep: LOOK.uDeep,
    uShallow: LOOK.uShallow,
    uLine: LOOK.uLine,
    uSkyLow: LOOK.uSkyLow,
    uMoonDir: LOOK.uMoonDir,
    uMoonCol: LOOK.uMoonCol
  }, mat = new THREE.MeshLambertMaterial({ color: "#ffffff" });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U), s.vertexShader = `varying vec3 vSea;
` + s.vertexShader.replace("#include <fog_vertex>", `#include <fog_vertex>
 vSea = (modelMatrix * vec4(transformed, 1.0)).xyz;`), s.fragmentShader = `
      varying vec3 vSea; uniform float uClock, uCalm; uniform int uN, uLN; uniform vec4 uC[16]; uniform vec4 uLP[16]; uniform vec3 uLC[16];
      uniform vec3 uDeep, uShallow, uLine, uSkyLow, uMoonDir, uMoonCol;
      float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    ` + s.fragmentShader.replace("#include <color_fragment>", `
        vec3 toCam = cameraPosition - vSea; float camD = length(toCam); vec3 V = toCam / camD;
        float q = 1e5, sum = 0.0, S = 1.5; vec2 dir = vec2(0.0);
        for (int i = 0; i < 16; i++) { if (i >= uN) break; vec2 d = vSea.xz - uC[i].xy; float l = length(d), e = l - uC[i].z; S = uC[i].w; float w = exp(-e / 1.4); sum += w; dir += d / l * w; q = min(q, e); }
        if (uN > 0) q = min(q, -1.4 * log(sum) + 0.35);
        float ang = atan(dir.y, dir.x);
        float k = q / S + uClock * 0.035, id = floor(k), f = fract(k) - 0.5;
        float near = exp(-max(q, 0.0) / (S * 4.6)) * smoothstep(-1.0, 0.2, q);
        float turn = ang + uClock * (0.045 + 0.03 * h1(id + 3.0)) + h1(id) * 6.283;
        float arc = smoothstep(-0.25, 0.75, sin(turn * (1.0 + floor(h1(id + 9.0) * 2.0))));
        float px = fwidth(q / S) * 0.75 + 1e-4, wide = 0.07 * arc;
        float line = arc * (1.0 - smoothstep(wide - px * 0.5, wide + px, abs(f))) * smoothstep(0.5, 0.05, px);
        float shoreIn = smoothstep(0.1, 0.9, q / S);
        vec3 water = mix(uDeep, uShallow, exp(-max(q, 0.0) / (S * 2.6)) * 0.62);
        water *= 1.0 + (h1(id + 21.0) - 0.5) * 0.16 * near;
        water = mix(water, uLine, line * near * shoreIn * mix(0.62, 0.28, uCalm));
        diffuseColor.rgb = water;`).replace("#include <emissivemap_fragment>", `
        vec3 rip = vec3(sin(vSea.x * 1.7 + uClock * 0.5 + sin(vSea.z * 1.1)), 0.0, sin(vSea.z * 2.3 - uClock * 0.4 + sin(vSea.x * 0.9)));
        vec3 R = normalize(vec3(-V.x, V.y, -V.z) + rip * mix(0.022, 0.008, uCalm));
        vec3 glow = vec3(0.0);
        for (int i = 0; i < 16; i++) { if (i >= uLN) break;
          vec3 D = uLP[i].xyz - vSea; float t = max(dot(D, R), 0.0); vec3 m = D - t * R; float w = uLP[i].w;
          float d2 = dot(m.xz, m.xz) + m.y * m.y * 0.16;
          glow += uLC[i] * (exp(-d2 / (w * w * 0.5)) * 0.5 + exp(-dot(D.xz, D.xz) / (w * w * 3.0)) * 0.12);
        }
        vec2 mv = normalize(uMoonDir.xz), pv = normalize(-V.xz); float sideA = pv.x * mv.y - pv.y * mv.x, ahead = dot(pv, mv);
        float row = 190.0 * V.y / max(length(V.xz), 1e-3), ri = floor(row), rf = abs(fract(row) - 0.5), rp = fwidth(row);
        float wid = (0.012 + 0.05 * h1(ri + 5.0)) * (0.55 + V.y * 3.0), off = (h1(ri + 40.0) - 0.5) * 0.03 + 0.006 * sin(uClock * 0.7 + ri * 1.9);
        float stroke = step(0.3, h1(ri + 77.0)) * smoothstep(wid, wid * 0.4, abs(sideA + off)) * smoothstep(0.3 + rp, 0.3 - rp, rf) * step(0.0, ahead) * (0.55 + 0.45 * h1(ri + 9.0));
        float path = exp(-sideA * sideA / 0.006) * step(0.0, ahead) * exp(-V.y * 5.0);
        glow += uMoonCol * smoothstep(0.32, 0.12, V.y) * (stroke * 0.5 * exp(-V.y * 3.5) * smoothstep(1.2, 0.3, rp) + path * 0.13);
        float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 9.0);
        diffuseColor.rgb *= 1.0 - fres * 0.6;
        totalEmissiveRadiance += glow + uSkyLow * fres * 0.42;`).replace("#include <opaque_fragment>", `
        vec3 tint = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / max(diffuseColor.rgb, vec3(1e-4));
        outgoingLight = diffuseColor.rgb * mix(tint, vec3(dot(tint, vec3(0.3, 0.5, 0.2))), 0.8) + totalEmissiveRadiance;
        #include <opaque_fragment>`).replace("#include <fog_fragment>", `
        float mist = 1.0 - exp(-pow(vFogDepth / (fogFar * 1.7), 1.6)); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, mist);`);
  };
  const G = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), mat);
  return G.receiveShadow = !0, G.frustumCulled = !1, G.renderOrder = 1, G.userData = { kind: "sea", U }, G;
}
function poseSea(s, { clock = 0, ringCenters = [], ringRadius = 0, ringGap = 1.5, calm = 0, lights = [] } = {}) {
  const U = s.userData.U;
  U.uClock.value = clock, U.uCalm.value = clamp01(calm), U.uN.value = Math.min(16, ringCenters.length), U.uLN.value = Math.min(16, lights.length);
  for (let i = 0; i < U.uN.value; i++) U.uC.value[i].set(ringCenters[i].x, ringCenters[i].z, Array.isArray(ringRadius) ? ringRadius[i] : ringRadius, ringGap);
  for (let i = 0; i < U.uLN.value; i++) {
    const { pos, color = "#ffb45e", power = 1, size = 2 } = lights[i], c = C(color).multiplyScalar(power);
    U.uLP.value[i].set(pos.x, pos.y, pos.z, size), U.uLC.value[i].set(c.r, c.g, c.b);
  }
  return s;
}
const SKY = [
  { top: "#5fa8de", mid: "#a9d5ec", bottom: "#eaf4f1", fog: "#d6e9ee", hemiSky: "#eaf5ff", hemiGround: "#c9b896", hemi: 1.35, sunColor: "#fff2da", sun: 2, sunDir: [-0.55, 1, 0.55], rimColor: "#ffffff", rim: 0.25, rimDir: [0.5, 0.5, -1], sea: "#124880", shallow: "#3c86ba", line: "#e6f4f4", sheen: "#c4deee", glow: "#fff6dc", glowDir: [-0.6, 0.35, -1], glowAmt: 0.25, stars: 0, moon: 0, self: 0 },
  { top: "#2b3a78", mid: "#8a6a9c", bottom: "#f6b184", fog: "#a5839f", hemiSky: "#c3c4ee", hemiGround: "#a88478", hemi: 1.15, sunColor: "#ffcfa6", sun: 1.45, sunDir: [-0.95, 0.62, 0.5], rimColor: "#ff9a68", rim: 0.7, rimDir: [-0.7, 0.35, -1], sea: "#173a74", shallow: "#4a6ea6", line: "#f3c9b4", sheen: "#6c62a8", glow: "#ff9d5c", glowDir: [-0.75, 0.02, -1], glowAmt: 0.8, stars: 0, moon: 0, self: 0.1 },
  { top: "#0a1230", mid: "#18295a", bottom: "#35518f", fog: "#415b98", hemiSky: "#a3b2ea", hemiGround: "#6b5a8c", hemi: 0.72, sunColor: "#e0e4fb", sun: 0.92, sunDir: [-0.5, 1, 0.62], rimColor: "#a9c4ff", rim: 0.7, rimDir: [0.45, 0.5, -1], sea: "#1b387a", shallow: "#3560a0", line: "#9fc0ee", sheen: "#2c437c", glow: "#5f7cc0", glowDir: [0.3, 0.1, -1], glowAmt: 0.35, stars: 1, moon: 1, self: 0.24 },
  { top: "#5b86bd", mid: "#d5b9bd", bottom: "#ffe0b0", fog: "#d3c3c0", hemiSky: "#dfe6fa", hemiGround: "#c8a688", hemi: 1.25, sunColor: "#ffe3bf", sun: 1.75, sunDir: [0.85, 0.72, 0.6], rimColor: "#ffd9a0", rim: 0.6, rimDir: [0.7, 0.4, -1], sea: "#1c4f88", shallow: "#5c98c0", line: "#fdeccf", sheen: "#9fb4d6", glow: "#ffcf8a", glowDir: [0.7, 0.03, -1], glowAmt: 0.8, stars: 0, moon: 0, self: 0.05 }
], SKY_COLORS = ["top", "mid", "bottom", "fog", "hemiSky", "hemiGround", "sunColor", "rimColor", "sea", "shallow", "line", "sheen", "glow"], SKY_DIRS = ["sunDir", "rimDir", "glowDir"], SKY_NUMS = ["hemi", "sun", "rim", "glowAmt", "stars", "moon", "self"];
function skyAt(t = 0) {
  const w = (t % 4 + 4) % 4, i = Math.floor(w), u = smooth(w - i), a = SKY[i], b = SKY[(i + 1) % 4], o = {};
  for (const k of SKY_COLORS) o[k] = "#" + C(a[k]).lerp(C(b[k]), u).getHexString();
  for (const k of SKY_NUMS) o[k] = lerp(a[k], b[k], u);
  for (const k of SKY_DIRS) o[k] = a[k].map((v, j) => lerp(v, b[k][j], u));
  return o;
}
function makeLights(scene, { center = new THREE.Vector3(), reach = 24, fogNear = 60, fogFar = 260, shadowSize = 2048 } = {}) {
  const hemi = new THREE.HemisphereLight("#ffffff", "#888888", 1), sun = new THREE.DirectionalLight("#ffffff", 1), rim = new THREE.DirectionalLight("#ffffff", 0.3);
  sun.castShadow = !0, sun.shadow.mapSize.set(shadowSize, shadowSize), sun.shadow.bias = -8e-4, sun.shadow.normalBias = 0.03, sun.shadow.radius = 5, sun.shadow.intensity = 0.72, Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 6 }), sun.target.position.copy(center), rim.target.position.copy(center), scene.fog = new THREE.Fog("#ffffff", fogNear, fogFar);
  const U = { uTop: { value: C(0) }, uMid: { value: C(0) }, uLow: { value: C(0) }, uGlow: { value: C(0) }, uGlowDir: { value: new THREE.Vector3() }, uGlowAmt: { value: 0 }, uMoon: { value: 0 }, uMoonDir: LOOK.uMoonDir, uHaze: { value: C(0) } }, far = "mat4 v = viewMatrix; v[3] = vec4(0.0, 0.0, 0.0, 1.0); vec4 p = projectionMatrix * v * vec4(position, 1.0); gl_Position = p.xyww;", dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: !1,
    uniforms: U,
    vertexShader: `varying vec3 vD; void main() { vD = position; ${far} }`,
    fragmentShader: `
      varying vec3 vD; uniform vec3 uTop, uMid, uLow, uGlow, uGlowDir, uMoonDir, uHaze; uniform float uGlowAmt, uMoon;
      float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec3 d = normalize(vD); float h = max(d.y, 0.0);
        vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.17, h)); c = mix(c, uTop, smoothstep(0.1, 0.62, h));
        float g = max(dot(d, normalize(uGlowDir)), 0.0);
        c = mix(c, uGlow, (pow(g, 5.0) * 0.55 + pow(g, 40.0) * 0.45) * uGlowAmt * (1.0 - smoothstep(0.0, 0.5, h)));
        float m = dot(d, uMoonDir), e = fwidth(m) + 1e-5;
        c += vec3(0.42, 0.5, 0.72) * (pow(max(m, 0.0), 2600.0) * 0.5 + pow(max(m, 0.0), 90.0) * 0.18) * uMoon;
        c = mix(c, vec3(0.93, 0.95, 1.0), smoothstep(0.99978 - e, 0.99978 + e, m) * uMoon);
        c = mix(uHaze, c, smoothstep(-0.004, 0.05, d.y) * 0.75 + 0.25 * smoothstep(-0.002, 0.004, d.y));   // soft mist on the horizon
        c += (h2(gl_FragCoord.xy) - 0.5) / 255.0;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`
  }));
  dome.frustumCulled = !1, dome.renderOrder = 2;
  const r = rng(77), sp = [], ss = [];
  for (let i = 0; i < 900; i++) {
    const a = r() * 6.283, y = 0.035 + 0.96 * Math.pow(r(), 1.9), q = Math.sqrt(1 - y * y);
    sp.push(Math.cos(a) * q * 10, y * 10, Math.sin(a) * q * 10), ss.push(r() < 0.1 ? 3.6 : 1.5 + r() * 1.3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3)), sg.setAttribute("size", new THREE.Float32BufferAttribute(ss, 1));
  const SU = { uOn: { value: 0 }, uPx: { value: 1 } }, stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    transparent: !0,
    depthWrite: !1,
    blending: THREE.AdditiveBlending,
    uniforms: SU,
    vertexShader: `attribute float size; uniform float uPx; varying float vB; void main() { vB = 0.45 + 0.55 * step(3.0, size); ${far} gl_PointSize = size * uPx; }`,
    fragmentShader: "uniform float uOn; varying float vB; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.85, 0.9, 1.0) * uOn * vB * smoothstep(1.0, 0.35, r), 1.0); }"
  }));
  return stars.frustumCulled = !1, stars.renderOrder = -9, stars.onBeforeRender = (rend) => {
    SU.uPx.value = rend.domElement.height / 1080;
  }, scene.add(hemi, sun, sun.target, rim, rim.target, dome, stars), { hemi, sun, rim, dome, stars, U, SU, center, reach };
}
function applySky(scene, lights, t = 0) {
  const s = skyAt(t), v = new THREE.Vector3();
  lights.hemi.color.set(s.hemiSky), lights.hemi.groundColor.set(s.hemiGround), lights.hemi.intensity = s.hemi, lights.sun.color.set(s.sunColor), lights.sun.intensity = s.sun, lights.sun.position.copy(lights.center).add(v.set(...s.sunDir).normalize().multiplyScalar(lights.reach * 3)), lights.rim.color.set(s.rimColor), lights.rim.intensity = s.rim, lights.rim.position.copy(lights.center).add(v.set(...s.rimDir).normalize().multiplyScalar(50)), scene.fog && scene.fog.color.set(s.fog);
  const U = lights.U;
  return U.uTop.value.set(s.top), U.uMid.value.set(s.mid), U.uLow.value.set(s.bottom), U.uHaze.value.set(s.fog), U.uGlow.value.set(s.glow), U.uGlowDir.value.set(...s.glowDir), U.uGlowAmt.value = s.glowAmt, U.uMoon.value = s.moon, lights.SU.uOn.value = s.stars, LOOK.uSelf.value = s.self, LOOK.uDeep.value.set(s.sea), LOOK.uShallow.value.set(s.shallow), LOOK.uLine.value.set(s.line), LOOK.uSkyLow.value.set(s.sheen), LOOK.uMoonCol.value.set("#b9ccff").multiplyScalar(s.moon * 0.9), s;
}
function setMoon(dir) {
  LOOK.uMoonDir.value.copy(dir).normalize();
}
function setupRenderer(renderer) {
  return renderer.outputColorSpace = THREE.SRGBColorSpace, renderer.toneMapping = THREE.NoToneMapping, renderer.shadowMap.enabled = !0, renderer.shadowMap.type = THREE.PCFShadowMap, renderer;
}
function signPost(text = "A") {
  const G = new THREE.Group(), s = new Solid();
  s.block(0.18, 0.5, 0.14, "#a07b54", 0, 0.25, -0.02, 0.025), s.block(1.3, 1.2, 0.14, "#1c2946", 0, 1.02, 0.02, 0.05);
  const post = new THREE.Mesh(s.build(), toy());
  post.castShadow = post.receiveShadow = !0;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 256;
  const x = cv.getContext("2d"), draw = (str) => {
    x.fillStyle = "#fbf4e4", x.fillRect(0, 0, 256, 256), x.fillStyle = "#16213d", x.textAlign = "center", x.textBaseline = "alphabetic";
    let px = 226;
    const font = () => {
      x.font = `800 ${px}px "Avenir Next", "Helvetica Neue", Arial, sans-serif`;
    };
    for (font(); x.measureText(str).width > 220 && px > 40; )
      px -= 6, font();
    const m = x.measureText(str);
    x.fillText(str, 128, 128 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  };
  draw(String(text));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace, tex.anisotropy = 8;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 1.04), new THREE.MeshBasicMaterial({ map: tex }));
  return board.position.set(0, 1.02, 0.096), G.add(post, board), G.userData = { kind: "sign", board, post, setText(t) {
    draw(String(t)), tex.needsUpdate = !0;
  } }, G;
}
export {
  SEAT_COLORS,
  applySky,
  cable,
  crowd,
  die,
  float,
  islandField,
  makeLights,
  poseCable,
  poseDie,
  poseFloat,
  posePanel,
  poseRobot,
  poseSea,
  robot,
  sea,
  seatSpots,
  setMoon,
  setupRenderer,
  signPost,
  skyAt,
  slabIsland,
  solarPanel
};
