import * as THREE from 'three';
import { GAME_NAME } from './config.js';
import { samples, sample, toWorld, STEP, LENGTH, HALF_ROAD, WALL } from './track.js';
import { createRace, stepRace, standings, LAPS } from './race.js';
import { addScenery, onBridge } from './scenery.js';

document.title = GAME_NAME;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, 1, 0.5, 1800);
const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();
addScenery(scene);
const mat = color => new THREE.MeshLambertMaterial({ color });

// A strip following the track between two cross-section points [d, lift]. lift null = ground level.
function ribbon(a, b, colour) {
  const pos = [], col = [];
  for (let i = 0; i < samples.length; i++) {
    const v = (j, [d, l]) => { const w = toWorld(j*STEP, d, l ?? 0); return [w.x, l === null ? 0 : w.y, w.z]; };
    const q = [v(i,a), v(i,b), v(i+1,a), v(i+1,a), v(i,b), v(i+1,b)];
    const k = colour(i); if (!k) continue;
    const c = new THREE.Color(k);
    q.forEach(pt => { pos.push(...pt); col.push(c.r, c.g, c.b); });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 25, specular: '#4a3018', side: THREE.DoubleSide })));
}
ribbon([-HALF_ROAD,0], [HALF_ROAD,0], i => i < 3 ? '#eeeeee' : i%8 < 4 ? '#474b52' : '#43474e');
for (const side of [-1, 1]) {
  ribbon([side*HALF_ROAD,0], [side*WALL,0], i => onBridge(i*STEP) ? '#8d7468' : i%10 < 5 ? '#a8793f' : '#9d7039');
  ribbon([side*(HALF_ROAD-0.6),0.05], [side*HALF_ROAD,0.05], i => i%4 < 2 ? '#d8262f' : '#ffffff');
  ribbon([side*WALL,0], [side*WALL,1.3], i => i%12 < 6 ? '#e8eaee' : '#1d62b5');
  ribbon([side*WALL,0], [side*40,null], i => onBridge(i*STEP) ? null : '#6f7a3a');
}
ribbon([-0.15,0.04], [0.15,0.04], i => i%6 < 3 ? '#e9e9e9' : '#45494f');

function box(parent, w, h, l, colour, x, y, z) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat(colour)); b.position.set(x, y, z); parent.add(b); return b;
}
// Start gantry
const gate = new THREE.Group(), start = sample(0);
for (const x of [-WALL, WALL]) box(gate, 0.8, 9, 0.8, '#222831', x, 4, 0);
box(gate, WALL*2, 1.8, 0.8, '#d8262f', 0, 8.5, 0);
gate.position.set(start.x, start.y, start.z); gate.rotation.y = Math.atan2(-start.tx, -start.tz); scene.add(gate);

// Cars face -z
function makeCar(colour) {
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  box(g, 2.1, 0.45, 4.4, colour, 0, 0.62, 0);
  box(g, 1.9, 0.25, 1.3, colour, 0, 0.92, -1.35);
  box(g, 1.6, 0.45, 1.8, '#1b1420', 0, 1.05, 0.2);
  box(g, 1.4, 0.12, 1, colour, 0, 1.32, 0.3);
  for (const x of [-0.32, 0.32]) box(g, 0.22, 0.02, 1.3, '#ffffff', x, 1.06, -1.35);
  box(g, 2.3, 0.12, 0.5, '#171717', 0, 1.3, 2.05);
  for (const x of [-0.7, 0.7]) { box(g, 0.55, 0.14, 0.06, '#ff5040', x, 0.72, 2.22); box(g, 0.12, 0.45, 0.12, '#171717', x, 1.05, 2.05); }
  for (const x of [-1.1, 1.1]) for (const z of [-1.45, 1.45]) box(g, 0.45, 0.8, 0.85, '#111111', x, 0.4, z);
  g.userData.flames = [-0.45, 0.45].map(x => {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.8, 8).rotateX(Math.PI/2), new THREE.MeshBasicMaterial({ color: '#9fe0ff', fog: false }));
    f.position.set(x, 0.55, 3.1); g.add(f); return f; });
  scene.add(g); return g;
}

