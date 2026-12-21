
import * as THREE from 'three';
import { io } from 'socket.io-client';
import { buildMap, THEMES } from './maps.js';
import {
  CHARACTERS,
  makeCharacter,
  animateCharacter
} from './characters.js';

const $ = id => document.getElementById(id);

const ui = {
  nickname: $('nickname'),
  go1: $('go1'),
  welcomeName: $('welcomeName'),
  play: $('play'),
  create: $('create'),
  join: $('join'),
  roomCode: $('roomCode'),
  characterList: $('characterList'),
  pv: $('pv'),
  selectCharacter: $('selectCharacter'),
  mapSelect: $('mapSelect'),
  diffSelect: $('diffSelect'),
  players: $('players'),
  ready: $('ready'),
  start: $('start'),
  leave: $('leave'),
  again: $('again'),
  exitResults: $('exitResults'),
  hud: $('hud'),
  raceInfo: $('raceInfo'),
  countdown: $('countdown'),
  checkpoint: $('checkpoint'),
  mobileControls: $('mobileControls'),
  joystick: $('joystick'),
  stick: $('stick'),
  jump: $('jump'),
  sprint: $('sprint'),
  toast: $('toast')
};

const socket = io(
  window.ZYNEX_SERVER || location.origin,
  { autoConnect: false, reconnection: true }
);

function normalizeCharacter(value) {
  const found = CHARACTERS.find(c =>
    c.id === value ||
    c.name === value ||
    c.id === String(value).toLowerCase()
  );
  return found?.id || CHARACTERS[0]?.id || 'steve';
}

let nickname = localStorage.getItem('zxName') || '';
let selectedCharacter = normalizeCharacter(
  localStorage.getItem('zxChar') || 'steve'
);

let room = null;
let isHost = false;
let ready = false;
let gameStarted = false;
let gameEnded = false;
let raceStart = 0;
let yaw = 0;
let pitch = -0.25;
let canMove = false;
let jumpPressed = false;
let sprinting = false;
let joystickInput = { x: 0, y: 0 };
let keys = {};
let lastSend = 0;

let scene, camera, renderer, world, player;
let platforms = [];
let remotePlayers = new Map();
let velocity = new THREE.Vector3();
let grounded = false;
let preview = null;

const clock = new THREE.Clock();

function toast(message) {
  if (!ui.toast) return;
  ui.toast.textContent = message;
  ui.toast.classList.add('show');

  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    ui.toast.classList.remove('show');
  }, 2600);
}

function showScreen(name) {
  document.querySelectorAll('[data-screen]').forEach(el => {
    el.classList.toggle('active', el.dataset.screen === name);
  });
}

function connect() {
  if (!socket.connected) socket.connect();
}

function saveProfile() {
  nickname = (ui.nickname?.value || nickname).trim();

  if (!/^[a-zA-Z0-9_]{3,16}$/.test(nickname)) {
    toast('Nickname 3–16 ta belgi bo‘lishi kerak');
    return false;
  }

  selectedCharacter = normalizeCharacter(selectedCharacter);

  localStorage.setItem('zxName', nickname);
  localStorage.setItem('zxChar', selectedCharacter);

  if (ui.welcomeName) {
    ui.welcomeName.textContent = nickname;
  }

  return true;
}

/* CHARACTER MENU */

function makeCharacterMenu() {
  if (!ui.characterList) return;

  ui.characterList.innerHTML = '';

  CHARACTERS.forEach(character => {
    const button = document.createElement('button');
    const id = character.id;
    const name = character.name || id;

    button.className =
      'character-option' +
      (id === selectedCharacter ? ' selected' : '');

    button.textContent = name;

    button.addEventListener('click', () => {
      selectedCharacter = id;
      localStorage.setItem('zxChar', id);

      makeCharacterMenu();
      updatePreview();
    });

    ui.characterList.appendChild(button);
  });
}

