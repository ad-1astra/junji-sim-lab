/* Junji Sim Lab UI: professional no-code robotics simulator (ages 9-19). Physics + firmware in simcore.js. */
(function () {
  const $ = (id) => document.getElementById(id);
  const KEY = 'junji-simlab-v1';
  const store = JSON.parse(localStorage.getItem(KEY) || '{}');
  store.stars = store.stars || {}; store.results = store.results || {};
  let name = '';
  try { name = (JSON.parse(localStorage.getItem('kated-robot-academy-v1') || '{}').name) || ''; } catch (e) {}
  const save = () => localStorage.setItem(KEY, JSON.stringify(store));

  // ---------------------------------------------------------------- settings (all set by sliders, no code)
  const S = { gains: [3, 0.1, 0, 0.5], noise: false, latency: 0, deadband: 0, wheelD: 65, batteries: 3, motor: 1, height: 10,
    stop: 0.1, speed: 0.25, route: ['forward 1 m', 'turn left 45', 'forward 0.5 m', 'turn right 45', 'forward 1 m', '-', '-', '-'],
    rounds: 15, rand: 20, trained: null, gate: null, gap: null, suite: null };
  const params = () => ({ wheel_r: S.wheelD / 2000, battery_n: S.batteries, stall_torque: 0.12 * S.motor, body_h: S.height / 100 });

  // ---------------------------------------------------------------- missions
  const M = [
    { t: 'Open-loop characterisation', tab: 'ctrl', mode: 'off', T: 3, arena: 'empty',
      b: 'Switch the controller off and measure how fast Junji falls. This is the <b>time constant</b> your controller must beat.', c: 'Pass: record the fall time. Junji is an unstable inverted pendulum.',
      chk: (m) => (m.survived ? 0 : 3), msg: (m) => `Fell in ${m.time} s: the controller must react much faster than this (100 Hz = every 10 ms).` },
    { t: 'Stabilise the pendulum', tab: 'ctrl', mode: 'brain', T: 10, arena: 'empty',
      b: 'Tune <b>KP</b> (lean correction) and <b>KD</b> (damping) until Junji stands for 10 s.', c: '★ survive 10 s · ★★ RMS tilt < 3° · ★★★ RMS tilt < 1°',
      chk: (m) => (!m.survived ? 0 : m.rmsTilt < 1 ? 3 : m.rmsTilt < 3 ? 2 : 1), msg: (m) => `RMS tilt ${m.rmsTilt}°, drift ${m.drift} m, saturation ${m.sat}%.` },
    { t: 'Factory acceptance test', tab: 'ctrl', mode: 'suite', arena: 'empty',
      b: 'Use full-state feedback: add <b>KX</b> (position) and <b>KV</b> (velocity). Run the 6-test acceptance suite.', c: '★★★ 6/6 · ★★ 5/6 · ★ 4/6',
      chk: () => { const n = S.suite ? S.suite.filter((r) => r.ok).length : 0; return n >= 6 ? 3 : n === 5 ? 2 : n === 4 ? 1 : 0; }, msg: () => `Acceptance score ${S.suite.filter((r) => r.ok).length}/6.` },
    { t: 'Disturbance rejection', tab: 'ctrl', mode: 'brain', T: 9, arena: 'empty', pushes: [[3, 3], [6, -3]],
      b: 'Junji gets shoved forward at 3 s and backward at 6 s (3 N each).', c: '★ survive · ★★ max tilt < 12° · ★★★ max tilt < 8°',
      chk: (m) => (!m.survived ? 0 : m.maxTilt < 8 ? 3 : m.maxTilt < 12 ? 2 : 1), msg: (m) => `Max tilt ${m.maxTilt}°, motors saturated ${m.sat}% of the time.` },
    { t: 'Real-world robustness', tab: 'real', mode: 'brain', T: 10, arena: 'empty', pushes: [[4, 3]],
      b: 'Real hardware is imperfect. Turn ON sensor noise, set latency ≥ 20 ms and motor deadband ≥ 5 %, then keep Junji up through a push.', c: '★★ survive with all effects on · ★★★ and RMS < 3°',
      chk: (m) => (!(S.noise && S.latency >= 20 && S.deadband >= 5) ? 0 : !m.survived ? 0 : m.rmsTilt < 3 ? 3 : 2),
      msg: (m) => (S.noise && S.latency >= 20 && S.deadband >= 5 ? `RMS ${m.rmsTilt}° with noise, ${S.latency} ms latency, ${S.deadband}% deadband.` : 'Effects not all on: noise ON, latency ≥ 20 ms, deadband ≥ 5 %.') },
    { t: 'Hardware design trade-off', tab: 'hw', mode: 'suite', arena: 'empty',
      b: 'The client wants <b>longer battery life: at least 5 cells</b> on the roof. Redesign the hardware (and retune) so it still passes acceptance.', c: '★★★ 6/6 with ≥ 5 batteries · ★★ 5/6',
      chk: () => { if (S.batteries < 5 || !S.suite) return 0; const n = S.suite.filter((r) => r.ok).length; return n >= 6 ? 3 : n === 5 ? 2 : 0; }, msg: () => (S.batteries < 5 ? 'Spec not met: use at least 5 batteries.' : `Acceptance ${S.suite.filter((r) => r.ok).length}/6 with ${S.batteries} cells.`) },
    { t: 'Teleoperation run', tab: 'drive', mode: 'teleop', T: 90, arena: 'obstacles',
      b: 'Drive Junji to the orange goal with <span class="keys">W A S D</span> / arrows, without touching any obstacle. The balance controller runs underneath you.', c: '★★★ goal, no contact · ★ goal with contact',
      chk: (m) => (m.reached === null || !m.survived ? 0 : m.bumped ? 1 : 3), msg: (m) => (m.reached !== null ? `Goal at ${m.reached} s, path ${m.path} m${m.bumped ? ', with contact' : ', clean'}.` : 'Goal not reached.') },
    { t: 'Ultrasonic safety stop', tab: 'drive', mode: 'route', route: [['forward', 3]], T: 14, arena: 'wall',
      b: 'Junji drives at the wall. Set the HC-SR04 stop distance so it stops <b>before contact</b>, but not too early.', c: '★★ no contact · ★★★ and stops within 0.5 m of the wall',
      chk: (m) => (m.bumped || !m.survived ? 0 : 1.45 - m.end[0] - 0.045 < 0.5 ? 3 : 2), msg: (m) => (m.bumped ? 'Contact! A balancing robot needs distance to brake.' : `Stopped ${((1.45 - m.end[0] - 0.045) * 100).toFixed(0)} cm from the wall.`) },
    { t: 'Autonomous route planning', tab: 'drive', mode: 'route', T: 45, arena: 'obstacles',
      b: 'Program a route (no driving) using encoders + gyro (dead reckoning) to reach the goal around the obstacles.', c: '★★★ goal, no contact',
      chk: (m) => (m.reached !== null && !m.bumped && m.survived ? 3 : m.reached !== null ? 1 : 0), msg: (m) => (m.reached !== null ? `Goal at ${m.reached} s.` : `Ended at (${m.end[0]}, ${m.end[1]}) m. Goal is at (3.4, 0).`) },
    { t: 'Terrain: ramps', tab: 'drive', mode: 'route', route: [['forward', 3.6]], T: 40, arena: 'ramps',
      b: 'Cross a 3° and a 5° ramp to the goal. Uphill the controller must lean into the slope.', c: '★★ goal · ★★★ goal in under 15 s',
      chk: (m) => (m.reached === null ? 0 : m.reached < 15 ? 3 : 2), msg: (m) => (m.reached !== null ? `Goal at ${m.reached} s.` : 'Did not reach the goal.') },
    { t: 'Train the AI (reinforcement learning)', tab: 'ai', mode: 'train', arena: 'empty',
      b: 'Like NVIDIA’s Microducks: start from a weak brain and let Junji learn by trial and error in simulation, with <b>domain randomisation</b>. Then pass the evaluation gate.', c: '★★★ gate ≥ 90 % · ★★ ≥ 80 % · ★ trained',
      chk: () => (!S.gate ? 0 : S.gate >= 0.9 ? 3 : S.gate >= 0.8 ? 2 : 1), msg: () => `Evaluation gate: ${(S.gate * 100).toFixed(0)} % of 20 randomised robots passed.` },
    { t: 'Sim-to-real experiment', tab: 'ai', mode: 'gap', arena: 'empty',
      b: 'Research question: <b>does training with randomised physics make the brain work better on the real robot?</b> Brain A trains on one exact robot; brain B on randomised robots. Both are tested on a “real” fleet: motors 35 % weaker than the datasheet, 20 % heavier batteries, 20 ms latency, ±15 % spread.', c: '★★★ run the experiment 3 times and compare the averages (one run is not evidence)',
      chk: () => (!S.gap ? 0 : S.gap.runs >= 3 ? 3 : S.gap.runs === 2 ? 2 : 1), msg: () => `Runs: ${S.gap.runs} · mean A ${(S.gap.a * 100).toFixed(0)} % vs mean B ${(S.gap.b * 100).toFixed(0)} %. Write your conclusion.` },
    { t: 'Deploy to the real Junji', tab: 'deploy', mode: 'deploy', arena: 'empty',
      b: 'Release gate: the controller must pass 6/6 acceptance. Then export the firmware for the real robot.', c: '★★★ firmware exported from a 6/6 controller',
      chk: () => (S.suite && S.suite.every((r) => r.ok) ? 3 : 0), msg: () => (S.suite && S.suite.every((r) => r.ok) ? 'Firmware exported. Follow the safety checklist.' : 'Blocked: acceptance is not 6/6.') },
  ];
  let cur = +(store.cur || 0);

  // ---------------------------------------------------------------- side panels
  const TABS = [['ctrl', 'Controller'], ['hw', 'Hardware'], ['real', 'Real world'], ['drive', 'Drive / Route'], ['ai', 'AI training'], ['deploy', 'Deploy']];
  const STEPS = ['-', 'forward 0.5 m', 'forward 1 m', 'forward 1.5 m', 'back 0.5 m', 'turn left 45', 'turn left 90', 'turn right 45', 'turn right 90', 'wait 1 s'];
  function slider(label, key, min, max, step, idx, fmt = (v) => v) {
    const val = idx === undefined ? S[key] : S[key][idx];
    const row = document.createElement('div'); row.className = 'row';
    row.innerHTML = `<span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${val}"><output>${fmt(val)}</output>`;
    const inp = row.querySelector('input'), out = row.querySelector('output');
    inp.oninput = () => { const v = +inp.value; if (idx === undefined) S[key] = v; else S[key][idx] = v; out.textContent = fmt(v); if (key !== 'speed' && key !== 'stop') S.suite = null; onChange(key); };
    return row;
  }
  function chk(label, key) {
    const d = document.createElement('label'); d.className = 'chk';
    d.innerHTML = `<input type="checkbox" ${S[key] ? 'checked' : ''}> ${label}`;
    d.querySelector('input').onchange = (e) => { S[key] = e.target.checked; };
    return d;
  }
  function btn(label, fn, pri) { const b = document.createElement('button'); b.className = 'btn' + (pri ? ' pri' : ''); b.textContent = label; b.onclick = fn; b.style.margin = '6px 6px 0 0'; return b; }
  function p(html) { const d = document.createElement('div'); d.className = 'note'; d.style.margin = '6px 0'; d.innerHTML = html; return d; }

  const panes = {};
  function buildPanes() {
    const tabs = $('tabs'), box = $('panes');
    TABS.forEach(([id, label]) => {
      const b = document.createElement('button'); b.textContent = label; b.dataset.t = id; b.onclick = () => showTab(id); tabs.append(b);
      const d = document.createElement('div'); d.className = 'pane'; d.id = 'pane_' + id; box.append(d); panes[id] = d;
    });
    const c = panes.ctrl;
    c.append(p('Control law (firmware): <b>u = KP·θ + KD·θ̇ + KX·x + KV·v</b>. θ comes from a complementary filter (gyro + accelerometer), x and v from the wheel encoders.'));
    c.append(slider('KP · lean', 'gains', 0, 20, 0.5, 0), slider('KD · damping', 'gains', 0, 1.5, 0.05, 1), slider('KX · position', 'gains', -1, 3, 0.1, 2), slider('KV · velocity', 'gains', -1, 8, 0.25, 3));
    c.append(btn('Run acceptance suite (6 tests)', runSuite, true));
    const t = document.createElement('div'); t.id = 'suite'; c.append(t);
    const h = panes.hw;
    h.append(p('Change the physical robot. The digital twin recomputes mass, centre-of-mass height and inertia.'));
    h.append(slider('Wheel Ø (mm)', 'wheelD', 40, 100, 5), slider('18650 cells', 'batteries', 1, 6, 1), slider('Motor torque ×', 'motor', 0.4, 2, 0.1, undefined, (v) => v.toFixed(1)), slider('Body height (cm)', 'height', 6, 20, 1));
    const spec = document.createElement('div'); spec.id = 'spec'; spec.className = 'note'; h.append(spec);
    h.append(btn('Run acceptance suite', runSuite, true));
    const r = panes.real;
    r.append(p('Simulate the real hardware problems the robot will meet.'));
    r.append(chk('IMU noise + encoder quantisation', 'noise'), slider('Latency (ms)', 'latency', 0, 50, 10), slider('Motor deadband (%)', 'deadband', 0, 20, 1));
    const dv = panes.drive;
    dv.append(slider('Cruise speed (m/s)', 'speed', 0.1, 0.5, 0.05, undefined, (v) => v.toFixed(2)), slider('Sonar stop (m)', 'stop', 0, 1, 0.05, undefined, (v) => v.toFixed(2)));
    dv.append(p('<b>Route program</b> (autonomous missions): moves run top to bottom.'));
    S.route.forEach((v, i) => {
      const s = document.createElement('select'); s.style.margin = '3px 0';
      STEPS.forEach((o) => { const op = document.createElement('option'); op.textContent = o; if (o === v) op.selected = true; s.append(op); });
      s.onchange = () => { S.route[i] = s.value; }; const row = document.createElement('div'); row.className = 'row'; row.innerHTML = `<span>Step ${i + 1}</span>`; row.append(s); row.append(document.createElement('span')); dv.append(row);
    });
    const a = panes.ai;
    a.append(p('Algorithm: <b>Augmented Random Search</b> (reinforcement learning). Reward = stay upright − lean² − drift² − effort. Every trial uses a robot with randomised mass, motors, friction and height.'));
    a.append(slider('Training rounds', 'rounds', 5, 30, 5), slider('Randomise physics %', 'rand', 0, 40, 5));
    a.append(btn('Train + evaluate', runTrain, true), btn('Run sim-to-real experiment', runGap));
    const cv = document.createElement('canvas'); cv.id = 'c_rew'; cv.style.cssText = 'width:100%;height:90px;background:#06182C;border:1px solid #1E3A57;border-radius:4px;margin-top:8px'; a.append(cv);
    const ar = document.createElement('div'); ar.id = 'airesult'; ar.className = 'note'; a.append(ar);
    const dp = panes.deploy;
    dp.append(p('Release pipeline: acceptance 6/6 → export firmware → tutor flashes the real Junji.'));
    dp.append(btn('Export firmware', runDeploy, true), btn('Copy', () => navigator.clipboard && navigator.clipboard.writeText($('fw').textContent)));
    const pre = document.createElement('pre'); pre.id = 'fw'; pre.textContent = '// not exported yet'; dp.append(pre);
    dp.append(p('<b>Safety checklist:</b> 1) wheels off the floor: lean forward → wheels spin forward. 2) Serial: tilt + when leaning forward. 3) Start at 50 % gains, hand under the robot, 40° cut-off on. 4) Retune slowly: the real robot differs from the twin.'));
    updateSpec();
  }
  function updateSpec() { const d = SIM.derive(Object.assign({}, SIM.P0, params())); const el = $('spec'); if (el) el.innerHTML = `Mass <b>${(d.M + d.mw).toFixed(3)} kg</b> · COM height <b>${(d.l * 1000).toFixed(0)} mm</b> · pitch inertia <b>${(d.I * 1e4).toFixed(2)}e-4 kg·m²</b>`; }
  function onChange(key) { if (['wheelD', 'batteries', 'motor', 'height'].includes(key)) { updateSpec(); buildRobot(); } }
  function showTab(id) { document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === id)); Object.entries(panes).forEach(([k, d]) => d.classList.toggle('on', k === id)); }

  // ---------------------------------------------------------------- 3D scene
  const view = $('view');
  const R = new THREE.WebGLRenderer({ antialias: true }); R.setPixelRatio(Math.min(2, devicePixelRatio));
  R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.9; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  view.prepend(R.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0B1E33'); scene.fog = new THREE.Fog('#0B1E33', 6, 16);
  const cam = new THREE.PerspectiveCamera(45, 1, 0.01, 60);
  scene.add(new THREE.HemisphereLight(0xdfefff, 0x203040, 0.45));
  const sun = new THREE.DirectionalLight(0xffffff, 1.0); sun.position.set(2, 5, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 15 }); scene.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: '#2E3E50', roughness: 0.85 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(40, 160, 0x4A6078, 0x4A6078); grid.position.y = 0.0005; scene.add(grid);
  const big = new THREE.GridHelper(40, 40, 0xEF8633, 0x7F9AB5); big.position.y = 0.001; scene.add(big);
  const M_ = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55, metalness: 0.05 }, o));
  let arenaGroup = new THREE.Group(); scene.add(arenaGroup);
  function buildArena(A) {
    scene.remove(arenaGroup); arenaGroup = new THREE.Group(); scene.add(arenaGroup);
    const wood = M_('#D49A5E', { roughness: 0.8 });
    A.boxes.forEach((b) => { const m = new THREE.Mesh(new THREE.BoxGeometry(2 * b.sx, b.h, 2 * b.sy), wood); m.position.set(b.x, b.h / 2, -b.y); m.castShadow = m.receiveShadow = true; arenaGroup.add(m); });
    A.ramps.forEach((rp) => {
      const L = rp.x1 - rp.x0, hmax = Math.tan((rp.ang * Math.PI) / 180) * L * 3 / 8, sh = new THREE.Shape();
      sh.moveTo(rp.x0, 0); sh.lineTo(rp.x0 + L * 3 / 8, hmax); sh.lineTo(rp.x0 + L * 5 / 8, hmax); sh.lineTo(rp.x1, 0); sh.lineTo(rp.x0, 0);
      const g = new THREE.ExtrudeGeometry(sh, { depth: rp.w, bevelEnabled: false }); g.translate(0, 0, -rp.w / 2);
      const m = new THREE.Mesh(g, wood); m.castShadow = m.receiveShadow = true; arenaGroup.add(m);
    });
    if (A.goal) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.2, 48), M_('#EF8633', { emissive: '#EF8633', emissiveIntensity: 0.4, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(A.goal.x, 0.003, -A.goal.y); arenaGroup.add(ring);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.4), M_('#002D5B')); pole.position.set(A.goal.x, 0.2, -A.goal.y); arenaGroup.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.07), M_('#EF8633', { side: THREE.DoubleSide })); flag.position.set(A.goal.x + 0.06, 0.36, -A.goal.y); arenaGroup.add(flag);
    }
  }
  // Junji model, matching the TinkerCAD design
  let bot, body, wl, wr;
  function buildRobot() {
    if (bot) scene.remove(bot);
    const pp = Object.assign({}, SIM.P0, params()), r = pp.wheel_r, bh = pp.body_h, bd = pp.body_d, bw = 0.10, z0 = -r + 0.012;
    bot = new THREE.Group(); body = new THREE.Group(); bot.add(body);
    const shell = new THREE.Mesh(new THREE.BoxGeometry(bd, bh, bw), M_('#9EA3F2', { roughness: 0.6 })); shell.position.y = z0 + bh / 2; body.add(shell);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(bd + 0.006, 0.006, bw + 0.006), M_('#7E83D6')); lip.position.y = z0 + bh; body.add(lip);
    for (let i = 0; i < pp.battery_n; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.065, 24), M_('#0D8FA0', { roughness: 0.35 }));
      c.rotation.x = Math.PI / 2; c.position.set((i - (pp.battery_n - 1) / 2) * 0.021, z0 + bh + 0.009, 0); body.add(c);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0091, 0.0091, 0.004, 24), M_('#E8E8E8', { metalness: 0.6 })); cap.rotation.x = Math.PI / 2; cap.position.set(c.position.x, c.position.y, 0.0325); body.add(cap);
    }
    [-1, 1].forEach((s) => {
      const mo = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.022, 0.02), M_('#F6C922')); mo.position.set(0, 0, s * (bw / 2 + 0.011)); body.add(mo);
      const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 24), M_('#D9DDE3', { metalness: 0.7, roughness: 0.25 }));
      eye.rotation.z = Math.PI / 2; eye.position.set(bd / 2 + 0.006, z0 + bh / 2 + 0.015, s * 0.013); body.add(eye);
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.002, 16), M_('#333')); mesh.rotation.z = Math.PI / 2; mesh.position.set(bd / 2 + 0.0125, eye.position.y, s * 0.013); body.add(mesh);
    });
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.002, 0.02), M_('#1D5FA8')); pcb.position.set(bd / 2 + 0.002, z0 + bh / 2 + 0.015, 0); pcb.rotation.z = Math.PI / 2; body.add(pcb);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.003, 12, 12), M_('#EF8633', { emissive: '#EF8633', emissiveIntensity: 1 })); led.position.set(bd / 2 + 0.001, z0 + bh - 0.01, -0.03); body.add(led);
    function wheel(s) {
      const w = new THREE.Group();
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.026, 36), M_('#202124', { roughness: 0.95 })); tyre.rotation.x = Math.PI / 2; w.add(tyre);
      for (let k = 0; k < 18; k++) { const tr = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.004, 0.027), M_('#2B2C30')); const a = (k / 18) * Math.PI * 2; tr.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); tr.rotation.z = a; w.add(tr); }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, 0.028, 24), M_('#F6C922')); hub.rotation.x = Math.PI / 2; w.add(hub);
      const sp = new THREE.Mesh(new THREE.BoxGeometry(r * 0.9, 0.004, 0.029), M_('#C9A010')); w.add(sp);
      w.position.z = s * pp.track / 2; w.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return w;
    }
    wl = wheel(-1); wr = wheel(1); bot.add(wl, wr);
    body.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(bot); placeBot();
  }

  // ---------------------------------------------------------------- simulation state
  let sim = null, brainFn = null, brain = null, running = false, acc = 0, pushes = [], keys = {};
  function arena() { return SIM.ARENAS[M[cur].arena]; }
  function routeSteps() {
    const out = [];
    for (const n of S.route) { if (n === '-') continue; const w = n.split(' '); if (w[0] === 'forward' || w[0] === 'back') out.push([w[0], +w[1]]); else if (w[0] === 'turn') out.push([w[1], +w[2]]); else if (w[0] === 'wait') out.push(['wait', +w[1]]); }
    return out;
  }
  function newSim() {
    const m = M[cur];
    sim = new SIM.Robot({ arena: m.arena, noise: S.noise || m.mode === 'route' || m.mode === 'teleop', latency: S.latency / 10, deadband: S.deadband / 100, params: params(), seed: (Math.random() * 1e9) | 0, tilt0: 2 });
    brain = new SIM.Brain(m.mode === 'route' || m.mode === 'teleop' || m.mode === 'train' ? (S.trained && m.mode === 'train' ? S.trained : (S.suite && S.suite.every((x) => x.ok)) ? S.gains : SIM.GAINS) : S.gains, params());
    if (m.mode === 'off') brainFn = () => [0, 0];
    else if (m.mode === 'route') { const rt = new SIM.Route(m.route || routeSteps(), brain, { stop: S.stop, speed: S.speed }); brainFn = rt.fn(); }
    else if (m.mode === 'teleop') brainFn = (s) => { const f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0), t = (keys.a || keys.arrowleft ? 1 : 0) - (keys.d || keys.arrowright ? 1 : 0); brain.command(f * 0.3, t * 1.6); return brain.step(s); };
    else brainFn = brain.fn();
    pushes = (m.pushes || []).map((x) => x.slice());
    placeBot(); drawCharts();
  }
  function placeBot() {
    if (!bot || !sim) return;
    const y = sim.height ? sim.height() : 0;
    bot.position.set(sim.X, SIM.P0.wheel_r * (S.wheelD / 65) + y, -sim.Y); bot.rotation.set(0, sim.psi, 0);
    body.rotation.z = -sim.th;
    const r = S.wheelD / 2000, ang = -(sim.x / r);
    const turn = (sim.psi * (SIM.P0.track / 2)) / r;
    wl.rotation.z = ang + turn; wr.rotation.z = ang - turn;
  }

  // ---------------------------------------------------------------- headless tools
  function runSuite() {
    S.suite = SIM.testSuite(S.gains, { params: params() });
    $('suite').innerHTML = '<table>' + S.suite.map((r) => `<tr><td>${r.name}</td><td class="${r.ok ? 'ok' : 'bad'}">${r.ok ? 'PASS' : 'FAIL'}</td><td>${r.m.survived ? 'RMS ' + r.m.rmsTilt + '°' : 'fell ' + r.m.time + ' s'}</td></tr>`).join('') + `</table><div class="note">Score <b>${S.suite.filter((r) => r.ok).length}/6</b></div>`;
    if (M[cur].mode === 'suite') { judge(null); start(); }
  }
  function lineChart(cv, series, colors, lo, hi) {
    const w = (cv.width = cv.clientWidth * devicePixelRatio), h = (cv.height = cv.clientHeight * devicePixelRatio), g = cv.getContext('2d');
    g.clearRect(0, 0, w, h); g.strokeStyle = '#1E3A57'; g.lineWidth = 1; g.beginPath(); const z = h - ((0 - lo) / (hi - lo)) * h; g.moveTo(0, z); g.lineTo(w, z); g.stroke();
    series.forEach((s, k) => { if (!s.length) return; g.strokeStyle = colors[k]; g.lineWidth = 1.6 * devicePixelRatio; g.beginPath(); s.forEach((v, i) => { const x = (i / Math.max(1, s.length - 1)) * w, y = h - ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * h; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); });
  }
  function runTrain() {
    const out = $('airesult'), hist = []; out.textContent = 'Training…';
    const gen = SIM.train([3, 0.1, 0, 0.5], S.rounds, S.rand / 100, (Math.random() * 1e6) | 0);
    (function step() {
      const n = gen.next();
      if (!n.done) { hist.push(n.value.reward); S.trained = n.value.gains; lineChart($('c_rew'), [hist], ['#EF8633'], Math.min(...hist, 0) - 0.05, Math.max(...hist, 0.5) + 0.05); out.innerHTML = `Round ${n.value.it}/${S.rounds} · reward ${n.value.reward.toFixed(3)} · gains [${n.value.gains.join(', ')}]`; setTimeout(step, 30); return; }
      S.gate = SIM.evaluate(S.trained, 20, 0.2, 3).rate;
      out.innerHTML += `<br><b>Evaluation gate: ${(S.gate * 100).toFixed(0)} %</b> of 20 randomised robots → ${S.gate >= 0.9 ? '<span style="color:#3FC79A">READY FOR THE REAL ROBOT</span>' : '<span style="color:#E65C5C">NOT READY, train again / change randomisation</span>'}`;
      if (M[cur].mode === 'train') { judge(null); start(); }
    })();
  }
  function runGap() {
    const out = $('airesult'); out.textContent = 'Training brain A (exact robot) and brain B (randomised), then testing on the real fleet…';
    setTimeout(() => {
      let a, b; const seed = (Math.random() * 1e6) | 0;
      for (const x of SIM.train([3, 0.1, 0, 0.5], 20, 0, seed)) a = x; for (const x of SIM.train([3, 0.1, 0, 0.5], 20, Math.max(0.2, S.rand / 100), seed)) b = x;
      const ra = SIM.evaluateReal(a.gains), rb = SIM.evaluateReal(b.gains);
      const g = S.gap || { runs: 0, A: [], B: [] }; g.runs++; g.A.push(ra); g.B.push(rb);
      g.a = g.A.reduce((x, y) => x + y) / g.runs; g.b = g.B.reduce((x, y) => x + y) / g.runs; S.gap = g;
      out.innerHTML = '<table><tr><td>Run</td><td>A · exact robot</td><td>B · randomised ±' + Math.max(20, S.rand) + ' %</td></tr>' +
        g.A.map((v, i) => `<tr><td>${i + 1}</td><td>${(v * 100).toFixed(0)} %</td><td>${(g.B[i] * 100).toFixed(0)} %</td></tr>`).join('') +
        `<tr><td><b>Mean</b></td><td><b>${(g.a * 100).toFixed(0)} %</b></td><td><b>${(g.b * 100).toFixed(0)} %</b></td></tr></table><div class="note">% of 20 “real” robots that stayed up through a 3 N push. Run it again to collect more evidence.</div>`;
      if (M[cur].mode === 'gap') judge(null);
    }, 50);
  }
  function runDeploy() {
    if (!S.suite) runSuite();
    $('fw').textContent = S.suite.every((r) => r.ok) ? SIM.firmware(S.gains, params()) : '// RELEASE BLOCKED: acceptance suite is not 6/6.\n// Fix the controller in the Controller tab first.';
    if (M[cur].mode === 'deploy') judge(null);
  }

  // ---------------------------------------------------------------- run loop + judging
  function start() { newSim(); running = true; acc = 0; $('status').style.display = 'none'; $('k_st').textContent = 'RUNNING'; }
  function stop() { running = false; }
  function judge(m) {
    const ms = M[cur], st = ms.chk(m), msg = ms.msg(m);
    store.stars[cur] = Math.max(store.stars[cur] || 0, st); store.results[cur] = msg; save(); drawMissions();
    const s = $('status'); s.style.display = 'block'; s.style.background = st ? '#3FC79A' : '#E65C5C'; s.style.color = '#04121f';
    s.innerHTML = (st ? '★'.repeat(st) + '☆'.repeat(3 - st) + ' MISSION PASSED · ' : 'NOT YET · ') + msg;
  }
  function frame(dt) {
    if (!running || !sim) return;
    acc += dt * +$('ts').value; const m = M[cur];
    while (acc >= 0.01 && running) {
      acc -= 0.01;
      pushes.forEach((pu) => { if (pu.length === 2 && sim.t >= pu[0]) { sim.push(pu[1]); pu.push(1); } });
      sim.control(brainFn);
      const T = m.T || 8;
      const done = sim.t >= T || (sim.fell && sim.t > sim.fell.t + 0.8) || (m.mode === 'teleop' && sim.reached !== null) || (m.arena !== 'empty' && m.arena !== 'wall' && sim.reached !== null && sim.t > sim.reached + 0.5);
      if (done) { running = false; $('k_st').textContent = sim.fell ? 'FALLEN' : 'DONE'; if (['off', 'brain', 'route', 'teleop'].includes(m.mode)) judge(sim.metrics()); }
    }
  }
  function drawCharts() {
    if (!sim) return; const L = sim.log, n = L.t.length, k = Math.max(0, n - 800);
    lineChart($('c_tilt'), [L.tilt.slice(k)], ['#EF8633'], -20, 20);
    lineChart($('c_u'), [L.uL.slice(k), L.uR.slice(k)], ['#EF8633', '#E6EEF6'], -1.05, 1.05);
    lineChart($('c_s'), [L.sonar.slice(k)], ['#3FC79A'], 0, 4.1);
  }
  function hud() {
    if (!sim) return;
    $('k_t').textContent = sim.t.toFixed(2) + ' s'; $('k_tilt').textContent = ((sim.th * 180) / Math.PI).toFixed(1) + '°';
    $('k_v').textContent = sim.v.toFixed(2) + ' m/s'; const so = sim.sonarTrue(); $('k_s').textContent = so >= 3.99 ? '> 4 m' : so.toFixed(2) + ' m';
    $('k_u').textContent = sim.uL.toFixed(2) + ' / ' + sim.uR.toFixed(2);
    if (running && sim.fell) $('k_st').textContent = 'FALLEN';
  }

  // ---------------------------------------------------------------- camera
  let camMode = 'chase', orb = { a: -0.9, e: 0.45, d: 1.1 }, drag = null;
  document.querySelectorAll('.cams button').forEach((b) => (b.onclick = () => { camMode = b.dataset.c; document.querySelectorAll('.cams button').forEach((x) => x.classList.toggle('on', x === b)); }));
  R.domElement.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; if (camMode === 'chase') { camMode = 'orbit'; document.querySelectorAll('.cams button').forEach((x) => x.classList.toggle('on', x.dataset.c === 'orbit')); } });
  addEventListener('pointerup', () => (drag = null));
  addEventListener('pointermove', (e) => { if (!drag) return; orb.a -= (e.clientX - drag[0]) * 0.006; orb.e = Math.max(0.05, Math.min(1.45, orb.e + (e.clientY - drag[1]) * 0.005)); drag = [e.clientX, e.clientY]; });
  R.domElement.addEventListener('wheel', (e) => { e.preventDefault(); orb.d = Math.max(0.3, Math.min(8, orb.d * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });
  const tgt = new THREE.Vector3(), cp = new THREE.Vector3();
  function updateCam() {
    if (!bot) return; tgt.set(bot.position.x, 0.06, bot.position.z);
    if (camMode === 'chase') { const ps = sim ? sim.psi : 0; cp.set(tgt.x - Math.cos(ps) * 0.75 + Math.sin(ps) * 0.35, 0.38, tgt.z + Math.sin(ps) * 0.75 + Math.cos(ps) * 0.35); cam.position.lerp(cp, 0.08); }
    else if (camMode === 'orbit') cam.position.set(tgt.x + orb.d * Math.cos(orb.e) * Math.cos(orb.a), tgt.y + orb.d * Math.sin(orb.e), tgt.z + orb.d * Math.cos(orb.e) * Math.sin(orb.a));
    else if (camMode === 'top') { cam.position.set(tgt.x + 0.001, 4.2, tgt.z); tgt.set(Math.max(tgt.x, 1.7), 0, 0); }
    else cam.position.set(tgt.x, 0.35, 2.6);
    cam.lookAt(tgt); sun.position.set(tgt.x + 2, 5, tgt.z + 3); sun.target.position.copy(tgt);
  }
  addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { keys[k] = true; if (M[cur].mode === 'teleop') e.preventDefault(); } });
  addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

  // ---------------------------------------------------------------- missions list + brief
  function drawMissions() {
    const box = $('missions'); box.innerHTML = '';
    M.forEach((m, i) => {
      const d = document.createElement('div'); const st = store.stars[i] || 0;
      d.className = 'mis' + (i === cur ? ' on' : '') + (st ? ' done' : '');
      d.innerHTML = `<div class="n">${i + 1}</div><div><div class="t">${m.t}</div><div class="s">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</div></div>`;
      d.onclick = () => select(i); box.append(d);
    });
    const tot = Object.values(store.stars).reduce((a, b) => a + b, 0);
    $('progbar').style.width = ((100 * tot) / (3 * M.length)).toFixed(0) + '%';
    $('progtxt').textContent = `${tot} / ${3 * M.length} stars · ${Object.values(store.stars).filter((x) => x).length} / ${M.length} missions`;
    $('who').textContent = name ? name + ' · Junji engineering team' : 'Junji engineering team';
  }
  function select(i) {
    cur = i; store.cur = i; save(); const m = M[i];
    $('brief').innerHTML = `<h2>Mission ${i + 1} · ${m.t}</h2><p>${m.b}</p><p class="crit">${m.c}</p>` + (store.results[i] ? `<p class="note">Last result: ${store.results[i]}</p>` : '');
    $('run').textContent = { suite: '▶ Run acceptance suite', train: '▶ Train + evaluate', gap: '▶ Run experiment', deploy: '▶ Export firmware' }[m.mode] || '▶ Run';
    showTab(m.tab); buildArena(arena()); stop(); newSim(); $('status').style.display = 'none'; $('k_st').textContent = 'READY'; drawMissions();
  }
  $('run').onclick = () => { const m = M[cur]; if (m.mode === 'suite') runSuite(); else if (m.mode === 'train') runTrain(); else if (m.mode === 'gap') runGap(); else if (m.mode === 'deploy') runDeploy(); else start(); };
  $('reset').onclick = () => { stop(); newSim(); $('status').style.display = 'none'; $('k_st').textContent = 'READY'; };
  $('pushF').onclick = () => sim && sim.push(3); $('pushB').onclick = () => sim && sim.push(-3);
  $('report').onclick = () => {
    const lines = [`JUNJI SIM LAB · LAB REPORT`, `Engineer: ${name || '(name)'}    Date: ${new Date().toLocaleString()}`, '', `Controller gains: KP ${S.gains[0]}  KD ${S.gains[1]}  KX ${S.gains[2]}  KV ${S.gains[3]}`,
      `Hardware: wheel ${S.wheelD} mm · ${S.batteries} cells · motor ×${S.motor} · height ${S.height} cm`, S.trained ? `AI-trained gains: ${S.trained.join(', ')} · gate ${S.gate !== null ? (S.gate * 100).toFixed(0) + '%' : '-'}` : '', '',
      ...M.map((m, i) => `${String(i + 1).padStart(2)}. ${m.t.padEnd(38)} ${'★'.repeat(store.stars[i] || 0).padEnd(3, '·')}  ${store.results[i] || ''}`)];
    const txt = lines.join('\n');
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = `Junji_SimLab_Report_${(name || 'engineer').replace(/\W+/g, '_')}.txt`; a.click(); } catch (e) {}
    const st = $('status'); st.style.display = 'block'; st.style.background = '#EF8633'; st.style.color = '#1A0E00';
    Promise.resolve(navigator.clipboard && navigator.clipboard.writeText(txt)).then(() => { st.textContent = 'Lab report copied: paste it into KATE-D.'; }).catch(() => { st.textContent = 'Report ready: copy it from the Deploy tab.'; $('fw').textContent = txt; showTab('deploy'); });
  };

  // ---------------------------------------------------------------- boot
  function size() { const w = view.clientWidth, h = view.clientHeight; R.setSize(w, h, false); R.domElement.style.width = '100%'; R.domElement.style.height = '100%'; cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); }
  addEventListener('resize', size);
  buildPanes(); buildRobot(); select(cur); size();
  let last = performance.now(), chartT = 0;
  (function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    frame(dt); placeBot(); updateCam(); hud();
    if ((chartT += dt) > 0.1) { chartT = 0; drawCharts(); }
    R.render(scene, cam); requestAnimationFrame(loop);
  })(last);
  window.__simlab = { S, M, get sim() { return sim; }, select, start, runSuite, runTrain, runGap, runDeploy, store };
})();
