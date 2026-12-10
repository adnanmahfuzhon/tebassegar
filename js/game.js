/* Tebas Segar! — big screen: menu, phones (PeerJS room), game loop, HUD, calibration stage,
   results and online play. Rules are in sim.js, drawing in view.js. */
(function () {
  const $ = (id) => document.getElementById(id);
  const F = TSGame.FIELD;
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const COL = ['#1f6fe0', '#ff8a3d'], CPUC = '#5fb82e';
  const SKN = { hujan: 'Hujan Buah', jumbo: 'Pedang Jumbo', lambat: 'Waktu Lambat' };
  const SKS = { hujan: 'HUJAN', jumbo: 'JUMBO', lambat: 'LAMBAT' };
  const EMO = ['😆', '🔥', '❤️', '👏'];

  /* ---------- stage scale ---------- */
  const stage = $('stage'), view = new TSView($('c'));
  function fit() {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    stage.style.transform = `translate(-50%,-50%) scale(${s})`; stage.style.transformOrigin = '50% 50%';
    view.resize(Math.round(1920 * s), Math.round(1080 * s));
  }
  addEventListener('resize', fit); fit();
  view.warm();
  const toScr = (x, y) => [((x - F.cx) / F.hw + 1) / 2 * 1920, (1 - (y - F.cy) / F.hh) / 2 * 1080];

  /* ---------- state ---------- */
  const S = {
    scr: 'menu', mode: null, cpu: 'sedang',
    game: null, names: ['P1', 'P2'], ctl: { 1: null, 2: null }, players: { 1: null, 2: null },
    mouse: { x: -5, y: F.cy, down: false, used: false, t: 0 },
    cal: null, online: null, role: null, // role: 'host' | 'guest' in online play
    oppReady: false, oppName: 'Lawan', snap: null
  };
  function show(id) { for (const s of ['menu', 'lobby', 'onl', 'cal', 'res']) $(s).classList.toggle('on', s === id); $('hud').classList.toggle('on', id === 'hud'); $('qr').classList.toggle('on', id === 'menu' || id === 'lobby' || (id === 'onl' && S.role !== 'guest')); S.scr = id; }

  /* ---------- phones ---------- */
  let ws = null, roomCode = null, retry = 0;
  function connect() {
    ws = new SSWebSocket('p2p');
    ws.onopen = () => { retry = 0; let c = null; try { c = sessionStorage.getItem('tebasCode'); } catch (e) {} ws.send(JSON.stringify({ t: 'host', code: c })); };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } net(m); };
    ws.onclose = () => { setTimeout(connect, Math.min(8000, 800 * ++retry)); };
  }
  const tx = (m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
  const toPhone = (slot, msg) => tx({ t: 'toPlayer', slot, msg });
  const PLAY_URL = new URL('play.html', location.href).href;
  const online = (s) => !!(S.players[s] && S.players[s].online);
  function net(m) {
    if (m.t === 'room') {
      roomCode = m.code; try { sessionStorage.setItem('tebasCode', m.code); } catch (e) {}
      $('code').textContent = m.code; const url = PLAY_URL + '?c=' + m.code;
      $('url').textContent = url.replace(/^https?:\/\//, ''); $('qrimg').src = window.ssQR ? ssQR(url, '#12233a') : '';
    }
    if (m.t === 'players') {
      for (const s of [1, 2]) { S.players[s] = m.players[s]; if (!m.players[s]) S.ctl[s] = null; }
      chips(); pushViews(); lobby();
    }
    if (m.t === 'joined') { S.ctl[m.slot] = null; pushViews(); }
    if (m.t === 'b' && m.d) phone(m.slot, m.d);
  }
  function chips() {
    for (const s of [1, 2]) {
      const c = $('ch' + s), p = S.players[s], on = online(s), rd = S.ctl[s] && S.ctl[s].ready;
      c.classList.toggle('on', !!on); c.classList.toggle('ok', !!rd); c.style.setProperty('--c', COL[s - 1]);
      c.querySelector('em').textContent = !p ? 'belum gabung' : !on ? 'menyambung ulang…' : rd ? esc(p.name) + ' · siap' : esc(p.name);
    }
    S.names[0] = (S.players[1] && S.players[1].name) || 'P1';
    if (S.role !== 'host' && S.role !== 'guest') S.names[1] = S.mode === 'cpu' ? 'CPU' : (S.players[2] && S.players[2].name) || 'P2';
  }
  function pushViews() { for (const s of [1, 2]) if (S.players[s]) toPhone(s, viewFor(s)); }
  function viewFor(s) {
    const sc = S.scr, me = s - 1;
    if (sc === 'menu') return s === 1 ? { t: 'v', v: 'menu', cpu: S.cpu } : { t: 'v', v: 'wait', text: 'Menunggu Pemain 1 memilih mode…' };
    if (sc === 'onl') return { t: 'v', v: 'wait', text: 'Menyiapkan pertandingan online…', back: s === 1 };
    if (sc === 'lobby') {
      if (!need(s)) return { t: 'v', v: 'wait', text: S.mode === 'cpu' || S.role ? 'Mode ini hanya untuk 1 HP. Tunggu giliran berikutnya ya.' : 'Menunggu…' };
      return { t: 'v', v: 'lobby', ready: !!(S.ctl[s] && S.ctl[s].ready), back: s === 1, mode: S.mode };
    }
    if (sc === 'cal') return S.cal && S.cal.slot === s ? { t: 'v', v: 'cal', step: S.cal.step } : { t: 'v', v: 'wait', text: 'Pemain lain sedang kalibrasi sensor…' };
    if (sc === 'hud') return need(s) ? { t: 'v', v: 'play', ctl: (S.ctl[s] && S.ctl[s].mode) || 'usap', col: COL[me] } : { t: 'v', v: 'wait', text: 'Pertandingan sedang berjalan.' };
    if (sc === 'res') { const r = S.lastRes || {}; return { t: 'v', v: 'res', win: r.win === me, tie: r.win === -1, score: r.s ? r.s[me] : 0, ctl: s === 1, emo: need(s) }; }
    return { t: 'v', v: 'wait', text: '' };
  }
  const need = (s) => S.mode === '2p' ? true : s === 1;

  /* phone input: {k, d, x, p, a, c, e} */
  function phone(s, d) {
    const me = s - 1;
    if (d.k === 'a') {
      if (S.cal && S.cal.slot === s) { S.calTgt = { x: d.x * F.hw, y: F.cy + d.p * F.hh, d: d.c > 0 }; return; }
      if (S.scr !== 'hud' || !need(s)) return;
      const wx = d.x * F.hw, wy = F.cy + d.p * F.hh;
      if (S.role === 'guest') { if (s === 1) oSend({ t: 'a', x: wx, y: wy, d: d.c > 0 ? 1 : 0 }); return; }
      if (S.game) S.tgt[me] = { x: wx, y: wy, d: d.c > 0, g: S.game };
      return;
    }
    if (d.k === 'sk') { if (S.scr !== 'hud') return; if (S.role === 'guest') { if (s === 1) oSend({ t: 'k' }); return; } if (S.game && need(s)) S.game.useSkill(me); return; }
    if (d.k === 'rd') { S.ctl[s] = { mode: d.d === 'sen' ? 'sen' : 'usap', ready: d.c !== 0 }; chips(); lobby(); pushViews(); if (S.role === 'guest' && s === 1) oSend({ t: 'rd', v: S.ctl[1].ready ? 1 : 0, n: S.names[0] }); maybeStart(); return; }
    if (d.k === 'm' && s === 1 && S.scr === 'menu') { if (d.d === 'cpu') S.cpu = ['santai', 'sedang', 'jago'][d.e] || 'sedang'; if (d.d === 'host' || d.d === 'mm') return goOnline(d.d); if (d.d === 'jc') return; pick(d.d); return; }
    if (d.k === 'jc' && s === 1 && S.scr === 'menu') { $('jcode').value = d.d || ''; return goOnline('join'); }
    if (d.k === 'bk' && s === 1) return back();
    if (d.k === 'r' && s === 1 && S.scr === 'res') { if (d.d === 'again') again(); else toMenu(); return; }
    if (d.k === 'em' && S.scr === 'res') { emote(me, d.e); if (S.role) oSend({ t: 'em', e: d.e, w: S.role === 'host' ? 0 : 1 }); return; }
    if (d.k === 'cal') return calMsg(s, d);
  }

  /* ---------- menu ---------- */
  document.querySelectorAll('.mode[data-m="2p"]').forEach((b) => (b.onclick = () => pick('2p')));
  document.querySelectorAll('.lv button[data-l]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); S.cpu = b.dataset.l; levelUI(); pick('cpu'); }));
  document.querySelector('.mode.cpu').onclick = () => pick('cpu');
  document.querySelectorAll('[data-o]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); goOnline(b.dataset.o); }));
  $('jcode').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') goOnline('join'); });
  function levelUI() { document.querySelectorAll('.lv button[data-l]').forEach((b) => b.classList.toggle('on', b.dataset.l === S.cpu)); }
  function toMenu() { endOnline(); S.mode = null; S.game = null; S.cal = null; view.clear(); view.podium(false); for (const s of [1, 2]) if (S.ctl[s]) S.ctl[s].ready = false; show('menu'); chips(); pushViews(); demo(); }
  function pick(m) { S.mode = m; S.role = null; S.game = null; view.clear(); view.setCpu(m === 'cpu'); view.cpuOn = m === 'cpu'; levelUI(); for (const s of [1, 2]) if (S.ctl[s]) S.ctl[s].ready = false; show('lobby'); chips(); lobby(); pushViews(); }
  function back() { if (S.scr === 'lobby' || S.scr === 'onl') toMenu(); }
  $('lbBack').onclick = back; $('onlBack').onclick = toMenu;
  $('lbStart').onclick = () => start(true);
  $('rsAgain').onclick = () => again(); $('rsMenu').onclick = () => toMenu();

  function lobby() {
    if (S.scr !== 'lobby') return;
    const list = S.mode === '2p' ? [1, 2] : [1];
    const rows = list.map((s) => {
      const p = S.players[s], c = S.ctl[s], on = online(s);
      const name = p ? esc(p.name) : 'Pemain ' + s, st = !p ? 'Scan QR di kanan' : !on ? 'Menyambung ulang…' : c && c.ready ? 'Siap · ' + (c.mode === 'sen' ? 'Sensor' : 'Usap') : 'Pilih Sensor atau Usap, lalu SIAP';
      return `<div class="slot ${c && c.ready && on ? 'ok' : ''}"><div class="av" style="background:${COL[s - 1]}">P${s}</div><div><b>${name}</b><span>${st}</span></div><em>${c && c.ready && on ? '✓' : ''}</em></div>`;
    });
    if (S.mode === 'cpu') rows.push(`<div class="slot ok"><div class="av" style="background:${CPUC}">CPU</div><div><b>CPU ${S.cpu[0].toUpperCase() + S.cpu.slice(1)}</b><span>Pedang hijau</span></div><em>✓</em></div>`);
    if (S.role) rows.push(`<div class="slot ${S.oppReady ? 'ok' : ''}"><div class="av" style="background:${COL[1]}">${S.role === 'host' ? 'P2' : 'P1'}</div><div><b>${esc(S.oppName)}</b><span>${S.oppReady ? 'Siap di layar lawan' : 'Menyiapkan HP di layar lawan…'}</span></div><em>${S.oppReady ? '✓' : ''}</em></div>`);
    $('lbSlots').innerHTML = rows.join('');
    $('lbTitle').textContent = S.role ? 'Online · siapkan HP' : S.mode === 'cpu' ? 'Lawan CPU' : '2 Pemain';
    const mouseOk = !S.players[1] && S.mode !== '2p';
    $('lbStart').style.display = S.role === 'guest' ? 'none' : '';
    $('lbStart').textContent = mouseOk ? 'MULAI PAKAI MOUSE' : 'MULAI';
    $('lbNote').textContent = mouseOk ? 'Belum ada HP? Pedang P1 bisa digerakkan dengan mouse: tahan klik lalu sapukan.' : 'Game mulai sendiri begitu semua HP siap.';
  }
  function allReady() {
    const list = S.mode === '2p' ? [1, 2] : [1];
    const mine = list.every((s) => online(s) && S.ctl[s] && S.ctl[s].ready);
    return S.role ? mine && S.oppReady : mine;
  }
  function maybeStart() { if (S.scr === 'lobby' && S.role !== 'guest' && allReady()) setTimeout(() => { if (S.scr === 'lobby' && allReady()) start(false); }, 700); }

  /* ---------- game ---------- */
  function start(manual) {
    if (S.scr !== 'lobby' && S.scr !== 'res') return;
    if (manual && S.mode === '2p' && !allReady()) { $('lbNote').textContent = 'Mode 2 pemain butuh dua HP yang sudah SIAP.'; return; }
    if (S.role === 'host' && !S.oppReady) { $('lbNote').textContent = 'Tunggu HP di layar lawan siap dulu.'; return; }
    S.game = new TSGame({ cpu: S.mode === 'cpu' ? S.cpu : null });
    S.lastRes = null; view.clear(); view.podium(false); hudNames(); show('hud'); lastCd = null; pushViews();
    if (S.role === 'host') oSend({ t: 'go', n: S.names });
  }
  function again() { if (S.role === 'guest') { oSend({ t: 'again' }); return; } if (S.mode) { S.scr = 'lobby'; start(true); } }
  function hudNames() {
    $('nm0').textContent = S.names[0]; $('nm1').textContent = S.mode === 'cpu' ? 'CPU · ' + S.cpu.toUpperCase() : S.names[1];
    $('pc1').style.setProperty('--c', S.mode === 'cpu' ? CPUC : COL[1]); $('av1').textContent = S.mode === 'cpu' ? 'CPU' : 'P2';
  }
  let lastCd = null, scT = 0;
  function hud(st) {
    const tl = Math.max(0, Math.ceil(TSGame.ROUND - Math.max(0, st.t)));
    $('tm').textContent = '0:' + String(tl).padStart(2, '0').replace(/^60$/, '60'); if (tl === 60) $('tm').textContent = '1:00';
    $('tbar').style.width = (tl / TSGame.ROUND * 100) + '%'; document.querySelector('.tmr').classList.toggle('low', tl <= 10 && st.ph === 'play');
    for (let i = 0; i < 2; i++) {
      const p = st.p[i]; $('sc' + i).textContent = p.score;
      const cm = $('cm' + i).children; for (let k = 0; k < 5; k++) cm[k].classList.toggle('f', k < Math.min(5, p.combo));
      const sk = $('sk' + i), act = p.jumbo > 0 || (st.slow && st.slowBy === i) || st.rain === i;
      sk.className = 'sk' + (p.skill ? ' on' : act ? ' act' : ''); sk.textContent = p.skill ? SKS[p.skill] : act ? 'AKTIF' : 'SKILL';
      $('st' + i).classList.toggle('on', p.stun > 0); $('vg' + i).classList.toggle('on', st.rain === i || p.jumbo > 0 || (st.slow && st.slowBy === i));
    }
    const cd = st.t < 0 ? String(Math.ceil(-st.t)) : st.t < 0.6 ? 'TEBAS!' : '';
    if (cd !== lastCd) { lastCd = cd; const el = $('cd'); el.textContent = cd; el.classList.remove('on'); void el.offsetWidth; if (cd) el.classList.add('on'); el.style.fontSize = cd.length > 1 ? '200px' : '300px'; }
    $('hint').style.display = st.t < 6 ? '' : 'none';
    $('hint').textContent = st.t < 0 ? 'Angkat HP · siap menebas' : 'Tebas gelembung botol · hindari landak laut';
  }
  function pop(x, y, txt, neg) { const [sx, sy] = toScr(x, y); const d = document.createElement('div'); d.className = 'pop' + (neg ? ' neg' : ''); d.style.left = sx + 'px'; d.style.top = sy + 'px'; d.textContent = txt; $('pops').appendChild(d); setTimeout(() => d.remove(), 950); return d; }
  function call(x, y, html, color) { const [sx, sy] = toScr(x, y); const d = document.createElement('div'); d.className = 'call'; d.style.left = Math.max(380, Math.min(1540, sx)) + 'px'; d.style.top = Math.max(260, Math.min(820, sy)) + 'px'; if (color) d.style.color = color; d.innerHTML = html; $('pops').appendChild(d); setTimeout(() => d.remove(), 1350); }
  function events(evs) {
    for (const e of evs) {
      view.event(e);
      const c = (i) => (i === 1 && S.mode === 'cpu' ? '#7ee6a5' : i ? '#ffb38a' : '#7cc0ff');
      if (e.e === 'cut') pop(e.x, e.y + 0.6, '+' + e.pts).style.color = c(e.by);
      if (e.e === 'pop') { pop(e.x, e.y + 0.8, '+' + e.pts).style.color = c(e.by); if (e.skill) call(e.x, e.y + 2, 'SKILL!<small>' + SKN[e.skill] + ' · tekan SKILL di HP</small>', '#ff7ab8'); }
      if (e.e === 'hit') { pop(e.x, e.y + 0.8, '−15', true); call(e.x, e.y + 1.8, 'AUW!<small>Kena landak laut</small>', '#c89bff'); }
      if (e.e === 'combo') call(e.x, e.y + 1.4, 'COMBO ×' + e.n + '!<small>+' + e.bonus + ' bonus</small>');
      if (e.e === 'skill') call(e.by ? 5.5 : -5.5, F.cy + 1.5, SKN[e.s].toUpperCase() + '!<small>' + (e.s === 'hujan' ? 'Buah menyembur ke sisimu' : e.s === 'jumbo' ? 'Pedang 4× lebih lebar' : 'Semua melambat · poin ×2') + '</small>', '#ff7ab8');
      if (e.e === 'end') finish(e.win);
    }
  }

  /* ---------- results ---------- */
  function finish(win) {
    const g = S.game, st = S.role === 'guest' ? null : g;
    const s = st ? [g.p[0].score, g.p[1].score] : S.snapS;
    const stats = st ? g.p.map((p) => ({ f: p.fruits, b: p.bottles, best: p.best, l: p.landak })) : S.snapStats || [{}, {}];
    S.lastRes = { win, s, stats, cpu: S.mode === 'cpu' };
    if (S.role === 'host') oSend({ t: 'res', r: S.lastRes });
    setTimeout(() => results(), 900);
  }
  function results() {
    const r = S.lastRes; if (!r) return;
    view.clear(); view.podium(true, r); show('res');
    const n = [S.names[0], S.mode === 'cpu' ? 'CPU ' + S.cpu : S.names[1]];
    const order = r.win === 1 ? [1, 0] : [0, 1];
    $('rsTitle').textContent = r.win === -1 ? 'SERI!' : 'HASIL TEBAS';
    $('rsRows').innerHTML = order.map((i, k) => `<div class="rr ${k === 0 && r.win !== -1 ? 'w' : ''}"><span class="rk">${r.win === -1 ? 1 : k + 1}</span><span class="nm"><b style="color:${i === 1 && r.cpu ? CPUC : COL[i]}">P${i + 1} · ${esc(n[i])}</b><span>Combo terbaik ×${r.stats[i].best || 0} · ${r.stats[i].b || 0} botol · kena landak ${r.stats[i].l || 0}×</span></span><span class="pt">${r.s[i]}</span></div>`).join('');
    const w = order[0], ws = r.stats[w] || {};
    $('rsStats').innerHTML = `<div><b>${ws.f || 0}</b>Buah ${'P' + (w + 1)}</div><div><b>${ws.b || 0}</b>Botol ${'P' + (w + 1)}</div><div><b>×${Math.max(r.stats[0].best || 0, r.stats[1].best || 0)}</b>Combo terbaik</div>`;
    $('rsAgain').style.display = S.role === 'guest' ? 'none' : '';
    pushViews();
  }
  function emote(who, e) {
    const d = document.createElement('div'); d.className = 'emo'; d.style.left = (who ? 1100 + Math.random() * 120 : 80 + Math.random() * 160) + 'px'; d.style.top = (760 + Math.random() * 120) + 'px';
    d.innerHTML = (EMO[e] || EMO[0]) + `<span style="background:${COL[who]}">P${who + 1}</span>`; $('emos').appendChild(d); setTimeout(() => d.remove(), 2700);
  }

  /* ---------- calibration stage ---------- */
  const CAL = ['Tunjuk tengah', 'Tebas ke kanan', 'Tebas ke atas'];
  function calMsg(s, d) {
    if (d.d === 'start') { if (S.scr !== 'menu' && S.scr !== 'lobby') return; S.calBack = S.scr; S.cal = { slot: s, step: 0, g: new TSGame({ round: 1e9 }) }; S.calTgt = null; S.cal.g.cal = true; S.cal.g.t = 0; S.cal.g.phase = 'play'; view.clear(); show('cal'); calUI(); pushViews(); return; }
    if (!S.cal || S.cal.slot !== s) return;
    if (d.d === 'step') { S.cal.step = Math.max(0, Math.min(2, d.e)); S.cal.ok = false; calUI(); }
    if (d.d === 'end') { S.cal = null; view.clear(); show(S.calBack === 'lobby' && S.mode ? 'lobby' : 'menu'); if (S.scr === 'lobby') lobby(); else demo(); pushViews(); }
  }
  function calUI() {
    const c = S.cal; $('calSteps').innerHTML = CAL.map((t, i) => `<span class="${i < c.step ? 'd' : i === c.step ? 'n' : ''}">${i < c.step ? '✓ ' : (i + 1) + ' · '}${t}</span>`).join('');
    $('calRing').classList.toggle('on', c.step === 0); $('calChip').classList.remove('on');
    const g = c.g; g.objs = [];
    if (c.step > 0) { const o = g.spawn('jeruk'); o.fix = true; o.vx = o.vy = 0; o.vr = 1; if (c.step === 1) { o.x = 4; o.y = F.cy; } else { o.x = 0; o.y = F.cy + 3; } c.fruit = o; }
    $('calHint').textContent = c.step === 0 ? 'Arahkan ujung HP ke tengah layar, lalu tekan TENGAH di HP' : 'Tahan tombol di HP, tebas jeruknya, lalu lepas';
  }
  function calTick(dt) {
    const c = S.cal, g = c.g; g.step(dt); const ev = g.takeEvents(); events(ev.filter((e) => e.e === 'cut'));
    if (ev.some((e) => e.e === 'cut')) { $('calChip').classList.add('on'); toPhone(c.slot, { t: 'calhit' }); setTimeout(() => { if (S.cal === c) calUI(); }, 1100); }
    for (const e of ev) if (e.e === 'cut') { g.p[0].score = 0; }
    view.update({ objs: g.objs, p: [{ x: g.p[0].x, y: g.p[0].y, cutting: g.p[0].cutting, jumbo: 0, stun: 0, show: true }, null], t: 1, slow: 0, rain: -1 }, dt);
  }

  /* ---------- mouse / touch on the big screen (P1 when no phone plays P1) ---------- */
  function mpos(e) { const r = stage.getBoundingClientRect(); const u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height; S.mouse.x = (u * 2 - 1) * F.hw; S.mouse.y = F.cy + (1 - v * 2) * F.hh; S.mouse.t = performance.now(); }
  stage.addEventListener('pointermove', (e) => { mpos(e); });
  stage.addEventListener('pointerdown', (e) => { if (e.target.closest('button,input,.mode')) return; mpos(e); S.mouse.down = true; S.mouse.used = true; });
  addEventListener('pointerup', () => { S.mouse.down = false; });
  addEventListener('keydown', (e) => { if (e.key === ' ' && S.game && S.scr === 'hud' && S.role !== 'guest') S.game.useSkill(0); if (e.key === 'Escape') { if (S.scr === 'hud' || S.scr === 'res') toMenu(); else back(); } });
  const mouseP1 = () => !(S.ctl[1] && S.ctl[1].ready && online(1));

  /* ---------- online (two big screens) ---------- */
  const ON = SOnline('tebassegar-on-v1-', {
    msg: (h) => { $('onlMsg').innerHTML = h; },
    open: (isHost) => { S.role = isHost ? 'host' : 'guest'; S.mode = 'on'; S.oppReady = false; S.oppName = 'Lawan'; view.setCpu(false); view.cpuOn = false; oSend({ t: 'hi', n: S.names[0] }); for (const s of [1, 2]) if (S.ctl[s]) S.ctl[s].ready = false; show('lobby'); lobby(); pushViews(); },
    data: (m) => onData(m),
    lost: () => { $('onlMsg').innerHTML = 'Koneksi dengan lawan terputus.'; S.role = null; S.game = null; view.clear(); view.podium(false); show('onl'); pushViews(); },
    fail: (h) => { $('onlMsg').innerHTML = h; show('onl'); pushViews(); }
  });
  function oSend(m) { ON.send(m); }
  function goOnline(kind) {
    if (S.scr !== 'menu') return;
    S.mode = 'on'; S.role = null; show('onl'); pushViews();
    if (kind === 'host') ON.host(); else if (kind === 'mm') ON.match(); else ON.join($('jcode').value);
  }
  function endOnline() { if (S.role || ON.live) ON.close(); S.role = null; S.oppReady = false; }
  function onData(m) {
    if (m.t === 'hi') { S.oppName = String(m.n || 'Lawan').slice(0, 14); if (S.role === 'host') S.names[1] = S.oppName; else { S.names[1] = S.names[0]; } lobby(); }
    if (m.t === 'rd' && S.role === 'host') { S.oppReady = !!m.v; S.oppName = String(m.n || S.oppName).slice(0, 14); S.names[1] = S.oppName; lobby(); maybeStart(); }
    if (m.t === 'a' && S.role === 'host' && S.game) S.tgt[1] = { x: +m.x || 0, y: +m.y || 0, d: !!m.d, g: S.game };
    if (m.t === 'k' && S.role === 'host' && S.game) S.game.useSkill(1);
    if (m.t === 'again' && S.role === 'host') again();
    if (m.t === 'em') emote(m.w ? 1 : 0, m.e);
    // guest side
    if (m.t === 'go' && S.role === 'guest') { S.names = [String(m.n[0] || 'P1').slice(0, 14), String(m.n[1] || 'P2').slice(0, 14)]; S.lastRes = null; S.snap = null; S.gObjs = new Map(); view.clear(); view.podium(false); hudNames(); show('hud'); lastCd = null; pushViews(); }
    if (m.t === 's' && S.role === 'guest') guestSnap(m);
    if (m.t === 'res' && S.role === 'guest') { S.lastRes = m.r; S.snapS = m.r.s; setTimeout(results, 900); }
  }
  // guest: objects are moved between snapshots with the same physics and corrected at each one
  function guestSnap(m) {
    const objs = S.gObjs || (S.gObjs = new Map()), seen = new Set();
    for (const a of m.o) { seen.add(a[0]); const o = objs.get(a[0]) || { id: a[0], k: TSGame.KC[a[1]] }; Object.assign(o, { x: a[2], y: a[3], vx: a[4], vy: a[5], rot: a[6], vr: a[7] }); objs.set(a[0], o); }
    for (const id of [...objs.keys()]) if (!seen.has(id)) objs.delete(id);
    S.snap = { t: m.T, ph: m.ph, slow: m.sl, rain: m.rn, p: m.p.map((q) => ({ x: q[0], y: q[1], cutting: !!q[2], score: q[3], skill: q[4] >= 0 ? TSGame.SKILLS[q[4]] : null, stun: q[5], jumbo: q[6], x2: q[7], combo: q[8] })) };
    S.snapS = [m.p[0][3], m.p[1][3]];
    events(m.ev.filter((e) => e.e !== 'end'));
  }

  /* ---------- demo behind the menu ---------- */
  let demoG = null;
  function demo() { demoG = new TSGame({ cpu: 'sedang', seed: 7 }); demoG.t = 0; demoG.phase = 'play'; demoG.round = 1e9; }
  demo();

  /* ---------- blade smoothing ----------
     Phones send the blade ~50 times a second over the network, in uneven bursts. Gliding the blade
     toward the latest point every frame keeps its speed steady, so a real swing cuts all the way
     through instead of flickering on and off between messages. */
  S.tgt = [null, null]; S.calTgt = null;
  function glide(g, i, t, dt) {
    if (!t) return; const p = g.p[i], k = 1 - Math.exp(-dt * 32);
    if (!t.d) return g.aim(i, t.x, t.y, false); // not cutting (recentre, finger lifted): go straight there
    g.aim(i, p.x + (t.x - p.x) * k, p.y + (t.y - p.y) * k, true);
  }
  /* ---------- main loop ---------- */
  let last = performance.now(), snapT = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (S.scr === 'cal' && S.cal) { glide(S.cal.g, 0, S.calTgt, dt); calTick(dt); }
    else if (S.scr === 'hud' && S.role === 'guest') {
      const sn = S.snap;
      if (sn) {
        const g = -11 * (sn.slow ? 0.45 : 1), wd = dt * (sn.slow ? 0.45 : 1);
        for (const o of S.gObjs.values()) { o.vy += g * wd; o.x += o.vx * wd; o.y += o.vy * wd; o.rot += o.vr * wd; }
        sn.t += dt;
        view.update({ objs: [...S.gObjs.values()], p: sn.p.map((p) => Object.assign({ show: sn.ph === 'play' }, p)), t: sn.t, slow: sn.slow, rain: sn.rain }, dt);
        hud({ t: sn.t, ph: sn.ph, p: sn.p, slow: sn.slow, slowBy: -1, rain: sn.rain });
        scT -= dt; if (scT <= 0 && S.players[1]) { scT = 0.25; const p = sn.p[1]; toPhone(1, { t: 'sc', s: p.score, sk: p.skill ? SKN[p.skill] : null, tl: Math.max(0, Math.ceil(TSGame.ROUND - Math.max(0, sn.t))), stun: p.stun > 0 ? 1 : 0 }); }
      } else view.update({ objs: [], p: [null, null], rain: -1 }, dt);
    } else if (S.scr === 'hud' && S.game) {
      const g = S.game;
      for (const i of [0, 1]) if (S.tgt[i] && S.tgt[i].g === g) glide(g, i, S.tgt[i], dt);
      if (mouseP1() && S.role !== 'guest') g.aim(0, S.mouse.x, S.mouse.y, S.mouse.down);
      g.step(dt);
      const ev = g.takeEvents();
      events(ev);
      if (S.role === 'host') { snapT -= dt; if (snapT <= 0 || ev.length) { snapT = 0.05; oSend(g.snap(ev.filter((e) => e.e !== 'end'))); } }
      const st = { objs: g.objs, p: g.p.map((p, i) => ({ x: p.x, y: p.y, cutting: p.cutting, jumbo: p.jumbo, stun: p.stun, show: g.phase === 'play' && (i === 0 || S.mode !== 'cpu' || true) })), slow: g.slow > 0, rain: g.rain > 0 ? g.rainBy : -1 };
      view.update(st, dt);
      hud({ t: g.t, ph: g.phase, p: g.p.map((p) => ({ score: p.score, combo: p.stroke ? p.stroke.n : 0, skill: p.skill, jumbo: p.jumbo, stun: p.stun })), slow: g.slow > 0, slowBy: g.slowBy, rain: g.rain > 0 ? g.rainBy : -1 });
      scT -= dt; if (scT <= 0) { scT = 0.25; for (const s of [1, 2]) if (S.players[s] && need(s)) { const p = g.p[s - 1]; toPhone(s, { t: 'sc', s: p.score, sk: p.skill ? SKN[p.skill] : null, tl: g.timeLeft(), stun: p.stun > 0 ? 1 : 0 }); } }
    } else if (S.scr === 'res') { view.podiumTick(dt); view.update({ objs: [], p: [null, null], rain: -1 }, dt); }
    else if (demoG) { // menu / lobby / online: the CPU plays a calm demo in the background
      demoG.step(dt); const ev = demoG.takeEvents(); for (const e of ev) view.event(e);
      view.update({ objs: demoG.objs, p: [null, { x: demoG.p[1].x, y: demoG.p[1].y, cutting: demoG.p[1].cutting, jumbo: 0, stun: 0, show: true }], rain: -1 }, dt);
    }
    // guest: forward the mouse as P1 when no phone plays
    if (S.scr === 'hud' && S.role === 'guest' && mouseP1()) { snapT -= dt; if (snapT <= 0) { snapT = 0.033; oSend({ t: 'a', x: S.mouse.x, y: S.mouse.y, d: S.mouse.down ? 1 : 0 }); } }
    requestAnimationFrame(frame);
  }
  show('menu'); connect(); requestAnimationFrame(frame);
  window.TS = S; // for testing
})();
