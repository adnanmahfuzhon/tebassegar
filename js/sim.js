/* Tebas Segar! — game rules. Pure JS (no DOM), so it also runs in Node for tuning.
   World: a vertical plane in front of the fountain. x to the right, y up (metres).
   The big screen's camera shows x in [-FIELD.hw, FIELD.hw] and y in [FIELD.cy-FIELD.hh, FIELD.cy+FIELD.hh]. */
(function (root) {
  const FIELD = { cx: 0, cy: 4.85, hw: 12.4, hh: 7.0 };
  const G = -11;
  const ROUND = 60, COUNT = 3;
  const FRUITS = ['jeruk', 'apel', 'stroberi', 'anggur', 'semangka'];
  const RAD = { jeruk: 0.8, apel: 0.78, stroberi: 0.66, anggur: 0.85, semangka: 0.95, botol: 1.15, rasa: 1.2, landak: 0.62 };
  const PTS = { fruit: 5, botol: 10, rasa: 20, landak: -15 };
  const SKILLS = ['hujan', 'jumbo', 'lambat'];
  const CUT_SPEED = 7;        // blade speed (m/s) needed to cut
  const BLADE = 0.18, JUMBO = 0.75;
  const CPU = {
    santai: { move: 10, slash: 22, react: 0.6, err: 0.7, landak: 0.18 },
    sedang: { move: 14, slash: 28, react: 0.34, err: 0.4, landak: 0.08 },
    jago:   { move: 19, slash: 34, react: 0.16, err: 0.18, landak: 0.03 }
  };

  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

  function newPlayer() {
    return { x: 0, y: FIELD.cy, px: 0, py: FIELD.cy, down: false, cutting: false, speed: 0, score: 0,
      stroke: null, lastCut: -9, skill: null, stun: 0, jumbo: 0, x2: 0, hits: 0, fruits: 0, bottles: 0, best: 0, landak: 0, rasa: 0, idle: 0 };
  }

  function Game(opt) {
    opt = opt || {};
    this.R = rng(opt.seed || (Date.now() & 0xffffff));
    this.cpu = opt.cpu ? CPU[opt.cpu] || CPU.sedang : null;
    this.cpuLevel = opt.cpu || null;
    this.round = opt.round || ROUND;
    this.t = -COUNT;           // < 0 = countdown
    this.phase = 'count';
    this.objs = []; this.nid = 1;
    this.p = [newPlayer(), newPlayer()];
    this.p[0].x = -5; this.p[1].x = 5; this.p[0].px = -5; this.p[1].px = 5;
    this.ev = [];
    this.spawnT = 0.6; this.slow = 0; this.slowBy = -1; this.rain = 0; this.rainBy = -1; this.rainT = 0;
    this.ai = { st: 'idle', wait: 0.5, tx: 0, ty: 0, ex: 0, ey: 0, target: 0 };
  }
  Game.FIELD = FIELD; Game.RAD = RAD; Game.FRUITS = FRUITS; Game.CPU = CPU; Game.ROUND = ROUND;
  const P = Game.prototype;

  P.timeLeft = function () { return Math.max(0, Math.ceil(this.round - Math.max(0, this.t))); };

  /* pointer from a phone / mouse: x,y in world units; down = pressed (touch) or armed (sensor) */
  P.aim = function (i, x, y, down) {
    const p = this.p[i]; if (!p) return;
    p.x = Math.max(-FIELD.hw - 1, Math.min(FIELD.hw + 1, x));
    p.y = Math.max(FIELD.cy - FIELD.hh - 1, Math.min(FIELD.cy + FIELD.hh + 1, y));
    p.down = !!down; p.idle = 0;
  };

  P.useSkill = function (i) {
    const p = this.p[i]; if (!p || !p.skill || this.phase !== 'play') return false;
    const s = p.skill; p.skill = null;
    if (s === 'hujan') { this.rain = 4; this.rainBy = i; this.rainT = 0; }
    if (s === 'jumbo') p.jumbo = 5;
    if (s === 'lambat') { this.slow = 4; this.slowBy = i; p.x2 = 4; }
    this.ev.push({ e: 'skill', by: i, s });
    return true;
  };

  P.spawn = function (k, side) {
    const R = this.R; let x, y, vx, vy;
    if (side != null) { // rain from the fountain towards one half
      x = (R() - 0.5) * 2; y = 2.8; vx = (side ? 1 : -1) * (2 + R() * 4.5); vy = 11 + R() * 2.6;
    } else if (R() < 0.6) { x = (R() - 0.5) * 2.4; y = 2.8; vx = (R() - 0.5) * 11; vy = 11 + R() * 2.8; }
    else { const s = R() < 0.5 ? -1 : 1; x = s * (5 + R() * 6); y = -1.6; vx = -s * (1 + R() * 3.5); vy = 13 + R() * 2.4; }
    const o = { id: this.nid++, k, x, y, vx, vy, rot: R() * 6.28, vr: (R() - 0.5) * 5, r: RAD[k] };
    this.objs.push(o); return o;
  };

  P.pickKind = function () {
    const R = this.R(), late = Math.max(0, this.t) / this.round;
    if (R < 0.11) return 'botol';
    if (R < 0.15) return 'rasa';
    if (R < 0.26 + late * 0.06) return 'landak';
    return FRUITS[Math.floor(this.R() * FRUITS.length)];
  };

  P.wave = function () {
    const late = Math.max(0, this.t) / this.round;
    const n = 1 + Math.floor(this.R() * (2.2 + late * 2.4));
    let landak = 0;
    for (let i = 0; i < n; i++) { let k = this.pickKind(); if (k === 'landak' && ++landak > 1) k = FRUITS[i % 5]; this.spawn(k); }
    this.spawnT = 1.15 - late * 0.45 + this.R() * 0.45;
  };

  function segDist(ax, ay, bx, by, px, py) {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = Math.max(0, Math.min(1, t));
    const qx = ax + dx * t - px, qy = ay + dy * t - py; return Math.sqrt(qx * qx + qy * qy);
  }

  P.endStroke = function (i) {
    const p = this.p[i], s = p.stroke; p.stroke = null; if (!s) return;
    if (s.n > p.best) p.best = s.n;
    if (s.n >= 3) { const bonus = (s.n - 2) * 5 * (p.x2 > 0 ? 2 : 1); p.score += bonus; this.ev.push({ e: 'combo', by: i, n: s.n, bonus, x: s.x, y: s.y }); }
  };

  P.cut = function (i, o, ang) {
    const p = this.p[i]; const m = p.x2 > 0 ? 2 : 1;
    if (o.k === 'landak') {
      p.score = Math.max(0, p.score + PTS.landak); p.stun = 1.0; p.landak++;
      if (p.stroke) p.stroke.n = 0; this.ev.push({ e: 'hit', by: i, x: o.x, y: o.y, pts: PTS.landak }); return;
    }
    let pts;
    if (o.k === 'botol' || o.k === 'rasa') {
      pts = PTS[o.k] * m; p.bottles++;
      let skill = null; if (o.k === 'rasa') { p.rasa++; if (!p.skill) { skill = SKILLS[Math.floor(this.R() * SKILLS.length)]; p.skill = skill; } }
      this.ev.push({ e: 'pop', by: i, k: o.k, x: o.x, y: o.y, pts, skill });
    } else {
      pts = PTS.fruit * m; p.fruits++;
      this.ev.push({ e: 'cut', by: i, k: o.k, x: o.x, y: o.y, vx: o.vx, vy: o.vy, ang, pts });
    }
    p.score += pts;
    if (!p.stroke) p.stroke = { n: 0, x: o.x, y: o.y };
    p.stroke.n++; p.stroke.x = o.x; p.stroke.y = o.y; p.hits++;
  };

  P.cpuStep = function (dt) {
    const c = this.cpu, a = this.ai, p = this.p[1], R = this.R;
    const mv = (tx, ty, sp) => { const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy); if (d < 1e-3) return true; const s = Math.min(d, sp * dt); p.x += dx / d * s; p.y += dy / d * s; return d <= sp * dt; };
    if (p.skill && R() < dt * 0.35) this.useSkill(1);
    if (a.st === 'idle') {
      p.down = false; a.wait -= dt; if (a.wait > 0) return;
      // pick the nearest good object in reach (fruits and bubbles; sometimes it misjudges a sea urchin)
      let best = null, bd = 1e9;
      for (const o of this.objs) {
        if (o.y < 1.2 || o.y > FIELD.cy + FIELD.hh - 0.5 || Math.abs(o.x) > FIELD.hw - 0.5) continue;
        if (o.k === 'landak' && R() > c.landak) continue;
        const d = Math.hypot(o.x - p.x, o.y - p.y) + (o.k === 'rasa' ? -3 : 0) + (o.vy < 0 ? 0 : 1.5);
        if (d < bd) { bd = d; best = o; }
      }
      if (!best) { a.wait = 0.15; return; }
      const ang = R() * Math.PI * 2, L = 1.9;
      const lead = 0.18;
      const tx = best.x + best.vx * lead, ty = best.y + best.vy * lead + 0.5 * G * lead * lead;
      const err = (R() - 0.5) * 2 * c.err;
      a.target = best.id; a.sx = tx + Math.cos(ang) * L; a.sy = ty + Math.sin(ang) * L;
      a.ex = tx - Math.cos(ang) * L + err; a.ey = ty - Math.sin(ang) * L + err; a.st = 'move';
    }
    if (a.st === 'move') { p.down = false; if (mv(a.sx, a.sy, c.move)) a.st = 'slash'; return; }
    if (a.st === 'slash') { p.down = true; if (mv(a.ex, a.ey, c.slash)) { a.st = 'idle'; a.wait = c.react * (0.6 + R() * 0.8); } }
  };

  P.step = function (dtReal) {
    const dt = Math.min(0.05, dtReal);
    const ts = this.slow > 0 ? 0.45 : 1, wd = dt * ts; // world time (slow motion skill)
    this.t += dt;
    if (this.phase === 'count') { if (this.t >= 0) { this.phase = 'play'; this.ev.push({ e: 'go' }); } }
    else if (this.phase === 'play' && this.t >= this.round) {
      this.phase = 'end'; for (const i of [0, 1]) this.endStroke(i);
      const a = this.p[0].score, b = this.p[1].score; this.ev.push({ e: 'end', win: a === b ? -1 : a > b ? 0 : 1 });
    }
    const playing = this.phase === 'play';
    if (this.cal) { this.spawnT = 99; }
    if (playing) {
      this.spawnT -= wd; if (this.spawnT <= 0) this.wave();
      if (this.rain > 0) { this.rain -= dt; this.rainT -= dt; if (this.rainT <= 0) { this.rainT = 0.14; this.spawn(FRUITS[Math.floor(this.R() * 5)], this.rainBy); } }
      if (this.slow > 0) this.slow -= dt;
    }
    if (this.cpu && playing) this.cpuStep(dt);
    // objects
    for (const o of this.objs) { if (o.fix) { o.rot += o.vr * wd; continue; } o.vy += G * wd; o.x += o.vx * wd; o.y += o.vy * wd; o.rot += o.vr * wd; }
    // blades
    for (let i = 0; i < 2; i++) {
      const p = this.p[i];
      p.stun = Math.max(0, p.stun - dt); p.jumbo = Math.max(0, p.jumbo - dt); p.x2 = Math.max(0, p.x2 - dt);
      const d = Math.hypot(p.x - p.px, p.y - p.py); p.speed = d / dt;
      p.cutting = playing && p.down && p.stun <= 0 && p.speed > CUT_SPEED;
      if (p.cutting) {
        p.lastCut = this.t; const br = p.jumbo > 0 ? JUMBO : BLADE; const ang = Math.atan2(p.y - p.py, p.x - p.px);
        for (const o of this.objs) { if (o.dead) continue; const hr = o.k === 'landak' ? o.r * 1.15 : o.r; if (segDist(p.px, p.py, p.x, p.y, o.x, o.y) < hr + br) { o.dead = true; this.cut(i, o, ang); } }
      } else if (p.stroke && this.t - p.lastCut > 0.15) this.endStroke(i);
      p.px = p.x; p.py = p.y;
    }
    this.objs = this.objs.filter((o) => !o.dead && !(o.y < -3.5 && o.vy < 0) && Math.abs(o.x) < 20);
  };

  P.takeEvents = function () { const e = this.ev; this.ev = []; return e; };

  /* compact snapshot for the guest screen in online play */
  const KC = ['jeruk', 'apel', 'stroberi', 'anggur', 'semangka', 'botol', 'rasa', 'landak'];
  Game.KC = KC;
  const r2 = (v) => Math.round(v * 100) / 100;
  P.snap = function (ev) {
    return { t: 's', T: r2(this.t), ph: this.phase, sl: this.slow > 0 ? 1 : 0, rn: this.rain > 0 ? this.rainBy : -1,
      o: this.objs.map((o) => [o.id, KC.indexOf(o.k), r2(o.x), r2(o.y), r2(o.vx), r2(o.vy), r2(o.rot), r2(o.vr)]),
      p: this.p.map((p) => [r2(p.x), r2(p.y), p.cutting ? 1 : 0, p.score, p.skill ? SKILLS.indexOf(p.skill) : -1, r2(p.stun), r2(p.jumbo), r2(p.x2), p.stroke ? p.stroke.n : 0]),
      ev };
  };
  Game.SKILLS = SKILLS;

  if (typeof module !== 'undefined' && module.exports) module.exports = Game; else root.TSGame = Game;
})(typeof window !== 'undefined' ? window : globalThis);
