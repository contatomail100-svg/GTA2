import * as THREE from 'https://unpkg.com/three@0.165.0/build/three.module.js';

const canvas = document.querySelector('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x8aa3b7, 90, 300);

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 800);

const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x2f2b27, 0.5);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.position.set(40, 80, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

const groundMat = new THREE.MeshStandardMaterial({ color: 0x3d4147, roughness: 0.95, metalness: 0.05 });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const roadMat = new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.9, metalness: 0.02 });
const roadLines = [];
for (let i = -8; i <= 8; i++) {
  const r = new THREE.Mesh(new THREE.BoxGeometry(900, 0.02, 8), roadMat);
  r.position.set(0, 0.01, i * 40);
  r.receiveShadow = true;
  scene.add(r);
  roadLines.push(r);

  const r2 = new THREE.Mesh(new THREE.BoxGeometry(8, 0.02, 900), roadMat);
  r2.position.set(i * 40, 0.01, 0);
  r2.receiveShadow = true;
  scene.add(r2);
  roadLines.push(r2);
}

const buildingGroup = new THREE.Group();
scene.add(buildingGroup);
function addBuilding(x, z) {
  const h = 8 + Math.random() * 40;
  const w = 8 + Math.random() * 12;
  const d = 8 + Math.random() * 12;
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(0.58 + Math.random() * 0.05, 0.1, 0.3 + Math.random() * 0.25),
      roughness: 0.7,
      metalness: 0.2
    })
  );
  mesh.position.set(x, h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  buildingGroup.add(mesh);
}
for (let x = -320; x <= 320; x += 24) {
  for (let z = -320; z <= 320; z += 24) {
    const onRoad = Math.abs((x % 40)) < 8 || Math.abs((z % 40)) < 8;
    if (!onRoad && Math.random() > 0.35) addBuilding(x, z);
  }
}

const player = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.8, 1.2, 4, 8),
  new THREE.MeshStandardMaterial({ color: 0x2bd2ff, roughness: 0.4, metalness: 0.1 })
);
player.position.set(0, 1.2, 0);
player.castShadow = true;
scene.add(player);

const policeMaterial = new THREE.MeshStandardMaterial({ color: 0x1954ff, roughness: 0.5, metalness: 0.3 });
const carMaterial = new THREE.MeshStandardMaterial({ color: 0x9a1111, roughness: 0.5, metalness: 0.25 });

const vehicles = [];
function spawnVehicle(police = false) {
  const v = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.3, 6.8), police ? policeMaterial : carMaterial);
  v.castShadow = true;
  v.position.set((Math.floor(Math.random() * 15) - 7) * 40, 0.9, (Math.floor(Math.random() * 15) - 7) * 40);
  scene.add(v);
  vehicles.push({
    mesh: v,
    velocity: new THREE.Vector3(),
    dir: new THREE.Vector3(Math.random() > 0.5 ? 1 : -1, 0, 0),
    speed: police ? 20 : 12 + Math.random() * 7,
    isPolice: police,
    target: null
  });
}
for (let i = 0; i < 32; i++) spawnVehicle(false);
for (let i = 0; i < 4; i++) spawnVehicle(true);

const npcs = [];
for (let i = 0; i < 80; i++) {
  const npc = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.5, 1.0, 4, 8),
    new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(Math.random(), 0.55, 0.45) })
  );
  npc.position.set((Math.random() - 0.5) * 500, 1.0, (Math.random() - 0.5) * 500);
  scene.add(npc);
  npcs.push({ mesh: npc, dir: new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(), time: 0 });
}

const missionMarker = new THREE.Mesh(
  new THREE.CylinderGeometry(0.6, 0.6, 3.2, 14),
  new THREE.MeshStandardMaterial({ color: 0xffdd22, emissive: 0x553c00 })
);
missionMarker.position.set(110, 1.6, -90);
scene.add(missionMarker);

const state = {
  hp: 100,
  stamina: 100,
  money: 1000,
  wanted: 0,
  inVehicle: false,
  weather: 'clear',
  dayTime: 10,
  yaw: 0,
  pitch: 0.22,
  input: { forward: 0, right: 0, sprint: false, action: false },
  look: { dx: 0, dy: 0 },
  key: {},
  vehicleIndex: -1
};