function updatePreview() {
  if (!ui.pv) return;

  if (preview?.stop) preview.stop();
  ui.pv.innerHTML = '';

  const width = ui.pv.clientWidth || 300;
  const height = ui.pv.clientHeight || 180;

  const previewScene = new THREE.Scene();
  previewScene.background = new THREE.Color(0x202838);

  const previewCamera = new THREE.PerspectiveCamera(
    35, width / height, 0.1, 100
  );

  previewCamera.position.set(2.8, 2.2, 4);
  previewCamera.lookAt(0, 1.2, 0);

  const previewRenderer = new THREE.WebGLRenderer({
    antialias: true
  });

  previewRenderer.setPixelRatio(
    Math.min(window.devicePixelRatio, 2)
  );
  previewRenderer.setSize(width, height);

  ui.pv.appendChild(previewRenderer.domElement);

  previewScene.add(
    new THREE.HemisphereLight(0xffffff, 0x526078, 2)
  );

  const light = new THREE.DirectionalLight(0xffffff, 2);
  light.position.set(3, 5, 4);
  previewScene.add(light);

  const model = makeCharacter(selectedCharacter);
  previewScene.add(model);

  let active = true;
  let frame = 0;

  function draw() {
    if (!active) return;

    model.rotation.y += 0.008;
    animateCharacter(model, performance.now() / 1000);
    previewRenderer.render(previewScene, previewCamera);

    frame = requestAnimationFrame(draw);
  }

  preview = {
    stop() {
      active = false;
      cancelAnimationFrame(frame);
      previewRenderer.dispose();
      previewRenderer.domElement.remove();
    }
  };

  draw();
}

/* GAME SCENE */

function createGameScene() {
  if (renderer) {
    renderer.dispose();
    renderer.domElement.remove();
  }

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.Fog(0x87ceeb, 45, 180);

  camera = new THREE.PerspectiveCamera(
    75, innerWidth / innerHeight, 0.1, 500
  );

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const gameContainer = $('game') || document.body;
  gameContainer.appendChild(renderer.domElement);
  renderer.domElement.id = 'gameCanvas';

  scene.add(
    new THREE.HemisphereLight(0xffffff, 0x526078, 2)
  );

  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(25, 40, 20);
  sun.castShadow = true;
  scene.add(sun);

  world = new THREE.Group();
  scene.add(world);

  player = makeCharacter(selectedCharacter);
  world.add(player);

  player.userData.spawn = { x: 0, y: 2, z: 0 };

  platforms = [];
  remotePlayers.clear();

  velocity.set(0, 0, 0);
  yaw = 0;
  pitch = -0.25;

  window.addEventListener('resize', resizeGame);

  renderer.domElement.addEventListener('click', requestPointer);
}

function resizeGame() {
  if (!camera || !renderer) return;

  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}

function requestPointer() {
  if (innerWidth > 800 && canMove) {
    renderer.domElement.requestPointerLock?.();
  }
}

document.addEventListener('mousemove', event => {
  if (
    document.pointerLockElement !== renderer?.domElement ||
    !canMove
  ) return;

  yaw -= event.movementX * 0.002;
  pitch -= event.movementY * 0.002;
  pitch = THREE.MathUtils.clamp(pitch, -1.1, 0.5);
});

/* MAP */

