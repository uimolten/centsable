import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GATE_META, LANES, SPAWN_Z, type GateKind, type RunnerState, type Entity } from './engine';

const PRIMARY = 0x4ade80;
const TRACK_W = 8.4;
const TRACK_LEN = 140;
const TEX_TILE = 8; // world units per texture repeat

export interface RunnerScene {
  sync: (state: RunnerState, dt: number) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

function makeTrackTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0e1110';
  g.fillRect(0, 0, 512, 512);
  // subtle grid
  g.strokeStyle = 'rgba(255,255,255,0.05)';
  g.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) { g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
  // dashed lane dividers at 1/3 and 2/3
  g.strokeStyle = 'rgba(74,222,128,0.75)';
  g.lineWidth = 6;
  g.setLineDash([120, 136]);
  for (const x of [512 / 3, (512 * 2) / 3]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
  // edges
  g.setLineDash([]);
  g.strokeStyle = 'rgba(74,222,128,0.9)';
  g.lineWidth = 10;
  g.beginPath(); g.moveTo(5, 0); g.lineTo(5, 512); g.moveTo(507, 0); g.lineTo(507, 512); g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, TRACK_LEN / TEX_TILE);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function makeGateTexture(kind: GateKind): THREE.CanvasTexture {
  const meta = GATE_META[kind];
  const c = document.createElement('canvas');
  c.width = 512; c.height = 400;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 400);
  if (meta.good) {
    grad.addColorStop(0, 'rgba(74,222,128,0.85)');
    grad.addColorStop(1, 'rgba(22,101,52,0.85)');
  } else {
    grad.addColorStop(0, 'rgba(248,113,113,0.85)');
    grad.addColorStop(1, 'rgba(127,29,29,0.85)');
  }
  roundRect(g, 8, 8, 496, 384, 36);
  g.fillStyle = grad;
  g.fill();
  g.lineWidth = 10;
  g.strokeStyle = meta.good ? '#bbf7d0' : '#fecaca';
  g.stroke();
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '800 96px Sora, Arial, sans-serif';
  g.fillText(meta.good ? '✓' : '✕', 256, 100);
  const words = meta.label.split(' ');
  const size = meta.label.length > 11 ? 58 : 70;
  g.font = `800 ${size}px Sora, Arial, sans-serif`;
  if (words.length > 1 && meta.label.length > 11) {
    g.fillText(words.slice(0, Math.ceil(words.length / 2)).join(' '), 256, 205);
    g.fillText(words.slice(Math.ceil(words.length / 2)).join(' '), 256, 268);
  } else {
    g.fillText(meta.label, 256, 230);
  }
  g.font = '600 38px Sora, Arial, sans-serif';
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.fillText(meta.sub, 256, 345);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDebtTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 352;
  const g = c.getContext('2d')!;
  g.fillStyle = '#7f1d1d';
  g.fillRect(0, 0, 512, 352);
  // hazard stripes
  g.fillStyle = '#b91c1c';
  for (let x = -352; x < 512; x += 80) {
    g.beginPath(); g.moveTo(x, 352); g.lineTo(x + 40, 352); g.lineTo(x + 392, 0); g.lineTo(x + 352, 0); g.closePath(); g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(g, 60, 96, 392, 160, 24); g.fill();
  g.fillStyle = '#fecaca';
  g.font = '900 110px Sora, Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('DEBT', 256, 182);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRunnerScene(canvas: HTMLCanvasElement): RunnerScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070908);
  // A soft studio environment, applied only to the gold egg and coins so they
  // get real reflections while the city keeps its dark neon look.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.fog = new THREE.Fog(0x070908, 35, 95);

  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 200);
  const camBase = new THREE.Vector3(0, 3.6, 7.2);
  camera.position.copy(camBase);
  camera.lookAt(0, 0.6, -10);

  scene.add(new THREE.HemisphereLight(0xd9ffe6, 0x0a0a0a, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.position.set(4, 10, 6);
  scene.add(sun);
  const glow = new THREE.PointLight(PRIMARY, 12, 9, 2);
  glow.position.set(0, 1.5, 0.5);
  scene.add(glow);

  const disposables: { dispose: () => void }[] = [envTexture];
  const track = <T extends { dispose: () => void }>(x: T) => { disposables.push(x); return x; };

  // --- Track ---
  const trackTex = track(makeTrackTexture());
  const trackMat = track(new THREE.MeshStandardMaterial({ map: trackTex, roughness: 0.85, metalness: 0.1 }));
  const trackMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(TRACK_W, TRACK_LEN)), trackMat);
  trackMesh.rotation.x = -Math.PI / 2;
  trackMesh.position.z = -TRACK_LEN / 2 + 10;
  scene.add(trackMesh);

  const railGeo = track(new THREE.BoxGeometry(0.12, 0.12, TRACK_LEN));
  const railMat = track(new THREE.MeshBasicMaterial({ color: PRIMARY }));
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(side * (TRACK_W / 2 + 0.1), 0.06, -TRACK_LEN / 2 + 10);
    scene.add(rail);
  }

  // --- City skyline (recycled boxes) ---
  const buildingGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const buildingMat = track(new THREE.MeshStandardMaterial({ color: 0x111613, roughness: 0.9, metalness: 0.2 }));
  const edgeGeo = track(new THREE.EdgesGeometry(buildingGeo));
  const edgeMat = track(new THREE.LineBasicMaterial({ color: PRIMARY, transparent: true, opacity: 0.35 }));
  const windowMat = track(new THREE.MeshBasicMaterial({ color: PRIMARY, transparent: true, opacity: 0.55 }));
  const windowGeo = track(new THREE.PlaneGeometry(0.18, 0.28));
  const buildings: THREE.Group[] = [];
  const rand = (a: number, b: number) => a + Math.random() * (b - a);
  for (let i = 0; i < 34; i++) {
    const group = new THREE.Group();
    const w = rand(1.5, 3.5), h = rand(2, 11), d = rand(1.5, 3.5);
    const box = new THREE.Mesh(buildingGeo, buildingMat);
    box.scale.set(w, h, d);
    box.position.y = h / 2;
    const edges = new THREE.LineSegments(edgeGeo, edgeMat);
    edges.scale.copy(box.scale);
    edges.position.copy(box.position);
    group.add(box, edges);
    // a few lit windows on the side facing the track
    const side = i % 2 === 0 ? -1 : 1;
    for (let k = 0; k < Math.floor(h * 0.8); k++) {
      if (Math.random() < 0.45) continue;
      const win = new THREE.Mesh(windowGeo, windowMat);
      win.position.set(-side * (w / 2 + 0.01), rand(0.6, h - 0.4), rand(-d / 2 + 0.3, d / 2 - 0.3));
      win.rotation.y = -side * Math.PI / 2;
      group.add(win);
    }
    group.position.set(side * rand(6.5, 13), 0, rand(SPAWN_Z - 10, 10));
    scene.add(group);
    buildings.push(group);
  }

  // --- Player: the golden nest egg ---
  const egg = new THREE.Group();
  const eggMat = track(new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 0.9, roughness: 0.18, emissive: 0x3a2804, emissiveIntensity: 0.5, envMap: envTexture, envMapIntensity: 1.2 }));
  const eggMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.5, 40, 28)), eggMat);
  eggMesh.scale.set(1, 1.3, 1);
  egg.add(eggMesh);
  const shadow = new THREE.Mesh(
    track(new THREE.CircleGeometry(0.55, 32)),
    track(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45 })),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  scene.add(shadow);
  scene.add(egg);

  // --- Entity templates ---
  const coinGeo = track(new THREE.CylinderGeometry(0.38, 0.38, 0.09, 28));
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = track(new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2, emissive: 0x8a6400, emissiveIntensity: 0.9, envMap: envTexture, envMapIntensity: 1.3 }));

  const gateGeo = track(new THREE.PlaneGeometry(2.0, 1.56));
  const postGeo = track(new THREE.BoxGeometry(0.08, 2.0, 0.08));
  const goodPostMat = track(new THREE.MeshBasicMaterial({ color: PRIMARY }));
  const badPostMat = track(new THREE.MeshBasicMaterial({ color: 0xf87171 }));
  const gateTextures = new Map<GateKind, THREE.CanvasTexture>();
  const gateTexture = (kind: GateKind) => {
    let t = gateTextures.get(kind);
    if (!t) { t = track(makeGateTexture(kind)); gateTextures.set(kind, t); }
    return t;
  };

  const debtGeo = track(new THREE.BoxGeometry(1.9, 1.25, 0.5));
  const debtFront = track(new THREE.MeshStandardMaterial({ map: track(makeDebtTexture()), emissive: 0x450a0a, emissiveIntensity: 0.6, roughness: 0.6 }));
  const debtSide = track(new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0x3f0a0a, roughness: 0.6 }));
  const debtMats = [debtSide, debtSide, debtSide, debtSide, debtFront, debtSide];

  const objects = new Map<number, THREE.Object3D>();
  const gateMats: THREE.Material[] = [];

  const createObject = (e: Entity): THREE.Object3D => {
    if (e.type === 'coin') {
      const m = new THREE.Mesh(coinGeo, coinMat);
      m.position.y = 0.8;
      return m;
    }
    if (e.type === 'debt') {
      const m = new THREE.Mesh(debtGeo, debtMats);
      m.position.y = 0.63;
      return m;
    }
    const kind = e.gate!;
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ map: gateTexture(kind), transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, fog: true });
    gateMats.push(mat);
    const panel = new THREE.Mesh(gateGeo, mat);
    panel.position.y = 1.25;
    panel.name = 'panel';
    group.add(panel);
    const postMat = GATE_META[kind].good ? goodPostMat : badPostMat;
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(side * 1.02, 1.0, 0);
      group.add(post);
    }
    return group;
  };

  let time = 0;
  let lastX = LANES[1];

  const sync = (state: RunnerState, dt: number) => {
    time += dt;
    const travel = state.over ? 0 : state.speed * dt;

    trackTex.offset.y += travel / TEX_TILE;

    for (const b of buildings) {
      b.position.z += travel;
      if (b.position.z > 12) b.position.z -= (12 - (SPAWN_Z - 10));
    }

    // Egg: bob, lean into lane changes, wobble on hits
    const vx = (state.x - lastX) / Math.max(dt, 1e-3);
    lastX = state.x;
    egg.position.set(state.x, 0.68 + Math.abs(Math.sin(time * 9)) * 0.12, 0);
    egg.rotation.z = THREE.MathUtils.lerp(egg.rotation.z, -vx * 0.04, 0.25);
    egg.rotation.x = Math.sin(time * 9) * 0.08;
    eggMat.emissiveIntensity = state.hitTimer > 0 ? 0.5 + Math.sin(time * 60) * 0.5 : 0.5;
    eggMat.color.setHex(state.hitTimer > 0 ? 0xf87171 : 0xf5c542);
    shadow.position.x = state.x;
    glow.position.x = state.x;

    // Camera gently follows the egg, with a shake on hits
    const shake = state.hitTimer > 0 ? state.hitTimer * 0.25 : 0;
    camera.position.set(
      camBase.x + state.x * 0.35 + (Math.random() - 0.5) * shake,
      camBase.y + (Math.random() - 0.5) * shake,
      camBase.z,
    );
    camera.lookAt(state.x * 0.3, 0.6, -10);

    // Entities
    const alive = new Set<number>();
    for (const e of state.entities) {
      alive.add(e.id);
      let obj = objects.get(e.id);
      if (!obj) {
        obj = createObject(e);
        objects.set(e.id, obj);
        scene.add(obj);
      }
      obj.position.x = LANES[e.lane];
      obj.position.z = e.z;
      if (e.type === 'coin') {
        obj.rotation.y = time * 4 + e.id;
        obj.position.y = 0.8 + Math.sin(time * 4 + e.id) * 0.08;
      } else if (e.type === 'gate' && e.done) {
        const panel = obj.getObjectByName('panel') as THREE.Mesh | undefined;
        if (panel) {
          const mat = panel.material as THREE.MeshBasicMaterial;
          mat.opacity = Math.max(0.15, mat.opacity - dt * 3);
        }
      }
    }
    for (const [id, obj] of objects) {
      if (!alive.has(id)) {
        scene.remove(obj);
        obj.traverse(o => {
          const mesh = o as THREE.Mesh;
          if (mesh.isMesh && mesh.name === 'panel') {
            const m = mesh.material as THREE.Material;
            m.dispose();
            const idx = gateMats.indexOf(m);
            if (idx >= 0) gateMats.splice(idx, 1);
          }
        });
        objects.delete(id);
      }
    }

    renderer.render(scene, camera);
  };

  const resize = (width: number, height: number) => {
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    // On narrow (portrait) screens, widen the view so all three lanes stay visible.
    camera.fov = camera.aspect < 1 ? 78 : 58;
    camera.updateProjectionMatrix();
  };

  const dispose = () => {
    for (const obj of objects.values()) scene.remove(obj);
    objects.clear();
    gateMats.forEach(m => m.dispose());
    disposables.forEach(d => d.dispose());
    renderer.dispose();
  };

  return { sync, resize, dispose };
}