const ui = {
  wanted: document.querySelector('#wanted'),
  money: document.querySelector('#money'),
  mission: document.querySelector('#mission'),
  hpFill: document.querySelector('#hp-fill'),
  stFill: document.querySelector('#stamina-fill'),
  btnAction: document.querySelector('#btn-action'),
  btnSprint: document.querySelector('#btn-sprint'),
  btnWeather: document.querySelector('#btn-weather')
};

function setWeather(next) {
  state.weather = next;
  if (next === 'clear') {
    scene.fog.color.setHex(0x8aa3b7);
    scene.fog.near = 90;
    scene.fog.far = 300;
    groundMat.roughness = 0.95;
  } else if (next === 'rain') {
    scene.fog.color.setHex(0x6b7788);
    scene.fog.near = 60;
    scene.fog.far = 220;
    groundMat.roughness = 0.35;
  } else {
    scene.fog.color.setHex(0x9aa1ad);
    scene.fog.near = 35;
    scene.fog.far = 145;
    groundMat.roughness = 0.7;
  }
}
setWeather('clear');

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener('keydown', (e) => {
  state.key[e.key.toLowerCase()] = true;
  if (e.key.toLowerCase() === 'e') state.input.action = true;
  if (e.key.toLowerCase() === 'c') {
    const next = state.weather === 'clear' ? 'rain' : state.weather === 'rain' ? 'fog' : 'clear';
    setWeather(next);
  }
});
window.addEventListener('keyup', (e) => {
  state.key[e.key.toLowerCase()] = false;
  if (e.key.toLowerCase() === 'e') state.input.action = false;
});

let dragging = false;
window.addEventListener('pointerdown', (e) => {
  if (e.target.closest('#mobile-controls')) return;
  dragging = true;
});
window.addEventListener('pointerup', () => (dragging = false));
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  state.look.dx += e.movementX * 0.0032;
  state.look.dy += e.movementY * 0.0024;
});

function bindTouchStick() {
  const zone = document.querySelector('#left-stick');
  const knob = document.querySelector('#left-knob');
  let pid = null;
  let startX = 0, startY = 0;

  zone.addEventListener('pointerdown', (e) => {
    pid = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    zone.setPointerCapture(pid);
  });

  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    const len = Math.min(42, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * len;
    const oy = Math.sin(angle) * len;

    knob.style.transform = `translate(${ox}px, ${oy}px)`;
    state.input.right = ox / 42;
    state.input.forward = oy / 42;
  });

  function resetStick(e) {
    if (e.pointerId !== pid) return;
    pid = null;
    knob.style.transform = 'translate(0,0)';
    state.input.right = 0;
    state.input.forward = 0;
  }

  zone.addEventListener('pointerup', resetStick);
  zone.addEventListener('pointercancel', resetStick);
}

function bindLookZone() {
  const zone = document.querySelector('#right-look');
  let pid = null;
  let lx = 0, ly = 0;

  zone.addEventListener('pointerdown', (e) => {
    pid = e.pointerId;
    lx = e.clientX;
    ly = e.clientY;
    zone.setPointerCapture(pid);
  });

  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid) return;
    const dx = e.clientX - lx;
    const dy = e.clientY - ly;
    lx = e.clientX;
    ly = e.clientY;
    state.look.dx += dx * 0.005;
    state.look.dy += dy * 0.004;
  });

  function endLook(e) {
    if (e.pointerId !== pid) return;
    pid = null;
  }
  zone.addEventListener('pointerup', endLook);
  zone.addEventListener('pointercancel', endLook);
}

bindTouchStick();
bindLookZone();

ui.btnAction.addEventListener('pointerdown', () => (state.input.action = true));
ui.btnAction.addEventListener('pointerup', () => (state.input.action = false));
ui.btnSprint.addEventListener('pointerdown', () => (state.input.sprint = true));
ui.btnSprint.addEventListener('pointerup', () => (state.input.sprint = false));
ui.btnWeather.addEventListener('click', () => {
  const next = state.weather === 'clear' ? 'rain' : state.weather === 'rain' ? 'fog' : 'clear';
  setWeather(next);
});

