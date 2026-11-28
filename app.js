/* The screens: home, the four setup steps, playing a card, the judge's list, printing.
   Everything stays on this phone. Nothing is sent anywhere. */
(function () {
  "use strict";
  var BRAND = window.GameBrand;
  var E = window.BingoEngine;
  var D = E.data;
  var app = document.getElementById("app");
  var KEY = BRAND.storagePrefix + ".";

  /* ---------- small helpers ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function load(k, d) {
    try {
      var v = JSON.parse(localStorage.getItem(KEY + k));
      return v == null ? d : v;
    } catch (e) {
      return d;
    }
  }
  function save(k, v) {
    try {
      localStorage.setItem(KEY + k, JSON.stringify(v));
    } catch (e) {}
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function shuffled(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }
  function day(t) {
    try {
      return new Date(t).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
    } catch (e) {
      return "";
    }
  }

  /* ---------- talking to the iPhone app (see Bridge.swift); in a browser none of this is needed ---------- */
  var NATIVE = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.bingo);
  function tellApp(msg) {
    try {
      window.webkit.messageHandlers.bingo.postMessage(msg);
      return true;
    } catch (e) {
      return false;
    }
  }
  window.BingoNative = {
    printed: function () {
      document.body.classList.remove("printing");
    }
  };

  /* ---------- state ---------- */
  function blankDraft() {
    return {
      occasion: BRAND.defaultOccasion,
      family: "",
      people: [{ name: "", quirks: [] }],
      humor: 2,
      offLimits: "",
      count: 6,
      players: [],
      pattern: "line",
      free: ""
    };
  }
  var S = {
    screen: "home",
    step: 0,
    draft: load("draft", null) || blankDraft(),
    games: load("games", []),
    gameId: null,
    card: 0,
    readout: "",
    ideas: {}, // person index -> list of suggestions currently shown
    confirmDelete: null
  };
  function game() {
    for (var i = 0; i < S.games.length; i++) if (S.games[i].id === S.gameId) return S.games[i];
    return null;
  }
  function saveGames() {
    save("games", S.games);
  }
  function saveDraft() {
    save("draft", S.draft);
  }

  /* Paint the screen in the occasion's colors. */
  function theme(occId) {
    var c = E.occasion(occId).colors;
    var r = document.documentElement.style;
    r.setProperty("--paper", c.paper);
    r.setProperty("--paper2", c.paper2);
    r.setProperty("--a", c.a);
    r.setProperty("--b", c.b);
    r.setProperty("--gold", c.gold);
    r.setProperty("--ink", c.ink);
  }

  /* ---------- little drawings, one per occasion (simple vintage shapes, no clip art) ---------- */
  function ornament(id, size) {
    var s = size || 34;
    var A = "var(--a)",
      B = "var(--b)",
      G = "var(--gold)";
    var body = {
      holly:
        '<path d="M20 22 C12 14 8 18 2 13 C6 11 6 8 4 5 C10 7 12 4 14 2 C15 8 19 9 20 22Z" fill="' + B + '"/>' +
        '<path d="M20 22 C28 14 32 18 38 13 C34 11 34 8 36 5 C30 7 28 4 26 2 C25 8 21 9 20 22Z" fill="' + B + '" opacity=".75"/>' +
        '<circle cx="17" cy="24" r="4" fill="' + A + '"/><circle cx="24" cy="25" r="4" fill="' + A + '"/><circle cx="20.5" cy="30" r="4" fill="' + A + '"/>',
      leaf:
        '<path d="M20 2 L23 11 L31 7 L28 16 L37 17 L30 23 L33 30 L23 27 L21 36 L19 36 L17 27 L7 30 L10 23 L3 17 L12 16 L9 7 L17 11Z" fill="' + A + '"/>' +
        '<path d="M20 12 V38" stroke="' + B + '" stroke-width="1.6"/>',
      pennant:
        '<path d="M1 6 Q20 14 39 6" stroke="' + B + '" stroke-width="1.5" fill="none"/>' +
        '<path d="M5 8 L13 10.5 L8 22Z" fill="' + A + '"/><path d="M16 10.8 L24 11 L20 24Z" fill="' + G + '"/><path d="M27 10.5 L35 8 L32 22Z" fill="' + B + '"/>',
      cup:
        '<path d="M6 16 H28 V28 A8 8 0 0 1 20 36 H14 A8 8 0 0 1 6 28Z" fill="' + A + '"/>' +
        '<path d="M28 19 A5 5 0 0 1 28 29" stroke="' + A + '" stroke-width="3" fill="none"/>' +
        '<path d="M12 12 C10 9 14 7 12 3 M18 12 C16 9 20 7 18 3 M24 12 C22 9 26 7 24 3" stroke="' + B + '" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
      rings:
        '<circle cx="15" cy="22" r="10" stroke="' + G + '" stroke-width="3.2" fill="none"/>' +
        '<circle cx="25" cy="22" r="10" stroke="' + A + '" stroke-width="3.2" fill="none"/>' +
        '<path d="M22 4 L25 8 L28 4 L25 10Z" fill="' + B + '"/>',
      sun:
        '<circle cx="20" cy="20" r="8" fill="' + A + '"/>' +
        '<g stroke="' + G + '" stroke-width="2.4" stroke-linecap="round"><path d="M20 2V7M20 33V38M2 20H7M33 20H38M7 7L10.5 10.5M29.5 29.5L33 33M33 7L29.5 10.5M10.5 29.5L7 33"/></g>',
      champagne:
        '<path d="M9 4 H19 L18 14 A4 4 0 0 1 10 14Z" fill="' + G + '"/><path d="M14 18 V31 M9 32 H19" stroke="' + B + '" stroke-width="1.8" stroke-linecap="round"/>' +
        '<path d="M21 6 H31 L30 16 A4 4 0 0 1 22 16Z" fill="' + A + '" opacity=".85"/><path d="M26 20 V33 M21 34 H31" stroke="' + B + '" stroke-width="1.8" stroke-linecap="round"/>' +
        '<circle cx="20" cy="3" r="1.3" fill="' + G + '"/><circle cx="16" cy="8" r="1" fill="#fff" fill-opacity=".7"/><circle cx="27" cy="10" r="1" fill="#fff" fill-opacity=".7"/>',
      cocktail:
        '<path d="M6 8 H34 L20 22Z" fill="' + A + '"/><path d="M20 22 V34 M13 35 H27" stroke="' + B + '" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M24 4 L31 14" stroke="' + B + '" stroke-width="1.4"/><circle cx="16" cy="12" r="2.6" fill="' + G + '"/>',
      palm:
        '<path d="M21 16 Q23 27 19 37" stroke="' + B + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
        '<path d="M21 15 C15 7 8 8 3 12 C9 11 14 12 21 15Z M21 15 C27 7 34 8 38 13 C32 11 27 12 21 15Z M21 15 C17 10 16 4 19 1 C20 6 21 10 21 15Z M21 15 C14 15 9 19 8 25 C12 20 16 17 21 15Z M21 15 C28 15 33 19 34 25 C30 20 26 17 21 15Z" fill="' + A + '"/>' +
        '<circle cx="19" cy="17" r="1.8" fill="' + G + '"/><circle cx="23" cy="17.5" r="1.8" fill="' + G + '"/><path d="M8 38 Q20 33 32 38" stroke="' + G + '" stroke-width="2" fill="none"/>',
      car:
        '<path d="M3 26 V21 Q3 18 7 17 L11 11 Q12 9 15 9 H26 Q29 9 30 11 L33 17 Q37 18 37 21 V26Z" fill="' + A + '"/>' +
        '<path d="M13 16 L15.5 12 H20 V16Z M22 16 V12 H26 L28.5 16Z" fill="#fff" fill-opacity=".75"/>' +
        '<circle cx="11" cy="27" r="4.2" fill="' + B + '"/><circle cx="29" cy="27" r="4.2" fill="' + B + '"/><circle cx="11" cy="27" r="1.6" fill="' + G + '"/><circle cx="29" cy="27" r="1.6" fill="' + G + '"/>' +
        '<rect x="14" y="5" width="12" height="3" rx="1" fill="' + G + '"/>',
      balloon:
        '<ellipse cx="16" cy="14" rx="9" ry="11" fill="' + A + '"/><ellipse cx="26" cy="17" rx="8" ry="10" fill="' + B + '"/>' +
        '<path d="M16 25 Q14 31 19 38 M26 27 Q27 32 21 38" stroke="' + G + '" stroke-width="1.3" fill="none"/>' +
        '<path d="M12 9 Q13 6 16 5" stroke="#fff" stroke-opacity=".5" stroke-width="1.6" fill="none"/>'
    }[id];
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 40 40" aria-hidden="true">' + (body || "") + "</svg>";
  }

  /* Shrinks each square's words until they fit their box. */
  function fitAll(rootEl) {
    var cells = (rootEl || document).querySelectorAll("[data-fit]");
    for (var i = 0; i < cells.length; i++) {
      var box = cells[i],
        tx = box.querySelector(".tx");
      if (!tx) continue;
      var max = parseFloat(box.getAttribute("data-fit")) || 14,
        min = parseFloat(box.getAttribute("data-min")) || 6;
      var size = max;
      tx.style.fontSize = size + "px";
      var room = box.clientHeight - (parseFloat(getComputedStyle(box).paddingTop) || 0) * 2;
      var wide = box.clientWidth - (parseFloat(getComputedStyle(box).paddingLeft) || 0) * 2;
      while (size > min && (tx.scrollHeight > room || tx.scrollWidth > wide + 0.5)) {
        size -= 0.5;
        tx.style.fontSize = size + "px";
      }
    }
  }
  function afterPaint(fn) {
    var go = function () {
      requestAnimationFrame(function () {
        requestAnimationFrame(fn);
      });
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go);
    else go();
  }

  var CHEV = '<svg class="chev" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>';
  var CLOSE = '<svg class="chev" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var LIST = '<svg class="chev" viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/></svg>';

  function toast(text) {
    var old = document.querySelector(".toast");
    if (old) old.remove();
    var t = document.createElement("div");
    t.className = "toast";
    t.textContent = text;
    document.body.appendChild(t);
    setTimeout(function () {
      t.remove();
    }, 2200);
  }

  /* ---------- screens ---------- */
  function render() {
    var html = "";
    if (S.screen === "home") html = homeScreen();
    else if (S.screen === "setup") html = setupScreen();
    else if (S.screen === "game") html = gameScreen();
    else if (S.screen === "judge") html = judgeScreen();
    else if (S.screen === "how") html = howScreen();
    else if (S.screen === "send") html = sendScreen();
    else if (S.screen === "pick") html = pickScreen();
    app.innerHTML = html;
    var bar = document.querySelector(".wizbar");
    if (bar) bar.remove();
    if (S.screen === "setup") document.body.insertAdjacentHTML("beforeend", wizBar());
    if (S.screen === "game") afterPaint(function () { fitAll(app); });
  }

  function balls(word) {
    return word
      .split("")
      .map(function (ch) {
        return '<span class="ball">' + ch + "</span>";
      })
      .join("");
  }

  function homeScreen() {
    theme(BRAND.defaultOccasion);
    var list = S.games
      .slice()
      .sort(function (a, b) {
        return b.created - a.created;
      })
      .map(function (g) {
        var occ = E.occasion(g.occasion);
        if (S.confirmDelete === g.id) {
          return (
            '<div class="saved-item"><div class="grow"><div class="t">Delete this game?</div><div class="s">' +
            esc(g.edition || occ.title) +
            '</div></div><button class="btn small alt" data-act="del-no">Keep</button><button class="btn small" data-act="del-yes" data-id="' +
            g.id +
            '">Delete</button></div>'
          );
        }
        return (
          '<div class="saved-item" role="button" data-act="open" data-id="' + g.id + '">' +
          ornament(occ.ornament, 36) +
          '<div><div class="t">' + esc(occ.title) + '</div><div class="s">' +
          esc(g.edition ? g.edition + " · " : "") + g.cards.length + " cards · " + day(g.created) +
          '</div></div><button class="x" aria-label="Delete" data-act="del" data-id="' + g.id + '">×</button></div>'
        );
      })
      .join("");
    return (
      '<section class="hero">' +
      '<div class="orn">' + ornament("holly", 30) + ornament("leaf", 30) + ornament("rings", 30) + ornament("balloon", 30) + "</div>" +
      '<div class="caps">Family Chaos</div>' +
      '<div class="balls">' + balls("BINGO") + "</div>" +
      '<p class="tag">' + esc(BRAND.tagline) + "</p>" +
      demoCard() +
      "</section>" +
      '<div class="stack" style="margin-top:22px">' +
      (BRAND.guestOnly
        ? '<div class="panel center stack"><p class="ital">This page opens ' + esc(BRAND.name) + ' cards that someone sent you. Tap the link in your message to play your card.</p>' +
          '<p class="ital">Want to make cards about <b>your</b> family?</p>' +
          (BRAND.appStoreUrl ? '<a class="btn" href="' + esc(BRAND.appStoreUrl) + '">Get the app</a>' : '<p class="muted ital" style="font-size:14px">The app is coming soon to the App Store.</p>') + "</div>"
        : '<button class="btn" data-act="new">Make new cards</button>') +
      (!BRAND.guestOnly && S.draft && S.draft.people && S.draft.people.some(function (p) { return p.name; })
        ? '<button class="btn ghost" data-act="resume">Keep editing my last setup</button>'
        : "") +
      (list ? '<div class="rule" style="margin-top:14px"><span class="section-h">Your games</span></div><div class="saved">' + list + "</div>" : "") +
      '<button class="link center" data-act="how">How to play</button>' +
      '<p class="center muted ital" style="font-size:13px">By ' + esc(BRAND.maker) + "</p>" +
      "</div>"
    );
  }

  function demoCard() {
    var sq = ["Uncle explains the thermostat", "Dad has two desserts", "“Back in my day…”", "Someone naps by 7", "The dog steals a roll",
      "Grandma re-loads the dishwasher", "Mike blames the GPS", "A sweater that lights up", "Last cookie. No confession.", "“So when are you getting married?”",
      "Aunt Linda’s dip", "Wi-Fi password?", "", "Tech support", "Gift receipt in the box",
      "A 1997 story", "Photo takes 20 min", "“Technically…”", "The thermostat war", "Leftovers in foil",
      "A re-gift!", "Board game feud", "Late. Majestically.", "Toddler loves the box", "“Last year I’m hosting”"];
    var daub = { 1: 1, 6: 1, 11: 1, 16: 1, 21: 1, 3: 1 };
    return '<div class="demo"><div class="t">Have Yourself a Merry Little Meltdown</div><div class="g">' +
      sq.map(function (t, i) { return i === 12 ? '<i class="fr">★</i>' : '<i class="' + (daub[i] ? "d" : "") + '">' + esc(t) + "</i>"; }).join("") + "</div></div>";
  }

  var STEPS = ["occasion", "people", "humor", "players"];
  function crowdWords(occ) {
    if (occ.crowd === "team") return { who: "Who’s on the team?", sub: "Add the usual suspects. Their habits become squares.", fam: "Team or company name", famFix: "", famPh: "Accounting" };
    if (occ.crowd === "wedding") return { who: "Who’s in the crowd?", sub: "The couple, the toaster, the uncle on the dance floor.", fam: "The couple", famFix: "", famPh: "Sam & Alex" };
    if (occ.crowd === "friends") return occ.id === "bachelorette"
      ? { who: "Who’s in the bridal party?", sub: "The bride, the maid of honor, the one who brought a sash for everyone.", fam: "The bride to be", famFix: "", famPh: "Jess" }
      : { who: "Who’s coming out?", sub: "Add the girls and their signature moves.", fam: "Crew name", famFix: "", famPh: "The Wine Club" };
    return { who: "Who’s coming?", sub: "Add your relatives and their signature moves.", fam: "Family name", famFix: "The", famPh: "Johnson" };
  }

  function setupScreen() {
    var d = S.draft;
    theme(d.occasion);
    var step = STEPS[S.step];
    var top =
      '<div class="topbar"><button class="icon-btn" data-act="home" aria-label="Close">' + CLOSE + '</button><div class="ttl">New game</div><span style="min-width:44px"></span></div>' +
      '<div class="dots">' + STEPS.map(function (s, i) { return '<i class="' + (i === S.step ? "on" : "") + '"></i>'; }).join("") + "</div>";
    if (step === "occasion") return top + occasionStep(d);
    if (step === "people") return top + peopleStep(d);
    if (step === "humor") return top + humorStep(d);
    return top + playersStep(d);
  }

  function occasionStep(d) {
    return (
      '<div class="stack"><h2 class="q">What’s the occasion?</h2><p class="q-sub">Each one has its own squares and colors.</p>' +
      '<div class="tiles">' +
      D.OCCASIONS.map(function (o) {
        var c = o.colors;
        var vars = "--a:" + c.a + ";--b:" + c.b + ";--gold:" + c.gold + ";--paper:" + c.paper + ";";
        return (
          '<button class="tile' + (d.occasion === o.id ? " on" : "") + '" style="' + vars + '" data-act="occ" data-id="' + o.id + '">' +
          ornament(o.ornament, 44) + '<span class="lab">' + esc(o.label) + '</span><span class="ttl">' + esc(o.title) + "</span></button>"
        );
      }).join("") +
      "</div></div>"
    );
  }

  function ideasFor(i) {
    var d = S.draft;
    if (!S.ideas[i]) {
      var p = d.people[i] || { quirks: [] };
      var have = {};
      p.quirks.forEach(function (q) { have[q.toLowerCase()] = true; });
      S.ideas[i] = shuffled(E.suggestions(d.occasion, d.humor, d.offLimits).filter(function (s) { return !have[s.toLowerCase()]; })).slice(0, 4);
    }
    return S.ideas[i];
  }

  function peopleStep(d) {
    var occ = E.occasion(d.occasion);
    var w = crowdWords(occ);
    var P = E.pool({ occasion: d.occasion, humor: d.humor, people: d.people, offLimits: d.offLimits });
    var people = d.people
      .map(function (p, i) {
        var nm = p.name || "this person";
        return (
          '<div class="panel person">' +
          '<div class="person-top"><span class="avatar">' + esc((p.name || "?").charAt(0).toUpperCase()) + "</span>" +
          '<input class="field grow" data-in="name" data-i="' + i + '" placeholder="Name, like Uncle Ray" maxlength="24" value="' + esc(p.name) + '">' +
          (d.people.length > 1 ? '<button class="icon-btn" data-act="rm-person" data-i="' + i + '" aria-label="Remove">×</button>' : "") +
          "</div>" +
          (p.quirks.length
            ? '<div class="quirks">' + p.quirks.map(function (q, j) {
                return '<div class="quirk"><span>' + esc(E.personSquare(p.name, q)) + '</span><button data-act="rm-quirk" data-i="' + i + '" data-j="' + j + '" aria-label="Remove">×</button></div>';
              }).join("") + "</div>"
            : "") +
          '<div class="inline-field"><input class="field grow" data-in="quirk" data-i="' + i + '" maxlength="70" enterkeyhint="done" placeholder="Finish the sentence: ' + esc(nm) + '…">' +
          '<button class="btn small alt" data-act="add-quirk" data-i="' + i + '">Add</button></div>' +
          '<div class="ideas-h"><span>Need ideas? Tap one.</span><button class="link" data-act="more-ideas" data-i="' + i + '">More</button></div>' +
          '<div class="chips">' + ideasFor(i).map(function (s) {
            return '<button class="chip" data-act="idea" data-i="' + i + '" data-text="' + esc(s) + '">' + esc(s) + "</button>";
          }).join("") + "</div>" +
          "</div>"
        );
      })
      .join("");
    var mine = P.personal.length;
    return (
      '<div class="stack"><h2 class="q">' + w.who + '</h2><p class="q-sub">' + w.sub + "</p>" +
      '<div class="panel"><label class="lbl" for="fam">' + w.fam + '</label><div class="inline-field">' +
      (w.famFix ? '<span class="fix">' + w.famFix + "</span>" : "") +
      '<input id="fam" class="field grow" data-in="family" maxlength="30" placeholder="' + w.famPh + '" value="' + esc(d.family) + '">' +
      (occ.crowd === "family" ? '<span class="fix">Family</span>' : "") + "</div></div>" +
      people +
      '<button class="btn ghost" data-act="add-person">+ Add someone</button>' +
      '<p class="count-note">' + (mine ? "You’ve written " + mine + " square" + (mine === 1 ? "" : "s") + " about your people. " : "") +
      "Anyone without many gets a few signature moves from us.</p>" +
      "</div>"
    );
  }

  function humorStep(d) {
    var ex = {
      1: "Grandma Jo sends everyone home with leftovers",
      2: "Mike blames the GPS for being late",
      3: "Aunt Linda “accidentally” spills a secret"
    };
    var first = (d.people.filter(function (p) { return p.name; })[0] || {}).name;
    if (first) {
      ex = {
        1: first + " sends everyone home with leftovers",
        2: first + " blames the GPS for being late",
        3: first + " “accidentally” spills a secret"
      };
    }
    return (
      '<div class="stack"><h2 class="q">Pick your humor level</h2><p class="q-sub">You can always deal again.</p><div class="humor">' +
      D.LEVELS.map(function (l) {
        return (
          '<button class="level l' + l.n + (d.humor === l.n ? " on" : "") + '" data-act="humor" data-n="' + l.n + '">' +
          '<span class="nm">' + esc(l.name) + '</span><span class="nt">' + esc(l.note) + '</span><span class="ex">“' + esc(ex[l.n]) + "”</span></button>"
        );
      }).join("") +
      '</div><div class="panel"><label class="lbl" for="off">Anything off limits?</label>' +
      '<textarea id="off" class="field" data-in="offLimits" maxlength="200" placeholder="Words to keep off the cards, like: exes, politics, money">' + esc(d.offLimits) + "</textarea>" +
      '<p class="muted ital" style="font-size:14px;margin-top:6px">We’ll leave out any of our squares that mention them.</p></div></div>'
    );
  }

  function syncPlayers(d) {
    var named = d.people.map(function (p) { return p.name; }).filter(Boolean);
    while (d.players.length < d.count) d.players.push(named[d.players.length] || "");
    d.players.length = d.count;
  }

  function miniPattern(id) {
    var on = { line: [10, 11, 12, 13, 14], corners: [0, 4, 20, 24], blackout: null }[id];
    var h = "";
    for (var i = 0; i < 25; i++) h += '<i class="' + (!on || on.indexOf(i) >= 0 ? "f" : "") + '"></i>';
    return '<span class="mini">' + h + "</span>";
  }

  function playersStep(d) {
    syncPlayers(d);
    var occ = E.occasion(d.occasion);
    return (
      '<div class="stack"><h2 class="q">How many players?</h2><p class="q-sub">Everyone gets a different card.</p>' +
      '<div class="panel stack"><div class="stepper"><button data-act="count" data-n="-1" aria-label="Fewer">−</button><span class="n">' + d.count +
      '</span><button data-act="count" data-n="1" aria-label="More">+</button></div>' +
      '<label class="lbl">Names on the cards (optional)</label><div class="names">' +
      d.players.map(function (n, i) {
        return '<input class="field" data-in="player" data-i="' + i + '" maxlength="24" placeholder="Player ' + (i + 1) + '" value="' + esc(n) + '">';
      }).join("") +
      "</div></div>" +
      '<div class="panel stack"><label class="lbl">Play for</label><div class="patterns">' +
      Object.keys(E.PATTERNS).map(function (k) {
        var p = E.PATTERNS[k];
        return '<button class="pat' + (d.pattern === k ? " on" : "") + '" data-act="pattern" data-id="' + k + '">' + miniPattern(k) +
          '<span><span class="nm">' + esc(p.name) + '</span><br><span class="nt">' + esc(p.note) + "</span></span></button>";
      }).join("") +
      "</div></div>" +
      '<div class="panel"><label class="lbl" for="free">Free space</label><textarea id="free" class="field" data-in="free" maxlength="80" placeholder="' +
      esc(occ.free) + '">' + esc(d.free) + '</textarea><p class="muted ital" style="font-size:14px;margin-top:6px">Leave it blank to use ours.</p></div>' +
      "</div>"
    );
  }

  function wizBar() {
    var last = S.step === STEPS.length - 1;
    return (
      '<div class="wizbar"><div class="in">' +
      (S.step > 0 ? '<button class="btn alt back" data-act="back" aria-label="Back">' + CHEV + '</button>' : "") +
      '<button class="btn" data-act="' + (last ? "deal" : "next") + '">' + (last ? "Deal the cards!" : "Next") + "</button>" +
      "</div></div>"
    );
  }

  /* ---------- playing ---------- */
  function cardHTML(g, idx, forPrint) {
    var occ = E.occasion(g.occasion);
    var c = g.cards[idx];
    var marks = (g.marks && g.marks[idx]) || [];
    var winCells = (!forPrint && E.win(marks, g.pattern)) || [];
    var cells = "";
    var k = 0;
    for (var i = 0; i < 25; i++) {
      if (i === 12) {
        cells += '<div class="cell free" data-fit="' + (forPrint ? 11 : 7.5) + '" data-min="5"><span class="star">★</span><span class="fr">FREE</span><span class="tx">' + esc(g.free) + "</span></div>";
        continue;
      }
      var text = c.squares[k++];
      var on = !forPrint && marks[i];
      var cls = "cell" + (on ? " on" : "") + (winCells.indexOf(i) >= 0 ? " win" : "");
      if (forPrint) cells += '<div class="' + cls + '" data-fit="17" data-min="8"><span class="tx">' + esc(text) + "</span></div>";
      else cells += '<button class="' + cls + '" data-act="mark" data-i="' + i + '" data-fit="12.5" data-min="6.5"><span class="tx">' + esc(text) + '</span><span class="daub"></span></button>';
    }
    var head =
      '<span class="orn-l">' + ornament(occ.ornament, forPrint ? 48 : 30) + '</span><span class="orn-r">' + ornament(occ.ornament, forPrint ? 48 : 30) + "</span>" +
      '<div class="caps">Family Chaos Bingo</div><span class="script">' + esc(g.title) + "</span>" +
      (g.edition ? '<div class="ed">' + esc(g.edition) + "</div>" : "");
    var letters = '<div class="letters">' + "BINGO".split("").map(function (ch) { return "<span>" + ch + "</span>"; }).join("") + "</div>";
    if (forPrint) {
      return (
        '<div class="page"><div class="frame"></div><div class="ph">' + head + "</div>" + letters + '<div class="grid">' + cells + "</div>" +
        '<p class="pf">' + esc(BRAND.tagline) + '</p><div class="pn"><span>Card no. ' + (idx + 1 < 10 ? "0" : "") + (idx + 1) +
        "</span><span>Player: " + (c.player && !/^Player \d+$/.test(c.player) ? esc(c.player) : "______________________") + "</span></div></div>"
      );
    }
    return (
      '<div class="bcard"><div class="head">' + head + '</div><div class="grid-wrap">' + letters + '<div class="grid">' + cells + "</div></div>" +
      '<div class="foot"><span>Card ' + (g.cardNo || idx + 1) + " of " + (g.cardOf || g.cards.length) + "</span><span>" + esc(c.player) + "</span></div></div>"
    );
  }

  function gameScreen() {
    var g = game();
    if (!g) {
      S.screen = "home";
      return homeScreen();
    }
    theme(g.occasion);
    if (S.card >= g.cards.length) S.card = 0;
    var won = g.won || {};
    var chips = g.cards.map(function (c, i) {
      return '<button class="pchip' + (i === S.card ? " on" : "") + '" data-act="card" data-i="' + i + '">' + esc(c.player) + (won[i] ? '<span class="won">★</span>' : "") + "</button>";
    }).join("");
    var pat = E.PATTERNS[g.pattern];
    if (g.guest) {
      return (
        '<div class="topbar"><button class="icon-btn" data-act="home" aria-label="Home">' + CHEV + '</button><div class="ttl">' + esc(g.cards[0].player) + "’s card</div><span style=\"min-width:44px\"></span></div>" +
        cardHTML(g, 0, false) +
        '<div class="readout">' + (S.readout ? (/^[“"]|[”"]$/.test(S.readout) ? esc(S.readout) : "“" + esc(S.readout) + "”") : "Tap a square when it happens. Tap again to undo. Keep it quiet.") + "</div>" +
        '<div class="playing"><span class="muted ital">Playing for: ' + esc(pat.name) + " · " + esc(pat.note) + "</span></div>" +
        '<div class="panel center stack" style="margin-top:14px"><p class="ital">Want to make cards about <b>your</b> family?</p>' +
        (BRAND.appStoreUrl ? '<a class="btn" href="' + esc(BRAND.appStoreUrl) + '">Get ' + esc(BRAND.name) + "</a>" : '<p class="caps" style="letter-spacing:.2em">' + esc(BRAND.name) + "</p><p class=\"muted ital\" style=\"font-size:14px\">Coming soon to the App Store</p>") +
        "</div>" +
        '<div class="center" style="margin-top:10px"><button class="link" data-act="clear">Clear my card</button></div>'
      );
    }
    return (
      '<div class="topbar"><button class="icon-btn" data-act="home" aria-label="Home">' + CHEV + '</button><div class="ttl">' + esc(E.occasion(g.occasion).label) + '</div><button class="btn small" data-act="send">Send</button></div>' +
      '<div class="players">' + chips + "</div>" +
      cardHTML(g, S.card, false) +
      '<div class="readout">' + (S.readout ? (/^[“"]|[”"]$/.test(S.readout) ? esc(S.readout) : "“" + esc(S.readout) + "”") : "Tap a square when it happens. Tap again to undo.") + "</div>" +
      '<div class="playing"><button class="link" data-act="cycle-pattern">Playing for: ' + esc(pat.name) + "</button></div>" +
      '<div class="stack" style="margin-top:8px"><button class="btn" data-act="send">Send everyone their card</button></div>' +
      '<div class="actions" style="margin-top:10px">' +
      (window.NO_PRINT ? "" : '<button class="btn alt" data-act="print">Print cards</button>') +
      '<button class="btn alt" data-act="judge">Judge’s list</button>' +
      '<button class="btn ghost" data-act="reshuffle">Deal again</button>' +
      '<button class="btn ghost" data-act="edit">Edit setup</button>' +
      "</div>" +
      '<div class="center" style="margin-top:10px"><button class="link" data-act="clear">Clear this card</button></div>'
    );
  }

  function judgeScreen() {
    var g = game();
    if (!g) return homeScreen();
    theme(g.occasion);
    var ticks = g.judge || {};
    return (
      '<div class="topbar"><button class="icon-btn" data-act="back-game" aria-label="Back">' + CHEV + '</button><div class="ttl">The Judge’s Master List</div><span style="min-width:44px"></span></div>' +
      '<p class="q-sub" style="margin-bottom:12px">For whoever settles disputes. Tick each one as it happens, then check winners’ cards against it.</p>' +
      '<ul class="judge">' +
      g.master.map(function (s, i) {
        return '<li><button class="' + (ticks[s] ? "on" : "") + '" data-act="tick" data-i="' + i + '"><span class="box">' + (ticks[s] ? "✓" : "") + '</span><span class="t">' + esc(s) + "</span></button></li>";
      }).join("") +
      '</ul><div class="stack" style="margin-top:16px"><button class="btn alt" data-act="share-list">Share the list</button></div>'
    );
  }

  function howScreen() {
    return (
      '<div class="topbar"><button class="icon-btn" data-act="home" aria-label="Back">' + CHEV + '</button><div class="ttl">How to play</div><span style="min-width:44px"></span></div>' +
      '<div class="panel stack how">' +
      "<div><h3>The setup</h3><p>Pick the occasion, add your people and their signature moves, choose a humor level, and deal. Every player gets a different card.</p></div>" +
      "<div><h3>The play</h3><p>Play on this phone, pass it around, or print the cards. When someone does the thing in a square, quietly mark it. No announcing. No eye contact. Discretion is half the sport.</p></div>" +
      "<div><h3>Winning</h3><p>Five in a row (across, down or diagonal) wins. Then try Four Corners, then the Full Meltdown: every single square.</p></div>" +
      "<div><h3>House rules</h3><p>Provoking a relative to fill your square is cheating. Mostly. A judge has the final word. Disputes over whether something counts are, of course, also a square.</p></div>" +
      "<div><h3>Prize ideas</h3><p>Last slice of pie. Skipping dish duty. Control of the remote. Bragging rights until next year.</p></div>" +
      "</div>"
    );
  }

  /* ---------- printing ---------- */
  function printPages(g) {
    var occ = E.occasion(g.occasion);
    var pages = "";
    pages +=
      '<div class="page"><div class="frame"></div><div class="ph"><span class="orn-l">' + ornament(occ.ornament, 48) + '</span><span class="orn-r">' + ornament(occ.ornament, 48) +
      '</span><div class="caps">Family Chaos Bingo</div><span class="script">' + esc(g.title) + "</span>" + (g.edition ? '<div class="ed">' + esc(g.edition) + "</div>" : "") + "</div>" +
      '<div class="body"><h3>The setup</h3><p>Hand one card to every player (there are ' + g.cards.length + ", all different) before the first awkward silence.</p>" +
      "<h3>The play</h3><p>Keep your card on your lap. When someone does the thing in a square, quietly mark it. No announcing. No eye contact.</p>" +
      "<h3>Winning</h3><p>This game: <b>" + esc(E.PATTERNS[g.pattern].name) + "</b>. " + esc(E.PATTERNS[g.pattern].note) + " Say “BINGO” in a normal, non-suspicious voice.</p>" +
      "<h3>House rules</h3><p>Provoking someone to fill your square is cheating. Mostly. The judge has the final word.</p>" +
      "<h3>Prize ideas</h3><p>Last slice of pie. Skipping dish duty. Control of the remote. Bragging rights until next year.</p></div>" +
      '<p class="pf" style="position:absolute;bottom:0.7in;left:0;right:0;width:auto">' + esc(BRAND.tagline) + "</p></div>";
    for (var i = 0; i < g.cards.length; i++) pages += cardHTML(g, i, true);
    pages +=
      '<div class="page"><div class="frame"></div><div class="ph"><div class="caps">Family Chaos Bingo</div><span class="script">The Judge’s Master List</span></div>' +
      '<div class="body"><p class="ital center">For whoever settles disputes. Tick each one as it happens.</p><div class="cols">' +
      g.master.map(function (s) { return "<div>" + esc(s) + "</div>"; }).join("") + "</div></div></div>";
    return pages;
  }

  function doPrint() {
    var g = game();
    if (!g) return;
    var box = document.getElementById("print");
    box.innerHTML = printPages(g);
    afterPaint(function () {
      fitAll(box);
      if (NATIVE) {
        document.body.classList.add("printing");
        window.scrollTo(0, 0);
        setTimeout(function () {
          if (!tellApp({ type: "print", title: BRAND.name + " – " + (g.edition || g.title) })) document.body.classList.remove("printing");
        }, 60);
      } else {
        window.print();
      }
    });
  }

  /* ---------- BINGO! ---------- */
  function celebrate(g, idx) {
    tellApp({ type: "buzz" });
    confetti();
    var next = g.pattern === "line" ? "corners" : g.pattern === "corners" ? "blackout" : null;
    var el = document.createElement("div");
    el.className = "overlay";
    el.innerHTML =
      '<div class="box"><div class="big">BINGO!</div><div class="who">' + esc(g.cards[idx].player) + " called it.</div>" +
      '<p class="ital muted" style="margin-bottom:16px">Check it against the Judge’s list before anyone claims the pie.</p>' +
      '<div class="stack">' + (next ? '<button class="btn" data-act="go-next" data-id="' + next + '">Keep going: ' + esc(E.PATTERNS[next].name) + "</button>" : "") +
      '<button class="btn ghost" data-act="close-overlay">Back to the card</button></div></div>';
    document.body.appendChild(el);
  }
  function confetti() {
    var cv = document.getElementById("fx");
    var ctx = cv.getContext("2d");
    var dpr = window.devicePixelRatio || 1;
    cv.width = innerWidth * dpr;
    cv.height = innerHeight * dpr;
    ctx.scale(dpr, dpr);
    var st = getComputedStyle(document.documentElement);
    var colors = ["--a", "--b", "--gold"].map(function (v) { return st.getPropertyValue(v).trim() || "#9e1b32"; });
    var bits = [];
    for (var i = 0; i < 140; i++) {
      bits.push({ x: innerWidth / 2, y: innerHeight * 0.4, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4, w: 6 + Math.random() * 6, c: colors[i % 3] });
    }
    var t0 = performance.now();
    (function frame(t) {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      bits.forEach(function (b) {
        b.vy += 0.35;
        b.x += b.vx;
        b.y += b.vy;
        b.vx *= 0.99;
        b.r += b.vr;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.r);
        ctx.fillStyle = b.c;
        ctx.fillRect(-b.w / 2, -b.w / 4, b.w, b.w / 2);
        ctx.restore();
      });
      if (t - t0 < 2600) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, innerWidth, innerHeight);
    })(t0);
  }

  /* ---------- sending each player their own card as a link ----------
     The card travels inside the link, after the #, which browsers never send to any server.
     So the web page only has to be hosted somewhere; nothing about anyone is stored there. */
  function webHome() {
    if (BRAND.shareUrl) return BRAND.shareUrl;
    if (/^https?:$/.test(location.protocol)) return location.origin + location.pathname;
    return "";
  }
  function b64url(bytes) {
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function unb64url(text) {
    var bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function squeeze(bytes, how) {
    return new Response(new Blob([bytes]).stream().pipeThrough(how)).arrayBuffer().then(function (b) {
      return new Uint8Array(b);
    });
  }
  function packCard(g, idx) {
    var data = JSON.stringify({ v: 1, o: g.occasion, t: g.title, e: g.edition, f: g.free, pt: g.pattern, n: idx + 1, c: g.cards.length, p: g.cards[idx].player, s: g.cards[idx].squares });
    var bytes = new TextEncoder().encode(data);
    if (window.CompressionStream) {
      return squeeze(bytes, new CompressionStream("deflate-raw")).then(function (z) { return "z" + b64url(z); });
    }
    return Promise.resolve("j" + b64url(bytes));
  }
  function unpackCard(text) {
    var kind = text.charAt(0),
      bytes = unb64url(text.slice(1));
    var ready = kind === "z" ? squeeze(bytes, new DecompressionStream("deflate-raw")) : Promise.resolve(bytes);
    return ready.then(function (b) {
      return JSON.parse(new TextDecoder().decode(b));
    });
  }
  /* The whole game in one link: every square once, then each card as a list of square numbers. */
  function packGame(g) {
    var pool = [], at = {};
    g.cards.forEach(function (c) {
      c.squares.forEach(function (q) {
        if (!(q in at)) {
          at[q] = pool.length;
          pool.push(q);
        }
      });
    });
    var data = JSON.stringify({
      v: 2, o: g.occasion, t: g.title, e: g.edition, f: g.free, pt: g.pattern, q: pool,
      c: g.cards.map(function (c) { return [c.player, c.squares.map(function (q) { return at[q]; })]; })
    });
    var bytes = new TextEncoder().encode(data);
    if (window.CompressionStream) {
      return squeeze(bytes, new CompressionStream("deflate-raw")).then(function (z) { return "z" + b64url(z); });
    }
    return Promise.resolve("j" + b64url(bytes));
  }
  function gameLink(g) {
    return packGame(g).then(function (code) {
      return webHome() + "#game=" + code;
    });
  }
  function gameInviteText(g, link) {
    return "Bingo time! Here are our " + BRAND.name + " cards for " + g.title + (g.edition ? " (" + g.edition + ")" : "") +
      ". Tap the link, tap your name, and keep your card to yourself. " + link;
  }

  function cardLink(g, idx) {
    return packCard(g, idx).then(function (code) {
      return webHome() + "#card=" + code;
    });
  }
  function inviteText(g, idx, link) {
    var c = g.cards[idx];
    var who = /^Player \d+$/.test(c.player) ? "Here’s" : c.player + ", here’s";
    return who + " your " + BRAND.name + " card for " + g.title + (g.edition ? " (" + g.edition + ")" : "") + ". Tap a square when it happens. Don’t tell anyone. " + link;
  }

  function sendScreen() {
    var g = game();
    if (!g) return homeScreen();
    theme(g.occasion);
    var sent = g.sent || {};
    var ready = !!webHome();
    return (
      '<div class="topbar"><button class="icon-btn" data-act="back-game" aria-label="Back">' + CHEV + '</button><div class="ttl">Send the cards</div><span style="min-width:44px"></span></div>' +
      '<h2 class="q">' + (S.justDealt ? "Your cards are ready!" : "Send everyone their card") + '</h2><p class="q-sub">Everyone plays their own card on their own phone. No app, no printing.</p>' +
      (ready ? "" : '<div class="panel center" style="margin-top:12px"><p class="ital">Links will work as soon as the game has its home on the web. Until then, pass the phone around or print.</p></div>') +
      '<div class="panel center stack" style="margin-top:14px">' +
      '<button class="btn" data-act="send-all"' + (ready ? "" : " disabled") + ">Send the game link</button>" +
      '<p class="ital" style="font-size:15px">Send it once to your family group chat. Everyone taps it, taps their own name, and plays their card on their own phone.</p></div>' +
      '<div class="rule" style="margin-top:18px"><span class="section-h" style="font-size:17px">Or send one person their card</span></div>' +
      '<div class="saved" style="margin-top:10px">' +
      g.cards.map(function (c, i) {
        return (
          '<div class="saved-item"><span class="avatar">' + esc(c.player.charAt(0).toUpperCase()) + '</span><div class="grow"><div class="t">' + esc(c.player) + '</div><div class="s">Card ' + (i + 1) + (sent[i] ? " · sent ✓" : "") + "</div></div>" +
          '<button class="btn small' + (sent[i] ? " ghost" : "") + '" data-act="send-one" data-i="' + i + '"' + (ready ? "" : " disabled") + ">" + (sent[i] ? "Again" : "Send") + "</button></div>"
        );
      }).join("") +
      "</div>" +
      '<div class="stack" style="margin-top:16px"><button class="btn alt" data-act="back-game">See the cards and play here</button></div>' +
      '<p class="muted ital center" style="font-size:14px;margin-top:10px">You can come back here any time with the Send button on the card screen.</p>'
    );
  }

  function pickScreen() {
    var P = S.pick;
    if (!P) return homeScreen();
    theme(P.o);
    var occ = E.occasion(P.o);
    return (
      '<section class="hero"><div class="orn">' + ornament(occ.ornament, 40) + '</div><div class="caps">Family Chaos Bingo</div>' +
      '<h1 class="script" style="font-size:26px;line-height:1.35;margin-top:6px">' + esc(P.t || occ.title) + "</h1>" +
      (P.e ? '<p class="ital" style="color:var(--b)">' + esc(P.e) + "</p>" : "") + "</section>" +
      '<h2 class="q" style="margin-top:14px">Who are you?</h2><p class="q-sub">Tap your name to get your card. No peeking at anyone else’s.</p>' +
      '<div class="saved" style="margin-top:14px">' +
      P.c.map(function (c, i) {
        return '<button class="saved-item" data-act="pick" data-i="' + i + '"><span class="avatar">' + esc(String(c[0]).charAt(0).toUpperCase()) +
          '</span><div class="grow"><div class="t">' + esc(c[0]) + '</div><div class="s">Card ' + (i + 1) + "</div></div></button>";
      }).join("") + "</div>"
    );
  }

  /* Someone opened a card link: add it to this phone's games and show it. */
  function openFromLink() {
    var gm = /[#&]game=([A-Za-z0-9_-]+)/.exec(location.hash);
    if (gm) {
      unpackCard(gm[1])
        .then(function (d) {
          if (!d || !d.q || !d.c || !d.c.length) throw new Error("bad game");
          d.key = gm[1].slice(-12);
          S.pick = d;
          S.screen = "pick";
          history.replaceState(null, "", location.pathname);
          render();
        })
        .catch(function () {
          render();
          toast("That game link didn’t come through whole. Ask for it again.");
        });
      return true;
    }
    var m = /[#&]card=([A-Za-z0-9_-]+)/.exec(location.hash);
    if (!m) return false;
    var code = m[1];
    unpackCard(code)
      .then(function (d) {
        if (!d || !d.s || d.s.length !== 24) throw new Error("bad card");
        var id = "link-" + code.slice(-16);
        var g = null;
        S.games.forEach(function (x) { if (x.id === id) g = x; });
        if (!g) {
          var occ = E.occasion(d.o);
          g = {
            id: id, guest: true, created: Date.now(), cardNo: d.n | 0, cardOf: d.c | 0, occasion: occ.id, title: d.t || occ.title, edition: d.e || "",
            free: d.f || occ.free, pattern: E.PATTERNS[d.pt] ? d.pt : "line",
            cards: [{ player: String(d.p || "Your card").slice(0, 24), squares: d.s.map(function (x) { return String(x).slice(0, 90); }) }],
            master: d.s.slice().sort(), marks: {}, won: {}, judge: {}
          };
          S.games.push(g);
          saveGames();
        }
        S.gameId = id;
        S.card = 0;
        S.screen = "game";
        save("lastGuest", id);
        history.replaceState(null, "", location.pathname);
        render();
      })
      .catch(function () {
        render();
        toast("That card link didn’t come through whole. Ask for it again.");
      });
    return true;
  }

  function share(text, title) {
    if (NATIVE && tellApp({ type: "share", title: title, text: text })) return;
    if (navigator.share) {
      navigator.share({ title: title, text: text }).catch(function () {});
      return;
    }
    var shown = function () {
      // no share menu and no clipboard here: show the message so it can be copied by hand
      var el = document.createElement("div");
      el.className = "overlay";
      el.innerHTML = '<div class="box"><p class="ital" style="margin-bottom:10px">Copy this and paste it into a text:</p><textarea class="field" readonly style="min-height:160px;font-size:14px">' + esc(text) + '</textarea><div class="stack" style="margin-top:12px"><button class="btn ghost" data-act="close-overlay">Done</button></div></div>';
      document.body.appendChild(el);
      var ta = el.querySelector("textarea");
      ta.focus();
      ta.select();
    };
    try {
      navigator.clipboard.writeText(text).then(function () {
        toast("Copied! Paste it into your family group chat.");
      }, shown);
    } catch (e) {
      shown();
    }
  }

  /* ---------- making the game ---------- */
  function deal(reuse) {
    var d = S.draft;
    syncPlayers(d);
    var result = E.build({
      occasion: d.occasion,
      humor: d.humor,
      family: d.family,
      people: d.people,
      offLimits: d.offLimits,
      players: d.players.map(function (n, i) { return n || "Player " + (i + 1); }),
      pattern: d.pattern,
      free: d.free
    });
    if (result.error) {
      toast(result.error);
      return;
    }
    result.created = Date.now();
    result.setup = JSON.parse(JSON.stringify(d));
    result.marks = {};
    result.won = {};
    result.judge = {};
    if (reuse) {
      result.id = reuse.id;
      result.created = reuse.created;
      S.games = S.games.map(function (g) { return g.id === reuse.id ? result : g; });
    } else {
      result.id = uid();
      S.games.push(result);
    }
    saveGames();
    S.gameId = result.id;
    S.card = 0;
    S.readout = "";
    S.screen = "send";
    S.justDealt = true;
    render();
    window.scrollTo(0, 0);
  }

  /* ---------- taps ---------- */
  document.addEventListener("click", function (ev) {
    var t = ev.target.closest("[data-act]");
    if (!t) return;
    var act = t.getAttribute("data-act");
    var i = parseInt(t.getAttribute("data-i"), 10);
    var d = S.draft;
    var g = game();
    switch (act) {
      case "new":
        if (BRAND.guestOnly) return;
        S.draft = blankDraft();
        S.ideas = {};
        S.step = 0;
        S.screen = "setup";
        saveDraft();
        break;
      case "resume":
        S.step = 0;
        S.screen = "setup";
        break;
      case "how":
        S.screen = "how";
        break;
      case "home":
        S.screen = "home";
        S.confirmDelete = null;
        break;
      case "open":
        if (ev.target.closest("[data-act=del]")) return;
        S.gameId = t.getAttribute("data-id");
        S.card = 0;
        S.readout = "";
        S.screen = "game";
        break;
      case "del":
        ev.stopPropagation();
        S.confirmDelete = t.getAttribute("data-id");
        break;
      case "del-no":
        S.confirmDelete = null;
        break;
      case "del-yes":
        S.games = S.games.filter(function (x) { return x.id !== t.getAttribute("data-id"); });
        S.confirmDelete = null;
        saveGames();
        break;
      case "occ":
        d.occasion = t.getAttribute("data-id");
        S.ideas = {};
        saveDraft();
        break;
      case "next":
        if (STEPS[S.step] === "people" && !d.people.some(function (p) { return p.name; })) {
          toast("Add at least one name first. Their quirks are the fun part.");
          return;
        }
        S.step = Math.min(STEPS.length - 1, S.step + 1);
        window.scrollTo(0, 0);
        break;
      case "back":
        S.step = Math.max(0, S.step - 1);
        window.scrollTo(0, 0);
        break;
      case "add-person":
        d.people.push({ name: "", quirks: [] });
        saveDraft();
        render();
        var ins = document.querySelectorAll('[data-in="name"]');
        if (ins.length) ins[ins.length - 1].focus();
        return;
      case "rm-person":
        d.people.splice(i, 1);
        S.ideas = {};
        saveDraft();
        break;
      case "add-quirk": {
        var inp = document.querySelector('[data-in="quirk"][data-i="' + i + '"]');
        addQuirk(i, inp && inp.value);
        return;
      }
      case "idea":
        addQuirk(i, t.getAttribute("data-text"), true);
        return;
      case "more-ideas":
        delete S.ideas[i];
        break;
      case "rm-quirk":
        d.people[i].quirks.splice(parseInt(t.getAttribute("data-j"), 10), 1);
        saveDraft();
        break;
      case "humor":
        d.humor = parseInt(t.getAttribute("data-n"), 10);
        S.ideas = {};
        saveDraft();
        break;
      case "count":
        d.count = Math.max(1, Math.min(E.MAX_PLAYERS, d.count + parseInt(t.getAttribute("data-n"), 10)));
        saveDraft();
        break;
      case "pattern":
        d.pattern = t.getAttribute("data-id");
        saveDraft();
        break;
      case "deal":
        deal(null);
        return;
      case "card":
        S.card = i;
        S.readout = "";
        break;
      case "mark": {
        if (!g) return;
        g.marks = g.marks || {};
        var m = g.marks[S.card] || (g.marks[S.card] = []);
        var before = !!E.win(m, g.pattern);
        m[i] = !m[i];
        var k = i > 12 ? i - 1 : i;
        S.readout = m[i] ? g.cards[S.card].squares[k] : "";
        tellApp({ type: "tap" });
        var after = !!E.win(m, g.pattern);
        g.won = g.won || {};
        if (after) g.won[S.card] = true;
        else delete g.won[S.card];
        saveGames();
        render();
        if (after && !before) celebrate(g, S.card);
        return;
      }
      case "cycle-pattern": {
        var keys = Object.keys(E.PATTERNS);
        g.pattern = keys[(keys.indexOf(g.pattern) + 1) % keys.length];
        recomputeWins(g);
        saveGames();
        toast("Now playing for: " + E.PATTERNS[g.pattern].name);
        break;
      }
      case "go-next":
        g.pattern = t.getAttribute("data-id");
        recomputeWins(g);
        saveGames();
        closeOverlay();
        break;
      case "close-overlay":
        closeOverlay();
        return;
      case "clear":
        if (g && g.marks) delete g.marks[S.card];
        if (g && g.won) delete g.won[S.card];
        S.readout = "";
        saveGames();
        break;
      case "reshuffle":
        S.draft = JSON.parse(JSON.stringify(g.setup));
        deal(g);
        toast("Fresh cards, same chaos.");
        return;
      case "edit":
        S.draft = JSON.parse(JSON.stringify(g.setup));
        S.ideas = {};
        S.step = 1;
        S.screen = "setup";
        saveDraft();
        break;
      case "print":
        doPrint();
        return;
      case "send":
        S.screen = "send";
        window.scrollTo(0, 0);
        break;
      case "send-all":
        gameLink(g).then(function (link) {
          share(gameInviteText(g, link), BRAND.name);
          g.sentAll = true;
          saveGames();
        });
        return;
      case "pick": {
        var P = S.pick;
        if (!P) return;
        var n = i;
        var occ2 = E.occasion(P.o);
        var gid = "link-" + P.key + "-" + n;
        var mine = null;
        S.games.forEach(function (x) { if (x.id === gid) mine = x; });
        if (!mine) {
          var sq = P.c[n][1].map(function (k) { return String(P.q[k] || "").slice(0, 90); });
          mine = {
            id: gid, guest: true, created: Date.now(), cardNo: n + 1, cardOf: P.c.length, occasion: occ2.id,
            title: P.t || occ2.title, edition: P.e || "", free: P.f || occ2.free, pattern: E.PATTERNS[P.pt] ? P.pt : "line",
            cards: [{ player: String(P.c[n][0] || "Your card").slice(0, 24), squares: sq }],
            master: sq.slice().sort(), marks: {}, won: {}, judge: {}
          };
          S.games.push(mine);
          saveGames();
        }
        save("lastGuest", gid);
        S.pick = null;
        S.gameId = gid;
        S.card = 0;
        S.screen = "game";
        window.scrollTo(0, 0);
        break;
      }
      case "send-one":
        cardLink(g, i).then(function (link) {
          share(inviteText(g, i, link), BRAND.name);
          g.sent = g.sent || {};
          g.sent[i] = true;
          saveGames();
          render();
        });
        return;
      case "judge":
        S.screen = "judge";
        window.scrollTo(0, 0);
        break;
      case "back-game":
        S.justDealt = false;
        S.screen = "game";
        break;
      case "tick": {
        var s = g.master[i];
        g.judge = g.judge || {};
        g.judge[s] = !g.judge[s];
        saveGames();
        break;
      }
      case "share-list":
        share(
          BRAND.name + ": " + g.title + (g.edition ? " (" + g.edition + ")" : "") + "\n\n" +
            g.master.map(function (s) { return (g.judge && g.judge[s] ? "☑ " : "☐ ") + s; }).join("\n"),
          BRAND.name
        );
        return;
      default:
        return;
    }
    render();
  });

  function closeOverlay() {
    var o = document.querySelector(".overlay");
    if (o) o.remove();
  }
  function recomputeWins(g) {
    g.won = {};
    Object.keys(g.marks || {}).forEach(function (k) {
      if (E.win(g.marks[k], g.pattern)) g.won[k] = true;
    });
  }

  function addQuirk(i, text, fromIdea) {
    var d = S.draft;
    text = String(text || "").replace(/\s+/g, " ").trim();
    if (!text) {
      var inp = document.querySelector('[data-in="quirk"][data-i="' + i + '"]');
      if (inp) inp.focus();
      return;
    }
    d.people[i].quirks.push(text);
    if (fromIdea && S.ideas[i]) S.ideas[i] = S.ideas[i].filter(function (s) { return s !== text; });
    saveDraft();
    var y = window.scrollY;
    render();
    window.scrollTo(0, y);
    if (!fromIdea) {
      var next = document.querySelector('[data-in="quirk"][data-i="' + i + '"]');
      if (next) next.focus();
    }
  }

  /* Typing updates the setup without redrawing, so the keyboard stays put. */
  document.addEventListener("input", function (ev) {
    var t = ev.target;
    var k = t.getAttribute("data-in");
    if (!k) return;
    var d = S.draft;
    var i = parseInt(t.getAttribute("data-i"), 10);
    if (k === "name") {
      d.people[i].name = t.value;
      var av = t.parentNode.querySelector(".avatar");
      if (av) av.textContent = (t.value || "?").charAt(0).toUpperCase();
      var q = document.querySelector('[data-in="quirk"][data-i="' + i + '"]');
      if (q) q.placeholder = "Finish the sentence: " + (t.value || "this person") + "…";
    } else if (k === "family") d.family = t.value;
    else if (k === "offLimits") {
      d.offLimits = t.value;
      S.ideas = {};
    } else if (k === "player") d.players[i] = t.value;
    else if (k === "free") d.free = t.value;
    else return;
    saveDraft();
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Enter") return;
    var t = ev.target;
    if (t.getAttribute("data-in") === "quirk") {
      ev.preventDefault();
      addQuirk(parseInt(t.getAttribute("data-i"), 10), t.value);
    } else if (t.tagName === "INPUT") {
      t.blur();
    }
  });
  window.addEventListener("afterprint", function () {
    document.body.classList.remove("printing");
  });

  // For the preview pictures in tools/: open a screen directly with #demo=...
  window.BingoDemo = function (state) {
    Object.keys(state).forEach(function (k) { S[k] = state[k]; });
    render();
  };

  if (!openFromLink()) {
    // someone who got a card by link comes back to that card, not the home screen
    var last = load("lastGuest", null);
    S.games.forEach(function (g) {
      if (g.id === last && g.guest) {
        S.gameId = g.id;
        S.screen = "game";
      }
    });
    render();
  }
})();
