/* Week 4 — Junji Lab: vibe coding with AI helpers. Ask clearly, then check. */
(function () {
  'use strict';
  if (!RA.requireProfile()) return;
  const h = RA.h, T = RA.T, A = RA.age();
  const W = RA.world({ skyTop: 0x16305a, skyBottom: 0x9cc3e6, cam: [0, 4, 10], dist: 11, pitch: 0.2, yaw: 0.3, target: [0, 1.6, 0], groundTint: 0x445566, hemi: 0.7, fogNear: 40, fogFar: 120, fog: 0x9cc3e6, shadowSize: 14 });
  const THREE = W.THREE;
  RA.props.ground(W, 'lab', 160);

  // ------------------------------------------------------------ simulation lab (digital-twin style)
  const lab = new THREE.Group(); W.scene.add(lab);
  const wallMat = RA.mat('#112240', { roughness: 0.6 });
  const backWall = RA.mesh(new THREE.BoxGeometry(34, 9, 0.4), wallMat); backWall.position.set(0, 4.5, -9); lab.add(backWall);
  [-17, 17].forEach((x) => { const w = RA.mesh(new THREE.BoxGeometry(0.4, 9, 18), wallMat); w.position.set(x, 4.5, 0); lab.add(w); });
  for (let i = -15; i <= 15; i += 5) { const strip = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: 0xbfe3ff })); strip.position.set(i, 8.6, -8.7); lab.add(strip); }
  const sign = W.label('JUNJI LAB · SIMULATOR', { w: 7, bg: '#EF8633', fg: '#fff' }); sign.position.set(0, 6.2, -8.6); lab.add(sign);
  // test track with rails and distance marks
  const track = RA.mesh(RA.roundBox(14, 0.16, 3, 0.06), RA.mat('#DDE9F2', { roughness: 0.3, metalness: 0.1 })); track.position.set(0, 0.08, 0); lab.add(track);
  [-1.5, 1.5].forEach((z) => { const r = RA.mesh(new THREE.BoxGeometry(14, 0.12, 0.12), RA.mat('#002D5B', { metalness: 0.6, roughness: 0.3 })); r.position.set(0, 0.22, z); lab.add(r); });
  for (let m = -6; m <= 6; m++) { const t = RA.mesh(new THREE.BoxGeometry(0.04, 0.02, 3), RA.mat(m === 0 ? '#EF8633' : '#6EAADC')); t.position.set(m, 0.17, 0); lab.add(t); }
  const chargerPad = RA.mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 32), RA.mat('#EF8633', { emissive: '#EF8633', emissiveIntensity: 0.6 })); chargerPad.position.set(1, 0.2, 0); chargerPad.visible = false; lab.add(chargerPad);
  // side consoles with screens
  [[-11, -6, 0.5], [11, -6, -0.5]].forEach(([x, z, r]) => { const c = RA.mesh(RA.roundBox(4, 2.4, 1.2, 0.12), RA.mat('#162844')); c.position.set(x, 1.2, z); c.rotation.y = r; lab.add(c); const s = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.6), new THREE.MeshBasicMaterial({ color: 0x1d4f86 })); s.position.set(x + Math.sin(r) * 0.62, 1.7, z + Math.cos(r) * 0.62); s.rotation.y = r; lab.add(s); });
  // wind fan
  const fan = new THREE.Group(); const ring = RA.mesh(new THREE.TorusGeometry(1, 0.12, 10, 32), RA.mat('#4C616C', { metalness: 0.6 })); fan.add(ring);
  const blades = new THREE.Group(); for (let i = 0; i < 3; i++) { const b = RA.mesh(new THREE.BoxGeometry(0.25, 0.9, 0.05), RA.mat('#EF8633')); b.position.y = 0.45; const p = new THREE.Group(); p.rotation.z = (i * Math.PI * 2) / 3; p.add(b); blades.add(p); } fan.add(blades);
  fan.position.set(-6.5, 1.4, 0); fan.rotation.y = Math.PI / 2; fan.visible = false; lab.add(fan);

  const junji = RA.junji(); junji.position.y = 0.16; junji.rotation.y = Math.PI / 2; lab.add(junji);   // drives along +x = "forward"
  const tag = W.label('tilt 0°', { w: 2.6 }); tag.position.set(0, 3.2, 0); lab.add(tag);
  // sensor ray (shows the tilt sensor reading like a sim overlay)
  const rayMat = new THREE.LineBasicMaterial({ color: 0x6eeaff });
  const rayGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 2, 0)]);
  const ray = new THREE.Line(rayGeo, rayMat); lab.add(ray);
  const pushArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(-2.2, 1.5, 0), 1.6, 0xD9483B, 0.5, 0.35); pushArrow.visible = false; lab.add(pushArrow);

  // ------------------------------------------------------------ live sim + plot
  let sim = null, brain = null, onEnd = null, simSpeed = 1, plot = null, T_END = 10;
  function startSim(b, opt = {}, cb, { speed = 1, T: tEnd = 10 } = {}) {
    brain = b; sim = new JunjiSim(opt); onEnd = cb; simSpeed = speed; T_END = tEnd; junji.mood('happy');
    fan.visible = !!opt.wind; if (plot) plot.reset();
  }
  function stopSim() { sim = null; brain = null; onEnd = null; }
  function drawJunji() {
    if (!sim) return;
    const tilt = sim.tiltDeg();
    junji.setLean(tilt); junji.position.x = RA.clamp(sim.x, -6.5, 6.5);
    const top = new THREE.Vector3(junji.position.x + Math.sin((tilt * Math.PI) / 180) * 2, 0.42 + Math.cos((tilt * Math.PI) / 180) * 2, 0);
    ray.geometry.setFromPoints([new THREE.Vector3(junji.position.x, 0.42, 0), top]);
    tag.position.x = junji.position.x; tag.set('tilt ' + tilt.toFixed(0) + '° · power ' + sim.power.toFixed(2), Math.abs(tilt) < 10 ? '#E6F6EC' : Math.abs(tilt) < 25 ? '#FFF1E5' : '#FCE9E7');
    pushArrow.visible = sim.pushNow; pushArrow.position.x = junji.position.x - 2.2;
  }
  function simTick(dt) {
    if (!sim) return;
    sim.step(dt * simSpeed, brain);
    junji.spin(sim.v * dt * simSpeed);
    drawJunji(); if (plot) plot.add(sim.t, sim.tiltDeg());
    if (fan.visible) blades.rotation.z += dt * 20;
    if (sim.fell) { const f = sim.fell; const cb = onEnd; stopSim(); junji.mood('sad'); junji.setLean(f.dir === 'forward' ? 85 : -85); RA.sfx.bad(); cb && cb({ ok: false, t: f.t, dir: f.dir }); return; }
    if (sim.t >= T_END) { const x = sim.x; const cb = onEnd; stopSim(); cb && cb({ ok: true, t: T_END, x }); }
  }
  function makePlot(parent) {
    const c = h('canvas', { width: 300, height: 110, style: { width: '100%', height: '110px', background: '#0B1628', borderRadius: '10px', display: 'block', marginTop: '8px' } });
    parent.append(c); const g = c.getContext('2d'); let pts = [];
    const draw = () => {
      g.clearRect(0, 0, 300, 110); g.strokeStyle = '#1d3a63'; g.lineWidth = 1;
      [-45, 0, 45].forEach((v) => { const y = 55 - v; g.beginPath(); g.moveTo(0, y); g.lineTo(300, y); g.stroke(); });
      g.fillStyle = '#6EAADC'; g.font = '10px Consolas'; g.fillText('tilt (°)  +45 = fallen forward', 4, 10); g.fillText('-45', 4, 106);
      g.strokeStyle = '#EF8633'; g.lineWidth = 2; g.beginPath();
      pts.forEach(([t, v], i) => { const x = (t / T_END) * 300, y = 55 - RA.clamp(v, -50, 50); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
    };
    plot = { add(t, v) { pts.push([t, v]); if (pts.length % 3 === 0) draw(); }, reset() { pts = []; draw(); } }; draw();
  }
  function resetJunji() { stopSim(); junji.position.x = 0; junji.setLean(0); junji.mood('happy'); tag.position.x = 0; tag.set('tilt 0°'); fan.visible = false; chargerPad.visible = false; pushArrow.visible = false; }

  // ------------------------------------------------------------ brains the "AI helper" can write
  const CODE = {
    good: (kp, kd) => ['KP = ' + kp + '   # react to the lean', 'KD = ' + kd + '  # react to the tipping speed', '', 'def junji_brain(senses):', '    # lean forward → positive power → wheels drive forward, under the lean', '    power = KP * senses.tilt + KD * senses.tilt_speed', '    return max(-1, min(1, power))  # keep power between -1 and 1'],
    minus: ['KP = 0.3  # react to the lean', 'KD = 0.01 # react to the tipping speed', '', 'def junji_brain(senses):', '    power = -(KP * senses.tilt + KD * senses.tilt_speed)', '    return max(-1, min(1, power))'],
    radians: ['import math', 'KP = 0.3', 'KD = 0.01', '', 'def junji_brain(senses):', '    tilt = math.radians(senses.tilt)  # convert to radians', '    power = KP * tilt + KD * senses.tilt_speed', '    print("tilt:", tilt, "power:", power)', '    return power'],
    vague: ['def balance(robot):', '    if robot.angle > 0:', '        robot.move_back()', '    else:', '        robot.move_forward()'],
  };
  const BRAINS = {
    good: (kp, kd) => (s) => kp * s.tilt + kd * s.tilt_speed,
    minus: (s) => -(0.3 * s.tilt + 0.01 * s.tilt_speed),
    radians: (s) => 0.3 * (s.tilt * Math.PI / 180) + 0.01 * s.tilt_speed,
    vague: (s) => (s.tilt > 0 ? -1 : 1),
  };
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const pyHL = (l) => l.replace(/("[^"]*")|(#.*$)|\b(def|return|import|if|else|print|max|min)\b|([^"#]+?)/g, (m, st, cm, kw) => st ? '<span class="st">' + esc(st) + '</span>' : cm ? '<span class="cm">' + esc(cm) + '</span>' : kw ? '<span class="kw">' + kw + '</span>' : esc(m));
  const codeHTML = (lines) => lines.map(pyHL).join('\n');

  // ------------------------------------------------------------ shared UI bits
  function panel(title) { const side = RA.side(); side.innerHTML = ''; side.append(h('b', { style: { color: 'var(--orange)' } }, title)); return side; }
  function betButtons(onBet) {
    const d = RA.dock(); d.innerHTML = '';
    d.append(h('div', { class: 'pill' }, T({ 2: '🤔 Guess first!', 4: '🎲 Bet before you test:' })));
    [['up', '🧍', T({ 2: 'Stays up' })], ['forward', '↘️', T({ 2: 'Falls forward' })], ['backward', '↙️', T({ 2: 'Falls backward' })]].forEach(([k, e, t]) => d.append(h('button', { class: 'tile', onclick: () => onBet(k) }, h('span', { class: 'e' }, e), t)));
  }
  const outcome = (r) => (r.ok ? 'up' : r.dir);

  // ======================================================================= missions
  const missions = [
    {
      id: 'be-brain', emoji: '🧠',
      title: { 1: 'Be Junji’s Brain!', 3: 'Be the Brain: sense, think, act' },
      story: { 1: 'Junji is wobbly! YOU are the brain. When Junji leans forward, press ➡️. When Junji leans back, press ⬅️. Keep Junji up!', 3: '100 times a second, Junji asks its brain: what now? Today YOU are the brain. Watch the tilt (sense), decide (think), drive the wheels (act). Keep Junji up for 10 seconds. The simulator is slowed down for you.' },
      learn: [{ t: { 1: 'Wheels go under the lean' }, p: { 1: 'Like balancing a broom on your hand: move your hand under it!', 3: 'Lean forward → drive forward, so the wheels get back under Junji. That is exactly what Junji’s brain must do.' } }],
      goal: { 1: 'Keep Junji standing! ⬅️ ➡️', 3: 'Hold ⬅️/➡️ (or the arrow keys) to keep Junji up for 10 s.' },
      proved: { 1: 'You were the robot’s brain: you sensed, thought and acted!', 3: 'You ran sense → think → act by hand. Junji’s real brain does the same with a formula, 100 times a second — far faster than a person.' },
      tip: { 1: 'Junji leans that way? Press that way!', 3: 'Drive TOWARDS the lean, gently. Small taps work better than holding.' },
      start(api) {
        resetJunji(); RA.clearUI(); W.orbit.target.set(0, 1.6, 0); W.orbit.dist = 11;
        const side = panel(T({ 1: 'Junji’s tilt', 3: 'Live sensor data' })); makePlot(side);
        const s = (api.s = { dir: 0 });
        const d = RA.dock();
        const hold = (v) => (e) => { s.dir = v; e.preventDefault(); };
        const mk = (v, e, t) => { const b = h('button', { class: 'tile ' + (v > 0 ? 'orange' : 'blue'), style: { minWidth: '150px' } }, h('span', { class: 'e' }, e), t); b.addEventListener('pointerdown', hold(v)); ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, hold(0))); return b; };
        d.append(mk(-1, '⬅️', T({ 1: 'Back', 3: 'Drive back' })), mk(1, '➡️', T({ 1: 'Forward', 3: 'Drive forward' })));
        s.key = (e) => { const v = e.type === 'keydown'; if (e.code === 'ArrowRight') s.dir = v ? 1 : 0; if (e.code === 'ArrowLeft') s.dir = v ? -1 : 0; };
        addEventListener('keydown', s.key); addEventListener('keyup', s.key);
        window.__w4brain = s;
        const go = () => startSim(() => s.dir * 0.5, { tilt0: 3 }, (r) => { if (r.ok) api.win(3, 'Junji stayed up for 10 seconds!'); else api.fail(T({ 1: 'Junji fell! Try again!', 3: 'Junji fell ' + r.dir + ' after ' + r.t.toFixed(1) + ' s' })); }, { speed: [0.15, 0.17, 0.19, 0.21, 0.24][A - 1] });
        setTimeout(go, 600);
      },
      stop(api) { removeEventListener('keydown', api.s.key); removeEventListener('keyup', api.s.key); stopSim(); },
      update(dt, api) { api.progress(sim ? sim.t / 10 : 0); },
    },
    {
      id: 'detective', emoji: '🕵️',
      title: { 1: 'Watch Junji', 3: 'Level 1 · Robot detective' },
      story: { 1: 'Let’s watch Junji with NO brain at all. Which way will Junji fall?', 3: 'The AI has never seen Junji, so it cannot know which way is forward or how hard to push. No AI yet: run experiments and find Junji’s rules yourself. Every fact you leave out, the AI will guess.' },
      learn: [{ t: { 3: 'Units · Directions · Limits' }, p: { 3: 'Is tilt in degrees? Does + power drive forward? Does + tilt mean leaning forward? What power can the motors take?' } }],
      goal: { 1: 'Watch, then answer!', 3: 'Run each experiment and answer what you saw.' },
      proved: { 1: 'With no brain, Junji falls over. Robots need a brain!', 3: 'You found Junji’s rules by experiment: tilt is in degrees, + tilt = leaning forward, + power drives forward, power goes from −1 to 1, the brain runs 100 times a second. This rules block goes in every prompt.' },
      tip: { 3: 'Watch the tilt number and the graph closely, then run the experiment again.' },
      start(api) { resetJunji(); RA.clearUI(); detectiveMission(api); },
      stop: () => stopSim(),
    },
    {
      id: 'prompt', emoji: '💬', ages: [2, 5],
      title: { 2: 'Tell the Helper Clearly', 4: 'Level 2 · Your first precise prompt' },
      story: { 2: 'An AI helper can write Junji’s brain — but only if you ask CLEARLY! Pick the clearest words for each part.', 4: 'Write a prompt with all four parts: What, Behaviour, Rules, Audience. Anything you leave out, the AI guesses — and guesses cause bugs. Then read the code, bet, and test.' },
      learn: [{ t: { 2: 'Ask clearly, then check' }, p: { 2: '"Make Junji balance" leaves a lot to guess. Give exact facts!', 4: 'VAGUE: "Make Junji balance." PRECISE: "Write a Python function called junji_brain(senses) that keeps a two-wheeled robot upright for 10 seconds. senses.tilt is the lean in degrees, + means forward. Return a power from −1 to 1. Simple code with a comment on each line for a beginner."' } }],
      goal: { 2: 'Pick one card for each part, then SEND.' },
      proved: { 2: 'Clear words → good code. You checked it by testing!', 4: 'A precise prompt (What, Behaviour, Rules, Audience) got a working brain. But you still read it, bet, and tested — the AI writes, YOU are responsible.' },
      tip: { 2: 'Pick the card with exact facts: numbers, units, which way is forward.' },
      start(api) { resetJunji(); RA.clearUI(); promptMission(api); },
      stop: () => stopSim(),
    },
    {
      id: 'spot-bug', emoji: '🐞', ages: [3, 5],
      title: { 3: 'Spot the Bug in Junji’s Brain' },
      story: { 3: 'This brain should keep Junji up. It runs with NO error… but Junji falls forward in 0.3 seconds! Tap the symbol that is the bug.' },
      learn: [{ t: { 3: 'Runs ≠ works' }, p: { 3: 'Code can run with no error and still be wrong. Only a test finds bugs like this.' } }],
      goal: { 3: 'Tap the bug in the code.' },
      proved: { 3: 'The minus sign drove the wheels AWAY from the lean. Removing it fixed Junji. The code ran with no error but was still wrong — only testing finds that.' },
      tip: { 3: 'Lean forward = positive tilt. What sign must the power have to drive forward?' },
      start(api) { resetJunji(); RA.clearUI(); bugMission(api); },
      stop: () => stopSim(),
    },
    {
      id: 'knobs', emoji: '🎛️',
      title: { 1: 'Magic Dials', 3: 'Tune the knobs: KP and KD' },
      story: { 1: 'Junji’s brain has two dials. Turn them until Junji stands for 10 seconds!', 3: 'K is the letter engineers use for a knob. KP = the lean knob: how hard to drive for each degree of lean. KD = the tipping knob: it stops the wobble. Nobody knows them in advance — you test, then turn the knob up or down.' },
      learn: [{ t: { 3: 'power = KP × tilt + KD × tilt_speed' }, p: { 3: 'Try it: KP = 0.1 and Junji leans 5° forward. 0.1 × 5 = 0.5 → half speed forward.' }, c: { 4: 'power = KP * senses.tilt + KD * senses.tilt_speed' } }],
      goal: { 1: 'Turn the dials, press TEST!', 3: 'Find knobs that keep Junji up 10 s. ⭐⭐⭐: also survive the 2 N push.' },
      proved: { 1: 'You tuned the robot until it worked!', 3: 'KP alone makes Junji wobble more and more until it falls. Adding KD damps the wobble. Testing and adjusting one knob at a time is how engineers tune robots.' },
      tip: { 1: 'Turn BOTH dials a little way up.', 3: 'KP alone (KD = 0) wobbles and falls. Give KD a small value like 0.02, and keep KP between 0.05 and 0.3.' },
      start(api) { resetJunji(); RA.clearUI(); knobMission(api); },
      stop: () => stopSim(),
    },
    {
      id: 'test-all', emoji: '✅', ages: [4, 5],
      title: { 4: 'Levels 3–4 · Push-proof, comeback & test_all' },
      story: { 4: 'Edge cases: a 2 N push (Level 3) and a 25° start forward AND backward (Level 4). After every change, run test_all — a new brain must still pass the old levels (regression).' },
      learn: [{ t: { 4: 'Normal · Edge · Regression' }, p: { 4: 'Normal: a small 2° lean. Edge: a big push or 25° start — where most bugs hide. Regression: a fix can break something that used to work.' } }],
      goal: { 4: 'Pass all 4 tests in test_all. Then try the board challenge: push = 3.' },
      proved: { 4: 'Your brain passed normal, edge and regression tests. At push = 3 the power hits its limit of 1: the motors cannot drive any harder, so Junji falls — a real limit, not a bug in the code.' },
      tip: { 4: 'If 25° fails, KP may be too big or KD too small. Change ONE knob, then run test_all again.' },
      start(api) { resetJunji(); RA.clearUI(); testAllMission(api); },
      stop: () => stopSim(),
    },
    {
      id: 'review', emoji: '🔍', ages: [5, 5],
      title: { 5: 'Code review: did the AI get it right?' },
      story: { 5: 'An AI wrote this from a prompt WITHOUT Junji’s rules. It runs. Junji falls at about 1.5 s. Find and fix the 3 bugs: units, printing 100 times a second, and power that can go above 1.' },
      learn: [{ t: { 5: 'Clues' }, p: { 5: 'Tilt is in degrees — what does math.radians(10) give? The brain runs 100 times a second — how many prints in 10 s? Can power go above 1?' } }],
      goal: { 5: 'Tap the 3 buggy lines to fix them, then TEST.' },
      proved: { 5: 'Converting to radians made Junji react 57 times too gently; 1000 prints flooded the output; with no clamp the power could go past ±1. You read code you didn’t write and fixed it — the key vibe-coding skill.' },
      tip: { 5: 'Look for: the radians line, the print line, and the return line with no max/min.' },
      start(api) { resetJunji(); RA.clearUI(); reviewMission(api); },
      stop: () => stopSim(),
    },
  ];

  // ------------------------------------------------------------ detective
  function detectiveMission(api) {
    const young = A <= 2;
    const EXP = young ? [
      { q: 'Which way will Junji fall?', run: () => startSim(() => 0, { tilt0: 2 }, end, { T: 3 }), opts: [['forward', '↘️ Forward'], ['backward', '↙️ Backward'], ['up', '🧍 Stays up']], ans: 'forward', fact: 'Junji leans a little forward, so with no brain it falls FORWARD.' },
    ] : [
      { q: 'Experiment 1.1: no brain, Junji starts at +2°. Which way does it fall, and how fast?', run: () => startSim(() => 0, { tilt0: 2 }, end, { T: 3 }), opts: [['forward', 'Forward, in under 1 s'], ['backward', 'Backward, in under 1 s'], ['slow', 'Forward, after 5 s']], ans: 'forward', fact: '+ tilt means leaning FORWARD. With no brain Junji falls forward in about 0.7 s.' },
      { q: 'Experiment 1.2: power = +0.5 for 1 second (Junji held upright). Which way do the wheels roll?', run: () => { startSim(() => 0.5, { tilt0: 0 }, end, { T: 1 }); sim.th = 0; sim.step = (function (orig) { return function (dt, b) { orig.call(this, dt, b); this.th = 0; this.w = 0; }; })(sim.step); }, opts: [['fwd', 'Forward (+x)'], ['back', 'Backward'], ['none', 'They don’t move']], ans: 'fwd', fact: '+ power drives the wheels FORWARD. Power runs from −1 (full back) to 1 (full forward).' },
      { q: 'Experiment 1.3: the sensor says tilt = 10. Is that 10 degrees or 10 radians?', run: () => startSim(() => 0, { tilt0: 10 }, end, { T: 2 }), opts: [['deg', '10 degrees (a small lean)'], ['rad', '10 radians (way past fallen)']], ans: 'deg', fact: 'Tilt is in DEGREES. 10 radians would be 573° — Junji would already be on the floor!' },
      { q: 'Experiment 1.4: how often does the brain run?', run: null, opts: [['100', '100 times a second'], ['1', 'Once a second'], ['10', '10 times a second']], ans: '100', fact: 'peek() shows times 0.01 s apart: the brain runs 100 times a second.' },
    ];
    const s = (api.s = { k: 0, mistakes: 0, facts: [] });
    const side = panel(T({ 1: 'What we found', 3: 'Your rules card' })); const facts = h('div', { class: 'code', style: { whiteSpace: 'pre-wrap' } }, '# Junji rules'); side.append(facts); makePlot(side);
    function end() { ask(true); }
    function ask(afterRun) {
      const e = EXP[s.k]; api.goal(e.q); api.progress(s.k / EXP.length);
      const d = RA.dock(); d.innerHTML = '';
      if (e.run && !afterRun) { d.append(h('button', { class: 'tile orange', onclick: () => { resetJunji(); e.run(); d.innerHTML = ''; d.append(h('div', { class: 'pill' }, '🔬 Watching…')); } }, h('span', { class: 'e' }, '▶️'), 'Run experiment')); return; }
      e.opts.forEach(([k, t]) => d.append(h('button', { class: 'chip', onclick: (ev) => {
        if (k !== e.ans) { s.mistakes++; RA.sfx.bad(); ev.currentTarget.classList.add('no'); return; }
        RA.sfx.good(); s.facts.push(e.fact); facts.textContent = '# Junji rules\n' + s.facts.map((f) => '• ' + f).join('\n'); s.k++;
        if (s.k >= EXP.length) { RA.data.rules = true; RA.save(); api.win(s.mistakes === 0 ? 3 : s.mistakes <= 2 ? 2 : 1, T({ 1: 'Great watching!', 3: 'Robot Detective — rules card earned!' })); }
        else { resetJunji(); ask(false); }
      } }, t)));
      if (e.run) d.append(h('button', { class: 'tile', onclick: () => { resetJunji(); e.run(); d.innerHTML = ''; } }, h('span', { class: 'e' }, '🔁'), 'Watch again'));
    }
    ask(false);
  }

  // ------------------------------------------------------------ prompt builder
  function promptMission(api) {
    const PARTS = [
      { k: 'what', name: 'What', opts: [{ t: 'Make it work.', good: false }, { t: 'Write a Python function called junji_brain(senses).', good: true }] },
      { k: 'beh', name: 'Behaviour', opts: [{ t: 'Keep Junji upright for 10 seconds from a 2° lean.', good: true }, { t: 'Make Junji balance.', good: false }] },
      { k: 'rules', name: 'Rules', opts: [{ t: '(no rules)', good: false }, { t: 'senses.tilt is the lean in DEGREES, + means forward. Return power from −1 to 1; + drives forward. It runs 100 times a second.', good: true }, { t: 'Use radians and push back against the lean.', good: false, bad: 'minus' }] },
      { k: 'aud', name: 'Audience', opts: [{ t: 'Simple code with a comment on each line for a beginner.', good: true }, { t: '(no audience)', good: false }] },
    ];
    const s = (api.s = { pick: {}, sends: 0 });
    const side = panel(T({ 2: 'Your message to the AI helper', 4: 'my_prompt = """' })); const promptEl = h('div', { style: { background: 'var(--container-low)', padding: '10px', borderRadius: '12px', minHeight: '80px', fontWeight: 600 } });
    const codeEl = h('div', { class: 'code', style: { marginTop: '8px', fontSize: '.78rem', display: 'none' } });
    side.append(promptEl, codeEl); makePlot(side);
    const drawPrompt = () => { promptEl.textContent = PARTS.map((p) => (s.pick[p.k] ? s.pick[p.k].t : '___')).filter((t) => !t.startsWith('(')).join(' '); };
    drawPrompt();
    const d = RA.dock();
    const choose = () => {
      d.innerHTML = '';
      PARTS.forEach((p) => d.append(h('div', { class: 'panel', style: { padding: '8px', maxWidth: '230px' } }, h('b', { style: { color: 'var(--orange)' } }, p.name),
        p.opts.map((o) => h('button', { class: 'chip' + (s.pick[p.k] === o ? ' sel' : ''), style: { fontSize: '.82rem', display: 'block', margin: '4px 0', textAlign: 'left' }, onclick: () => { s.pick[p.k] = o; drawPrompt(); choose(); } }, o.t)))));
      d.append(h('button', { class: 'tile orange', onclick: send }, h('span', { class: 'e' }, '📨'), 'SEND to AI'));
    };
    function send() {
      if (PARTS.some((p) => !s.pick[p.k])) { RA.ui.toast('Pick a card for every part!', 'var(--bad)'); return; }
      s.sends++;
      const missing = PARTS.filter((p) => !s.pick[p.k].good).map((p) => p.name);
      let kind = 'good';
      if (s.pick.rules.bad === 'minus') kind = 'minus'; else if (!s.pick.rules.good) kind = 'radians'; else if (!s.pick.what.good || !s.pick.beh.good) kind = 'vague';
      s.kind = kind; s.missing = missing;
      codeEl.style.display = 'block'; codeEl.innerHTML = '<span class="cm"># AI helper wrote:</span>\n' + codeHTML(kind === 'good' ? CODE.good(0.3, 0.02) : CODE[kind]);
      api.goal(T({ 2: 'Read the code. Will Junji stay up?', 4: 'Read it together. Bet: up, forward or backward?' }));
      betButtons((bet) => {
        resetJunji(); RA.dock().innerHTML = ''; RA.dock().append(h('div', { class: 'pill' }, '🔬 Testing…'));
        startSim(kind === 'good' ? BRAINS.good(0.3, 0.02) : BRAINS[kind], { tilt0: 2 }, (r) => {
          const res = outcome(r), betOK = bet === res;
          if (r.ok && kind === 'good' && missing.length === 0) { api.win(s.sends === 1 && betOK ? 3 : betOK ? 2 : 1, 'Brain Builder — Level 2 passed!' + (betOK ? ' And your bet was right!' : '')); return; }
          RA.ui.card({ emoji: r.ok ? '🤏' : '💥', title: r.ok ? 'It stood up… but your prompt has gaps' : 'Junji fell ' + r.dir + ' after ' + r.t.toFixed(1) + ' s', body: [
            'Your bet: ' + bet + (betOK ? ' ✅' : ' ❌'),
            missing.length ? T({ 2: 'Your message was missing clear words for: <b>' + missing.join(', ') + '</b>. The AI guessed!', 4: 'Missing or vague parts: <b>' + missing.join(', ') + '</b>. The AI filled the gaps with guesses.' }) : '',
            kind === 'radians' ? 'Without the rules, the AI converted to radians: Junji reacted 57 times too gently.' : kind === 'minus' ? 'You told it to push AGAINST the lean — the wheels drive away from the fall.' : kind === 'vague' ? 'It wrote a function with the wrong name that slams full power — it can’t even plug into Junji.' : '',
            T({ 4: 'Follow-up prompt: "I expected ___, but ___ happened." Fix the prompt and send again.' })], buttons: [{ label: 'Fix my prompt', onclick: choose }] });
        });
      });
    }
    choose();
  }

  // ------------------------------------------------------------ spot the bug (the minus sign)
  function bugMission(api) {
    const s = (api.s = { tries: 0 });
    const side = panel('def junji_brain(senses):'); makePlot(side);
    const tokens = ['power', ' = ', '-', '(', 'KP', ' * ', 'senses.tilt', ' + ', 'KD', ' * ', 'senses.tilt_speed', ')'];
    const codeBox = h('div', { class: 'code', style: { whiteSpace: 'normal', lineHeight: '2' } });
    codeBox.append(h('div', { html: '<span class="cm">KP = 0.3  # react to the lean</span><br><span class="cm">KD = 0.01 # react to the tipping speed</span>' }));
    const line = h('div', { style: { paddingLeft: '20px' } });
    tokens.forEach((t, i) => line.append(h('button', { style: { font: 'inherit', background: 'transparent', color: '#E9F6FD', border: '1px dashed rgba(110,170,220,.5)', borderRadius: '6px', padding: '0 4px', margin: '1px' }, onclick: (e) => tap(i, e.currentTarget) }, t)));
    codeBox.append(line, h('div', { style: { paddingLeft: '20px' }, html: '<span class="kw">return</span> max(-1, min(1, power))' }));
    side.insertBefore(codeBox, side.children[1]);
    // show the fall first
    api.goal('Watch the test first…');
    setTimeout(() => startSim(BRAINS.minus, { tilt0: 2 }, (r) => { api.goal('Junji fell ' + r.dir + ' in ' + r.t.toFixed(1) + ' s! Tap the bug in the code.'); }), 500);
    function tap(i, el) {
      if (sim) return; s.tries++;
      if (tokens[i] !== '-') { RA.sfx.bad(); el.style.background = 'rgba(217,72,59,.5)'; RA.ui.toast('Not that one — think about the direction!', 'var(--bad)'); return; }
      RA.sfx.good(); el.style.textDecoration = 'line-through'; el.style.background = 'rgba(46,158,91,.6)';
      api.goal('Bug removed! Testing the fixed brain…'); resetJunji();
      startSim(BRAINS.good(0.3, 0.01), { tilt0: 2 }, (r) => { if (r.ok) api.win(s.tries === 1 ? 3 : s.tries <= 3 ? 2 : 1, 'Fixed it! Junji stays up.'); else api.fail('Still falling'); });
    }
  }

  // ------------------------------------------------------------ knob tuner
  function knobMission(api) {
    const s = (api.s = { kp: 0.05, kd: 0, runs: 0 });
    const side = panel(T({ 1: 'Junji’s dials', 3: 'Knobs' }));
    const mkSlider = (key, label, max, step, emoji) => {
      const out = h('b', {}, String(s[key]));
      const inp = h('input', { type: 'range', min: 0, max, step, value: s[key], style: { width: '100%', accentColor: '#EF8633', height: '28px' }, 'aria-label': label });
      inp.addEventListener('input', () => { s[key] = +inp.value; out.textContent = A <= 2 ? '' : inp.value; codeEl.innerHTML = codeHTML(CODE.good(s.kp, s.kd)); });
      if (A <= 2) out.textContent = '';
      return h('div', { style: { margin: '8px 0' } }, h('div', { style: { display: 'flex', justifyContent: 'space-between', fontWeight: 800 } }, h('span', {}, emoji + ' ' + label), out), inp);
    };
    const codeEl = h('div', { class: 'code', style: { fontSize: '.72rem', display: A >= 4 ? 'block' : 'none' } }, '');
    side.append(mkSlider('kp', T({ 1: 'Lean dial', 3: 'KP · lean knob' }), 0.6, 0.01, '🎚️'), mkSlider('kd', T({ 1: 'Wobble dial', 3: 'KD · tipping knob' }), 0.1, 0.002, '🎛️'), codeEl);
    codeEl.innerHTML = codeHTML(CODE.good(s.kp, s.kd));
    makePlot(side);
    const log = h('div', { style: { fontSize: '.85rem', marginTop: '6px' } }); side.append(log);
    const d = RA.dock();
    const run = (push) => {
      if (sim) return; s.runs++; resetJunji();
      const kp = s.kp, kd = s.kd;
      startSim(BRAINS.good(kp, kd), { tilt0: 2, push: push ? 2 : 0, pushAt: 3 }, (r) => {
        log.prepend(h('div', {}, (r.ok ? '✅' : '❌') + ' KP ' + kp + ', KD ' + kd + (push ? ', push 2 N' : '') + ' → ' + (r.ok ? 'up 10 s' : 'fell ' + r.dir + ' at ' + r.t.toFixed(1) + ' s')));
        if (!r.ok) { RA.ui.toast(T({ 1: 'Junji fell! Turn the dials.', 3: 'Fell at ' + r.t.toFixed(1) + ' s — change one knob.' }), 'var(--bad)'); return; }
        if (push || A <= 2) api.win(3, push ? 'Push-proof! Junji survived a 2 N push.' : 'Junji stood for 10 seconds!');
        else RA.ui.card({ emoji: '🧍', title: 'Up for 10 seconds!', body: ['Now the tough test: a 2 newton push at 3 s. Survive it for ⭐⭐⭐, or keep 2 stars.'], buttons: [{ label: 'Keep ⭐⭐', cls: 'white', onclick: () => api.win(2, 'Junji balanced for 10 s!') }, { label: 'Push test 👊', onclick: () => run(true) }] });
      });
    };
    d.append(h('button', { class: 'tile orange', onclick: () => run(false) }, h('span', { class: 'e' }, '▶️'), T({ 1: 'TEST', 3: 'TEST 10 s' })));
    if (A >= 3) d.append(h('button', { class: 'tile', onclick: () => run(true) }, h('span', { class: 'e' }, '👊'), 'Push test 2 N'));
    window.__w4knobs = s;
  }

  // ------------------------------------------------------------ test_all
  const LEVELS = [
    { n: 'Level 2 · stand 10 s (2°)', o: { tilt0: 2 } },
    { n: 'Level 3 · 2 N push', o: { tilt0: 2, push: 2, pushAt: 3 } },
    { n: 'Level 4 · comeback from +25°', o: { tilt0: 25 } },
    { n: 'Level 4 · comeback from −25°', o: { tilt0: -25 } },
  ];
  function testAllMission(api) {
    const s = (api.s = { kp: 0.3, kd: 0.005, runs: 0 });
    const side = panel('Your brain');
    const codeEl = h('div', { class: 'code', style: { fontSize: '.72rem' } });
    const sl = (key, label, max, step) => { const out = h('b', {}, String(s[key])); const inp = h('input', { type: 'range', min: 0, max, step, value: s[key], style: { width: '100%', accentColor: '#EF8633' }, 'aria-label': label }); inp.addEventListener('input', () => { s[key] = +inp.value; out.textContent = inp.value; codeEl.innerHTML = codeHTML(CODE.good(s.kp, s.kd)); }); return h('div', {}, h('div', { style: { display: 'flex', justifyContent: 'space-between', fontWeight: 800 } }, label, out), inp); };
    side.append(sl('kp', 'KP', 0.6, 0.01), sl('kd', 'KD', 0.1, 0.002), codeEl); codeEl.innerHTML = codeHTML(CODE.good(s.kp, s.kd));
    const res = h('div', { style: { marginTop: '8px' } }); side.append(res); makePlot(side);
    const d = RA.dock();
    d.append(h('button', { class: 'tile orange', onclick: () => {
      s.runs++; const brain = BRAINS.good(s.kp, s.kd);
      const results = LEVELS.map((L) => ({ L, r: JunjiSim.run(brain, L.o) }));
      res.innerHTML = ''; results.forEach(({ L, r }) => res.append(h('div', { style: { padding: '4px 8px', borderRadius: '8px', margin: '3px 0', background: r.ok ? '#E6F6EC' : '#FCE9E7', fontSize: '.85rem' } }, (r.ok ? '✅ ' : '❌ ') + L.n + (r.ok ? '' : ' — fell ' + r.dir + ' at ' + r.t.toFixed(1) + ' s'))));
      const pass = results.filter((x) => x.r.ok).length; api.progress(pass / 4);
      // replay the hardest failing (or the 25° test) in 3D
      const show = results.find((x) => !x.r.ok) || results[2];
      resetJunji(); startSim(brain, show.L.o, () => {
        if (pass === 4) RA.ui.card({ emoji: '🏆', title: 'test_all: 4 / 4 passed!', body: ['Board challenge: push_challenge(junji_brain, push=3). Try it to see a real limit.'], buttons: [{ label: 'Push = 3 👊', onclick: () => { resetJunji(); startSim(brain, { tilt0: 2, push: 3, pushAt: 3 }, (r) => api.win(s.runs <= 2 ? 3 : 2, r.ok ? 'Wow — even push 3!' : 'test_all passed! Push 3 is too much for the motors.')); } }] });
        else RA.ui.toast(pass + ' / 4 passed — change one knob', 'var(--orange)');
      });
    } }, h('span', { class: 'e' }, '🧪'), 'test_all(junji_brain)'));
  }

  // ------------------------------------------------------------ code review
  function reviewMission(api) {
    const lines = [
      { t: 'import math' },
      { t: 'KP = 0.3' }, { t: 'KD = 0.01' }, { t: '' },
      { t: 'def junji_brain(senses):' },
      { t: '    tilt = math.radians(senses.tilt)  # convert to radians', fix: '    tilt = senses.tilt  # already in degrees', bug: 'units' },
      { t: '    power = KP * tilt + KD * senses.tilt_speed' },
      { t: '    print("tilt:", tilt, "power:", power)', fix: '    # (no print: it would run 1000 times in 10 s)', bug: 'print' },
      { t: '    return power', fix: '    return max(-1, min(1, power))', bug: 'clamp' },
    ];
    const s = (api.s = { fixed: new Set(), wrong: 0 });
    const side = panel('AI helper’s code (tap a line to fix it)');
    const box = h('div', { class: 'code', style: { fontSize: '.78rem', whiteSpace: 'pre' } });
    const draw = () => { box.innerHTML = ''; lines.forEach((L, i) => box.append(h('div', { style: { cursor: 'pointer', borderRadius: '4px', background: L.bug && s.fixed.has(L.bug) ? 'rgba(46,158,91,.35)' : '' }, onclick: () => { if (L.bug) { s.fixed.add(L.bug); RA.sfx.good(); } else { s.wrong++; RA.sfx.bad(); RA.ui.toast('That line is fine', 'var(--orange)'); } draw(); }, html: pyHL(L.bug && s.fixed.has(L.bug) ? L.fix : L.t) || ' ' }))); };
    draw(); side.append(box); makePlot(side);
    api.goal('Watch the AI brain fail, then fix 3 lines.');
    setTimeout(() => startSim(BRAINS.radians, { tilt0: 2 }, (r) => api.goal('Fell ' + r.dir + ' at ' + r.t.toFixed(1) + ' s. Fix 3 bugs, then TEST. Fixed: ' + s.fixed.size + '/3')), 400);
    RA.dock().append(h('button', { class: 'tile orange', onclick: () => {
      if (sim) return; resetJunji();
      const units = s.fixed.has('units'), clamp = s.fixed.has('clamp');
      const b = (x) => { let p = 0.3 * (units ? x.tilt : (x.tilt * Math.PI) / 180) + 0.01 * x.tilt_speed; return clamp ? Math.max(-1, Math.min(1, p)) : p; };
      startSim(b, { tilt0: 2, push: 2, pushAt: 3 }, (r) => {
        if (r.ok && s.fixed.size === 3) api.win(s.wrong === 0 ? 3 : 2, 'Code review passed: 3 bugs fixed!');
        else if (r.ok) RA.ui.card({ emoji: '🧐', title: 'It stands… but ' + (3 - s.fixed.size) + ' bug(s) left', body: ['Junji stays up, but the code still has problems a test of standing does not show. Keep reviewing.'], buttons: [{ label: 'OK' }] });
        else RA.ui.toast('Fell at ' + r.t.toFixed(1) + ' s — fixed ' + s.fixed.size + '/3', 'var(--bad)');
      });
    } }, h('span', { class: 'e' }, '🧪'), 'TEST (with 2 N push)'));
  }

  RA.ui.top({ week: 4, title: 'Junji Lab', help: () => RA.ui.card({ emoji: '❓', title: 'How to play', body: [T({ 1: 'Help Junji stand up! Tap the big buttons.', 3: 'The orange line on the graph is Junji’s tilt. Above +45 = fallen forward. Use the buttons and sliders, then TEST. Drag to look around.' })], dismiss: true }) });
  const MR = RA.missions({ game: 'w4', week: 4, list: missions });
  W.onFrame((dt) => { simTick(dt); MR.update(dt); });
  W.start(); MR.begin();
  window.__MR = MR; window.__w4 = { get sim() { return sim; } };
})();
