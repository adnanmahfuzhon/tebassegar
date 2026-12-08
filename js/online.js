/* Tebas Segar! — online play between two places (PeerJS / WebRTC).
   Same approach as Smash Segar's online mode: BUAT ROOM (4-letter code), GABUNG (type the
   code) and CARI LAWAN (random matchmaking over fixed PeerJS slot ids, no server needed).
   The host's browser runs the game; the guest draws what the host sends. */
(function () {
  const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', MM_K = 6;
  const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  const parse = (raw) => { try { return typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return null; } };
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* cb: { msg(html, waiting), open(isHost), data(m), lost(), fail(html) } */
  // clear reasons for the failures that are not the player's internet
  const why = (t) => t === 'network' || t === 'server-error' || t === 'socket-error' ? 'Server PeerJS (jalur online) sedang tidak bisa dihubungi. Cek internet lalu coba lagi.' : '';
  window.SOnline = function (prefix, cb) {
    const OPTS = () => Object.assign({ debug: 0 }, window.SS_PEER_OPTS || {});
    let N = null, MM = null;
    const ok = () => typeof Peer !== 'undefined';
    const noPeer = () => cb.fail('Mode online butuh internet (PeerJS gagal dimuat).');
    function close() { const n = N; N = null; MM = null; if (!n) return; try { n.conn && n.conn.close(); } catch (e) {} try { n.peer && n.peer.destroy(); } catch (e) {} }
    function send(m) { try { if (N && N.conn && N.conn.open) N.conn.send(JSON.stringify(m)); } catch (e) {} }
    function lost(n) { if (N !== n) return; const live = n.live; close(); if (live) cb.lost(); else cb.fail('Koneksi dengan lawan terputus. Coba lagi.'); }
    function live(n, isHost) { if (N !== n || n.live) return; n.live = true; MM = null; cb.open(isHost); }

    function host(tries = 0) {
      if (!ok()) return noPeer();
      close(); const c = newCode(), n = { me: 0, code: c, peer: new Peer(prefix + c, OPTS()) }; N = n; cb.msg('Membuat room…', true);
      n.peer.on('open', () => { if (N === n) cb.msg('Kode room <b class="rb onlcode">' + c + '</b><br>Bagikan kode ini ke temanmu. Menunggu lawan…', true); });
      n.peer.on('connection', (conn) => {
        if (N !== n || n.conn) { try { conn.close(); } catch (e) {} return; } n.conn = conn;
        conn.on('open', () => { cb.msg('Lawan tersambung! Pertandingan dimulai…', true); setTimeout(() => { if (N === n && conn.open) live(n, true); }, 900); });
        conn.on('data', (raw) => { const m = parse(raw); if (m && N === n) cb.data(m); });
        conn.on('close', () => lost(n));
      });
      n.peer.on('error', (err) => {
        if (N !== n) return; const t = (err && err.type) || 'error';
        if (t === 'unavailable-id' && tries < 4) { close(); host(tries + 1); return; }
        if (t === 'peer-unavailable') return; close(); cb.fail(why(t) || 'Room gagal dibuat (' + esc(t) + '). Cek internet lalu coba lagi.');
      });
      n.peer.on('disconnected', () => { try { if (N === n && !n.live) n.peer.reconnect(); } catch (e) {} });
    }
    function join(code) {
      const c = String(code || '').toUpperCase().replace(/[^A-Z]/g, '');
      if (c.length !== 4) return cb.fail('Masukkan 4 huruf kode room dari temanmu.');
      if (!ok()) return noPeer();
      close(); const n = { me: 1, code: c, peer: new Peer(OPTS()) }; N = n; cb.msg('Mencari room ' + c + '…', true);
      n.peer.on('open', () => {
        if (N !== n) return; const conn = n.peer.connect(prefix + c, { reliable: true }); n.conn = conn;
        const to = setTimeout(() => { if (N === n && !conn.open) { close(); cb.fail('Room ' + c + ' tidak ditemukan. Cek lagi kodenya.'); } }, 12000);
        conn.on('open', () => { clearTimeout(to); cb.msg('Tersambung ke room <b>' + c + '</b>. Pertandingan dimulai…', true); live(n, false); });
        conn.on('data', (raw) => { const m = parse(raw); if (m && N === n) cb.data(m); });
        conn.on('close', () => lost(n));
      });
      n.peer.on('error', (err) => {
        if (N !== n) return; const t = (err && err.type) || 'error'; close();
        cb.fail(t === 'peer-unavailable' ? 'Kode room ' + c + ' tidak ditemukan. Cek lagi ya.' : (why(t) || 'Gagal tersambung (' + esc(t) + '). Cek internet lalu coba lagi.'));
      });
    }

    /* random matchmaking: try to join a waiting slot; if nobody answers, wait in a free slot, then scan again */
    const mmMsg = (t) => cb.msg('<span class="mmspin"></span>' + t, true);
    const mmFail = (h) => { close(); cb.fail(h); };
    function mmOver(r) { if (MM !== r) return true; if (performance.now() - r.t0 > 90000) { mmFail('Belum ada lawan yang sedang mencari. Coba lagi sebentar lagi, atau buat room dan bagikan kodenya.'); return true; } return false; }
    function match() { if (!ok()) return noPeer(); close(); const r = { t0: performance.now() }; MM = r; mmMsg('Mencari lawan…'); claim(r, 0); }
    /* one peer per searcher: it takes the lowest free slot id (mm-0, mm-1, ...) and at the same time
       knocks on every LOWER slot. So of two searchers the later one always connects to the earlier one
       right away: no turns of scanning and waiting that can keep missing each other. */
    function claim(r, slot) {
      if (mmOver(r)) return;
      if (slot >= MM_K) { setTimeout(() => { if (MM === r) claim(r, 0); }, 1000); return; }
      const n = { me: 0, mm: true, slot, peer: new Peer(prefix + 'mm-' + slot, OPTS()), outs: new Map() }; N = n; let tk = null;
      const matched = (conn, isHost) => {
        n.ok = true; n.me = isHost ? 0 : 1; n.conn = conn; clearTimeout(tk); clearTimeout(n.ht);
        for (const c of n.outs.values()) if (c !== conn) try { c.close(); } catch (e) {} n.outs.clear();
        if (n.inc && n.inc !== conn) try { n.inc.close(); } catch (e) {}
        n.noRe = true; try { n.peer.disconnect(); } catch (e) {} // free the slot id for others
        mmMsg('Lawan ketemu! Pertandingan dimulai…');
        if (isHost) setTimeout(() => { if (N === n && conn.open) live(n, true); }, 700); else live(n, false);
      };
      // knock on the lower slots (again every few seconds while nobody answers)
      const knock = () => {
        if (N !== n || MM !== r || n.ok) return; if (mmOver(r)) return;
        for (let i = 0; i < slot; i++) {
          const id = prefix + 'mm-' + i; if (n.outs.has(id)) continue;
          const conn = n.peer.connect(id, { reliable: true }); n.outs.set(id, conn);
          const drop = () => { if (n.outs.get(id) === conn) n.outs.delete(id); };
          setTimeout(() => { if (!n.ok && n.outs.get(id) === conn && !conn.open) { drop(); try { conn.close(); } catch (e) {} } }, 10000);
          conn.on('data', (raw) => {
            const m = parse(raw); if (!m || N !== n) return;
            if (m.e === 'mm?') { if (n.ok || n.inc || MM !== r) { try { conn.close(); } catch (e) {} return; } try { conn.send(JSON.stringify({ t: 'mm!' })); } catch (e) {} matched(conn, false); return; }
            if (n.ok && n.conn === conn) cb.data(m);
          });
          conn.on('close', () => { if (N !== n) return; if (n.ok && n.conn === conn) lost(n); else drop(); });
        }
        tk = setTimeout(knock, 3000);
      };
      n.peer.on('open', () => { if (N !== n) return; mmMsg(slot ? 'Mencari lawan…' : 'Menunggu pemain lain yang juga mencari lawan…'); knock(); });
      // someone higher knocks on us: ask, they answer, we host
      n.peer.on('connection', (conn) => {
        if (N !== n || n.ok || n.inc || MM !== r) { try { conn.close(); } catch (e) {} return; } n.inc = conn;
        const free = () => { if (n.inc === conn) n.inc = null; clearTimeout(n.ht); };
        n.ht = setTimeout(() => { if (n.inc === conn && !n.ok) { free(); try { conn.close(); } catch (e) {} } }, 10000);
        conn.on('open', () => { if (N !== n || n.inc !== conn || n.ok) return; try { conn.send(JSON.stringify({ e: 'mm?' })); } catch (e) {} });
        conn.on('data', (raw) => {
          const m = parse(raw); if (!m || N !== n) return;
          if (m.t === 'mm!') { if (n.ok || n.inc !== conn || MM !== r) return; matched(conn, true); return; }
          if (n.ok && n.conn === conn) cb.data(m);
        });
        conn.on('close', () => { if (N !== n) return; if (n.ok && n.conn === conn) lost(n); else free(); });
      });
      n.peer.on('error', (err) => {
        if (N !== n) return; const t = (err && err.type) || 'error';
        if (t === 'unavailable-id') { N = null; clearTimeout(tk); try { n.peer.destroy(); } catch (e) {} claim(r, slot + 1); return; } // taken: someone waits there, take the next one and knock on them
        if (t === 'peer-unavailable') { const msg = String((err && err.message) || ''); for (const [id, c] of n.outs) if (msg.endsWith(id) && !c.open) n.outs.delete(id); return; }
        if (n.noRe) return; mmFail(why(t) || 'Gagal mencari lawan (' + esc(t) + '). Cek internet lalu coba lagi.');
      });
      n.peer.on('disconnected', () => { try { if (N === n && !n.noRe) n.peer.reconnect(); } catch (e) {} });
    }
    return { host, join, match, close, send, get live() { return !!(N && N.live); }, get me() { return N ? N.me : -1; } };
  };
})();
