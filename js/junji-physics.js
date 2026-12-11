/* Junji physics: a two-wheeled balancing robot (inverted pendulum on wheels).
   tilt in degrees, + = leaning forward. The brain returns power -1..1 (+ drives forward).
   Tuned so that: no brain falls in about 0.7 s; the minus-sign bug falls in about 0.3 s;
   knob A (KP) alone lasts at most about 6 s; A + B (KD) balances 10 s; a 2 N push is survivable, 3 N is not. */
(function () {
  const G = 9.81, L = 0.35, AMAX = 6, TAU = 0.04, DT = 0.01;
  function JunjiSim(opt = {}) {
    this.reset(opt);
  }
  JunjiSim.prototype.reset = function (opt = {}) {
    this.opt = Object.assign({ tilt0: 2, push: 0, pushAt: 3, wind: 0, noise: 0, target: null }, opt);
    this.th = (this.opt.tilt0 * Math.PI) / 180; this.w = 0; this.v = 0; this.x = 0; this.a = 0; this.t = 0;
    this.fell = null; this.power = 0; this.acc = 0; this.pushNow = false;
  };
  JunjiSim.prototype.senses = function () {
    const n = this.opt.noise ? Math.sin(this.t * 170) * this.opt.noise : 0;
    return { tilt: (this.th * 180) / Math.PI + n, tilt_speed: (this.w * 180) / Math.PI, wheel_speed: this.v, position: this.x, Tilt: undefined };
  };
  // advance by dt seconds with brain(senses) → power
  JunjiSim.prototype.step = function (dt, brain) {
    this.acc += dt;
    while (this.acc >= DT && !this.fell) {
      this.acc -= DT;
      let p = 0;
      try { p = +brain(this.senses()) || 0; } catch (e) { p = 0; }
      p = Math.max(-1, Math.min(1, p)); this.power = p;
      this.a += ((p * AMAX - this.a) * DT) / TAU;
      let ext = this.opt.wind;
      this.pushNow = this.opt.push && this.t >= this.opt.pushAt && this.t < this.opt.pushAt + 0.1;
      if (this.pushNow) ext += this.opt.push * 12;
      const al = (G * Math.sin(this.th) - this.a * Math.cos(this.th)) / L + ext;
      this.w += al * DT; this.th += this.w * DT; this.v += this.a * DT; this.x += this.v * DT; this.t += DT;
      if (Math.abs(this.th) > Math.PI / 4) this.fell = { t: this.t, dir: this.th > 0 ? 'forward' : 'backward' };
    }
  };
  JunjiSim.prototype.tiltDeg = function () { return (this.th * 180) / Math.PI; };
  // run a whole test without drawing
  JunjiSim.run = function (brain, opt = {}, T = 10) {
    const s = new JunjiSim(opt);
    for (let i = 0; i < T * 100 && !s.fell; i++) s.step(DT, brain);
    return s.fell ? { ok: false, t: s.fell.t, dir: s.fell.dir, x: s.x } : { ok: true, t: T, x: s.x };
  };
  window.JunjiSim = JunjiSim;
})();