function buildWorld(mapId, diff) {
  const data = buildMap(mapId, diff);
  const theme = THEMES[mapId];

  if (!theme) {
    toast('Xarita topilmadi');
    return;
  }

  scene.background = new THREE.Color(theme.bg);
  scene.fog.color.setHex(theme.bg);

  const floorMat = new THREE.MeshStandardMaterial({
    color: theme.a,
    roughness: 0.85
  });

  const bridgeMat = new THREE.MeshStandardMaterial({
    color: theme.b,
    roughness: 0.8
  });

  data.P.forEach((p, index) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(p.w, 0.7, p.d),
      p.t === 'bridge' ? bridgeMat : floorMat
    );

    mesh.position.set(p.x, p.y - 0.35, p.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    mesh.userData = {
      ...p,
      index,
      baseX: p.x,
      baseZ: p.z,
      moving: p.t === 'move',
      phase: p.phase || 0
    };

    world.add(mesh);
    platforms.push(mesh);

    if (p.t === 'cp' || p.t === 'finish') {
      const marker = new THREE.Mesh(
        new THREE.BoxGeometry(
          p.w * 0.6,
          0.12,
          p.d * 0.6
        ),
        new THREE.MeshStandardMaterial({
          color: p.t === 'cp' ? 0x22c55e : 0xffd700,
          emissive: p.t === 'cp' ? 0x14532d : 0x8a5a00
        })
      );

      marker.position.set(
        p.x,
        p.y + 0.08,
        p.z
      );

      world.add(marker);
    }
  });

  const spawn = data.P[0];

  if (spawn) {
    const spawnData = {
      x: spawn.x,
      y: spawn.y,
      z: spawn.z
    };

    player.userData.spawn = spawnData;
    player.position.set(
      spawn.x,
      spawn.y + 0.2,
      spawn.z
    );
  }
}

/* REMOTE PLAYERS */

function makeRemote(id, name, char) {
  if (remotePlayers.has(id)) return;

  const model = makeCharacter(normalizeCharacter(char));
  world.add(model);

  remotePlayers.set(id, {
    model,
    name: name || 'Player',
    target: new THREE.Vector3()
  });
}

function removeRemote(id) {
  const item = remotePlayers.get(id);
  if (!item) return;

  world.remove(item.model);
  remotePlayers.delete(id);
}

/* LOBBY */

function updateRoom(data) {
  room = data;
  isHost = room.host === socket.id;

  if (ui.players) {
    ui.players.innerHTML = '';

    room.players.forEach(p => {
      const item = document.createElement('div');
      item.className = 'player-row';

      item.textContent =
        `${p.name} — ${p.char} — ${p.ready ? 'TAYYOR' : 'KUTMOQDA'}`;

      ui.players.appendChild(item);
    });
  }

  if (ui.start) {
    ui.start.disabled = !isHost;
  }

  if (ui.mapSelect) {
    ui.mapSelect.disabled = !isHost;
    ui.mapSelect.value = room.map;
  }

  if (ui.diffSelect) {
    ui.diffSelect.disabled = !isHost;
    ui.diffSelect.value = room.diff;
  }
}

function enterLobby(data) {
  room = data;
  isHost = room.host === socket.id;
  ready = false;

  if (ui.ready) ui.ready.textContent = 'TAYYORMAN';

  showScreen('lobby');
  updateRoom(room);
  toast('Xonaga muvaffaqiyatli kirdingiz!');
}

function createRoom() {
  if (!saveProfile()) return;

  connect();

  const send = () => {
    socket.emit('create', {
      name: nickname,
      char: selectedCharacter
    }, response => {
      if (!response?.ok) {
        toast(response?.error || 'Xona yaratilmadi');
        return;
      }

      enterLobby(response.room);
    });
  };

  if (socket.connected) send();
  else socket.once('connect', send);
}

function joinRoom() {
  if (!saveProfile()) return;

  const code = (ui.roomCode?.value || '').trim();

  if (!/^\d{6}$/.test(code)) {
    toast('6 xonali xona kodini kiriting');
    return;
  }

  connect();

  const send = () => {
    socket.emit('join', {
      name: nickname,
      char: selectedCharacter,
      code
    }, response => {
      if (!response?.ok) {
        toast(response?.error || 'Xonaga kirib bo‘lmadi');
        return;
      }

      enterLobby(response.room);
    });
  };

  if (socket.connected) send();
  else socket.once('connect', send);
}

function setReady() {
  if (!room) return;

  const next = !ready;

  socket.emit('ready', next, response => {
    if (!response?.ok) {
      toast('Tayyorlikni o‘zgartirib bo‘lmadi');
      return;
    }

    ready = next;

    if (ui.ready) {
      ui.ready.textContent = ready ? 'TAYYOR EMASMAN' : 'TAYYORMAN';
    }
  });
}

