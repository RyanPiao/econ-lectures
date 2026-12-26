const V = [
  null,
  [26, 10, 1, []],
  [44, 16, 1, [6, 18]],
  [70, 26, 1, [6, 22]],
  [100, 18, 2, [6, 26]],
  [134, 24, 2, [6, 30]],
  [172, 16, 4, [6, 34]],
  [196, 18, 4, [6, 22, 38]],
  [242, 22, 4, [6, 24, 42]],
  [292, 22, 5, [6, 26, 46]],
  [346, 26, 5, [6, 28, 50]]
], room = (v) => V[v][0] - V[v][1] * V[v][2], head = (v) => v < 10 ? 12 : 20, EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++)
  EXP[i] = x, LOG[x] = i, x = x << 1 ^ (x > 127 ? 285 : 0);
const times = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
function divisor(n) {
  let p = [1];
  for (let i = 0; i < n; i++) {
    const q = [...p, 0];
    p.forEach((c, j) => {
      q[j + 1] ^= times(c, EXP[i]);
    }), p = q;
  }
  return p.slice(1);
}
function remainder(data, div) {
  const r = Array(div.length).fill(0);
  for (const b of data) {
    const f = b ^ r.shift();
    r.push(0), div.forEach((c, i) => {
      r[i] ^= times(c, f);
    });
  }
  return r;
}
function codewords(bytes, v) {
  const bits = [], put = (x, n2) => {
    for (let i = n2 - 1; i >= 0; i--) bits.push(x >> i & 1);
  }, n = room(v);
  put(4, 4), put(bytes.length, head(v) - 4);
  for (const b of bytes) put(b, 8);
  for (put(0, Math.min(4, n * 8 - bits.length)); bits.length % 8; ) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let i = 0; data.length < n; i++) data.push(i % 2 ? 17 : 236);
  const [, ec, k] = V[v], short = Math.floor(n / k), first = k - n % k, div = divisor(ec), blocks = [], out = [];
  for (let i = 0, at = 0; i < k; i++) {
    const len = short + (i >= first ? 1 : 0);
    blocks.push(data.slice(at, at + len)), at += len;
  }
  const checks = blocks.map((b) => remainder(b, div));
  for (let i = 0; i <= short; i++) for (const b of blocks) i < b.length && out.push(b[i]);
  for (let i = 0; i < ec; i++) for (const c of checks) out.push(c[i]);
  return out;
}
const FLIP = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => r * c % 2 + r * c % 3 === 0,
  (r, c) => (r * c % 2 + r * c % 3) % 2 === 0,
  (r, c) => ((r + c) % 2 + r * c % 3) % 2 === 0
], check = (x, poly, n) => {
  let r = x << n;
  for (let i = 31 - Math.clz32(r); i >= n; i = 31 - Math.clz32(r)) r ^= poly << i - n;
  return r;
};
function frame(v) {
  const size = 17 + 4 * v, dark = Array.from({ length: size }, () => Array(size).fill(!1)), kept = dark.map((r) => r.slice()), set = (r, c, on) => {
    r >= 0 && c >= 0 && r < size && c < size && (dark[r][c] = on, kept[r][c] = !0);
  };
  for (let i = 0; i < size; i++)
    set(6, i, i % 2 === 0), set(i, 6, i % 2 === 0);
  for (const [y, x] of [[3, 3], [3, size - 4], [size - 4, 3]]) for (let r = -4; r <= 4; r++) for (let c = -4; c <= 4; c++) {
    const d = Math.max(Math.abs(r), Math.abs(c));
    set(y + r, x + c, d !== 2 && d !== 4);
  }
  const A = V[v][3], end = A.length - 1;
  if (A.forEach((y, i) => A.forEach((x, j) => {
    if (!(i === 0 && j === 0 || i === 0 && j === end || i === end && j === 0))
      for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) set(y + r, x + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  })), v > 6) {
    const b = v << 12 | check(v, 7973, 12);
    for (let i = 0; i < 18; i++) {
      const on = (b >> i & 1) === 1, a = size - 11 + i % 3, k = Math.floor(i / 3);
      set(k, a, on), set(a, k, on);
    }
  }
  return { size, dark, kept, set };
}
function label(F, mask) {
  const b = (mask << 10 | check(mask, 1335, 10)) ^ 21522, bit = (i) => (b >> i & 1) === 1, n = F.size;
  for (let i = 0; i < 15; i++)
    F.set(i < 6 ? i : i < 8 ? i + 1 : n - 15 + i, 8, bit(i)), F.set(8, i < 8 ? n - 1 - i : i < 9 ? 7 : 14 - i, bit(i));
  F.set(n - 8, 8, !0);
}
function fill(F, words) {
  let i = 0, up = !0;
  for (let c = F.size - 1; c > 0; c -= 2, up = !up) {
    c === 6 && c--;
    for (let k = 0; k < F.size; k++) for (const x of [c, c - 1]) {
      const r = up ? F.size - 1 - k : k;
      F.kept[r][x] || (F.dark[r][x] = i < words.length * 8 && (words[i >> 3] >> 7 - (i & 7) & 1) === 1, i++);
    }
  }
}
function penalty(D) {
  const n = D.length;
  let p = 0, all = 0;
  const line = (get) => {
    for (let i = 0, run = 0; i < n; i++)
      run = i && get(i) === get(i - 1) ? run + 1 : 1, run === 5 ? p += 3 : run > 5 && p++;
    const s = "0000" + Array.from({ length: n }, (_, i) => get(i) ? 1 : 0).join("") + "0000";
    for (let i = 0; i + 11 <= s.length; i++) {
      const q = s.substr(i, 11);
      (q === "10111010000" || q === "00001011101") && (p += 40);
    }
  };
  for (let r = 0; r < n; r++)
    line((c) => D[r][c]), line((c) => D[c][r]);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++)
    D[r][c] && all++, r && c && D[r][c] === D[r - 1][c] && D[r][c] === D[r][c - 1] && D[r][c] === D[r - 1][c - 1] && (p += 3);
  return p + 10 * Math.floor(Math.abs(all * 20 - n * n * 10) / (n * n));
}
function qrMatrix(text, { mask } = {}) {
  const bytes = [...new TextEncoder().encode(text)];
  let v = 1;
  for (; v <= 10 && head(v) + bytes.length * 8 > room(v) * 8; ) v++;
  if (v > 10) throw new Error("too long for this QR code: " + bytes.length + " bytes, at most 213");
  const words = codewords(bytes, v);
  let best = null;
  for (let m = 0; m < 8; m++) {
    if (mask !== void 0 && m !== mask) continue;
    const F = frame(v);
    label(F, m), fill(F, words), F.dark.forEach((row, r) => row.forEach((on, c) => {
      !F.kept[r][c] && FLIP[m](r, c) && (row[c] = !on);
    }));
    const p = penalty(F.dark);
    (!best || p < best.p) && (best = { p, version: v, mask: m, size: F.size, dark: F.dark });
  }
  return best;
}
function qrSvg(text, options) {
  const Q = qrMatrix(text, options), n = Q.size + 8;
  let d = "";
  return Q.dark.forEach((row, r) => {
    for (let c = 0; c < Q.size; c++) {
      if (!row[c]) continue;
      let k = 1;
      for (; row[c + k]; ) k++;
      d += `M${c + 4} ${r + 4}h${k}v1h-${k}z`, c += k;
    }
  }), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#000" d="${d}"/></svg>`;
}
export {
  qrMatrix,
  qrSvg
};
