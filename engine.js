/* The rulebook: turns a family (or a team) into shuffled bingo cards, and checks for BINGO.
   No screens and no browser code here, so tools/sim.js can test it in plain Node. */
(function (root) {
  "use strict";
  var DATA = typeof module !== "undefined" && module.exports ? require("./squares.js") : root.BingoSquares;

  var MAX_PLAYERS = 40;
  var NAMED_PER_CARD = 14; // how many of a card's 24 squares are about your people, when there are enough

  /* A small repeatable random number maker: the same seed always deals the same cards. */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(list, r) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1));
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }
  /* Picks n items without repeats; items with a bigger weight are picked first more often. */
  function weightedPick(items, weights, n, r) {
    var keyed = items.map(function (it, i) {
      return { it: it, k: Math.pow(r(), 1 / (weights[i] || 1)) };
    });
    keyed.sort(function (x, y) {
      return y.k - x.k;
    });
    return keyed.slice(0, n).map(function (x) {
      return x.it;
    });
  }

  function clean(s, max) {
    return String(s == null ? "" : s)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, max || 80);
  }
  function cap(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  function occasion(id) {
    for (var i = 0; i < DATA.OCCASIONS.length; i++) if (DATA.OCCASIONS[i].id === id) return DATA.OCCASIONS[i];
    return DATA.OCCASIONS[0];
  }

  /* "Mike" + "blames the GPS" = "Mike blames the GPS". Also copes with "Mike blames…" and quotes. */
  function personSquare(name, quirk) {
    var q = clean(quirk, 70).replace(/[.!]+$/, "");
    if (!q) return "";
    if (!name) return cap(q);
    if (q.toLowerCase().indexOf(name.toLowerCase()) === 0) return cap(q);
    if (/^[“"']/.test(q)) return name + ": " + q;
    return name + " " + q.charAt(0).toLowerCase() + q.slice(1);
  }

  /* Words the family asked to keep off the cards ("exes, politics, weight"). */
  function avoidList(text) {
    return String(text || "")
      .toLowerCase()
      .split(/[,;\n]+/)
      .map(function (w) {
        return w.trim();
      })
      .filter(function (w) {
        return w.length >= 3;
      });
  }
  function allowed(text, avoid) {
    var t = text.toLowerCase();
    for (var i = 0; i < avoid.length; i++) if (t.indexOf(avoid[i]) >= 0) return false;
    return true;
  }

  var SMALL = { the: 1, and: 1, for: 1, you: 1, someone: 1, somebody: 1, their: 1, with: 1, that: 1, then: 1, about: 1, says: 1, just: 1, all: 1, one: 1, has: 1, are: 1, was: 1, gets: 1, get: 1 };
  function words(t) {
    var out = {};
    (t.toLowerCase().match(/[a-z0-9]+/g) || []).forEach(function (w) {
      if (w.length > 2 && !SMALL[w]) out[w] = true;
    });
    return Object.keys(out);
  }
  /* Share of the shorter square's words that the other one also has. */
  function overlap(a, b) {
    if (a.length < 3 || b.length < 3) return 0;
    var n = 0;
    for (var i = 0; i < a.length; i++) if (b.indexOf(a[i]) >= 0) n++;
    return n / Math.min(a.length, b.length);
  }

  function levelWeight(level, humor) {
    var gap = humor - level;
    return gap === 0 ? 3 : gap === 1 ? 1.6 : 1;
  }

  /* Suggestions shown under a person while their quirks are typed: the signature moves, without the name. */
  function suggestions(occasionId, humor, avoidText) {
    var occ = occasion(occasionId),
      avoid = avoidList(avoidText);
    return (DATA.MOVES[occ.crowd] || [])
      .filter(function (m) {
        return m[0] <= humor && allowed(m[1], avoid);
      })
      .map(function (m) {
        return m[1].replace("{name} ", "");
      });
  }

  /* Everything a game will draw from, before dealing. Also used to show "You have N squares". */
  function pool(setup, r) {
    r = r || rng(1);
    var occ = occasion(setup.occasion);
    var humor = Math.max(1, Math.min(3, setup.humor | 0 || 2));
    var avoid = avoidList(setup.offLimits);
    var seen = {};
    var kept = [];
    /* New, and not just a near-copy of one we already have ("Aunt brings enough dip…" vs "Aunt Linda brings enough dip…"). */
    function fresh(t) {
      var k = t.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (!k || seen[k]) return false;
      var w = words(t);
      for (var i = 0; i < kept.length; i++) if (overlap(w, kept[i]) >= 0.75) return false;
      seen[k] = true;
      kept.push(w);
      return true;
    }

    var people = (setup.people || [])
      .map(function (p) {
        return { name: clean(p.name, 24), quirks: (p.quirks || []).map(function (q) { return clean(q, 70); }).filter(Boolean) };
      })
      .filter(function (p) {
        return p.name || p.quirks.length;
      });

    // 1. What you typed about your people always makes it in (you wrote it; the off-limits list is for our squares).
    var personal = [];
    people.forEach(function (p) {
      p.quirks.forEach(function (q) {
        var s = personSquare(p.name, q);
        if (s && fresh(s)) personal.push(s);
      });
    });

    // 2. Signature moves for each named person, more for the people you said less about.
    var moves = [];
    var used = {};
    var tpl = (DATA.MOVES[occ.crowd] || []).filter(function (m) {
      return m[0] <= humor && allowed(m[1], avoid);
    });
    people.forEach(function (p) {
      if (!p.name) return;
      var want = p.quirks.length >= 3 ? 1 : p.quirks.length >= 1 ? 2 : 3;
      var choices = weightedPick(
        tpl,
        tpl.map(function (m) {
          return levelWeight(m[0], humor) * (used[m[1]] ? 0.15 : 1);
        }),
        tpl.length,
        r
      );
      for (var i = 0; i < choices.length && want > 0; i++) {
        var s = choices[i][1].replace("{name}", p.name);
        if (fresh(s)) {
          moves.push(s);
          used[choices[i][1]] = true;
          want--;
        }
      }
    });

    // 3. The occasion's own squares, leaning toward the chosen humor level.
    var general = [],
      weights = [];
    occ.squares.forEach(function (sq) {
      if (sq[0] <= humor && allowed(sq[1], avoid) && fresh(sq[1])) {
        general.push(sq[1]);
        weights.push(levelWeight(sq[0], humor));
      }
    });

    return { occasion: occ, humor: humor, people: people, personal: personal, moves: moves, general: general, weights: weights };
  }

  function seedFrom(text) {
    var h = 2166136261;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /* Makes the whole game. Returns { error } in plain words if it can't. */
  function build(setup) {
    var seed = setup.seed >>> 0 || seedFrom(JSON.stringify(setup) + Date.now());
    var r = rng(seed);
    var P = pool(setup, r);
    var occ = P.occasion;
    var count = Math.max(1, Math.min(MAX_PLAYERS, setup.players ? setup.players.length : 0));
    var total = P.personal.length + P.moves.length + P.general.length;
    if (total < 24) {
      return { error: "That leaves only " + total + " squares and a card needs 24. Add a few more quirks, or take something off the off-limits list." };
    }

    var named = P.personal.length + P.moves.length;
    var wantNamed = Math.min(named, NAMED_PER_CARD, 24);
    if (P.general.length < 24 - wantNamed) wantNamed = 24 - P.general.length;

    var cards = [],
      keys = {};
    for (var c = 0; c < count; c++) {
      var squares = null;
      for (var attempt = 0; attempt < 80; attempt++) {
        if (attempt >= 40) {
          // a small pool keeps dealing the same set: draw from everything instead, so cards still differ
          squares = shuffle(P.personal.concat(P.moves, P.general), r).slice(0, 24);
          key = squares.slice().sort().join("|");
          if (!keys[key]) {
            keys[key] = true;
            break;
          }
          continue;
        }
        // your own quirks first, then signature moves, then the occasion's squares
        var fromPersonal = shuffle(P.personal, r).slice(0, Math.min(P.personal.length, wantNamed));
        var fromMoves = shuffle(P.moves, r).slice(0, wantNamed - fromPersonal.length);
        var picked = fromPersonal.concat(fromMoves);
        var fill = weightedPick(P.general, P.weights, 24 - picked.length, r);
        squares = shuffle(picked.concat(fill), r);
        var key = squares.slice().sort().join("|");
        if (!keys[key]) {
          keys[key] = true;
          break;
        }
      }
      cards.push({ player: clean((setup.players || [])[c], 24) || "Player " + (c + 1), squares: squares });
    }

    var family = clean(setup.family, 30);
    var edition = family
      ? occ.crowd === "team"
        ? family + " Edition"
        : occ.crowd === "wedding"
        ? family + " Wedding Edition"
        : occ.crowd === "friends"
        ? occ.id === "bachelorette" ? family + "’s Bachelorette Edition" : family + " Edition"
        : "The " + family + " Family Edition"
      : "";
    var master = {};
    cards.forEach(function (cd) {
      cd.squares.forEach(function (s) {
        master[s] = true;
      });
    });

    return {
      v: 1,
      seed: seed,
      occasion: occ.id,
      humor: P.humor,
      title: occ.title,
      edition: edition,
      free: clean(setup.free, 80) || occ.free,
      pattern: setup.pattern || "line",
      cards: cards,
      master: Object.keys(master).sort(function (a, b) {
        return a.replace(/^[^a-z0-9]+/i, "").localeCompare(b.replace(/^[^a-z0-9]+/i, ""));
      })
    };
  }

  /* Squares are numbered 0..24, row by row. 12 is the free space in the middle. */
  var LINES = (function () {
    var L = [],
      i,
      j;
    for (i = 0; i < 5; i++) {
      var row = [],
        col = [];
      for (j = 0; j < 5; j++) {
        row.push(i * 5 + j);
        col.push(j * 5 + i);
      }
      L.push(row, col);
    }
    L.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);
    return L;
  })();
  var PATTERNS = {
    line: { name: "Five in a row", note: "Across, down or diagonal." },
    corners: { name: "Four corners", note: "All four corner squares." },
    blackout: { name: "Full Meltdown", note: "Every single square." }
  };

  /* marks: 25 true/false values. Returns the winning squares, or null. */
  function win(marks, pattern) {
    var m = function (i) {
      return i === 12 || !!marks[i];
    };
    if (pattern === "corners") return [0, 4, 20, 24].every(m) ? [0, 4, 20, 24] : null;
    if (pattern === "blackout") {
      for (var i = 0; i < 25; i++) if (!m(i)) return null;
      return LINES[0].concat(LINES[2], LINES[4], LINES[6], LINES[8]);
    }
    var hit = [];
    LINES.forEach(function (line) {
      if (line.every(m)) hit = hit.concat(line);
    });
    return hit.length ? hit : null;
  }

  var api = {
    build: build,
    pool: pool,
    win: win,
    suggestions: suggestions,
    occasion: occasion,
    personSquare: personSquare,
    PATTERNS: PATTERNS,
    MAX_PLAYERS: MAX_PLAYERS,
    data: DATA
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BingoEngine = api;
})(this);
