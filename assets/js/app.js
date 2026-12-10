/* =====================================================================
   GUESS WHO? CHRISTMAS EDITION: game engine
   You normally do NOT need to edit this file. Edit assets/js/config.js.
   ===================================================================== */
(function () {
  "use strict";

  var C = window.GAME_CONFIG;
  var ROUNDS = C.ROUNDS;
  var TOTAL = ROUNDS.length;
  var BRAR = "assets/brand/brar-mortgages-logo.png";
  var MORUS = "assets/brand/morus-ai-logo.webp";
  var STORE_KEY = "guesswho-xmas-step-v1";

  var stage = document.getElementById("stage");
  var scene = document.getElementById("scene");

  /* ---------------- helpers ---------------- */
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function emojify(s) {
    return esc(s).replace(/(\p{Extended_Pictographic}(️|‍\p{Extended_Pictographic})*)/gu, '<span class="emo">$1</span>');
  }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function typeLabel(r) {
    return r.title || ({ comment: "Guess the Reel!", video: "Guess the Reel!", voice: "Guess the Voice!", choice: "Guess Who?", finale: "Mystery Teammate" })[r.type];
  }

  /* ---------------- fit 1920×1080 stage to any screen ---------------- */
  function fit() {
    var s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    stage.style.transform = "scale(" + s + ")";
  }
  window.addEventListener("resize", fit); fit();

  /* ---------------- preload images, audio & video ---------------- */
  var imgCache = {}, media = {};
  function collectImages() {
    var list = [BRAR, MORUS, "assets/img/flag-ca.svg", "assets/img/flag-in.svg"];
    ROUNDS.forEach(function (r) {
      ["screenshot", "commentImage", "poster", "revealPoster", "answerExtra"].forEach(function (k) { if (r[k]) list.push(r[k]); });
      (r.faces || []).forEach(function (f) { list.push(f); });
      (r.answers || []).forEach(function (a) { if (a.photo) list.push(a.photo); });
    });
    return list.filter(function (v, i, a) { return a.indexOf(v) === i; });
  }
  function preload(onProgress) {
    var imgs = collectImages(), total = imgs.length, done = 0;
    var mediaList = [];
    ROUNDS.forEach(function (r) {
      if (r.audio) mediaList.push({ path: r.audio, kind: "audio" });
      if (r.video) mediaList.push({ path: r.video, kind: "video" });
    });
    total += mediaList.length;
    function tick() { done++; onProgress(done, total); }
    imgs.forEach(function (src) {
      var im = new Image();
      im.onload = function () { (im.decode ? im.decode() : Promise.resolve()).catch(function () {}).then(tick); };
      im.onerror = function () { console.warn("Missing image:", src); imgCache[src].missing = true; tick(); };
      imgCache[src] = im;
      im.src = src;
    });
    mediaList.forEach(function (m) {
      var e = document.createElement(m.kind);
      e.preload = "auto";
      if (m.kind === "video") { e.playsInline = true; e.setAttribute("playsinline", ""); }
      var rec = { el: e, state: "loading", kind: m.kind, path: m.path };
      var finished = false;
      function fin(state) { if (finished) return; finished = true; rec.state = state; tick(); }
      e.addEventListener("canplaythrough", function () { fin("ok"); }, { once: true });
      e.addEventListener("loadeddata", function () { if (rec.state === "loading") rec.state = "ok"; });
      e.addEventListener("error", function () { rec.state = "missing"; fin("missing"); });
      setTimeout(function () { fin(rec.state === "loading" ? "loading" : rec.state); }, 10000);
      e.src = m.path;
      e.load();
      media[m.path] = rec;
      Sound.registerMedia(e);
    });
    if (!total) onProgress(1, 1);
  }
  function mediaMissing(path) { return !path || !media[path] || media[path].state === "missing"; }
  function playMedia(path) {
    var m = media[path];
    if (!m || m.state === "missing") { toast("No clip yet: " + path); return false; }
    try { m.el.currentTime = 0; } catch (e) {}
    var p = m.el.play();
    if (p && p.catch) p.catch(function (err) { toast("Could not play clip: " + err.message); });
    return true;
  }
  function stopAllMedia() {
    Object.keys(media).forEach(function (k) { var e = media[k].el; try { e.pause(); e.currentTime = 0; } catch (x) {} });
  }

  /* ---------------- timeline (skippable animation sequences) ---------------- */
  function Timeline() { this.items = []; this.alive = true; }
  Timeline.prototype.at = function (ms, fn, opt) {
    var self = this, it = { ms: ms, fn: fn, done: false, keep: opt && opt.keep, optional: opt && opt.optional };
    it.id = setTimeout(function () {
      if (!self.alive || it.done) return;
      it.done = true; fn(false);
    }, ms);
    this.items.push(it);
    return this;
  };
  Timeline.prototype.busy = function () {
    return this.alive && this.items.some(function (i) { return !i.done && !i.optional; });
  };
  Timeline.prototype.skip = function (silentAll) {
    var rem = this.items.filter(function (i) { return !i.done; }).sort(function (a, b) { return a.ms - b.ms; });
    rem.forEach(function (i) {
      clearTimeout(i.id); i.done = true;
      Sound.suppress(silentAll || !i.keep);
      try { i.fn(true); } catch (e) { console.error(e); }
      Sound.suppress(false);
    });
  };
  Timeline.prototype.kill = function () { this.alive = false; this.items.forEach(function (i) { clearTimeout(i.id); }); };
  var TL = new Timeline();

  /* ---------------- steps ---------------- */
  var steps = [{ kind: "title" }];
  var roundStart = [];
  ROUNDS.forEach(function (r, i) {
    roundStart[i] = steps.length;
    steps.push({ kind: "card", r: i });
    steps.push({ kind: "clue", r: i });
    if (r.type === "choice") steps.push({ kind: "elim", r: i });
    steps.push({ kind: "reveal", r: i });
  });
  steps.push({ kind: "end" });

  var cur = 0, unlocked = false, menuSel = 0, hintIdx = 0, lastNav = 0;

  /* ---------------- confetti & snow ---------------- */
  var snowCv = document.getElementById("snow"), snowCx = snowCv.getContext("2d");
  var confCv = document.getElementById("confetti"), confCx = confCv.getContext("2d");
  var flakes = [], parts = [];
  for (var f = 0; f < 140; f++) flakes.push({ x: Math.random() * 1920, y: Math.random() * 1080, r: 1.5 + Math.random() * 3.5, vy: 0.4 + Math.random() * 1.1, ph: Math.random() * 6.28, a: 0.35 + Math.random() * 0.55 });
  var COLORS = ["#f0c75e", "#ffe48f", "#c62832", "#e8394a", "#1f9e63", "#fff7e6", "#d4a237"];
  function confetti(n) {
    n = n || 260;
    for (var i = 0; i < n; i++) {
      var side = i % 3, x, y, vx, vy;
      if (side === 0) { x = -20; y = 1000; vx = 10 + Math.random() * 16; vy = -(16 + Math.random() * 16); }
      else if (side === 1) { x = 1940; y = 1000; vx = -(10 + Math.random() * 16); vy = -(16 + Math.random() * 16); }
      else { x = Math.random() * 1920; y = -30 - Math.random() * 400; vx = Math.random() * 4 - 2; vy = Math.random() * 4; }
      parts.push({ x: x, y: y, vx: vx, vy: vy, w: 10 + Math.random() * 12, h: 6 + Math.random() * 8, rot: Math.random() * 6.28, vr: Math.random() * 0.3 - 0.15, flip: Math.random() * 6.28, c: COLORS[(Math.random() * COLORS.length) | 0] });
    }
  }
  var lastT = performance.now();
  function frame(t) {
    var dt = Math.min(3, (t - lastT) / 16.67); lastT = t;
    snowCx.clearRect(0, 0, 1920, 1080);
    snowCx.fillStyle = "#fff";
    for (var i = 0; i < flakes.length; i++) {
      var s = flakes[i];
      s.y += s.vy * dt; s.ph += 0.01 * dt; s.x += Math.sin(s.ph) * 0.4 * dt;
      if (s.y > 1090) { s.y = -10; s.x = Math.random() * 1920; }
      snowCx.globalAlpha = s.a; snowCx.beginPath(); snowCx.arc(s.x, s.y, s.r, 0, 6.283); snowCx.fill();
    }
    snowCx.globalAlpha = 1;
    if (parts.length) {
      confCx.clearRect(0, 0, 1920, 1080);
      for (var j = parts.length - 1; j >= 0; j--) {
        var p = parts[j];
        p.vy += 0.38 * dt; p.vx *= Math.pow(0.985, dt); p.vy *= Math.pow(0.985, dt);
        if (p.vy > 7) p.vy = 7;
        p.x += (p.vx + Math.sin(p.flip) * 1.2) * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.flip += 0.12 * dt;
        if (p.y > 1120) { parts.splice(j, 1); continue; }
        confCx.save(); confCx.translate(p.x, p.y); confCx.rotate(p.rot); confCx.scale(1, Math.cos(p.flip));
        confCx.fillStyle = p.c; confCx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); confCx.restore();
      }
      if (!parts.length) confCx.clearRect(0, 0, 1920, 1080);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ---------------- fairy lights ---------------- */
  (function buildLights() {
    var svg = document.getElementById("lights"), ns = "http://www.w3.org/2000/svg", out = "";
    var cols = ["#ff4b4b", "#ffd25e", "#43d17a", "#fff2c4", "#ff8a3d"], k = 0;
    out += '<defs><filter id="glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="5"/></filter></defs>';
    for (var s = 0; s < 5; s++) {
      var x0 = s * 384, x1 = x0 + 384, cx = x0 + 192, sag = 70;
      out += '<path class="wire" d="M' + x0 + ' 6 Q' + cx + " " + (6 + sag * 2) + " " + x1 + ' 6"/>';
      for (var b = 1; b <= 6; b++) {
        var t = b / 7, x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1, y = (1 - t) * (1 - t) * 6 + 2 * (1 - t) * t * (6 + sag * 2) + t * t * 6;
        var c = cols[k % cols.length], d = ((k * 0.37) % 2.4).toFixed(2); k++;
        out += '<g class="bulb" style="animation-delay:-' + d + 's"><circle cx="' + x + '" cy="' + (y + 16) + '" r="14" fill="' + c + '" filter="url(#glow)" opacity=".9"/>' +
          '<rect x="' + (x - 5) + '" y="' + (y - 2) + '" width="10" height="9" rx="2" fill="#2c3a30"/>' +
          '<ellipse cx="' + x + '" cy="' + (y + 16) + '" rx="8" ry="11" fill="' + c + '"/></g>';
      }
    }
    svg.innerHTML = out;
  })();

  /* ---------------- UI bits: toast, hint bar, cursor ---------------- */
  var toastEl = document.getElementById("toast"), toastT;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove("show"); }, 2200);
  }
  var hintbar = document.getElementById("hintbar"), hintbarT;
  function showHintbar(ms) {
    hintbar.classList.remove("away"); clearTimeout(hintbarT);
    hintbarT = setTimeout(function () { hintbar.classList.add("away"); }, ms || 5000);
  }
  var idleT;
  document.addEventListener("mousemove", function () {
    document.body.classList.remove("idle"); clearTimeout(idleT);
    idleT = setTimeout(function () { document.body.classList.add("idle"); }, 2000);
  });
  document.body.classList.add("idle");

  /* ---------------- timer ---------------- */
  var timerEl = document.getElementById("timer"), timerRing = timerEl.querySelector(".ring"), timerNum = timerEl.querySelector(".num");
  var timerInt = null, timerHideT = null, CIRC = 2 * Math.PI * 104;
  function stopTimer() { clearInterval(timerInt); clearTimeout(timerHideT); timerInt = null; timerEl.classList.add("hidden"); }
  function startTimer() {
    stopTimer();
    var st = steps[cur], r = st.r != null ? ROUNDS[st.r] : null;
    var total = (r && r.timerSeconds) || C.timerSeconds || 15, left = total;
    timerEl.classList.remove("hidden", "warn", "done");
    timerRing.style.transition = "none"; timerRing.style.strokeDasharray = CIRC; timerRing.style.strokeDashoffset = 0;
    timerNum.textContent = left;
    void timerRing.getBoundingClientRect();
    timerRing.style.transition = "";
    Sound.fx.pop(1.4);
    timerInt = setInterval(function () {
      left--;
      timerRing.style.strokeDashoffset = CIRC * (1 - left / total);
      if (left > 0) {
        timerNum.textContent = left;
        if (left <= 5) { timerEl.classList.add("warn"); Sound.fx.tick(left <= 2); }
      } else {
        clearInterval(timerInt); timerInt = null;
        timerEl.classList.remove("warn"); timerEl.classList.add("done");
        timerNum.innerHTML = "TIME'S<br>UP!";
        Sound.fx.buzzer();
        timerHideT = setTimeout(function () { timerEl.classList.add("hidden"); }, 3500);
      }
    }, 1000);
  }

  /* ---------------- hints (H key, optional per round) ---------------- */
  var hintCard = document.getElementById("hint-card");
  function nextHint() {
    var st = steps[cur], r = st.r != null ? ROUNDS[st.r] : null;
    if (!r || !r.hints || !r.hints.length) { toast("No hints set for this round"); return; }
    if (hintIdx >= r.hints.length) { toast("That was the last hint"); return; }
    hintCard.innerHTML = "<b>Hint " + (hintIdx + 1) + ":</b> " + emojify(r.hints[hintIdx]);
    hintCard.classList.remove("hidden");
    hintCard.style.animation = "none"; void hintCard.offsetWidth; hintCard.style.animation = "";
    hintIdx++;
    Sound.fx.chime();
  }

  /* ---------------- navigation ---------------- */
  function cleanup() {
    TL.kill(); TL = new Timeline();
    stopAllMedia(); stopTimer(); stopEq();
    hintCard.classList.add("hidden"); hintIdx = 0;
    var cur_ = document.getElementById("curtain");
    if (!cur_.classList.contains("open")) {
      cur_.querySelectorAll("div").forEach(function (d) { d.style.transition = "none"; });
      cur_.classList.add("open"); void cur_.offsetWidth;
      cur_.querySelectorAll("div").forEach(function (d) { d.style.transition = ""; });
    }
    scene.innerHTML = "";
  }
  function go(i, quick) {
    i = Math.max(0, Math.min(steps.length - 1, i));
    cleanup();
    cur = i;
    store(STORE_KEY, String(i));
    render(steps[i]);
    if (quick) TL.skip(true);
  }
  function next() {
    var now = performance.now();
    if (now - lastNav < 250) return; lastNav = now;
    if (TL.busy()) { TL.skip(false); return; }
    if (steps[cur].kind === "title") { activateMenu(); return; }
    if (cur < steps.length - 1) go(cur + 1);
  }
  function prev() {
    var now = performance.now();
    if (now - lastNav < 250) return; lastNav = now;
    if (cur > 0) go(cur - 1, true);
  }

  /* ---------------- render dispatcher ---------------- */
  function render(st) {
    var body = document.body;
    body.classList.toggle("on-title", st.kind === "title");
    body.classList.toggle("on-end", st.kind === "end");
    var pill = document.getElementById("round-pill");
    pill.textContent = (st.kind === "clue" || st.kind === "elim" || st.kind === "reveal") ? "ROUND " + (st.r + 1) + " / " + TOTAL : "";
    var r = st.r != null ? ROUNDS[st.r] : null;
    switch (st.kind) {
      case "title": Sound.setMusic(1); renderTitle(); break;
      case "card": Sound.setMusic(0.45); renderCard(r, st.r); break;
      case "clue":
        Sound.setMusic(0, 1.5);
        ({ comment: renderComment, video: renderVideo, voice: renderVoice, choice: renderChoice, finale: renderFinaleClue })[r.type](r);
        break;
      case "elim": Sound.setMusic(0); renderElim(r); break;
      case "reveal": Sound.setMusic(0, 0.8); if (r.type === "finale") renderFinaleReveal(r); else renderReveal(r); break;
      case "end": Sound.setMusic(0.8, 3); renderEnd(); break;
    }
  }

  /* ---------------- TITLE / MENU ---------------- */
  function menuTiles() {
    var tiles = [{ title: C.gameTitle, sub: C.gameSubtitle }];
    (C.otherActivities || []).forEach(function (a) { if (a.url) tiles.push({ title: a.title, sub: "Open activity", url: a.url }); });
    return tiles;
  }
  function renderTitle() {
    var tiles = menuTiles();
    var w = el("div", "title-screen");
    w.innerHTML =
      '<div class="title-logo zoom-in"><img src="' + BRAR + '" alt="Brar Mortgages"></div>' +
      '<div class="title-event rise-in" style="animation-delay:.2s">' + esc(C.eventName) + "</div>" +
      '<div class="title-main gold rise-in" style="animation-delay:.35s">' + esc(C.gameTitle) + "</div>" +
      '<div class="title-sub rise-in" style="animation-delay:.5s"><span class="ribbon">★ ' + esc(C.gameSubtitle) + " ★</span></div>";
    if (tiles.length > 1) {
      var m = el("div", "menu rise-in"); m.style.animationDelay = ".7s";
      tiles.forEach(function (t, i) {
        var tile = el("div", "menu-tile" + (i === menuSel ? " sel" : ""), esc(t.title) + "<small>" + esc(t.sub) + "</small>");
        m.appendChild(tile);
      });
      w.appendChild(m);
    } else {
      w.appendChild(el("div", "title-press fade-in", "Press SPACE to start"));
    }
    scene.appendChild(w);
    TL.at(350, function () { Sound.fx.sparkle(); }, { optional: true });
  }
  function moveMenu(d) {
    var tiles = menuTiles(); if (tiles.length < 2) return false;
    menuSel = (menuSel + d + tiles.length) % tiles.length;
    document.querySelectorAll(".menu-tile").forEach(function (t, i) { t.classList.toggle("sel", i === menuSel); });
    Sound.fx.click();
    return true;
  }
  function activateMenu() {
    var t = menuTiles()[menuSel] || menuTiles()[0];
    if (t.url) { Sound.fx.whoosh(); setTimeout(function () { location.href = t.url; }, 400); return; }
    go(1);
  }

  /* ---------------- ROUND TITLE CARD ---------------- */
  function renderCard(r, i) {
    var w = el("div", "card-screen");
    var isFinal = r.type === "finale" || i === TOTAL - 1;
    w.innerHTML = '<div class="card-burst"></div>' +
      (isFinal ? '<div class="card-final">★ THE GRAND FINALE ★</div>' : "") +
      '<div class="card-round">ROUND</div>' +
      '<div class="card-num gold">' + (i + 1) + "</div>" +
      '<div class="card-of">of ' + TOTAL + "</div>" +
      '<div class="card-type"><span class="ribbon">' + esc(typeLabel(r)).toUpperCase() + "</span></div>";
    scene.appendChild(w);
    Sound.fx.whoosh(0.7);
    TL.at(160, function () { Sound.fx.drumHit ? Sound.fx.drumHit() : Sound.fx.pop(0.5); }, { optional: true });
    TL.at(380, function () { Sound.fx.whoosh(0.6); }, { optional: true });
  }

  /* ---------------- COMMENT ROUND ---------------- */
  function tokenize(s) {
    var out = [];
    var seg = (window.Intl && Intl.Segmenter) ? new Intl.Segmenter("en", { granularity: "grapheme" }) : null;
    function pushText(str) {
      var gs = seg ? Array.from(seg.segment(str), function (x) { return x.segment; }) : Array.from(str);
      gs.forEach(function (g) {
        if (g === "\n") out.push({ t: "br" });
        else if (/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(g)) out.push({ t: "emo", v: g });
        else out.push({ t: "ch", v: g });
      });
    }
    var re = /\{flag-([a-z]{2})\}/g, last = 0, m;
    while ((m = re.exec(s))) { pushText(s.slice(last, m.index)); out.push({ t: "flag", v: m[1] }); last = re.lastIndex; }
    pushText(s.slice(last));
    return out;
  }

  function renderComment(r) {
    var img = imgCache[r.screenshot];
    var aspect = img && img.naturalWidth ? img.naturalWidth / img.naturalHeight : 0.46;
    var sh = 868, sw = Math.round(sh * aspect);
    var cam = el("div", "cam");
    var phone = el("div", "phone");
    phone.style.width = (sw + 32) + "px"; phone.style.height = (sh + 32) + "px";
    phone.style.left = -(sw + 32) / 2 + "px"; phone.style.top = -(sh + 32) / 2 + "px";
    var screen = el("div", "screen");
    screen.innerHTML = '<img src="' + r.screenshot + '" alt="">';
    phone.appendChild(screen); cam.appendChild(phone); scene.appendChild(cam);

    var z = r.zoom || { x: 0.5, y: 0.5 };
    var ring = el("div", "zoom-ring");
    ring.style.left = (z.x * 100) + "%"; ring.style.top = (z.y * 100) + "%";
    ring.style.width = Math.round(sw * (r.commentImage ? 0.8 : 0.62)) + "px";
    ring.style.height = Math.round(sh * (r.commentImage ? 0.16 : 0.06)) + "px";

    // where the comment ends up in world space (phone rotated -8deg around its centre)
    var dx = (z.x - 0.5) * sw, dy = (z.y - 0.5) * sh, a = -8 * Math.PI / 180;
    var wx = dx * Math.cos(a) - dy * Math.sin(a), wy = dx * Math.sin(a) + dy * Math.cos(a);
    var scale = r.commentImage ? 2.6 : 3.2;

    Sound.fx.whoosh(0.9);
    TL.at(1000, function () { screen.appendChild(ring); Sound.fx.pop(1.2); });
    TL.at(1800, function (fast) {
      if (fast) cam.style.transition = "none";
      cam.style.transform = "scale(" + scale + ") rotate(8deg) translate(" + (-wx) + "px," + (-wy) + "px)";
      Sound.fx.whoosh(1.6);
    });
    var wrap = el("div", "bubble-wrap");
    var bubble = el("div", "ig-bubble");
    bubble.innerHTML = '<div class="ig-avatar"><div></div></div><div class="ig-body"><div class="ig-user"><span class="blurname"></span><span class="time">2w</span></div><div class="ig-text"></div><div class="ig-meta"><span>Reply</span><span>See translation</span><span class="ig-heart">♡</span></div></div>';
    var textEl = bubble.querySelector(".ig-text");
    var prompt = el("div", "prompt gold rise-in", esc(r.prompt || "Whose reel was this?"));

    var tBubble = 3700;
    TL.at(tBubble, function () {
      ring.remove(); cam.classList.add("dim");
      wrap.appendChild(bubble); scene.appendChild(wrap); Sound.fx.pop(0.8);
    });

    var t = tBubble + 600;
    if (r.commentImage) {
      textEl.style.minHeight = "0"; bubble.classList.add("pic-only");
      TL.at(t, function () {
        var im = el("img", "ig-img"); im.src = r.commentImage; textEl.appendChild(im); Sound.fx.pop(1);
      });
      t += 900;
    } else {
      var caret = el("span", "caret");
      TL.at(t - 10, function () { textEl.appendChild(caret); });
      tokenize(r.comment || "").forEach(function (tok) {
        TL.at(t, function () {
          var node;
          if (tok.t === "br") node = el("br");
          else if (tok.t === "flag") { node = el("img", "flag"); node.src = "assets/img/flag-" + tok.v + ".svg"; Sound.fx.pop(1.1); }
          else if (tok.t === "emo") { node = el("span", "emo", tok.v); Sound.fx.pop(0.9 + Math.random() * 0.4); }
          else { node = document.createTextNode(tok.v); if (tok.v !== " ") Sound.fx.click(); }
          textEl.insertBefore(node, caret);
        });
        t += tok.t === "emo" || tok.t === "flag" ? 230 : tok.t === "br" ? 300 : tok.v === " " ? 95 : 55 + Math.random() * 45;
      });
      TL.at(t + 400, function () { caret.remove(); });
      t += 600;
    }
    TL.at(t, function () { wrap.appendChild(prompt); Sound.fx.chime(); });
  }

  /* ---------------- VIDEO ROUND ---------------- */
  function fmt(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function renderVideo(r) {
    var phone = el("div", "phone vid-phone");
    var missing = mediaMissing(r.video);
    // size the phone screen to the video's real shape so nothing gets cropped
    var vw = 9, vh = 16;
    if (!missing && media[r.video].el.videoWidth) { vw = media[r.video].el.videoWidth; vh = media[r.video].el.videoHeight; }
    var sh = 880, sw = sh * vw / vh;
    if (sw > 600) { sw = 600; sh = sw * vh / vw; }
    var pw = Math.round(sw + 32), ph = Math.round(sh + 32);
    phone.style.width = pw + "px"; phone.style.height = ph + "px";
    phone.style.left = Math.round(570 - pw / 2) + "px"; phone.style.top = Math.round(540 - ph / 2) + "px";
    var screen = el("div", "screen");
    phone.appendChild(screen);
    if (!missing) {
      var v = media[r.video].el;
      v.removeAttribute("poster");
      screen.appendChild(v);
    } else {
      screen.innerHTML = (r.poster ? '<img src="' + r.poster + '" alt="">' : "") +
        '<div class="vid-play">▶</div>';
    }
    scene.appendChild(phone);
    if (missing) {
      var note = el("div", "missing-note", "🎬 Video clip coming soon");
      note.style.cssText = "position:absolute;left:300px;width:527px;top:1010px;text-align:center;";
      scene.appendChild(note);
    }
    var st = r.stat || {};
    var card = el("div", "stat-card");
    card.innerHTML = '<div class="stat-label">' + esc(st.label || "This video has") + '</div><div class="stat-num">0</div>' +
      '<div class="stat-suffix"><span class="ribbon">' + esc(st.suffix || "VIEWS") + '</span></div><div class="stat-prompt" style="opacity:0">' + emojify(r.prompt || "") + "</div>";
    scene.appendChild(card);
    var num = card.querySelector(".stat-num"), prompt = card.querySelector(".stat-prompt");

    Sound.fx.whoosh(0.9);
    TL.at(900, function (fast) { if (!missing && !fast) playMedia(r.video); }, { optional: true });
    var T0 = 1500, DUR = 3200, target = st.value || 0;
    TL.at(T0, function () { Sound.fx.riseWhoosh(DUR / 1000); });
    for (var t = 0; t <= DUR; t += 50) {
      (function (t) {
        TL.at(T0 + t, function () {
          var p = t / DUR, e = 1 - Math.pow(1 - p, 3);
          num.textContent = fmt(target * e);
        });
      })(t);
    }
    TL.at(T0 + DUR + 60, function () {
      num.textContent = st.display || fmt(target); num.classList.add("final"); Sound.fx.kaching();
    });
    TL.at(T0 + DUR + 900, function () { prompt.style.opacity = 1; prompt.classList.add("rise-in"); });
  }

  /* ---------------- VOICE ROUND ---------------- */
  var eqRaf = null;
  function stopEq() { if (eqRaf) cancelAnimationFrame(eqRaf); eqRaf = null; }
  var SILHOUETTE =
    '<svg viewBox="0 0 560 640"><defs>' +
    '<radialGradient id="sg" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#1d5a44"/><stop offset="1" stop-color="#04140e"/></radialGradient>' +
    '<linearGradient id="gg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="#f0c75e"/><stop offset="1" stop-color="#b47b1d"/></linearGradient></defs>' +
    '<circle cx="280" cy="300" r="270" fill="rgba(240,199,94,.08)" stroke="url(#gg)" stroke-width="6" stroke-dasharray="14 12"/>' +
    '<path d="M60 640 C60 470 160 410 280 410 C400 410 500 470 500 640 Z" fill="url(#sg)" stroke="url(#gg)" stroke-width="8"/>' +
    '<circle cx="280" cy="250" r="150" fill="url(#sg)" stroke="url(#gg)" stroke-width="8"/>' +
    '<g class="qm"><text x="280" y="320" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="220" fill="url(#gg)">?</text></g></svg>';
  function renderVoice(r) {
    var w = el("div", "voice-wrap");
    var missing = mediaMissing(r.audio);
    w.innerHTML = '<div class="mystery">' + SILHOUETTE + "</div>" +
      '<div class="voice-title gold rise-in" style="font-size:58px">' + emojify(r.prompt || "Whose voice is this?") + "</div>" +
      '<div class="eq"></div><div class="voice-status"></div>';
    scene.appendChild(w);
    var eq = w.querySelector(".eq"), status = w.querySelector(".voice-status"), bars = [];
    for (var i = 0; i < 44; i++) { var b = el("i"); eq.appendChild(b); bars.push(b); }
    var a = media[r.audio] && media[r.audio].el;
    function setStatus() {
      if (missing) status.innerHTML = "🎙️ Voice clip coming soon";
      else if (a && !a.paused && !a.ended) status.innerHTML = '<span class="dot"></span>Now playing…';
      else status.innerHTML = "🔁 Want to hear it again?";
    }
    setStatus();
    var hs = bars.map(function () { return 12; });
    var t0 = performance.now();
    function loop(t) {
      var s = (t - t0) / 1000, playing = a && !a.paused && !a.ended;
      for (var i = 0; i < bars.length; i++) {
        var c = 1 - Math.abs(i - bars.length / 2) / (bars.length / 2);
        var target;
        if (playing) {
          var v = (0.55 + 0.45 * Math.sin(s * 9.1 + i * 0.55)) * (0.5 + 0.5 * Math.sin(s * 5.3 - i * 0.9)) * (0.6 + 0.4 * Math.sin(s * 2.1 + i * 0.2));
          var syll = 0.45 + 0.55 * Math.abs(Math.sin(s * 3.4));
          target = 18 + (0.35 + 0.65 * c) * 400 * v * syll * (0.75 + Math.random() * 0.5);
        } else {
          target = 12 + 14 * c * (0.5 + 0.5 * Math.sin(s * 2 + i * 0.4));
        }
        hs[i] += (target - hs[i]) * 0.35;
        bars[i].style.height = hs[i].toFixed(1) + "px";
      }
      setStatus();
      eqRaf = requestAnimationFrame(loop);
    }
    eqRaf = requestAnimationFrame(loop);
    Sound.fx.whoosh(0.8);
    TL.at(1100, function (fast) { if (!missing && !fast) playMedia(r.audio); }, { optional: true });
  }

  /* ---------------- GUESS WHO (multiple choice) ROUND ---------------- */
  var LETTERS = "ABCDEFGHIJ";
  function buildChoice(r) {
    var intro = el("div", "choice-intro");
    (r.introLines || []).forEach(function (l) { intro.appendChild(el("p", "", emojify(l))); });
    if (r.question) intro.appendChild(el("p", "q", emojify(r.question)));
    var faces = el("div", "faces");
    (r.faces || []).forEach(function (src, i) {
      var f = el("div", "face");
      f.innerHTML = '<div class="ph"><img src="' + src + '" alt=""></div><div class="lab">' + LETTERS[i] + "</div>";
      faces.appendChild(f);
    });
    var spot = el("div", "spot");
    scene.appendChild(spot); scene.appendChild(intro); scene.appendChild(faces);
    return { intro: intro, faces: faces, spot: spot };
  }
  function renderChoice(r) {
    var b = buildChoice(r);
    var ps = b.intro.querySelectorAll("p"), t = 300;
    Array.prototype.forEach.call(ps, function (p, i) {
      TL.at(t, function () { p.classList.add("show"); Sound.fx.whoosh(0.5); });
      t += i === ps.length - 2 ? 1500 : 1300;
    });
    t += 400;
    Array.prototype.forEach.call(b.faces.children, function (f, i) {
      TL.at(t, function () { f.classList.add("show"); Sound.fx.pop(0.8 + i * 0.12); });
      t += 380;
    });
  }
  function renderElim(r) {
    var b = buildChoice(r);
    b.intro.querySelectorAll("p").forEach(function (p) { p.style.opacity = 1; });
    var faces = Array.prototype.slice.call(b.faces.children);
    faces.forEach(function (f) { f.style.opacity = 1; });
    var win = LETTERS.indexOf(String(r.correctFace || "A").toUpperCase());
    var wrong = faces.map(function (_, i) { return i; }).filter(function (i) { return i !== win; });
    // shuffle the order the wrong faces leave
    for (var i = wrong.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var tmp = wrong[i]; wrong[i] = wrong[j]; wrong[j] = tmp; }
    var t = 700;
    TL.at(300, function () { b.intro.classList.add("fade"); });
    wrong.forEach(function (idx) {
      TL.at(t, function () { faces[idx].classList.add("out"); Sound.fx.wrong(); });
      TL.at(t + 420, function () { faces[idx].classList.add("gone"); });
      t += 1050;
    });
    TL.at(t + 200, function () {
      var n = faces.length, fw = 250, gap = 46, start = (1920 - (n * fw + (n - 1) * gap)) / 2;
      var cx = start + fw / 2 + win * (fw + gap);
      var fwin = faces[win];
      fwin.classList.add("win");
      fwin.style.transform = "translate(" + (960 - cx) + "px,-300px) scale(1.7)";
      b.spot.style.setProperty("--sx", "960px"); b.spot.style.setProperty("--sy", "470px");
      b.spot.classList.add("on");
      Sound.fx.whoosh(1); Sound.fx.chime();
    });
    TL.at(t + 1400, function () {
      var cap = el("div", "win-caption gold zoom-in", "It’s " + LETTERS[win] + "!");
      scene.appendChild(cap); Sound.fx.sparkle();
    });
  }

  /* ---------------- REVEAL (all standard rounds) ---------------- */
  function buildAnswerRow(r, row) {
    var ans = r.answers || [], n = ans.length, extra = r.answerExtra;
    var size = n >= 2 ? (extra ? 360 : 420) : (extra ? 470 : 520);
    var nameSize = n >= 2 ? 70 : (extra ? 86 : 100);
    var persons = ans.map(function (a) {
      var p = el("div", "answer-person");
      p.innerHTML = '<div class="gold-frame" style="width:' + size + "px;height:" + size + 'px"><img src="' + a.photo + '" alt=""></div>';
      var nm = el("div", "answer-name gold", esc(a.name)); nm.style.fontSize = nameSize + "px"; nm.style.visibility = "hidden";
      p.appendChild(nm);
      if (a.subtitle) { var sb = el("div", "answer-sub", esc(a.subtitle)); sb.style.visibility = "hidden"; p.appendChild(sb); }
      p.style.visibility = "hidden";
      row.appendChild(p);
      return p;
    });
    var ex = null;
    if (extra) {
      var im = imgCache[extra], asp = im && im.naturalWidth ? im.naturalWidth / im.naturalHeight : 0.5;
      ex = el("div", "answer-extra " + (asp < 0.62 ? "phone-like" : "polaroid"));
      ex.innerHTML = '<img src="' + extra + '" alt="">';
      ex.style.display = "none";
      row.appendChild(ex);
    }
    return { persons: persons, extra: ex };
  }
  function renderReveal(r) {
    var w = el("div", "reveal");
    w.innerHTML = '<div class="reveal-dark"></div><div class="beams"><div class="beam b1"></div><div class="beam b2"></div></div>' +
      '<div class="answer-is gold drum">The Answer Is…</div><div class="answer-row"></div>';
    scene.appendChild(w);
    var head = w.querySelector(".answer-is"), row = w.querySelector(".answer-row");
    var b1 = w.querySelector(".b1"), b2 = w.querySelector(".b2");
    var built = buildAnswerRow(r, row);
    var DRUM = 2600;
    Sound.fx.drumroll(DRUM / 1000);
    TL.at(DRUM, function () {
      head.classList.remove("drum"); head.classList.add("up");
      b1.classList.add("settle"); b2.style.display = "none";
      built.persons.forEach(function (p) { p.style.visibility = "visible"; });
    });
    TL.at(DRUM + 150, function () { Sound.fx.fanfare(); confetti(300); }, { keep: true });
    TL.at(DRUM + 700, function () {
      built.persons.forEach(function (p) { p.querySelectorAll(".answer-name,.answer-sub").forEach(function (x) { x.style.visibility = "visible"; }); });
      Sound.fx.sparkle();
    });
    TL.at(DRUM + 1200, function () { Sound.fx.applause(5); }, { keep: true });
    if (built.extra) TL.at(DRUM + 1900, function () { built.extra.style.display = ""; Sound.fx.whoosh(0.7); });
    TL.at(DRUM + 2600, function () { confetti(160); }, { optional: true });
  }

  /* ---------------- FINALE: mystery teammate ---------------- */
  function renderFinaleClue(r) {
    var poster = el("div", "poster-frame");
    poster.innerHTML = '<img src="' + r.poster + '" alt="">';
    var side = el("div", "finale-side");
    side.innerHTML = '<div class="finale-kicker rise-in" style="animation-delay:.6s">THE MYSTERY TEAMMATE</div>' +
      '<div class="finale-big gold rise-in" style="animation-delay:.9s">Guess Who?</div>' +
      '<div class="finale-prompt rise-in" style="animation-delay:1.3s">' + emojify(r.prompt || "") + "</div>" +
      '<div class="finale-q gold zoom-in" style="animation-delay:1.8s">?</div>';
    scene.appendChild(poster); scene.appendChild(side);
    Sound.fx.whoosh(1);
    TL.at(900, function () { Sound.fx.sparkle(); });
    TL.at(1800, function () { Sound.fx.pop(0.7); });
  }
  function renderFinaleReveal(r) {
    var curtain = document.getElementById("curtain");
    // start from the clue layout so the curtains close over it
    var poster = el("div", "poster-frame");
    poster.style.animation = "none";
    poster.innerHTML = '<img src="' + r.poster + '" alt="">';
    scene.appendChild(poster);
    var name = (r.answers && r.answers[0] && r.answers[0].name) || "";
    var DRUM = 3000;
    TL.at(0, function (fast) {
      if (!fast) { curtain.classList.remove("open"); Sound.fx.whoosh(1.3); }
    });
    TL.at(400, function () { Sound.fx.drumroll(DRUM / 1000); });
    TL.at(1500, function () {
      scene.innerHTML = "";
      var p2 = el("div", "poster-frame"); p2.style.animation = "none";
      p2.innerHTML = '<img src="' + (r.revealPoster || r.poster) + '" alt="">';
      var side = el("div", "finale-side finale-reveal");
      side.innerHTML = '<div class="finale-kicker">THE MYSTERY TEAMMATE IS…</div>' +
        '<div class="finale-big gold" style="visibility:hidden">' + esc(name) + "</div>" +
        '<div class="finale-prompt" style="visibility:hidden">🎉 Mystery Solved! 🎉</div>';
      scene.appendChild(p2); scene.appendChild(side);
    });
    TL.at(400 + DRUM, function () { curtain.classList.add("open"); Sound.fx.whoosh(1.2); });
    TL.at(400 + DRUM + 200, function () { Sound.fx.fanfare(); confetti(420); }, { keep: true });
    TL.at(400 + DRUM + 900, function () {
      var big = scene.querySelector(".finale-big"), pr = scene.querySelector(".finale-prompt");
      if (big) { big.style.visibility = "visible"; big.classList.add("zoom-in"); }
      if (pr) { pr.style.visibility = "visible"; pr.classList.add("rise-in"); }
      Sound.fx.sparkle();
    });
    TL.at(400 + DRUM + 1300, function () { Sound.fx.applause(6); }, { keep: true });
    TL.at(400 + DRUM + 2800, function () { confetti(250); }, { optional: true });
  }

  /* ---------------- END SCREEN ---------------- */
  function renderEnd() {
    var w = el("div", "end-screen");
    w.innerHTML = '<div class="end-thanks gold rise-in" style="font-size:140px">Thanks for playing!</div>' +
      '<div class="end-merry rise-in" style="animation-delay:.4s">Merry Christmas from Brar Mortgages 🎄</div>' +
      '<div class="end-logos rise-in" style="animation-delay:.8s"><div class="brar"><img src="' + BRAR + '" alt="Brar Mortgages"></div></div>';
    scene.appendChild(w);
    TL.at(300, function () { Sound.fx.fanfare(); confetti(350); }, { optional: true });
    TL.at(1500, function () { Sound.fx.applause(4); }, { optional: true });
  }

  /* ---------------- keyboard & clicker ---------------- */
  function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(function () {});
      else document.exitFullscreen();
    } catch (e) {}
  }
  function doUnlock(e) {
    if (unlocked) return;
    unlocked = true;
    Sound.unlock();
    Sound.setMusicLevel(C.musicVolume == null ? 0.55 : C.musicVolume);
    Sound.setVolume(C.startVolume == null ? 0.9 : C.startVolume);
    if (!(e && e.key && e.key.toLowerCase() === "f")) {
      try { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(function () {}); } catch (x) {}
    }
    document.getElementById("unlock").classList.add("gone");
    document.body.classList.remove("on-unlock");
    var saved = parseInt(store(STORE_KEY), 10);
    if (saved > 0 && saved < steps.length) {
      var s = steps[saved];
      // resume at the start of the saved round (its title card) for a clean restart
      var at = s.r != null ? roundStart[s.r] : saved;
      go(at);
      toast(s.r != null ? "Resumed at Round " + (s.r + 1) : "Resumed");
    } else {
      go(0);
    }
    showHintbar(7000);
  }

  document.addEventListener("keydown", function (e) {
    var k = e.key;
    if (k === "F5" || (e.ctrlKey && k.toLowerCase() === "r")) { e.preventDefault(); toast("Refresh blocked. Press Home for the menu"); return; }
    if (!unlocked) {
      e.preventDefault();
      if (k.toLowerCase() === "f") toggleFullscreen();
      doUnlock(e); return;
    }
    var st = steps[cur];
    switch (k) {
      case " ": case "Spacebar": case "ArrowRight": case "PageDown": case "Enter":
        e.preventDefault(); if (e.repeat) return;
        if (st.kind === "title" && (k === "ArrowRight" || k === "PageDown") && moveMenu(1)) return;
        next(); return;
      case "ArrowLeft": case "PageUp": case "Backspace":
        e.preventDefault(); if (e.repeat) return;
        if (st.kind === "title") { moveMenu(-1); return; }
        prev(); return;
      case "ArrowUp": e.preventDefault(); toast("🔊 Volume " + Math.round(Sound.setVolume(Sound.getVolume() + 0.1) * 100) + "%"); return;
      case "ArrowDown": e.preventDefault(); toast("🔉 Volume " + Math.round(Sound.setVolume(Sound.getVolume() - 0.1) * 100) + "%"); return;
      case "Home": e.preventDefault(); go(0); return;
      case "End": e.preventDefault(); go(steps.length - 1); return;
    }
    var lk = k.toLowerCase();
    if (lk === "t") { e.preventDefault(); if (st.kind !== "title" && st.kind !== "end") startTimer(); return; }
    if (lk === "p") {
      e.preventDefault();
      var r = st.r != null ? ROUNDS[st.r] : null;
      if (r && r.audio && (st.kind === "clue" || st.kind === "reveal")) { Sound.setMusic(0, 0.4); playMedia(r.audio); }
      else if (r && r.video && st.kind === "clue") { playMedia(r.video); }
      else toast("No clip to play on this screen");
      return;
    }
    if (lk === "m") { toast(Sound.toggleMute() ? "🔇 Muted" : "🔊 Sound on"); return; }
    if (lk === "f") { toggleFullscreen(); return; }
    if (lk === "h") { nextHint(); return; }
    if (lk === "k" || k === "?") { showHintbar(6000); return; }
    if (/^[1-9]$/.test(k)) {
      var n = parseInt(k, 10) - 1;
      if (n < TOTAL) go(roundStart[n]); else toast("There is no round " + k);
      return;
    }
  });
  // clicks: unlock only (avoid accidental advances from a stray mouse click)
  document.addEventListener("mousedown", function (e) { if (!unlocked) doUnlock(e); else showHintbar(4000); });
  document.addEventListener("touchstart", function (e) { if (!unlocked) doUnlock(e); }, { passive: true });

  /* ---------------- boot ---------------- */
  document.body.classList.add("on-unlock");
  var fill = document.querySelector(".loadfill"), ltext = document.querySelector(".loadtext");
  preload(function (d, t) {
    fill.style.width = Math.round(d / t * 100) + "%";
    if (d >= t) {
      var miss = Object.keys(media).filter(function (k) { return media[k].state === "missing"; }).length;
      ltext.textContent = "All set ✓" + (miss ? "  (" + miss + " clip" + (miss > 1 ? "s" : "") + " not uploaded yet)" : "");
    } else ltext.textContent = "Loading " + d + " / " + t + "…";
  });
  // debug hook for testing
  window.__game = { go: go, steps: steps, next: next, prev: prev, media: media, get cur() { return cur; }, unlock: doUnlock };
})();
