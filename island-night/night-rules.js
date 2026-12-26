(function(root) {
  "use strict";
  var RULES = { PANEL: 6, TAKE: 4, FIRST_DIE_NIGHT: 3, DIE: 6, MIN_SEATS: 2, MAX_SEATS: 5 }, LINES = [
    { id: "stay", text: "I'll stay tonight.", promise: "STAY" },
    { id: "deal", text: "Leave me alone and I'll leave you alone." },
    { id: "threat", text: "If you rob me, I'll rob you back." },
    { id: "ask", text: "Was it you?", from: 2 },
    { id: "deny", text: "It wasn't me.", from: 2 }
  ], MAX_TEXT = 80;
  function target(act, me, seats) {
    var m = /^STEAL:(\d)$/.exec(act || "");
    return m && m[1] !== me && seats.indexOf(m[1]) >= 0 ? m[1] : null;
  }
  function playNight(seats, acts) {
    var out = { pts: {}, panel: {}, robbedBy: {}, took: {}, from: {} };
    return seats.forEach(function(s) {
      out.robbedBy[s] = [], out.from[s] = target(acts[s], s, seats);
    }), seats.forEach(function(s) {
      out.from[s] && out.robbedBy[out.from[s]].push(s);
    }), seats.forEach(function(s) {
      out.panel[s] = out.robbedBy[s].length ? 0 : RULES.PANEL, out.took[s] = out.from[s] ? Math.floor(RULES.TAKE / out.robbedBy[out.from[s]].length) : 0, out.pts[s] = out.panel[s] + out.took[s];
    }), out;
  }
  function classTotals(nights) {
    var T = {
      tables: 0,
      players: 0,
      nights: nights.length,
      byNight: [],
      beforeLast: { thefts: 0, choices: 0 },
      nightBefore: null,
      lastNight: null,
      promises: 0,
      broken: 0,
      average: 0,
      allStay: RULES.PANEL * nights.length,
      totals: {}
    }, sum = 0;
    return nights.forEach(function(N) {
      var row = { n: N.n, last: !!N.last, thefts: 0, robbed: 0, choices: 0, points: 0 };
      Object.keys(N.tables).forEach(function(t) {
        var B = N.tables[t], P = T.totals[t] || (T.totals[t] = {});
        B.seats.forEach(function(s) {
          row.choices++, B.res.from[s] && row.thefts++, B.res.robbedBy[s].length && row.robbed++, row.points += B.res.pts[s], P[s] = (P[s] || 0) + B.res.pts[s], (B.promised || []).indexOf(s) >= 0 && (T.promises++, B.res.from[s] && T.broken++);
        });
      }), sum += row.points, T.byNight.push(row), N.last ? T.lastNight = row : (T.beforeLast.thefts += row.thefts, T.beforeLast.choices += row.choices, T.nightBefore = row);
    }), T.tables = Object.keys(T.totals).length, Object.keys(T.totals).forEach(function(t) {
      T.players += Object.keys(T.totals[t]).length;
    }), T.average = T.players ? sum / T.players : 0, T;
  }
  function replay(nights) {
    return nights.map(function(N) {
      var o = { n: N.n, last: !!N.last, called: !!N.called, die: N.die || null, seats: 0, dark: 0 };
      return Object.keys(N.tables).forEach(function(t) {
        var B = N.tables[t];
        o.seats += B.seats.length, o.dark += B.seats.filter(function(s) {
          return B.res.robbedBy[s].length;
        }).length;
      }), o;
    });
  }
  function ruleCard() {
    return [
      "Stay: your panel gives you " + RULES.PANEL + ".",
      "Steal: you also take " + RULES.TAKE + " from one player's panel. That panel gives its owner 0 tonight.",
      "Two thieves on one panel get " + RULES.TAKE / 2 + " each. Three or more get 1 each.",
      "In the morning, only the robbed player learns who did it.",
      "From night " + RULES.FIRST_DIE_NIGHT + ", a die rolls before you talk. A six means tonight is the last night.",
      "If class time runs out, your professor will call the last night.",
      "If time runs out, the choice you picked counts. If you picked nothing, you stay. Each point is one raffle ticket."
    ];
  }
  function ruleParts() {
    return {
      pictures: [
        { id: "stay", head: "Stay", text: "You get your own panel's points.", n: RULES.PANEL },
        { id: "steal", head: "Steal", text: "You also take from one player.", n: "+" + RULES.TAKE },
        { id: "robbed", head: "Robbed", text: "Your own panel gives you nothing.", n: 0 }
      ],
      lines: [
        { id: "who", text: "Only the robbed player learns who did it." },
        { id: "die", text: "From night " + RULES.FIRST_DIE_NIGHT + ", we roll a die. A six: last night." },
        { id: "ticket", text: "Each point is one raffle ticket." }
      ],
      small: [
        "Two thieves on one panel get " + RULES.TAKE / 2 + " each. Three or more get 1 each.",
        "If time runs out, the choice you picked counts. If you picked nothing, you stay.",
        "If class time runs out, your professor will call the last night."
      ]
    };
  }
  function lineText(id) {
    var l = LINES.filter(function(x) {
      return x.id === id;
    })[0];
    return l ? l.text : null;
  }
  function next(P, x) {
    var n = P.n, T = Object.assign({ talk1: 60, talk: 35, act: 20, dawn: 10 }, x.times || {});
    if (P.ph === "TALK") return { ph: "ACT", n, die: P.die, last: P.last, called: P.called, s: T.act };
    if (P.ph === "ACT") return { ph: "DAWN", n, die: P.die, last: P.last, called: P.called, s: T.dawn };
    if (P.ph === "DAWN" && P.last) return { ph: "END", n, s: 0 };
    if (P.ph === "END") return null;
    n = P.ph === "LOBBY" ? 0 : n + 1;
    var die = null, called = !1;
    return n >= 1 && x.stopLast ? called = !0 : n >= RULES.FIRST_DIE_NIGHT && (die = x.roll(RULES.DIE)), { ph: "TALK", n, first: !0, die, last: called || die === RULES.DIE, called, s: n <= 1 ? T.talk1 : T.talk };
  }
  var api = {
    id: "night",
    name: "The Island Sends You Back",
    prefix: "island-night-test-night-",
    erase: "island-night-test-",
    MIN_SEATS: RULES.MIN_SEATS,
    MAX_SEATS: RULES.MAX_SEATS,
    START: 0,
    leads: !1,
    next,
    waits: function(P) {
      return P.ph === "DAWN" && P.n === 0;
    },
    valid: function(act, c) {
      return act === "STAY" || !!target(act, c.me, c.seats);
    },
    none: function() {
      return "STAY";
    },
    play: function(seats, acts) {
      return playNight(seats, acts);
    },
    tell: function(res, s) {
      return { panel: res.panel[s], took: res.took[s], from: res.from[s], by: res.robbedBy[s] };
    },
    RULES,
    LINES,
    MAX_TEXT,
    target,
    playNight,
    classTotals,
    replay,
    ruleCard,
    ruleParts,
    lineText
  };
  typeof module < "u" && module.exports ? module.exports = api : root.NightRules = api;
})(typeof window < "u" ? window : globalThis);
