import * as THREE from 'three';

function box(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshLambertMaterial({ color })
  );
  m.position.set(x, y, z);
  return m;
}

function wallCollider(x, z, w, d) {
  return {
    minX: x - w / 2,
    maxX: x + w / 2,
    minZ: z - d / 2,
    maxZ: z + d / 2,
  };
}

export function buildOldDistrict(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const colliders = [];
  const interacts = [];

  // ground
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 48),
    new THREE.MeshLambertMaterial({ color: 0x1a1e24 })
  );
  ground.rotation.x = -Math.PI / 2;
  root.add(ground);

  // alley walls
  const walls = [
    [0, 0, 18, 1, 3.2, 36, 0x2c3038],
    [0, 0, -18, 1, 3.2, 36, 0x2c3038],
    [-10, 0, 0, 20, 3.2, 1, 0x252830],
    [10, 0, -8, 20, 3.2, 1, 0x252830],
    [6, 0, 12, 8, 3.2, 1, 0x32363e],
  ];
  for (const [x, , z, w, h, d, c] of walls) {
    root.add(box(w, h, d, c, x, h / 2, z));
    colliders.push(wallCollider(x, z, w, d));
  }

  // neon strip
  const neon = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 1.6, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xc41e3a })
  );
  neon.position.set(-7.2, 2.2, 4);
  root.add(neon);
  const neonL = new THREE.PointLight(0xc41e3a, 1.2, 10);
  neonL.position.set(-7.2, 2.2, 4);
  root.add(neonL);

  // props: crates
  [[-4, 3], [3, -2], [5, 6], [-6, -5]].forEach(([x, z], i) => {
    root.add(box(1.1, 0.9, 1.1, 0x4a3a28, x, 0.45, z));
    colliders.push(wallCollider(x, z, 1.1, 1.1));
  });

  function addNpc(id, name, color, x, z, r = 1.8) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.28, 0.85, 3, 6),
      new THREE.MeshLambertMaterial({ color })
    );
    body.position.y = 0.95;
    g.add(body);
    g.position.set(x, 0, z);
    root.add(g);
    interacts.push({ type: 'npc', id, name, pos: g.position, r });
    return g;
  }

  addNpc('shenmo', '沈陌', 0x3a2a2a, -5.5, 2.5);
  addNpc('agui', '阿鬼', 0x2a3a2a, 4.2, -4.5);

  // clue paper
  const paper = box(0.5, 0.02, 0.35, 0xc9a227, -2.5, 0.12, -6.5);
  root.add(paper);
  interacts.push({ type: 'clue', id: 'debt_note', name: '催债通知残页', pos: paper.position, r: 1.6 });

  // gamble door
  const door = box(1.4, 2.4, 0.15, 0x1a1010, 8.2, 1.2, 2);
  root.add(door);
  const doorLight = new THREE.PointLight(0x886622, 0.9, 8);
  doorLight.position.set(8.2, 2.4, 2.4);
  root.add(doorLight);
  interacts.push({ type: 'door', id: 'bar_door', name: '地下酒吧入口', pos: door.position, r: 2.0 });

  // street lamp bulbs (no extra point lights — keep perf)
  [[-8, 8], [7, -10], [0, 14]].forEach(([x, z]) => {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xffcc88 })
    );
    bulb.position.set(x, 2.8, z);
    root.add(bulb);
  });

  return {
    root,
    colliders,
    interacts,
    dispose() {
      scene.remove(root);
    },
  };
}
