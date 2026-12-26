(function(root) {
  "use strict";
  var NIGHT = typeof module < "u" && module.exports ? require("./night-rules.js") : root.NightRules, ALPHABET = "ABCDEFGHIJKLMNOPQR".split(""), subtle = root.crypto && root.crypto.subtle, EC = { name: "ECDH", namedCurve: "P-256" }, SG = { name: "ECDSA", namedCurve: "P-256" }, SIG = { name: "ECDSA", hash: "SHA-256" }, enc = new TextEncoder(), dec = new TextDecoder(), SEALED_BYTES = 300, GRACE_MS = 1500, GIVE_UP_MS = 6e3;
  function b64(buf) {
    for (var a = new Uint8Array(buf), s = "", i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
    return root.btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function unb64(s) {
    for (var b = root.atob(String(s).replace(/-/g, "+").replace(/_/g, "/")), a = new Uint8Array(b.length), i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return a;
  }
  function parse(s) {
    try {
      return JSON.parse(s);
    } catch {
      return null;
    }
  }
  function rid(n) {
    return b64(root.crypto.getRandomValues(new Uint8Array(n || 9)));
  }
  function tkey(s) {
    var m = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d+))?(Z|[+-]\d\d:?\d\d)?$/.exec(String(s));
    if (!m) return Date.parse(s) * 1e3;
    var tz = m[3] || "Z";
    return tz !== "Z" && tz.indexOf(":") < 0 && (tz = tz.slice(0, 3) + ":" + tz.slice(3)), Date.parse(m[1] + tz) * 1e3 + parseInt(((m[2] || "") + "000000").slice(0, 6), 10);
  }
  function newPair(alg) {
    return subtle.generateKey(alg, !0, alg === EC ? ["deriveBits"] : ["sign", "verify"]);
  }
  function pubOut(k) {
    return subtle.exportKey("raw", k).then(b64);
  }
  function pubIn(s, alg) {
    return subtle.importKey("raw", unb64(s), alg, !0, alg === EC ? [] : ["verify"]);
  }
  function jwkOut(pair) {
    return Promise.all([subtle.exportKey("jwk", pair.privateKey), pubOut(pair.publicKey)]).then(function(x) {
      return { d: x[0], p: x[1] };
    });
  }
  function jwkIn(o, alg) {
    return Promise.all([subtle.importKey("jwk", o.d, alg, !0, alg === EC ? ["deriveBits"] : ["sign"]), pubIn(o.p, alg)]).then(function(x) {
      return { privateKey: x[0], publicKey: x[1] };
    });
  }
  function shared(priv, pubStr, game) {
    return pubIn(pubStr, EC).then(function(pub) {
      return subtle.deriveBits({ name: "ECDH", public: pub }, priv, 256);
    }).then(function(bits) {
      return subtle.importKey("raw", bits, "HKDF", !1, ["deriveKey"]);
    }).then(function(k) {
      return subtle.deriveKey(
        { name: "HKDF", hash: "SHA-256", salt: enc.encode(game), info: enc.encode("night-game-1") },
        k,
        { name: "AES-GCM", length: 256 },
        !1,
        ["encrypt", "decrypt"]
      );
    });
  }
  function seal(key, obj, where) {
    var raw = enc.encode(JSON.stringify(obj)), pad = new Uint8Array(SEALED_BYTES).fill(32);
    if (raw.length > SEALED_BYTES) return Promise.reject(new Error("message too long"));
    pad.set(raw);
    var iv = root.crypto.getRandomValues(new Uint8Array(12));
    return subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(where) }, key, pad).then(function(c) {
      return b64(iv) + "." + b64(c);
    });
  }
  function open(key, s, where) {
    var p = String(s).split(".");
    return p.length !== 2 ? Promise.resolve(null) : Promise.resolve().then(function() {
      return subtle.decrypt({ name: "AES-GCM", iv: unb64(p[0]), additionalData: enc.encode(where) }, key, unb64(p[1]));
    }).then(function(b) {
      return parse(dec.decode(b).trim());
    }).catch(function() {
      return null;
    });
  }
  function sign(priv, obj) {
    var body = b64(enc.encode(JSON.stringify(obj)));
    return subtle.sign(SIG, priv, enc.encode(body)).then(function(s) {
      return body + "." + b64(s);
    });
  }
  function readSigned(s) {
    var p = String(s).split(".");
    if (p.length !== 2) return null;
    try {
      return parse(dec.decode(unb64(p[0])));
    } catch {
      return null;
    }
  }
  function verify(vk, s) {
    var p = String(s).split(".");
    return pubIn(vk, SG).then(function(k) {
      return subtle.verify(SIG, k, unb64(p[1]), enc.encode(p[0]));
    }).catch(function() {
      return !1;
    });
  }
  function fingerprint(vk) {
    return subtle.digest("SHA-256", enc.encode(vk)).then(function(h) {
      return b64(h).slice(0, 12);
    });
  }
  var SU = "https://dpntbrsorgbivmntwmod.supabase.co", SK = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRwbnRicnNvcmdiaXZtbnR3bW9kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU4NjY5NzksImV4cCI6MjA5MTQ0Mjk3OX0.7__ja5Sq2AB__iFXhj-CKZJ0l7SjUerf8mpGQlo2bxI";
  function store(base) {
    var url = (base || SU) + "/rest/v1/";
    function req(method, path, body, extra) {
      var f = !base && root.Poll && root.Poll.liveFetch || root.__realFetch || root.fetch.bind(root), h = { "Content-Type": "application/json", "Cache-Control": "no-cache, no-store", Pragma: "no-cache" };
      base || (h.apikey = SK, h.Authorization = "Bearer " + SK);
      for (var k in extra || {}) h[k] = extra[k];
      var o = { method, headers: h };
      body && (o.body = JSON.stringify(body));
      var stop = new AbortController(), h0 = setTimeout(function() {
        stop.abort();
      }, GIVE_UP_MS);
      return o.signal = stop.signal, f(url + path, o).then(function(r) {
        return r.text().then(function(txt) {
          return clearTimeout(h0), { ok: r.ok, status: r.status, json: function() {
            return Promise.resolve(txt ? JSON.parse(txt) : null);
          } };
        });
      }).catch(function(e) {
        throw clearTimeout(h0), e;
      });
    }
    return {
      practice: !!base,
      req,
      get: function(prefixes, since) {
        var like = prefixes.length === 1 ? "poll_id=like." + encodeURIComponent(prefixes[0] + "*") : "or=" + encodeURIComponent("(" + prefixes.map(function(x) {
          return "poll_id.like." + x + "*";
        }).join(",") + ")");
        return req("GET", "poll_votes?" + like + "&created_at=gte." + encodeURIComponent(since) + "&select=id,poll_id,choice,voter_id,created_at&order=created_at.asc,id.asc&limit=5000").then(function(r) {
          if (!r.ok) throw new Error("GET " + r.status);
          return r.json();
        });
      },
      post: function(rows) {
        return req("POST", "poll_votes", rows, { Prefer: "return=minimal" }).then(function(r) {
          return r.ok;
        }).catch(function() {
          return !1;
        });
      }
    };
  }
  function pickStore(loc) {
    var q = new URLSearchParams(loc.search), local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(loc.hostname);
    return store(local && !q.has("live") || q.has("practice") ? loc.origin : null);
  }
  function midnight() {
    var d = new Date();
    return d.setHours(0, 0, 0, 0), d.toISOString();
  }
  function feed(st, prefixes, ms) {
    var seen = {}, all = [], last = 0, lastSeen = 0, lastOk = 0, subs = [], running = null, stopped = !1;
    function since() {
      return last ? new Date(Date.now() - lastSeen > 4e3 ? Math.floor(last / 1e3) + 1 : last / 1e3 - 3e3).toISOString() : midnight();
    }
    function tick() {
      return stopped ? Promise.resolve() : running || (running = st.get(prefixes, since()).then(function(rows) {
        var add = [], now = Date.now(), steady = lastOk && now - lastOk < ms * 2 + 1500;
        rows.forEach(function(w) {
          seen[w.id] || (seen[w.id] = !0, w.t = tkey(w.created_at), w.live = !!steady, w.seenAt = now, add.push(w), all.push(w), w.t > last && (last = w.t, lastSeen = now));
        }), lastOk = now, add.length && all.sort(function(a, b) {
          return a.t - b.t || (a.id < b.id ? -1 : 1);
        }), subs.forEach(function(f) {
          f(add, null);
        });
      }).catch(function(e) {
        subs.forEach(function(f) {
          f([], e);
        });
      }).then(function() {
        running = null;
      }), running);
    }
    var h = setInterval(tick, ms);
    return tick(), {
      rows: function() {
        return all;
      },
      subscribe: function(f) {
        subs.push(f), all.length && f(all.slice(), null);
      },
      now: function() {
        return running ? running.then(tick) : tick();
      },
      stop: function() {
        stopped = !0, clearInterval(h);
      }
    };
  }
  function memStorage() {
    var m = {};
    return { getItem: function(k) {
      return k in m ? m[k] : null;
    }, setItem: function(k, v) {
      m[k] = String(v);
    }, removeItem: function(k) {
      delete m[k];
    } };
  }
  function hash(x) {
    return subtle.digest("SHA-256", enc.encode(x)).then(function(h) {
      return b64(h).slice(0, 22);
    });
  }
  function seatRow(tb, s, kind, j, t) {
    return kind === "JOIN" ? tb[s] || typeof j.k != "string" ? Promise.resolve(!1) : (tb[s] = { k: j.k, h: j.h || "", t }, Promise.resolve(!0)) : !tb[s] || typeof j.x != "string" ? Promise.resolve(!1) : hash(j.x).then(function(h) {
      return !tb[s] || tb[s].h !== h ? !1 : (delete tb[s], !0);
    });
  }
  function lane() {
    var p = Promise.resolve();
    return function(job) {
      return p = p.then(job).catch(function(e) {
        root.console && console.error(e);
      }), p;
    };
  }
  function forGame(R) {
    var PREFIX = R.prefix, ERASE_PREFIX = R.erase, NAME = "", LETTERS = ALPHABET.slice(0, 12), T_ = "([" + LETTERS.join("") + "])", S_ = "[1-" + (R.MAX_SEATS || 5) + "]", TO_BOARD = new RegExp("^T" + T_ + "-(?:(JOIN|LEAVE)|N(\\d+)-(W|A|L))$"), SEAT = new RegExp("^" + T_ + S_ + "$"), SEATNO = new RegExp("^" + S_ + "$"), TO_PHONE = new RegExp("^T" + T_ + "-(?:(JOIN|LEAVE)|N(\\d+)-(W|R|A|L|D|I)([1-5])?)$");
    function Board(o) {
      var B = this, st = o.store, disk = o.storage || memStorage(), KEY = "night-board" + NAME + (st.practice ? "-practice" : ""), dice = (o.dice || []).slice(), fire = o.onChange || function() {
      }, G = null, F = null, inLane = lane(), posting = !1, error = null, paused = !1, leftWhenPaused = 0, deadline = null, keys = {}, timer = null, allInAt = null, lastTry = 0, openedAt = 0, busy = !1, unlock = null;
      function daySign() {
        var d = parse(disk.getItem(KEY + "-sign") || "null");
        return d && d.day === (new Date()).toDateString() ? jwkIn(d.j, SG) : newPair(SG).then(function(k) {
          return jwkOut(k).then(function(j) {
            try {
              disk.setItem(KEY + "-sign", JSON.stringify({ day: (new Date()).toDateString(), j }));
            } catch {
            }
            return k;
          });
        });
      }
      function fresh(typed) {
        return Promise.all([newPair(EC), daySign()]).then(function(p) {
          return Promise.all([jwkOut(p[0]), jwkOut(p[1])]).then(function(j) {
            return fingerprint(j[1].p).then(function(fp) {
              return {
                id: rid(),
                ekJ: j[0],
                skJ: j[1],
                ek: p[0],
                sk: p[1],
                fp,
                typed: typed !== !1,
                q: 0,
                phase: null,
                at: 0,
                starts: {},
                done: {},
                seats: {},
                frozen: null,
                acts: {},
                leads: {},
                deals: {},
                notes: {},
                whispers: {},
                pending: null,
                day: (new Date()).toDateString()
              };
            });
          });
        });
      }
      function saveDisk() {
        var c = Object.assign({}, G);
        delete c.ek, delete c.sk;
        try {
          disk.setItem(KEY, JSON.stringify(c));
        } catch {
        }
      }
      function follow() {
        F && F.stop(), F = feed(st, [PREFIX], o.pollMs || 1e3), F.subscribe(function(rows, err) {
          if (err) {
            error = "Connection problem: trying again", fire();
            return;
          }
          error && /^Connection/.test(error) && (error = null), inLane(function() {
            return digest(rows);
          }).then(fire);
        });
      }
      function keyFor(t, s) {
        var j = G.seats[t] && G.seats[t][s];
        if (!j) return Promise.resolve(null);
        var id = G.id + t + s + j.k;
        return keys[id] || (keys[id] = shared(G.ek.privateKey, j.k, G.id).catch(function() {
          return null;
        }));
      }
      function ownRow(w) {
        var x = readSigned(w.choice);
        if (!(!x || x.g !== G.id))
          return verify(G.skJ.p, w.choice).then(function(ok) {
            if (ok) {
              if (x.ph === "FREE") {
                G.seats[x.t] && !begun(w.t) && delete G.seats[x.t][x.s];
                return;
              }
              if (x.ph !== "CLOCK") {
                if (G.pending && x.q === G.pending.q) return commit(x, w.t);
                G.phase && x.q === G.phase.q && w.t < G.at && (G.at = w.t, mark(x, w.t), saveDisk());
              }
            }
          });
      }
      function begun(t) {
        return !!(G.starts.n1 && t >= G.starts.n1.first);
      }
      function digest(rows) {
        if (!G) return Promise.resolve();
        var p = Promise.resolve();
        return rows.forEach(function(w) {
          p = p.then(function() {
            return one(w);
          });
        }), p;
      }
      function one(w) {
        if (G && w.poll_id === PREFIX + "PHASE") return ownRow(w);
        if (!(!G || !G.starts.lobby || w.t < G.starts.lobby)) {
          var m = TO_BOARD.exec(w.poll_id.slice(PREFIX.length));
          if (!(!m || w.voter_id.charAt(0) !== m[1] || !SEAT.test(w.voter_id))) {
            var t = m[1], s = w.voter_id.charAt(1);
            if (m[2]) {
              var j = parse(w.choice);
              return !j || j.g !== G.id || begun(w.t) ? void 0 : seatRow(G.seats[t] || (G.seats[t] = {}), s, m[2], j, w.t).then(function(changed) {
                changed && saveDisk();
              });
            }
            var n = +m[3], where = w.poll_id + "|" + w.voter_id;
            return keyFor(t, s).then(function(key) {
              if (key) {
                var box = m[4] === "W" ? (parse(w.choice) || {}).b : w.choice;
                return open(key, box, where).then(function(msg) {
                  if (msg)
                    if (m[4] !== "W") {
                      var all = m[4] === "L" ? G.leads : G.acts, a = all[n] || (all[n] = {}), id = t + s;
                      a[id] || (a[id] = { a: String(msg.a), t: w.t });
                    } else {
                      var L = G.whispers[n] || (G.whispers[n] = []);
                      L.some(function(x) {
                        return x.t === t && x.from === s && x.to === String(msg.to);
                      }) || L.push({ t, from: s, to: String(msg.to), line: msg.line || null, text: String(msg.text || "").slice(0, R.MAX_TEXT), at: w.t });
                    }
                });
              }
            });
          }
        }
      }
      function seatsNow() {
        if (G.frozen) return G.frozen;
        var out = {};
        return Object.keys(G.seats).sort().forEach(function(t) {
          var s = Object.keys(G.seats[t]).sort();
          s.length >= R.MIN_SEATS && (out[t] = s);
        }), out;
      }
      function luck(k) {
        return Math.floor(root.crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296 * k);
      }
      function roll(k) {
        return dice.length ? dice.shift() : 1 + luck(k);
      }
      function nextPhase() {
        return R.next(G.phase, { times: o.timing, stopLast: G.stopLast, roll });
      }
      function mark(P, t) {
        if (P.ph === "LOBBY") G.starts.lobby = t;
        else if (P.ph !== "END") {
          var S = G.starts["n" + P.n] || (G.starts["n" + P.n] = {});
          S[P.ph] = t, P.first && (S.first = t);
        }
      }
      function write(P) {
        if (posting || !G) return Promise.resolve(!1);
        G.pending !== P && (P.g = G.id, P.q = G.q + 1, P.typed = G.typed, P.ph === "LOBBY" && (P.ek = G.ekJ.p, P.vk = G.skJ.p), P.first && P.n === 1 && (G.frozen = null, P.seats = seatsNow()), G.pending = P, G.triedAt = Date.now()), posting = !0, lastTry = Date.now(), saveDisk(), fire();
        var game = G;
        return sign(G.sk.privateKey, P).then(function(c) {
          return st.req("POST", "poll_votes", { poll_id: PREFIX + "PHASE", choice: c, voter_id: "board" }, { Prefer: "return=representation" });
        }).then(function(r) {
          if (!r.ok) throw new Error("POST " + r.status);
          return r.json();
        }).then(function(a) {
          return posting = !1, game === G && commit(P, tkey(a[0].created_at)), !0;
        }).catch(function() {
          return posting = !1, game === G && G.pending && (error = "Connection problem: sending the next step again"), fire(), !1;
        });
      }
      function commit(P, t) {
        if (!(!G.pending || G.pending.q !== P.q)) {
          G.q = P.q, G.phase = P, G.at = t, G.pending = null, error = null, allInAt = null, openedAt = Date.now(), mark(P, t), P.first && P.n === 1 && (G.frozen = P.seats), P.called && (G.stopLast = !1), deadline = P.s ? Math.max((G.triedAt || Date.now()) + P.s * 1e3, Date.now() + Math.min(5e3, P.s * 1e3)) : null, paused = !1, saveDisk(), fire();
          var game = G;
          P.ph === "DAWN" && setTimeout(function() {
            G === game && settle(P.n);
          }, 1200);
        }
      }
      function settle(n) {
        var game = G;
        return F.now().then(function() {
          return inLane(function() {
            if (G === game) {
              if (!G || !G.phase || G.done[n]) return sendResults(n);
              var S = G.starts["n" + n], N = { n, last: !!G.phase.last, called: !!G.phase.called, die: G.phase.die, tables: {} }, who = seatsNow();
              return Object.keys(who).forEach(function(t) {
                var acts = {}, tapped = {};
                who[t].forEach(function(s) {
                  var a = (G.acts[n] || {})[t + s], ok = a && a.t > S.ACT && a.t < S.DAWN, c = { n, role: "all", seats: who[t], me: s };
                  tapped[s] = !!ok, acts[s] = ok && R.valid(a.a, c) ? a.a : R.none(c);
                });
                var promised = [], broke = [];
                (G.whispers[n] || []).forEach(function(w) {
                  var L = w.line && R.LINES.filter(function(x) {
                    return x.id === w.line;
                  })[0];
                  !L || !L.promise || w.t !== t || w.at >= S.DAWN || who[t].indexOf(w.to) < 0 || who[t].indexOf(w.from) < 0 || (promised.indexOf(w.from) < 0 && promised.push(w.from), acts[w.from] !== L.promise && broke.indexOf(w.from) < 0 && broke.push(w.from));
                }), N.tables[t] = { seats: who[t], acts, tapped, promised, broke, res: R.play(who[t], acts, { n }) };
              }), G.done[n] = N, saveDisk(), fire(), sendResults(n);
            }
          });
        });
      }
      function sendResults(n) {
        var game = G, N = G.done[n];
        if (!N || N.sent) return Promise.resolve();
        var jobs = [];
        return Object.keys(N.tables).forEach(function(t) {
          var B0 = N.tables[t];
          B0.seats.forEach(function(s) {
            var total = R.START;
            if (n > 0) for (var k = 1; k <= n; k++) G.done[k] && G.done[k].tables[t] && (total += G.done[k].tables[t].res.pts[s]);
            var id = PREFIX + "T" + t + "-N" + n + "-R" + s;
            jobs.push(keyFor(t, s).then(function(key) {
              return key ? seal(key, Object.assign(
                { n, pts: B0.res.pts[s], act: B0.acts[s], tapped: B0.tapped[s], total },
                R.tell(B0.res, s, { n, seats: B0.seats, deal: B0.deal, said: B0.said })
              ), id + "|board").then(function(c) {
                return { poll_id: id, choice: c, voter_id: "board" };
              }) : null;
            }));
          });
        }), Promise.all(jobs).then(function(rows) {
          return rows = rows.filter(Boolean), rows.length ? st.post(rows) : !0;
        }).then(function(ok) {
          G === game && (ok ? (N.sent = !0, N.sentAt = Date.now(), /^The results/.test(error || "") && (error = null), saveDisk()) : (error = "The results did not send. Trying again.", setTimeout(function() {
            G === game && sendResults(n);
          }, 1500)), fire());
        });
      }
      function counts() {
        var P = G.phase, lead = P && !1, who = seatsNow(), a = P && (lead ? G.leads : G.acts)[P.n] || {}, S = P && G.starts["n" + P.n], tot = 0, got = 0, tables = {};
        return Object.keys(who).forEach(function(t) {
          var d = !1;
          tables[t] = { seats: who[t], tapped: {} }, d && (tables[t].lead = d.lead), who[t].forEach(function(s) {
            if (!(lead ? !d || d.lead !== s : d && d.lead === s)) {
              tot++;
              var x = a[t + s], ok = !!(x && (lead || P.ph === "ACT") && x.t > S[P.ph]);
              P.ph === "DAWN" && (ok = !!x), tables[t].tapped[s] = ok, ok && got++;
            }
          });
        }), { total: tot, tapped: got, tables };
      }
      function auto() {
        if (!(!G || posting)) {
          if (G.pending) {
            Date.now() - lastTry > 1800 && write(G.pending);
            return;
          }
          if (!(!G.phase || paused)) {
            var P = G.phase, over = deadline !== null && Date.now() >= deadline;
            if (P.ph === "TALK" && over) return B.next();
            if (P.ph === "ACT") {
              var c = counts();
              if (c.total && c.tapped === c.total) {
                if (allInAt || (allInAt = Date.now()), Date.now() - allInAt > 900) return B.next();
              } else if (over && Date.now() >= deadline + GRACE_MS) return B.next();
            }
            var D = P.ph === "DAWN" && G.done[P.n];
            if (D && over && !R.waits(P) && D.sent && Date.now() - D.sentAt > Math.min(4e3, P.s * 600)) return B.next();
          }
        }
      }
      function takeLock() {
        var L = o.lock && root.navigator && root.navigator.locks;
        return L ? new Promise(function(done) {
          L.request(KEY, { ifAvailable: !0 }, function(got) {
            if (!got) {
              done(!1);
              return;
            }
            return done(!0), new Promise(function(free) {
              unlock = free;
            });
          });
        }) : Promise.resolve(!0);
      }
      B.start = function() {
        return takeLock().then(function(mine) {
          if (!mine)
            return busy = !0, fire(), !1;
          follow(), timer = setInterval(function() {
            auto(), deadline && !paused && fire();
          }, 250);
          var c = parse(disk.getItem(KEY) || "null");
          return !c || c.day !== (new Date()).toDateString() || !c.phase && !c.pending ? !1 : Promise.all([jwkIn(c.ekJ, EC), jwkIn(c.skJ, SG)]).then(function(k) {
            return F.now().then(function() {
              return k;
            });
          }).then(function(k) {
            return c.ek = k[0], c.sk = k[1], c.seats = {}, c.acts = {}, c.leads = {}, c.whispers = {}, G = c, inLane(function() {
              return digest(F.rows());
            });
          }).then(function() {
            return G.phase && (openedAt = Date.now(), paused = !G.pending && G.phase.ph !== "LOBBY" && G.phase.ph !== "END", leftWhenPaused = (G.phase.s || 0) * 1e3, paused && (deadline = Date.now() + leftWhenPaused), G.phase.ph === "DAWN" && settle(G.phase.n), paused && sendClock()), fire(), !0;
          }).catch(function(e) {
            return root.console && console.error(e), !1;
          });
        });
      }, B.newGame = function(opt) {
        return busy ? Promise.resolve(!1) : fresh(opt && opt.typed).then(function(g) {
          return G = g, keys = {}, paused = !1, deadline = null, error = null, write({ ph: "LOBBY", n: -1, s: 0 });
        });
      }, B.next = function() {
        if (!G || !G.phase) return Promise.resolve(!1);
        if (G.pending) return posting ? Promise.resolve(!1) : write(G.pending);
        if (posting) return Promise.resolve(!1);
        if (G.phase.ph === "LOBBY" && !Object.keys(seatsNow()).length)
          return error = "Nobody has joined yet: a table needs at least two players.", fire(), Promise.resolve(!1);
        if (G.phase.ph === "DAWN" && !(G.done[G.phase.n] && G.done[G.phase.n].sent)) return Promise.resolve(!1);
        var P = nextPhase();
        return P ? write(P) : Promise.resolve(!1);
      }, B.press = function() {
        return G && G.phase && Date.now() - openedAt < (G.phase.ph === "ACT" ? Math.min(5e3, G.phase.s * 500) : 1200) ? Promise.resolve(!1) : B.next();
      }, B.freeSeat = function(t, s) {
        if (t = String(t).toUpperCase(), s = String(s), !G || !G.phase || G.frozen || !G.seats[t] || !G.seats[t][s]) return Promise.resolve(!1);
        var x = { g: G.id, q: 0, ph: "FREE", t, s };
        return sign(G.sk.privateKey, x).then(function(c) {
          return st.post({ poll_id: PREFIX + "PHASE", choice: c, voter_id: "board" });
        }).then(function(ok) {
          return ok && F.now(), ok;
        });
      }, B.setTyped = function(on) {
        G && G.phase && G.phase.ph === "LOBBY" && (G.typed = !!on, saveDisk(), fire());
      }, B.pause = function() {
        deadline && (paused ? (deadline = Date.now() + leftWhenPaused, paused = !1) : (leftWhenPaused = Math.max(1e3, deadline - Date.now()), paused = !0), fire(), sendClock());
      };
      function sendClock() {
        if (!(!G || !G.phase)) {
          if (posting) {
            setTimeout(sendClock, 250);
            return;
          }
          if (!G.pending) {
            var x = { g: G.id, q: G.q + 1, ph: "CLOCK", paused, left: Math.round((paused ? leftWhenPaused : deadline - Date.now()) / 1e3) };
            G.q = x.q, saveDisk(), sign(G.sk.privateKey, x).then(function(c) {
              return st.post({ poll_id: PREFIX + "PHASE", choice: c, voter_id: "board" });
            });
          }
        }
      }
      B.callLast = function() {
        G && G.phase && !G.phase.last && G.phase.ph !== "END" && G.phase.ph !== "LOBBY" && (G.stopLast = !G.stopLast, saveDisk(), fire());
      }, B.stop = function() {
        clearInterval(timer), F && F.stop(), unlock && unlock();
      }, B.realNights = function() {
        return G ? Object.keys(G.done).map(Number).filter(function(n) {
          return n >= 1;
        }).sort(function(a, b) {
          return a - b;
        }).map(function(n) {
          return G.done[n];
        }) : [];
      }, B.whispers = function() {
        var out = [];
        return G && Object.keys(G.whispers).forEach(function(n) {
          G.whispers[n].forEach(function(w) {
            out.push({ night: +n, from: w.t + w.from, to: w.t + w.to, text: w.line ? R.lineText(w.line) : w.text, typed: !w.line });
          });
        }), out;
      }, B.save = function() {
        var N = B.realNights(), c = R.classTotals(N);
        return delete c.totals, { saved_at: (new Date()).toISOString(), game: R.id, rules: R.RULES || R.POINTS, class: c, replay: R.replay ? R.replay(N) : null };
      }, B.tickets = function() {
        var c = R.classTotals(B.realNights()).totals, out = [];
        return Object.keys(c).sort().forEach(function(t) {
          Object.keys(c[t]).sort().forEach(function(s) {
            out.push({ table: t, seat: s, points: c[t][s] });
          });
        }), out;
      }, B.view = function() {
        if (!G || !G.phase) return { stage: busy ? "busy" : "ready", game: R.id, error, sending: posting, tables: {}, joined: {}, total: 0, tapped: 0 };
        var P = G.phase, c = counts(), j = {};
        Object.keys(G.seats).sort().forEach(function(t) {
          j[t] = Object.keys(G.seats[t]).sort();
        });
        var v = {
          stage: P.ph.toLowerCase(),
          night: P.n,
          practice: P.n === 0,
          die: P.die || null,
          last: !!P.last,
          called: !!P.called,
          left: deadline === null ? null : Math.max(0, Math.ceil(((paused ? Date.now() + leftWhenPaused : deadline) - Date.now()) / 1e3)),
          paused,
          sending: posting,
          error,
          typed: G.typed,
          lastCalled: !!G.stopLast,
          waiting: R.waits(P),
          game: R.id,
          fp: G.fp,
          tables: c.tables,
          joined: j,
          total: c.total,
          tapped: c.tapped,
          gameId: G.id
        };
        return P.ph === "END" && (v.summary = B.save().class, v.replay = B.save().replay), v;
      };
    }
    function Phone(o) {
      var P = this, st = o.store, disk = o.storage || memStorage(), KEY = "night-seat" + NAME + (st.practice ? "-practice" : "") + (o.slot ? "-" + o.slot : ""), fire = o.onChange || function() {
      }, inLane = lane(), F = null, error = null, me = parse(disk.getItem(KEY) || "null"), pair = null, ready = null;
      me && me.day !== (new Date()).toDateString() && (me = null);
      var L = null, phase = null, phaseAt = 0, seats = {}, taken = {}, frozen = null, frozenAt = 0, inbox = [], results = {}, deals = {}, infos = {}, keys = {}, joinedFor = null, sending = {}, forged = 0, lastQ = 0, held = null, offset = parse(disk.getItem(KEY + "-offset") || "null");
      function saveMe() {
        try {
          me ? disk.setItem(KEY, JSON.stringify(me)) : disk.removeItem(KEY);
        } catch {
        }
      }
      function reset() {
        if (phase = null, phaseAt = 0, seats = {}, taken = {}, frozen = null, frozenAt = 0, inbox = [], results = {}, deals = {}, infos = {}, keys = {}, joinedFor = null, sending = {}, lastQ = 0, held = null, tap) {
          var x = tap;
          tap = null, x.done(!1);
        }
      }
      function keep(j) {
        try {
          disk.setItem(KEY + "-key", JSON.stringify({ day: (new Date()).toDateString(), j }));
        } catch {
        }
      }
      function begin() {
        F && !o.feed && F.stop(), reset(), L = null, ready = pair ? Promise.resolve() : me && me.kp ? jwkIn(me.kp, EC).then(function(k) {
          pair = k;
        }) : newPair(EC).then(function(k) {
          return pair = k, jwkOut(k);
        }).then(function(j) {
          me && (me.kp = j), saveMe(), keep(j);
        }), F = o.feed || feed(st, [PREFIX + "T" + me.t + "-", PREFIX + "PHASE"], o.pollMs || 1200), F.subscribe(function(rows, err) {
          if (me) {
            if (err) {
              error = "Connection problem: trying again", fire();
              return;
            }
            error && /^Connection/.test(error) && (error = null), inLane(function() {
              return ready.then(function() {
                return digest(rows);
              });
            }).then(fire);
          }
        });
      }
      function digest(rows) {
        var p = Promise.resolve();
        return rows.slice().sort(function(a, b) {
          return a.t - b.t;
        }).forEach(function(w) {
          p = p.then(function() {
            return me && one(w);
          });
        }), p.then(autoJoin);
      }
      function one(w) {
        if (w.poll_id === PREFIX + "PHASE") {
          var x = readSigned(w.choice);
          return !x || !x.ph ? void 0 : x.ph === "LOBBY" ? verify(x.vk, w.choice).then(function(ok) {
            return ok && fingerprint(x.vk);
          }).then(function(fp) {
            if (!fp || o.pin && fp !== o.pin) {
              forged++;
              return;
            }
            L && w.t <= L.t || (reset(), L = { g: x.g, ek: x.ek, vk: x.vk, t: w.t }, phase = x, phaseAt = w.t, lastQ = x.q, clock(w));
          }) : !L || x.g !== L.g ? void 0 : x.ph === "FREE" ? x.t !== (me && me.t) || frozen ? void 0 : verify(L.vk, w.choice).then(function(ok) {
            if (ok) {
              var was = holds() && x.s === me.s;
              delete taken[x.s], delete seats[x.s], was && w.live && (me = null, saveMe(), error = "Your professor freed this seat. Pick your table and seat again.");
            }
          }) : x.q <= lastQ ? void 0 : verify(L.vk, w.choice).then(function(ok) {
            if (!ok) {
              forged++;
              return;
            }
            if (clock(w), lastQ = x.q, x.ph === "CLOCK") {
              held = { paused: !!x.paused, left: x.left, at: w.t };
              return;
            }
            phase = x, phaseAt = w.t, held = null, x.seats && (frozen = x.seats, frozenAt = w.t);
          });
        }
        if (!(!L || w.t < L.t)) {
          var m = TO_PHONE.exec(w.poll_id.slice(PREFIX.length));
          if (!(!m || !me || m[1] !== me.t)) {
            var s = String(w.voter_id).charAt(1), where = w.poll_id + "|" + w.voter_id;
            if (m[2]) {
              var j = parse(w.choice);
              return !j || j.g !== L.g || w.voter_id.charAt(0) !== me.t || frozen ? void 0 : seatRow(taken, s, m[2], j, w.t).then(function() {
                taken[s] ? seats[s] = taken[s].k : delete seats[s];
              });
            }
            if (m[4] === "A" || m[4] === "L") {
              tap && tap.c === w.choice && tapIn();
              return;
            }
            if (m[4] === "W")
              return s === me.s || !seats[s] ? void 0 : keyTo("m" + s, seats[s]).then(function(k) {
                return open(k, (parse(w.choice) || {}).r, where);
              }).then(function(msg) {
                msg && String(msg.to) === me.s && !inbox.some(function(i) {
                  return i.from === s && i.night === +m[3];
                }) && inbox.push({ from: s, night: +m[3], text: msg.line ? R.lineText(msg.line) || "" : String(msg.text || "").slice(0, R.MAX_TEXT) });
              });
            if (m[4] !== "W" && m[5] === me.s && w.voter_id === "board")
              return keyTo("board", L.ek).then(function(k) {
                return open(k, w.choice, where);
              }).then(function(r) {
                r && r.n === +m[3] && ((m[4] === "R" ? results : m[4] === "D" ? deals : infos)[r.n] = r);
              });
          }
        }
      }
      function clock(w) {
        if (w.live) {
          var d = w.seenAt - w.t / 1e3;
          if (offset === null || d < offset || d > offset + 5e3) {
            offset = d;
            try {
              disk.setItem(KEY + "-offset", JSON.stringify(d));
            } catch {
            }
          }
        }
      }
      function keyTo(id, pub) {
        return id += "|" + pub, keys[id] || (keys[id] = shared(pair.privateKey, pub, L.g));
      }
      function autoJoin() {
        if (!(!L || !me || joinedFor === L.g || frozen)) {
          if (seats[me.s]) {
            seats[me.s] === me.kp.p && (joinedFor = L.g);
            return;
          }
          joinedFor = L.g;
          var who = me, x = rid(12);
          return who.x = x, who.xg = L.g, saveMe(), hash(x).then(function(h) {
            return st.post({ poll_id: PREFIX + "T" + who.t + "-JOIN", choice: JSON.stringify({ g: L.g, k: who.kp.p, h }), voter_id: who.t + who.s });
          }).then(function(ok) {
            ok ? (error = null, F.now()) : (joinedFor = null, error = "Could not join. Trying again");
          });
        }
      }
      function sent(kind) {
        return parse(disk.getItem(KEY + "-" + kind) || "null") || {};
      }
      function note(kind, id, val) {
        var a = sent(kind);
        (a.g !== L.g || a.who !== me.t + me.s) && (a = { g: L.g, who: me.t + me.s, v: {} }), a.v[id] = val;
        try {
          disk.setItem(KEY + "-" + kind, JSON.stringify(a));
        } catch {
        }
      }
      function read(kind) {
        var a = sent(kind);
        return L && me && a.g === L.g && a.who === me.t + me.s ? a.v : {};
      }
      function free() {
        if (!me || !L || !me.x || me.xg !== L.g || !holds() || frozen) return Promise.resolve(!0);
        var row = { poll_id: PREFIX + "T" + me.t + "-LEAVE", choice: JSON.stringify({ g: L.g, x: me.x }), voter_id: me.t + me.s };
        return st.post(row).then(function(ok) {
          return ok || st.post(row);
        }).then(function(ok) {
          return ok || st.post(row);
        });
      }
      P.join = function(t, s) {
        return LETTERS.indexOf(t) < 0 || !SEATNO.test(s) ? Promise.resolve(!1) : free().then(function() {
          var d = parse(disk.getItem(KEY + "-key") || "null");
          return me = { t, s: String(s), day: (new Date()).toDateString(), kp: me && me.kp || (d && d.day === (new Date()).toDateString() ? d.j : null) }, me.kp || (pair = null), saveMe(), error = null, begin(), fire(), !0;
        });
      }, P.leave = function() {
        return free().then(function() {
          return me = null, saveMe(), F && !o.feed && F.stop(), F = null, reset(), L = null, fire(), !0;
        });
      };
      var finding = !1, lookAt = 0, tick = null;
      function look() {
        return st.get([PREFIX], midnight()).then(function(rows) {
          rows.forEach(function(w) {
            w.t = tkey(w.created_at);
          }), rows.sort(function(a, b) {
            return a.t - b.t || (a.id < b.id ? -1 : 1);
          });
          var game = null, T = {}, begun = !1, p = Promise.resolve();
          return rows.forEach(function(w) {
            p = p.then(function() {
              if (w.poll_id === PREFIX + "PHASE") {
                var x = readSigned(w.choice);
                if (!x || !x.ph || x.ph !== "LOBBY" && (!game || x.g !== game.g)) return;
                var vk = x.ph === "LOBBY" ? x.vk : game.vk;
                return verify(vk, w.choice).then(function(ok) {
                  return ok && x.ph === "LOBBY" && o.pin ? fingerprint(vk).then(function(fp) {
                    return fp === o.pin;
                  }) : ok;
                }).then(function(ok) {
                  ok && (x.ph === "LOBBY" ? (game = x, T = {}, begun = !1) : x.ph === "FREE" ? !begun && T[x.t] && delete T[x.t][x.s] : x.n >= 1 && (begun = !0));
                });
              }
              var m = TO_BOARD.exec(w.poll_id.slice(PREFIX.length));
              if (!(!m || !m[2] || !game || begun || !SEAT.test(w.voter_id) || w.voter_id.charAt(0) !== m[1])) {
                var j = parse(w.choice);
                if (j && j.g === game.g) return seatRow(T[m[1]] || (T[m[1]] = {}), w.voter_id.charAt(1), m[2], j, w.t);
              }
            });
          }), p.then(function() {
            return game && !begun ? T : null;
          });
        });
      }
      function sitting(T, k) {
        return LETTERS.filter(function(t) {
          return Object.keys(T[t] || {}).length === k;
        });
      }
      function pickOne(a) {
        return a[Math.floor(Math.random() * a.length)];
      }
      function openSeat(T, t) {
        return T[t] && T[t][1] ? "2" : T[t] && T[t][2] ? "1" : pickOne(["1", "2"]);
      }
      P.whisper = function(to, m) {
        if (!phase || phase.ph !== "TALK" || !inGame() || !seats[to] || to === me.s) return Promise.resolve(!1);
        var n = phase.n, id = n + ">" + to, body = { to };
        if (read("w")[id] || sending[id]) return Promise.resolve(!1);
        if (m.line) {
          if (!R.lineText(m.line)) return Promise.resolve(!1);
          body.line = m.line;
        } else if (body.text = String(m.text || "").replace(/\s+/g, " ").trim().slice(0, R.MAX_TEXT), !body.text || !phase.typed) return Promise.resolve(!1);
        sending[id] = !0, fire();
        var pid = PREFIX + "T" + me.t + "-N" + n + "-W", where = pid + "|" + me.t + me.s;
        return Promise.all([keyTo("m" + to, seats[to]), keyTo("board", L.ek)]).then(function(k) {
          return Promise.all([seal(k[0], body, where), seal(k[1], body, where)]);
        }).then(function(c) {
          return st.post({ poll_id: pid, choice: JSON.stringify({ r: c[0], b: c[1] }), voter_id: me.t + me.s });
        }).then(function(ok) {
          return delete sending[id], ok ? (note("w", id, body.line ? R.lineText(body.line) : body.text), error = null) : error = "That whisper did not send. Try again.", fire(), ok;
        }).catch(function() {
          return delete sending[id], error = "That whisper did not send. Try again.", fire(), !1;
        });
      };
      var tap = null;
      function tapIn() {
        if (tap) {
          var x = tap;
          tap = null, note("a", x.id, x.a), error = null, fire(), x.done(!0);
        }
      }
      function tapSend() {
        var x = tap;
        if (x) {
          if (!phase || phase.ph !== x.ph || phase.n !== x.n) {
            tap = null, error = "Your choice did not reach the projector in time.", fire(), x.done(!1);
            return;
          }
          st.post(x.row).then(function(ok) {
            tap === x && (ok ? tapIn() : (error = "Slow connection: still sending your choice", fire(), setTimeout(tapSend, 900)));
          });
        }
      }
      function lead() {
        var d = phase && (deals[phase.n] || infos[phase.n]);
        return d ? d.lead : null;
      }
      function turn() {
        return !phase || !inGame() || phase.ph !== "ACT" ? null : String(phase.n);
      }
      function heard() {
        return phase.ph === "ACT" && infos[phase.n] ? infos[phase.n].said : void 0;
      }
      function mine() {
        return { n: phase.n, role: "all", seats: P.view().mates.concat(me.s).sort(), me: me.s, said: heard() };
      }
      P.act = function(a) {
        var id = turn();
        if (!id || read("a")[id] || tap || !R.valid(a, mine())) return Promise.resolve(!1);
        var x = tap = { n: phase.n, ph: phase.ph, id, a, c: null, row: null, done: null }, pid = PREFIX + "T" + me.t + "-N" + x.n + "-A";
        return new Promise(function(done) {
          x.done = done, fire(), keyTo("board", L.ek).then(function(k) {
            return seal(k, { a }, pid + "|" + me.t + me.s);
          }).then(function(c) {
            x.c = c, x.row = { poll_id: pid, choice: c, voter_id: me.t + me.s }, tapSend();
          }).catch(function() {
            tap = null, error = "That tap did not send. Tap again.", fire(), done(!1);
          });
        });
      };
      function holds() {
        return me && seats[me.s] && me.kp && seats[me.s] === me.kp.p;
      }
      function inGame() {
        return holds() && (!frozen || (frozen[me.t] || []).indexOf(me.s) >= 0);
      }
      P.view = function() {
        var v = { stage: "pick", error, me: me ? { table: me.t, seat: me.s } : null, mates: [], inbox: inbox.slice(), sent: {}, sending: {}, history: [], total: R.START, result: null, myAct: null, game: R.id, deal: null, myTurn: !1, choices: [], finding };
        if (!me) return v;
        if (!L)
          return v.stage = "waiting", v;
        var n = phase.n, list = frozen ? frozen[me.t] || [] : Object.keys(seats).sort();
        v.mates = list.filter(function(s) {
          return s !== me.s;
        }), v.typed = !!phase.typed, v.night = n, v.practice = n === 0, v.die = phase.die || null, v.last = !!phase.last, v.called = !!phase.called, v.paused = !!(held && held.paused), held && held.paused ? v.left = held.left : held && offset !== null ? v.left = Math.max(0, Math.ceil(held.left - (Date.now() - offset - held.at / 1e3) / 1e3)) : v.left = phase.s && offset !== null ? Math.max(0, Math.ceil(phase.s - (Date.now() - offset - phaseAt / 1e3) / 1e3)) : null;
        var w = read("w");
        Object.keys(w).forEach(function(k) {
          var p = k.split(">");
          +p[0] === n && (v.sent[p[1]] = w[k]);
        }), Object.keys(sending).forEach(function(k) {
          var p = k.split(">");
          p[1] && +p[0] === n && (v.sending[p[1]] = !0);
        });
        var a = read("a");
        if (v.myAct = a[n] || a["L" + n] || null, v.acting = !!tap, v.result = (phase.ph === "DAWN" || phase.ph === "END") && results[n] || null, Object.keys(results).map(Number).filter(function(k) {
          return k >= 1;
        }).sort(function(a2, b) {
          return a2 - b;
        }).forEach(function(k) {
          v.history.push(results[k]), v.total = results[k].total;
        }), seats[me.s] && !holds() ? v.stage = "taken" : seats[me.s] ? inGame() ? !v.mates.length && phase.ph !== "END" ? v.stage = "alone" : v.stage = phase.ph.toLowerCase() : v.stage = "late" : v.stage = frozen ? "late" : "joining", v.stage === "lead" || v.stage === "act") {
          var id = turn();
          v.myTurn = !!id && !a[id], id && (v.choices = R.choices ? R.choices({ n, role: "all", seats: v.mates.concat(me.s).sort(), me: me.s, said: heard() }) : []);
        }
        return v;
      }, P.stop = function() {
        clearInterval(tick), F && !o.feed && F.stop();
      }, me && begin();
    }
    return { sheet: R, LETTERS, PREFIX, ERASE_PREFIX, Board, Phone };
  }
  var night = forGame(NIGHT), api = {
    PREFIX: night.PREFIX,
    ERASE_PREFIX: night.ERASE_PREFIX,
    LETTERS: night.LETTERS,
    store,
    pickStore,
    feed,
    Board: night.Board,
    Phone: night.Phone,
    forGame,
    memStorage,
    ok: !!subtle,
    _: { newPair, jwkOut, shared, seal, open, sign, verify, EC, SG, tkey }
  };
  typeof module < "u" && module.exports ? module.exports = api : root.NightNet = api;
})(typeof window < "u" ? window : globalThis);
