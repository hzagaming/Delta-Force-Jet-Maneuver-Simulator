import * as THREE from 'three';

function makeMaterials() {
  return {
    concrete: new THREE.MeshStandardMaterial({ color: 0x777770, roughness: 0.92, metalness: 0.04 }),
    sandbag: new THREE.MeshStandardMaterial({ color: 0x8c7f62, roughness: 0.98 }),
    chassis: new THREE.MeshStandardMaterial({ color: 0x3b4636, roughness: 0.8, metalness: 0.25 }),
    tube: new THREE.MeshStandardMaterial({ color: 0x4e5a45, roughness: 0.62, metalness: 0.45 }),
    tubeBand: new THREE.MeshStandardMaterial({ color: 0xb4482f, roughness: 0.6, metalness: 0.2, emissive: 0x2a0a04 }),
    metal: new THREE.MeshStandardMaterial({
      color: 0xb9bdc0, roughness: 0.34, metalness: 0.8, envMapIntensity: 1.25, side: THREE.DoubleSide,
    }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x363a3e, roughness: 0.6, metalness: 0.7 }),
    tower: new THREE.MeshStandardMaterial({ color: 0x62645f, roughness: 0.9, metalness: 0.08 }),
    wreck: new THREE.MeshStandardMaterial({ color: 0x1f1e1c, roughness: 0.95, metalness: 0.2 }),
    beacon: new THREE.MeshBasicMaterial({ color: 0xff3c30, toneMapped: false }),
    window: new THREE.MeshStandardMaterial({ color: 0x1a323f, roughness: 0.22, metalness: 0.6 }),
  };
}

function makeDish(radius, material, { tilt = 0.8 } = {}) {
  const group = new THREE.Group();
  const dishGeo = new THREE.SphereGeometry(radius, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const dish = new THREE.Mesh(dishGeo, material);
  dish.castShadow = true;
  group.add(dish);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.035, 6, 30), material);
  rim.rotation.x = Math.PI / 2;
  group.add(rim);
  const feed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, radius * 0.75, 6),
    material,
  );
  feed.position.y = radius * 0.38;
  group.add(feed);
  const feedTip = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.08, 8, 6), material);
  feedTip.position.y = radius * 0.76;
  group.add(feedTip);
  group.rotation.x = tilt;
  return group;
}

function makeBeacon(mats) {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 4.6, 6), mats.darkMetal);
  pole.position.y = 2.3;
  group.add(pole);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), mats.beacon);
  lamp.position.y = 4.8;
  group.add(lamp);
  group.userData.lamp = lamp;
  return group;
}

export function createSAMModel() {
  const mats = makeMaterials();
  const group = new THREE.Group();
  group.name = 'sam-site';

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(26, 29, 1.5, 28), mats.concrete);
  pad.position.y = 0.75;
  pad.receiveShadow = true;
  group.add(pad);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(23.5, 2.2, 7, 28), mats.sandbag);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.8;
  ring.castShadow = true;
  group.add(ring);

  // Launcher vehicle
  const launcher = new THREE.Group();
  launcher.position.set(2, 1.5, 0);
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(13, 3.0, 5.6), mats.chassis);
  chassis.position.y = 3.1;
  chassis.castShadow = true;
  launcher.add(chassis);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.7, 5.0), mats.chassis);
  cab.position.set(-5.6, 4.4, 0);
  cab.castShadow = true;
  launcher.add(cab);
  const cabWindow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 3.6), mats.window);
  cabWindow.position.set(-7.72, 4.8, 0);
  launcher.add(cabWindow);
  for (const sx of [-4.2, 0, 4.2]) {
    for (const sz of [-2.9, 2.9]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.7, 14), mats.wreck);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(sx, 1.2, sz);
      wheel.castShadow = true;
      launcher.add(wheel);
    }
  }

  const tubes = new THREE.Group();
  tubes.position.set(-0.6, 6.8, 0);
  tubes.rotation.x = -0.85;
  for (let ix = 0; ix < 2; ix++) {
    for (let iy = 0; iy < 2; iy++) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 9.5, 12), mats.tube);
      tube.position.set((ix - 0.5) * 1.5, (iy - 0.5) * 1.5, 0);
      tube.castShadow = true;
      tubes.add(tube);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.5, 12), mats.tubeBand);
      band.position.set((ix - 0.5) * 1.5, (iy - 0.5) * 1.5, 3.95);
      tubes.add(band);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.3, 12), mats.tubeBand);
      cap.position.set((ix - 0.5) * 1.5, (iy - 0.5) * 1.5, -5.4);
      cap.rotation.x = Math.PI;
      tubes.add(cap);
    }
  }
  launcher.add(tubes);
  group.add(launcher);

  // Search radar on a mast
  const radarPivot = new THREE.Group();
  radarPivot.position.set(-7, 7.3, 2.5);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 3.8, 8), mats.darkMetal);
  mast.position.y = 1.9;
  radarPivot.add(mast);
  const smallDish = makeDish(2.7, mats.metal, { tilt: 0.9 });
  smallDish.position.y = 4.1;
  radarPivot.add(smallDish);
  group.add(radarPivot);

  const beacon = makeBeacon(mats);
  beacon.position.set(5, 1.5, 4.5);
  group.add(beacon);

  // Wreck silhouette, hidden until destroyed
  const wreck = new THREE.Group();
  const wreckBody = new THREE.Mesh(new THREE.BoxGeometry(15, 2.6, 6.2), mats.wreck);
  wreckBody.position.y = 2.4;
  wreckBody.rotation.z = 0.12;
  wreck.add(wreckBody);
  for (let i = 0; i < 3; i++) {
    const bent = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 6.5, 8), mats.wreck);
    bent.rotation.set(-0.4 + i * 0.5, 0.2 * i, 0.35);
    bent.position.set(-3 + i * 2.5, 4.7, 0.8);
    wreck.add(bent);
  }
  wreck.visible = false;
  group.add(wreck);

  const fragile = [launcher, radarPivot, beacon];
  return {
    group,
    beacon,
    radarPivot,
    launcher,
    tubes,
    wreck,
    fragile,
    setDestroyed(destroyed) {
      for (const part of fragile) part.visible = !destroyed;
      wreck.visible = destroyed;
    },
    update(time) {
      if (radarPivot.visible) radarPivot.rotation.y = time * 0.55;
      if (beacon.visible) {
        const lamp = beacon.userData.lamp;
        lamp.scale.setScalar(1 + 0.35 * Math.max(0, Math.sin(time * 3.2)));
      }
    },
  };
}

