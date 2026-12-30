// Car physics in track coordinates. No graphics code.
import { sample, LENGTH, HALF_ROAD, WALL } from './track.js';
export const TOP = 265/3.6, BOOST_TOP = 320/3.6;
const CAR_HALF = 1.1;

export const createCar = (s = 0, d = 0) => ({ s, d, v: 0, angle: 0, steer: 0, slip: 0, boost: 0,
  drifting: false, boosting: false, dirt: false, impact: 0, laps: 0, time: 0, last: 0, best: 0 });

// input: { throttle, brake, steer (-1..1, right positive), drift, boost }
export function step(c, input, dt) {
  const p = sample(c.s);
  c.impact = 0;
  c.dirt = Math.abs(c.d) > HALF_ROAD;
  c.steer += (input.steer - c.steer) * Math.min(1, dt*8);
  c.drifting = input.drift && c.v > 20 && Math.abs(c.steer) > 0.2;
  c.boosting = Boolean(input.boost) && c.boost > 0 && !c.dirt;
  const top = c.dirt ? 30 : c.boosting ? BOOST_TOP : TOP;

  if (c.boosting) c.boost = Math.max(0, c.boost - dt*0.3);
  if (input.brake) c.v -= 34*dt;
  else if ((input.throttle || c.boosting) && c.v < top)
    c.v = Math.min(top, c.v + Math.min(c.boosting ? 24 : 15, 2 + (top-c.v)*0.35)*dt);
  else c.v -= (input.throttle ? 0 : 6)*dt;
  if (c.v > top) c.v = Math.max(top, c.v - (c.dirt ? 30 : 9)*dt);
  if (c.drifting) c.v -= 3*dt;
  c.v = Math.max(0, c.v);

  // Grip caps how fast the direction of travel can turn; banking adds or removes some.
  const bankHelp = 9.8*Math.tan(p.bank)*Math.sign(c.steer);
  const grip = ((c.dirt ? 14 : 24) + bankHelp) * (c.drifting ? 1.45 : 1);
  const yaw = c.steer * Math.min(c.v/14, grip/Math.max(c.v, 1));
  const along = c.v*Math.cos(c.angle) / (1 - p.k*c.d);
  c.angle += (yaw - p.k*along) * dt;
  // Light self-aligning help when the wheel is centred, for arcade handling.
  if (!input.steer) c.angle -= c.angle * Math.min(1, dt*1.2);
  c.slip += ((c.drifting ? Math.sign(c.steer)*0.45 : 0) - c.slip) * Math.min(1, dt*6);
  if (c.drifting && !c.dirt) c.boost = Math.min(1, c.boost + dt*0.35*Math.abs(c.steer));

  c.s += along*dt;
  c.d += c.v*Math.sin(c.angle)*dt;
  const limit = WALL - CAR_HALF;
  if (Math.abs(c.d) > limit) {
    const side = Math.sign(c.d), into = Math.max(0, Math.sin(c.angle)*side);
    c.d = side*limit;
    c.impact = c.v*into + (c.v > 5 ? 2 : 0);     // drives spark amount
    c.v *= 1 - Math.min(0.6, into*0.8) - 0.25*dt;
    if (into > 0) c.angle = -side*Math.min(0.25, into*0.4);
  }
  c.time += dt;
  if (c.s >= (c.laps+1)*LENGTH) { c.laps++; c.last = c.time; c.best = c.best ? Math.min(c.best, c.time) : c.time; c.time = 0; }
}

// Simple driver, used by the tests and by ?demo.
export function autopilot(c) {
  let k = 0; for (let a = 0; a <= c.v*1.6; a += 10) k = Math.max(k, Math.abs(sample(c.s+a).k));
  const safe = Math.sqrt(24/Math.max(k, 1e-4)), ahead = sample(c.s+18);
  const want = ahead.k*c.v - c.angle*2 - c.d*0.025;
  const steer = Math.max(-1, Math.min(1, want / Math.max(0.05, Math.min(c.v/14, 24/Math.max(c.v,1)))));
  return { throttle: c.v < safe, brake: c.v > safe+3, steer, drift: Math.abs(ahead.k) > 0.006, boost: k < 0.002 };
}
