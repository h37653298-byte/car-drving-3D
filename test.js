import { samples, LENGTH, STEP } from './src/track.js';
import { createCar, step, autopilot } from './src/physics.js';
let len = 0; samples.forEach((p, i) => { const q = samples[(i+1)%samples.length]; len += Math.hypot(q.x-p.x, q.z-p.z); });
console.log('length', len.toFixed(0), 'min radius', (1/Math.max(...samples.map(p=>Math.abs(p.k)))).toFixed(0));
const run = (input, sec, c = createCar()) => { let hits = 0; for (let i = 0; i < sec*120; i++) { step(c, typeof input === 'function' ? input(c) : input, 1/120); if (c.impact) hits++; } return { c, hits }; };
const c = createCar(); let max = 0, hits = 0;
for (let i = 0; i < 120*120 && c.laps < 2; i++) { step(c, autopilot(c), 1/120); max = Math.max(max, c.v*3.6); if (c.impact) hits++; }
console.log('laps', c.laps, 'best', c.best.toFixed(1), 'max', max.toFixed(0), 'wall frames', hits);
console.log('no-brake wall frames', run({throttle:true, steer:0}, 30).hits);
const straight = (boost) => x => ({ ...autopilot(x), throttle: true, brake: false, drift: false, boost });
for (const b of [false, true]) { const x = createCar(); let m = 0; run(o => { if (b) o.boost = 1; o.d = 0; o.angle = 0; m = Math.max(m, o.v*3.6); return straight(b)(o); }, 30, x); console.log(b ? 'boost top' : 'top', m.toFixed(0)); }