function changeConfig() {
  if (!room || !isHost) return;

  socket.emit('config', {
    map: ui.mapSelect?.value || 'sky',
    diff: ui.diffSelect?.value || 'easy'
  }, response => {
    if (response && !response.ok) {
      toast(response.error || 'Sozlama o‘zgarmadi');
    }
  });
}

function startGame() {
  if (!room || !isHost) return;

  socket.emit('start', {}, response => {
    if (!response?.ok) {
      toast(response?.error || 'O‘yinni boshlash mumkin emas');
    }
  });
}

function leaveRoom() {
  socket.emit('leave');

  room = null;
  gameStarted = false;
  gameEnded = false;
  canMove = false;

  if (renderer) {
    renderer.dispose();
    renderer.domElement.remove();
    renderer = null;
  }

  showScreen('menu');
}

/* RACE */

function beginRace(data) {
  selectedMap = data.map;
  selectedDiff = data.diff;

  createGameScene();
  buildWorld(selectedMap, selectedDiff);

  gameStarted = true;
  gameEnded = false;
  canMove = false;

  raceStart = data.goAt;

  showScreen('game');

  if (ui.hud) ui.hud.hidden = false;

  if (ui.mobileControls) {
    ui.mobileControls.hidden = innerWidth > 800;
  }

  room?.players?.forEach(p => {
    if (p.id !== socket.id) {
      makeRemote(p.id, p.name, p.char);
    }
  });

  clock.start();
  requestAnimationFrame(gameLoop);
}

function gameLoop(now) {
  if (!gameStarted || !renderer) return;

  const dt = Math.min(clock.getDelta(), 0.04);

  updateGame(dt, now);
  renderer.render(scene, camera);

  requestAnimationFrame(gameLoop);
}

function updateGame(dt, now) {
  const remaining = Math.max(0, raceStart - Date.now());

  if (ui.countdown) {
    ui.countdown.textContent =
      remaining > 0 ? Math.ceil(remaining / 1000) : '';
  }

  if (remaining <= 0 && !gameEnded) {
    canMove = true;
  }

  updatePlatforms(now / 1000);

  if (canMove) {
    movePlayer(dt);
  }

  updateCamera();
  updateRemotePlayers(dt);

  if (player) {
    animateCharacter(player, now / 1000, canMove);
  }

  if (Date.now() - lastSend > 70 && canMove) {
    lastSend = Date.now();

    socket.emit('st', {
      x: player.position.x,
      y: player.position.y,
      z: player.position.z,
      r: player.rotation.y
    });
  }

  if (player.position.y < -80) {
    respawn();
  }
}

function updatePlatforms(time) {
  platforms.forEach(mesh => {
    if (!mesh.userData.moving) return;

    const p = mesh.userData;

    mesh.position.x =
      p.baseX +
      Math.sin(time * (p.speed || 1) + p.phase) *
      (p.amp || 0);
  });
}

/* PLAYER MOVEMENT */

function movePlayer(dt) {
  const forward =
    (keys.KeyW || keys.ArrowUp ? 1 : 0) -
    (keys.KeyS || keys.ArrowDown ? 1 : 0) +
    joystickInput.y;

  const side =
    (keys.KeyD || keys.ArrowRight ? 1 : 0) -
    (keys.KeyA || keys.ArrowLeft ? 1 : 0) +
    joystickInput.x;

  const input = new THREE.Vector3(side, 0, forward);

  if (input.lengthSq() > 1) input.normalize();

  const speed =
    sprinting || keys.ShiftLeft || keys.ShiftRight ? 10 : 6;

  const direction = new THREE.Vector3(
    -Math.sin(yaw), 0, -Math.cos(yaw)
  );

  const right = new THREE.Vector3(
    Math.cos(yaw), 0, -Math.sin(yaw)
  );

  const move = direction.multiplyScalar(input.z)
    .add(right.multiplyScalar(input.x));

  player.position.addScaledVector(move, speed * dt);

  velocity.y -= 22 * dt;

  if (jumpPressed && grounded) {
    velocity.y = 9;
    grounded = false;
  }

  jumpPressed = false;

  const previousY = player.position.y;
  player.position.y += velocity.y * dt;

  grounded = false;

  for (const mesh of platforms) {
    const p = mesh.userData;

    const dx = Math.abs(player.position.x - mesh.position.x);
    const dz = Math.abs(player.position.z - mesh.position.z);
    const top = mesh.position.y + 0.35;

    if (
      dx < p.w / 2 + 0.25 &&
      dz < p.d / 2 + 0.25 &&
      velocity.y <= 0 &&
      previousY >= top - 0.2 &&
      player.position.y <= top + 0.15
    ) {
      player.position.y = top;
      velocity.y = 0;
      grounded = true;
    }
  }

  player.rotation.y = yaw;

  if (player.position.y < -80) {
    respawn();
  }
}