function updateKeyboardInput() {
  const k = state.key;
  state.input.forward += (k['s'] ? 1 : 0) - (k['w'] ? 1 : 0);
  state.input.right += (k['d'] ? 1 : 0) - (k['a'] ? 1 : 0);
  state.input.sprint = state.input.sprint || !!k['shift'];
}

function clampToWorld(v) {
  v.x = THREE.MathUtils.clamp(v.x, -430, 430);
  v.z = THREE.MathUtils.clamp(v.z, -430, 430);
}

function nearestVehicle() {
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < vehicles.length; i++) {
    const d = vehicles[i].mesh.position.distanceTo(player.position);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return { idx: best, dist: bestDist };
}

function updatePlayer(dt) {
  state.yaw -= state.look.dx;
  state.pitch = THREE.MathUtils.clamp(state.pitch + state.look.dy, -0.25, 0.7);
  state.look.dx = 0;
  state.look.dy = 0;

  const speedBase = 9;
  const sprinting = state.input.sprint && state.stamina > 1;
  const speed = speedBase * (sprinting ? 1.65 : 1);

  if (sprinting && Math.abs(state.input.forward) + Math.abs(state.input.right) > 0.2) {
    state.stamina = Math.max(0, state.stamina - 20 * dt);
  } else {
    state.stamina = Math.min(100, state.stamina + 12 * dt);
  }

  if (!state.inVehicle) {
    const forward = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
    const right = new THREE.Vector3(forward.z, 0, -forward.x);
    const move = forward.multiplyScalar(-state.input.forward).add(right.multiplyScalar(state.input.right));

    if (move.lengthSq() > 0.0001) {
      move.normalize().multiplyScalar(speed * dt);
      player.position.add(move);
      player.rotation.y = Math.atan2(move.x, move.z);
      clampToWorld(player.position);
    }
  } else {
    const v = vehicles[state.vehicleIndex];
    if (v) {
      const steer = THREE.MathUtils.clamp(state.input.right, -1, 1);
      v.mesh.rotation.y += steer * dt * 1.4;
      const f = new THREE.Vector3(Math.sin(v.mesh.rotation.y), 0, Math.cos(v.mesh.rotation.y));
      const throttle = -state.input.forward;
      v.mesh.position.add(f.multiplyScalar((9 + 24 * Math.max(0, throttle)) * dt));
      clampToWorld(v.mesh.position);
      player.position.copy(v.mesh.position).add(new THREE.Vector3(0, 1, 0));
    }
  }

  if (state.input.action) {
    const near = nearestVehicle();
    if (!state.inVehicle && near.dist < 4) {
      state.inVehicle = true;
      state.vehicleIndex = near.idx;
      ui.mission.textContent = 'Missão: Conduza até o marcador amarelo.';
    } else if (state.inVehicle) {
      state.inVehicle = false;
      state.vehicleIndex = -1;
      player.position.y = 1.2;
    }
    state.input.action = false;
  }
}

