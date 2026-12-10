/* Junji Sim Lab core: wheeled-inverted-pendulum physics of the real Junji (TT motors, L298N, 3x18650,
   HC-SR04, IMU, encoders), same parameters and firmware as the MuJoCo digital twin (colab/mujoco_lab/junji_world.py).
   No DOM here, so it runs in the browser and in Node tests. */
(function (root) {
  const G = 9.81;
  const P0 = { wheel_r: 0.0325, wheel_m: 0.035, track: 0.17, body_m: 0.25, body_h: 0.10, body_d: 0.09,
    battery_n: 3, battery_m: 0.047, motor_m: 0.03, stall_torque: 0.12, free_speed: 32,
    gyro_noise: 0.02, accel_noise: 0.3, enc_cpr: 1440, sonar_noise: 0.005, sonar_max: 4, friction: 1 };
  const GAINS = [8, 0.2, 0.3, 4.5];

  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function gauss(r) { return Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r()); }

  function derive(p) {
    const z0 = -p.wheel_r + 0.012, zc = z0 + p.body_h / 2, top = z0 + p.body_h;
    const mb = p.body_m, mbat = p.battery_n * p.battery_m, mm = 2 * p.motor_m;
    const M = mb + mbat + mm;
    const l = (mb * zc + mbat * (top + 0.009)) / M;              // COM height above axle
    const I = mb * (p.body_h ** 2 + p.body_d ** 2) / 12 + mb * (zc - l) ** 2 + mbat * (top + 0.009 - l) ** 2 + mm * l * l;
    const mw = 2 * p.wheel_m, Iw = 2 * 0.5 * p.wheel_m * p.wheel_r ** 2;
    // tip-over angle: when the front/back bottom edge of the box touches the floor
    const edge = Math.atan2(p.wheel_r - 0.012 + 0.0, p.body_d / 2) ;
    return { M, l, I, mw, Iw, tipDeg: Math.min(16, (Math.atan2(0.0205, p.body_d / 2) * 180) / Math.PI + 1) };
  }

  const ARENAS = {
    empty: { boxes: [], ramps: [], goal: null },
    wall: { boxes: [{ x: 1.5, y: 0, sx: 0.05, sy: 1.0, h: 0.3 }], ramps: [], goal: null },
    obstacles: { boxes: [{ x: 1.0, y: 0.25, sx: 0.1, sy: 0.1, h: 0.2 }, { x: 1.8, y: -0.3, sx: 0.1, sy: 0.15, h: 0.2 }, { x: 2.6, y: -0.2, sx: 0.12, sy: 0.12, h: 0.2 }], ramps: [], goal: { x: 3.4, y: 0 } },
    ramps: { boxes: [], ramps: [{ x0: 0.6, x1: 1.4, ang: 3, w: 0.6 }, { x0: 2.0, x1: 2.8, ang: 5, w: 0.6 }], goal: { x: 3.6, y: 0 } },
    course: { boxes: [{ x: 2.2, y: 0.3, sx: 0.1, sy: 0.1, h: 0.2 }, { x: 2.9, y: -0.25, sx: 0.1, sy: 0.12, h: 0.2 }, { x: 4.2, y: 0, sx: 0.05, sy: 1.0, h: 0.3 }], ramps: [{ x0: 0.6, x1: 1.4, ang: 3, w: 0.7 }], goal: { x: 3.7, y: 0 } },
  };
  // ramp profile: up 3/8, flat 2/8, down 3/8 of its length
  function rampSlope(rp, x) {
    const L = rp.x1 - rp.x0, a = (rp.ang * Math.PI) / 180;
    if (x < rp.x0 || x > rp.x1) return [0, 0];
    const u = (x - rp.x0) / L, hmax = Math.tan(a) * L * 3 / 8;
    if (u < 3 / 8) return [a, Math.tan(a) * (x - rp.x0)];
    if (u < 5 / 8) return [0, hmax];
    return [-a, hmax - Math.tan(a) * (x - rp.x0 - L * 5 / 8)];
  }

  function randomise(p, amt, r) {
    const q = Object.assign({}, p);
    for (const k of ['body_m', 'battery_m', 'motor_m', 'wheel_m', 'stall_torque', 'free_speed', 'friction', 'body_h']) q[k] = p[k] * (1 + (2 * r() - 1) * amt);
    return q;
  }

  class Robot {
    constructor(opt = {}) {
      this.o = Object.assign({ arena: 'empty', noise: true, latency: 0, deadband: 0, randomise: 0, seed: 1, params: {} }, opt);
      this.r = rng(this.o.seed);
      const base = Object.assign({}, P0, this.o.params);
      this.p = this.o.randomise ? randomise(base, this.o.randomise, this.r) : base;
      this.d = derive(this.p);
      this.A = typeof this.o.arena === 'string' ? ARENAS[this.o.arena] : this.o.arena;
      this.reset(opt.tilt0 ?? 2);
    }
    reset(tilt0 = 2) {
      Object.assign(this, { th: (tilt0 * Math.PI) / 180, w: 0, x: 0, v: 0, X: 0, Y: 0, psi: 0, psid: 0, t: 0, acc: 0,
        fell: null, bumped: false, reached: null, uL: 0, uR: 0, xdd: 0, thdd: 0, pushF: 0, pushUntil: 0, path: 0 });
      this.q = Array(this.o.latency).fill([0, 0]);
      this.log = { t: [], tilt: [], uL: [], uR: [], X: [], Y: [], sonar: [], v: [] };
    }
    push(N, dur = 0.1) { this.pushF = N; this.pushUntil = this.t + dur; }
    sonarTrue() {
      const ox = this.X + Math.cos(this.psi) * 0.05, oy = this.Y + Math.sin(this.psi) * 0.05;
      const dx = Math.cos(this.psi), dy = Math.sin(this.psi);
      let best = this.p.sonar_max;
      for (const b of this.A.boxes) {
        let t0 = -1e9, t1 = 1e9;
        for (const [o, d, lo, hi] of [[ox, dx, b.x - b.sx, b.x + b.sx], [oy, dy, b.y - b.sy, b.y + b.sy]]) {
          if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { t0 = 1e9; break; } continue; }
          let a = (lo - o) / d, c = (hi - o) / d; if (a > c) [a, c] = [c, a];
          t0 = Math.max(t0, a); t1 = Math.min(t1, c);
        }
        if (t0 <= t1 && t1 > 0) best = Math.min(best, Math.max(0, t0));
      }
      return best;
    }
    sensors() {
      const p = this.p, n = this.o.noise, r = this.r, h = 0.03;
      const ax = this.xdd * Math.cos(this.th) + h * this.thdd - G * Math.sin(this.th);
      const az = G * Math.cos(this.th) + this.xdd * Math.sin(this.th);
      const enc = this.x / p.wheel_r - this.th, step = (2 * Math.PI) / p.enc_cpr;
      const ad = (this.d.r2 = 0);
      return {
        gyro: [0, this.w + (n ? gauss(r) * p.gyro_noise : 0), this.psid + (n ? gauss(r) * p.gyro_noise : 0)],
        accel: [ax + (n ? gauss(r) * p.accel_noise : 0), 0, az + (n ? gauss(r) * p.accel_noise : 0)],
        enc: n ? Math.round(enc / step) * step : enc,
        sonar: Math.min(p.sonar_max, Math.max(0.02, this.sonarTrue() + (n ? gauss(r) * p.sonar_noise : 0))),
        dt: 0.01, t: this.t,
      };
    }
    // one 10 ms control period (5 physics sub-steps)
    control(brain) {
      let u = this.fell ? [0, 0] : brain(this.sensors());
      if (!Array.isArray(u)) u = [u, u];
      u = u.map((v) => { v = Math.max(-1, Math.min(1, +v || 0)); return Math.abs(v) < this.o.deadband ? 0 : v; });
      this.q.push(u); u = this.q.shift();
      this.uL = u[0]; this.uR = u[1];
      for (let i = 0; i < 5; i++) this.phys(0.002);
      const L = this.log; L.t.push(this.t); L.tilt.push((this.th * 180) / Math.PI); L.uL.push(this.uL); L.uR.push(this.uR);
      L.X.push(this.X); L.Y.push(this.Y); L.sonar.push(this.sonarTrue()); L.v.push(this.v);
    }
    phys(dt) {
      const p = this.p, d = this.d, r = p.wheel_r;
      if (this.fell) { // resting on its edge: slide to a stop
        this.v *= 0.9; this.x += this.v * dt; this.t += dt; return;
      }
      const um = (this.uL + this.uR) / 2, ud = (this.uR - this.uL) / 2;
      const wrel = this.v / r - this.w;
      let tau = 2 * p.stall_torque * (um - wrel / p.free_speed) - 2 * 0.0004 * wrel;
      const fMax = p.friction * (d.M + d.mw) * G * r * 0.9;           // traction limit (wheel slip)
      tau = Math.max(-fMax, Math.min(fMax, tau));
      let slope = 0;
      for (const rp of this.A.ramps) { const s = rampSlope(rp, this.X); if (s[0] || s[1]) slope = s[0]; }
      const ext = this.t < this.pushUntil ? this.pushF : 0;
      const a11 = d.M + d.mw + d.Iw / (r * r), a12 = d.M * d.l * Math.cos(this.th);
      const a22 = d.I + d.M * d.l * d.l;
      const b1 = tau / r + d.M * d.l * Math.sin(this.th) * this.w * this.w - (d.M + d.mw) * G * Math.sin(slope) * Math.cos(this.psi) + ext;
      const b2 = d.M * G * d.l * Math.sin(this.th) - tau + ext * d.l * 0.6;
      const det = a11 * a22 - a12 * a12;
      this.xdd = (b1 * a22 - a12 * b2) / det; this.thdd = (a11 * b2 - a12 * b1) / det;
      this.v += this.xdd * dt; this.w += this.thdd * dt; this.x += this.v * dt; this.th += this.w * dt;
      // yaw: differential drive with motor lag
      const target = (ud * p.free_speed * r * 2) / p.track - (this.v === 0 ? 0 : 0);
      this.psid += ((target - this.psid) * dt) / 0.12; this.psi += this.psid * dt;
      const nx = this.X + this.v * Math.cos(this.psi) * dt, ny = this.Y + this.v * Math.sin(this.psi) * dt;
      // collisions with boxes (robot footprint ~ 0.12 x 0.2)
      let hit = false;
      for (const b of this.A.boxes) if (Math.abs(nx - b.x) < b.sx + 0.07 && Math.abs(ny - b.y) < b.sy + 0.1) hit = true;
      if (hit) { this.bumped = true; this.v = -0.3 * this.v; this.w += -0.8 * Math.sign(this.v || 1); }
      else { this.path += Math.hypot(nx - this.X, ny - this.Y); this.X = nx; this.Y = ny; }
      this.t += dt;
      if (Math.abs(this.th) > (d.tipDeg * Math.PI) / 180) { this.fell = { t: this.t }; this.th = Math.sign(this.th) * (d.tipDeg * Math.PI) / 180; this.w = 0; }
      const g = this.A.goal;
      if (g && this.reached === null && Math.hypot(this.X - g.x, this.Y - g.y) < 0.2) this.reached = this.t;
    }
    height() { let h = 0; for (const rp of this.A.ramps) { const s = rampSlope(rp, this.X); if (s[1]) h = s[1]; } return Math.abs(this.Y) < 0.35 ? h : 0; }
    metrics() {
      const L = this.log, n = L.tilt.length, k = Math.floor(n / 5);
      let ss = 0, c = 0, mx = 0, sat = 0;
      for (let i = 0; i < n; i++) { mx = Math.max(mx, Math.abs(L.tilt[i])); if (Math.max(Math.abs(L.uL[i]), Math.abs(L.uR[i])) > 0.99) sat++; if (i >= k) { ss += L.tilt[i] ** 2; c++; } }
      return { survived: !this.fell, time: +(this.fell ? this.fell.t : this.t).toFixed(2), maxTilt: +mx.toFixed(2), rmsTilt: +Math.sqrt(ss / Math.max(1, c)).toFixed(2),
        end: [+this.X.toFixed(3), +this.Y.toFixed(3)], drift: +Math.hypot(this.X, this.Y).toFixed(3), sat: +((100 * sat) / Math.max(1, n)).toFixed(1),
        bumped: this.bumped, reached: this.reached === null ? null : +this.reached.toFixed(2), path: +this.path.toFixed(2) };
    }
  }

  // ------------------------------------------------ firmware (identical logic to the Arduino export)
  class Brain {
    constructor(g = GAINS, params = {}, kTurn = 0.15, alpha = 0.98) {
      [this.kp, this.kd, this.kx, this.kv] = g; this.kTurn = kTurn; this.alpha = alpha;
      this.p = Object.assign({}, P0, params);
      this.tilt = null; this.v = 0; this.xp = null; this.xref = 0; this.speed = 0; this.turn = 0; this.heading = 0; this.dist = 0;
    }
    command(speed = 0, turn = 0) { if (speed === 0 && this.speed !== 0) this.xref = this.dist; this.speed = speed; this.turn = turn; }
    step(s) {
      const ax = s.accel[0], az = s.accel[2], acc = Math.atan2(-ax, az), rate = s.gyro[1];
      if (this.tilt === null) this.tilt = acc;
      const good = Math.hypot(ax, az) > 5 && Math.hypot(ax, az) < 15;
      const pred = this.tilt + rate * s.dt;
      this.tilt = this.alpha * pred + (1 - this.alpha) * (good ? acc : pred);
      const x = this.p.wheel_r * (s.enc + this.tilt);
      if (this.xp === null) this.xp = x;
      this.v = 0.8 * this.v + (0.2 * (x - this.xp)) / s.dt; this.xp = x; this.dist = x;
      this.heading += s.gyro[2] * s.dt; this.xref += this.speed * s.dt;
      const u = this.kp * this.tilt + this.kd * rate + this.kx * (x - this.xref) + this.kv * (this.v - this.speed);
      const ut = (this.turn * this.p.track) / (2 * this.p.wheel_r * this.p.free_speed) + this.kTurn * (this.turn - s.gyro[2]);
      return [u - ut, u + ut];
    }
    fn() { return (s) => this.step(s); }
  }

  // ------------------------------------------------ autonomous route (no code: a list of moves)
  class Route {
    constructor(steps, brain, opt = {}) {
      this.steps = steps; this.b = brain; this.speed = opt.speed || 0.25; this.rate = opt.turnRate || 1.5; this.stop = opt.stop || 0;
      this.i = -1; this.done = false; this.h = 0; this.blocked = false;
    }
    next(s) {
      this.i++; if (this.i >= this.steps.length) { this.done = true; this.b.command(0, 0); return; }
      this.d0 = this.b.dist; this.t0 = s.t; const [a, n] = this.steps[this.i];
      if (a === 'left') this.h += (n * Math.PI) / 180; if (a === 'right') this.h -= (n * Math.PI) / 180;
    }
    step(s) {
      const out = this.b.step(s);
      if (this.i < 0) this.next(s);
      if (this.done) return out;
      const [a, n] = this.steps[this.i], err = this.h - this.b.heading;
      if (a === 'forward' || a === 'back') {
        this.blocked = this.stop > 0 && a === 'forward' && s.sonar < this.stop;
        this.b.command(this.blocked ? 0 : (a === 'forward' ? 1 : -1) * this.speed, 3 * err);
        if (Math.abs(this.b.dist - this.d0) >= n || (this.blocked && s.t - this.t0 > 0.3)) this.next(s);
      } else if (a === 'left' || a === 'right') {
        this.b.command(0, Math.max(-this.rate, Math.min(this.rate, 3 * err)));
        if (Math.abs(err) < 0.05 && Math.abs(s.gyro[2]) < 0.3) this.next(s);
      } else if (a === 'wait') { this.b.command(0, 3 * err); if (s.t - this.t0 >= n) this.next(s); }
      return out;
    }
    fn() { return (s) => this.step(s); }
  }

  // ------------------------------------------------ headless runs, tests, RL training, evaluation gate
  function run(brainFn, opt = {}, T = 8, push = null) {
    const sim = new Robot(opt);
    for (let i = 0; i < T * 100; i++) {
      if (push && Math.abs(sim.t - push[0]) < 0.005) sim.push(push[1]);
      sim.control(brainFn); if (sim.fell) break;
    }
    return { sim, m: sim.metrics() };
  }
  const TESTS = [['Start leaning 3°', { tilt0: 3 }], ['Start leaning 10°', { tilt0: 10 }], ['Push forward 3 N', { push: 3 }], ['Push backward 3 N', { push: -3 }],
    ['Stand quietly (wobble < 2°)', { quiet: 1 }], ['Hold position (drift < 0.5 m)', { home: 1 }]];
  function testSuite(g, opt = {}) {
    return TESTS.map(([name, t]) => {
      const { m } = run(new Brain(g, opt.params).fn(), Object.assign({}, opt, { tilt0: t.tilt0 ?? 2 }), 8, t.push ? [3, t.push] : null);
      let ok = m.survived; if (t.quiet) ok = ok && m.rmsTilt < 2; if (t.home) ok = ok && m.drift < 0.5;
      return { name, ok, m };
    });
  }
  function rollout(g, amt, seed) {
    const r = rng(seed); const tilt0 = (r() * 2 - 1) * 5;
    const { sim } = run(new Brain(g).fn(), { randomise: amt, seed, tilt0 }, 8, [3, 3]);
    const L = sim.log, T = L.t.length; let pen = 0;
    for (let i = 0; i < T; i++) { const th = (L.tilt[i] * Math.PI) / 180; pen += 30 * th * th + 10 * L.X[i] ** 2 + 0.5 * L.uL[i] ** 2; }
    return (T - 2 * (800 - T) - pen) / 800;
  }
  const SCALE = [10, 1, 3, 4];
  function* train(start, iters, amt, seed = 1, dirs = 6, stepSize = 0.25, noise = 0.5) {
    const r = rng(seed); let th = start.map((v, i) => v / SCALE[i]); let best = null;
    for (let it = 0; it < iters; it++) {
      const ds = [], rp = [], rn = [];
      for (let k = 0; k < dirs; k++) {
        const dl = [0, 1, 2, 3].map(() => gauss(r)), sd = Math.floor(r() * 1e9);
        ds.push(dl);
        rp.push(rollout(th.map((v, i) => (v + noise * dl[i]) * SCALE[i]), amt, sd));
        rn.push(rollout(th.map((v, i) => (v - noise * dl[i]) * SCALE[i]), amt, sd));
      }
      const all = rp.concat(rn), mu = all.reduce((a, b) => a + b) / all.length;
      const sd = Math.sqrt(all.reduce((a, b) => a + (b - mu) ** 2, 0) / all.length) + 1e-6;
      th = th.map((v, i) => Math.max(0, v + (stepSize / (dirs * sd)) * ds.reduce((a, dl, k) => a + (rp[k] - rn[k]) * dl[i], 0)));
      const g = th.map((v, i) => +(v * SCALE[i]).toFixed(3));
      let score = 0; for (let k = 0; k < 3; k++) score += rollout(g, amt, 999 + k) / 3;   // judged on 3 fixed randomised robots
      if (best === null || score > best.score) best = { score, gains: g };                // keep the best brain so far
      yield { it: it + 1, gains: best.gains, reward: score, best: best.score };
    }
  }
  function evaluate(g, robots = 20, amt = 0.2, pushN = 3, seed = 7) {
    let ok = 0; const rows = [];
    for (let k = 0; k < robots; k++) {
      const { m } = run(new Brain(g).fn(), { randomise: amt, seed: seed + k * 7919, tilt0: 4 }, 8, [3, pushN]);
      const pass = m.survived && m.maxTilt < 15; ok += pass; rows.push(pass);
    }
    return { rate: ok / robots, rows };
  }
  // a 'real' fleet: systematically weaker motors, heavier, 20 ms latency, plus +-15 % spread (typical sim-to-real gap)
  function evaluateReal(g, robots = 20, seed = 5) {
    let ok = 0;
    for (let k = 0; k < robots; k++) {
      const { m } = run(new Brain(g).fn(), { randomise: 0.15, seed: seed + k * 7919, tilt0: 4, latency: 2, params: { stall_torque: 0.12 * 0.65, battery_m: 0.047 * 1.2 } }, 8, [3, 3]);
      ok += m.survived && m.maxTilt < 15;
    }
    return ok / robots;
  }
  function firmware(g, params = {}) {
    const p = Object.assign({}, P0, params);
    return `// Junji balance firmware: exported from Junji Sim Lab (digital twin)
// Hardware: Arduino/ESP32 + MPU6050 + L298N + 2x TT motors with encoders + HC-SR04
// SAFETY: wheels off the floor first; lean forward -> wheels must drive forward; start at 50% gains.
const float KP=${g[0]}, KD=${g[1]}, KX=${g[2]}, KV=${g[3]}, K_TURN=0.15, ALPHA=0.98;
const float WHEEL_R=${p.wheel_r}, TRACK=${p.track}, FREE_SPEED=${p.free_speed}, DT=0.01, CUTOFF=0.7;
float tilt=0, v=0, xPrev=0, xRef=0, speedCmd=0, turnCmd=0;

void controlStep() {                              // every 10 ms from a timer interrupt
  float ax, az, gy, gz; readIMU(ax, az, gy, gz);  // m/s^2 and rad/s
  tilt = ALPHA*(tilt + gy*DT) + (1-ALPHA)*atan2(-ax, az);
  if (fabs(tilt) > CUTOFF) { setMotors(0, 0); return; }
  float x = WHEEL_R*((encLeftRad() + encRightRad())/2 + tilt);
  v = 0.8*v + 0.2*(x - xPrev)/DT;  xPrev = x;  xRef += speedCmd*DT;
  float u  = KP*tilt + KD*gy + KX*(x - xRef) + KV*(v - speedCmd);
  float ut = turnCmd*TRACK/(2*WHEEL_R*FREE_SPEED) + K_TURN*(turnCmd - gz);
  if (readSonarMetres() < 0.6 && speedCmd > 0) speedCmd = 0;     // HC-SR04 safety stop
  setMotors(constrain(u - ut, -1, 1), constrain(u + ut, -1, 1)); // L298N PWM = duty * 255
}`;
  }

  const api = { P0, GAINS, ARENAS, rampSlope, derive, Robot, Brain, Route, run, TESTS, testSuite, train, evaluate, evaluateReal, firmware, rng };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SIM = api;
})(typeof window !== 'undefined' ? window : globalThis);