const COUNT = 240, sparkPos = new Float32Array(COUNT*3).fill(-99), sparkVel = [], life = new Float32Array(COUNT);
const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: '#ffd23a', size: 0.14 }));
sparks.frustumCulled = false; scene.add(sparks);
let next = 0;

const keys = {};
addEventListener('keydown', e => { keys[e.code] = true; if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (e.code === 'KeyR') reset(); });
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const demo = new URLSearchParams(location.search).has('demo');
let race, car, camD, models = [];
function reset() { race = createRace(); car = race.you.car; camD = null; models.forEach(g => scene.remove(g)); models = race.racers.map(x => makeCar(x.colour)); }
reset();

const $ = q => document.querySelector(q);
const fmt = t => t ? t.toFixed(2) + ' s' : 'none yet';
function update(dt) {
  const input = demo ? {} : { throttle: keys.ArrowUp, brake: keys.ArrowDown,
    steer: (keys.ArrowRight?1:0) - (keys.ArrowLeft?1:0), drift: keys.Space, boost: keys.ShiftLeft || keys.ShiftRight };
  input.demo = demo;
  stepRace(race, input, dt);
  race.racers.forEach(({ car: c }, i) => {
    const p = sample(c.s), pos = toWorld(c.s, c.d), g = models[i];
    g.position.set(pos.x, pos.y, pos.z);
    g.rotation.set(Math.atan((sample(c.s+2).y - sample(c.s-2).y)/4), Math.atan2(-p.tx, -p.tz) - c.angle - c.slip, -p.bank);
    for (const f of g.userData.flames) { f.visible = c.boosting; f.scale.z = 0.7 + Math.random()*0.6; }
  });

  for (let i = 0; car.impact && i < Math.min(14, car.impact); i++) {
    const j = next++ % COUNT, w = toWorld(car.s, Math.sign(car.d)*(WALL-0.2), 0.7);
    sparkPos.set([w.x, w.y, w.z], j*3); life[j] = 0.5;
    sparkVel[j] = [(Math.random()-0.5)*14, Math.random()*9, (Math.random()-0.5)*14];
  }
  for (let j = 0; j < COUNT; j++) if (life[j] > 0) {
    life[j] -= dt; sparkVel[j][1] -= 22*dt;
    for (let a = 0; a < 3; a++) sparkPos[j*3+a] += sparkVel[j][a]*dt;
    if (life[j] <= 0) sparkPos[j*3+1] = -99;
  }
  sparkGeo.attributes.position.needsUpdate = true;

  // Only the sideways position is smoothed, so the camera never trails further back at speed.
  camD = camD === null ? car.d : camD + (car.d - camD) * (1 - Math.exp(-dt*8));
  const back = toWorld(car.s - 8.5, camD*0.9, 3.6);
  camera.position.set(back.x, back.y, back.z);
  const look = toWorld(car.s + 10, camD*0.9, 1); camera.lookAt(look.x, look.y, look.z);
  camera.fov = 62 + car.v*0.18; camera.updateProjectionMatrix();

  const order = standings(race), place = order.indexOf(race.you) + 1;
  $('#speed b').textContent = Math.round(car.v*3.6);
  $('#speed').style.setProperty('--v', Math.min(1, car.v*3.6/320)*270 + 'deg');
  $('#fill').style.width = car.boost*100 + '%';
  $('#place').textContent = place + '/' + order.length;
  $('#info').textContent = `Lap ${Math.min(LAPS, car.laps+1)}/${LAPS}\nTime ${race.clock.toFixed(1)}\nBest lap ${fmt(car.best)}\n\n` + order.map((x, i) => `${i+1}  ${x.name}`).join('\n');
  $('#msg').textContent = race.wait > 0 ? Math.ceil(race.wait) : car.laps >= LAPS ? `Finished ${place}/${order.length}. Press R` : race.clock < 1 ? 'Go!' : car.boosting ? 'Boost' : '';
}
let then = performance.now(), acc = 0;
renderer.setAnimationLoop(now => {
  acc += Math.min(0.1, (now-then)/1000); then = now;
  while (acc >= 1/120) { update(1/120); acc -= 1/120; }
  renderer.render(scene, camera);
});
window.__game = { get car() { return car; }, advance(sec) { for (let i = 0; i < sec*120; i++) update(1/120); renderer.render(scene, camera); } };
