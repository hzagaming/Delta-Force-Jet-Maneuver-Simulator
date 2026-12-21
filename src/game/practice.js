import * as THREE from 'three';

const TARGET_WHITE = 0xf4f4f2;
const TARGET_ORANGE = 0xff9a3c;
const TARGET_DARK = 0x22272d;

function basic(color, options = {}) {
  return new THREE.MeshBasicMaterial({ color, toneMapped: false, ...options });
}

export function createPracticeDrone() {
  const group = new THREE.Group();
  group.name = 'practice-drone';
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x5b636d, metalness: 0.45, roughness: 0.5 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x20252b, metalness: 0.35, roughness: 0.65 });
  const whiteMat = basic(TARGET_WHITE);
  const orangeMat = basic(TARGET_ORANGE);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.66, 5.4, 12), bodyMat);
  body.rotation.x = Math.PI / 2;
  group.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.5, 12), bodyMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -3.35;
  group.add(nose);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.14, 2.1), darkMat);
  wing.position.z = 0.4;
  group.add(wing);
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 2.2), orangeMat);
    tip.position.set(side * 4.6, 0, 0.4);
    group.add(tip);
  }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 1.7), darkMat);
  tail.position.z = 2.4;
  group.add(tail);
  const tailPlane = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 1.1), darkMat);
  tailPlane.position.z = 2.5;
  group.add(tailPlane);

  const halo = new THREE.Group();
  const ringXY = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.22, 8, 40), whiteMat);
  const ringYZ = new THREE.Mesh(new THREE.TorusGeometry(6.6, 0.16, 6, 36), orangeMat);
  ringYZ.rotation.y = Math.PI / 2;
  const ringXZ = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.14, 6, 32), whiteMat);
  ringXZ.rotation.x = Math.PI / 2;
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.65, 1), orangeMat);
  halo.add(ringXY, ringYZ, ringXZ, core);
  group.add(halo);
  group.userData.halo = halo;

  return group;
}

export function createPracticeGroundTarget() {
  const group = new THREE.Group();
  group.name = 'practice-ground-target';
  const darkMat = basic(TARGET_DARK, { side: THREE.DoubleSide });
  const whiteMat = basic(TARGET_WHITE, { side: THREE.DoubleSide });
  const orangeMat = basic(TARGET_ORANGE, { side: THREE.DoubleSide });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3a4149, metalness: 0.55, roughness: 0.48 });

  const layers = [
    [13, darkMat, 0],
    [11.6, whiteMat, 0.04],
    [9.0, darkMat, 0.08],
    [6.4, whiteMat, 0.12],
    [3.8, orangeMat, 0.16],
    [1.6, darkMat, 0.20],
  ];
  for (const [radius, material, z] of layers) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 48), material);
    disc.position.z = z;
    group.add(disc);
  }
  const barW = new THREE.Mesh(new THREE.BoxGeometry(20, 0.42, 0.28), darkMat);
  barW.position.z = 0.3;
  const barH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 20, 0.28), darkMat);
  barH.position.z = 0.3;
  group.add(barW, barH);

  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 16, 8), metalMat);
    post.position.set(side * 6.8, -8, -0.5);
    group.add(post);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.28, 13.5, 0.28), metalMat);
    brace.position.set(side * 4.2, -6.8, -1.7);
    brace.rotation.z = side * 0.55;
    group.add(brace);
  }
  const base = new THREE.Mesh(new THREE.BoxGeometry(18, 0.35, 4.2), metalMat);
  base.position.set(0, -16, -0.9);
  group.add(base);

  return group;
}