function updateCamera() {
  if (!camera || !player) return;

  const target = new THREE.Vector3(
    player.position.x,
    player.position.y + 1.1,
    player.position.z
  );

  const distance = 5;

  const offset = new THREE.Vector3(
    Math.sin(yaw) * distance,
    2.4 + pitch * 2,
    Math.cos(yaw) * distance
  );

  camera.position.copy(target).add(offset);
  camera.lookAt(target);
}

function updateRemotePlayers(dt) {
  remotePlayers.forEach(item => {
    item.model.position.lerp(
      item.target,
      Math.min(1, dt * 12)
    );
  });
}

function respawn() {
  const spawn = player?.userData.spawn || {
    x: 0, y: 2, z: 0
  };

  player.position.set(
    spawn.x,
    spawn.y + 0.2,
    spawn.z
  );

  velocity.set(0, 0, 0);
  grounded = false;
}

/* RESULTS */

function finishGame(results) {
  gameEnded = true;
  canMove = false;

  if (ui.hud) ui.hud.hidden = true;

  showScreen('results');

  const list = $('resultsList');
  if (!list) return;

  list.innerHTML = '';

  results.forEach((result, index) => {
    const row = document.createElement('div');
    row.className = 'result-row';

    const time = result.time == null
      ? 'DNF'
      : (result.time / 1000).toFixed(2) + 's';

    row.textContent =
      `${index + 1}. ${result.name} — ${time}`;

    list.appendChild(row);
  });
}

function setCheckpoint(data) {
  if (!player || !data?.spawn) return;

  player.userData.spawn = data.spawn;

  if (ui.checkpoint) {
    ui.checkpoint.textContent = `CHECKPOINT ${data.index}`;
  }

  toast('Checkpoint saqlandi!');
}

/* CONTROLS */

function bindControls() {
  document.addEventListener('keydown', event => {
    keys[event.code] = true;

    if (event.code === 'Space') {
      event.preventDefault();
      jumpPressed = true;
    }

    if (event.code === 'Escape') {
      document.exitPointerLock?.();
    }
  });

  document.addEventListener('keyup', event => {
    keys[event.code] = false;
  });

  ui.jump?.addEventListener('pointerdown', event => {
    event.preventDefault();
    jumpPressed = true;
  });

  ui.sprint?.addEventListener('pointerdown', event => {
    event.preventDefault();
    sprinting = true;
  });

  ['pointerup', 'pointercancel', 'pointerleave'].forEach(type => {
    ui.sprint?.addEventListener(type, () => {
      sprinting = false;
    });
  });

  if (ui.joystick && ui.stick) {
    let active = false;

    ui.joystick.addEventListener('pointerdown', event => {
      active = true;
      ui.joystick.setPointerCapture(event.pointerId);
      updateJoystick(event);
    });

    ui.joystick.addEventListener('pointermove', event => {
      if (active) updateJoystick(event);
    });

    const stop = () => {
      active = false;
      joystickInput = { x: 0, y: 0 };
      ui.stick.style.transform = 'translate(0,0)';
    };

    ui.joystick.addEventListener('pointerup', stop);
    ui.joystick.addEventListener('pointercancel', stop);

    function updateJoystick(event) {
      const rect = ui.joystick.getBoundingClientRect();

      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);

      const max = rect.width * 0.32;
      const length = Math.hypot(dx, dy);
      const scale = length > max ? max / length : 1;

      const x = dx * scale;
      const y = dy * scale;

      ui.stick.style.transform = `translate(${x}px, ${y}px)`;

      joystickInput = {
        x: x / max,
        y: -y / max
      };
    }
  }
}

