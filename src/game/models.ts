import * as THREE from 'three';
import { ProceduralTextures } from './textures';
import { ObstacleType, PowerUpType, LANE_WIDTH } from './types';

export interface RiderRig {
  root: THREE.Group;
  bikeGroup: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  bodyGroup: THREE.Group;
  bottlePivot: THREE.Group;
  bottleLiquid: THREE.Mesh;
  bottleMouthRef: THREE.Object3D;
  shieldMesh: THREE.Mesh;
  brakeLightMat: THREE.MeshStandardMaterial;
  shadowMesh: THREE.Mesh;
  capGroup: THREE.Group;
}

export function createHeroRider(tex: ProceduralTextures): RiderRig {
  const root = new THREE.Group();
  const bikeGroup = new THREE.Group();
  root.add(bikeGroup);

  // Soft ground shadow directly under the bike
  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 4.1),
    new THREE.MeshBasicMaterial({
      map: tex.shadowBlob,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.03;
  root.add(shadowMesh);

  // Materials matching the reference sprite exactly
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x202221, roughness: 0.85, metalness: 0.1 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd0d4d2, roughness: 0.25, metalness: 0.85 });
  const greenPaint = new THREE.MeshStandardMaterial({ color: 0x459f24, roughness: 0.3, metalness: 0.25 });
  const jacketGreen = new THREE.MeshStandardMaterial({ color: 0x358222, roughness: 0.72, metalness: 0.05 });
  const jacketDark = new THREE.MeshStandardMaterial({ color: 0x173322, roughness: 0.8 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x2a4e72, roughness: 0.86 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x6f4320, roughness: 0.68 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc98a5b, roughness: 0.65 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6e8e4, roughness: 0.18, metalness: 0.92 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1b1d1c, roughness: 0.82 });
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xcc2020,
    emissive: 0x991212,
    emissiveIntensity: 0.6,
    roughness: 0.3,
  });

  const makeWheel = () => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 10, 22), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    wg.add(tire);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 8, 18), rimMat);
    rim.rotation.y = Math.PI / 2;
    wg.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.18, 10), chromeMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(hub);
    for (let i = 0; i < 6; i++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 5), rimMat);
      spoke.rotation.x = (i * Math.PI) / 6;
      wg.add(spoke);
    }
    return wg;
  };

  const rearWheel = makeWheel();
  rearWheel.position.set(0, 0.48, 0.88);
  bikeGroup.add(rearWheel);

  const frontWheel = makeWheel();
  frontWheel.position.set(0, 0.48, -0.96);
  bikeGroup.add(frontWheel);

  // Mudguards
  const rearFender = new THREE.Mesh(
    new THREE.TorusGeometry(0.49, 0.085, 8, 14, Math.PI * 0.72),
    greenPaint
  );
  rearFender.rotation.set(0, Math.PI / 2, Math.PI * 0.18);
  rearFender.position.set(0, 0.5, 0.88);
  bikeGroup.add(rearFender);

  const frontFender = new THREE.Mesh(
    new THREE.TorusGeometry(0.49, 0.08, 8, 14, Math.PI * 0.65),
    greenPaint
  );
  frontFender.rotation.set(0, Math.PI / 2, Math.PI * 0.25);
  frontFender.position.set(0, 0.5, -0.96);
  bikeGroup.add(frontFender);

  // Engine block & chrome exhaust
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.62), new THREE.MeshStandardMaterial({ color: 0x5c6260, metalness: 0.75, roughness: 0.35 }));
  engine.position.set(0, 0.62, 0.05);
  engine.castShadow = true;
  bikeGroup.add(engine);

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 1.18, 10), chromeMat);
  exhaust.rotation.x = Math.PI / 2 + 0.08;
  exhaust.position.set(0.28, 0.46, 0.74);
  exhaust.castShadow = true;
  bikeGroup.add(exhaust);

  // Frame, fuel tank, seat
  const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.48, 8, 14), greenPaint);
  tank.rotation.x = Math.PI / 2;
  tank.scale.set(1.12, 1, 0.88);
  tank.position.set(0, 1.05, -0.26);
  tank.castShadow = true;
  bikeGroup.add(tank);

  // Cream stripe on tank
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.08, 0.52), new THREE.MeshStandardMaterial({ color: 0xf3f6ee, roughness: 0.4 }));
  stripe.position.set(0, 1.07, -0.28);
  bikeGroup.add(stripe);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.92), seatMat);
  seat.position.set(0, 0.96, 0.44);
  seat.castShadow = true;
  bikeGroup.add(seat);

  // Rear shock absorbers
  [-0.23, 0.23].forEach((sx) => {
    const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.52, 8), chromeMat);
    shock.rotation.x = -0.3;
    shock.position.set(sx, 0.72, 0.8);
    bikeGroup.add(shock);
  });

  // Front forks & handlebars
  [-0.18, 0.18].forEach((fx) => {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.88, 8), chromeMat);
    fork.rotation.x = 0.28;
    fork.position.set(fx, 0.84, -0.82);
    bikeGroup.add(fork);
  });

  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.02, 8), chromeMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 1.32, -0.68);
  bikeGroup.add(handlebar);

  // Side mirrors
  [-0.48, 0.48].forEach((mx) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 6), chromeMat);
    stem.rotation.z = mx < 0 ? 0.35 : -0.35;
    stem.position.set(mx, 1.44, -0.68);
    bikeGroup.add(stem);
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), seatMat);
    mirror.scale.set(1.2, 0.85, 0.35);
    mirror.position.set(mx * 1.12, 1.56, -0.66);
    bikeGroup.add(mirror);
  });

  // Headlight glow ahead
  const headlight = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.12, 14),
    new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd27a, emissiveIntensity: 1.5 })
  );
  headlight.rotation.x = Math.PI / 2;
  headlight.position.set(0, 1.18, -0.92);
  bikeGroup.add(headlight);

  // Brake tail-light clearly visible from chase camera
  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.08), brakeLightMat);
  tailLight.position.set(0, 0.92, 1.24);
  bikeGroup.add(tailLight);

  // License plate
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.15, 0.025),
    new THREE.MeshStandardMaterial({ color: 0xf0ece0, roughness: 0.5 })
  );
  plate.position.set(0, 0.72, 1.28);
  bikeGroup.add(plate);

  // Red Zulfaya Delivery Box on rear rack (prominently faces the camera!)
  const boxSideMat = new THREE.MeshStandardMaterial({ map: tex.deliveryBox, roughness: 0.42, metalness: 0.08 });
  const boxSolidMat = new THREE.MeshStandardMaterial({ color: 0xa6151c, roughness: 0.45 });
  const deliveryBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.68, 0.68),
    [boxSideMat, boxSideMat, boxSolidMat, boxSolidMat, boxSideMat, boxSideMat]
  );
  deliveryBox.position.set(0, 1.32, 0.94);
  deliveryBox.castShadow = true;
  deliveryBox.receiveShadow = true;
  bikeGroup.add(deliveryBox);

  // Delivery box lid seam
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.08, 0.72), new THREE.MeshStandardMaterial({ color: 0xd0242c, roughness: 0.35 }));
  lid.position.set(0, 1.66, 0.94);
  bikeGroup.add(lid);

  // --- RIDER BODY ---
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 1.0, 0.18);
  bikeGroup.add(bodyGroup);

  // Pelvis / jeans hips
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.36), jeansMat);
  hips.position.set(0, 0.14, 0.1);
  bodyGroup.add(hips);

  // Legs + brown boots hugging tank
  [-0.25, 0.25].forEach((lx) => {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.34, 6, 10), jeansMat);
    thigh.rotation.x = 1.15;
    thigh.position.set(lx, 0.16, -0.14);
    thigh.castShadow = true;
    bodyGroup.add(thigh);

    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.32, 6, 10), jeansMat);
    calf.rotation.x = -0.25;
    calf.position.set(lx * 1.08, -0.16, -0.24);
    calf.castShadow = true;
    bodyGroup.add(calf);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.3), bootMat);
    boot.position.set(lx * 1.08, -0.37, -0.26);
    boot.castShadow = true;
    bodyGroup.add(boot);
  });

  // Torso (green Zulfaya jacket + backpack straps)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.42, 8, 14), jacketGreen);
  torso.scale.set(1.06, 1, 0.78);
  torso.rotation.x = 0.22;
  torso.position.set(0, 0.56, 0.04);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Jacket hood & collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.06, 8, 14), jacketDark);
  collar.rotation.x = Math.PI / 2 - 0.18;
  collar.position.set(0, 0.9, -0.02);
  bodyGroup.add(collar);

  // Backpack straps visible on back
  [-0.14, 0.14].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.58, 0.06), jacketDark);
    strap.rotation.x = 0.22;
    strap.position.set(sx, 0.6, 0.26);
    bodyGroup.add(strap);
  });

  // Helmet (matching bright emerald green with leaf decal & visor)
  const helmetMat = new THREE.MeshStandardMaterial({
    map: tex.helmetLeaf,
    roughness: 0.22,
    metalness: 0.18,
  });
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.285, 20, 16), helmetMat);
  helmet.position.set(0, 1.18, -0.04);
  helmet.rotation.y = -Math.PI / 2; // UV center leaf faces straight back toward camera (+Z)!
  helmet.castShadow = true;
  bodyGroup.add(helmet);

  const helmetTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.26, 0.032, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0x173322, roughness: 0.6 })
  );
  helmetTrim.rotation.x = Math.PI / 2 - 0.1;
  helmetTrim.position.set(0, 1.04, -0.02);
  bodyGroup.add(helmetTrim);

  // Subtle neck skin
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.16, 10), skinMat);
  neck.position.set(0, 0.94, -0.02);
  bodyGroup.add(neck);

  // Left arm gripping handlebar
  const leftUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.3, 6, 10), jacketGreen);
  leftUpper.position.set(-0.34, 0.68, -0.18);
  leftUpper.rotation.set(0.75, 0, -0.25);
  leftUpper.castShadow = true;
  bodyGroup.add(leftUpper);

  const leftFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 6, 10), jacketGreen);
  leftFore.position.set(-0.38, 0.48, -0.52);
  leftFore.rotation.set(1.22, 0, 0.1);
  bodyGroup.add(leftFore);

  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), skinMat);
  leftHand.position.set(-0.4, 0.36, -0.78);
  bodyGroup.add(leftHand);

  // RIGHT ARM RAISED HIGH HOLDING THE OPEN RED OIL BOTTLE!
  // Continuous sleeve from shoulder -> elbow sphere -> forearm -> hand
  const rightUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.34, 6, 10), jacketGreen);
  rightUpper.position.set(0.41, 0.9, -0.05);
  rightUpper.rotation.set(0.12, 0, -0.74);
  rightUpper.castShadow = true;
  bodyGroup.add(rightUpper);

  const rightElbow = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), jacketGreen);
  rightElbow.position.set(0.6, 1.07, -0.07);
  bodyGroup.add(rightElbow);

  const rightFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.38, 6, 10), jacketGreen);
  rightFore.position.set(0.68, 1.3, -0.08);
  rightFore.rotation.set(0.04, 0, -0.26);
  rightFore.castShadow = true;
  bodyGroup.add(rightFore);

  // Bottle pivot sits at the rider's raised right hand so tilting feels organic & physical!
  const bottlePivot = new THREE.Group();
  bottlePivot.position.set(0.75, 1.56, -0.08);
  bodyGroup.add(bottlePivot);

  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), skinMat);
  rightHand.position.set(-0.04, 0.0, 0.0);
  bottlePivot.add(rightHand);

  // Raised hero clear glass bottle — crisp specular glass without WebGL transmission blur
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.24,
    roughness: 0.08,
    metalness: 0.15,
    depthWrite: false,
  });

  const bottleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.205, 0.58, 18), glassMat);
  bottleBody.position.set(0, 0.25, 0);
  bottleBody.renderOrder = 3;
  bottlePivot.add(bottleBody);

  // Rounded glass shoulder
  const bottleShoulder = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    glassMat
  );
  bottleShoulder.scale.set(1, 0.65, 1);
  bottleShoulder.position.set(0, 0.54, 0);
  bottleShoulder.renderOrder = 3;
  bottlePivot.add(bottleShoulder);

  // OPEN glass neck mouth (NO cap during ride!)
  const bottleNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.1, 0.2, 14, 1, true), glassMat);
  bottleNeck.position.set(0, 0.71, 0);
  bottleNeck.renderOrder = 3;
  bottlePivot.add(bottleNeck);

  const neckRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.089, 0.018, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xf3f6ee, transparent: true, opacity: 0.92, roughness: 0.1 })
  );
  neckRim.rotation.x = Math.PI / 2;
  neckRim.position.set(0, 0.805, 0);
  bottlePivot.add(neckRim);

  // Vivid crimson-red oil inside bottle (dynamically scaled by remaining oilMl!)
  const oilMat = new THREE.MeshStandardMaterial({
    color: 0xe61822,
    emissive: 0x990b12,
    emissiveIntensity: 0.82,
    roughness: 0.14,
    metalness: 0.06,
  });
  const bottleLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.188, 0.54, 16), oilMat);
  bottleLiquid.position.set(0, 0.25, 0);
  bottleLiquid.renderOrder = 1;
  bottlePivot.add(bottleLiquid);

  // Cream Zulfaya 145ml wrap label around middle of bottle
  const labelMat = new THREE.MeshStandardMaterial({
    map: tex.bottleLabel,
    roughness: 0.52,
  });
  const labelCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.206, 0.208, 0.26, 18, 1, true), labelMat);
  labelCyl.position.set(0, 0.22, 0);
  labelCyl.rotation.y = Math.PI * 0.5;
  labelCyl.renderOrder = 2;
  bottlePivot.add(labelCyl);

  // Bright red mouth glow highlight so players clearly watch the open top
  const mouthOil = new THREE.Mesh(
    new THREE.CircleGeometry(0.072, 12),
    new THREE.MeshBasicMaterial({ color: 0x6b050b })
  );
  mouthOil.rotation.x = -Math.PI / 2;
  mouthOil.position.set(0, 0.77, 0);
  bottlePivot.add(mouthOil);

  // Reference object at exact tip of bottle mouth (where oil droplets spawn!)
  const bottleMouthRef = new THREE.Object3D();
  bottleMouthRef.position.set(0, 0.81, 0);
  bottlePivot.add(bottleMouthRef);

  // Cap group — HIDDEN until Stage 3 finish!
  const capGroup = new THREE.Group();
  capGroup.visible = false;
  const capMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.105, 0.108, 0.16, 16),
    new THREE.MeshStandardMaterial({ color: 0x173322, roughness: 0.35, metalness: 0.25 })
  );
  const capRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.106, 0.015, 6, 16),
    new THREE.MeshStandardMaterial({ color: 0xc8f04a, emissive: 0x659918, emissiveIntensity: 0.4 })
  );
  capRing.rotation.x = Math.PI / 2;
  capRing.position.y = -0.06;
  capGroup.add(capMesh, capRing);
  capGroup.position.set(0, 0.83, 0);
  bottlePivot.add(capGroup);

  // Soft golden aura halo behind raised bottle so it pops against any facade
  const bottleHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex.softGlow,
      color: 0xffd27a,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
  );
  bottleHalo.scale.set(1.5, 1.5, 1);
  bottleHalo.position.set(0, 0.38, -0.08);
  bottlePivot.add(bottleHalo);

  // Shield power-up energy bubble (hidden until active)
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 20, 16),
    new THREE.MeshBasicMaterial({
      color: 0xc8f04a,
      transparent: true,
      opacity: 0.24,
      wireframe: false,
      depthWrite: false,
    })
  );
  shieldMesh.position.set(0.18, 1.45, 0.1);
  shieldMesh.visible = false;
  const shieldRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.72, 0.055, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xc8f04a, transparent: true, opacity: 0.72 })
  );
  shieldRing.rotation.x = Math.PI / 2;
  shieldMesh.add(shieldRing);
  root.add(shieldMesh);

  return {
    root,
    bikeGroup,
    frontWheel,
    rearWheel,
    bodyGroup,
    bottlePivot,
    bottleLiquid,
    bottleMouthRef,
    shieldMesh,
    brakeLightMat,
    shadowMesh,
    capGroup,
  };
}

