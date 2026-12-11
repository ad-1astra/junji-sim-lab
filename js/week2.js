/* Week 2 — Garden Path: an algorithm is a recipe (instructions, order, bugs, flowcharts, functions). */
(function () {
  'use strict';
  if (!RA.requireProfile()) return;
  const h = RA.h, T = RA.T, A = RA.age();
  const W = RA.world({ skyTop: 0x2f86d6, skyBottom: 0xd8f0ff, cam: [0, 12, 12], dist: 15, pitch: 0.85, yaw: 0, target: [0, 0, 0], groundTint: 0x5a9a3e });
  const THREE = W.THREE;
  RA.props.ground(W, 'grass', 220);
  RA.props.scenery(W, { r0: 13, r1: 45, trees: 55, flowers: 140, seed: 7 });
  const CELL = 2;
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W
  const DNAME = ['north', 'east', 'south', 'west'];
  const NUMS = A >= 4; // forward(n) for older players

  // ------------------------------------------------------------ board
  let board = null, bot = null, B = null;
  function buildBoard(rows, opt = {}) {
    if (board) W.scene.remove(board);
    board = new THREE.Group(); W.scene.add(board);
    const H = rows.length, Wd = rows[0].length;
    B = { rows, H, Wd, rocks: new Set(), start: null, dir: opt.dir ?? 0, charger: null, batteries: [], heights: opt.heights || {} };
    const ox = -((Wd - 1) * CELL) / 2, oz = -((H - 1) * CELL) / 2;
    B.pos = (x, z) => new THREE.Vector3(ox + x * CELL, (B.heights[x + ',' + z] || 0) * 0.5, oz + z * CELL);
    for (let z = 0; z < H; z++) for (let x = 0; x < Wd; x++) {
      const c = rows[z][x]; const hgt = (B.heights[x + ',' + z] || 0) * 0.5;
      const tile = RA.mesh(RA.roundBox(CELL * 0.94, 0.3 + hgt, CELL * 0.94, 0.12), RA.mat((x + z) % 2 ? '#d9a877' : '#e8bf8c', { roughness: 0.8 }));
      tile.position.copy(B.pos(x, z)); tile.position.y = (0.3 + hgt) / 2 - 0.05; board.add(tile);
      if (c === '#') { B.rocks.add(x + ',' + z); const r = RA.props.rock(0, 0, 1.6); r.position.add(B.pos(x, z)); r.position.y += 0.3; board.add(r); }
      if (c === 'S') B.start = [x, z];
      if (c === 'C') { B.charger = [x, z]; const pad = RA.mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.12, 32), RA.mat('#EF8633', { emissive: '#EF8633', emissiveIntensity: 0.35 })); pad.position.copy(B.pos(x, z)); pad.position.y += 0.32; board.add(pad); const bolt = W.label('⚡ Charger', { w: 2.6, bg: '#EF8633', fg: '#fff' }); bolt.position.copy(B.pos(x, z)); bolt.position.y += 2.4; board.add(bolt); }
      if (c === 'B') { const cap = RA.mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.8, 18), RA.mat('#2ecc71', { emissive: '#2ecc71', emissiveIntensity: 0.3 })); cap.position.copy(B.pos(x, z)); cap.position.y += 0.85; cap.userData.cell = x + ',' + z; board.add(cap); B.batteries.push(cap); const tag = W.label('+5', { w: 1.2, bg: '#2ecc71', fg: '#fff' }); tag.position.copy(cap.position); tag.position.y += 0.9; cap.add(tag); tag.position.set(0, 0.9, 0); }
    }
    if (bot) W.scene.remove(bot);
    bot = RA.junji(); bot.scale.setScalar(0.85); W.scene.add(bot);
    resetBot();
    W.orbit.target.set(0, 0, 0); W.orbit.dist = Math.max(H, Wd) * 3.2 + 2;
  }
  let st = null; // robot run state
  function resetBot() {
    st = { x: B.start[0], z: B.start[1], d: B.dir, energy: B.energy ?? 99, taken: new Set(), crashed: false };
    bot.position.copy(B.pos(st.x, st.z)); bot.position.y += 0.25; bot.rotation.y = -st.d * Math.PI / 2 + Math.PI; bot.setLean(0); bot.mood('happy');
    B.batteries.forEach((b) => (b.visible = true));
  }
  const inside = (x, z) => x >= 0 && z >= 0 && x < B.Wd && z < B.H;

  // ------------------------------------------------------------ par solver (fewest commands)
  function solvePar(rows, dir, energy) {
    const H = rows.length, Wd = rows[0].length; let s0, goal; const bats = [];
    for (let z = 0; z < H; z++) for (let x = 0; x < Wd; x++) { if (rows[z][x] === 'S') s0 = [x, z]; if (rows[z][x] === 'C') goal = [x, z]; if (rows[z][x] === 'B') bats.push(x + ',' + z); }
    const key = (s) => s.join('|');
    const start = [s0[0], s0[1], dir, energy, 0]; const seen = new Set([key(start)]); let q = [start], depth = 0;
    while (q.length && depth < 30) {
      const nq = [];
      for (const s of q) {
        const [x, z, d, e, mask] = s;
        if (x === goal[0] && z === goal[1]) return depth;
        const nexts = [[x, z, (d + 3) % 4, e, mask], [x, z, (d + 1) % 4, e, mask]];
        let cx = x, cz = z, ce = e, cm = mask;
        for (let n = 1; n <= (NUMS ? 8 : 1); n++) {
          cx += DIRS[d][0]; cz += DIRS[d][1]; ce--;
          if (cx < 0 || cz < 0 || cx >= Wd || cz >= H || rows[cz][cx] === '#' || ce < 0) break;
          const bi = bats.indexOf(cx + ',' + cz); if (bi >= 0 && !(cm & (1 << bi))) { cm |= 1 << bi; ce += 5; }
          nexts.push([cx, cz, d, ce, cm]);
        }
        for (const n of nexts) { const k = key(n); if (!seen.has(k)) { seen.add(k); nq.push(n); } }
      }
      q = nq; depth++;
    }
    return 99;
  }

  // ------------------------------------------------------------ program editor
  // a program is a list of blocks: {c:'F'|'L'|'R'|'FN', n} ; FN = call of the user's function
  const LABEL = {
    F: (n) => T({ 1: '⬆️', 3: '⬆️ forward' + (n > 1 ? ' ×' + n : ''), 4: 'forward(' + (n || 1) + ')' }),
    L: () => T({ 1: '↰', 3: '↰ left', 4: 'left()' }),
    R: () => T({ 1: '↱', 3: '↱ right', 4: 'right()' }),
    FN: () => T({ 1: '⭐', 3: '⭐ step_up', 4: 'step_up()' }),
  };
  function editor(api, { allowFn = false, maxBlocks = 40, locked = false, prog = [], onRun, cycle = false } = {}) {
    RA.clearUI();
    const s = api.s; s.prog = prog.map((b) => Object.assign({}, b)); s.fn = s.fn || [];
    const side = RA.side();
    const progEl = h('div', { class: 'prog', 'aria-label': 'Your program' });
    const fnEl = h('div', { class: 'prog', style: { borderColor: 'var(--teal)' } });
    const codeEl = h('div', { class: 'code', style: { marginTop: '8px', display: A >= 4 ? 'block' : 'none' } });
    const countEl = h('div', { style: { fontWeight: 800, color: 'var(--ink2)', marginTop: '6px' } });
    side.append(h('b', { style: { color: 'var(--orange)' } }, T({ 1: 'Your plan', 3: 'Your program (the plan)', 4: 'Your program' })), progEl, countEl);
    if (allowFn) side.append(h('b', { style: { color: 'var(--teal)', display: 'block', marginTop: '10px' } }, T({ 3: '⭐ Your new move: step_up', 4: 'def step_up():' })), fnEl);
    side.append(codeEl);
    let target = 'main';
    const draw = () => {
      progEl.innerHTML = ''; fnEl.innerHTML = '';
      s.prog.forEach((b, i) => progEl.append(h('button', { class: 'cmd' + (b.c === 'FN' ? ' fn' : '') + (b.bug ? ' bug' : ''), 'data-i': i, title: cycle ? 'Tap to change' : 'Tap to remove', onclick: () => { if (s.running) return; if (cycle) { b.c = { F: 'L', L: 'R', R: 'F' }[b.c]; b.n = 1; } else if (!locked) s.prog.splice(i, 1); RA.sfx.click(); draw(); } }, LABEL[b.c](b.n))));
      s.fn.forEach((b, i) => fnEl.append(h('button', { class: 'cmd', onclick: () => { if (s.running) return; s.fn.splice(i, 1); draw(); } }, LABEL[b.c](b.n))));
      if (!s.prog.length) progEl.append(h('span', { style: { color: 'var(--ink2)' } }, T({ 1: 'Tap the arrows below 👇', 3: 'Tap commands below to build your plan.' })));
      if (allowFn && !s.fn.length) fnEl.append(h('span', { style: { color: 'var(--ink2)' } }, T({ 3: 'Tap "Edit step_up", then add commands.' })));
      countEl.textContent = (A >= 2 ? s.prog.length + ' command' + (s.prog.length === 1 ? '' : 's') : '') + (api.par ? '  ·  par ' + api.par : '') + (maxBlocks < 40 ? '  ·  max ' + maxBlocks : '');
      const py = (b) => (b.c === 'F' ? 'forward(' + (NUMS ? b.n || 1 : '') + ')' : b.c === 'L' ? 'left()' : b.c === 'R' ? 'right()' : 'step_up()');
      codeEl.innerHTML = (allowFn ? '<span class="kw">def</span> step_up():\n' + (s.fn.length ? s.fn.map((b) => '    ' + py(b)).join('\n') : '    <span class="cm"># add moves</span>') + '\n\n' : '') + (s.prog.length ? s.prog.map(py).join('\n') : '<span class="cm"># your program</span>');
    };
    s.redraw = draw; s.progEl = progEl;
    const add = (c) => {
      if (s.running || locked) return; RA.sfx.click();
      const list = target === 'fn' ? s.fn : s.prog;
      if (target === 'main' && s.prog.length >= maxBlocks) { RA.ui.toast('Too many blocks! Max ' + maxBlocks, 'var(--bad)'); return; }
      const last = list[list.length - 1];
      if (c === 'F' && NUMS && last && last.c === 'F') last.n = (last.n || 1) + 1; else list.push({ c, n: 1 });
      draw();
    };
    const d = RA.dock();
    if (!locked) {
      d.append(h('button', { class: 'tile', onclick: () => add('F') }, h('span', { class: 'e' }, '⬆️'), T({ 1: 'Go', 3: 'Forward' })),
        h('button', { class: 'tile', onclick: () => add('L') }, h('span', { class: 'e' }, '↰'), T({ 1: 'Turn', 3: 'Left' })),
        h('button', { class: 'tile', onclick: () => add('R') }, h('span', { class: 'e' }, '↱'), T({ 1: 'Turn', 3: 'Right' })));
      if (allowFn) {
        const tb = h('button', { class: 'tile', style: { background: 'var(--teal)', color: '#fff' }, onclick: () => { target = target === 'fn' ? 'main' : 'fn'; tb.lastChild.textContent = target === 'fn' ? 'Done editing' : 'Edit step_up'; RA.sfx.click(); } }, h('span', { class: 'e' }, '✏️'), 'Edit step_up');
        d.append(tb, h('button', { class: 'tile', style: { background: 'var(--teal)', color: '#fff' }, onclick: () => { if (!s.fn.length) { RA.ui.toast('Teach step_up first!', 'var(--bad)'); return; } const t0 = target; target = 'main'; add('FN'); target = t0; } }, h('span', { class: 'e' }, '⭐'), 'Use step_up'));
      }
      d.append(h('button', { class: 'tile', onclick: () => { if (s.running) return; const list = target === 'fn' ? s.fn : s.prog; list.pop(); draw(); } }, h('span', { class: 'e' }, '⌫'), 'Undo'));
    }
    d.append(h('button', { class: 'tile orange', style: { minWidth: '110px' }, onclick: () => { if (!s.running) run(api, onRun); } }, h('span', { class: 'e' }, '▶️'), 'RUN'));
    draw();
  }

  // expand to primitive steps, keeping which block each came from
  function expand(s) {
    const out = [];
    s.prog.forEach((b, i) => {
      if (b.c === 'FN') s.fn.forEach((f) => { for (let k = 0; k < (f.c === 'F' ? f.n || 1 : 1); k++) out.push({ c: f.c, i }); });
      else for (let k = 0; k < (b.c === 'F' ? b.n || 1 : 1); k++) out.push({ c: b.c, i });
    });
    return out;
  }
  function run(api, onRun) {
    const s = api.s; resetBot(); s.running = true;
    s.queue = expand(s); s.k = 0; s.anim = null; s.onRun = onRun; s.result = null;
    if (!s.queue.length) { s.running = false; RA.ui.toast('Add some commands first!', 'var(--bad)'); }
  }
  const STEP = [0.7, 0.55, 0.42, 0.36, 0.3][A - 1];
  function tick(dt, api) {
    const s = api.s; if (!s.running) return;
    if (s.anim) {
      s.anim.t += dt / STEP; const k = Math.min(1, s.anim.t), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      bot.position.lerpVectors(s.anim.p0, s.anim.p1, e); bot.rotation.y = s.anim.r0 + (s.anim.r1 - s.anim.r0) * e;
      if (s.anim.fall) { bot.position.y -= k * k * 3; bot.setLean(k * 80); }
      if (s.anim.bump) { bot.position.lerpVectors(s.anim.p0, s.anim.p1, Math.sin(k * Math.PI) * 0.3); bot.setLean(Math.sin(k * Math.PI) * 25); }
      if (s.anim.c === 'F' && !s.anim.bump && !s.anim.fall) { bot.spin(CELL * dt / STEP); bot.setLean(Math.sin(k * Math.PI) * 10); }
      if (k >= 1) { s.anim = null; if (s.result) return finishRun(api); }
      return;
    }
    if (s.k >= s.queue.length) return finishRun(api);
    const q = s.queue[s.k++];
    [...s.progEl.children].forEach((el, i) => el.classList.toggle('run', i === q.i));
    const p0 = bot.position.clone(), r0 = bot.rotation.y;
    if (q.c === 'L') { st.d = (st.d + 3) % 4; s.anim = { t: 0, p0, p1: p0, r0, r1: r0 + Math.PI / 2, c: 'L' }; RA.sfx.beep(520); }
    else if (q.c === 'R') { st.d = (st.d + 1) % 4; s.anim = { t: 0, p0, p1: p0, r0, r1: r0 - Math.PI / 2, c: 'R' }; RA.sfx.beep(520); }
    else {
      const nx = st.x + DIRS[st.d][0], nz = st.z + DIRS[st.d][1];
      if (st.energy <= 0) { s.result = 'empty'; s.anim = { t: 0, p0, p1: p0, r0, r1: r0, c: 'X' }; bot.mood('sad'); return; }
      if (!inside(nx, nz)) { s.result = 'fell'; const p1 = p0.clone().add(new THREE.Vector3(DIRS[st.d][0] * CELL, 0, DIRS[st.d][1] * CELL)); s.anim = { t: 0, p0, p1, r0, r1: r0, c: 'F', fall: true }; RA.sfx.bad(); return; }
      if (B.rocks.has(nx + ',' + nz)) { s.result = 'rock'; const p1 = p0.clone().add(new THREE.Vector3(DIRS[st.d][0] * CELL, 0, DIRS[st.d][1] * CELL)); s.anim = { t: 0, p0, p1, r0, r1: r0, c: 'F', bump: true }; bot.mood('sad'); RA.sfx.bad(); return; }
      st.x = nx; st.z = nz; st.energy--;
      const p1 = B.pos(nx, nz); p1.y += 0.25;
      s.anim = { t: 0, p0, p1, r0, r1: r0, c: 'F' }; RA.sfx.beep(660);
      const bat = B.batteries.find((b) => b.visible && b.userData.cell === nx + ',' + nz);
      if (bat) { bat.visible = false; st.energy += 5; RA.props.sparkle(W, p1.clone().setY(1), '#2ecc71'); RA.ui.toast('+5 battery! 🔋'); }
      if (s.onEnergy) s.onEnergy(st.energy);
    }
  }
  function finishRun(api) {
    const s = api.s; s.running = false; [...s.progEl.children].forEach((el) => el.classList.remove('run'));
    const atC = st.x === B.charger[0] && st.z === B.charger[1];
    const res = s.result || (atC ? 'dock' : 'short');
    s.onRun ? s.onRun(res) : defaultResult(api, res);
  }
  const WHY = {
    rock: { 1: 'Bump! A rock was in the way. Fix your plan.', 3: 'Bug! The robot hit a rock. Find the wrong step and fix it.' },
    fell: { 1: 'Oops! The robot went off the garden.', 3: 'Bug! The robot drove off the edge. Check your turns.' },
    short: { 1: 'Not there yet! Add more steps.', 3: 'The program ended before the charger. A step is missing.' },
    empty: { 1: 'Out of battery! Grab the green battery first.', 3: 'Battery empty! Plan a route that fetches the +5 battery first.' },
  };
  function defaultResult(api, res) {
    if (res === 'dock') {
      const n = api.s.prog.length, par = api.par;
      bot.mood('happy'); RA.props.sparkle(W, bot.position.clone().setY(1.5));
      api.win(n <= par ? 3 : n <= par + 3 ? 2 : 1, 'Docked in ' + n + ' commands' + (par ? ' (par ' + par + ')' : '') + '!');
    } else { RA.sfx.bad(); RA.ui.card({ emoji: res === 'rock' ? '🪨' : res === 'empty' ? '🪫' : '🐞', title: T({ 1: 'Try again!', 3: 'Bug found!' }), body: [T(WHY[res]), T({ 3: 'Debugging means finding the wrong step and fixing it.' })], buttons: [{ label: 'Fix my plan', onclick: () => resetBot() }] }); }
  }

  // ------------------------------------------------------------ maps
  const MAPS = {
    remote: ['.....', '..C..', '.....', '.....', '..S..'],
    rocksSmall: ['..C', '.#.', 'S..'],
    rocks: ['#...C', '.#.#.', '...#.', '.#...', 'S..#.'],
    battery: ['.....', '.#.#.', 'B....', '.#.#.', 'S...C'],
    stairs: ['###.C', '##..#', '#..##', '..###', 'S####'],
  };
  const BUGGY = { 1: [1], 2: [2], 3: [2, 5], 4: [2, 5, 8], 5: [2, 5, 8] }; // which blocks are broken
  const ROCKS_SOLUTION = ['F', 'F', 'R', 'F', 'F', 'L', 'F', 'F', 'R', 'F', 'F'];

  // stairs: heights along the zig-zag
  const STAIR_H = { '0,4': 0, '0,3': 1, '1,3': 1, '1,2': 2, '2,2': 2, '2,1': 3, '3,1': 3, '3,0': 4, '4,0': 4 };

  // ------------------------------------------------------------ tea (recipe order) table
  const TEA = {
    1: [['Boil the water', '♨️'], ['Pour water into the cup', '🫖'], ['Drink the tea', '☕']],
    3: [['Boil the water', '♨️'], ['Put a tea bag in a cup', '🍵'], ['Pour the hot water into the cup', '🫖'], ['Add sugar and stir', '🥄'], ['Drink the tea', '☕']],
  };
  let teaScene = null;
  function buildTea() {
    teaScene = new THREE.Group();
    const table = RA.mesh(RA.roundBox(6, 0.3, 3.2, 0.12), RA.mat('#b97a4a')); table.position.y = 1.6; teaScene.add(table);
    [[-2.6, -1.3], [2.6, -1.3], [-2.6, 1.3], [2.6, 1.3]].forEach(([x, z]) => { const l = RA.mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.6), RA.mat('#8a5a36')); l.position.set(x, 0.8, z); teaScene.add(l); });
    const kettle = RA.mesh(new THREE.SphereGeometry(0.6, 20, 16), RA.mat('#F27BA6', { metalness: 0.3, roughness: 0.3 })); kettle.position.set(-1.6, 2.3, 0); kettle.scale.y = 0.9; teaScene.add(kettle);
    const spout = RA.mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.7), RA.mat('#F27BA6')); spout.rotation.z = -1; spout.position.set(-1.0, 2.5, 0); teaScene.add(spout);
    const cup = RA.mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.7, 24, 1, true), RA.mat('#ffffff', { side: THREE.DoubleSide })); cup.position.set(1.2, 2.1, 0); teaScene.add(cup);
    const tea = RA.mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 24), RA.mat('#a0522d')); tea.position.set(1.2, 1.8, 0); tea.visible = false; teaScene.add(tea);
    teaScene.userData = { tea, kettle };
    W.scene.add(teaScene);
  }

  // ------------------------------------------------------------ missions
  function leaveBoard() { if (board) { W.scene.remove(board); board = null; } if (bot) { W.scene.remove(bot); bot = null; } if (teaScene) { W.scene.remove(teaScene); teaScene = null; } RA.clearUI(); }
  const missions = [
    {
      id: 'remote', emoji: '🎮',
      title: { 1: 'Drive to the Charger', 3: 'Mission 1 · Remote control' },
      story: { 1: 'Junji is hungry for power! Press the arrows to drive Junji to the orange charger.', 3: 'Drive Junji to the charger with the remote. Every button you press is written down. A program is just your button presses written down!' },
      learn: [{ t: { 1: 'One step = one instruction', 3: 'Instruction → Algorithm → Program' }, p: { 1: 'Each arrow is one instruction for the robot.', 3: 'An instruction is one step. An algorithm is all the steps, in order, like a recipe. A program is an algorithm in code.' } }],
      goal: { 1: 'Press ⬆️ to go to the ⚡ charger!', 3: 'Use the remote buttons to dock on the charger.' },
      proved: { 1: 'Robots follow instructions one at a time!', 3: 'Your presses became a program. A program can be run again and again, exactly, with no person pressing buttons.' },
      tip: { 1: 'Press the up arrow!' },
      start(api) {
        leaveBoard(); B && (B.energy = undefined); buildBoard(MAPS.remote, { dir: 0 }); api.s = { prog: [], fn: [] };
        const side = RA.side(); const log = h('div', { class: 'prog' }); side.append(h('b', { style: { color: 'var(--orange)' } }, T({ 1: 'Your presses', 3: 'Your presses, written down = a program' })), log);
        const d = RA.dock();
        const press = (c) => {
          if (api.s.done) return;
          api.s.prog.push({ c, n: 1 }); log.append(h('span', { class: 'cmd' }, LABEL[c](1)));
          if (api.s.running) { api.s.queue.push({ c, i: -1 }); return; }
          api.s.queue = [{ c, i: -1 }]; api.s.k = 0; api.s.running = true; api.s.progEl = log; api.s.result = null;
          api.s.onRun = (res) => { if (res === 'dock') { api.s.done = true; api.win(api.s.prog.length <= 3 ? 3 : 2, 'Docked!'); } else if (res === 'fell' || res === 'rock') { resetBot(); log.innerHTML = ''; api.s.prog = []; RA.ui.toast('Oops! Start again', 'var(--bad)'); } };
        };
        d.append(h('button', { class: 'tile orange', onclick: () => press('F') }, h('span', { class: 'e' }, '⬆️'), T({ 1: 'Go', 3: 'Forward' })), h('button', { class: 'tile', onclick: () => press('L') }, h('span', { class: 'e' }, '↰'), 'Left'), h('button', { class: 'tile', onclick: () => press('R') }, h('span', { class: 'e' }, '↱'), 'Right'));
      },
      update: (dt, api) => tick(dt, api),
    },
    {
      id: 'tea', emoji: '🍵',
      title: { 1: 'Make the Tea!', 3: 'Recipe Mix-Up: Making Tea' },
      story: { 1: 'Oh no, the tea steps are mixed up! Tap them in the right order.', 3: 'An algorithm is a recipe. The tea steps are all mixed up! Put them in the right order. What happens if we drink before we pour?' },
      learn: [{ t: { 1: 'Order matters!' }, p: { 1: 'First boil, then pour, then drink.', 3: 'The same steps in a different order can give a different result. Shoes before socks? Order changes everything!' } }],
      goal: { 1: 'Tap the first step!', 3: 'Tap the steps in the right order.' },
      proved: { 1: 'Steps must go in the right order!', 3: 'An algorithm is a list of clear steps in the RIGHT ORDER. Change the order and the result changes.' },
      tip: { 1: 'What do we do first with the water?' },
      start(api) {
        leaveBoard(); buildTea(); W.orbit.target.set(0, 2, 0); W.orbit.dist = 9; W.orbit.pitch = 0.35;
        const steps = T(TEA); const s = (api.s = { k: 0, mistakes: 0 });
        const side = RA.side(); const list = h('div', { class: 'prog', style: { flexDirection: 'column' } }); side.append(h('b', { style: { color: 'var(--orange)' } }, T({ 1: 'Our recipe', 3: 'Algorithm: making tea' })), list);
        const d = RA.dock();
        RA.shuffle(steps).forEach(([txt, e]) => d.append(h('button', { class: 'chip', onclick: (ev) => {
          const want = steps[s.k][0];
          if (txt !== want) { s.mistakes++; RA.sfx.bad(); ev.currentTarget.classList.add('no'); setTimeout(() => ev.currentTarget && ev.currentTarget.classList.remove('no'), 500); if (txt === 'Drink the tea' && s.k < steps.length - 1) RA.ui.toast('Drink before pouring? The cup is empty! 😮', 'var(--bad)'); return; }
          RA.sfx.good(); ev.currentTarget.remove(); s.k++; list.append(h('span', { class: 'cmd' }, s.k + '. ' + e + ' ' + txt)); api.progress(s.k / steps.length);
          if (/Pour/.test(txt)) teaScene.userData.tea.visible = true;
          if (/Boil/.test(txt)) RA.props.sparkle(W, new THREE.Vector3(-1.6, 3, 0), '#ffffff');
          if (s.k === steps.length) setTimeout(() => api.win(s.mistakes === 0 ? 3 : s.mistakes <= 2 ? 2 : 1, 'Tea is ready! ☕'), 400);
          else api.goal(T({ 1: 'Great! What comes next?', 3: 'Step ' + (s.k + 1) + ': what comes next?' }));
        } }, h('span', { class: 'e' }, e), txt)));
      },
    },
    {
      id: 'rocks', emoji: '🪨',
      title: { 1: 'Rock Garden', 3: 'Mission 2 · Rock garden: plan first!' },
      story: { 1: 'Plan ALL your arrows first. Then press RUN and watch Junji go!', 3: 'Plan first: write your whole route as commands BEFORE you run anything. Then RUN it. Rocks block the way. Can you beat the par (the fewest commands)?' },
      learn: [{ t: { 1: 'Plan, then run' }, p: { 1: 'A computer does EXACTLY what you say. Nothing more!', 3: 'Be clear, keep the order, be exact. Computers never guess what you meant — they follow the steps, even wrong ones.' } },
        { t: { 4: 'forward(n)' }, p: { 4: 'Tap Forward twice in a row to make <code>forward(2)</code>. Fewer commands beats the par!' } }],
      goal: { 1: 'Plan your arrows, then press ▶️ RUN.', 3: 'Build the whole program, then RUN. Beat the par!' },
      proved: { 1: 'You planned a path and the robot followed it exactly!', 3: 'A good algorithm leaves nothing to guess. Your exact steps, in the right order, got Junji home.' },
      tip: { 1: 'Count the squares. Turn before the rock!', 3: 'Trace the path with your finger first. Which way is Junji facing after each turn?' },
      start(api) { leaveBoard(); const m = A <= 1 ? MAPS.rocksSmall : MAPS.rocks; buildBoard(m, { dir: 0 }); api.par = solvePar(m, 0, 99); api.s = {}; editor(api); },
      update: (dt, api) => tick(dt, api),
    },
    {
      id: 'bughunt', emoji: '🐞', ages: [2, 5],
      title: { 2: 'Bug Hunt!', 4: 'Mission 4 · Hunt down the bugs' },
      story: { 2: 'Someone wrote a plan for Junji, but it has a bug! Run it, find the wrong arrow, tap it to change it.', 4: 'This program has ' + (BUGGY[A] || [1]).length + ' bugs. Run it and watch where it goes wrong. Tap a command to change it (forward → left → right). Fix every bug so Junji docks.' },
      learn: [{ t: { 2: 'What is a bug?' }, p: { 2: 'A wrong or missing step is a bug. Debugging means finding it and fixing it.' } }],
      goal: { 2: 'Run it, find the bug, tap it to fix it.' },
      proved: { 2: 'You found the bug and fixed it — that is debugging!', 4: 'A wrong step is a bug. You ran it, watched where it broke, changed ONE thing, and tested again. That is debugging.' },
      tip: { 2: 'Watch where Junji goes wrong. The step just before that is the bug!' },
      start(api) {
        leaveBoard(); buildBoard(MAPS.rocks, { dir: 0 });
        const bugs = BUGGY[A] || [2];
        const prog = ROCKS_SOLUTION.map((c, i) => ({ c: bugs.includes(i) ? { F: 'L', L: 'R', R: 'F' }[c] : c, n: 1 }));
        api.s = { runs: 0 }; editor(api, { prog, locked: false, cycle: true, onRun: (res) => { api.s.runs++; if (res === 'dock') { api.win(api.s.runs <= bugs.length + 1 ? 3 : api.s.runs <= bugs.length + 3 ? 2 : 1, 'All bugs fixed!'); } else defaultResult(api, res); } });
        RA.dock().querySelectorAll('.tile:not(.orange)').forEach((b) => b.remove());
      },
      update: (dt, api) => tick(dt, api),
    },
    {
      id: 'battery', emoji: '🔋', ages: [2, 5],
      title: { 2: 'Battery Run', 4: 'Mission 5 · Battery run' },
      story: { 2: 'Junji only has 3 squares of battery! Grab the green battery (+5) on the way.', 4: 'Junji only has power for 3 squares. The charger is 4 squares away. Plan a route that fetches the +5 battery first.' },
      learn: [{ t: { 2: 'Plan with a limit' }, p: { 2: 'Every square uses 1 battery. Turning is free.', 4: 'Real robots have limits. A good plan checks them: count the squares before you run.' } }],
      goal: { 2: 'Grab the 🔋 battery, then reach the ⚡ charger.' },
      proved: { 2: 'You planned around the battery limit!', 4: 'The straight route needs 4 squares but you only had 3. Planning first showed you had to fetch the battery.' },
      tip: { 2: 'Go UP to the green battery first, then go to the charger.' },
      start(api) {
        leaveBoard(); buildBoard(MAPS.battery, { dir: 0 }); B.energy = 3; resetBot(); api.par = solvePar(MAPS.battery, 0, 3); api.s = {};
        const meter = h('div', { class: 'pill', style: { position: 'absolute', right: '10px', bottom: '130px', zIndex: 16 } }, '🔋 3');
        RA.root().append(meter); api.s.meter = meter;
        editor(api); api.s.onEnergy = (e) => (meter.textContent = '🔋 ' + e);
      },
      stop(api) { api.s.meter && api.s.meter.remove(); B && (B.energy = undefined); },
      update: (dt, api) => tick(dt, api),
    },
    {
      id: 'stairs', emoji: '⭐', ages: [3, 5],
      title: { 3: 'Teach a New Move: step_up', 4: 'Mission 6 · Stairs: def step_up()' },
      story: { 3: 'Junji must climb the stairs! Teach Junji a new move called step_up, then use it. Your main plan can only have 5 blocks!', 4: 'Climbing stairs takes the same 4 moves again and again. Write them ONCE in a function called step_up(), then call it. Your main program may only use 5 blocks.' },
      learn: [{ t: { 3: 'A function names a recipe' }, p: { 3: '<code>def</code> gives a set of steps a name. Nothing runs until you CALL it: its name with brackets.', 4: '<code>def step_up():</code> writes the recipe down. <code>step_up()</code> runs it. Call it as often as you like — like the chorus of a song.' }, c: { 4: '<span class="kw">def</span> step_up():\n    forward()\n    right()\n    forward()\n    left()\n\nstep_up()\nstep_up()' } }],
      goal: { 3: 'Edit step_up, then use it to climb. Max 5 blocks!' },
      proved: { 3: 'You wrote a move once and used it many times. That is a function!', 4: 'def wrote the recipe once; each step_up() call ran it. Functions save typing and fix bugs in one place.' },
      tip: { 3: 'Look at ONE stair: forward, turn, forward, turn back. That is your step_up!' },
      start(api) { leaveBoard(); buildBoard(MAPS.stairs, { dir: 0, heights: STAIR_H }); api.par = 4; api.s = { fn: [] }; editor(api, { allowFn: true, maxBlocks: 5 }); },
      update: (dt, api) => tick(dt, api),
    },
    {
      id: 'flowchart', emoji: '🔷', ages: [4, 5],
      title: { 4: 'Flowchart: When Should Junji Charge?' },
      story: { 4: 'A flowchart is an algorithm drawn as a picture. Follow the arrows for each battery level and tap the boxes you visit, in order.' },
      learn: [{ t: { 4: 'Shapes' }, p: { 4: 'Oval = start/end · Rectangle = do a step · Diamond = a yes/no question · Arrow = what comes next. An arrow going back makes steps repeat.' } }],
      goal: { 4: 'Trace the flowchart: tap boxes in order.' },
      proved: { 4: 'At 80% the answer is No, so Junji keeps balancing and goes back to check — it never reaches End. Only a low battery leads to the charger and End.' },
      tip: { 4: 'At the diamond, answer the question for THIS battery level and follow that arrow.' },
      start(api) { leaveBoard(); flowMission(api); },
    },
  ];

  function flowMission(api) {
    const cases = [{ b: 80, path: ['Start', 'Check the battery', 'Battery low?', 'Keep balancing', 'Check the battery'] }, { b: 15, path: ['Start', 'Check the battery', 'Battery low?', 'Drive to the charger', 'End'] }];
    const s = (api.s = { c: 0, k: 0, mistakes: 0 });
    const shapes = { Start: 'oval', End: 'oval', 'Check the battery': 'rect', 'Battery low?': 'diamond', 'Drive to the charger': 'rect', 'Keep balancing': 'rect' };
    const side = RA.side(); const trace = h('div', { class: 'prog' });
    const draw = () => { side.innerHTML = ''; side.append(h('b', { style: { color: 'var(--orange)' } }, 'Battery at ' + cases[s.c].b + '%'), trace); };
    draw();
    const flow = h('div', { class: 'panel', style: { position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', zIndex: 14, display: 'grid', gap: '10px', justifyItems: 'center' } });
    const node = (name) => h('button', { class: 'chip', style: { borderRadius: shapes[name] === 'oval' ? '999px' : shapes[name] === 'diamond' ? '6px' : '10px', transform: shapes[name] === 'diamond' ? 'rotate(0)' : '', background: shapes[name] === 'diamond' ? '#FFF1E5' : '#fff', borderColor: shapes[name] === 'diamond' ? 'var(--orange)' : '' }, onclick: () => pick(name) }, shapes[name] === 'diamond' ? '◆ ' + name : name);
    flow.append(node('Start'), h('div', {}, '⬇'), node('Check the battery'), h('div', {}, '⬇'), node('Battery low?'),
      h('div', { style: { display: 'flex', gap: '30px' } }, h('div', { style: { display: 'grid', justifyItems: 'center', gap: '6px' } }, h('b', {}, 'Yes ⬇'), node('Drive to the charger'), h('div', {}, '⬇'), node('End')), h('div', { style: { display: 'grid', justifyItems: 'center', gap: '6px' } }, h('b', {}, 'No ⬇'), node('Keep balancing'), h('small', {}, '↩ back to "Check the battery"'))));
    RA.root().append(flow); api.s.flow = flow;
    function pick(name) {
      const want = cases[s.c].path[s.k];
      if (name !== want) { s.mistakes++; RA.sfx.bad(); RA.ui.toast('Follow the arrows!', 'var(--bad)'); return; }
      RA.sfx.good(); trace.append(h('span', { class: 'cmd' }, name)); s.k++;
      if (s.k === cases[s.c].path.length) {
        if (s.c === 0) { RA.ui.card({ emoji: '🔁', title: 'It goes round again!', body: ['At 80% the answer is <b>No</b>. Junji keeps balancing and goes back to check the battery. It never reaches End — the arrow back makes a loop. Now try 15%.'], buttons: [{ label: 'Next: 15%' }] }); s.c = 1; s.k = 0; trace.innerHTML = ''; draw(); }
        else { flow.remove(); api.win(s.mistakes === 0 ? 3 : s.mistakes <= 2 ? 2 : 1, 'Flowchart traced!'); }
      }
      api.progress((s.c * 5 + s.k) / 10);
    }
  }
  missions.find((m) => m.id === 'flowchart').stop = (api) => api.s.flow && api.s.flow.remove();

  RA.ui.top({ week: 2, title: 'Garden Path', help: () => RA.ui.card({ emoji: '❓', title: 'How to play', body: [T({ 1: 'Tap the arrows to make a plan. Press RUN!', 3: 'Tap commands to build your plan. Tap a block in your plan to remove it. Press RUN to test. Drag the world to look around.' })], dismiss: true }) });
  const MR = RA.missions({ game: 'w2', week: 2, list: missions });
  W.onFrame((dt) => { MR.update(dt); B && B.batteries.forEach((b) => (b.rotation.y += dt * 2)); });
  W.start(); MR.begin();
  window.__MR = MR; window.__solvePar = solvePar; window.__MAPS = MAPS;
})();
