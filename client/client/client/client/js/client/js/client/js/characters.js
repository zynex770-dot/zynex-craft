
import * as THREE from 'three';

export const CHARACTERS = [
  'Steve', 'Alex', 'Dream', 'Noob',
  'Ninja', 'Robot', 'King'
];

const COLORS = {
  Steve: {
    skin: 0xc58b62, shirt: 0x2874c7,
    pants: 0x263b79, hair: 0x49301f
  },
  Alex: {
    skin: 0xe5ad83, shirt: 0xd97835,
    pants: 0x347b42, hair: 0xc98235
  },
  Dream: {
    skin: 0xe5b28e, shirt: 0x20b878,
    pants: 0x202b35, hair: 0x49352c
  },
  Noob: {
    skin: 0xffd34d, shirt: 0x38a5ed,
    pants: 0x35b65b, hair: 0xffd34d
  },
  Ninja: {
    skin: 0xd9a17e, shirt: 0x20232c,
    pants: 0x171a22, hair: 0x111111
  },
  Robot: {
    skin: 0x9ba9bb, shirt: 0x68798c,
    pants: 0x465366, hair: 0x9ba9bb
  },
  King: {
    skin: 0xe5b28e, shirt: 0x7136ad,
    pants: 0x263047, hair: 0x49301f
  }
};

function material(color, metalness = 0) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.75,
    metalness
  });
}

function block(group, name, size, position, color) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    material(color)
  );

  mesh.name = name;
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

export function makeCharacter(name = 'Steve') {
  const type = COLORS[name] ? name : 'Steve';
  const c = COLORS[type];

  const root = new THREE.Group();
  root.name = type;

  const body = new THREE.Group();
  body.position.y = 0.9;
  root.add(body);

  block(body, 'torso', [0.65, 0.75, 0.34],
    [0, 0.05, 0], c.shirt);

  block(body, 'head', [0.52, 0.52, 0.52],
    [0, 0.68, 0], c.skin);

  block(body, 'hair', [0.54, 0.15, 0.54],
    [0, 0.98, 0], c.hair);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.43, 0.35, 0);
  body.add(leftArm);

  block(leftArm, 'leftArm', [0.23, 0.7, 0.25],
    [0, -0.25, 0], c.shirt);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.43, 0.35, 0);
  body.add(rightArm);

  block(rightArm, 'rightArm', [0.23, 0.7, 0.25],
    [0, -0.25, 0], c.shirt);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.55, 0);
  body.add(leftLeg);

  block(leftLeg, 'leftLeg', [0.27, 0.65, 0.3],
    [0, -0.3, 0], c.pants);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.18, 0.55, 0);
  body.add(rightLeg);

  block(rightLeg, 'rightLeg', [0.27, 0.65, 0.3],
    [0, -0.3, 0], c.pants);

  if (type === 'Dream') {
    block(body, 'hood', [0.6, 0.25, 0.42],
      [0, 0.48, -0.12], 0x16a66b);
  }

  if (type === 'Ninja') {
    block(body, 'mask', [0.54, 0.2, 0.55],
      [0, 0.55, 0.02], 0x171717);

    block(body, 'headband', [0.56, 0.1, 0.56],
      [0, 0.85, 0], 0xb91c1c);
  }

  if (type === 'Robot') {
    block(body, 'eyeLeft', [0.12, 0.08, 0.04],
      [-0.13, 0.7, 0.27], 0xff3030);

    block(body, 'eyeRight', [0.12, 0.08, 0.04],
      [0.13, 0.7, 0.27], 0xff3030);
  }

  if (type === 'King') {
    block(body, 'crownBase', [0.56, 0.12, 0.56],
      [0, 1.0, 0], 0xffc928);

    block(body, 'crownTop', [0.38, 0.2, 0.38],
      [0, 1.14, 0], 0xffd84a);

    block(body, 'cape', [0.58, 0.65, 0.12],
      [0, 0.05, -0.25], 0x8e35bd);
  }

  if (type === 'Noob') {
    block(body, 'smile', [0.2, 0.04, 0.03],
      [0, 0.55, 0.27], 0x222222);
  }

  root.userData.parts = {
    body, leftArm, rightArm, leftLeg, rightLeg
  };

  root.userData.characterName = type;

  return root;
}

export function animateCharacter(character, time = 0, moving = true) {
  if (!character?.userData?.parts) return;

  const p = character.userData.parts;
  const swing = moving ? Math.sin(time * 9) * 0.55 : 0;

  p.leftArm.rotation.x = swing;
  p.rightArm.rotation.x = -swing;
  p.leftLeg.rotation.x = -swing;
  p.rightLeg.rotation.x = swing;
}

export function createPreview(container, name = 'Steve') {
  if (!container) return null;

  container.innerHTML = '';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x202838);

  const camera = new THREE.PerspectiveCamera(
    35, 1, 0.1, 100
  );

  camera.position.set(2.8, 2.2, 4);
  camera.lookAt(0, 1.2, 0);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false
  });

  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(
    container.clientWidth || 300,
    container.clientHeight || 180
  );

  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x526078, 2));

  const light = new THREE.DirectionalLight(0xffffff, 2);
  light.position.set(3, 5, 4);
  light.castShadow = true;
  scene.add(light);

  const character = makeCharacter(name);
  scene.add(character);

  let frame;
  let active = true;
  const clock = new THREE.Clock();

  function render() {
    if (!active) return;

    const t = clock.getElapsedTime();
    character.rotation.y = Math.sin(t * 0.6) * 0.25;
    animateCharacter(character, t, true);
    renderer.render(scene, camera);

    frame = requestAnimationFrame(render);
  }

  render();

  return {
    set(newName) {
      scene.remove(character);

      const next = makeCharacter(newName);
      character.children.forEach(child => {
        next.add(child.clone());
      });
    },

    stop() {
      active = false;
      cancelAnimationFrame(frame);
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
