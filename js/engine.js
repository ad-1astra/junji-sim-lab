/* Robot Academy engine: ages, saving, voice, UI, 3D world, props, Junji robot, missions. */
(function () {
  'use strict';
  const RA = (window.RA = {});
  const KEY = 'kated-robot-academy-v1';

  // ------------------------------------------------------------ age groups
  RA.AGES = [
    { id: 1, range: '3–6', name: 'Little Explorers', e: '🧸', how: 'Big pictures, a voice reads to you, tap to play.' },
    { id: 2, range: '6–9', name: 'Junior Builders', e: '🧩', how: 'Short words, picture blocks, lots of stars.' },
    { id: 3, range: '9–12', name: 'Robot Engineers', e: '🛰️', how: 'Junji Sim Lab: digital-twin missions.' },
    { id: 4, range: '12–15', name: 'Control Engineers', e: '📈', how: 'Junji Sim Lab: control, sensors, telemetry.' },
    { id: 5, range: '15–19', name: 'Physical AI Engineers', e: '🧠', how: 'Junji Sim Lab: RL training, sim-to-real, deploy.' },
  ];
  RA.BUDDY_COLORS = ['#EF8633', '#F27BA6', '#2BB3A3', '#8E6CCF', '#3D8BD9', '#FFC93C'];
  RA.HATS = [
    { id: 'none', e: '🤖', label: 'None' }, { id: 'bow', e: '🎀', label: 'Bow' }, { id: 'cap', e: '🧢', label: 'Cap' },
    { id: 'crown', e: '👑', label: 'Crown' }, { id: 'phones', e: '🎧', label: 'Headphones' }, { id: 'flower', e: '🌸', label: 'Flower' },
  ];

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } }
  RA.data = load() || {};
  RA.data = Object.assign({ name: '', age: 0, color: RA.BUDDY_COLORS[0], hat: 'bow', stars: {}, badges: {}, muted: false, voice: true }, RA.data);
  const EMB = (RA.embed = window.RA_EMBED || null);
  if (EMB) Object.assign(RA.data, EMB.profile || {});
  RA.save = () => { try { localStorage.setItem(KEY, JSON.stringify(RA.data)); } catch (e) {} };
  RA.age = () => RA.data.age || 3;
  // pick the text for this age: T({1:'..', 3:'..', 5:'..'}) uses the nearest level at or below
  RA.T = function (o) {
    if (o == null || typeof o !== 'object' || Array.isArray(o)) return o;
    for (let a = RA.age(); a >= 1; a--) if (o[a] != null) return o[a];
    for (let a = 1; a <= 5; a++) if (o[a] != null) return o[a];
    return '';
  };
  RA.totalStars = () => Object.values(RA.data.stars).reduce((a, b) => a + b, 0);
  RA.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  RA.lerp = (a, b, t) => a + (b - a) * t;

  // ------------------------------------------------------------ DOM
  RA.h = function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const k in props || {}) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.appendChild(typeof kid === 'object' ? kid : document.createTextNode(String(kid)));
    return el;
  };
  const h = RA.h;
  RA.root = () => document.querySelector('.game') || document.body;

  // ------------------------------------------------------------ voice (reads cards aloud for young players)
  RA.say = function (text, force) {
    if (!('speechSynthesis' in window) || RA.data.muted) return;
    if (!force && !(RA.data.voice && RA.age() <= 2)) return;
    try {
      speechSynthesis.cancel();
      const clean = String(text).replace(/<[^>]+>/g, ' ').replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, '');
      const u = new SpeechSynthesisUtterance(clean);
      u.rate = RA.age() <= 1 ? 0.85 : 0.95; u.pitch = 1.15;
      speechSynthesis.speak(u);
    } catch (e) {}
  };
  RA.hush = () => { try { speechSynthesis.cancel(); } catch (e) {} };

  // ------------------------------------------------------------ sound (synth, no files)
  RA.sfx = (function () {
    let ctx = null;
    const ensure = () => { if (!ctx) try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} if (ctx && ctx.state === 'suspended') ctx.resume(); };
    window.addEventListener('pointerdown', ensure); window.addEventListener('keydown', ensure);
    function tone(f, d = 0.12, type = 'triangle', v = 0.2, w = 0) {
      if (!ctx || RA.data.muted) return;
      const t = ctx.currentTime + w, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + d + 0.05);
    }
    return {
      tone,
      click: () => tone(900, 0.05, 'square', 0.05),
      good: () => { tone(660, 0.1); tone(990, 0.18, 'triangle', 0.2, 0.09); },
      bad: () => { tone(240, 0.16, 'sawtooth', 0.1); tone(170, 0.3, 'sawtooth', 0.1, 0.13); },
      win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.2, i * 0.1)),
      clap: () => tone(1800, 0.05, 'square', 0.08),
      stomp: () => tone(90, 0.2, 'sine', 0.35),
      beep: (f = 520) => tone(f, 0.08, 'sine', 0.12),
    };
  })();

  // ------------------------------------------------------------ UI
  RA.ui = {};
  RA.paused = false;
  RA.ui.modal = function (node, { dismiss = false, onClose } = {}) {
    const wrap = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' }, node);
    RA.paused = true;
    const close = () => { if (!wrap.parentNode) return; wrap.remove(); RA.paused = !!document.querySelector('.modal'); RA.hush(); onClose && onClose(); };
    if (dismiss) wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    document.body.appendChild(wrap);
    const b = wrap.querySelector('.actions .btn'); if (b) setTimeout(() => b.focus(), 40);
    return { el: wrap, close };
  };
  // card({eyebrow,title,emoji,body:[str|node],learn:[{t,p,c}],buttons:[{label,cls,onclick}],speak})
  RA.ui.card = function (o) {
    const actions = h('div', { class: 'actions' });
    const speakText = [o.title, ...(o.body || []).filter((b) => typeof b === 'string'), ...(o.learn || []).map((l) => l.t + '. ' + l.p)].join('. ');
    const card = h('div', { class: 'card' },
      ('speechSynthesis' in window) ? h('button', { class: 'iconbtn listen', title: 'Read it to me', 'aria-label': 'Read it to me', onclick: () => RA.say(speakText, true) }, '🔊') : null,
      o.eyebrow ? h('div', { class: 'eyebrow' }, o.eyebrow) : null,
      o.emoji ? h('div', { class: 'big-e' }, o.emoji) : null,
      o.title ? h('h2', {}, o.title) : null,
      (o.body || []).map((b) => (typeof b === 'string' ? h('p', { html: b }) : b)),
      o.learn && o.learn.length ? h('div', { class: 'learn' }, o.learn.map((l) => h('div', {}, h('b', {}, l.t), h('div', { html: l.p }), l.c ? h('div', { class: 'code', style: { marginTop: '6px' }, html: l.c }) : null))) : null,
      actions);
    const m = RA.ui.modal(card, { dismiss: o.dismiss });
    for (const b of o.buttons || [{ label: 'OK' }]) {
      actions.appendChild(h('button', { class: 'btn ' + (b.cls || ''), type: 'button', onclick: () => { RA.sfx.click(); m.close(); b.onclick && b.onclick(); } }, b.label));
    }
    if (o.speak !== false) setTimeout(() => RA.say(speakText), 250);
    return m;
  };
  RA.ui.toast = function (text, color = 'var(--good)') {
    const t = h('div', { class: 'toast', style: { color } }, text);
    document.body.appendChild(t); setTimeout(() => t.remove(), 1500);
  };
  RA.ui.confetti = function () {
    const c = h('canvas', { class: 'confetti' }); document.body.appendChild(c);
    c.width = innerWidth; c.height = innerHeight; const g = c.getContext('2d');
    const cols = ['#EF8633', '#002D5B', '#FFC93C', '#F27BA6', '#2BB3A3', '#6EAADC'];
    const P = Array.from({ length: 160 }, () => ({ x: Math.random() * c.width, y: -20 - Math.random() * c.height * 0.5, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 4, r: Math.random() * 6, s: 5 + Math.random() * 7, col: cols[(Math.random() * cols.length) | 0] }));
    let n = 0;
    (function f() {
      g.clearRect(0, 0, c.width, c.height);
      for (const p of P) { p.x += p.vx; p.y += p.vy; p.r += 0.1; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.col; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); }
      if (++n < 170) requestAnimationFrame(f); else c.remove();
    })();
  };

  RA.ui.top = function (cfg) {
    const starEl = h('span', { class: 'stars' });
    const refresh = () => (starEl.textContent = '⭐ ' + RA.totalStars());
    refresh(); RA.ui.refreshStars = refresh;
    const snd = h('button', { class: 'iconbtn', title: 'Sound', 'aria-label': 'Sound on or off', onclick: () => { RA.data.muted = !RA.data.muted; RA.save(); snd.textContent = RA.data.muted ? '🔇' : '🔊'; RA.hush(); } }, RA.data.muted ? '🔇' : '🔊');
    const ageInfo = RA.AGES[RA.age() - 1];
    const bar = h('header', { class: 'top' },
      RA.embed ? null : h('a', { class: 'iconbtn', href: 'index.html', title: 'Home', 'aria-label': 'Home' }, '🏠'),
      h('button', { class: 'iconbtn', title: 'Missions', 'aria-label': 'Show missions', onclick: () => document.querySelector('.mission-list').classList.toggle('open') }, '🗺️'),
      h('div', { class: 'pill title' }, h('div', {}, h('small', {}, 'Week ' + cfg.week + ' · ' + ageInfo.name + ' ' + ageInfo.range), h('h1', { style: { fontSize: '1.15rem' } }, cfg.title))),
      h('div', { class: 'spacer' }),
      h('div', { class: 'pill' }, (RA.data.name || 'Player'), ' ', starEl),
      snd,
      cfg.help ? h('button', { class: 'iconbtn', title: 'How to play', 'aria-label': 'How to play', onclick: cfg.help }, '❓') : null);
    RA.root().appendChild(bar);
  };

  // ------------------------------------------------------------ 3D world
  RA.world = function (opts = {}) {
    const THREE = window.THREE;
    const canvas = h('canvas', { class: 'three' });
    RA.root().appendChild(canvas);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = opts.exposure || 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene();
    const top = new THREE.Color(opts.skyTop || 0x5aa8e6).convertSRGBToLinear(), bot = new THREE.Color(opts.skyBottom || 0xfde4c4).convertSRGBToLinear();
    scene.fog = new THREE.Fog(opts.fog || bot.getHex(), opts.fogNear || 70, opts.fogFar || 230);
    const camera = new THREE.PerspectiveCamera(opts.fov || 50, 1, 0.1, 500);
    camera.position.set(...(opts.cam || [10, 9, 14]));

    // gradient sky dome
    const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: top }, bot: { value: bot } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float t = smoothstep(-0.05, 0.55, vP.y); gl_FragColor = vec4(pow(mix(bot, top, t), vec3(1.0/2.2)), 1.0);}',
    }));
    scene.add(sky);

    // lights: warm sun with soft shadows + sky fill
    const hemi = new THREE.HemisphereLight(0xcfe6ff, opts.groundTint || 0x6f9a4f, opts.hemi || 0.55);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffe9c9, opts.sun || 2.3);
    sun.position.set(18, 28, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = opts.shadowSize || 26;
    Object.assign(sun.shadow.camera, { left: -sc, right: sc, top: sc, bottom: -sc, near: 1, far: 90 });
    sun.shadow.bias = -0.0004; sun.shadow.radius = 4;
    scene.add(sun); scene.add(sun.target);

    // orbit camera (drag to turn, wheel/pinch to zoom)
    const orbit = { target: new THREE.Vector3(...(opts.target || [0, 1, 0])), yaw: opts.yaw ?? 0.6, pitch: opts.pitch ?? 0.5, dist: opts.dist || 18, min: opts.minDist || 6, max: opts.maxDist || 40, follow: null };
    let drag = null; const pts = new Map();
    canvas.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (orbit._pd) orbit.dist = RA.clamp(orbit.dist * orbit._pd / d, orbit.min, orbit.max); orbit._pd = d; return;
      }
      orbit.yaw -= (e.clientX - prev[0]) * 0.006; orbit.pitch = RA.clamp(orbit.pitch + (e.clientY - prev[1]) * 0.004, 0.12, 1.35);
    });
    const up = (e) => { pts.delete(e.pointerId); orbit._pd = 0; drag = null; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { orbit.dist = RA.clamp(orbit.dist * (e.deltaY > 0 ? 1.1 : 0.9), orbit.min, orbit.max); e.preventDefault(); }, { passive: false });

    const frames = [];
    function resize() { const w = innerWidth, hh = innerHeight; renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); }
    addEventListener('resize', resize); resize();
    let last = performance.now();
    const W = {
      THREE, scene, camera, renderer, sun, orbit, canvas,
      onFrame: (f) => frames.push(f),
      start() {
        (function loop(now) {
          const dt = RA.paused ? 0 : Math.min(0.05, (now - last) / 1000); last = now;
          for (const f of frames) f(dt, now / 1000);
          if (orbit.follow) orbit.target.lerp(orbit.follow.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1, 0)), 0.08);
          const cp = Math.cos(orbit.pitch);
          camera.position.set(orbit.target.x + orbit.dist * cp * Math.sin(orbit.yaw), orbit.target.y + orbit.dist * Math.sin(orbit.pitch), orbit.target.z + orbit.dist * cp * Math.cos(orbit.yaw));
          camera.lookAt(orbit.target);
          sun.position.set(orbit.target.x + 18, 28, orbit.target.z + 12); sun.target.position.copy(orbit.target);
          renderer.render(scene, camera);
          requestAnimationFrame(loop);
        })(last);
      },
      // floating label sprite
      label(text, opt = {}) {
        const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
        const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
        const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
        spr.renderOrder = 10; spr.scale.set(opt.w || 4, (opt.w || 4) / 4, 1);
        spr.set = (t, bg = opt.bg || '#ffffff', fg = opt.fg || '#002D5B') => {
          g.clearRect(0, 0, 512, 128); g.fillStyle = bg; g.strokeStyle = 'rgba(0,45,91,.25)'; g.lineWidth = 6;
          const r = 50; g.beginPath(); g.moveTo(r, 8); g.arcTo(504, 8, 504, 120, r); g.arcTo(504, 120, 8, 120, r); g.arcTo(8, 120, 8, 8, r); g.arcTo(8, 8, 504, 8, r); g.fill(); g.stroke();
          g.fillStyle = fg; let fs = 56; do { g.font = '800 ' + fs + 'px "Segoe UI", system-ui, sans-serif'; fs -= 2; } while (g.measureText(t).width > 460 && fs > 20); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 256, 68); tex.needsUpdate = true;
        };
        spr.set(text); return spr;
      },
    };
    return W;
  };

  // ------------------------------------------------------------ materials & props
  const matCache = {};
  RA.mat = function (color, o = {}) {
    const k = color + JSON.stringify(o);
    if (!matCache[k]) {
      const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.55, metalness: 0.05 }, o));
      m.color.convertSRGBToLinear(); if (o.emissive) m.emissive.convertSRGBToLinear();
      matCache[k] = m;
    }
    return matCache[k];
  };
  function mesh(geo, mat, cast = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; }
  RA.mesh = mesh;
  function roundBox(w, hh, d, r = 0.15, seg = 4) {
    // rounded box from an extruded rounded rectangle
    const s = new THREE.Shape(); const x = -w / 2, y = -hh / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + hh - r); s.quadraticCurveTo(x + w, y + hh, x + w - r, y + hh);
    s.lineTo(x + r, y + hh); s.quadraticCurveTo(x, y + hh, x, y + hh - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: seg, curveSegments: seg });
    g.translate(0, 0, -(d - 2 * r) / 2); return g;
  }
  RA.roundBox = roundBox;

  RA.props = {
    ground(W, type = 'grass', size = 200) {
      const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
      if (type === 'lab') {
        g.fillStyle = '#c9d6e2'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#8fa6ba'; g.lineWidth = 3;
        for (let i = 0; i <= 512; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
        g.strokeStyle = '#cfdce7'; g.lineWidth = 1; for (let i = 32; i < 512; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
      } else if (type === 'plaza') {
        g.fillStyle = '#b98f6a'; g.fillRect(0, 0, 512, 512);
        for (let y = 0; y < 512; y += 64) for (let x = 0; x < 512; x += 64) { g.fillStyle = ['#d9a77c', '#cf9a6e', '#e2b48a', '#c98f63'][((x * 7 + y * 3) / 64) % 4]; g.fillRect(x + 3, y + 3, 58, 58); }
      } else {
        g.fillStyle = '#5aa83f'; g.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 2600; i++) { g.fillStyle = ['#4f9a37', '#67b648', '#468f31', '#74c253'][i % 4]; g.fillRect(Math.random() * 512, Math.random() * 512, 3, 7); }
      }
      const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(size / (type === 'lab' ? 8 : 12), size / (type === 'lab' ? 8 : 12)); tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = W.renderer.capabilities.getMaxAnisotropy();
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: tex, roughness: type === 'lab' ? 0.35 : 0.95, metalness: type === 'lab' ? 0.05 : 0 }));
      m.rotation.x = -Math.PI / 2; m.receiveShadow = true; W.scene.add(m); return m;
    },
    tree(x, z, s = 1) {
      const g = new THREE.Group();
      const trunk = mesh(new THREE.CylinderGeometry(0.18 * s, 0.25 * s, 1.4 * s, 8), RA.mat('#8a5a36')); trunk.position.y = 0.7 * s; g.add(trunk);
      const cols = ['#3f9a3c', '#4fb046', '#2f8a3a'];
      [[0, 1.9, 0, 1], [0.45, 1.6, 0.2, 0.75], [-0.4, 1.7, -0.25, 0.7], [0, 2.5, 0, 0.7]].forEach(([a, b, cc, r], i) => { const l = mesh(new THREE.IcosahedronGeometry(r * s, 1), RA.mat(cols[i % 3], { flatShading: true })); l.position.set(a * s, b * s, cc * s); g.add(l); });
      g.position.set(x, 0, z); return g;
    },
    flower(x, z, color) {
      const g = new THREE.Group();
      const st = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 5), RA.mat('#3f9d48'), false); st.position.y = 0.25; g.add(st);
      for (let i = 0; i < 5; i++) { const p = mesh(new THREE.SphereGeometry(0.11, 8, 6), RA.mat(color), false); const a = (i / 5) * Math.PI * 2; p.position.set(Math.cos(a) * 0.13, 0.52, Math.sin(a) * 0.13); g.add(p); }
      const c = mesh(new THREE.SphereGeometry(0.08, 8, 6), RA.mat('#FFC93C'), false); c.position.y = 0.53; g.add(c);
      g.position.set(x, 0, z); return g;
    },
    rock(x, z, s = 1) { const r = mesh(new THREE.DodecahedronGeometry(0.45 * s, 0), RA.mat('#9aa3ab', { flatShading: true, roughness: 0.9 })); r.position.set(x, 0.32 * s, z); r.rotation.set(Math.random(), Math.random(), 0); r.scale.y = 0.75; return r; },
    house(x, z, color, rot = 0) {
      const g = new THREE.Group();
      const b = mesh(roundBox(3, 2.6, 3, 0.12), RA.mat(color)); b.position.y = 1.3; g.add(b);
      const roof = mesh(new THREE.ConeGeometry(2.5, 1.5, 4), RA.mat('#002D5B')); roof.position.y = 3.3; roof.rotation.y = Math.PI / 4; g.add(roof);
      const door = mesh(new THREE.BoxGeometry(0.8, 1.3, 0.1), RA.mat('#8a5a36')); door.position.set(0, 0.65, 1.52); g.add(door);
      [-0.95, 0.95].forEach((wx) => { const w = mesh(new THREE.BoxGeometry(0.6, 0.6, 0.1), RA.mat('#bfe3ff', { roughness: 0.1, metalness: 0.3 })); w.position.set(wx, 1.6, 1.52); g.add(w); });
      g.position.set(x, 0, z); g.rotation.y = rot; return g;
    },
    cloud(x, y, z) {
      const g = new THREE.Group();
      [[0, 0, 0, 1.4], [1.3, -0.2, 0, 1], [-1.3, -0.25, 0.2, 1.05], [0.5, 0.5, 0.2, 0.9]].forEach(([a, b, c, r]) => { const s = mesh(new THREE.SphereGeometry(r, 14, 10), RA.mat('#ffffff', { roughness: 1 }), false); s.position.set(a, b, c); g.add(s); });
      g.position.set(x, y, z); return g;
    },
    // scatter a pretty background ring of trees, flowers, clouds
    scenery(W, { r0 = 16, r1 = 40, trees = 40, flowers = 60, clouds = 8, seed = 1 } = {}) {
      let s = seed; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
      for (let i = 0; i < trees; i++) { const a = rnd() * Math.PI * 2, r = r0 + rnd() * (r1 - r0); W.scene.add(RA.props.tree(Math.cos(a) * r, Math.sin(a) * r, 0.8 + rnd() * 0.9)); }
      const fc = ['#F27BA6', '#ffffff', '#FFC93C', '#EF8633', '#b48df0', '#ff6b6b'];
      for (let i = 0; i < flowers; i++) { const a = rnd() * Math.PI * 2, r = r0 - 3 + rnd() * (r1 - r0); W.scene.add(RA.props.flower(Math.cos(a) * r, Math.sin(a) * r, fc[i % fc.length])); }
      for (let i = 0; i < clouds; i++) W.scene.add(RA.props.cloud((rnd() - 0.5) * 120, 18 + rnd() * 10, -40 - rnd() * 50));
    },
    sparkle(W, pos, color = '#FFC93C') {
      const g = new THREE.Group(); const parts = [];
      for (let i = 0; i < 24; i++) { const p = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshBasicMaterial({ color })); p.position.copy(pos); p.v = new THREE.Vector3((Math.random() - 0.5) * 6, 3 + Math.random() * 4, (Math.random() - 0.5) * 6); g.add(p); parts.push(p); }
      W.scene.add(g); let t = 0;
      W.onFrame((dt) => { if (!g.parent) return; t += dt; for (const p of parts) { p.v.y -= 9 * dt; p.position.addScaledVector(p.v, dt); p.rotation.x += dt * 5; } if (t > 1.2) W.scene.remove(g); });
    },
  };

  // ------------------------------------------------------------ Junji: our two-wheeled, two-legged balancing robot
  RA.junji = function (opt = {}) {
    const color = opt.color || RA.data.color || '#EF8633';
    const root = new THREE.Group();           // sits on the ground, moves/turns
    const tilt = new THREE.Group();           // leans about the wheel axle
    tilt.position.y = 0.42; root.add(tilt);
    const wheels = [];
    [-0.55, 0.55].forEach((x) => {
      const w = new THREE.Group();
      const tyre = mesh(new THREE.TorusGeometry(0.32, 0.12, 12, 24), RA.mat('#1f2a33', { roughness: 0.8 })); tyre.rotation.y = Math.PI / 2; w.add(tyre);
      const hub = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 16), RA.mat('#002D5B', { metalness: 0.4, roughness: 0.3 })); hub.rotation.z = Math.PI / 2; w.add(hub);
      const spoke = mesh(new THREE.BoxGeometry(0.16, 0.36, 0.06), RA.mat(color)); w.add(spoke);
      w.position.set(x, 0, 0); root.add(w); w.position.y = 0.42; wheels.push(w);
    });
    // legs (two jointed struts from axle to body)
    [-0.42, 0.42].forEach((x) => {
      const leg = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 8), RA.mat('#DDE9F2', { metalness: 0.5, roughness: 0.3 })); leg.position.set(x, 0.42, 0); tilt.add(leg);
      const knee = mesh(new THREE.SphereGeometry(0.11, 12, 10), RA.mat('#002D5B')); knee.position.set(x, 0.42, 0.06); tilt.add(knee);
    });
    const body = mesh(roundBox(1.15, 0.95, 0.75, 0.22), RA.mat(color, { roughness: 0.4 })); body.position.y = 1.25; tilt.add(body);
    const face = mesh(roundBox(0.85, 0.55, 0.05, 0.12), RA.mat('#0B1628', { roughness: 0.2, metalness: 0.2 })); face.position.set(0, 1.3, 0.38); tilt.add(face);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x6eeaff });
    const eyes = [-0.18, 0.18].map((x) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), eyeMat); e.scale.z = 0.4; e.position.set(x, 1.34, 0.42); tilt.add(e); return e; });
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 12, Math.PI), eyeMat); smile.rotation.z = Math.PI; smile.position.set(0, 1.2, 0.42); tilt.add(smile);
    const ant = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 6), RA.mat('#4C616C')); ant.position.set(0, 1.88, 0); tilt.add(ant);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshBasicMaterial({ color: 0xEF8633 })); bulb.position.set(0, 2.08, 0); tilt.add(bulb);
    // accessory
    const hat = opt.hat || RA.data.hat;
    if (hat === 'bow') { [-1, 1].forEach((s) => { const b = mesh(new THREE.ConeGeometry(0.16, 0.3, 12), RA.mat('#F27BA6')); b.rotation.z = (s * Math.PI) / 2; b.position.set(0.32 + s * 0.15, 1.82, 0.05); tilt.add(b); }); const k = mesh(new THREE.SphereGeometry(0.08, 10, 8), RA.mat('#e0558a')); k.position.set(0.32, 1.82, 0.05); tilt.add(k); }
    if (hat === 'cap') { const c = mesh(new THREE.SphereGeometry(0.45, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), RA.mat('#002D5B')); c.position.set(0, 1.7, 0); tilt.add(c); const v = mesh(new THREE.BoxGeometry(0.6, 0.05, 0.4), RA.mat('#002D5B')); v.position.set(0, 1.72, 0.45); tilt.add(v); }
    if (hat === 'crown') { const c = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 8, 1, true), RA.mat('#FFC93C', { metalness: 0.6, roughness: 0.25, side: THREE.DoubleSide })); c.position.set(0, 1.84, 0); tilt.add(c); for (let i = 0; i < 8; i++) { const sp = mesh(new THREE.ConeGeometry(0.06, 0.16, 5), RA.mat('#FFC93C', { metalness: 0.6, roughness: 0.25 })); const a = (i / 8) * Math.PI * 2; sp.position.set(Math.cos(a) * 0.3, 2.0, Math.sin(a) * 0.3); tilt.add(sp); } }
    if (hat === 'phones') { const band = mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 24, Math.PI), RA.mat('#002D5B')); band.position.set(0, 1.35, 0); tilt.add(band); [-1, 1].forEach((s) => { const cup = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 16), RA.mat('#F27BA6')); cup.rotation.z = Math.PI / 2; cup.position.set(s * 0.64, 1.35, 0); tilt.add(cup); }); }
    if (hat === 'flower') { const f = RA.props.flower(0, 0, '#F27BA6'); f.scale.setScalar(1.3); f.position.set(0.3, 1.55, 0.1); tilt.add(f); }
    root.userData = { tilt, wheels, eyes, eyeMat, bulb };
    root.setLean = (deg) => (tilt.rotation.x = (deg * Math.PI) / 180);
    root.spin = (dist) => wheels.forEach((w) => (w.rotation.x += dist / 0.42));
    root.mood = (m) => eyeMat.color.set(m === 'happy' ? 0x6eeaff : m === 'sad' ? 0xff7a6b : m === 'think' ? 0xffc93c : 0x6eeaff);
    root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return root;
  };

  // ------------------------------------------------------------ missions
  // list item: {id, ages:[min,max], emoji, title, story, learn:[{t,p,c}], goal, proved, tip, start(api), update(dt, api), stop()}
  RA.missions = function ({ game, week, list }) {
    const age = RA.age();
    const ms = list.filter((m) => !m.ages || (age >= m.ages[0] && age <= (m.ages[1] || 5)));
    const goalEl = h('div', { class: 'txt' });
    const barI = h('i');
    const goalPanel = h('div', { class: 'panel goal' }, h('b', { class: 'k' }, 'Your mission'), goalEl, h('div', { class: 'bar' }, barI));
    const listEl = h('div', { class: 'panel mission-list' });
    RA.root().append(goalPanel, listEl);
    let cur = -1, api = null, done = false;
    function renderList() {
      listEl.innerHTML = '';
      listEl.append(h('b', { style: { color: 'var(--blue)' } }, 'Missions'));
      ms.forEach((m, i) => {
        const st = RA.data.stars[game + ':' + m.id] || 0;
        listEl.append(h('button', { class: i === cur ? 'on' : '', onclick: () => { listEl.classList.remove('open'); open(i); } }, h('span', { style: { fontSize: '1.4rem' } }, RA.T(m.emoji) || '⭐'), h('span', { style: { flex: 1 } }, RA.T(m.title)), h('span', {}, '★'.repeat(st) + '☆'.repeat(3 - st))));
      });
    }
    function stopCur() { if (cur >= 0 && api && api.mission === ms[cur] && ms[cur].stop) { try { ms[cur].stop(api); } catch (e) {} } }
    function open(i) {
      document.querySelectorAll('.modal').forEach((m) => m.remove()); RA.paused = false;
      stopCur(); if (api) api.dead = true; cur = i; done = false; const m = ms[i]; renderList();
      RA.ui.card({
        eyebrow: 'Mission ' + (i + 1) + ' of ' + ms.length, emoji: RA.T(m.emoji), title: RA.T(m.title), body: [RA.T(m.story)],
        learn: (RA.T(m.learn) || []).map((l) => ({ t: RA.T(l.t), p: RA.T(l.p), c: RA.T(l.c) })),
        buttons: [{ label: "Let's go! ▶", onclick: () => begin() }],
      });
    }
    function begin() {
      const m = ms[cur]; done = false;
      api = {
        t: 0, s: {}, mission: m,
        goal(t) { goalEl.innerHTML = RA.T(t); },
        progress(f) { barI.style.width = RA.clamp(f, 0, 1) * 100 + '%'; },
        win(stars, msg) { if (done) return; done = true; finish(m, stars, msg); },
        fail(msg) { if (done) return; done = true; RA.sfx.bad(); RA.ui.card({ eyebrow: 'Oops! Try again', emoji: '💪', title: msg || 'Not yet!', body: [RA.T(m.tip) || 'Have another go.'], buttons: [{ label: 'Try again ↻', onclick: () => begin() }] }); },
        restart: () => begin(),
      };
      api.goal(m.goal || ''); api.progress(0);
      m.start && m.start(api);
    }
    function finish(m, stars, msg) {
      const k = game + ':' + m.id; const old = RA.data.stars[k] || 0;
      if (stars > old) RA.data.stars[k] = stars;
      RA.save(); RA.ui.refreshStars && RA.ui.refreshStars();
      if (RA.embed && RA.embed.onWin) { try { RA.embed.onWin(game, m.id, stars, RA.data.stars[k]); } catch (e) {} }
      RA.sfx.win(); RA.ui.confetti();
      const next = cur + 1 < ms.length ? cur + 1 : -1;
      const allDone = ms.every((x) => RA.data.stars[game + ':' + x.id]);
      if (allDone) { RA.data.badges['w' + week] = true; RA.save(); }
      RA.ui.card({
        eyebrow: 'Mission complete!', title: msg || 'You did it!',
        body: [h('div', { class: 'win-stars' }, [1, 2, 3].map((i) => h('span', { class: i <= stars ? '' : 'off', style: { animationDelay: i * 0.15 + 's' } }, '★'))),
          h('p', { html: '<b>What you proved:</b> ' + RA.T(m.proved) }),
          allDone ? h('p', {}, h('span', { class: 'sticker' }, '🏅 Week ' + week + ' badge unlocked!')) : null],
        buttons: [{ label: 'Play again ↻', cls: 'white', onclick: () => begin() }, next >= 0 ? { label: 'Next mission ▶', onclick: () => open(next) } : (RA.embed ? { label: 'All done! 🎉', onclick: () => document.querySelectorAll('.modal').forEach((x) => x.remove()) } : { label: 'Back home 🏠', onclick: () => (location.href = 'index.html') })],
      });
    }
    renderList();
    return {
      list: ms,
      update(dt) { if (api && !done && !api.dead && api.mission === ms[cur] && ms[cur].update) { api.t += dt; ms[cur].update(dt, api); } },
      begin() { const i = ms.findIndex((m) => !RA.data.stars[game + ':' + m.id]); open(i < 0 ? 0 : i); },
      open, get api() { return api; }, get current() { return ms[cur]; },
    };
  };

  // ensure a player picked an age before playing a game page
  RA.requireProfile = function () {
    if (RA.embed) return true;
    if (!RA.data.age) { location.href = 'index.html#setup'; return false; }
    return true;
  };
  RA.dock = () => { let d = document.querySelector('.dock'); if (!d) { d = h('div', { class: 'dock' }); RA.root().appendChild(d); } return d; };
  RA.side = () => { let d = document.querySelector('.side'); if (!d) { d = h('div', { class: 'panel side' }); RA.root().appendChild(d); } return d; };
  RA.clearUI = () => { const d = document.querySelector('.dock'); if (d) d.innerHTML = ''; const s = document.querySelector('.side'); if (s) s.remove(); };
  RA.shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
})();
