/* Tebas Segar! — 3D view (Three.js r149). Draws the juice-bar plaza, flying fruit, bubbles with
   bottles, sea urchins, the two water-blade trails and all slice effects. It only draws: the rules
   live in sim.js. World units match sim.js (objects on the plane z = ZP). */
(function () {
  const F = TSGame.FIELD, ZP = 2.4;
  const INK = 0x12233a, PCOL = [0x0a7cff, 0xff5a1f], CPUCOL = 0x1fbf5a;
  THREE.ColorManagement.legacyMode = false;

  function rnd(seed) { let s = seed; return () => ((s = Math.sin(s * 9301 + 49297) * 233280) - Math.floor(s)); }
  const R = rnd(11);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  function View(canvas) {
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = this.scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xcdeeff, 40, 120);
    const cam = this.cam = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 400);
    this.camHome();
    build(this);
    this.objs = new Map(); this.fx = []; this.trails = [mkTrail(scene, PCOL[0]), mkTrail(scene, PCOL[1])];
    this.shake = 0; this.time = 0;
  }
  View.prototype.camHome = function () { const d = F.hh / Math.tan(21 * Math.PI / 180); this.cam.position.set(0, F.cy, ZP + d); this.cam.lookAt(0, F.cy, 0); this.cam.fov = 42; this.cam.updateProjectionMatrix(); };
  View.prototype.resize = function (w, h) { this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); };
  View.prototype.setCpu = function (on) { this.trails[1].setColor(on ? CPUCOL : PCOL[1]); };

  /* ---------- shared helpers ---------- */
  function tex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t; }
  const grad = (() => { const d = new Uint8Array([120, 120, 120, 255, 195, 195, 195, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
  const TM = {};
  function toon(color, rim = 0.3, extra = {}) {
    const key = color + '|' + rim + '|' + JSON.stringify(extra); if (TM[key]) return TM[key];
    const m = new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: grad }, extra));
    if (rim) m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\nfloat rimF=1.0-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.0,1.0);gl_FragColor.rgb+=pow(rimF,2.6)*' + rim.toFixed(2) + ';'); };
    return (TM[key] = m);
  }
  const gloss = (c, o = {}) => new THREE.MeshPhongMaterial(Object.assign({ color: c, shininess: 120, specular: 0xffffff }, o));
  const olC = {};
  function ol(mesh, t = 0.03) { const k = t.toFixed(3); if (!olC[k]) olC[k] = new THREE.ShaderMaterial({ uniforms: { t: { value: t } }, vertexShader: 'uniform float t;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*t,1.0);}', fragmentShader: 'void main(){gl_FragColor=vec4(0.0706,0.1373,0.2275,1.0);}', side: THREE.BackSide }); mesh.add(new THREE.Mesh(mesh.geometry, olC[k])); mesh.castShadow = true; return mesh; }
  const basic = (c, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o));
  const dropT = tex(64, 64, (c) => { const gr = c.createRadialGradient(26, 24, 2, 32, 32, 30); gr.addColorStop(0, '#fff'); gr.addColorStop(0.6, 'rgba(200,240,255,.9)'); gr.addColorStop(1, 'rgba(150,220,255,0)'); c.fillStyle = gr; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill(); });
  const splT = tex(128, 128, (c) => { c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.283, r = 40 + ((i * 37) % 7) * 4; c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } c.fill(); });
  const ringT = tex(256, 256, (c) => { const gr = c.createRadialGradient(128, 128, 90, 128, 128, 126); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, 'rgba(190,235,255,.45)'); gr.addColorStop(0.92, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.ellipse(84, 70, 30, 14, -0.7, 0, 7); c.fill(); c.beginPath(); c.arc(62, 104, 7, 0, 7); c.fill(); });
  const burstT = tex(128, 128, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 8; c.beginPath(); c.arc(64, 64, 54, 0, 7); c.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; c.beginPath(); c.moveTo(64 + Math.cos(a) * 30, 64 + Math.sin(a) * 30); c.lineTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); c.stroke(); } });

  /* ---------- the plaza ---------- */
  function build(v) {
    const scene = v.scene;
    scene.background = tex(4, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2b9bff'); gr.addColorStop(0.6, '#8fd2ff'); gr.addColorStop(1, '#e2f6ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9ccf7a, 1.0));
    const sun = new THREE.DirectionalLight(0xfff6e8, 1.4); sun.position.set(-12, 30, 22); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 }); sun.shadow.bias = -0.0006; scene.add(sun);
    const tile = tex(512, 512, (c, w, h) => { c.fillStyle = '#e9cfa4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9a675'; c.lineWidth = 6; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 128, 0); c.lineTo(i * 128, h); c.stroke(); c.beginPath(); c.moveTo(0, i * 128); c.lineTo(w, i * 128); c.stroke(); } c.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 16; i++) c.fillRect((i % 4) * 128 + 10, Math.floor(i / 4) * 128 + 10, 40, 8); }, true); tile.repeat.set(14, 8);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 46), new THREE.MeshLambertMaterial({ map: tile })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -6); floor.receiveShadow = true; scene.add(floor);
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(300, 120), new THREE.MeshLambertMaterial({ color: 0x6fcf5a })); grass.rotation.x = -Math.PI / 2; grass.position.set(0, -0.02, -80); scene.add(grass);
    for (const [x, z, r, c] of [[-40, -60, 26, 0x5fc24c], [-8, -70, 30, 0x7ad36a], [30, -62, 28, 0x5fc24c], [60, -75, 30, 0x7ad36a]]) { const h = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), toon(c, 0.1)); h.position.set(x, -r * 0.55, z); scene.add(h); }
    // fountain
    const wtex = tex(256, 256, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, '#bff0ff'); gr.addColorStop(1, '#2aa8f0'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 5; for (let i = 1; i < 5; i++) { c.beginPath(); c.arc(w / 2, h / 2, i * 28, 0, 7); c.stroke(); } });
    const basin = ol(new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.4, 1.0, 48), toon(0x7fd0ff, 0.3)), 0.03); basin.position.set(0, 0.5, -3.5); scene.add(basin);
    const rim = ol(new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.26, 12, 48), toon(0xffffff, 0.3)), 0.02); rim.rotation.x = Math.PI / 2; rim.position.set(0, 1.02, -3.5); scene.add(rim);
    const water = new THREE.Mesh(new THREE.CircleGeometry(3.9, 48), new THREE.MeshPhongMaterial({ map: wtex, shininess: 150, specular: 0xffffff })); water.rotation.x = -Math.PI / 2; water.position.set(0, 0.98, -3.5); scene.add(water);
    const jetM = new THREE.MeshPhongMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.8, shininess: 150, specular: 0xffffff });
    const ped = ol(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 1.6, 24), toon(0xffffff, 0.3)), 0.03); ped.position.set(0, 1.6, -3.5); scene.add(ped);
    const bowl = ol(new THREE.Mesh(new THREE.CylinderGeometry(1.7, 0.7, 0.6, 32), toon(0xffffff, 0.3)), 0.03); bowl.position.set(0, 2.5, -3.5); scene.add(bowl);
    const bw = new THREE.Mesh(new THREE.CircleGeometry(1.55, 32), new THREE.MeshPhongMaterial({ map: wtex, shininess: 150, specular: 0xffffff })); bw.rotation.x = -Math.PI / 2; bw.position.set(0, 2.81, -3.5); scene.add(bw);
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; const d = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.4, 8), jetM); d.position.set(Math.cos(a) * 1.7, 2.1, -3.5 + Math.sin(a) * 1.7); scene.add(d); }
    const jet = new THREE.Group(); jet.position.set(0, 2.7, -3.5); scene.add(jet);
    const jc = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, 1, 16, 1, true), jetM); jc.position.y = 0.5; jet.add(jc);
    const jt = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 10), jetM); jt.position.y = 1; jet.add(jt);
    v.jet = jet; v.jetTop = jt; v.jetCol = jc; v.jetH = 2.2;
    const spr = v.spray = [];
    for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dropT, transparent: true, depthWrite: false })); s.userData = { a: R() * 6.28, r: R() * 2.6, ph: R(), sp: 0.5 + R() }; s.scale.setScalar(0.15 + R() * 0.25); scene.add(s); spr.push(s); }
    // trees
    function tree(x, z, s, fc) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s);
      const tr = ol(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 3.2, 12), toon(0x9a6235, 0.2)), 0.04); tr.position.y = 1.6; g.add(tr);
      for (const [dx, dy, r] of [[0, 4.2, 2], [-1.4, 3.5, 1.4], [1.4, 3.6, 1.5], [0, 5.4, 1.4]]) { const b = ol(new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), toon(0x3fae4a, 0.25)), 0.04); b.position.set(dx, dy, 0); g.add(b); }
      for (let i = 0; i < 7; i++) { const a = i * 0.9, f = ol(new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), gloss(fc)), 0.04); f.position.set(Math.cos(a) * 1.6, 3.8 + Math.sin(i * 1.7) * 1.1, 1.2 + Math.sin(a) * 0.5); g.add(f); }
      scene.add(g);
    }
    tree(-15, -12, 1.1, 0xff9a1f); tree(-9.5, -16, 0.9, 0xff3b4a); tree(9.5, -16, 0.9, 0xffc21f); tree(15, -12, 1.1, 0xff3b4a); tree(-22, -20, 1.2, 0xff9a1f); tree(22, -20, 1.2, 0xff9a1f); tree(-4, -24, 1, 0x8a3fd6); tree(4.5, -25, 1, 0xff9a1f);
    // juice stalls
    function stall(x, z, col, ry) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
      const ct = ol(new THREE.Mesh(new THREE.BoxGeometry(5, 2, 1.6), toon(0xffffff, 0.2)), 0.03); ct.position.y = 1; g.add(ct);
      const fr = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.1), new THREE.MeshBasicMaterial({ map: tex(512, 128, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = 'italic 800 78px Rubik, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('JUS SEGAR', w / 2, h / 2 + 4); }) })); fr.position.set(0, 1.1, 0.81); g.add(fr);
      for (const s of [-1, 1]) { const p = ol(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4, 8), toon(0xffffff, 0.2)), 0.03); p.position.set(s * 2.3, 2.6, 0.6); g.add(p); }
      const aw = tex(512, 64, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fff' : col; c.fillRect(i * 64, 0, 64, h); } });
      const a = ol(new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.25, 2.4), new THREE.MeshLambertMaterial({ map: aw })), 0.03); a.position.set(0, 4.6, 0.3); a.rotation.x = 0.18; g.add(a);
      for (let i = 0; i < 7; i++) { const sc = new THREE.Mesh(new THREE.CircleGeometry(0.24, 20, 0, Math.PI), basic(i % 2 ? 0xffffff : new THREE.Color(col).getHex())); sc.rotation.z = Math.PI; sc.position.set(-2.4 + i * 0.8, 4.42, 1.52); g.add(sc); }
      for (let i = 0; i < 4; i++) { const gl = ol(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.6, 14), gloss([0xff9a1f, 0xff3b5c, 0x9be04a, 0xb25cff][i], { transparent: true, opacity: 0.92 })), 0.03); gl.position.set(-1.6 + i * 1.05, 2.32, 0.2); g.add(gl); }
      scene.add(g);
    }
    stall(-13, -5, '#ff5a8a', 0.35); stall(13, -5, '#0a7cff', -0.35);
    function bunting(x0, x1, y, z, sag) {
      const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(V(x0 + (x1 - x0) * t, y - Math.sin(t * Math.PI) * sag, z)); }
      const cv = new THREE.CatmullRomCurve3(pts); scene.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 40, 0.03, 6), basic(INK)));
      const cols = [0xff4f9a, 0xffd23f, 0x0a7cff, 0x1fbf5a, 0xff9a1f]; for (let i = 1; i < 24; i++) { const p = cv.getPoint(i / 24); const f = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.7, 3), toon(cols[i % 5], 0.2)); f.rotation.z = Math.PI; f.position.set(p.x, p.y - 0.38, p.z); scene.add(f); }
    }
    for (const s of [-1, 1]) { const p = ol(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 9, 10), toon(0xffffff, 0.2)), 0.03); p.position.set(s * 18, 4.5, -9); scene.add(p); }
    bunting(-18, 18, 8.8, -9, 1.8);
    function cloud(x, y, z, s) { const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); for (const [dx, dy, r] of [[0, 0, 1.6], [1.7, -0.3, 1.2], [-1.7, -0.3, 1.2], [0.8, 0.8, 1.1]]) { const b = ol(new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), toon(0xffffff, 0.15)), 0.05); b.position.set(dx, dy, 0); g.add(b); } scene.add(g); return g; }
    v.clouds = [cloud(-20, 20, -40, 2.2), cloud(6, 24, -50, 2.6), cloud(30, 17, -38, 2)];
    v.cursors = [0, 1].map((i) => { const g = new THREE.Group(); const r = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.34, 28), basic(PCOL[i], { depthTest: false, transparent: true })); r.renderOrder = 20; g.add(r); const d = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), basic(0xffffff, { depthTest: false, transparent: true, opacity: 0.85 })); d.renderOrder = 19; g.add(d); g.position.z = ZP + 0.6; g.visible = false; scene.add(g); return g; });
  }

  /* ---------- fruit, halves, bubbles, urchins ---------- */
  const FC = { jeruk: 0xff9a1f, semangka: 0x2e9a3b, apel: 0xff3b4a, stroberi: 0xff3b5c, anggur: 0x8a3fd6 };
  const JC = { jeruk: 0xffa51f, semangka: 0xff4060, apel: 0xfff0a0, stroberi: 0xff3b5c, anggur: 0xa64dff };
  let FL = null, KIND = {}, HALF = {};
  function flesh() {
    if (FL) return FL;
    FL = {
      jeruk: tex(256, 256, (c) => { c.fillStyle = '#ff9a1f'; c.beginPath(); c.arc(128, 128, 128, 0, 7); c.fill(); c.fillStyle = '#fff3d6'; c.beginPath(); c.arc(128, 128, 112, 0, 7); c.fill(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; c.fillStyle = '#ffb43a'; c.beginPath(); c.moveTo(128, 128); c.arc(128, 128, 102, a + 0.05, a + 0.58); c.closePath(); c.fill(); } c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 12, 0, 7); c.fill(); }),
      semangka: tex(256, 256, (c) => { c.fillStyle = '#2e9a3b'; c.beginPath(); c.arc(128, 128, 128, 0, 7); c.fill(); c.fillStyle = '#e9ffd8'; c.beginPath(); c.arc(128, 128, 114, 0, 7); c.fill(); c.fillStyle = '#ff4060'; c.beginPath(); c.arc(128, 128, 102, 0, 7); c.fill(); c.fillStyle = '#ff7088'; c.beginPath(); c.arc(118, 118, 60, 0, 7); c.fill(); c.fillStyle = '#1b1b1b'; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, r = 50 + (i % 3) * 14; c.beginPath(); c.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 5, 9, a, 0, 7); c.fill(); } }),
      apel: tex(256, 256, (c) => { c.fillStyle = '#e8263f'; c.beginPath(); c.arc(128, 128, 128, 0, 7); c.fill(); c.fillStyle = '#fff6d0'; c.beginPath(); c.arc(128, 128, 116, 0, 7); c.fill(); c.fillStyle = '#6b3a1a'; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 - 1.57; c.beginPath(); c.ellipse(128 + Math.cos(a) * 26, 128 + Math.sin(a) * 26, 5, 10, a + 1.57, 0, 7); c.fill(); } }),
      stroberi: tex(256, 256, (c) => { c.fillStyle = '#e8263f'; c.beginPath(); c.arc(128, 128, 128, 0, 7); c.fill(); const gr = c.createRadialGradient(128, 128, 10, 128, 128, 116); gr.addColorStop(0, '#fff0f2'); gr.addColorStop(0.5, '#ff9aa8'); gr.addColorStop(1, '#ff3b5c'); c.fillStyle = gr; c.beginPath(); c.arc(128, 128, 116, 0, 7); c.fill(); }),
      anggur: tex(256, 256, (c) => { c.fillStyle = '#7b3fd6'; c.beginPath(); c.arc(128, 128, 128, 0, 7); c.fill(); const gr = c.createRadialGradient(128, 128, 10, 128, 128, 116); gr.addColorStop(0, '#f2fff0'); gr.addColorStop(1, '#b6e889'); c.fillStyle = gr; c.beginPath(); c.arc(128, 128, 116, 0, 7); c.fill(); })
    };
    return FL;
  }
  const leafM = () => toon(0x3fae4a, 0.25);
  function fruitBody(k, r) {
    const g = new THREE.Group();
    if (k === 'anggur') {
      const m = gloss(0x8a3fd6), geo = new THREE.SphereGeometry(r * 0.36, 16, 12);
      [[0, 0, 0], [0.5, 0.05, 0], [-0.5, 0.05, 0], [0.25, -0.45, 0.1], [-0.25, -0.45, 0.1], [0, -0.85, 0.05], [0, 0.45, 0.1], [0.5, 0.5, -0.1], [-0.5, 0.5, -0.1]].forEach((a) => { const b = ol(new THREE.Mesh(geo, m), 0.025); b.position.set(a[0] * r, a[1] * r, a[2] * r); g.add(b); });
      const st = ol(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, r * 0.5, 6), toon(0x6b3a1a)), 0.02); st.position.y = r * 0.9; g.add(st); return g;
    }
    let m = gloss(FC[k]);
    if (k === 'semangka') m = new THREE.MeshPhongMaterial({ shininess: 90, specular: 0xffffff, map: tex(256, 128, (c, w, h) => { c.fillStyle = '#3fae4a'; c.fillRect(0, 0, w, h); c.fillStyle = '#1e6b2a'; for (let i = 0; i < 10; i++) { c.beginPath(); c.moveTo(i * 25.6, 0); for (let y = 0; y <= h; y += 8) c.lineTo(i * 25.6 + Math.sin(y * 0.2 + i) * 5, y); c.lineTo(i * 25.6 + 10, h); for (let y = h; y >= 0; y -= 8) c.lineTo(i * 25.6 + 10 + Math.sin(y * 0.2 + i) * 5, y); c.fill(); } }) });
    const b = ol(new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), m), 0.03); g.add(b);
    if (k === 'semangka') b.scale.set(1.22, 1, 1);
    if (k === 'apel') b.scale.set(1, 0.92, 1);
    if (k === 'stroberi') {
      b.scale.set(0.9, 1.05, 0.9); const t = ol(new THREE.Mesh(new THREE.ConeGeometry(r * 0.88, r * 1.1, 24), m), 0.03); t.rotation.x = Math.PI; t.position.y = -r * 0.6; g.add(t);
      const sg = new THREE.SphereGeometry(r * 0.05, 6, 4), sm = basic(0xffe98a);
      for (let i = 0; i < 18; i++) { const a = i * 2.4, y = -0.6 + ((i * 7) % 10) / 10 * 1.2; const s = new THREE.Mesh(sg, sm); const rr = r * (y > 0 ? 0.92 * Math.cos(y * 0.9) : 0.85 * (1 + y * 0.55)); s.position.set(Math.cos(a) * rr, y * r, Math.sin(a) * rr); g.add(s); }
      for (let i = 0; i < 6; i++) { const l = ol(new THREE.Mesh(new THREE.ConeGeometry(r * 0.14, r * 0.6, 6), leafM()), 0.03); const a = i / 6 * 6.28; l.position.set(Math.cos(a) * r * 0.3, r * 1.02, Math.sin(a) * r * 0.3); l.rotation.set(Math.sin(a) * 1.3, 0, -Math.cos(a) * 1.3); g.add(l); }
    } else {
      const st = ol(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, r * 0.4, 6), toon(0x6b3a1a)), 0.02); st.position.y = r * 1.02; g.add(st);
      const lf = ol(new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), leafM()), 0.02); lf.scale.set(r * 0.34, r * 0.07, r * 0.16); lf.position.set(r * 0.25, r * 1.1, 0); lf.rotation.z = -0.4; g.add(lf);
    }
    return g;
  }
  function halfBody(k, r) {
    flesh(); const g = new THREE.Group();
    const m = k === 'semangka' ? new THREE.MeshPhongMaterial({ color: 0x3fae4a, shininess: 90, specular: 0xffffff }) : gloss(FC[k]);
    g.add(ol(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m), 0.03));
    const cap = new THREE.Mesh(new THREE.CircleGeometry(r * 1.001, 32), new THREE.MeshBasicMaterial({ map: FL[k], side: THREE.DoubleSide })); cap.rotation.x = Math.PI / 2; g.add(cap);
    if (k === 'semangka') g.scale.set(1.22, 1, 1);
    return g;
  }
  function bottleMesh(pink) {
    const g = new THREE.Group();
    const prof = [[0, 0], [0.62, 0], [0.7, 0.15], [0.7, 1.5], [0.6, 1.75], [0.32, 2.05], [0.28, 2.3], [0, 2.3]].map((a) => new THREE.Vector2(a[0], a[1]));
    g.add(ol(new THREE.Mesh(new THREE.LatheGeometry(prof, 24), new THREE.MeshPhongMaterial({ color: pink ? 0xffc3d8 : 0xd8f3ff, transparent: true, opacity: 0.9, shininess: 150, specular: 0xffffff })), 0.04));
    const wt = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.1, 20), gloss(pink ? 0xff5a8a : 0x29b6f6, { transparent: true, opacity: 0.9 })); wt.position.y = 0.65; g.add(wt);
    const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.715, 0.715, 0.6, 24, 1, true), new THREE.MeshPhongMaterial({ shininess: 80, map: tex(512, 128, (c, w, h) => { c.fillStyle = pink ? '#ff4f9a' : '#0a7cff'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = 'italic 800 66px Rubik, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(pink ? 'RASA ★' : 'SEGAR', w / 2, h / 2 + 4); }) })); lb.position.y = 1.0; lb.rotation.y = Math.PI; g.add(lb);
    const cap = ol(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.3, 18), toon(pink ? 0xff2f86 : 0x0a7cff, 0.4)), 0.04); cap.position.y = 2.42; g.add(cap);
    g.children.forEach((c) => (c.position.y -= 1.2)); return g;
  }
  function bubbleBody(pink) {
    const g = new THREE.Group(); const b = bottleMesh(pink); b.scale.setScalar(0.62); b.rotation.z = 0.25; b.name = 'bottle'; g.add(b);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(1.25, 28, 18), new THREE.MeshPhongMaterial({ color: pink ? 0xffd6ea : 0xdff6ff, transparent: true, opacity: 0.22, shininess: 200, specular: 0xffffff, depthWrite: false })));
    const rg = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringT, transparent: true, depthWrite: false })); rg.scale.setScalar(2.75); g.add(rg);
    if (pink) { const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: dropT, color: 0xff7ab8, transparent: true, opacity: 0.6, depthWrite: false })); gl.scale.setScalar(4); gl.position.z = -0.8; g.add(gl); }
    return g;
  }
  function urchinBody(r) {
    const g = new THREE.Group(); g.add(ol(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), toon(0x6a2fa0, 0.35)), 0.04));
    const spM = toon(0x4a1f78, 0.2), cg = new THREE.ConeGeometry(r * 0.16, r * 0.9, 6); const n = 40;
    for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, rr = Math.sqrt(1 - y * y), a = i * 2.39996; const d = V(Math.cos(a) * rr, y, Math.sin(a) * rr); const c = ol(new THREE.Mesh(cg, spM), 0.02); c.position.copy(d).multiplyScalar(r * 1.25); c.quaternion.setFromUnitVectors(V(0, 1, 0), d); g.add(c); }
    const face = new THREE.Group(); face.name = 'face'; g.add(face);
    for (const s of [-1, 1]) { const e = ol(new THREE.Mesh(new THREE.SphereGeometry(r * 0.2, 12, 10), basic(0xffffff)), 0.1); e.position.set(s * r * 0.3, r * 0.12, r * 0.9); face.add(e); const pu = new THREE.Mesh(new THREE.SphereGeometry(r * 0.1, 8, 6), basic(INK)); pu.position.set(s * r * 0.27, r * 0.08, r * 1.06); face.add(pu); const br = new THREE.Mesh(new THREE.BoxGeometry(r * 0.34, r * 0.07, r * 0.05), basic(INK)); br.position.set(s * r * 0.3, r * 0.4, r * 0.98); br.rotation.z = s * 0.45; face.add(br); }
    const m = new THREE.Mesh(new THREE.TorusGeometry(r * 0.14, r * 0.035, 6, 12, Math.PI), basic(INK)); m.position.set(0, -r * 0.25, r * 0.97); face.add(m);
    return g;
  }
  function proto(k) {
    if (KIND[k]) return KIND[k];
    const r = TSGame.RAD[k];
    return (KIND[k] = k === 'botol' ? bubbleBody(false) : k === 'rasa' ? bubbleBody(true) : k === 'landak' ? urchinBody(r) : fruitBody(k, r));
  }
  View.prototype.warm = function () { for (const k of TSGame.KC) proto(k); for (const k of TSGame.FRUITS) halfProto(k); };
  function halfProto(k) { return HALF[k] || (HALF[k] = halfBody(k, TSGame.RAD[k])); }

  /* ---------- water-blade trail ---------- */
  function mkTrail(scene, col) {
    const N = 32, layers = [];
    const mk = (w, c, op, ro) => {
      const pos = new Float32Array((N + 1) * 2 * 3), idx = [];
      for (let i = 0; i < N; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
      const m = new THREE.Mesh(geo, basic(c, { transparent: true, opacity: op, depthTest: false, side: THREE.DoubleSide })); m.renderOrder = ro; m.frustumCulled = false; m.visible = false; scene.add(m);
      layers.push({ m, w, pos });
    };
    mk(2.6, col, 0.22, 10); mk(1.5, col, 0.5, 11); mk(1, col, 1, 12); mk(0.4, 0xffffff, 1, 13);
    const tip = new THREE.Sprite(new THREE.SpriteMaterial({ map: dropT, color: col, transparent: true, depthTest: false })); tip.renderOrder = 14; tip.visible = false; scene.add(tip);
    const pts = [];
    return {
      pts, layers, tip,
      setColor(c) { for (let i = 0; i < 3; i++) layers[i].m.material.color.setHex(c); tip.material.color.setHex(c); },
      push(x, y, t, on) { if (on) pts.push({ x, y, t }); while (pts.length && t - pts[0].t > 0.16) pts.shift(); if (pts.length > 60) pts.shift(); },
      draw(width) {
        const n = pts.length; const vis = n >= 2;
        for (const L of layers) L.m.visible = vis; tip.visible = vis; if (!vis) return;
        // resample the recent points into N+1 samples along the stroke
        const P = []; for (let i = 0; i <= N; i++) { const f = i / N * (n - 1), a = Math.floor(f), b = Math.min(n - 1, a + 1), u = f - a; P.push([pts[a].x + (pts[b].x - pts[a].x) * u, pts[a].y + (pts[b].y - pts[a].y) * u]); }
        for (const L of layers) {
          const w = width * L.w; const pos = L.pos;
          for (let i = 0; i <= N; i++) {
            const p = P[i], q = P[Math.min(N, i + 1)], o = P[Math.max(0, i - 1)];
            let dx = q[0] - o[0], dy = q[1] - o[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
            const ww = w * Math.pow(i / N, 0.7);
            pos[i * 6] = p[0] - dy * ww; pos[i * 6 + 1] = p[1] + dx * ww; pos[i * 6 + 2] = ZP + 0.5;
            pos[i * 6 + 3] = p[0] + dy * ww; pos[i * 6 + 4] = p[1] - dx * ww; pos[i * 6 + 5] = ZP + 0.5;
          }
          L.m.geometry.attributes.position.needsUpdate = true; L.m.geometry.computeBoundingSphere();
        }
        tip.position.set(P[N][0], P[N][1], ZP + 0.55); tip.scale.setScalar(width * 4.5);
      }
    };
  }

  /* ---------- per frame ---------- */
  /* st: { objs:[{id,k,x,y,rot}], p:[{x,y,cutting,jumbo,stun,show}], t, slow } */
  View.prototype.update = function (st, dt) {
    this.time += dt; const T = this.time;
    // objects
    const seen = new Set();
    for (const o of st.objs) {
      seen.add(o.id); let m = this.objs.get(o.id);
      if (!m) { m = proto(o.k).clone(); m.userData.k = o.k; this.scene.add(m); this.objs.set(o.id, m); }
      m.position.set(o.x, o.y, ZP);
      if (o.k === 'botol' || o.k === 'rasa') { m.rotation.set(0, 0, Math.sin(T * 2 + o.id) * 0.12); const b = m.getObjectByName('bottle'); if (b) b.rotation.y = o.rot; }
      else if (o.k === 'landak') { m.rotation.set(0, Math.sin(o.rot) * 0.4, o.rot * 0.3); }
      else m.rotation.set(o.rot * 0.6, o.rot, o.rot * 0.3);
    }
    for (const [id, m] of this.objs) if (!seen.has(id)) { this.scene.remove(m); this.objs.delete(id); }
    // blades
    for (let i = 0; i < 2; i++) {
      const p = st.p[i], tr = this.trails[i], cur = this.cursors[i];
      if (!p || !p.show) { cur.visible = false; tr.pts.length = 0; tr.draw(0); continue; }
      tr.push(p.x, p.y, T, p.cutting); tr.draw(p.jumbo > 0 ? 0.7 : 0.32);
      cur.visible = true; cur.position.set(p.x, p.y, ZP + 0.6); cur.scale.setScalar(p.stun > 0 ? 0.8 + Math.sin(T * 30) * 0.15 : p.jumbo > 0 ? 1.8 : 1);
      cur.children[0].material.color.setHex(p.stun > 0 ? 0x8a3fd6 : (i === 1 && this.cpuOn ? CPUCOL : PCOL[i]));
    }
    // fountain + spray
    const jh = st.rain >= 0 ? 4.6 : 2.2 + Math.sin(T * 2.4) * 0.25; this.jetH += (jh - this.jetH) * Math.min(1, dt * 4);
    this.jetCol.scale.y = this.jetH; this.jetCol.position.y = this.jetH / 2; this.jetTop.position.y = this.jetH;
    for (const s of this.spray) { const u = s.userData, f = (T * u.sp + u.ph) % 1; s.position.set(Math.cos(u.a) * u.r * f, 1.2 + this.jetH * 0.9 * Math.sin(f * Math.PI), -3.5 + Math.sin(u.a) * u.r * 0.6 * f); }
    for (let i = 0; i < this.clouds.length; i++) this.clouds[i].position.x += Math.sin(T * 0.05 + i) * 0.004;
    // effects
    const g = -11 * (st.slow ? 0.45 : 1);
    for (const f of this.fx) {
      f.life -= dt; const o = f.o;
      if (f.kind === 'half') { f.vy += g * dt; o.position.x += f.vx * dt; o.position.y += f.vy * dt; o.rotateOnWorldAxis(f.axis, f.spin * dt); }
      else if (f.kind === 'drop') { f.vy += g * 0.8 * dt; o.position.x += f.vx * dt; o.position.y += f.vy * dt; o.material.opacity = Math.max(0, f.life / f.max); }
      else if (f.kind === 'splat') { o.material.opacity = Math.max(0, f.life / f.max) * 0.6; o.scale.setScalar(f.s * (1 + (1 - f.life / f.max) * 0.3)); }
      else if (f.kind === 'ring') { const u = 1 - f.life / f.max; o.scale.setScalar(f.s * (0.6 + u * 1.6)); o.material.opacity = 1 - u; }
      else if (f.kind === 'fly') { const u = Math.min(1, 1 - f.life / f.max); o.position.x = f.x0 + (f.x1 - f.x0) * u; o.position.y = f.y0 + (f.y1 - f.y0) * u + Math.sin(u * Math.PI) * 2.5; o.scale.setScalar(0.62 * (1 - u * 0.7)); o.rotation.z += dt * 8; }
      if (f.life <= 0 || o.position.y < -5) { this.scene.remove(o); f.dead = true; }
    }
    this.fx = this.fx.filter((f) => !f.dead);
    // camera shake
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt); const a = this.shake * 0.35; this.cam.position.x = (Math.random() - 0.5) * a; } else if (!this.podiumOn) this.cam.position.x = 0;
    this.renderer.render(this.scene, this.cam);
  };

  View.prototype.add = function (kind, o, extra) { this.scene.add(o); const f = Object.assign({ kind, o, life: 1, max: 1 }, extra); f.max = f.life; this.fx.push(f); return f; };
  View.prototype.juice = function (x, y, col, r) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: splT, color: col, transparent: true, opacity: 0.55, depthWrite: false })); sp.position.set(x, y, ZP - 0.6); sp.scale.setScalar(r * 3.4); this.add('splat', sp, { life: 0.7, s: r * 3.4 });
    for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28, s = 4 + Math.random() * 7; const d = new THREE.Sprite(new THREE.SpriteMaterial({ map: dropT, color: col, transparent: true, depthWrite: false })); d.position.set(x, y, ZP + 0.2); d.scale.setScalar(r * (0.18 + Math.random() * 0.25)); this.add('drop', d, { life: 0.5 + Math.random() * 0.4, vx: Math.cos(a) * s, vy: Math.sin(a) * s }); }
  };
  View.prototype.event = function (e) {
    if (e.e === 'cut') {
      const r = TSGame.RAD[e.k], hk = e.k; const n = [-Math.sin(e.ang), Math.cos(e.ang)];
      for (const s of [1, -1]) {
        const h = halfProto(hk).clone(); h.position.set(e.x + n[0] * s * 0.15, e.y + n[1] * s * 0.15, ZP);
        const dir = V(n[0] * s, n[1] * s, -0.9).normalize(); h.quaternion.setFromUnitVectors(V(0, 1, 0), dir); h.rotateY(s * 0.3);
        this.add('half', h, { life: 2.2, vx: (e.vx || 0) * 0.5 + n[0] * s * 3, vy: Math.max(e.vy || 0, 2) * 0.5 + n[1] * s * 3 + 2, axis: V(0, 0, 1), spin: s * (2 + Math.random() * 3) });
      }
      this.juice(e.x, e.y, JC[e.k], r);
    }
    if (e.e === 'pop') {
      const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: burstT, color: e.k === 'rasa' ? 0xff7ab8 : 0xbff0ff, transparent: true, depthTest: false })); ring.renderOrder = 15; ring.position.set(e.x, e.y, ZP + 0.3); this.add('ring', ring, { life: 0.45, s: 3 });
      const b = bottleMesh(e.k === 'rasa'); b.position.set(e.x, e.y, ZP + 0.4); this.add('fly', b, { life: 0.8, x0: e.x, y0: e.y, x1: e.by ? 10.5 : -10.5, y1: 11 });
      this.juice(e.x, e.y, 0xbff0ff, 0.8);
    }
    if (e.e === 'hit') { this.shake = 0.35; const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: burstT, color: 0xb07be6, transparent: true, depthTest: false })); ring.renderOrder = 15; ring.position.set(e.x, e.y, ZP + 0.3); this.add('ring', ring, { life: 0.5, s: 3.5 }); this.juice(e.x, e.y, 0x8a3fd6, 0.7); }
  };
  View.prototype.clear = function () { for (const f of this.fx) this.scene.remove(f.o); this.fx = []; for (const [, m] of this.objs) this.scene.remove(m); this.objs.clear(); for (const t of this.trails) { t.pts.length = 0; t.draw(0); } };

  /* ---------- podium (results) ---------- */
  function faceOn(g, pos, sc, sad) {
    const f = new THREE.Group(); f.position.copy(pos); f.scale.setScalar(sc); g.add(f);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), basic(0xffffff)); e.scale.set(0.085, 0.11, 0.05); e.position.set(s * 0.13, 0.06, 0); ol(e, 0.25); f.add(e);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), basic(INK)); p.position.set(s * 0.12, 0.05, 0.04); f.add(p);
      const ck = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), basic(0xff7aa2, { transparent: true, opacity: 0.75 })); ck.scale.set(0.06, 0.035, 0.02); ck.position.set(s * 0.24, -0.08, -0.01); f.add(ck);
      if (sad) { const br = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.026, 0.02), basic(INK)); br.position.set(s * 0.13, 0.2, 0.01); br.rotation.z = -s * 0.42; f.add(br); }
    }
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 14, Math.PI), basic(INK)); m.rotation.z = sad ? 0 : Math.PI; m.position.set(0, sad ? -0.14 : -0.1, 0.01); f.add(m);
  }
  function mascot(color, o = {}) {
    const root = new THREE.Group(), g = new THREE.Group(); root.add(g);
    const body = ol(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), toon(color, 0.42)), 0.064); body.scale.set(0.56, 0.52, 0.56); body.position.y = 0.55; g.add(body);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), basic(0xffffff, { transparent: true, opacity: 0.85 })); gl.scale.set(0.07, 0.14, 0.04); gl.position.set(-0.32, 0.78, 0.36); gl.rotation.set(0, -0.7, 0.5); g.add(gl);
    const curl = ol(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.05, 10, 20, Math.PI * 1.5), toon(color, 0.4)), 0.02); curl.position.set(0.02, 1.12, 0); curl.rotation.z = 0.6; g.add(curl);
    const hb = ol(new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.055, 10, 36), toon(0xffffff, 0.3)), 0.015); hb.rotation.x = Math.PI / 2; hb.position.y = 0.82; g.add(hb);
    faceOn(g, V(0, 0.58, 0.5), 1, o.sad);
    const footM = toon(new THREE.Color(color).multiplyScalar(0.78).getHex(), 0.2); for (const s of [-1, 1]) { const f = ol(new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), footM), 0.25); f.scale.set(0.15, 0.08, 0.21); f.position.set(s * 0.18, 0.05, 0.06); root.add(f); }
    const sw = new THREE.Group(); const hd = ol(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.32, 10), toon(INK, 0.2)), 0.015); sw.add(hd);
    const gd = ol(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.1), toon(0xffd23f, 0.3)), 0.015); gd.position.y = 0.18; sw.add(gd);
    const bl = ol(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.09, 1.1, 12), gloss(new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.55).getHex(), { transparent: true, opacity: 0.92 })), 0.012); bl.position.y = 0.78; sw.add(bl);
    const hand = ol(new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), toon(0xffffff, 0.3)), 0.025); sw.add(hand);
    sw.position.set(o.left ? -0.58 : 0.58, 0.62, 0.18); sw.rotation.z = (o.left ? 1 : -1) * (o.up ? 0.3 : 0.9); root.add(sw);
    return root;
  }
  View.prototype.podium = function (show, res) {
    if (this.pod) { this.scene.remove(this.pod); this.pod = null; }
    this.podiumOn = !!show;
    if (!show) { this.camHome(); return; }
    const g = new THREE.Group(); g.position.set(-3.2, 0, 4); g.scale.setScalar(1.6); this.scene.add(g); this.pod = g;
    const tie = res.win < 0, w = tie ? 0 : res.win, l = 1 - w;
    const col = (i) => (i === 1 && res.cpu ? CPUCOL : PCOL[i]);
    const WX = -0.9, LX = 1.4, WH = 1.3, LH = tie ? 1.3 : 0.75, Y0 = 0.46;
    const stage = ol(new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.85, 0.28, 56), toon(0x0a7cff, 0.35)), 0.025); stage.position.set(0, 0.28, 0); g.add(stage);
    const stTop = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.35, 0.04, 56), toon(0xd8f3ff, 0.2)); stTop.position.set(0, 0.44, 0); g.add(stTop);
    for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2, b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), basic(i % 2 ? 0xffe14d : 0xffffff)); b.position.set(Math.sin(a) * 3.72, 0.3, Math.cos(a) * 3.72); g.add(b); }
    const badge = (num, sub, c2) => tex(256, 256, (c, ww, hh) => { c.beginPath(); for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 100 : 122; c.lineTo(ww / 2 + Math.cos(a) * r, hh / 2 + Math.sin(a) * r); } c.closePath(); c.fillStyle = '#12233a'; c.fill(); c.beginPath(); c.arc(ww / 2, hh / 2, 92, 0, 7); c.fillStyle = '#fff'; c.fill(); c.beginPath(); c.arc(ww / 2, hh / 2, 80, 0, 7); c.fillStyle = c2; c.fill(); c.font = 'italic 800 104px Rubik, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 12; c.strokeStyle = '#12233a'; c.strokeText(num, ww / 2, hh / 2 - 6); c.fillStyle = '#fff'; c.fillText(num, ww / 2, hh / 2 - 6); c.font = '800 24px "Plus Jakarta Sans", sans-serif'; c.fillStyle = '#12233a'; c.fillText(sub, ww / 2, hh / 2 + 58); });
    const block = (x, h, m, num, sub, c2) => {
      const b = ol(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1, h, 48), m), 0.025); b.position.set(x, Y0 + h / 2, 0); g.add(b);
      const cap = ol(new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.04, 0.12, 48), toon(0xffffff, 0.3)), 0.02); cap.position.set(x, Y0 + h + 0.06, 0); g.add(cap);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.985, 0.045, 8, 48), toon(0xff8a00, 0.3)); band.rotation.x = Math.PI / 2; band.position.set(x, Y0 + h * 0.82, 0); g.add(band);
      const bs = Math.min(0.95, h * 0.95), bd = new THREE.Mesh(new THREE.PlaneGeometry(bs, bs), new THREE.MeshBasicMaterial({ map: badge(num, sub, c2), transparent: true })); bd.position.set(x, Y0 + h * 0.44, 1.02); g.add(bd);
    };
    block(WX, WH, toon(0xffc21f, 0.45), '1', tie ? 'SERI' : 'JUARA', '#ff9d1f'); block(LX, LH, toon(tie ? 0xffc21f : 0xb9d4ec, 0.45), tie ? '1' : '2', tie ? 'SERI' : '', tie ? '#ff9d1f' : '#5aa9e6');
    const rays = tex(512, 512, (c, ww, hh) => { const gr = c.createRadialGradient(ww / 2, hh / 2, 10, ww / 2, hh / 2, ww / 2); gr.addColorStop(0, 'rgba(255,240,150,.95)'); gr.addColorStop(0.55, 'rgba(255,225,77,.45)'); gr.addColorStop(1, 'rgba(255,225,77,0)'); c.fillStyle = gr; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; c.beginPath(); c.moveTo(ww / 2, hh / 2); c.arc(ww / 2, hh / 2, ww / 2, a, a + Math.PI / 16); c.closePath(); c.fill(); } });
    const sn = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: rays, transparent: true, depthWrite: false, fog: false })); sn.position.set(WX, 3.2, -2.6); g.add(sn);
    const tp = [[0, 0], [0.26, 0], [0.26, 0.06], [0.09, 0.1], [0.06, 0.26], [0.08, 0.32], [0.3, 0.42], [0.34, 0.72], [0.33, 0.76]].map((a) => new THREE.Vector2(a[0], a[1]));
    const tr = new THREE.Group(); tr.add(ol(new THREE.Mesh(new THREE.LatheGeometry(tp, 28), toon(0xffc21f, 0.6, { side: THREE.DoubleSide })), 0.02));
    for (const s of [-1, 1]) { const hd = ol(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 16, Math.PI * 1.2), toon(0xffc21f, 0.5)), 0.02); hd.position.set(s * 0.34, 0.56, 0); hd.rotation.z = s > 0 ? -Math.PI * 0.6 : Math.PI * 1.6; tr.add(hd); }
    tr.scale.setScalar(0.85); tr.position.set(WX - 0.95, Y0 + WH + 0.12, 0.3); g.add(tr);
    const mw = mascot(col(w), { up: true }); mw.position.set(WX, Y0 + WH + 0.12 + 0.25, 0); g.add(mw); this.jumper = mw; this.jumpY = mw.position.y;
    const ml = mascot(col(l), { sad: !tie, left: true, up: tie }); ml.position.set(LX, Y0 + LH + 0.12, 0); ml.rotation.y = -0.25; g.add(ml);
    const glass = (x, c, f) => {
      const gm = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 1.3, 24, 1, true), new THREE.MeshPhongMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, shininess: 150, specular: 0xffffff, side: THREE.DoubleSide })); gm.position.set(x, Y0 + 0.65, 1.9); g.add(ol(gm, 0.015));
      const ff = Math.max(0.05, Math.min(1, f)); const j = new THREE.Mesh(new THREE.CylinderGeometry(0.32 + 0.1 * ff, 0.32, 1.3 * ff, 24), gloss(c)); j.position.set(x, Y0 + 0.65 * ff, 1.9); g.add(j);
      const s = ol(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 8), toon(0xff4f9a)), 0.01); s.position.set(x + 0.15, Y0 + 1.2, 1.9); s.rotation.z = -0.3; g.add(s);
    };
    const mx = Math.max(1, res.s[0], res.s[1]); glass(-2.9, 0xff9a1f, res.s[w] / mx); glass(2.9, 0xff4060, res.s[l] / mx);
    const cols = [0x0a7cff, 0xff5a1f, 0xffd23f, 0x1fbf5a, 0xff5a8a, 0xffffff];
    for (let i = 0; i < 160; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.2), basic(cols[i % 6], { side: THREE.DoubleSide })); q.position.set((Math.random() - 0.5) * 14, 2 + Math.random() * 7, (Math.random() - 0.5) * 3); q.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); q.userData.v = 0.6 + Math.random(); g.add(q); }
    this.cam.position.set(0.6, 6.2, 25); this.cam.lookAt(0.6, 3.8, 4);
  };
  View.prototype.podiumTick = function (dt) {
    if (!this.pod) return;
    if (this.jumper) this.jumper.position.y = this.jumpY + Math.abs(Math.sin(this.time * 4)) * 0.35;
    for (const q of this.pod.children) if (q.userData.v) { q.position.y -= q.userData.v * dt; q.rotation.x += dt * 3; if (q.position.y < 0.5) q.position.y = 9; }
  };

  window.TSView = View;
})();
