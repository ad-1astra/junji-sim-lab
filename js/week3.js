/* Week 3 — Loop Party & Battery Race: computers repeat (loops, variables) and decide (if / elif / else, functions). */
(function () {
  'use strict';
  if (!RA.requireProfile()) return;
  const h = RA.h, T = RA.T, A = RA.age();
  const W = RA.world({ skyTop: 0x2a7fd0, skyBottom: 0xffd9b0, cam: [0, 6, 14], dist: 14, pitch: 0.3, yaw: 0, target: [0, 2, 0], groundTint: 0x5a9a3e });
  const THREE = W.THREE;
  RA.props.ground(W, 'grass', 260);
  RA.props.scenery(W, { r0: 16, r1: 55, trees: 60, flowers: 120, seed: 11 });

  // ------------------------------------------------------------ party stage
  const stage = new THREE.Group(); W.scene.add(stage);
  const floor = RA.mesh(new THREE.CylinderGeometry(6, 6.3, 0.8, 48), RA.mat('#b97a4a', { roughness: 0.5 })); floor.position.y = 0.4; stage.add(floor);
  const rim = RA.mesh(new THREE.TorusGeometry(6.05, 0.12, 8, 64), RA.mat('#EF8633', { emissive: '#EF8633', emissiveIntensity: 0.4 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.8; stage.add(rim);
  const back = RA.mesh(RA.roundBox(13, 6, 0.6, 0.2), RA.mat('#002D5B')); back.position.set(0, 3.4, -5.6); stage.add(back);
  const flags = ['#EF8633', '#FFC93C', '#F27BA6', '#2BB3A3', '#3D8BD9'];
  for (let i = 0; i < 15; i++) { const f = RA.mesh(new THREE.ConeGeometry(0.35, 0.7, 3), RA.mat(flags[i % 5])); f.rotation.x = Math.PI; f.position.set(-6.3 + i * 0.9, 6.1 - Math.sin((i / 14) * Math.PI) * 0.6, -5.1); stage.add(f); }
  const spots = [0xEF8633, 0x6EAADC, 0xFFC93C].map((c, i) => { const s = new THREE.SpotLight(c, 0, 30, 0.35, 0.5); s.position.set(-6 + i * 6, 10, 6); s.target.position.set(0, 0.8, 0); stage.add(s, s.target); return s; });
  const dancer = RA.junji(); dancer.position.set(0, 0.8, 0); stage.add(dancer);
  // clap / stomp word bubble
  const bubble = W.label('', { w: 3.2 }); bubble.position.set(0, 4.2, 0); bubble.visible = false; stage.add(bubble);

  // ------------------------------------------------------------ race track (50 m to the charger)
  const track = new THREE.Group(); track.position.set(40, 0, 0); W.scene.add(track);
  const road = RA.mesh(new THREE.BoxGeometry(6, 0.1, 62), RA.mat('#3b4650', { roughness: 0.9 })); road.position.set(0, 0.05, -25); track.add(road);
  for (let m = 0; m <= 50; m += 5) {
    const line = RA.mesh(new THREE.BoxGeometry(6, 0.12, 0.15), RA.mat(m % 10 ? '#cfd8de' : '#ffffff')); line.position.set(0, 0.07, -m); track.add(line);
    if (m % 10 === 0) { const l = W.label(m + ' m', { w: 1.8 }); l.position.set(-4.2, 1.2, -m); track.add(l); }
  }
  [-3.2, 3.2].forEach((x) => { for (let m = 0; m <= 54; m += 2) { const c = RA.mesh(new THREE.BoxGeometry(0.3, 0.25, 1), RA.mat((m / 2) % 2 ? '#EF8633' : '#ffffff')); c.position.set(x, 0.12, -m); track.add(c); } });
  const charger = RA.mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.2, 32), RA.mat('#EF8633', { emissive: '#EF8633', emissiveIntensity: 0.5 })); charger.position.set(0, 0.15, -50); track.add(charger);
  const chLab = W.label('⚡ Charger · 50 m', { w: 4, bg: '#EF8633', fg: '#fff' }); chLab.position.set(0, 3, -50); track.add(chLab);
  const arch = RA.mesh(new THREE.TorusGeometry(3.6, 0.25, 10, 40, Math.PI), RA.mat('#002D5B')); arch.position.set(0, 0, -50); track.add(arch);
  const racer = RA.junji(); track.add(racer); racer.rotation.y = Math.PI;

  // ------------------------------------------------------------ wobble board for decisions
  const lab = new THREE.Group(); lab.position.set(-40, 0, 0); W.scene.add(lab);
  const deck = RA.mesh(RA.roundBox(16, 0.4, 8, 0.15), RA.mat('#E3F0F8', { roughness: 0.35 })); deck.position.y = 0.2; lab.add(deck);
  for (let i = -7; i <= 7; i += 2) { const ln = RA.mesh(new THREE.BoxGeometry(0.05, 0.02, 8), RA.mat('#6EAADC')); ln.position.set(i, 0.42, 0); lab.add(ln); }
  const balancer = RA.junji(); balancer.position.y = 0.4; lab.add(balancer); balancer.rotation.y = Math.PI / 2;
  const tiltLab = W.label('tilt 0°', { w: 3 }); tiltLab.position.set(0, 3.6, 0); lab.add(tiltLab);

  function look(where) {
    if (where === 'stage') { W.orbit.follow = null; W.orbit.target.set(0, 2, 0); W.orbit.dist = 14; W.orbit.pitch = 0.3; W.orbit.yaw = 0; }
    if (where === 'track') { W.orbit.follow = racer; W.orbit.dist = 12; W.orbit.pitch = 0.35; W.orbit.yaw = 0.25; }
    if (where === 'lab') { W.orbit.follow = null; W.orbit.target.set(-40, 1.5, 0); W.orbit.dist = 11; W.orbit.pitch = 0.3; W.orbit.yaw = 0; }
  }
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function hlLine(l) {
    return l.replace(/("[^"]*")|(#.*$)|\b(for|in|while|if|elif|else|def|return|and|print)\b|([^"#]+?)/g, (m, str, com, kw, other) =>
      str ? '<span class="st">' + esc(str) + '</span>' : com ? '<span class="cm">' + esc(com) + '</span>' : kw ? '<span class="kw">' + kw + '</span>' : esc(m));
  }
  function code(lines, hl = -1) {
    return lines.map((l, i) => '<span class="' + (i === hl ? 'hl' : '') + '">' + hlLine(l) + '</span>').join('\n');
  }

  // ======================================================================= missions
  const missions = [
    {
      id: 'clap', emoji: '👏',
      title: { 1: 'Dance Party Loop!', 3: 'Clap, Clap, Stomp! — loops' },
      story: { 1: 'Junji wants to dance: clap, stomp, clap, stomp, clap, stomp! Can you make it with only a few blocks? Use the REPEAT block!', 3: 'Make Junji dance "clap, clap, stomp" 4 times. Without a loop that is 12 instructions! With a loop it is just: repeat 4 times: clap, clap, stomp.' },
      learn: [{ t: { 1: '🔁 Repeat' }, p: { 1: 'A loop does the same steps again and again.', 3: 'A loop repeats steps so you do not have to write them again and again. Need 100 claps? Change ONE number.' }, c: { 4: '<span class="kw">for</span> i <span class="kw">in</span> range(4):\n    clap()\n    clap()\n    stomp()' } }],
      goal: { 1: 'Make the dance. Use 🔁 Repeat!', 3: 'Match the dance using as few blocks as you can.' },
      proved: { 1: 'A loop repeats the steps for you!', 3: 'repeat 4 × (clap, clap, stomp) = 12 moves from 4 blocks. A loop saves work: change one number to dance 100 times.' },
      tip: { 1: 'Put clap and stomp in, then press 🔁 Repeat!', 3: 'Build ONE round of the pattern first, then wrap it with Repeat and pick how many times.' },
      start(api) { RA.clearUI(); look('stage'); danceMission(api); },
      update(dt, api) { danceTick(dt, api); },
    },
    {
      id: 'boxes', emoji: '📦', ages: [2, 5],
      title: { 2: 'Magic Boxes (variables)', 4: 'Follow the Box: variables' },
      story: { 2: 'A variable is a box with a name. Its number can change! Watch the code and guess the number in the box at the end.', 4: 'A variable has a name that stays and a value that can change. "=" means put in. Predict the value BEFORE you run the code.' },
      learn: [{ t: { 2: 'speed = speed + 1' }, p: { 2: 'Take what is in the box, add 1, put it back.', 4: 'The right side is worked out first, then stored in the name on the left. The box holds ONE value at a time.' } }],
      goal: { 2: 'Set your guess with − and +, then LOCK IT IN.' },
      proved: { 2: 'A variable is a box: its value changes as the code runs!', 4: 'You followed the box line by line. Loops change variables each round — that is how the battery game keeps score.' },
      tip: { 2: 'Go line by line. Write the box value after every line.' },
      start(api) { RA.clearUI(); look('stage'); boxMission(api); },
    },
    {
      id: 'race', emoji: '🏁',
      title: { 1: 'Battery Race!', 3: 'Robot Battery Race — while loop', 4: 'The Robot Battery game' },
      story: { 1: 'Drive Junji 50 metres to the charger! FAST uses lots of battery. SLOW uses a little. Don’t run out!', 3: 'Drive 50 m to the charger. The game is a WHILE loop: it keeps asking for a move while there is battery left AND the charger is far. Each move is a DECISION (if / elif / else).', 4: 'This is the Robot Battery text game from the notes, in 3D. Watch the highlighted line: the while loop keeps going while battery > 0 and distance < 50.' },
      learn: [
        { t: { 1: '⚡ Fast vs 🐢 Slow' }, p: { 1: 'Fast: +10 m, −30% battery. Slow: +5 m, −10% battery.', 3: 'f = fast: +10 m, −30%. s = slow: +5 m, −10%. c = charge: +20%, no distance. The battery never goes below 0% or above 100%.' } },
        { t: { 4: 'The code' }, p: { 4: 'Variables keep the score, the loop keeps asking, the decisions choose what each move does.' }, c: { 4: 'battery = 100\ndistance = 0\n<span class="kw">while</span> battery > 0 <span class="kw">and</span> distance < 50:\n    move = input("f, s or c: ")\n    <span class="kw">if</span> move == "f": ...' } },
      ],
      goal: { 1: 'Reach the ⚡ charger at 50 m!' },
      proved: { 1: 'You planned your battery and reached the charger!', 3: 'The while loop ran until distance reached 50. Your decisions (if/elif/else) chose each move. Too many fast moves and the loop ends with "Battery empty".' },
      tip: { 1: 'Slow is safer! Slow uses less battery.', 3: 'Fast costs 30% for 10 m; slow costs 10% for 5 m — slow goes further per % of battery. Charging adds 20%.' },
      start(api) { RA.clearUI(); look('track'); raceMission(api); },
      update(dt, api) { raceTick(dt, api); },
    },
    {
      id: 'decide', emoji: '⚖️',
      title: { 1: 'Help Junji Stand Up!', 3: 'IF–THEN rules keep Junji up', 4: 'if / elif / else: Junji’s first brain' },
      story: { 1: 'When Junji leans, which way should the wheels go? Choose, then watch!', 3: 'An if-then rule lets a computer choose what to do, based on what is true right now. Pick an action for each rule, then test it on Junji.', 4: 'Write Junji’s decision rules. Python checks from the top and runs only the FIRST branch that is true; else catches everything left.' },
      learn: [{ t: { 1: 'Wheels go under the lean', 3: 'Decisions' }, p: { 1: 'Junji leans forward? Drive forward to catch yourself!', 3: 'IF leaning forward → drive wheels forward. ELSE IF leaning back → drive back. ELSE → stay still.' }, c: { 4: '<span class="kw">if</span> tilt > 5:\n    drive("forward")\n<span class="kw">elif</span> tilt < -5:\n    drive("back")\n<span class="kw">else</span>:\n    hold()' } }],
      goal: { 1: 'Pick what the wheels do, then press TEST.' },
      proved: { 1: 'Junji drives under the lean to stay up!', 3: 'Your if / elif / else rules chose the right action each time — so Junji stayed up for 10 seconds. A robot needs a LOOP (again and again) and DECISIONS (what now?).' },
      tip: { 1: 'If Junji leans forward, the wheels must go forward too — like catching a broom on your hand.', 3: 'Wheels must drive UNDER the lean: lean forward → drive forward.' },
      start(api) { RA.clearUI(); look('lab'); decideMission(api); },
      update(dt, api) { decideTick(dt, api); },
    },
    {
      id: 'tilt-test', emoji: '🧪', ages: [4, 5],
      title: { 4: 'Tilt Tester: edge cases' },
      story: { 4: 'Finish the action(tilt) function so it prints the right message for every tilt in the table. The tests try the EDGES: 30, 5, −5, −6, −30, −31. Most bugs live at the edges!' },
      learn: [{ t: { 4: 'The table' }, p: { 4: 'more than 30 → Fallen forward! · more than 5, up to 30 → Drive forward · from −5 to 5 → Hold · from −30 to −6 → Drive back · less than −30 → Fallen backward!' } },
        { t: { 4: '> or >= ?' }, p: { 4: '<code>tilt > 5</code> is False when tilt is 5. <code>tilt >= 5</code> is True. Pick carefully!' } }],
      goal: { 4: 'Pick each sign and number, then RUN TESTS. All 8 must pass.' },
      proved: { 4: 'Your function passed every edge case: 45, 30, 6, 5, −5, −6, −30, −31. Testing the limits is where bugs hide.' },
      tip: { 4: 'Read each row: "more than 5, up to 30" means tilt > 5. "from −5 to 5" means tilt >= −5 (after the first two checks).' },
      start(api) { RA.clearUI(); look('lab'); tiltTestMission(api); },
      update(dt, api) { if (api.s.anim) api.s.anim(dt); },
    },
  ];

  // ------------------------------------------------------------ dance (loops)
  function danceMission(api) {
    const young = A <= 1;
    const pattern = young ? ['clap', 'stomp'] : ['clap', 'clap', 'stomp'];
    const times = young ? 3 : 4;
    const target = Array.from({ length: times }, () => pattern).flat();
    const s = (api.s = { prog: [], rep: 0, playing: false });
    const side = RA.side();
    const tgt = h('div', { style: { fontSize: '1.5rem', letterSpacing: '2px' } }, target.map((m) => (m === 'clap' ? '👏' : '🦶')).join(''));
    const progEl = h('div', { class: 'prog' }); const codeEl = h('div', { class: 'code', style: { marginTop: '8px', display: A >= 3 ? 'block' : 'none' } });
    const info = h('div', { style: { fontWeight: 800, color: 'var(--ink2)', marginTop: '6px' } });
    side.append(h('b', { style: { color: 'var(--orange)' } }, T({ 1: 'The dance:', 3: 'Target dance (' + target.length + ' moves)' })), tgt, h('b', { style: { color: 'var(--orange)', display: 'block', marginTop: '10px' } }, T({ 1: 'Your blocks:', 3: 'Your program' })), progEl, info, codeEl);
    const blocks = () => s.prog.length + (s.rep ? 1 : 0);
    const draw = () => {
      progEl.innerHTML = '';
      const inner = s.prog.map((m) => h('span', { class: 'cmd' }, m === 'clap' ? '👏' + T({ 1: '', 3: ' clap' }) : '🦶' + T({ 1: '', 3: ' stomp' })));
      if (s.rep) progEl.append(h('div', { class: 'cmd fn', style: { flexWrap: 'wrap', display: 'flex', gap: '4px' } }, '🔁 ×' + s.rep + ':', inner)); else progEl.append(...inner);
      info.textContent = T({ 1: '', 2: blocks() + ' blocks' });
      codeEl.innerHTML = s.rep ? code(['for i in range(' + s.rep + '):', ...s.prog.map((m) => '    ' + m + '()')]) : code(s.prog.map((m) => m + '()').concat(s.prog.length ? [] : ['# add moves']));
    };
    draw();
    const d = RA.dock();
    const add = (m) => { if (s.playing) return; if (s.rep) { RA.ui.toast('Tap ↺ Clear to change the loop', 'var(--orange)'); return; } s.prog.push(m); m === 'clap' ? RA.sfx.clap() : RA.sfx.stomp(); draw(); };
    d.append(h('button', { class: 'tile', onclick: () => add('clap') }, h('span', { class: 'e' }, '👏'), 'Clap'), h('button', { class: 'tile', onclick: () => add('stomp') }, h('span', { class: 'e' }, '🦶'), 'Stomp'));
    const repBtn = h('button', { class: 'tile', style: { background: 'var(--teal)', color: '#fff' }, onclick: () => { if (s.playing || !s.prog.length) return; s.rep = s.rep ? (s.rep % 6) + 1 : 2; RA.sfx.click(); draw(); } }, h('span', { class: 'e' }, '🔁'), T({ 1: 'Repeat', 3: 'Repeat ×n (tap again = more)' }));
    d.append(repBtn, h('button', { class: 'tile', onclick: () => { if (s.playing) return; s.prog = []; s.rep = 0; draw(); } }, h('span', { class: 'e' }, '↺'), 'Clear'),
      h('button', { class: 'tile orange', onclick: () => { if (s.playing || !s.prog.length) return; s.seq = Array.from({ length: s.rep || 1 }, () => s.prog).flat(); s.i = 0; s.tm = 0; s.playing = true; spots.forEach((sp) => (sp.intensity = 2.2)); } }, h('span', { class: 'e' }, '▶️'), 'DANCE'));
    s.check = () => {
      const ok = s.seq.length === target.length && s.seq.every((m, i) => m === target[i]);
      spots.forEach((sp) => (sp.intensity = 0)); bubble.visible = false;
      if (!ok) { RA.sfx.bad(); RA.ui.card({ emoji: '🤔', title: T({ 1: 'Not the same dance!', 3: 'That dance does not match' }), body: [T({ 1: 'Look at the dance again. Count the claps and stomps!', 3: 'Your program made ' + s.seq.length + ' moves; the target has ' + target.length + '. Compare them move by move.' })], buttons: [{ label: 'Try again' }] }); return; }
      if (!s.rep) { RA.ui.card({ emoji: '😅', title: T({ 1: 'Right dance — so many blocks!', 3: 'Correct — but ' + s.prog.length + ' blocks!' }), body: [T({ 1: 'Now try it with the 🔁 Repeat block. Fewer blocks!', 3: 'It works, but you wrote it all out. Use a loop: one round of the pattern inside Repeat.' })], buttons: [{ label: 'Use a loop' }] }); return; }
      api.win(blocks() <= pattern.length + 1 ? 3 : 2, T({ 1: 'Dance party! 🎉', 3: target.length + ' moves from ' + blocks() + ' blocks!' }));
    };
  }
  function danceTick(dt, api) {
    const s = api.s; if (!s || !s.playing) { dancer.position.y = 0.8; return; }
    s.tm += dt;
    const beat = 0.55;
    const phase = s.tm / beat;
    const m = s.seq[s.i];
    if (m === 'clap') { dancer.setLean(Math.sin(phase * Math.PI) * 12); dancer.position.y = 0.8 + Math.abs(Math.sin(phase * Math.PI)) * 0.5; }
    else { dancer.setLean(-8); dancer.position.y = 0.8; dancer.rotation.y = Math.sin(phase * Math.PI) * 0.4; }
    if (s.tm >= beat) {
      s.tm = 0; s.i++;
      if (s.i <= s.seq.length) { const prev = s.seq[s.i - 1]; prev === 'clap' ? RA.sfx.clap() : RA.sfx.stomp(); bubble.visible = true; bubble.set(prev === 'clap' ? '👏 CLAP!' : '🦶 STOMP!', prev === 'clap' ? '#FFC93C' : '#EF8633'); spots.forEach((sp, k) => (sp.intensity = (s.i + k) % 3 === 0 ? 3 : 0.8)); api.progress(s.i / s.seq.length); }
      if (s.i >= s.seq.length) { s.playing = false; dancer.rotation.y = 0; dancer.setLean(0); setTimeout(() => s.check(), 300); }
    }
  }

  // ------------------------------------------------------------ variables (follow the box)
  const BOX_ROUNDS = {
    2: [{ lines: ['apples = 3', 'apples = apples + 2'], ans: 5 }, { lines: ['stars = 4', 'stars = stars - 1', 'stars = stars + 3'], ans: 6 }],
    3: [{ lines: ['coins = 10', 'coins = coins + 5', 'coins = coins - 3', 'print(coins)'], ans: 12 }, { lines: ['speed = 3', 'speed = speed + 1', 'speed = speed * 2', 'print(speed)'], ans: 8 }],
    4: [{ lines: ['coins = 10', 'coins = coins + 5', 'coins = coins - 3', 'print(coins)'], ans: 12 }, { lines: ['total = 0', 'for n in range(1, 5):', '    total = total + n', 'print("Total:", total)'], ans: 10, loop: [1, 2, 3, 4] }],
    5: [{ lines: ['total = 0', 'for n in range(1, 5):', '    total = total + n', 'print("Total:", total)'], ans: 10, loop: [1, 2, 3, 4] }, { lines: ['battery = 50', 'while battery > 0:', '    battery = battery - 15', 'print(battery)'], ans: -10, wloop: true }],
  };
  function boxMission(api) {
    const rounds = T(BOX_ROUNDS);
    const s = (api.s = { r: 0, firstTry: 0, tries: 0 });
    const box = new THREE.Group(); const cube = RA.mesh(RA.roundBox(2, 1.6, 2, 0.15), RA.mat('#EF8633')); cube.position.y = 1.6; box.add(cube);
    const tag = W.label('', { w: 3.6 }); tag.position.y = 3.3; box.add(tag);
    const val = W.label('?', { w: 2.2, bg: '#002D5B', fg: '#fff' }); val.position.set(0, 1.7, 1.2); box.add(val);
    box.position.set(-2.5, 0.8, 0); stage.add(box); s.box = box;
    dancer.position.x = 2.5;
    const side = RA.side(); const codeEl = h('div', { class: 'code' });
    const guessEl = h('div', { style: { fontSize: '2.4rem', fontWeight: 900, color: 'var(--blue)', textAlign: 'center', minWidth: '80px' } }, '0');
    side.append(h('b', { style: { color: 'var(--orange)' } }, 'The code'), codeEl);
    let guess = 0;
    const show = () => { const R = rounds[s.r]; codeEl.innerHTML = code(R.lines); tag.set(R.lines[0].split(' ')[0] + ' box'); val.set('?'); guess = 0; guessEl.textContent = '0'; api.goal(T({ 2: 'What number is in the box at the end?', 4: 'Round ' + (s.r + 1) + ' of ' + rounds.length + ': predict the final value.' })); };
    const d = RA.dock();
    d.append(h('button', { class: 'tile', onclick: () => { guess--; guessEl.textContent = guess; RA.sfx.click(); } }, h('span', { class: 'e' }, '➖'), '−1'), guessEl,
      h('button', { class: 'tile', onclick: () => { guess++; guessEl.textContent = guess; RA.sfx.click(); } }, h('span', { class: 'e' }, '➕'), '+1'),
      h('button', { class: 'tile', onclick: () => { guess += 10; guessEl.textContent = guess; RA.sfx.click(); } }, h('span', { class: 'e' }, '⏩'), '+10'),
      h('button', { class: 'tile orange', onclick: () => lock() }, h('span', { class: 'e' }, '🔒'), 'Lock it in'));
    function trace(R) {
      // replay the code line by line, returning [lineIndex, value]
      const out = []; let v = +R.lines[0].split('=')[1]; out.push([0, v]);
      if (R.loop) { for (const n of R.loop) { v = v + n; out.push([2, v]); } }
      else if (R.wloop) { while (v > 0) { v -= 15; out.push([2, v]); } }
      else R.lines.slice(1).forEach((l, i) => { const m = l.match(/=\s*\w+\s*([+\-*])\s*(\d+)/); if (m) { v = m[1] === '+' ? v + +m[2] : m[1] === '-' ? v - +m[2] : v * +m[2]; out.push([i + 1, v]); } });
      return out;
    }
    function lock() {
      const R = rounds[s.r]; s.tries++;
      const steps = trace(R); let k = 0;
      const play = () => {
        if (k >= steps.length) {
          if (guess === R.ans) { RA.sfx.good(); RA.props.sparkle(W, new THREE.Vector3(-2.5, 3, 0)); if (s.tries === 1) s.firstTry++; s.r++; s.tries = 0; api.progress(s.r / rounds.length);
            if (s.r >= rounds.length) { stage.remove(box); dancer.position.x = 0; api.win(s.firstTry === rounds.length ? 3 : s.firstTry ? 2 : 1, 'You can read variables!'); }
            else RA.ui.card({ emoji: '🎯', title: 'Correct! The box holds ' + R.ans, body: [R.wloop ? 'It is not 0! The loop checks battery > 0 at the START of each round: 50 → 35 → 20 → 5 → −10. At −10 the check is False, so it stops.' : 'You followed the box line by line.'], buttons: [{ label: 'Next code ▶', onclick: show }] });
          } else { RA.sfx.bad(); RA.ui.card({ emoji: '📦', title: 'The box holds ' + R.ans + ', not ' + guess, body: ['Watch the box values: ' + steps.map((x) => x[1]).join(' → ') + '. Have another go!'], buttons: [{ label: 'Try again', onclick: () => { val.set('?'); codeEl.innerHTML = code(R.lines); } }] }); }
          return;
        }
        const [li, v] = steps[k++]; codeEl.innerHTML = code(R.lines, li); val.set(String(v)); RA.sfx.beep(500 + k * 60);
        cube.scale.setScalar(1.15); setTimeout(() => cube.scale.setScalar(1), 150);
        setTimeout(play, 700);
      };
      play();
    }
    show();
  }
  missions.find((m) => m.id === 'boxes').stop = (api) => { if (api.s.box) stage.remove(api.s.box); dancer.position.x = 0; };

  // ------------------------------------------------------------ battery race (while loop + decisions)
  const RACE_CODE = ['battery = 100', 'distance = 0', 'while battery > 0 and distance < 50:', '    move = input("f, s or c: ")', '    if move == "f":', '        distance = distance + 10', '        battery = battery - 30', '    elif move == "s":', '        distance = distance + 5', '        battery = battery - 10', '    elif move == "c":', '        battery = battery + 20', '    else:', '        print("The robot doesn\'t understand!")', '    battery = max(0, min(100, battery))', 'if distance >= 50:', '    print("You reached the charger!")', 'else:', '    print("Battery empty. Game over.")'];
  function raceMission(api) {
    const s = (api.s = { battery: 100, distance: 0, turns: 0, shown: 0, anim: 0, over: false });
    racer.position.set(0, 0, 0);
    const side = RA.side();
    const bat = h('div', { class: 'bar', style: { height: '22px' } }, h('i', { style: { width: '100%', background: 'linear-gradient(90deg,#2ecc71,#9be15d)' } }));
    const stats = h('div', { style: { fontWeight: 900, fontSize: '1.15rem', color: 'var(--blue)', margin: '6px 0' } });
    const codeEl = h('div', { class: 'code', style: { fontSize: '.78rem', display: A >= 4 ? 'block' : 'none' } });
    const logEl = h('div', { style: { fontFamily: 'Consolas,monospace', fontSize: '.85rem', background: 'var(--container-low)', borderRadius: '10px', padding: '8px', marginTop: '8px', maxHeight: '120px', overflow: 'auto', display: A >= 3 ? 'block' : 'none' } });
    side.append(h('b', { style: { color: 'var(--orange)' } }, '🔋 Battery'), bat, stats, codeEl, logEl);
    const draw = (hl = 2) => {
      bat.firstChild.style.width = s.battery + '%'; bat.firstChild.style.background = s.battery > 40 ? 'linear-gradient(90deg,#2ecc71,#9be15d)' : s.battery > 20 ? 'linear-gradient(90deg,#FFC93C,#ffe08a)' : 'linear-gradient(90deg,#D9483B,#f08a7f)';
      stats.textContent = 'Battery ' + s.battery + '% · Distance ' + s.distance + ' m' + (A >= 2 ? ' · Turns ' + s.turns : '');
      codeEl.innerHTML = code(RACE_CODE, hl); api.progress(s.distance / 50);
    };
    draw();
    const d = RA.dock();
    const mv = (k) => () => move(k);
    d.append(h('button', { class: 'tile orange', onclick: mv('f') }, h('span', { class: 'e' }, '⚡'), T({ 1: 'FAST', 3: 'f · fast' })), h('button', { class: 'tile', onclick: mv('s') }, h('span', { class: 'e' }, '🐢'), T({ 1: 'SLOW', 3: 's · slow' })));
    if (A >= 3) d.append(h('button', { class: 'tile', onclick: mv('c') }, h('span', { class: 'e' }, '🔌'), 'c · charge'), h('button', { class: 'tile', onclick: mv('x') }, h('span', { class: 'e' }, '❓'), 'wrong key'));
    function move(k) {
      if (s.over) return;
      s.turns++; let hl = 4;
      if (k === 'f') { s.distance += 10; s.battery -= 30; hl = 5; RA.sfx.tone(300, 0.3, 'sawtooth', 0.08); }
      else if (k === 's') { s.distance += 5; s.battery -= 10; hl = 8; RA.sfx.tone(220, 0.25, 'triangle', 0.1); }
      else if (k === 'c') { s.battery += 20; hl = 11; RA.sfx.good(); RA.props.sparkle(W, racer.getWorldPosition(new THREE.Vector3()).setY(2), '#2ecc71'); }
      else { hl = 13; RA.ui.toast("The robot doesn't understand!", 'var(--bad)'); }
      s.battery = Math.max(0, Math.min(100, s.battery));
      logEl.append(h('div', {}, '> ' + k + '   Distance: ' + s.distance + ' m  Battery: ' + s.battery + ' %')); logEl.scrollTop = 1e6;
      s.anim = 0.45; s.speed = k === 'f' ? 2 : 1;
      draw(hl);
      if (!(s.battery > 0 && s.distance < 50)) {
        s.over = true;
        setTimeout(() => {
          draw(s.distance >= 50 ? 16 : 18);
          if (s.distance >= 50) { RA.props.sparkle(W, new THREE.Vector3(40, 2, -50)); api.win(A <= 2 ? 3 : s.turns <= 8 ? 3 : s.turns <= 10 ? 2 : 1, 'You reached the charger in ' + s.turns + ' turns!'); }
          else { racer.mood('sad'); api.fail('Battery empty at ' + s.distance + ' m. Game over.'); }
        }, 900);
      }
    }
  }
  function raceTick(dt, api) {
    const s = api.s; if (!s) return;
    const goalZ = -s.distance;
    if (racer.position.z > goalZ + 0.01) { const v = Math.min(racer.position.z - goalZ, dt * 8 * (s.speed || 1)); racer.position.z -= v; racer.spin(v); racer.setLean(10 * (s.speed || 1)); }
    else racer.setLean(0);
    s.anim = Math.max(0, s.anim - dt);
  }

  // ------------------------------------------------------------ decisions on the wobble board
  const ACTS = [{ k: 1, e: '⬆️', t: 'drive forward' }, { k: -1, e: '⬇️', t: 'drive back' }, { k: 0, e: '✋', t: 'stay still' }];
  function decideMission(api) {
    const s = (api.s = { rules: { fw: null, bk: null, el: A <= 1 ? 0 : null }, sim: null, runs: 0 });
    const side = RA.side();
    const rows = [['fw', T({ 1: '😮 Junji leans FORWARD', 3: 'IF leaning forward (tilt > 5)', 4: 'if tilt > 5:' })], ['bk', T({ 1: '😮 Junji leans BACK', 3: 'ELSE IF leaning back (tilt < −5)', 4: 'elif tilt < -5:' })]];
    if (A >= 2) rows.push(['el', T({ 2: 'ELSE (nearly upright)', 4: 'else:' })]);
    const draw = () => {
      side.innerHTML = ''; side.append(h('b', { style: { color: 'var(--orange)' } }, T({ 1: 'What do the wheels do?', 3: 'Junji’s rules', 4: 'def check_tilt(tilt):' })));
      rows.forEach(([key, label]) => side.append(h('div', { style: { margin: '8px 0' } }, h('div', { style: { fontWeight: 800, fontFamily: A >= 4 ? 'Consolas,monospace' : '' } }, label),
        h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' } }, ACTS.map((a) => h('button', { class: 'chip' + (s.rules[key] === a.k ? ' sel' : ''), onclick: () => { s.rules[key] = a.k; RA.sfx.click(); draw(); } }, h('span', { class: 'e' }, a.e), A >= 2 ? a.t : ''))))));
    };
    draw();
    const timeEl = h('div', { class: 'pill' }, '⏱ 0.0 s');
    const d = RA.dock();
    d.append(timeEl, h('button', { class: 'tile orange', onclick: () => {
      if (Object.values(s.rules).some((v) => v === null)) { RA.ui.toast('Pick an action for every rule!', 'var(--bad)'); return; }
      s.runs++; const r = s.rules;
      s.brain = (sn) => { const dir = sn.tilt > 5 ? r.fw : sn.tilt < -5 ? r.bk : r.el; const mag = Math.abs(0.1 * sn.tilt + 0.02 * sn.tilt_speed); return dir * mag; };
      s.sim = new JunjiSim({ tilt0: s.runs % 2 ? 8 : -8 }); s.timeEl = timeEl; balancer.mood('happy');
    } }, h('span', { class: 'e' }, '▶️'), T({ 1: 'TEST', 3: 'TEST for 10 s' })));
  }
  function decideTick(dt, api) {
    const s = api.s; if (!s || !s.sim) return;
    s.sim.step(dt, s.brain);
    const tilt = s.sim.tiltDeg();
    balancer.setLean(tilt); balancer.position.x = RA.clamp(s.sim.x, -7, 7); balancer.spin(s.sim.v * dt);
    tiltLab.set('tilt ' + tilt.toFixed(0) + '°', Math.abs(tilt) < 5 ? '#E6F6EC' : '#FFF1E5');
    s.timeEl.textContent = '⏱ ' + s.sim.t.toFixed(1) + ' s'; api.progress(s.sim.t / 10);
    if (s.sim.fell) { const f = s.sim.fell; s.sim = null; balancer.mood('sad'); balancer.setLean(f.dir === 'forward' ? 80 : -80); api.fail(T({ 1: 'Junji fell over! 💥', 3: 'Junji fell ' + f.dir + ' after ' + f.t.toFixed(1) + ' s' })); return; }
    if (s.sim.t >= 10) { s.sim = null; balancer.setLean(0); api.win(s.runs <= 1 ? 3 : s.runs <= 3 ? 2 : 1, 'Junji stayed up for 10 seconds!'); }
  }

  // ------------------------------------------------------------ tilt tester (edge cases)
  const TESTS = [[45, 'Fallen forward!'], [30, 'Drive forward'], [6, 'Drive forward'], [5, 'Hold'], [-5, 'Hold'], [-6, 'Drive back'], [-30, 'Drive back'], [-31, 'Fallen backward!']];
  function tiltTestMission(api) {
    const lines = [{ kw: 'if', op: '>', n: 20, msg: 'Fallen forward!' }, { kw: 'elif', op: '>', n: 0, msg: 'Drive forward' }, { kw: 'elif', op: '>=', n: 0, msg: 'Hold' }, { kw: 'elif', op: '>=', n: -20, msg: 'Drive back' }];
    const NUMS = [-31, -30, -6, -5, 0, 5, 6, 20, 30, 31];
    const s = (api.s = { runs: 0 });
    const side = RA.side();
    const draw = (results) => {
      side.innerHTML = ''; side.append(h('b', { style: { color: 'var(--orange)', fontFamily: 'Consolas,monospace' } }, 'def action(tilt):'));
      lines.forEach((L) => side.append(h('div', { style: { fontFamily: 'Consolas,monospace', margin: '6px 0', display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' } },
        h('span', { style: { color: 'var(--orange)', fontWeight: 800, paddingLeft: '12px' } }, L.kw), ' tilt ',
        h('button', { class: 'chip', style: { padding: '2px 8px' }, onclick: () => { L.op = L.op === '>' ? '>=' : '>'; draw(); } }, L.op),
        h('button', { class: 'chip', style: { padding: '2px 8px' }, onclick: () => { L.n = NUMS[(NUMS.indexOf(L.n) + 1) % NUMS.length]; draw(); } }, String(L.n)), ':',
        h('div', { style: { width: '100%', paddingLeft: '30px' } }, 'return "' + L.msg + '"'))));
      side.append(h('div', { style: { fontFamily: 'Consolas,monospace', paddingLeft: '12px' } }, h('span', { style: { color: 'var(--orange)', fontWeight: 800 } }, 'else'), ':'), h('div', { style: { fontFamily: 'Consolas,monospace', paddingLeft: '30px' } }, 'return "Fallen backward!"'));
      side.append(h('small', { style: { color: 'var(--ink2)' } }, 'Tap a sign or a number to change it.'));
      if (results) side.append(h('div', { class: 'learn', style: { display: 'grid', gap: '4px', marginTop: '8px' } }, results.map((r) => h('div', { style: { fontSize: '.85rem', padding: '4px 8px', borderRadius: '8px', background: r.ok ? '#E6F6EC' : '#FCE9E7' } }, (r.ok ? '✅ ' : '❌ ') + 'action(' + r.t + ') → "' + r.got + '"' + (r.ok ? '' : '  (want "' + r.want + '")')))));
    };
    draw();
    const action = (t) => { for (const L of lines) if (L.op === '>' ? t > L.n : t >= L.n) return L.msg; return 'Fallen backward!'; };
    RA.dock().append(h('button', { class: 'tile orange', onclick: () => {
      s.runs++;
      const results = TESTS.map(([t, want]) => ({ t, want, got: action(t), ok: action(t) === want }));
      draw(results); const pass = results.filter((r) => r.ok).length; api.progress(pass / 8);
      // animate Junji leaning to each test value
      let k = 0, tm = 0; s.anim = (dt) => { tm += dt; if (tm > 0.35) { tm = 0; k++; } if (k < TESTS.length) { balancer.setLean(TESTS[k][0]); tiltLab.set('action(' + TESTS[k][0] + ')', results[k].ok ? '#E6F6EC' : '#FCE9E7'); } else { s.anim = null; balancer.setLean(0); if (pass === 8) api.win(s.runs <= 2 ? 3 : s.runs <= 4 ? 2 : 1, 'All 8 tests pass!'); else { RA.sfx.bad(); RA.ui.toast(pass + ' / 8 tests pass', 'var(--orange)'); } } };
    } }, h('span', { class: 'e' }, '🧪'), 'RUN TESTS'));
  }

  RA.ui.top({ week: 3, title: 'Loop Party & Battery Race', help: () => RA.ui.card({ emoji: '❓', title: 'How to play', body: [T({ 1: 'Tap the big buttons. Watch Junji. Get stars!', 3: 'Use the buttons at the bottom. Drag to look around. Open 🗺️ to pick a mission.' })], dismiss: true }) });
  const MR = RA.missions({ game: 'w3', week: 3, list: missions });
  W.onFrame((dt, t) => { MR.update(dt); rim.rotation.z = t * 0.3; });
  W.start(); MR.begin();
  window.__MR = MR;
})();
