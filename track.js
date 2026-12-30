// Pure track maths. No graphics code.
export const LENGTH = 2000, HALF_ROAD = 7, WALL = 13;
const N = 1000;
export const STEP = LENGTH / N;
const shape = t => { const r = 1 + 0.17*Math.sin(3*t) + 0.1*Math.cos(2*t) + 0.035*Math.sin(5*t);
  return [r*Math.cos(t)*1.2, r*Math.sin(t)*0.85]; };

// Resample the outline at equal distances, scaled to exactly LENGTH.
const fine = Array.from({length: 8001}, (_, i) => shape(i/8000*Math.PI*2));
const dist = [0];
for (let i = 1; i < fine.length; i++) dist.push(dist[i-1] + Math.hypot(fine[i][0]-fine[i-1][0], fine[i][1]-fine[i-1][1]));
const total = dist[8000];
export const samples = [];
for (let i = 0, j = 1; i < N; i++) {
  const want = i/N*total; while (dist[j] < want) j++;
  const f = (want-dist[j-1])/(dist[j]-dist[j-1]), a = fine[j-1], b = fine[j], u = i/N*Math.PI*2;
  samples.push({ x: (a[0]+(b[0]-a[0])*f)*LENGTH/total, z: (a[1]+(b[1]-a[1])*f)*LENGTH/total,
    y: 16 + 9*Math.sin(u*2) + 3*Math.sin(u*5) });
}
const at = i => samples[(i+N)%N];
samples.forEach((p, i) => { const a = at(i-1), b = at(i+1), l = Math.hypot(b.x-a.x, b.z-a.z); p.tx = (b.x-a.x)/l; p.tz = (b.z-a.z)/l; });
const curv = samples.map((p, i) => { const a = at(i-1), b = at(i+1); return Math.atan2(a.tx*b.tz-a.tz*b.tx, a.tx*b.tx+a.tz*b.tz)/(2*STEP); });
samples.forEach((p, i) => { let k = 0; for (let j = -12; j <= 12; j++) k += curv[(i+j+N)%N];
  p.k = curv[i]; p.bank = Math.max(-0.24, Math.min(0.24, k/25*28)); });  // positive: right side lower

export function sample(s) {
  const u = ((s % LENGTH) + LENGTH) % LENGTH / STEP, i = Math.floor(u) % N, f = u - Math.floor(u);
  const a = at(i), b = at(i+1), out = {};
  for (const key in a) out[key] = a[key] + (b[key]-a[key])*f;
  return out;
}
// Track coordinates (s along, d right of centre) to world position.
export function toWorld(s, d, lift = 0) {
  const p = sample(s);
  return { x: p.x - p.tz*d, y: p.y - Math.tan(p.bank)*d + lift, z: p.z + p.tx*d };
}