export interface ObstacleInstance {
  id: number;
  type: ObstacleType;
  mesh: THREE.Group;
  lane: number; // -1, 0, 1 (or 0 for full-width)
  occupiedLanes: number[]; // lanes blocked
  z: number;
  halfLength: number;
  hit: boolean;
  nearMissed: boolean;
  warned: boolean;
  speed: number; // moving vehicles/goat
  crossDir: number; // goat horizontal crossing direction
  crossX: number;
  animPhase: number;
  beacon?: THREE.Mesh;
}

export function createObstacleMesh(
  type: ObstacleType,
  tex: ProceduralTextures,
  rickshawArt: THREE.Texture,
  truckArt: THREE.Texture
): { mesh: THREE.Group; halfLength: number; beacon?: THREE.Mesh } {
  const g = new THREE.Group();

  if (type === 'speed_breaker') {
    const hump = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 8.9, 14, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ map: tex.speedBreaker, roughness: 0.72 })
    );
    // Axis along X (spanning full road), curved side pointing upward (+Y)
    hump.rotation.set(0, 0, Math.PI / 2);
    hump.scale.set(0.62, 1.0, 1.85);
    hump.position.y = -0.02;
    hump.receiveShadow = true;
    hump.castShadow = true;
    g.add(hump);
    return { mesh: g, halfLength: 0.85 };
  }

  if (type === 'pothole') {
    const hole = new THREE.Mesh(
      new THREE.PlaneGeometry(2.15, 2.2),
      new THREE.MeshBasicMaterial({ map: tex.pothole, transparent: true, depthWrite: false })
    );
    hole.rotation.x = -Math.PI / 2;
    hole.position.y = 0.035;
    g.add(hole);
    // Scattered broken bricks around edge
    const brickMat = new THREE.MeshStandardMaterial({ color: 0x9b4f34, roughness: 0.9 });
    [
      [-0.85, 0.72, 0.3],
      [0.82, -0.68, -0.4],
      [-0.78, -0.62, 0.7],
    ].forEach(([bx, bz, rot]) => {
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.16), brickMat);
      br.position.set(bx, 0.07, bz);
      br.rotation.y = rot;
      br.castShadow = true;
      g.add(br);
    });
    return { mesh: g, halfLength: 0.9 };
  }

  if (type === 'mud') {
    const slick = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 3.2),
      new THREE.MeshBasicMaterial({ map: tex.mud, transparent: true, depthWrite: false })
    );
    slick.rotation.x = -Math.PI / 2;
    slick.position.y = 0.032;
    g.add(slick);
    return { mesh: g, halfLength: 1.35 };
  }

  if (type === 'rain') {
    const puddle = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 16),
      new THREE.MeshBasicMaterial({
        map: tex.rainPuddle,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      })
    );
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.y = 0.025;
    g.add(puddle);
    return { mesh: g, halfLength: 7.5 };
  }

  if (type === 'goat') {
    const furMat = new THREE.MeshStandardMaterial({ color: 0xf1e6d2, roughness: 0.92 });
    const spotMat = new THREE.MeshStandardMaterial({ color: 0x7c5132, roughness: 0.9 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.6 });

    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.68, 8, 12), furMat);
    body.rotation.z = Math.PI / 2;
    body.position.set(0, 0.76, 0);
    body.castShadow = true;
    g.add(body);

    const patch = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), spotMat);
    patch.scale.set(1.3, 0.85, 0.9);
    patch.position.set(-0.1, 0.86, 0.08);
    g.add(patch);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.26), furMat);
    head.position.set(0.56, 1.06, 0);
    head.castShadow = true;
    g.add(head);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.36, 8), furMat);
    neck.rotation.z = -0.5;
    neck.position.set(0.4, 0.92, 0);
    g.add(neck);

    [-0.08, 0.08].forEach((hz) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.22, 6), hornMat);
      horn.rotation.z = 0.55;
      horn.position.set(0.5, 1.24, hz);
      g.add(horn);
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.04), spotMat);
      ear.rotation.x = hz < 0 ? -0.6 : 0.6;
      ear.position.set(0.48, 1.06, hz * 2.1);
      g.add(ear);
    });

    // Legs
    [
      [-0.32, -0.14],
      [-0.32, 0.14],
      [0.32, -0.14],
      [0.32, 0.14],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.042, 0.58, 6), furMat);
      leg.position.set(lx, 0.3, lz);
      leg.castShadow = true;
      g.add(leg);
    });

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.9),
      new THREE.MeshBasicMaterial({ map: tex.shadowBlob, transparent: true, depthWrite: false, opacity: 0.6 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    g.add(shadow);

    return { mesh: g, halfLength: 0.65 };
  }

  if (type === 'rickshaw') {
    const bodyGreen = new THREE.MeshStandardMaterial({ color: 0x166d36, roughness: 0.38, metalness: 0.18 });
    const canopyYellow = new THREE.MeshStandardMaterial({ color: 0x2a2d28, roughness: 0.78 });
    const backArtMat = new THREE.MeshStandardMaterial({ map: rickshawArt, roughness: 0.32, metalness: 0.12 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e201f, roughness: 0.85 });

    // Lower painted box with iconic "Masha Allah" / "RKW 786" rear art facing player!
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(1.68, 1.24, 2.2),
      [bodyGreen, bodyGreen, bodyGreen, bodyGreen, backArtMat, bodyGreen]
    );
    hull.position.set(0, 0.92, 0);
    hull.castShadow = true;
    hull.receiveShadow = true;
    g.add(hull);

    // Ornate roof canopy
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.68, 2.28), canopyYellow);
    canopy.position.set(0, 1.88, 0.02);
    canopy.castShadow = true;
    g.add(canopy);

    // Gold trim arch + festive tassels hanging off rear roofline
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.1, 2.34),
      new THREE.MeshStandardMaterial({ color: 0xf0ad24, roughness: 0.32, metalness: 0.55 })
    );
    trim.position.set(0, 1.56, 0.02);
    g.add(trim);

    const tasselColors = [0xd82028, 0xf3c623, 0x28a448, 0xf27622, 0x1ba39c];
    for (let i = 0; i < 9; i++) {
      const tassel = new THREE.Mesh(
        new THREE.ConeGeometry(0.06, 0.24, 6),
        new THREE.MeshStandardMaterial({ color: tasselColors[i % tasselColors.length], roughness: 0.7 })
      );
      tassel.rotation.x = Math.PI;
      tassel.position.set(-0.76 + i * 0.19, 1.44, 1.15);
      g.add(tassel);
    }

    // Rear bumper & spare wheel
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 14), tireMat);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0.55, 1.32, 1.14);
    g.add(spare);

    // Wheels
    [-0.78, 0.78].forEach((wx) => {
      const rw = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 12), tireMat);
      rw.rotation.z = Math.PI / 2;
      rw.position.set(wx, 0.32, 0.65);
      rw.castShadow = true;
      g.add(rw);
    });
    const fw = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 12), tireMat);
    fw.rotation.z = Math.PI / 2;
    fw.position.set(0, 0.3, -1.08);
    g.add(fw);

    // Brake/tail lights
    [-0.64, 0.64].forEach((lx) => {
      const tl = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.14, 0.06),
        new THREE.MeshStandardMaterial({ color: 0xe22626, emissive: 0xa01414, emissiveIntensity: 0.75 })
      );
      tl.position.set(lx, 0.56, 1.11);
      g.add(tl);
    });

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 3.2),
      new THREE.MeshBasicMaterial({ map: tex.shadowBlob, transparent: true, depthWrite: false, opacity: 0.72 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    g.add(shadow);

    return { mesh: g, halfLength: 1.35 };
  }

  if (type === 'truck') {
    const sideMat = new THREE.MeshStandardMaterial({ color: 0x9f1e24, roughness: 0.45 });
    const rearMat = new THREE.MeshStandardMaterial({ map: truckArt, roughness: 0.34, metalness: 0.16 });
    const woodTop = new THREE.MeshStandardMaterial({ color: 0x206858, roughness: 0.55 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1c1e1d, roughness: 0.85 });

    // Towering Bedford jingle truck cargo box with ornate Pakistani doors facing player
    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(2.26, 2.78, 5.1),
      [sideMat, sideMat, woodTop, woodTop, rearMat, sideMat]
    );
    cargo.position.set(0, 2.02, 0);
    cargo.castShadow = true;
    cargo.receiveShadow = true;
    g.add(cargo);

    // Painted scalloped wood crown above truck cab/roof
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(2.38, 0.48, 0.5),
      new THREE.MeshStandardMaterial({ color: 0xe8a822, roughness: 0.36, metalness: 0.35 })
    );
    crown.position.set(0, 3.55, 2.38);
    g.add(crown);

    // Bright yellow side stripes
    [-1.14, 1.14].forEach((sx) => {
      const st = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.24, 5.12),
        new THREE.MeshStandardMaterial({ color: 0xf1c232, roughness: 0.4 })
      );
      st.position.set(sx, 1.25, 0);
      g.add(st);
    });

    // Big rear wheels
    [-0.96, 0.96].forEach((wx) => {
      [-1.55, 1.45].forEach((wz) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.34, 14), tireMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.54, wz);
        w.castShadow = true;
        g.add(w);
      });
    });

    // Tail lights
    [-0.86, 0.86].forEach((lx) => {
      const tl = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.16, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xcc1818, emissiveIntensity: 1.0 })
      );
      tl.position.set(lx, 0.82, 2.57);
      g.add(tl);
    });

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 6.2),
      new THREE.MeshBasicMaterial({ map: tex.shadowBlob, transparent: true, depthWrite: false, opacity: 0.78 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    g.add(shadow);

    return { mesh: g, halfLength: 2.7 };
  }

  if (type === 'naka') {
    const legMat = new THREE.MeshStandardMaterial({ color: 0x262826, roughness: 0.65, metalness: 0.4 });
    const barMat = new THREE.MeshStandardMaterial({ map: tex.nakaBar, roughness: 0.42 });

    const board = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.72, 0.18), barMat);
    board.position.set(0, 0.92, 0);
    board.castShadow = true;
    g.add(board);

    [-0.95, 0.95].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.35, 8), legMat);
      leg.position.set(lx, 0.66, 0);
      leg.castShadow = true;
      g.add(leg);
    });

    // Blinking amber police beacon
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xffb703, emissive: 0xff9f00, emissiveIntensity: 1.8 })
    );
    beacon.position.set(0, 1.44, 0);
    g.add(beacon);

    // Orange cone next to barricade
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.56, 10),
      new THREE.MeshStandardMaterial({ color: 0xf46016, roughness: 0.5 })
    );
    cone.position.set(0.88, 0.28, 0.56);
    cone.castShadow = true;
    g.add(cone);

    return { mesh: g, halfLength: 0.55, beacon };
  }

  if (type === 'construction') {
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 0.78, 0.2),
      new THREE.MeshStandardMaterial({ map: tex.constructionBoard, roughness: 0.48 })
    );
    board.position.set(0, 0.98, 0);
    board.castShadow = true;
    g.add(board);

    // Brick pile beside barrier
    const brickMat = new THREE.MeshStandardMaterial({ color: 0xa64e2e, roughness: 0.88 });
    for (let i = 0; i < 6; i++) {
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.26), brickMat);
      br.position.set(-0.55 + (i % 3) * 0.45, 0.1 + Math.floor(i / 3) * 0.21, 0.52);
      br.rotation.y = (i % 2) * 0.18;
      br.castShadow = true;
      g.add(br);
    }

    const legMat = new THREE.MeshStandardMaterial({ color: 0x3a2e22, roughness: 0.8 });
    [-0.95, 0.95].forEach((lx) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 0.12), legMat);
      post.position.set(lx, 0.7, 0);
      g.add(post);
    });

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xff4500, emissive: 0xff3b00, emissiveIntensity: 1.8 })
    );
    beacon.position.set(-0.82, 1.5, 0);
    g.add(beacon);

    return { mesh: g, halfLength: 0.8, beacon };
  }

  // Baraat festive procession cluster (occupies 1 lane nicely — often spawned in 2 lanes together!)
  const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xff9f1c, roughness: 0.65 });
  const crimsonCloth = new THREE.MeshStandardMaterial({ color: 0xc2183b, roughness: 0.6 });
  const goldCloth = new THREE.MeshStandardMaterial({ color: 0xe3b23c, roughness: 0.45, metalness: 0.35 });
  const turbanColors = [0xc2183b, 0xf39c12, 0x1e8449, 0x8e24aa];

  // Festive overhead umbrella canopy + 2 dancing musicians
  const umbrella = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.62, 12), crimsonCloth);
  umbrella.position.set(0, 2.75, 0);
  umbrella.castShadow = true;
  g.add(umbrella);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.08, 8, 18), marigoldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 2.46, 0);
  g.add(rim);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), goldCloth);
  pole.position.set(0, 1.3, 0);
  g.add(pole);

  // Two stylized baraat dancers + brass dhol drum
  [-0.58, 0.58].forEach((dx, idx) => {
    const kurta = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.24, 0.72, 6, 10),
      idx === 0 ? goldCloth : crimsonCloth
    );
    kurta.position.set(dx, 0.92, 0.15 * (idx === 0 ? 1 : -1));
    kurta.castShadow = true;
    g.add(kurta);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xb57b52, roughness: 0.7 })
    );
    head.position.set(dx, 1.56, 0.15 * (idx === 0 ? 1 : -1));
    g.add(head);

    const turban = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.085, 8, 12),
      new THREE.MeshStandardMaterial({ color: turbanColors[idx], roughness: 0.55 })
    );
    turban.rotation.x = Math.PI / 2;
    turban.position.set(dx, 1.7, 0.15 * (idx === 0 ? 1 : -1));
    g.add(turban);
  });

  // Big wooden dhol drum between them
  const dhol = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.78, 12),
    new THREE.MeshStandardMaterial({ color: 0x8b4513, roughness: 0.65 })
  );
  dhol.rotation.z = Math.PI / 2;
  dhol.position.set(0, 1.0, 0.35);
  dhol.castShadow = true;
  g.add(dhol);

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xffa600, emissiveIntensity: 1.5 })
  );
  beacon.position.set(0, 3.12, 0);
  g.add(beacon);

  return { mesh: g, halfLength: 1.05, beacon };
}