function updateVehicles(dt) {
  for (const v of vehicles) {
    if (state.inVehicle && vehicles[state.vehicleIndex] === v) continue;

    if (v.isPolice && state.wanted > 0) {
      v.target = player.position;
      const toPlayer = new THREE.Vector3().subVectors(v.target, v.mesh.position);
      const angle = Math.atan2(toPlayer.x, toPlayer.z);
      const delta = THREE.MathUtils.euclideanModulo(angle - v.mesh.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
      v.mesh.rotation.y += THREE.MathUtils.clamp(delta, -1.2 * dt, 1.2 * dt);
      const chaseSpeed = 12 + state.wanted * 4;
      const dir = new THREE.Vector3(Math.sin(v.mesh.rotation.y), 0, Math.cos(v.mesh.rotation.y));
      v.mesh.position.add(dir.multiplyScalar(chaseSpeed * dt));

      if (v.mesh.position.distanceTo(player.position) < 4.2) {
        state.hp = Math.max(0, state.hp - 20 * dt);
      }
    } else {
      const dir = new THREE.Vector3(Math.sin(v.mesh.rotation.y), 0, Math.cos(v.mesh.rotation.y));
      if (Math.random() < 0.01) v.mesh.rotation.y += (Math.random() - 0.5) * 0.35;
      v.mesh.position.add(dir.multiplyScalar(v.speed * dt));
    }

    if (Math.abs(v.mesh.position.x) > 430 || Math.abs(v.mesh.position.z) > 430) {
      v.mesh.position.set((Math.random() - 0.5) * 620, 0.9, (Math.random() - 0.5) * 620);
      v.mesh.rotation.y = Math.random() * Math.PI * 2;
    }
  }
}

function updateNPCs(dt) {
  for (const n of npcs) {
    n.time -= dt;
    if (n.time <= 0) {
      n.time = 1.5 + Math.random() * 3;
      n.dir.set(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();
    }

    const speed = state.weather === 'rain' ? 1.2 : 1.8;
    n.mesh.position.addScaledVector(n.dir, speed * dt);
    clampToWorld(n.mesh.position);

    const dist = n.mesh.position.distanceTo(player.position);
    if (dist < 12 && state.wanted > 0) {
      const flee = new THREE.Vector3().subVectors(n.mesh.position, player.position).normalize();
      n.mesh.position.addScaledVector(flee, dt * 3.5);
    }
  }
}

function updateMission(dt) {
  missionMarker.rotation.y += dt * 1.2;
  missionMarker.position.y = 1.8 + Math.sin(performance.now() * 0.003) * 0.3;

  const dist = missionMarker.position.distanceTo(player.position);
  if (dist < 6) {
    state.money += 250;
    missionMarker.position.set((Math.random() - 0.5) * 240, 1.6, (Math.random() - 0.5) * 240);
    ui.mission.textContent = 'Missão concluída! Novo objetivo marcado.';

    if (state.wanted < 5) state.wanted += 1;
  }
}

function updateWanted(dt) {
  const speed = state.inVehicle ? 20 : 8;
  if (speed > 15) {
    state.wanted = Math.min(5, state.wanted + 0.08 * dt);
  } else {
    state.wanted = Math.max(0, state.wanted - 0.04 * dt);
  }
}

function updateDayNight(dt) {
  state.dayTime = (state.dayTime + dt * 0.08) % 24;
  const t = state.dayTime / 24;
  const sunAngle = t * Math.PI * 2;

  sun.position.set(Math.sin(sunAngle) * 120, Math.max(10, Math.cos(sunAngle) * 140), 30);
  const daylight = THREE.MathUtils.clamp((sun.position.y - 10) / 100, 0.05, 1);

  sun.intensity = 0.3 + daylight * 1.2;
  hemi.intensity = 0.2 + daylight * 0.5;
  renderer.toneMappingExposure = 0.65 + daylight * 0.7;

  if (daylight < 0.2) scene.background = new THREE.Color(0x070b18);
  else if (daylight < 0.5) scene.background = new THREE.Color(0x556d88);
  else scene.background = new THREE.Color(0x9bc0e6);
}

function updateUI() {
  ui.wanted.textContent = `PROCURADO: ${Math.round(state.wanted)}★`;
  ui.money.textContent = `$ ${Math.floor(state.money)}`;
  ui.hpFill.style.width = `${state.hp}%`;
  ui.hpFill.style.background = state.hp < 35
    ? 'linear-gradient(90deg, #ff4c4c, #ff9898)'
    : 'linear-gradient(90deg, #43d17a, #8cf1b2)';
  ui.stFill.style.width = `${state.stamina}%`;
}

function updateCamera() {
  const target = player.position.clone().add(new THREE.Vector3(0, 1.6, 0));
  const offset = new THREE.Vector3(
    Math.sin(state.yaw) * 8,
    3.2 + state.pitch * 4,
    Math.cos(state.yaw) * 8
  );
  camera.position.copy(target).add(offset);
  camera.lookAt(target);
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;

  state.input.forward = 0;
  state.input.right = 0;
  state.input.sprint = false;
  updateKeyboardInput();

  updatePlayer(dt);
  updateVehicles(dt);
  updateNPCs(dt);
  updateWanted(dt);
  updateMission(dt);
  updateDayNight(dt);
  updateCamera();
  updateUI();

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
