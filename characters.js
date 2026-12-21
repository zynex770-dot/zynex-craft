
import * as THREE from 'three';

export const CHARACTERS = [
  { id: 'steve', name: 'Steve', color: '#2875c9', skin: '#d69b72', hair: '#493020' },
  { id: 'alex', name: 'Alex', color: '#d77b32', skin: '#e0b08a', hair: '#d87932' },
  { id: 'dream', name: 'Dream', color: '#48b95a', skin: '#e6bd9c', hair: '#e6bd9c' },
  { id: 'noob', name: 'Noob', color: '#f0d52c', skin: '#f4d44a', hair: '#f4d44a' },
  { id: 'ninja', name: 'Ninja', color: '#242936', skin: '#d9a17c', hair: '#151923' },
  { id: 'robot', name: 'Robot', color: '#8c9cae', skin: '#aab9c9', hair: '#718397' },
  { id: 'king', name: 'King', color: '#d9ad36', skin: '#e8b68f', hair: '#6a3824' }
];

function material(color, metalness = 0) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.72,
    metalness
  });
}

function block(parent, name, size, position, color, metalness = 0) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    material(color, metalness)
  );

  mesh.name = name;
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function makeCharacter(id = 'steve') {
  const data = CHARACTERS.find(c => c.id === id) || CHARACTERS[0];
  const root = new THREE.Group();
  root.name = data.id;

  const body = new THREE.Group();
  body.position.y = 0.9;
  root.add(body);

  // Oyoqlar
  const leftLeg = block(
    body, 'leftLeg', [0.28, 0.75, 0.3],
    [-0.17, -0.38, 0], '#263c65'
  );

  const rightLeg = block(
    body, 'rightLeg', [0.28, 0.75, 0.3],
    [0.17, -0.38, 0], '#263c65'
  );

  // Tana
  block(
    body, 'torso', [0.66, 0.76, 0.34],
    [0, 0.35, 0], data.color
  );

  // Qo‘llar
  const leftArm = block(
    body, 'leftArm', [0.23, 0.7, 0.28],
    [-0.46, 0.34, 0], data.color
  );

  const rightArm = block(
    body, 'rightArm', [0.23, 0.7, 0.28],
    [0.46, 0.34, 0], data.color
  );

  // Bosh
  const head = block(
    body, 'head', [0.58, 0.58, 0.58],
    [0, 1.02, 0], data.skin
  );

  // Soch
  block(
    body, 'hair', [0.6, 0.18, 0.6],
    [0, 1.36, 0], data.hair
  );

  // Ko‘zlar
  block(
    body, 'leftEye', [0.07, 0.07, 0.025],
    [-0.13, 1.08, 0.3], '#ffffff'
  );

  block(
    body, 'rightEye', [0.07, 0.07, 0.025],
    [0.13, 1.08, 0.3], '#ffffff'
  );

  block(
    body, 'leftPupil', [0.035, 0.05, 0.02],
    [-0.13, 1.08, 0.32], '#17202b'
  );

  block(
    body, 'rightPupil', [0.035, 0.05, 0.02],
    [0.13, 1.08, 0.32], '#17202b'
  );

  // Maxsus robot ko‘rinishi
  if (data.id === 'robot') {
    block(body, 'antenna', [0.07, 0.25, 0.07], [0, 1.47, 0], '#a8c6dc', 0.7);
    block(body, 'chest', [0.2, 0.2, 0.06], [0, 0.38, 0.2], '#63e7ff', 0.5);
  }

  // Ninja niqobi
  if (data.id === 'ninja') {
    block(body, 'mask', [0.59, 0.2, 0.04], [0, 0.85, 0.3], '#11151e');
  }

  // King toj
  if (data.id === 'king') {
    block(body, 'crown', [0.52, 0.15, 0.5], [0, 1.48, 0], '#ffd447', 0.7);

    for (let i = -1; i <= 1; i++) {
      block(
        body, 'crownPoint',
        [0.1, 0.2, 0.1],
        [i * 0.17, 1.65, 0],
        '#ffd447',
        0.7
      );
    }
  }

  root.userData.parts = {
    body,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head
  };

  return root;
}

export function animateCharacter(character, time, running = false) {
  if (!character?.userData?.parts) return;

  const p = character.userData.parts;
  const speed = running ? 10 : 3;
  const swing = Math.sin(time * speed) * (running ? 0.55 : 0.08);

  p.leftLeg.rotation.x = swing;
  p.rightLeg.rotation.x = -swing;
  p.leftArm.rotation.x = -swing * 0.7;
  p.rightArm.rotation.x = swing * 0.7;

  character.position.y = Math.abs(Math.sin(time * speed * 2)) *
    (running ? 0.08 : 0.015);
}

export function createPreview(container) {
  if (!container) return null;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#182231');

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(3, 2.2, 5);
  camera.lookAt(0, 1, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x526070, 2));

  const light = new THREE.DirectionalLight(0xffffff, 2);
  light.position.set(3, 5, 4);
  light.castShadow = true;
  scene.add(light);

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(4, 0.15, 4),
    material('#354353')
  );
  floor.position.y = -0.12;
  floor.receiveShadow = true;
  scene.add(floor);

  let current = null;

  function resize() {
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  }

  function set(id) {
    if (current) scene.remove(current);
    current = makeCharacter(id);
    scene.add(current);
  }

  function render() {
    if (!container.isConnected) return;
    if (current) current.rotation.y += 0.006;
    renderer.render(scene, camera);
    requestAnimationFrame(render);
  }

  set(CHARACTERS[0].id);
  resize();
  render();

  window.addEventListener('resize', resize);

  return {
    set,
    dispose() {
      window.removeEventListener('resize', resize);
      renderer.dispose();
      container.innerHTML = '';
    }
  };
}