/* UI BUTTONS */

function bindUI() {
  ui.go1?.addEventListener('click', () => {
    if (!saveProfile()) return;
    showScreen('menu');
  });

  ui.play?.addEventListener('click', () => {
    showScreen('online');
  });

  ui.create?.addEventListener('click', createRoom);
  ui.join?.addEventListener('click', joinRoom);
  ui.ready?.addEventListener('click', setReady);
  ui.start?.addEventListener('click', startGame);
  ui.leave?.addEventListener('click', leaveRoom);

  ui.again?.addEventListener('click', () => {
    if (!isHost) return;

    socket.emit('lobby', {}, response => {
      if (!response?.ok) {
        toast('Lobbiga qaytib bo‘lmadi');
      }
    });
  });

  ui.exitResults?.addEventListener('click', leaveRoom);

  ui.mapSelect?.addEventListener('change', changeConfig);
  ui.diffSelect?.addEventListener('change', changeConfig);

  ui.selectCharacter?.addEventListener('click', () => {
    if (room) {
      socket.emit('char', selectedCharacter);
    }

    showScreen('menu');
  });

  $('characters')?.addEventListener('click', () => {
    makeCharacterMenu();
    updatePreview();
    showScreen('characters');
  });

  $('settings')?.addEventListener('click', () => {
    showScreen('settings');
  });

  $('about')?.addEventListener('click', () => {
    showScreen('about');
  });

  document.querySelectorAll('[data-back]').forEach(button => {
    button.addEventListener('click', () => {
      showScreen(button.dataset.back);
    });
  });

  // HTML dagi data-screen tugmalari orqali navigatsiya
  document.querySelectorAll('button[data-screen]').forEach(button => {
    button.addEventListener('click', () => {
      const target = button.dataset.screen;

      if (target === 'characters') {
        makeCharacterMenu();
        updatePreview();
      }
    });
  });
}

/* SOCKET EVENTS */

socket.on('connect', () => {
  console.log('Connected:', socket.id);
});

socket.on('connect_error', () => {
  toast('Serverga ulanib bo‘lmadi. Keyinroq urinib ko‘ring.');
});

socket.on('room', updateRoom);

socket.on('gone', data => {
  removeRemote(data.id);
  toast('O‘yinchi xonadan chiqdi');
});

socket.on('start', beginRace);

socket.on('race', () => {
  canMove = true;
  toast('START! Omad!');
});

socket.on('st', data => {
  const item = remotePlayers.get(data.id);
  if (!item) return;

  item.target.set(data.x, data.y, data.z);
  item.model.rotation.y = data.r || 0;
});

socket.on('cp', setCheckpoint);

socket.on('finish', data => {
  if (data.id === socket.id) {
    toast('Marraga yetdingiz!');
  }
});

socket.on('results', finishGame);

socket.on('tolobby', () => {
  gameStarted = false;
  canMove = false;
  gameEnded = false;

  if (renderer) {
    renderer.dispose();
    renderer.domElement.remove();
    renderer = null;
  }

  showScreen('lobby');
  toast('Lobbiga qaytdingiz');
});

/* START */

if (ui.nickname) {
  ui.nickname.value = nickname;
}

bindUI();
bindControls();

if (nickname && ui.welcomeName) {
  ui.welcomeName.textContent = nickname;
}

showScreen(nickname ? 'menu' : 'welcome');

console.log('ZYNEX CRAFT loaded');
