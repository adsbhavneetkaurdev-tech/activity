/* =====================================================================
   SOUND ENGINE: every effect and the background music are generated live
   with the Web Audio API (no files, no copyright, works fully offline).
   Voice clips and the video play through normal <audio>/<video> elements
   at full volume, so they are always louder than the music.
   ===================================================================== */
(function () {
  "use strict";

  var ctx = null, master, comp, sfxBus, musicBus, noiseBuf;
  var volume = 0.9, muted = false, suppressed = false;
  var musicTarget = 0, musicLevel = 0.55, musicTimer = null, musicNext = 0, musicStep = 0;
  var mediaEls = [];

  function init() {
    if (ctx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 12; comp.ratio.value = 4;
    comp.attack.value = 0.003; comp.release.value = 0.2;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    master.connect(comp); comp.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function unlock() {
    init();
    if (ctx.state !== "running") ctx.resume();
    // play a silent buffer: required by some browsers to fully unlock
    var b = ctx.createBufferSource(); b.buffer = ctx.createBuffer(1, 1, 22050);
    b.connect(ctx.destination); b.start(0);
    startMusicLoop();
  }

  function now() { return ctx ? ctx.currentTime : 0; }
  function ok() { return ctx && !suppressed; }

  /* ---------- building blocks ---------- */
  function noise(t, dur, opts) {
    opts = opts || {};
    var src = ctx.createBufferSource(); src.buffer = noiseBuf;
    src.loop = true;
    var f = ctx.createBiquadFilter();
    f.type = opts.type || "bandpass";
    f.frequency.setValueAtTime(opts.freq || 1000, t);
    f.Q.value = opts.q == null ? 1 : opts.q;
    var g = ctx.createGain(); g.gain.setValueAtTime(0, t);
    src.connect(f); f.connect(g);
    var out = g;
    if (opts.pan != null && ctx.createStereoPanner) {
      var p = ctx.createStereoPanner(); p.pan.setValueAtTime(opts.pan, t);
      g.connect(p); out = p;
      if (opts.panTo != null) p.pan.linearRampToValueAtTime(opts.panTo, t + dur);
    }
    out.connect(opts.bus || sfxBus);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
    return { src: src, filter: f, gain: g };
  }

  function tone(t, freq, dur, opts) {
    opts = opts || {};
    var o = ctx.createOscillator();
    o.type = opts.type || "sine";
    o.frequency.setValueAtTime(freq, t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + (opts.glide || dur));
    if (opts.detune) o.detune.value = opts.detune;
    var g = ctx.createGain();
    var peak = opts.gain == null ? 0.3 : opts.gain;
    var a = opts.attack == null ? 0.005 : opts.attack;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    if (opts.sustain) {
      g.gain.setValueAtTime(peak, t + dur - (opts.release || 0.1));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    } else {
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    }
    var node = o;
    if (opts.lp) {
      var f = ctx.createBiquadFilter(); f.type = "lowpass";
      f.frequency.setValueAtTime(opts.lp, t);
      if (opts.lpTo) f.frequency.exponentialRampToValueAtTime(opts.lpTo, t + dur);
      o.connect(f); node = f;
    }
    node.connect(g); g.connect(opts.bus || sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }

  /* ---------- sound effects ---------- */
  var S = {};

  S.whoosh = function (dur) {
    if (!ok()) return; dur = dur || 0.8; var t = now();
    var n = noise(t, dur, { freq: 300, q: 1.2, pan: -0.8, panTo: 0.8 });
    n.filter.frequency.exponentialRampToValueAtTime(3200, t + dur * 0.55);
    n.filter.frequency.exponentialRampToValueAtTime(500, t + dur);
    n.gain.gain.linearRampToValueAtTime(0.9, t + dur * 0.5);
    n.gain.gain.linearRampToValueAtTime(0, t + dur);
    tone(t, 90, dur, { to: 45, gain: 0.25, attack: dur * 0.4 });
  };

  S.riseWhoosh = function (dur) {
    if (!ok()) return; dur = dur || 3; var t = now();
    var n = noise(t, dur, { freq: 200, q: 2 });
    n.filter.frequency.exponentialRampToValueAtTime(6000, t + dur);
    n.gain.gain.linearRampToValueAtTime(0.55, t + dur * 0.95);
    n.gain.gain.linearRampToValueAtTime(0, t + dur + 0.04);
    tone(t, 180, dur, { to: 880, glide: dur, gain: 0.06, attack: dur * 0.8, type: "triangle" });
  };

  S.click = function () {
    if (!ok()) return; var t = now();
    var n = noise(t, 0.035, { freq: 2500 + Math.random() * 2500, q: 0.8, type: "bandpass" });
    n.gain.gain.setValueAtTime(0.35 + Math.random() * 0.15, t);
    n.gain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    var n2 = noise(t + 0.045, 0.02, { freq: 4000, q: 1 });
    n2.gain.gain.setValueAtTime(0.12, t + 0.045);
    n2.gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    tone(t, 150, 0.03, { gain: 0.12 });
  };

  S.pop = function (pitch) {
    if (!ok()) return; var t = now(); pitch = pitch || 1;
    tone(t, 700 * pitch, 0.16, { to: 1400 * pitch, glide: 0.05, gain: 0.45 });
    tone(t + 0.04, 1400 * pitch, 0.12, { to: 500 * pitch, glide: 0.1, gain: 0.25 });
    var n = noise(t, 0.04, { freq: 3000, q: 1 });
    n.gain.gain.setValueAtTime(0.2, t); n.gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
  };

  S.chime = function () {
    if (!ok()) return; var t = now();
    [1318.5, 1760, 2349.3].forEach(function (f, i) {
      tone(t + i * 0.07, f, 1.2, { gain: 0.18 });
      tone(t + i * 0.07, f * 2.01, 0.6, { gain: 0.05 });
    });
  };

  S.sparkle = function () {
    if (!ok()) return; var t = now();
    [2093, 2637, 3136, 3951, 4186, 3520].forEach(function (f, i) {
      tone(t + i * 0.06, f, 0.6, { gain: 0.09 });
    });
  };

  S.tick = function (strong) {
    if (!ok()) return; var t = now();
    tone(t, strong ? 1600 : 1200, 0.06, { type: "square", gain: 0.18, lp: 4000 });
    var n = noise(t, 0.03, { freq: 5000, q: 2 });
    n.gain.gain.setValueAtTime(0.3, t); n.gain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
  };

  S.buzzer = function () {
    if (!ok()) return; var t = now(); var d = 1.1;
    [110, 116.5, 55].forEach(function (f, i) {
      tone(t, f, d, { type: i === 2 ? "square" : "sawtooth", gain: 0.22, sustain: true, release: 0.12, lp: 1600 });
    });
  };

  S.wrong = function () {
    if (!ok()) return; var t = now();
    tone(t, 233, 0.2, { type: "square", gain: 0.16, sustain: true, release: 0.04, lp: 1800 });
    tone(t + 0.22, 175, 0.45, { type: "square", gain: 0.18, sustain: true, release: 0.12, lp: 1400, to: 150, glide: 0.45 });
    tone(t, 236, 0.2, { type: "sawtooth", gain: 0.08, sustain: true, release: 0.04, lp: 1500 });
    tone(t + 0.22, 178, 0.45, { type: "sawtooth", gain: 0.08, sustain: true, release: 0.12, lp: 1200, to: 152, glide: 0.45 });
  };

  S.drumroll = function (dur) {
    if (!ok()) return; dur = dur || 2.4; var t0 = now();
    var t = t0, i = 0;
    while (t < t0 + dur) {
      var p = (t - t0) / dur;
      var n = noise(t, 0.06, { freq: 1700 + Math.random() * 400, q: 0.7 });
      var gpk = 0.12 + p * p * 0.55 + (i % 2 ? 0 : 0.05);
      n.gain.gain.setValueAtTime(gpk, t);
      n.gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      tone(t, 190 + Math.random() * 20, 0.05, { gain: 0.05 + p * 0.08 });
      t += 0.048 - p * 0.012; i++;
    }
    // rumble underneath
    tone(t0, 70, dur, { gain: 0.15, attack: dur * 0.9, type: "triangle" });
    // final hit: kick + crash
    var te = t0 + dur;
    tone(te, 120, 0.5, { to: 40, glide: 0.3, gain: 0.8 });
    var c = noise(te, 2.2, { type: "highpass", freq: 4500, q: 0.5 });
    c.gain.gain.setValueAtTime(0.55, te); c.gain.gain.exponentialRampToValueAtTime(0.001, te + 2.2);
  };

  function brass(t, f, dur, gain) {
    [-8, 0, 7].forEach(function (det) {
      tone(t, f, dur, { type: "sawtooth", detune: det, gain: gain / 3, attack: 0.03, sustain: true,
        release: Math.min(0.25, dur * 0.4), lp: 700, lpTo: 2600 });
    });
    tone(t, f * 2, dur, { type: "triangle", gain: gain * 0.15, attack: 0.04, sustain: true, release: 0.2 });
  }
  function timpani(t, f) {
    tone(t, f, 0.9, { to: f * 0.85, gain: 0.6 });
    var n = noise(t, 0.12, { freq: 400, q: 0.8 });
    n.gain.gain.setValueAtTime(0.3, t); n.gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  }

  S.fanfare = function () {
    if (!ok()) return; var t = now();
    var G4 = 392, C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5;
    brass(t, G4, 0.14, 0.32); brass(t + 0.16, G4, 0.14, 0.32); brass(t + 0.32, G4, 0.14, 0.32);
    brass(t + 0.48, C5, 0.5, 0.36); timpani(t + 0.48, 98);
    brass(t + 1.0, E5, 0.18, 0.32); brass(t + 1.2, G5, 0.18, 0.32);
    // held final chord
    var te = t + 1.42;
    [C5, E5, G5, C6].forEach(function (f) { brass(te, f, 1.9, 0.3); });
    brass(te, 130.8, 1.9, 0.3);
    timpani(te, 65.4); timpani(te + 0.12, 65.4); timpani(te + 0.24, 98);
    var c = noise(te, 2.5, { type: "highpass", freq: 5000, q: 0.5 });
    c.gain.gain.setValueAtTime(0.4, te); c.gain.gain.exponentialRampToValueAtTime(0.001, te + 2.5);
    // sparkle bells on top
    [2093, 2637, 3136, 4186].forEach(function (f, i) { tone(te + 0.1 + i * 0.08, f, 1.0, { gain: 0.07 }); });
  };

  S.applause = function (dur) {
    if (!ok()) return; dur = dur || 4.5; var t0 = now();
    var count = Math.floor(dur * 70);
    for (var i = 0; i < count; i++) {
      var r = Math.random();
      var t = t0 + Math.pow(r, 1.15) * dur;
      var p = (t - t0) / dur;
      var env = p < 0.15 ? p / 0.15 : (1 - (p - 0.15) / 0.85);
      var n = noise(t, 0.03, { freq: 900 + Math.random() * 2200, q: 1.5, pan: Math.random() * 1.6 - 0.8 });
      n.gain.gain.setValueAtTime(0.0001, t);
      n.gain.gain.linearRampToValueAtTime((0.15 + Math.random() * 0.25) * env, t + 0.002);
      n.gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.028);
    }
    var bed = noise(t0, dur, { freq: 1400, q: 0.4 });
    bed.gain.gain.linearRampToValueAtTime(0.09, t0 + 0.5);
    bed.gain.gain.linearRampToValueAtTime(0.0, t0 + dur);
  };

  S.kaching = function () {
    if (!ok()) return; var t = now();
    var n = noise(t, 0.08, { freq: 2500, q: 1.5 });
    n.gain.gain.setValueAtTime(0.4, t); n.gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    var t2 = t + 0.09;
    [2093, 2637.0, 3136, 4186].forEach(function (f, i) {
      tone(t2 + i * 0.015, f, 1.4, { gain: 0.16 });
      tone(t2 + i * 0.015, f * 2.76, 0.4, { gain: 0.04 });
    });
    for (var k = 0; k < 8; k++) tone(t2 + 0.05 + k * 0.05 + Math.random() * 0.03, 3000 + Math.random() * 3000, 0.15, { gain: 0.05 });
  };

  S.timesUp = S.buzzer;

  /* ---------- background music: original gentle music-box waltz ---------- */
  // 3/4 time, I–vi–ii–V–I–IV–V–I in C major, music-box arpeggios + soft pad + sleigh bells
  var BPM = 92, EIGHTH = 60 / BPM / 2;
  var CH = [
    [48, 52, 55, 60, 64, 67], // C
    [45, 52, 57, 60, 64, 69], // Am
    [50, 53, 57, 62, 65, 69], // Dm
    [43, 50, 55, 59, 62, 65], // G7
    [48, 52, 55, 60, 64, 67], // C
    [41, 48, 53, 57, 60, 65], // F
    [43, 50, 55, 59, 62, 67], // G
    [48, 55, 60, 64, 67, 72]  // C
  ];
  // melody (MIDI or null) per eighth: 6 per bar, 8 bars. Original tune.
  var MEL = [
    76, null, 79, null, 76, 74,
    72, null, null, null, 69, 72,
    74, null, 77, null, 76, 74,
    71, null, null, null, 74, null,
    76, null, 79, null, 84, 83,
    81, null, 77, null, 81, null,
    79, null, 77, 76, 74, 71,
    72, null, null, null, null, null
  ];
  var ARP = [0, 2, 3, 4, 3, 2];
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function musicBox(t, f, g) {
    tone(t, f, 1.6, { gain: g, bus: musicBus, attack: 0.003 });
    tone(t, f * 2, 0.5, { gain: g * 0.25, bus: musicBus, attack: 0.002 });
    tone(t, f * 3.01, 0.25, { gain: g * 0.08, bus: musicBus, attack: 0.002 });
  }
  function bells(t, g) {
    var n = noise(t, 0.12, { type: "highpass", freq: 7000, q: 0.7, bus: musicBus });
    n.gain.gain.setValueAtTime(g, t); n.gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  }
  function scheduleMusic() {
    if (!ctx) return;
    if (musicTarget <= 0.001 && musicBus.gain.value < 0.002) { musicNext = ctx.currentTime + 0.1; return; }
    while (musicNext < ctx.currentTime + 0.35) {
      var bar = Math.floor(musicStep / 6) % 8, e = musicStep % 6, t = musicNext;
      var ch = CH[bar];
      if (e === 0) {
        tone(t, mtof(ch[0] - 12), EIGHTH * 6, { type: "sine", gain: 0.11, bus: musicBus, attack: 0.02 });
        [ch[1], ch[2], ch[3]].forEach(function (m) {
          tone(t, mtof(m), EIGHTH * 6, { type: "triangle", gain: 0.025, bus: musicBus, attack: 0.25, sustain: true, release: 0.4 });
        });
      }
      musicBox(t, mtof(ch[ARP[e]] + 12), 0.035);
      var m = MEL[(bar * 6 + e) % MEL.length];
      if (m) musicBox(t, mtof(m), 0.085);
      if (e % 2 === 0) bells(t, e === 0 ? 0.05 : 0.03);
      musicNext += EIGHTH; musicStep++;
    }
  }
  function startMusicLoop() {
    if (musicTimer) return;
    musicNext = ctx.currentTime + 0.1;
    musicTimer = setInterval(scheduleMusic, 60);
  }
  function setMusic(level, fade) {
    // level 0–1 (relative to config musicVolume)
    musicTarget = Math.max(0, level) * musicLevel;
    if (!ctx) return;
    var t = ctx.currentTime;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setValueAtTime(musicBus.gain.value, t);
    musicBus.gain.linearRampToValueAtTime(musicTarget, t + (fade == null ? 1.2 : fade));
  }

  /* ---------- master volume & mute (also applied to voice/video) ---------- */
  function applyVolume() {
    if (ctx) {
      var t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(muted ? 0 : volume, t, 0.03);
    }
    mediaEls.forEach(function (el) { el.volume = Math.min(1, volume); el.muted = muted; });
  }

  window.Sound = {
    unlock: unlock,
    fx: S,
    setMusic: setMusic,
    setMusicLevel: function (v) { musicLevel = v; },
    registerMedia: function (el) { mediaEls.push(el); applyVolume(); },
    setVolume: function (v) { volume = Math.max(0, Math.min(1, v)); applyVolume(); return volume; },
    getVolume: function () { return volume; },
    toggleMute: function () { muted = !muted; applyVolume(); return muted; },
    isMuted: function () { return muted; },
    suppress: function (v) { suppressed = v; },
    ready: function () { return !!ctx && ctx.state === "running"; }
  };
})();
