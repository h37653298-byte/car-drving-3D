// Rivals and race rules. No graphics code.
import { LENGTH } from './track.js';
import { createCar, step, autopilot } from './physics.js';
export const LAPS = 3;
const RIVALS = [['Isha','#f2b705',0.99],['Dev','#1f7ae0',0.975],['Nila','#f4f4f4',0.96],['Ravi','#1aa36f',0.945],['Sana','#8e4ad1',0.93]];

export function createRace() {
  const racers = RIVALS.map(([name, colour, pace], i) =>
    ({ name, colour, pace, lane: i%2 ? 3 : -3, car: createCar(42 - i*8, i%2 ? 3 : -3) }));
  racers.push({ name: 'You', colour: '#d81f26', car: createCar(0, 3) });
  return { racers, you: racers[5], wait: 3, clock: 0, finished: [] };
}

export function stepRace(r, input, dt) {
  if (r.wait > 0) { r.wait -= dt; return; }
  r.clock += dt;
  for (const x of r.racers) {
    let drive = input;
    if (x !== r.you || input.demo) {
      drive = autopilot(x.car);
      drive.steer = Math.max(-1, Math.min(1, drive.steer + (x.lane || 0)*0.012));
      if (x.car.v > (265/3.6)*(x.pace || 1)) drive.throttle = false;
    }
    step(x.car, drive, dt);
    if (x.car.laps >= LAPS && !r.finished.includes(x)) r.finished.push(x);
  }
  // Cars push each other apart.
  for (let i = 0; i < r.racers.length; i++) for (let j = i+1; j < r.racers.length; j++) {
    const a = r.racers[i].car, b = r.racers[j].car;
    let ds = (b.s - a.s) % LENGTH; if (ds > LENGTH/2) ds -= LENGTH; if (ds < -LENGTH/2) ds += LENGTH;
    const dd = b.d - a.d;
    if (Math.abs(ds) < 4.4 && Math.abs(dd) < 2.2) {
      const push = (2.2 - Math.abs(dd)) * (dd < 0 ? -1 : 1) * 0.5; a.d -= push; b.d += push;
      const rear = ds > 0 ? a : b, front = ds > 0 ? b : a;
      if (rear.v > front.v) { const m = (rear.v - front.v)*0.5; rear.v -= m; front.v += m*0.5; }
    }
  }
}
export const standings = r => [...r.finished, ...r.racers.filter(x => !r.finished.includes(x)).sort((a, b) => b.car.s - a.car.s)];