export interface PowerUpInstance {
  id: number;
  type: PowerUpType;
  mesh: THREE.Group;
  lane: number;
  z: number;
  collected: boolean;
  phase: number;
}

export function createPowerUpMesh(type: PowerUpType, tex: ProceduralTextures): THREE.Group {
  const g = new THREE.Group();

  const glowColor =
    type === 'herb'
      ? 0xc8f04a
      : type === 'shield'
        ? 0x72efdd
        : type === 'slow'
          ? 0xffd166
          : 0xff6b6b;

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex.softGlow,
      color: glowColor,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  halo.scale.set(1.9, 1.9, 1);
  g.add(halo);

  if (type === 'herb') {
    // Rich glowing crimson+lime oil drop cluster
    const dropMat = new THREE.MeshStandardMaterial({
      color: 0xd91822,
      emissive: 0x8a0d14,
      emissiveIntensity: 0.7,
      roughness: 0.16,
    });
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), dropMat);
    drop.scale.set(0.92, 1.24, 0.92);
    g.add(drop);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.34, 12), dropMat);
    tip.position.y = 0.34;
    g.add(tip);

    // Three bright lime leaves orbiting
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0xc8f04a,
      emissive: 0x5c8c12,
      emissiveIntensity: 0.5,
      roughness: 0.35,
    });
    for (let i = 0; i < 2; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), leafMat);
      leaf.scale.set(1.8, 0.42, 0.65);
      leaf.position.set(i === 0 ? -0.34 : 0.34, 0.28, 0);
      leaf.rotation.z = i === 0 ? 0.6 : -0.6;
      g.add(leaf);
    }
  } else if (type === 'shield') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.09, 10, 22),
      new THREE.MeshStandardMaterial({
        color: 0xc8f04a,
        emissive: 0x4ca326,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    );
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.3, 0),
      new THREE.MeshStandardMaterial({
        color: 0xf3f6ee,
        emissive: 0x8ef5a7,
        emissiveIntensity: 0.6,
        roughness: 0.15,
      })
    );
    g.add(ring, core);
  } else if (type === 'slow') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.08, 10, 22),
      new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xdd9400, emissiveIntensity: 0.85 })
    );
    const topCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.32, 10),
      new THREE.MeshStandardMaterial({ color: 0xf3f6ee, roughness: 0.25 })
    );
    topCone.rotation.x = Math.PI;
    topCone.position.y = 0.16;
    const botCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.32, 10),
      new THREE.MeshStandardMaterial({ color: 0xf3f6ee, roughness: 0.25 })
    );
    botCone.position.y = -0.16;
    g.add(ring, topCone, botCone);
  } else {
    // Cap Magnet U-shape
    const u = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.11, 10, 18, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xe6292e, emissive: 0x8c0c10, emissiveIntensity: 0.65 })
    );
    u.rotation.z = Math.PI;
    u.position.y = 0.08;
    const tipMat = new THREE.MeshStandardMaterial({ color: 0xf3f6ee, metalness: 0.8, roughness: 0.2 });
    [-0.36, 0.36].forEach((tx) => {
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.26, 10), tipMat);
      tip.position.set(tx, 0.2, 0);
      g.add(tip);
    });
    g.add(u);
  }

  return g;
}

