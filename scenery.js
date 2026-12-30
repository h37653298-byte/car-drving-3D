import * as THREE from 'three';
import { samples, sample, toWorld, LENGTH, WALL } from './track.js';

export const BRIDGE = [60, 500];
export const onBridge = s => s > BRIDGE[0] && s < BRIDGE[1];
const lam = color => new THREE.MeshLambertMaterial({ color });

export function addScenery(scene) {
  const sky = document.createElement('canvas'); sky.width = 4; sky.height = 512;
  const g = sky.getContext('2d'), grad = g.createLinearGradient(0, 0, 0, 512);
  [[0,'#5a5d8f'],[0.28,'#d98a6a'],[0.46,'#ffc77a'],[0.54,'#ffe2a8'],[1,'#e9a86a']].forEach(s => grad.addColorStop(...s));
  g.fillStyle = grad; g.fillRect(0, 0, 4, 512);
  scene.background = new THREE.CanvasTexture(sky); scene.background.colorSpace = THREE.SRGBColorSpace;
  scene.fog = new THREE.Fog('#f0b57a', 150, 850);
  scene.add(new THREE.HemisphereLight('#ffe0c0', '#4a3a55', 1.7));
  const sun = new THREE.DirectionalLight('#ffb35c', 2.2); sun.position.set(-1, 0.7, 0.4); scene.add(sun);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshPhongMaterial({ color: '#8a5a55', shininess: 90, specular: '#ffb060' }));
  water.rotation.x = -Math.PI/2; water.position.y = -0.3; scene.add(water);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  let seed = 11; const rnd = () => (seed = seed*16807 % 2147483647) / 2147483647;
  const clear = (x, z, r) => samples.every(p => (p.x-x)**2 + (p.z-z)**2 > r*r);

  // Skyline with lit windows
  const win = document.createElement('canvas'); win.width = 64; win.height = 128;
  const w = win.getContext('2d'); w.fillStyle = '#6d5266'; w.fillRect(0, 0, 64, 128);
  for (let y = 4; y < 128; y += 8) for (let x = 4; x < 64; x += 10) { w.fillStyle = rnd() < 0.3 ? '#ffd58a' : '#493a55'; w.fillRect(x, y, 6, 4); }
  const tex = new THREE.CanvasTexture(win); tex.colorSpace = THREE.SRGBColorSpace;
  const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ map: tex }), 220);
  for (let n = 0; n < 220;) {
    const x = rnd()*1300-650, z = rnd()*1100-550, h = 30 + rnd()**2*130;
    if (clear(x, z, 85)) towers.setMatrixAt(n++, m.compose(v.set(x, h/2, z), q, sc.set(16+rnd()*18, h, 16+rnd()*18)));
  }
  scene.add(towers);

  // Palms along the road
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.5, 9, 5), lam('#5a3a28'), 70);
  const crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(3.6, 1.8, 7), lam('#2f5a32'), 70);
  for (let i = 0, n = 0; n < 70 && i < 140; i++) {
    const s = BRIDGE[1] + 20 + i*11; if (s > LENGTH) break;
    const p = toWorld(s, (i%2 ? 1 : -1)*(WALL+4));
    trunks.setMatrixAt(n, m.makeTranslation(p.x, p.y+3, p.z)); crowns.setMatrixAt(n++, m.makeTranslation(p.x, p.y+8, p.z));
    trunks.count = crowns.count = n;
  }
  scene.add(trunks, crowns);

  // Cable-stayed bridge
  const steel = lam('#7a3426'), cables = [];
  const beam = (w_, h, d, x, y, z, parent) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w_, h, d), steel); b.position.set(x, y, z); parent.add(b); };
  for (let s = BRIDGE[0]+60; s < BRIDGE[1]; s += 150) {
    const p = sample(s), tower = new THREE.Group(), X = WALL+1.5;
    for (const x of [-X, X]) beam(2.2, 46+p.y, 2.2, x, (46-p.y)/2, 0, tower);
    for (const y of [20, 45]) beam(X*2, 2, 2, 0, y, 0, tower);
    tower.position.set(p.x, p.y, p.z); tower.rotation.y = Math.atan2(-p.tx, -p.tz); scene.add(tower);
    for (const side of [-1, 1]) for (let k = -6; k <= 6; k++) {
      const a = toWorld(s, side*X, 44 - (6-Math.abs(k))*2), b = toWorld(s + k*11, side*WALL, 1.3);
      cables.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  const lines = new THREE.BufferGeometry(); lines.setAttribute('position', new THREE.Float32BufferAttribute(cables, 3));
  scene.add(new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: '#4d2a28' })));
}
