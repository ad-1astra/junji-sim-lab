/* Week 1 — Robot Town: What is a robot? What is AI? */
(function () {
  'use strict';
  if (!RA.requireProfile()) return;
  const h = RA.h, T = RA.T, A = RA.age();
  const W = RA.world({ skyTop: 0x2f86d6, skyBottom: 0xffd2a1, cam: [0, 8, 16], dist: 15, pitch: 0.38, yaw: 0, target: [0, 1.2, 0] });
  const THREE = W.THREE;
  RA.props.ground(W, 'plaza', 220);
  RA.props.scenery(W, { r0: 20, r1: 50, trees: 45, flowers: 80, seed: 3 });
  // town ring
  [['#F6B37A', -14, -12, 0.5], ['#9FD3E8', -6, -16, 0.2], ['#F7D27A', 4, -16, -0.1], ['#F2A0BE', 13, -12, -0.5], ['#A9DDB0', 17, -3, -1.2], ['#C9B6F0', -17, -3, 1.2]].forEach(([c, x, z, r]) => W.scene.add(RA.props.house(x, z, c, r)));
  // market stall with mangoes (warm-up: "how do you know it's a mango?")
  const stall = new THREE.Group();
  const top = RA.mesh(new THREE.BoxGeometry(4, 0.2, 2), RA.mat('#8a5a36')); top.position.y = 1; stall.add(top);
  const awn = RA.mesh(new THREE.CylinderGeometry(1.2, 1.2, 4.2, 16, 1, false, 0, Math.PI), RA.mat('#EF8633')); awn.rotation.z = Math.PI / 2; awn.position.y = 2.6; stall.add(awn);
  [[-1.9, -0.9], [1.9, -0.9], [-1.9, 0.9], [1.9, 0.9]].forEach(([x, z]) => { const p = RA.mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6), RA.mat('#002D5B')); p.position.set(x, 1.3, z); stall.add(p); });
  for (let i = 0; i < 14; i++) { const m = fruit(i % 3 === 0 ? 'green' : 'yellow', 'oval'); m.position.set(-1.6 + (i % 7) * 0.5, 1.25, -0.4 + Math.floor(i / 7) * 0.6); stall.add(m); }
  stall.position.set(-9, 0, 2); stall.rotation.y = 0.9; W.scene.add(stall);

  // podium in the middle
  const podium = RA.mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.5, 48), RA.mat('#ffffff')); podium.position.y = 0.25; W.scene.add(podium);
  const ring = RA.mesh(new THREE.TorusGeometry(2.5, 0.08, 8, 64), RA.mat('#EF8633', { emissive: '#EF8633', emissiveIntensity: 0.3 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.5; W.scene.add(ring);

  function fruit(color, shape) {
    const col = { yellow: '#FFC93C', green: '#6DBE45', red: '#F0643C', orange: '#F28C28' }[color];
    const m = RA.mesh(new THREE.SphereGeometry(0.22, 18, 14), RA.mat(col, { roughness: 0.45 }));
    if (shape === 'oval') { m.scale.set(0.85, 1, 1.35); }
    const leaf = RA.mesh(new THREE.ConeGeometry(0.05, 0.15, 5), RA.mat('#3f9d48')); leaf.position.y = 0.23; m.add(leaf);
    return m;
  }

  // ---------- machine models
  const M = {
    vacuum() { const g = new THREE.Group(); const b = RA.mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.3, 32), RA.mat('#3D8BD9', { roughness: 0.3 })); b.position.y = 0.2; g.add(b); const t = RA.mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 24), RA.mat('#002D5B')); t.position.y = 0.38; g.add(t); const s = new THREE.Mesh(new THREE.SphereGeometry(0.08), new THREE.MeshBasicMaterial({ color: 0x6eeaff })); s.position.set(0, 0.32, 0.85); g.add(s); g.anim = (t2) => { g.position.x = Math.sin(t2 * 0.9) * 0.9; g.rotation.y = Math.cos(t2 * 0.9) > 0 ? 0.6 : -2.4; }; return g; },
    toaster() { const g = new THREE.Group(); const b = RA.mesh(RA.roundBox(1.4, 0.9, 0.9, 0.18), RA.mat('#cfd8de', { metalness: 0.7, roughness: 0.25 })); b.position.y = 0.45; g.add(b); const toast = RA.mesh(RA.roundBox(0.5, 0.55, 0.12, 0.05), RA.mat('#d9a066')); toast.position.y = 0.8; g.add(toast); g.anim = (t2) => { toast.position.y = 0.75 + Math.max(0, Math.sin(t2 * 1.5)) * 0.5; }; return g; },
    rc() { const g = new THREE.Group(); const b = RA.mesh(RA.roundBox(1.6, 0.4, 0.9, 0.12), RA.mat('#D9483B')); b.position.y = 0.35; g.add(b); [[-0.55, 0.5], [0.55, 0.5], [-0.55, -0.5], [0.55, -0.5]].forEach(([x, z]) => { const w = RA.mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.15, 16), RA.mat('#222')); w.rotation.x = Math.PI / 2; w.position.set(x, 0.2, z); g.add(w); }); const remote = RA.mesh(RA.roundBox(0.6, 0.35, 0.15, 0.05), RA.mat('#002D5B')); remote.position.set(1.8, 1.4, 0.6); g.add(remote); const ant = RA.mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6), RA.mat('#333')); ant.position.set(2, 1.75, 0.6); g.add(ant); g.anim = (t2) => { b.position.x = Math.sin(t2) * 0.4; }; return g; },
    door() { const g = new THREE.Group(); const f = RA.mesh(new THREE.BoxGeometry(3, 0.25, 0.4), RA.mat('#002D5B')); f.position.y = 2.6; g.add(f); const l = RA.mesh(new THREE.BoxGeometry(0.9, 2.4, 0.1), RA.mat('#bfe3ff', { transparent: true, opacity: 0.6, roughness: 0.05 })), r = l.clone(); l.position.set(-0.45, 1.3, 0); r.position.set(0.45, 1.3, 0); g.add(l, r); const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08), new THREE.MeshBasicMaterial({ color: 0xff4040 })); eye.position.set(0, 2.45, 0.25); g.add(eye); g.anim = (t2) => { const o = Math.max(0, Math.sin(t2)) * 0.8; l.position.x = -0.45 - o; r.position.x = 0.45 + o; }; return g; },
    car() { const g = new THREE.Group(); const b = RA.mesh(RA.roundBox(2.6, 0.7, 1.4, 0.25), RA.mat('#ffffff', { roughness: 0.25 })); b.position.y = 0.6; g.add(b); const c = RA.mesh(RA.roundBox(1.5, 0.6, 1.25, 0.25), RA.mat('#9fd3f5', { roughness: 0.05, metalness: 0.3 })); c.position.set(-0.1, 1.15, 0); g.add(c); const lidar = RA.mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.25, 16), RA.mat('#EF8633')); lidar.position.set(-0.1, 1.6, 0); g.add(lidar); [[-0.8, 0.7], [0.8, 0.7], [-0.8, -0.7], [0.8, -0.7]].forEach(([x, z]) => { const w = RA.mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 16), RA.mat('#222')); w.rotation.x = Math.PI / 2; w.position.set(x, 0.3, z); g.add(w); }); g.anim = (t2) => { lidar.rotation.y = t2 * 6; }; return g; },
    junji() { const g = RA.junji(); g.anim = (t2) => g.setLean(Math.sin(t2 * 2) * 6); return g; },
  };
  const MACHINES = [
    { id: 'vacuum', name: 'Robot vacuum', robot: true, sense: 'Bumps and walls', think: '"Wall ahead! Turn."', act: 'Wheels turn it away', why: 'It senses a bump, decides to turn, and its wheels act. Nobody steers it.' },
    { id: 'toaster', name: 'Toaster', robot: false, why: 'A toaster only follows a timer. It does not notice anything, so it is not a robot.' },
    { id: 'rc', name: 'Remote-control car', robot: false, why: 'It moves, but a PERSON does the thinking with the remote. Not a robot.' },
    { id: 'junji', name: 'Junji, our balancing robot', robot: true, sense: 'Which way it leans', think: 'Which way to drive', act: 'Wheels drive under the lean', why: 'Sensors feel the lean, the computer decides, motors move the wheels — hundreds of times a second.' },
    { id: 'car', name: 'Self-driving car', robot: true, sense: 'A person crossing', think: '"Stop!"', act: 'Brakes', why: 'It senses people and cars, decides, and brakes or steers by itself.' },
    { id: 'door', name: 'Automatic door', robot: true, sense: 'Someone walking up', think: '"Open now"', act: 'Motor slides the door', why: 'It senses you, decides to open, and its motor acts — all on its own.' },
  ];
  const SENSE_DECOYS = ['A song on the radio', 'The smell of food', 'Nothing at all'];

  let showObj = null;
  function show(id) {
    if (showObj) W.scene.remove(showObj);
    showObj = id ? M[id]() : null;
    if (showObj) { showObj.position.y = 0.5; W.scene.add(showObj); }
  }
  let player = null;
  function spawnPlayer() { if (player) W.scene.remove(player); player = RA.junji(); W.scene.add(player); player.position.set(0, 0, 6); player.rotation.y = Math.PI; return player; }
  const extras = [];
  function clearWorld() { extras.splice(0).forEach((o) => W.scene.remove(o)); show(null); if (player) { W.scene.remove(player); player = null; } W.orbit.follow = null; W.orbit.target.set(0, 1.2, 0); W.orbit.dist = 15; lamp.visible = false; tables.forEach((t) => (t.visible = false)); RA.clearUI(); }

  // ---------- Robot Says lamp
  const lamp = new THREE.Group();
  const pole = RA.mesh(new THREE.CylinderGeometry(0.15, 0.2, 5), RA.mat('#002D5B')); pole.position.y = 2.5; lamp.add(pole);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0x888888, emissive: 0x000000, emissiveIntensity: 1.5 });
  const bulb = RA.mesh(new THREE.SphereGeometry(0.9, 24, 18), bulbMat); bulb.position.y = 5.6; lamp.add(bulb);
  const lampLight = new THREE.PointLight(0xffffff, 0, 18); lampLight.position.y = 5.6; lamp.add(lampLight);
  lamp.position.set(-5, 0, -7); lamp.visible = false; W.scene.add(lamp);

  // ---------- two sorting tables for the AI missions
  const tables = [-3.2, 3.2].map((x, i) => { const t = RA.mesh(RA.roundBox(4.4, 0.3, 2.4, 0.12), RA.mat(i ? '#EF8633' : '#002D5B')); t.position.set(x, 0.9, 3.5); const lab = W.label(i ? 'Learned from examples' : 'Rules a person wrote', { w: 4.4, bg: i ? '#EF8633' : '#002D5B', fg: '#fff' }); lab.position.set(x, 2.4, 3.5); W.scene.add(lab); t.lab = lab; t.visible = false; lab.visible = false; W.scene.add(t); return t; });
  tables.forEach((t) => Object.defineProperty(t, 'show', { set(v) { t.visible = v; t.lab.visible = v; } }));

  // ======================================================================= missions
  const missions = [
    {
      id: 'robot-or-not', emoji: '🤖',
      title: { 1: 'Robot or Not?', 3: 'Robot or Not? Sense–Think–Act Detective' },
      story: { 1: 'Some machines are robots. Some are not! Look at each one. Is it a robot?', 3: 'A robot must do all three things ON ITS OWN: sense, think and act. Check every machine in Robot Town.' },
      learn: [
        { t: { 1: '👀 Sense', 3: 'Sense' }, p: { 1: 'It notices things.', 3: 'Sensors notice the world and turn it into numbers, like "leaning 4° forward".' } },
        { t: { 1: '🧠 Think', 3: 'Think' }, p: { 1: 'It decides what to do.', 3: 'The computer uses those numbers to choose what to do.' } },
        { t: { 1: '💪 Act', 3: 'Act' }, p: { 1: 'It moves by itself!', 3: 'Motors carry out the choice. Then the loop starts again.' } },
      ],
      goal: { 1: 'Tap 🤖 if it is a robot, ❌ if it is not.', 2: 'Is it a robot? Then find what it senses.', 3: 'Decide: robot or not? For robots, find sense, think and act.' },
      proved: { 1: 'A robot senses, thinks and acts by itself!', 3: 'A machine is a robot only if it senses, thinks AND acts on its own. A remote-control car moves, but a person thinks for it.' },
      tip: { 1: 'Ask: does it notice? does it decide? does it move by itself?', 3: 'Use the test "on its own": who does the thinking — the machine or a person?' },
      start(api) {
        clearWorld();
        const list = A <= 1 ? MACHINES.slice(0, 4) : MACHINES; W.orbit.dist = 9; W.orbit.target.set(0, 1.2, 0); W.orbit.pitch = 0.32;
        api.s = { i: 0, mistakes: 0, list };
        next(api);
      },
      update(dt, api) { if (showObj && showObj.anim) showObj.anim(api.t); if (showObj) showObj.rotation.y += A <= 1 ? 0 : 0; },
    },
    {
      id: 'robot-says', emoji: '🚦',
      title: { 1: 'Robot Says: Be the Robot!' },
      story: { 1: 'YOU are the robot now! Watch the big light. Green = GO. Red = STOP. Blue = TURN around.', 3: 'Be the robot. The lamp is your sensor input. Your brain decides. Your buttons are the motors. Green = drive, red = freeze, blue = turn around.' },
      learn: [{ t: { 1: '👀 → 🧠 → 💪' }, p: { 1: 'Your eyes sense the colour. Your brain thinks. Your buddy moves!', 3: 'Sense the colour → think "what does green mean?" → act with the motors. Again and again — that is a loop!' } }],
      goal: { 1: 'Green = hold GO. Red = let go. Blue = tap TURN.' },
      proved: { 1: 'You were a robot: you sensed, you thought, you acted!', 3: 'Every robot runs sense → think → act again and again. Junji does it hundreds of times a second.' },
      tip: { 1: 'Watch the light closely. Red means stop pressing!', 3: 'React to the CURRENT colour. Red means let go of GO straight away.' },
      start(api) {
        clearWorld(); spawnPlayer(); lamp.visible = true; W.orbit.follow = player; W.orbit.dist = 13; W.orbit.yaw = 0.3;
        const rounds = A <= 1 ? 6 : 8, need = A <= 1 ? 5 : 6, len = [4, 3.2, 2.6, 2.2, 1.8][A - 1];
        api.s = { rounds, need, len, round: -1, ok: 0, col: null, tCol: 0, go: false, turnPressed: false, moved: 0, startHeading: 0 };
        const d = RA.dock();
        const go = h('button', { class: 'tile orange', style: { minWidth: '140px' } }, h('span', { class: 'e' }, '⬆️'), 'GO (hold)');
        const press = (v) => (e) => { api.s.go = v; e.preventDefault(); };
        go.addEventListener('pointerdown', press(true)); ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => go.addEventListener(ev, press(false)));
        const turn = h('button', { class: 'tile blue', style: { minWidth: '140px' }, onclick: () => { api.s.turnPressed = true; } }, h('span', { class: 'e' }, '🔄'), 'TURN');
        d.append(go, turn);
        api.s.key = (e) => { if (e.code === 'ArrowUp' || e.code === 'KeyW') api.s.go = e.type === 'keydown'; if (e.code === 'Space' && e.type === 'keydown') api.s.turnPressed = true; };
        addEventListener('keydown', api.s.key); addEventListener('keyup', api.s.key);
        nextColour(api);
      },
      stop(api) { removeEventListener('keydown', api.s.key); removeEventListener('keyup', api.s.key); },
      update(dt, api) {
        if (!player) return;
        const s = api.s; s.tCol += dt;
        if (s.go) { const sp = 3.2 * dt; player.position.x += Math.sin(player.rotation.y) * sp; player.position.z += Math.cos(player.rotation.y) * sp; player.spin(sp); s.moved += sp; player.setLean(8); } else player.setLean(0);
        if (Math.hypot(player.position.x, player.position.z) > 12) { player.rotation.y = Math.atan2(-player.position.x, -player.position.z); }
        if (s.turnPressed) { s.turnPressed = false; s.turns = (s.turns || 0) + 1; s.spinLeft = Math.PI; }
        if (s.spinLeft > 0) { const a = Math.min(s.spinLeft, dt * 7); player.rotation.y += a; s.spinLeft -= a; }
        if (s.col === 'red' && s.tCol > 0.7 && s.go) s.redMove = true;
        if (s.tCol >= s.len) judge(api);
      },
    },
    {
      id: 'teach-ai', emoji: '🥭',
      title: { 1: 'Teach the Robot: Mango or Orange?', 3: 'Train an AI: Mango or Orange?' },
      story: { 1: 'How do YOU know it is a mango? You saw lots of mangoes! Show the robot lots of fruit so it learns too.', 3: 'Nobody gave you a rule for spotting a mango — you saw many. AI learns the same way: from examples. This baby AI has only seen RIPE YELLOW mangoes. Watch what happens…' },
      learn: [
        { t: { 1: 'AI learns from examples' }, p: { 1: 'Show it lots of different fruit!', 3: 'AI is when a computer learns from lots of examples. What it learns is called a <b>model</b>.' } },
        { t: { 1: 'AI can be wrong', 3: 'Why AI gets it wrong' }, p: { 1: 'If it only saw yellow mangoes, a green one tricks it!', 3: 'Too few examples, or all too alike → it learns the wrong pattern. Leaving some things out is called <b>bias</b>.' } },
      ],
      goal: { 1: 'Add fruit pictures, then press TEST.', 3: 'Add training examples so the AI gets EVERY test fruit right.' },
      proved: { 1: 'More different examples = a smarter AI!', 3: 'A model is only as good as its examples. Varied examples fixed the green-mango mistake (bias).' },
      tip: { 1: 'Did you show it a GREEN mango?', 3: 'The AI only looks at colour. Every colour in the test needs an example. Which fruit did it never see?' },
      start(api) { clearWorld(); aiMission(api); },
      update(dt, api) { if (api.s.fruitGroup) api.s.fruitGroup.rotation.y += dt * 0.3; },
    },
    {
      id: 'rules-or-ai', emoji: '📜',
      title: { 1: 'Rules or Learning?' },
      story: { 1: 'Some machines follow rules a person wrote. Some machines LEARNED from lots of examples. Sort them!', 3: 'Two ways to make a computer smart: a person writes every rule (a normal program), or it learns the pattern from examples (AI). Sort each tool onto the right table.' },
      learn: [
        { t: { 1: '📜 Normal program' }, p: { 1: 'A person wrote the rules. Like an alarm clock.', 3: 'A person writes the rules; the computer turns them into answers. <code>IF leaning forward → drive forward</code>' } },
        { t: { 1: '🧠 AI' }, p: { 1: 'It learned from lots of examples. Like face unlock.', 3: 'We give examples with the answers; the computer works out the rules itself. Example: a spam filter learned from millions of emails.' } },
      ],
      goal: { 1: 'Tap a table for each picture.' },
      proved: { 1: 'Some machines follow rules. AI learns from examples!', 3: 'Calculators and alarm clocks follow rules people wrote. Face unlock, spam filters, maps and video suggestions learned from examples.' },
      tip: { 1: 'Did a person write every step, or did it learn by seeing lots of examples?' },
      start(api) { clearWorld(); sortMission(api); },
    },
  ];

  // ---------- mission 1 helpers
  function next(api) {
    const s = api.s; RA.clearUI();
    if (s.i >= s.list.length) { show(null); const st = s.mistakes === 0 ? 3 : s.mistakes <= 2 ? 2 : 1; api.win(st, 'Robot Detective!'); return; }
    const m = s.list[s.i]; show(m.id); api.progress(s.i / s.list.length);
    api.goal('<b>' + m.name + '</b><br>' + T({ 1: 'Is it a robot?', 3: 'Does it sense, think and act on its own?' }));
    RA.say(m.name + '. Is it a robot?');
    const d = RA.dock();
    d.append(
      h('button', { class: 'tile good', style: { background: 'var(--good)', color: '#fff', minWidth: '150px' }, onclick: () => answer(api, true) }, h('span', { class: 'e' }, '🤖'), 'Robot!'),
      h('button', { class: 'tile', style: { background: 'var(--bad)', color: '#fff', minWidth: '150px' }, onclick: () => answer(api, false) }, h('span', { class: 'e' }, '❌'), 'Not a robot'));
  }
  function answer(api, says) {
    const s = api.s, m = s.list[s.i];
    if (says !== m.robot) { s.mistakes++; RA.sfx.bad(); RA.ui.card({ emoji: '🤔', title: 'Look again!', body: [m.why], buttons: [{ label: 'OK' }] }); return; }
    RA.sfx.good(); RA.props.sparkle(W, new THREE.Vector3(0, 2, 0));
    if (m.robot && A >= 2) return senseQuiz(api, m);
    RA.ui.toast(m.robot ? 'Yes! A robot 🤖' : 'Right! Not a robot');
    RA.ui.card({ emoji: m.robot ? '🤖' : '✅', title: 'Correct!', body: [m.why], buttons: [{ label: 'Next ▶', onclick: () => { s.i++; next(api); } }] });
  }
  function senseQuiz(api, m) {
    const steps = A >= 3 ? [['sense', '👀 What does it SENSE?'], ['think', '🧠 What does it THINK?'], ['act', '💪 How does it ACT?']] : [['sense', '👀 What does it SENSE?']];
    let k = 0;
    const ask = () => {
      if (k >= steps.length) { RA.ui.card({ emoji: '🕵️', title: 'Detective work done!', body: [h('div', { class: 'learn' }, h('div', {}, h('b', {}, 'Sense: '), m.sense), h('div', {}, h('b', {}, 'Think: '), m.think), h('div', {}, h('b', {}, 'Act: '), m.act))], buttons: [{ label: 'Next ▶', onclick: () => { api.s.i++; next(api); } }] }); return; }
      const [key, q] = steps[k];
      const others = MACHINES.filter((x) => x.robot && x.id !== m.id).map((x) => x[key]);
      const opts = RA.shuffle([m[key], ...RA.shuffle(key === 'sense' ? others.concat(SENSE_DECOYS) : others).slice(0, 2)]);
      RA.clearUI(); api.goal('<b>' + m.name + '</b><br>' + q);
      const d = RA.dock();
      opts.forEach((o) => d.append(h('button', { class: 'chip', onclick: (e) => { if (o === m[key]) { RA.sfx.good(); k++; ask(); } else { api.s.mistakes++; RA.sfx.bad(); e.currentTarget.classList.add('no'); } } }, o)));
    };
    ask();
  }

  // ---------- mission 2 helpers
  const COLS = { green: 0x2ecc71, red: 0xe74c3c, blue: 0x3d8bd9 };
  function nextColour(api) {
    const s = api.s; s.round++;
    if (s.round >= s.rounds) { lamp.visible = false; const st = s.ok >= s.rounds ? 3 : s.ok >= s.need ? 2 : 0; if (st) api.win(st, s.ok + ' out of ' + s.rounds + '!'); else api.fail(s.ok + ' out of ' + s.rounds + '. You need ' + s.need + '.'); return; }
    const prev = s.col; const pool = ['green', 'red', 'blue'].filter((c) => c !== prev);
    s.col = s.round === 0 ? 'green' : pool[(Math.random() * pool.length) | 0];
    s.tCol = 0; s.moved = 0; s.redMove = false; s.turns = 0;
    bulbMat.color.setHex(COLS[s.col]); bulbMat.emissive.setHex(COLS[s.col]); lampLight.color.setHex(COLS[s.col]); lampLight.intensity = 2.5;
    api.goal({ green: '🟢 GREEN — GO!', red: '🔴 RED — STOP!', blue: '🔵 BLUE — TURN around!' }[s.col] + '<br><small>Round ' + (s.round + 1) + ' of ' + s.rounds + ' · correct: ' + s.ok + '</small>');
    if (A <= 2) RA.say({ green: 'Green! Go!', red: 'Red! Stop!', blue: 'Blue! Turn!' }[s.col]);
    RA.sfx.beep({ green: 660, red: 300, blue: 480 }[s.col]);
  }
  function judge(api) {
    const s = api.s; let good = false;
    if (s.col === 'green') good = s.moved > 1.2;
    if (s.col === 'red') good = !s.redMove;
    if (s.col === 'blue') good = s.turns >= 1;
    if (good) { s.ok++; RA.sfx.good(); RA.ui.toast('✔ Great robot!'); player.mood('happy'); } else { RA.sfx.bad(); RA.ui.toast({ green: 'Green means GO!', red: 'Red means STOP!', blue: 'Blue means TURN!' }[s.col], 'var(--bad)'); player.mood('sad'); }
    api.progress((s.round + 1) / s.rounds);
    nextColour(api);
  }

  // ---------- mission 3: train a colour-only AI
  const POOL = [
    { id: 'ym', label: 'mango', color: 'yellow', shape: 'oval', name: 'Ripe yellow mango', e: '🥭' },
    { id: 'gm', label: 'mango', color: 'green', shape: 'oval', name: 'Green mango', e: '🟢' },
    { id: 'rm', label: 'mango', color: 'red', shape: 'oval', name: 'Red-blush mango', e: '🔴' },
    { id: 'or', label: 'orange', color: 'orange', shape: 'round', name: 'Orange', e: '🍊' },
  ];
  const TEST = [POOL[0], POOL[1], POOL[3], POOL[2], POOL[3]];
  function aiMission(api) {
    const s = (api.s = { train: [POOL[0], POOL[0], POOL[3], POOL[3], POOL[3]], tested: 0 });
    W.orbit.target.set(0, 1.2, 2); W.orbit.dist = 12; W.orbit.pitch = 0.45;
    const side = RA.side();
    const draw = () => {
      side.innerHTML = '';
      side.append(h('b', { style: { color: 'var(--orange)' } }, T({ 1: 'Robot has seen:', 3: 'Training examples (what the AI has seen)' })));
      const box = h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '8px 0', fontSize: '1.7rem' } }, s.train.map((f) => h('span', { title: f.name }, f.e)));
      side.append(box);
      if (A >= 3) {
        const seen = {}; s.train.forEach((f) => { (seen[f.color] = seen[f.color] || {})[f.label] = ((seen[f.color] || {})[f.label] || 0) + 1; });
        side.append(h('div', { class: 'code', html: '<span class="cm"># the model it learned (colour → answer)</span>\n' + Object.keys(seen).map((c) => c.padEnd(7) + '→ ' + Object.keys(seen[c]).sort((a, b) => seen[c][b] - seen[c][a])[0]).join('\n') }));
      }
      if (A >= 2) side.append(h('p', { style: { margin: '8px 0 0', fontSize: '.9rem' } }, s.train.length + ' examples'));
      buildFruit();
    };
    function buildFruit() {
      if (s.fruitGroup) W.scene.remove(s.fruitGroup);
      const g = new THREE.Group(); s.train.forEach((f, i) => { const m = fruit(f.color, f.shape); m.scale.multiplyScalar(2.4); const a = (i / s.train.length) * Math.PI * 2; m.position.set(Math.cos(a) * 1.6, 1.3, Math.sin(a) * 1.6); g.add(m); });
      g.position.y = 0.2; s.fruitGroup = g; W.scene.add(g); extras.push(g);
    }
    draw();
    const d = RA.dock();
    POOL.forEach((f) => d.append(h('button', { class: 'tile', onclick: () => { if (s.train.length >= 12) { RA.ui.toast('Basket full!', 'var(--orange)'); return; } s.train.push(f); RA.sfx.click(); draw(); } }, h('span', { class: 'e' }, f.e), f.name)));
    d.append(h('button', { class: 'tile orange', onclick: () => runTest(api) }, h('span', { class: 'e' }, '🧪'), 'TEST the AI'));
    d.append(h('button', { class: 'tile white', onclick: () => { s.train = []; draw(); } }, h('span', { class: 'e' }, '🗑️'), 'Empty'));
  }
  function predict(train, f) {
    const sameColour = train.filter((t) => t.color === f.color);
    const pool = sameColour.length ? sameColour : train;
    const cnt = {}; pool.forEach((t) => (cnt[t.label] = (cnt[t.label] || 0) + 1));
    const label = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] || 'orange';
    return { label, guessed: !sameColour.length };
  }
  function runTest(api) {
    const s = api.s; s.tested++;
    const rows = TEST.map((f) => { const p = predict(s.train, f); return { f, p, ok: p.label === f.label && !p.guessed }; });
    const score = rows.filter((r) => r.ok).length;
    api.progress(score / TEST.length);
    const table = h('div', { class: 'learn' }, rows.map((r) => h('div', { style: { borderLeftColor: r.ok ? 'var(--good)' : 'var(--bad)' } },
      h('b', {}, r.f.e + ' ' + r.f.name + ': '), 'AI says ', h('b', {}, r.p.label.toUpperCase()), r.p.guessed ? ' — "I never saw this colour… I\'m guessing!" ' : '', r.ok ? ' ✅' : ' ❌')));
    if (score === TEST.length) {
      api.win(s.tested <= 2 ? 3 : 2, 'Your AI got all ' + TEST.length + ' right!');
    } else {
      RA.sfx.bad();
      RA.ui.card({ eyebrow: 'Test results', title: score + ' out of ' + TEST.length + ' right', body: [table, T({ 1: 'Oh no! The robot never saw some fruit. Show it more kinds!', 3: 'AI only knows its examples. Show it something it never saw and it guesses — often with confidence. Add the missing kind of example and test again.' })], buttons: [{ label: 'Add more examples' }] });
    }
  }

  // ---------- mission 4: sort normal program vs AI
  const TOOLS = [
    { name: 'Calculator', e: '🧮', ai: false, why: 'A person wrote exact rules for adding and multiplying.' },
    { name: 'Face unlock', e: '🙂', ai: true, why: 'It learned your face from many photos.' },
    { name: 'Alarm clock', e: '⏰', ai: false, why: 'Rule: when the time is 6:00, ring.' },
    { name: 'Video suggestions', e: '📺', ai: true, why: 'It learned what you like to watch.' },
    { name: 'Spam filter', e: '📧', ai: true, why: 'It learned from millions of emails marked spam or not spam.' },
    { name: 'Maps traffic', e: '🗺️', ai: true, why: 'It learned where the traffic usually is.' },
    { name: 'Toaster timer', e: '🍞', ai: false, why: 'It only follows a timer someone set.' },
  ];
  function sortMission(api) {
    tables.forEach((t) => (t.show = true));
    W.orbit.target.set(0, 1.2, 3); W.orbit.dist = 13; W.orbit.pitch = 0.5;
    const list = RA.shuffle(A <= 1 ? TOOLS.filter((t) => ['Calculator', 'Face unlock', 'Alarm clock', 'Video suggestions'].includes(t.name)) : TOOLS);
    const s = (api.s = { list, i: 0, mistakes: 0, placed: [0, 0] });
    const ask = () => {
      RA.clearUI(); tables.forEach((t) => (t.show = true));
      if (s.i >= list.length) { api.win(s.mistakes === 0 ? 3 : s.mistakes <= 2 ? 2 : 1, 'Sorted them all!'); return; }
      const t = list[s.i]; api.progress(s.i / list.length);
      api.goal('<span style="font-size:2rem">' + t.e + '</span> <b>' + t.name + '</b><br>' + T({ 1: 'Rules or learned?', 3: 'Normal program or AI?' }));
      RA.say(t.name);
      const d = RA.dock();
      d.append(h('button', { class: 'tile blue', style: { minWidth: '170px' }, onclick: () => pick(false) }, h('span', { class: 'e' }, '📜'), T({ 1: 'Rules', 3: 'Normal program (rules)' })),
        h('button', { class: 'tile orange', style: { minWidth: '170px' }, onclick: () => pick(true) }, h('span', { class: 'e' }, '🧠'), T({ 1: 'Learned', 3: 'AI (learned from examples)' })));
      function pick(ai) {
        if (ai !== t.ai) { s.mistakes++; RA.sfx.bad(); RA.ui.toast('Think again!', 'var(--bad)'); return; }
        RA.sfx.good();
        const k = ai ? 1 : 0; const spr = W.label(t.e + ' ' + t.name, { w: 3 }); spr.position.set(tables[k].position.x - 1.2 + (s.placed[k] % 2) * 2.4, 1.4 + Math.floor(s.placed[k] / 2) * 0.8, 3.5); s.placed[k]++; W.scene.add(spr);
        extras.push(spr);
        RA.ui.toast('✔ ' + t.why); s.i++; setTimeout(ask, 400);
      }
    };
    ask();
  }

  // ======================================================================= boot
  RA.ui.top({ week: 1, title: 'Robot Town', help: () => RA.ui.card({ emoji: '❓', title: 'How to play', body: [T({ 1: 'Tap the big buttons. Listen to the voice. Get stars!', 3: 'Use the buttons at the bottom. Drag the 3D world to look around, scroll or pinch to zoom. Open 🗺️ to pick any mission.' })], dismiss: true }) });
  const MR = RA.missions({ game: 'w1', week: 1, list: missions });
  W.onFrame((dt, t) => { MR.update(dt); ring.rotation.z = t * 0.2; });
  W.start();
  MR.begin();
  window.__MR = MR;
})();