export function createDestinationArch(
  tex: ProceduralTextures,
  archVista: THREE.Texture
): THREE.Group {
  const g = new THREE.Group();

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x173322, roughness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9a84a, roughness: 0.32, metalness: 0.5 });
  const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xffa61c, roughness: 0.72 });

  // Grand side pillars framing the whole road width
  const span = LANE_WIDTH * 3.85;
  [-span / 2, span / 2].forEach((px) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.15, 7.6, 1.15), pillarMat);
    col.position.set(px, 3.8, 0);
    col.castShadow = true;
    g.add(col);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.42, 1.42), goldMat);
    cap.position.set(px, 7.65, 0);
    g.add(cap);
    // Glowing brass hanging lanterns
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xffe49c, emissive: 0xffaa22, emissiveIntensity: 1.5 })
    );
    lantern.position.set(px * 0.78, 5.2, 0.7);
    g.add(lantern);
  });

  // Overhead Zulfaya Botanics Signboard
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(span + 1.4, 2.4, 0.55),
    new THREE.MeshStandardMaterial({ map: tex.archSign, roughness: 0.36 })
  );
  sign.position.set(0, 6.7, 0.25);
  sign.castShadow = true;
  g.add(sign);

  // Festive marigold garlands sagging across the arch opening
  for (let i = 0; i < 19; i++) {
    const t = i / 18;
    const x = -span / 2 + t * span;
    const sag = Math.sin(t * Math.PI) * 0.85;
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), marigoldMat);
    bead.position.set(x, 5.45 - sag, 0.55);
    g.add(bead);
  }

  // Painted finish-line banner vista slightly past the arch so it feels like a welcoming shop courtyard
  const vista = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 12),
    new THREE.MeshBasicMaterial({ map: archVista })
  );
  vista.position.set(0, 5.8, -14);
  g.add(vista);

  return g;
}