export function createRadarStation() {
  const mats = makeMaterials();
  const group = new THREE.Group();
  group.name = 'radar-station';

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(34, 38, 1.6, 24), mats.concrete);
  pad.position.y = 0.8;
  pad.receiveShadow = true;
  group.add(pad);

  const building = new THREE.Mesh(new THREE.BoxGeometry(36, 11, 26), mats.tower);
  building.position.set(-10, 7.1, 0);
  building.castShadow = true;
  building.receiveShadow = true;
  group.add(building);
  const windows = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2, 16), mats.window);
  windows.position.set(8.06, 8.2, 0);
  group.add(windows);
  const roofUnit = new THREE.Mesh(new THREE.BoxGeometry(12, 5, 12), mats.chassis);
  roofUnit.position.set(-16, 15.6, 7);
  roofUnit.castShadow = true;
  group.add(roofUnit);

  const tower = new THREE.Mesh(new THREE.BoxGeometry(12, 22, 12), mats.tower);
  tower.position.set(4, 12.6, -2);
  tower.castShadow = true;
  group.add(tower);
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(1.2, 20, 1.2), mats.darkMetal);
    strut.position.set(4 + side * 5.5, 33, -2);
    strut.rotation.z = side * -0.15;
    group.add(strut);
  }

  const dishPivot = new THREE.Group();
  dishPivot.position.set(4, 31, -2);
  const dish = makeDish(14.5, mats.metal, { tilt: 0.72 });
  dish.position.y = 3.5;
  dishPivot.add(dish);
  const yoke = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 5.5, 10), mats.darkMetal);
  yoke.position.y = 0.5;
  dishPivot.add(yoke);
  group.add(dishPivot);

  const beacon = makeBeacon(mats);
  beacon.position.set(4, 35, 3);
  group.add(beacon);

  const wreck = new THREE.Group();
  const wreckBuilding = new THREE.Mesh(new THREE.BoxGeometry(34, 5, 24), mats.wreck);
  wreckBuilding.position.set(-10, 3.4, 0);
  wreckBuilding.rotation.z = 0.04;
  wreck.add(wreckBuilding);
  const fallenDish = makeDish(10, mats.wreck, { tilt: 1.25 });
  fallenDish.position.set(10, 2.5, 6);
  fallenDish.rotation.z = 0.5;
  wreck.add(fallenDish);
  wreck.visible = false;
  group.add(wreck);

  const fragile = [building, windows, roofUnit, tower, dishPivot, beacon, ...group.children.filter((c) => c.geometry?.parameters?.height === 20)];
  return {
    group,
    beacon,
    dishPivot,
    wreck,
    fragile,
    setDestroyed(destroyed) {
      for (const part of fragile) part.visible = !destroyed;
      wreck.visible = destroyed;
      group.children.forEach((child) => {
        if (child !== pad && child !== wreck) child.visible = !destroyed;
      });
      pad.visible = true;
    },
    update(time) {
      if (dishPivot.visible) dishPivot.rotation.y = time * 0.2;
      if (beacon.visible) {
        const lamp = beacon.userData.lamp;
        lamp.scale.setScalar(1 + 0.35 * Math.max(0, Math.sin(time * 3.2 + 1)));
      }
    },
  };
}
