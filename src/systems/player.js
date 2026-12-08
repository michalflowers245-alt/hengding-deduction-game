import * as THREE from 'three';

const SPEED = 5.2;
const RADIUS = 0.35;

export function createPlayer(camera, getColliders) {
  const pivot = new THREE.Object3D();
  const yaw = new THREE.Object3D();
  const pitch = new THREE.Object3D();
  pivot.add(yaw);
  yaw.add(pitch);
  pitch.add(camera);
  camera.position.set(0, 1.55, 3.2);
  camera.lookAt(0, 1.2, 0);

  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.28, 0.9, 4, 8),
    new THREE.MeshLambertMaterial({ color: 0x2a3540 })
  );
  body.position.y = 0.95;
  pivot.add(body);

  let mx = 0;
  let my = 0;
  let locked = false;

  const onMove = (e) => {
    if (!locked) return;
    mx += e.movementX * 0.0022;
    my += e.movementY * 0.0022;
    my = Math.max(-0.45, Math.min(0.55, my));
  };
  document.addEventListener('mousemove', onMove);

  return {
    pivot,
    body,
    canvas: null,
    setCanvas(el) {
      this.canvas = el;
    },
    lock() {
      return (this.canvas || document.body).requestPointerLock?.();
    },
    setLocked(v) {
      locked = v;
    },
    isLocked: () => locked,
    setPos(x, z) {
      pivot.position.set(x, 0, z);
    },
    getPos() {
      return { x: pivot.position.x, z: pivot.position.z };
    },
    update(dt, input, blocked) {
      if (blocked) return;
      yaw.rotation.y -= mx;
      pitch.rotation.x = -my;
      mx = 0;

      const { x, z } = input.axis();
      if (!x && !z) return;
      const len = Math.hypot(x, z) || 1;
      const fx = -Math.sin(yaw.rotation.y);
      const fz = -Math.cos(yaw.rotation.y);
      const rx = Math.cos(yaw.rotation.y);
      const rz = -Math.sin(yaw.rotation.y);
      const dx = ((fx * -z + rx * x) / len) * SPEED * dt;
      const dz = ((fz * -z + rz * x) / len) * SPEED * dt;
      const nx = pivot.position.x + dx;
      const nz = pivot.position.z + dz;
      const colliders = getColliders();
      if (!hit(nx, pivot.position.z, colliders)) pivot.position.x = nx;
      if (!hit(pivot.position.x, nz, colliders)) pivot.position.z = nz;
    },
  };
}

function hit(x, z, boxes) {
  for (const b of boxes) {
    if (x > b.minX - RADIUS && x < b.maxX + RADIUS && z > b.minZ - RADIUS && z < b.maxZ + RADIUS) return true;
  }
  return false;
}
