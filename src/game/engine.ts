import * as THREE from 'three';
import {
  GamePhase,
  HudSnapshot,
  LANE_POSITIONS,
  MAX_OIL_ML,
  OBSTACLE_CATALOG,
  ObstacleType,
  PowerUpType,
  ROAD_LENGTH,
} from './types';
import { createProceduralTextures, ProceduralTextures } from './textures';
import {
  createDestinationArch,
  createHeroRider,
  createObstacleMesh,
  createPowerUpMesh,
  ObstacleInstance,
  PowerUpInstance,
  RiderRig,
} from './models';
import { SoundEngine } from '../audio/sound';

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  spin: number;
  scale0: number;
}

interface StreetChunk {
  group: THREE.Group;
  z: number;
}

const CHUNK_LEN = 26;
const NUM_CHUNKS = 7;

export class CapTakSafarEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private tex: ProceduralTextures;
  private sound: SoundEngine;

  private rickshawArt!: THREE.Texture;
  private truckArt!: THREE.Texture;
  private archVista!: THREE.Texture;

  private rider!: RiderRig;
  private chunks: StreetChunk[] = [];
  private archGroup!: THREE.Group;
  private skyPlane!: THREE.Mesh;
  private rainLines!: THREE.LineSegments;
  private dustPoints!: THREE.Points;

  private obstacles: ObstacleInstance[] = [];
  private powerUps: PowerUpInstance[] = [];
  private particles: Particle[] = [];
  private oilDropGeo: THREE.SphereGeometry;
  private oilDropMat: THREE.MeshStandardMaterial;
  private dustGeo: THREE.SphereGeometry;
  private dustMat: THREE.MeshBasicMaterial;
  private confettiGeo: THREE.PlaneGeometry;

  private phase: GamePhase = 'start';
  private paused = false;
  private rafId = 0;
  private lastTime = 0;
  private elapsedRide = 0;
  private totalTime = 0;
  private distance = 0;

  // Player kinematics
  private lane = 1; // 0, 1, 2
  private riderX = 0;
  private riderVelX = 0;
  private riderY = 0;
  private riderVelY = 0;
  private isGrounded = true;
  private jumpBufferTimer = 0;
  private laneBuffer: -1 | 0 | 1 = 0;
  private laneBufferTimer = 0;
  private bikeRoll = 0;
  private bikePitch = 0;
  private wheelSpin = 0;
  private speed = 24;
  private baseSpeed = 24.5;
  private maxSpeed = 30.5;
  private braking = false;
  private hitStagger = 0;
  private screenShake = 0;
  private fovPunch = 0;
  private invulnTimer = 0;

  // Bottle balance & oil
  private oilMl = MAX_OIL_ML;
  private bottleTilt = 0; // -1..1
  private bottleTiltVel = 0;
  private balanceInput = 0; // -1 left, +1 right
  private sensorTilt = 0;
  private spillAccumulator = 0;
  private isSpilling = false;
  private dripTimer = 0;
  private exhaustTimer = 0;

  // Power-ups & status
  private hasShield = false;
  private slowLeftS = 0;
  private magnetLeftS = 0;
  private rainLeftS = 0;
  private combo = 0;
  private maxCombo = 0;
  private dodges = 0;

  // Spawner
  private nextSpawnZ = 48;
  private nextPowerZ = 34;
  private waveIndex = 0;
  private entityId = 1;
  private archPlaced = false;
  private guaranteedQueue: ObstacleType[] = [];

  // Toasts
  private toast: HudSnapshot['toast'] = null;
  private toastTimer = 0;
  private toastSeq = 0;

  // Callbacks
  private onHud: (hud: HudSnapshot) => void;
  private onFinishRide: (oilMl: number, stats: { maxCombo: number; dodges: number; elapsedS: number }) => void;

  private mouthWorldPos = new THREE.Vector3();
  private hudEmitTimer = 0;

  constructor(
    container: HTMLElement,
    sound: SoundEngine,
    onHud: (hud: HudSnapshot) => void,
    onFinishRide: (oilMl: number, stats: { maxCombo: number; dodges: number; elapsedS: number }) => void
  ) {
    this.container = container;
    this.sound = sound;
    this.onHud = onHud;
    this.onFinishRide = onFinishRide;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe6c896);
    this.scene.fog = new THREE.FogExp2(0xebc68e, 0.0052);

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(aspect < 0.85 ? 60 : 48, aspect, 0.5, 220);

    this.tex = createProceduralTextures();
    this.oilDropGeo = new THREE.SphereGeometry(0.08, 8, 8);
    this.oilDropMat = new THREE.MeshStandardMaterial({
      color: 0xe31924,
      emissive: 0x8f0b12,
      emissiveIntensity: 0.65,
      roughness: 0.1,
    });
    this.dustGeo = new THREE.SphereGeometry(0.14, 6, 6);
    this.dustMat = new THREE.MeshBasicMaterial({ color: 0xe8cfa2, transparent: true, opacity: 0.55 });
    this.confettiGeo = new THREE.PlaneGeometry(0.22, 0.12);

    this.setupLights();
    this.buildWorld();
    this.setupResize();

    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private setupLights(): void {
    // Rich warm golden-hour sunlight matching Walled City Lahore reference
    const hemi = new THREE.HemisphereLight(0xffe9b8, 0x6b4f34, 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffdfb0, 2.15);
    sun.position.set(18, 28, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 85;
    sun.shadow.camera.left = -16;
    sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 24;
    sun.shadow.camera.bottom = -20;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    // Subtle cool sky bounce fill from opposite side for painterly color separation
    const rim = new THREE.DirectionalLight(0x88c7d4, 0.62);
    rim.position.set(-16, 12, -18);
    this.scene.add(rim);
  }

  private loadTex(path: string, repeatX = 1, repeatY = 1): THREE.Texture {
    const loader = new THREE.TextureLoader();
    const t = loader.load(path);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    if (repeatX > 1 || repeatY > 1) {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeatX, repeatY);
    }
    return t;
  }

  private buildWorld(): void {
    const facadeA = this.loadTex('./assets/facade-a.webp');
    const facadeB = this.loadTex('./assets/facade-b.webp');
    const cobble = this.loadTex('./assets/cobble-road.webp', 2, 4);
    const skyTex = this.loadTex('./assets/sky-lahore.webp');
    this.rickshawArt = this.loadTex('./assets/rickshaw-back.webp');
    this.truckArt = this.loadTex('./assets/truck-back.webp');
    this.archVista = this.loadTex('./assets/zulfaya-arch.webp');

    // Distant painterly sky backdrop with Mughal minaret & golden sunbeams
    this.skyPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(148, 134),
      new THREE.MeshBasicMaterial({ map: skyTex, fog: false, depthWrite: false })
    );
    this.skyPlane.position.set(28, 52, -138);
    this.scene.add(this.skyPlane);

    // Warm sun bloom sprite near horizon
    const sunSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.tex.softGlow,
        color: 0xffebb0,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        fog: false,
      })
    );
    sunSprite.scale.set(55, 55, 1);
    sunSprite.position.set(20, 32, -140);
    this.scene.add(sunSprite);

    // Build reusable modular street corridor chunks
    const roadMat = new THREE.MeshStandardMaterial({
      map: cobble,
      roughness: 0.88,
      metalness: 0.04,
    });
    const curbMat = new THREE.MeshStandardMaterial({
      map: this.tex.curbStripes,
      roughness: 0.72,
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0x9b7e60,
      roughness: 0.92,
    });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4c2d19, roughness: 0.82 });
    const wireMat = new THREE.LineBasicMaterial({ color: 0x2a2420, transparent: true, opacity: 0.65 });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xffde88,
      emissive: 0xffaa2b,
      emissiveIntensity: 1.4,
    });
    const awnings = [this.tex.awningRed, this.tex.awningGreen, this.tex.awningGold];
    const facades = [
      new THREE.MeshStandardMaterial({ map: facadeA, roughness: 0.86 }),
      new THREE.MeshStandardMaterial({ map: facadeB, roughness: 0.86 }),
    ];

    for (let i = 0; i < NUM_CHUNKS; i++) {
      const grp = new THREE.Group();

      // Road slab
      const road = new THREE.Mesh(new THREE.PlaneGeometry(9.2, CHUNK_LEN + 0.1), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.receiveShadow = true;
      grp.add(road);

      // Subtle painted center lane dashed markers for Subway-Surfers instant readability
      const dashMat = new THREE.MeshBasicMaterial({
        color: 0xf3e5c0,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      });
      [-1.275, 1.275].forEach((lx) => {
        for (let d = -CHUNK_LEN / 2 + 2; d < CHUNK_LEN / 2; d += 5.2) {
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 2.2), dashMat);
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(lx, 0.015, d);
          grp.add(dash);
        }
      });

      // Left & Right raised brick curbs + sidewalks + painterly haveli walls
      [-1, 1].forEach((side) => {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, CHUNK_LEN + 0.1), curbMat);
        curb.position.set(side * 4.78, 0.13, 0);
        curb.receiveShadow = true;
        grp.add(curb);

        const walk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, CHUNK_LEN + 0.1), sidewalkMat);
        walk.position.set(side * 6.2, 0.12, 0);
        walk.receiveShadow = true;
        grp.add(walk);

        // Tall painterly facade wall facing inward toward the street
        const fMat = facades[(i + (side > 0 ? 1 : 0)) % facades.length];
        const wallH = 14.5 + ((i * 7 + side) & 1) * 1.6;
        const wall = new THREE.Mesh(new THREE.PlaneGeometry(CHUNK_LEN + 0.08, wallH), fMat);
        wall.position.set(side * 7.25, wallH / 2 + 0.12, 0);
        wall.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        wall.receiveShadow = true;
        grp.add(wall);

        // 3D projecting striped shop awning sloping outward over sidewalk
        const awningMat = new THREE.MeshStandardMaterial({
          map: awnings[(i + (side > 0 ? 2 : 0)) % awnings.length],
          roughness: 0.78,
          side: THREE.DoubleSide,
        });
        const awning = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 1.95), awningMat);
        awning.position.set(side * 6.52, 3.65, ((i % 3) - 1) * 4.2);
        awning.rotation.order = 'YXZ';
        awning.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        awning.rotation.x = -1.06;
        awning.castShadow = true;
        grp.add(awning);

        // Projecting carved wooden jharoka balcony ledge flush into the haveli wall
        const balc = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.34, 4.8), woodMat);
        balc.position.set(side * 7.05, 6.45, i % 2 === 0 ? -4.5 : 4.5);
        balc.castShadow = true;
        grp.add(balc);

        // Warm hanging street brass lantern
        const lampPos = (i % 2 === 0 ? 5.2 : -5.2);
        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), lanternMat);
        lantern.position.set(side * 5.65, 4.4, lampPos);
        grp.add(lantern);

        // Clay flower pot near shopfront
        const pot = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.22, 0.55, 8),
          new THREE.MeshStandardMaterial({ color: 0x9b5030, roughness: 0.85 })
        );
        pot.position.set(side * 5.65, 0.5, -lampPos);
        pot.castShadow = true;
        grp.add(pot);
        const shrub = new THREE.Mesh(
          new THREE.SphereGeometry(0.42, 8, 6),
          new THREE.MeshStandardMaterial({ color: 0x2f6c28, roughness: 0.9 })
        );
        shrub.position.set(side * 5.65, 0.95, -lampPos);
        grp.add(shrub);
      });

      // Overhead catenary Lahore electric wires & festive bunting crossing the street!
      for (let w = 0; w < 2; w++) {
        const pts: THREE.Vector3[] = [];
        const wz = -CHUNK_LEN / 2 + 6 + w * 13;
        const baseY = 9.4 + w * 1.1;
        for (let s = 0; s <= 12; s++) {
          const t = s / 12;
          const x = -7.2 + t * 14.4;
          const sag = Math.sin(t * Math.PI) * (0.95 + w * 0.25);
          pts.push(new THREE.Vector3(x, baseY - sag, wz));
        }
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        grp.add(new THREE.Line(geo, wireMat));
      }

      const zPos = 18 - i * CHUNK_LEN;
      grp.position.z = zPos;
      this.scene.add(grp);
      this.chunks.push({ group: grp, z: zPos });
    }

    // Hero Rider + Motorcycle + Open Red Oil Bottle
    this.rider = createHeroRider(this.tex);
    this.scene.add(this.rider.root);

    // Destination Zulfaya Arch (placed when approaching finish)
    this.archGroup = createDestinationArch(this.tex, this.archVista);
    this.archGroup.visible = false;
    this.scene.add(this.archGroup);

    // Floating sunlit golden dust motes for painterly atmosphere
    const moteCount = 90;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 14;
      motePos[i * 3 + 1] = 1.0 + Math.random() * 9.0;
      motePos[i * 3 + 2] = 10 - Math.random() * 78;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.dustPoints = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: 0xffebb0,
        size: 0.16,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    );
    this.scene.add(this.dustPoints);

    // Slanting falling rain streaks (shown during Baarish zones!)
    const rainCount = 160;
    const rainArr = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 18;
      const ry = Math.random() * 14;
      const rz = 6 - Math.random() * 44;
      rainArr[i * 6] = rx;
      rainArr[i * 6 + 1] = ry;
      rainArr[i * 6 + 2] = rz;
      rainArr[i * 6 + 3] = rx - 0.16;
      rainArr[i * 6 + 4] = ry - 1.15;
      rainArr[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainArr, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xcbe8ff, transparent: true, opacity: 0.62 })
    );
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);
  }

  private setupResize(): void {
    const handle = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = Math.max(1, this.container.clientHeight || window.innerHeight);
      const aspect = w / h;
      this.camera.aspect = aspect;
      this.camera.fov = aspect < 0.85 ? 60 : 48;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', handle);
    this.cleanupResize = () => window.removeEventListener('resize', handle);
  }
  private cleanupResize = () => {};

  // --- Public controls ---
  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase !== 'ride') {
      this.sound.updateEngine(false, 0, false);
      this.braking = false;
      this.balanceInput = 0;
    }
    if (phase === 'cap' || phase === 'finish') {
      this.rider.root.visible = true;
      this.rider.capGroup.visible = true;
      this.rainLines.visible = false;
    } else if (phase === 'ride') {
      this.rider.root.visible = true;
      this.rider.capGroup.visible = false;
    } else {
      this.rider.root.visible = false;
      this.rider.capGroup.visible = false;
    }
  }

  public startRide(startingOilMl: number): void {
    this.clearDynamicEntities();
    this.oilMl = Math.max(45, Math.min(MAX_OIL_ML, startingOilMl));
    this.elapsedRide = 0;
    this.distance = 0;
    this.lane = 1;
    this.riderX = 0;
    this.riderVelX = 0;
    this.riderY = 0;
    this.riderVelY = 0;
    this.isGrounded = true;
    this.jumpBufferTimer = 0;
    this.laneBuffer = 0;
    this.laneBufferTimer = 0;
    this.bikeRoll = 0;
    this.bikePitch = 0;
    this.speed = 23.5;
    this.baseSpeed = 24.5;
    this.braking = false;
    this.hitStagger = 0;
    this.screenShake = 0;
    this.fovPunch = 0;
    this.invulnTimer = 0;
    this.bottleTilt = 0;
    this.bottleTiltVel = 0;
    this.balanceInput = 0;
    this.spillAccumulator = 0;
    this.isSpilling = false;
    this.hasShield = false;
    this.slowLeftS = 0;
    this.magnetLeftS = 0;
    this.rainLeftS = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.dodges = 0;
    this.nextSpawnZ = 52;
    this.nextPowerZ = 34;
    this.waveIndex = 0;
    this.archPlaced = false;
    this.archGroup.visible = false;
    this.rainLines.visible = false;
    this.rider.root.visible = true;
    this.rider.capGroup.visible = false;
    this.rider.shieldMesh.visible = false;
    this.paused = false;

    // Guarantee ALL 10 Pakistani obstacles appear cleanly in a fun escalating cadence!
    this.guaranteedQueue = [
      'pothole',
      'rickshaw',
      'speed_breaker',
      'goat',
      'naka',
      'mud',
      'rain',
      'truck',
      'baraat',
      'construction',
    ];

    this.phase = 'ride';
    this.showToast('Safar Shuru!', 'Bottle sambhal ke chalao', 'good');
    this.emitHud();
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    if (p) this.sound.updateEngine(false, 0, false);
    this.emitHud();
  }

  public togglePause(): boolean {
    this.setPaused(!this.paused);
    return this.paused;
  }

  public steer(dir: -1 | 1): void {
    if (this.phase !== 'ride' || this.paused) return;
    this.laneBuffer = dir;
    this.laneBufferTimer = 0.16;
    this.tryApplyBufferedLane();
  }

  public jump(): void {
    if (this.phase !== 'ride' || this.paused) return;
    this.jumpBufferTimer = 0.16;
    this.tryApplyBufferedJump();
  }

  public setBraking(active: boolean): void {
    this.braking = active;
  }

  public setBalanceInput(dir: -1 | 0 | 1): void {
    this.balanceInput = dir;
  }

  public setSensorTilt(val: number): void {
    this.sensorTilt = Math.max(-1, Math.min(1, val));
  }

  public triggerConfettiBurst(): void {
    const colors = [0xc8f04a, 0xf3f6ee, 0xe31924, 0xffc83b, 0x2ca850];
    for (let i = 0; i < 60; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(this.confettiGeo, mat);
      m.position.set(
        this.riderX + (Math.random() - 0.5) * 3.5,
        2.6 + Math.random() * 1.5,
        -1.5 + (Math.random() - 0.5) * 3
      );
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 7.5,
        vy: 3.5 + Math.random() * 6.5,
        vz: (Math.random() - 0.5) * 4.5,
        life: 0,
        maxLife: 2.2 + Math.random() * 1.4,
        gravity: 9.0,
        spin: (Math.random() - 0.5) * 14,
        scale0: 1.0 + Math.random() * 0.6,
      });
    }
  }

  private tryApplyBufferedLane(): void {
    if (this.laneBuffer === 0) return;
    const next = Math.max(0, Math.min(2, this.lane + this.laneBuffer));
    if (next !== this.lane) {
      this.lane = next;
      // Turning g-force gently tips the bottle outward — rewarding active balancing!
      this.bottleTiltVel += -this.laneBuffer * 0.92;
      this.sound.playLaneShift();
    }
    this.laneBuffer = 0;
    this.laneBufferTimer = 0;
  }

  private tryApplyBufferedJump(): void {
    if (this.isGrounded && this.jumpBufferTimer > 0) {
      this.isGrounded = false;
      this.riderVelY = 12.6;
      this.bikePitch = 0.24;
      this.jumpBufferTimer = 0;
      this.sound.playJump();
      this.spawnDustPuff(6);
    }
  }

  private clearDynamicEntities(): void {
    this.obstacles.forEach((o) => this.scene.remove(o.mesh));
    this.obstacles = [];
    this.powerUps.forEach((p) => this.scene.remove(p.mesh));
    this.powerUps = [];
    this.particles.forEach((pt) => this.scene.remove(pt.mesh));
    this.particles = [];
  }

  private spawnOilDrops(count: number, power = 1): void {
    // STRICTLY spawn oil droplets ONLY from the raised open bottle mouth!
    this.rider.bottleMouthRef.getWorldPosition(this.mouthWorldPos);
    const tiltDir = this.bottleTilt >= 0 ? 1 : -1;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.oilDropGeo, this.oilDropMat);
      m.position.copy(this.mouthWorldPos);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: tiltDir * (1.2 + Math.random() * 2.4) * power + (Math.random() - 0.5) * 1.4,
        vy: (2.2 + Math.random() * 2.6) * power,
        vz: (Math.random() - 0.35) * 2.2,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.35,
        gravity: 13.5,
        spin: 0,
        scale0: (0.85 + Math.random() * 0.65) * Math.min(1.4, power),
      });
    }
  }

  private spawnDustPuff(count: number): void {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.dustGeo, this.dustMat);
      m.position.set(
        this.riderX + (Math.random() - 0.5) * 0.85,
        0.18 + Math.random() * 0.2,
        1.15 + Math.random() * 0.4
      );
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 1.8,
        vy: 0.7 + Math.random() * 1.2,
        vz: 4.5 + Math.random() * 3.5,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.25,
        gravity: -0.5,
        spin: 0,
        scale0: 0.8 + Math.random() * 0.7,
      });
    }
  }

  private showToast(text: string, sub: string | undefined, kind: 'good' | 'warn' | 'power'): void {
    this.toastSeq += 1;
    this.toast = { text, sub, kind, seq: this.toastSeq };
    this.toastTimer = 1.65;
  }

  private spawnObstacleWave(): void {
    if (this.distance >= ROAD_LENGTH - 125) return;

    let type: ObstacleType;
    if (this.guaranteedQueue.length > 0) {
      type = this.guaranteedQueue.shift()!;
    } else {
      const pool: ObstacleType[] = [
        'rickshaw',
        'pothole',
        'speed_breaker',
        'goat',
        'truck',
        'naka',
        'mud',
        'baraat',
        'construction',
        'rain',
      ];
      type = pool[Math.floor(Math.random() * pool.length)];
    }

    const zDist = -92; // Spawn far enough ahead for crisp readability & fair reaction time!

    if (type === 'speed_breaker' || type === 'rain') {
      const built = createObstacleMesh(type, this.tex, this.rickshawArt, this.truckArt);
      built.mesh.position.set(0, 0, zDist);
      this.scene.add(built.mesh);
      this.obstacles.push({
        id: this.entityId++,
        type,
        mesh: built.mesh,
        lane: 0,
        occupiedLanes: [0, 1, 2],
        z: zDist,
        halfLength: built.halfLength,
        hit: false,
        nearMissed: false,
        warned: false,
        speed: 0,
        crossDir: 0,
        crossX: 0,
        animPhase: Math.random() * Math.PI * 2,
      });
    } else if (type === 'baraat') {
      // Festive baraat blocks 2 adjacent lanes, leaving 1 clear lane to thread!
      const openLane = Math.floor(Math.random() * 3);
      for (let ln = 0; ln < 3; ln++) {
        if (ln === openLane) continue;
        const built = createObstacleMesh('baraat', this.tex, this.rickshawArt, this.truckArt);
        built.mesh.position.set(LANE_POSITIONS[ln], 0, zDist);
        this.scene.add(built.mesh);
        this.obstacles.push({
          id: this.entityId++,
          type: 'baraat',
          mesh: built.mesh,
          lane: ln,
          occupiedLanes: [ln],
          z: zDist,
          halfLength: built.halfLength,
          hit: false,
          nearMissed: false,
          warned: ln !== (openLane === 0 ? 1 : 0),
          speed: 3.5,
          crossDir: 0,
          crossX: LANE_POSITIONS[ln],
          animPhase: Math.random() * Math.PI * 2,
          beacon: built.beacon,
        });
      }
    } else if (type === 'goat') {
      const startSide = Math.random() < 0.5 ? -1 : 1;
      const built = createObstacleMesh('goat', this.tex, this.rickshawArt, this.truckArt);
      const startX = startSide * 4.2;
      built.mesh.position.set(startX, 0, zDist);
      built.mesh.rotation.y = startSide < 0 ? 0 : Math.PI;
      this.scene.add(built.mesh);
      this.obstacles.push({
        id: this.entityId++,
        type: 'goat',
        mesh: built.mesh,
        lane: 1,
        occupiedLanes: [1],
        z: zDist,
        halfLength: built.halfLength,
        hit: false,
        nearMissed: false,
        warned: false,
        speed: 0,
        crossDir: -startSide,
        crossX: startX,
        animPhase: 0,
      });
    } else {
      // Single-lane obstacle, occasionally paired with a second hazard later in the ride!
      const primaryLane = Math.floor(Math.random() * 3);
      const addOne = (t: ObstacleType, ln: number, zOff = 0) => {
        const built = createObstacleMesh(t, this.tex, this.rickshawArt, this.truckArt);
        built.mesh.position.set(LANE_POSITIONS[ln], 0, zDist + zOff);
        this.scene.add(built.mesh);
        const speed = t === 'rickshaw' ? 7.2 : t === 'truck' ? 5.6 : 0;
        this.obstacles.push({
          id: this.entityId++,
          type: t,
          mesh: built.mesh,
          lane: ln,
          occupiedLanes: [ln],
          z: zDist + zOff,
          halfLength: built.halfLength,
          hit: false,
          nearMissed: false,
          warned: false,
          speed,
          crossDir: 0,
          crossX: LANE_POSITIONS[ln],
          animPhase: Math.random() * Math.PI * 2,
          beacon: built.beacon,
        });
      };
      addOne(type, primaryLane);

      // Escalate difficulty smoothly after wave 4 while ALWAYS preserving 1 safe lane
      if (this.waveIndex >= 4 && Math.random() < 0.48) {
        const otherLanes = [0, 1, 2].filter((l) => l !== primaryLane);
        const secondLane = otherLanes[Math.floor(Math.random() * otherLanes.length)];
        const companion: ObstacleType =
          type === 'truck' || type === 'rickshaw' ? 'pothole' : Math.random() < 0.5 ? 'naka' : 'mud';
        addOne(companion, secondLane, -2.5);
      }
    }

    this.waveIndex += 1;
    const progress = this.distance / ROAD_LENGTH;
    const gap = 42 - progress * 8.5 + Math.random() * 9;
    this.nextSpawnZ = this.distance + Math.max(29, gap);
  }

  private spawnPowerUp(): void {
    if (this.distance >= ROAD_LENGTH - 120) return;
    const roll = Math.random();
    let type: PowerUpType = 'herb';
    if (roll > 0.82) type = 'magnet';
    else if (roll > 0.66) type = 'slow';
    else if (roll > 0.48) type = 'shield';
    else type = 'herb';

    const ln = Math.floor(Math.random() * 3);
    const mesh = createPowerUpMesh(type, this.tex);
    mesh.position.set(LANE_POSITIONS[ln], 1.15, -90);
    this.scene.add(mesh);
    this.powerUps.push({
      id: this.entityId++,
      type,
      mesh,
      lane: ln,
      z: -90,
      collected: false,
      phase: Math.random() * Math.PI * 2,
    });
    this.nextPowerZ = this.distance + 44 + Math.random() * 26;
  }

  private applyCollision(ob: ObstacleInstance): void {
    const meta = OBSTACLE_CATALOG[ob.type];
    ob.hit = true;

    if (ob.type === 'rain') {
      this.rainLeftS = 4.2;
      this.bottleTiltVel += (Math.random() < 0.5 ? -1 : 1) * 1.1;
      this.showToast('Baarish!', 'Balance sambhalo — brake maaro', 'warn');
      return;
    }

    if (this.hasShield) {
      this.hasShield = false;
      this.rider.shieldMesh.visible = false;
      this.sound.playShieldBlock();
      this.sound.vibrate(40);
      this.showToast('Shield Bach Gaya!', 'Ek boond nahi giri', 'power');
      this.screenShake = Math.max(this.screenShake, 0.2);
      return;
    }

    // Braking softens speed breaker / naka impact noticeably!
    const brakeMitigation = this.braking && (ob.type === 'speed_breaker' || ob.type === 'naka' || ob.type === 'mud') ? 0.35 : 1.0;
    const spillAmt = Math.max(0, Math.round(meta.spill * brakeMitigation));

    if (spillAmt > 0) {
      this.oilMl = Math.max(0, this.oilMl - spillAmt);
      this.spawnOilDrops(Math.min(18, 5 + spillAmt), 1.0 + spillAmt / 20);
    }

    this.sound.playSplash(ob.type === 'truck' || ob.type === 'rickshaw' ? 1.2 : 0.85);
    this.sound.vibrate([70, 35, 90]);
    this.screenShake = Math.min(1.0, this.screenShake + (meta.severity === 3 ? 0.75 : 0.45));
    this.hitStagger = 0.28;
    this.invulnTimer = 0.65;
    this.combo = 0;

    // Sharp bounce & bottle slosh on hit!
    this.riderVelY = Math.max(this.riderVelY, ob.type === 'speed_breaker' ? 5.2 : 2.6);
    if (ob.type === 'speed_breaker') this.isGrounded = false;
    this.bottleTiltVel += (Math.random() < 0.5 ? -1 : 1) * (1.8 + meta.severity * 0.55);

    this.showToast(
      `-${spillAmt}ml Oil Gir Gaya!`,
      ob.type === 'speed_breaker' && this.braking ? 'Brake se kam gira!' : meta.label,
      'warn'
    );
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.totalTime += dt;

    if (!this.paused) {
      this.update(dt);
    }
    this.renderer.render(this.scene, this.camera);
  };

  private update(dt: number): void {
    // --- Ambient animated backdrop on Start / Fill / Cap / Finish screens ---
    if (this.phase === 'start' || this.phase === 'fill') {
      this.rider.root.visible = false;
      const idleScroll = dt * 6.5;
      this.scrollStreet(idleScroll);
      this.wheelSpin += idleScroll * 1.1;
      this.rider.frontWheel.rotation.x = -this.wheelSpin;
      this.rider.rearWheel.rotation.x = -this.wheelSpin;
      this.rider.root.position.set(0, 0, 0);
      this.rider.bikeGroup.position.y = Math.sin(this.totalTime * 7) * 0.025;
      this.rider.bottlePivot.rotation.z = Math.sin(this.totalTime * 2.2) * 0.08;
      this.rider.bottleLiquid.scale.y = 1;
      this.rider.bottleLiquid.position.y = 0.24;

      const aspect = this.camera.aspect;
      this.camera.position.set(
        Math.sin(this.totalTime * 0.35) * 1.4,
        aspect < 0.85 ? 4.8 : 4.1,
        aspect < 0.85 ? 9.4 : 8.6
      );
      this.camera.lookAt(0, 2.3, -24);
      this.animateDustMotes(dt, idleScroll);
      return;
    }

    if (this.phase === 'cap' || this.phase === 'finish') {
      this.sound.updateEngine(false, 0, false);
      this.rider.root.position.set(this.riderX * 0.35, 0, 0);
      this.rider.bikeGroup.rotation.set(0, 0, 0);
      this.rider.bottlePivot.rotation.set(0, 0, Math.sin(this.totalTime * 1.8) * 0.04);
      const oilFrac = Math.max(0.08, this.oilMl / MAX_OIL_ML);
      this.rider.bottleLiquid.scale.y = oilFrac;
      this.rider.bottleLiquid.position.y = 0.01 + 0.27 * oilFrac;
      // Gentle celebratory camera framing under the grand Zulfaya Arch
      this.camera.position.lerp(new THREE.Vector3(Math.sin(this.totalTime * 0.4) * 0.8, 3.6, 8.2), dt * 3);
      this.camera.lookAt(0, 2.8, -14);
      this.updateParticles(dt);
      this.animateDustMotes(dt, dt * 1.5);
      return;
    }

    // --- ACTIVE STAGE 2: RIDE ---
    this.elapsedRide += dt;
    const progress = Math.min(1, this.distance / ROAD_LENGTH);
    const targetCruise = this.baseSpeed + (this.maxSpeed - this.baseSpeed) * Math.min(1, progress * 1.15);

    if (this.slowLeftS > 0) this.slowLeftS = Math.max(0, this.slowLeftS - dt);
    if (this.magnetLeftS > 0) this.magnetLeftS = Math.max(0, this.magnetLeftS - dt);
    if (this.rainLeftS > 0) this.rainLeftS = Math.max(0, this.rainLeftS - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.hitStagger > 0) this.hitStagger = Math.max(0, this.hitStagger - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    if (this.laneBufferTimer > 0) {
      this.laneBufferTimer = Math.max(0, this.laneBufferTimer - dt);
      if (this.laneBufferTimer === 0) this.laneBuffer = 0;
    }
    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0) this.toast = null;
    }

    const slowMult = this.slowLeftS > 0 ? 0.62 : 1.0;
    let desiredSpeed = this.braking ? 11.5 : targetCruise * slowMult;
    if (this.hitStagger > 0) desiredSpeed *= 0.6;
    this.speed += (desiredSpeed - this.speed) * Math.min(1, dt * (this.braking ? 9.5 : 4.2));

    const moveZ = this.speed * dt;
    this.distance += moveZ;

    // Update engine audio
    this.sound.updateEngine(true, this.speed / this.maxSpeed, this.braking);
    this.rider.brakeLightMat.emissiveIntensity = this.braking ? 2.4 : 0.6;

    // Scroll world street chunks
    this.scrollStreet(moveZ);

    // Smooth spring-damped lane steering
    const targetX = LANE_POSITIONS[this.lane];
    const diffX = targetX - this.riderX;
    this.riderVelX += diffX * 145 * dt;
    this.riderVelX *= Math.pow(0.0005, dt);
    this.riderX += this.riderVelX * dt;
    const clampedRoll = Math.max(-0.42, Math.min(0.42, -diffX * 0.22));
    this.bikeRoll += (clampedRoll - this.bikeRoll) * Math.min(1, dt * 13);

    // Jump physics & ground shadow tracking
    if (!this.isGrounded) {
      this.riderVelY -= 33 * dt;
      this.riderY += this.riderVelY * dt;
      if (this.riderY <= 0) {
        this.riderY = 0;
        this.riderVelY = 0;
        this.isGrounded = true;
        this.bikePitch = -0.14;
        this.bottleTiltVel += (Math.random() < 0.5 ? -1 : 1) * 0.72;
        this.spawnDustPuff(7);
        this.tryApplyBufferedJump();
      }
    } else {
      // Subtle cobblestone road vibration bounce
      this.bikePitch += (0 - this.bikePitch) * Math.min(1, dt * 10);
    }

    const cobbleBump = this.isGrounded
      ? Math.sin(this.totalTime * 19) * 0.018 + Math.sin(this.totalTime * 31) * 0.01
      : 0;
    this.rider.root.position.set(this.riderX, 0, 0);
    this.rider.bikeGroup.position.y = this.riderY + cobbleBump;
    this.rider.bikeGroup.rotation.z = this.bikeRoll;
    this.rider.bikeGroup.rotation.x = this.bikePitch;
    this.rider.bodyGroup.rotation.z = -this.bikeRoll * 0.35;

    // Shadow shrinks & softens with airtime
    const shadowScale = Math.max(0.42, 1.0 - this.riderY * 0.16);
    this.rider.shadowMesh.scale.set(shadowScale, shadowScale, 1);
    (this.rider.shadowMesh.material as THREE.MeshBasicMaterial).opacity = 0.76 * shadowScale;

    this.wheelSpin += moveZ * 1.15;
    this.rider.frontWheel.rotation.x = -this.wheelSpin;
    this.rider.rearWheel.rotation.x = -this.wheelSpin;

    // --- ACTIVE BOTTLE BALANCE PHYSICS ---
    const isRaining = this.rainLeftS > 0;
    const roadDisturbance =
      (Math.sin(this.totalTime * 2.1) * 0.36 + Math.cos(this.totalTime * 3.7) * 0.24) *
      (isRaining ? 2.1 : 1.0) *
      (this.braking ? 0.38 : 1.0) *
      slowMult;
    const playerCounter = (this.balanceInput + this.sensorTilt * 0.9) * 3.25;
    // Gentle self-centering spring + inertia so it feels organic & fair!
    this.bottleTiltVel += (roadDisturbance + playerCounter - this.bottleTilt * 1.55) * dt;
    // Braking & slow-zone actively dampen slosh
    const damp = this.braking || this.slowLeftS > 0 ? 0.02 : 0.12;
    this.bottleTiltVel *= Math.pow(damp, dt);
    this.bottleTilt += this.bottleTiltVel * dt;
    this.bottleTilt = Math.max(-1, Math.min(1, this.bottleTilt));

    this.rider.bottlePivot.rotation.z = -this.bottleTilt * 0.85;
    this.rider.bottlePivot.rotation.x = Math.sin(this.totalTime * 8) * 0.04;

    // Update red oil level inside raised 3D bottle
    const oilFrac = Math.max(0.06, this.oilMl / MAX_OIL_ML);
    this.rider.bottleLiquid.scale.y = oilFrac;
    this.rider.bottleLiquid.position.y = 0.01 + 0.27 * oilFrac;

    // Continuous micro-spill if tilted far past danger zone (> 0.68)!
    if (Math.abs(this.bottleTilt) > 0.68 && this.oilMl > 0) {
      this.isSpilling = true;
      const severity = (Math.abs(this.bottleTilt) - 0.68) / 0.32;
      const drain = (3.5 + severity * 5.2) * dt;
      this.spillAccumulator += drain;
      this.dripTimer -= dt;
      if (this.dripTimer <= 0) {
        this.spawnOilDrops(2, 0.72 + severity * 0.4);
        this.dripTimer = 0.14;
      }
      if (this.spillAccumulator >= 1) {
        const lost = Math.floor(this.spillAccumulator);
        this.spillAccumulator -= lost;
        this.oilMl = Math.max(0, this.oilMl - lost);
      }
    } else {
      this.isSpilling = false;
    }

    // Periodic rear dust puffs & tire wake
    this.exhaustTimer -= dt;
    if (this.isGrounded && this.exhaustTimer <= 0) {
      this.spawnDustPuff(1);
      this.exhaustTimer = this.braking ? 0.14 : 0.08;
    }

    // Shield pulse
    if (this.hasShield) {
      this.rider.shieldMesh.visible = true;
      this.rider.shieldMesh.rotation.y += dt * 2.2;
      const s = 1 + Math.sin(this.totalTime * 5) * 0.05;
      this.rider.shieldMesh.scale.set(s, s, s);
    }

    // Rain streaks update
    this.rainLines.visible = isRaining;
    if (isRaining) {
      const posAttr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i += 2) {
        let y = posAttr.getY(i) - 24 * dt;
        let x = posAttr.getX(i) - 3.2 * dt;
        if (y < 0) {
          y = 13 + Math.random() * 2;
          x = (Math.random() - 0.5) * 18;
        }
        posAttr.setXY(i, x, y);
        posAttr.setXY(i + 1, x - 0.16, y - 1.15);
      }
      posAttr.needsUpdate = true;
    }

    // Spawn waves & power-ups
    if (this.distance >= this.nextSpawnZ) this.spawnObstacleWave();
    if (this.distance >= this.nextPowerZ) this.spawnPowerUp();

    // Bring in Grand Destination Arch smoothly as finish approaches!
    if (!this.archPlaced && this.distance >= ROAD_LENGTH - 125) {
      this.archPlaced = true;
      this.archGroup.visible = true;
      this.archGroup.position.set(0, 0, -(ROAD_LENGTH - this.distance));
    }
    if (this.archPlaced) {
      this.archGroup.position.z = -(ROAD_LENGTH - this.distance);
    }

    // Update obstacles + collisions + near-miss detection
    let activeWarning: HudSnapshot['warning'] = null;
    let closestWarnZ = -999;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];
      ob.z += moveZ - ob.speed * dt;
      ob.animPhase += dt;

      if (ob.type === 'goat') {
        ob.crossX += ob.crossDir * 2.15 * dt;
        if (ob.crossX > 4.2 || ob.crossX < -4.2) {
          ob.crossDir *= -1;
          ob.mesh.rotation.y = ob.crossDir > 0 ? 0 : Math.PI;
        }
        ob.mesh.position.x = ob.crossX;
        ob.mesh.position.y = Math.abs(Math.sin(ob.animPhase * 9)) * 0.12;
      } else if (ob.type === 'baraat') {
        ob.mesh.position.y = Math.abs(Math.sin(ob.animPhase * 6.5)) * 0.18;
        ob.mesh.rotation.y = Math.sin(ob.animPhase * 2.4) * 0.08;
      } else if (ob.type === 'rickshaw') {
        // Subtle wobble of Lahore auto-rickshaw
        ob.mesh.rotation.z = Math.sin(ob.animPhase * 5.2) * 0.035;
      }

      if (ob.beacon) {
        const blink = Math.sin(this.totalTime * 11 + ob.id) > 0;
        (ob.beacon.material as THREE.MeshStandardMaterial).emissiveIntensity = blink ? 2.4 : 0.35;
      }

      ob.mesh.position.z = ob.z;

      // Audio cues as iconic obstacles come into sight
      if (!ob.warned && ob.z > -54 && ob.z < -26) {
        ob.warned = true;
        if (ob.type === 'rickshaw') this.sound.playHorn('rickshaw');
        else if (ob.type === 'truck') this.sound.playHorn('truck');
        else if (ob.type === 'goat') this.sound.playGoat();
        else if (ob.type === 'baraat') this.sound.playDhol();
      }

      // Warning ribbon for closest upcoming obstacle 10–62 units ahead
      if (!ob.hit && ob.z < -5 && ob.z > -62 && ob.z > closestWarnZ) {
        closestWarnZ = ob.z;
        const meta = OBSTACLE_CATALOG[ob.type];
        activeWarning = { label: meta.label, ribbon: meta.ribbon, severity: meta.severity };
      }

      // Collision check
      const zHit = Math.abs(ob.z) < ob.halfLength + 0.95;
      if (!ob.hit && zHit && this.invulnTimer <= 0) {
        const meta = OBSTACLE_CATALOG[ob.type];
        const canJumpClear = meta.jumpable && this.riderY > 0.72;
        if (!canJumpClear) {
          if (meta.fullWidth) {
            this.applyCollision(ob);
          } else if (ob.type === 'goat') {
            if (Math.abs(this.riderX - ob.crossX) < 1.15) this.applyCollision(ob);
          } else {
            const laneX = LANE_POSITIONS[ob.lane];
            if (Math.abs(this.riderX - laneX) < 1.18) this.applyCollision(ob);
          }
        }
      }

      // Near-miss / Perfect-dodge combo feedback!
      if (!ob.hit && !ob.nearMissed && ob.z > 2.2 && ob.z < 5.5 && ob.type !== 'rain') {
        ob.nearMissed = true;
        const closeSide =
          ob.type === 'goat'
            ? Math.abs(this.riderX - ob.crossX) < 3.4
            : Math.abs(this.riderX - LANE_POSITIONS[ob.lane]) < 3.2;
        const jumpedOver = OBSTACLE_CATALOG[ob.type].jumpable && this.riderY > 0.5;
        if (closeSide || jumpedOver || ob.type === 'speed_breaker') {
          this.dodges += 1;
          this.combo += 1;
          if (this.combo > this.maxCombo) this.maxCombo = this.combo;
          this.fovPunch = Math.min(4.5, this.fovPunch + 1.8);
          this.sound.playNearMiss();
          if (this.combo >= 2) {
            this.showToast(`BAL BAL BACHE! x${this.combo}`, jumpedOver ? 'Clean Jump!' : 'Zabardast Dodge', 'good');
          }
        }
      }

      // Cull behind camera
      if (ob.z > 16) {
        this.scene.remove(ob.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    // Update power-ups & magnet attraction
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const pu = this.powerUps[i];
      pu.z += moveZ;
      pu.phase += dt;
      pu.mesh.position.z = pu.z;
      pu.mesh.position.y = 1.18 + Math.sin(pu.phase * 4) * 0.22;
      pu.mesh.rotation.y += dt * 2.4;

      if (this.magnetLeftS > 0 && pu.type === 'herb' && pu.z > -22 && pu.z < 3) {
        pu.mesh.position.x += (this.riderX - pu.mesh.position.x) * Math.min(1, dt * 8);
      } else {
        pu.mesh.position.x = LANE_POSITIONS[pu.lane];
      }

      if (!pu.collected && Math.abs(pu.z) < 1.6 && Math.abs(pu.mesh.position.x - this.riderX) < 1.45) {
        pu.collected = true;
        this.sound.playPowerUp(pu.type);
        this.sound.vibrate(25);
        if (pu.type === 'herb') {
          const prev = this.oilMl;
          this.oilMl = Math.min(MAX_OIL_ML, this.oilMl + 12);
          this.showToast(`+${Math.max(4, Math.round(this.oilMl - prev))}ml Jadi Booti!`, 'Oil refill ho gaya', 'power');
        } else if (pu.type === 'shield') {
          this.hasShield = true;
          this.showToast('Hifaazat Shield!', 'Agli takkar se bacho ge', 'power');
        } else if (pu.type === 'slow') {
          this.slowLeftS = 5.0;
          this.showToast('Slow Zone!', '5s aasaan control', 'power');
        } else {
          this.magnetLeftS = 6.5;
          this.showToast('Cap Magnet!', 'Herb drops khinch lo', 'power');
        }
        this.scene.remove(pu.mesh);
        this.powerUps.splice(i, 1);
        continue;
      }

      if (pu.z > 14) {
        this.scene.remove(pu.mesh);
        this.powerUps.splice(i, 1);
      }
    }

    this.updateParticles(dt);
    this.animateDustMotes(dt, moveZ * 0.4);

    // Dynamic chase camera: crisp forward readability + subtle shake & FOV punch
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 2.4);
    if (this.fovPunch > 0) this.fovPunch = Math.max(0, this.fovPunch - dt * 7.5);
    const sx = (Math.random() - 0.5) * this.screenShake * 0.65;
    const sy = (Math.random() - 0.5) * this.screenShake * 0.45;
    const isPort = this.camera.aspect < 0.85;
    const baseFov = isPort ? 60 : 48;
    const speedFov = (this.speed / this.maxSpeed) * 3.5 + this.fovPunch;
    this.camera.fov += (baseFov + speedFov - this.camera.fov) * Math.min(1, dt * 6);
    this.camera.updateProjectionMatrix();

    const camX = this.riderX * 0.42 + sx;
    const camY = (isPort ? 5.0 : 4.35) + this.riderY * 0.25 + sy;
    const camZ = isPort ? 9.1 : 8.2;
    this.camera.position.lerp(new THREE.Vector3(camX, camY, camZ), Math.min(1, dt * 10));
    this.camera.lookAt(this.riderX * 0.26, 2.0 + this.riderY * 0.15, -24);

    // Check arrival at destination arch!
    if (this.distance >= ROAD_LENGTH) {
      this.phase = 'cap';
      this.sound.updateEngine(false, 0, false);
      this.sound.playFanfare();
      this.sound.vibrate([60, 40, 120]);
      this.rider.capGroup.visible = true;
      this.rainLines.visible = false;
      this.triggerConfettiBurst();
      this.onFinishRide(this.oilMl, {
        maxCombo: this.maxCombo,
        dodges: this.dodges,
        elapsedS: Math.round(this.elapsedRide),
      });
      return;
    }

    // Throttled HUD updates (~20Hz) keep DOM feather-light on mobile!
    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.05;
      this.emitHud(activeWarning);
    }
  }

  private scrollStreet(dz: number): void {
    for (const c of this.chunks) {
      c.z += dz;
      if (c.z > 32) {
        c.z -= CHUNK_LEN * NUM_CHUNKS;
      }
      c.group.position.z = c.z;
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.spin !== 0) {
        p.mesh.rotation.x += p.spin * dt;
        p.mesh.rotation.z += p.spin * 0.7 * dt;
      }
      const t = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(p.scale0 * t);
    }
  }

  private animateDustMotes(dt: number, dz: number): void {
    const pos = this.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let z = pos.getZ(i) + dz * 0.65;
      let y = pos.getY(i) + Math.sin(this.totalTime + i) * dt * 0.25;
      if (z > 10) {
        z = -68 - Math.random() * 10;
        y = 1.0 + Math.random() * 9;
      }
      pos.setY(i, y);
      pos.setZ(i, z);
    }
    pos.needsUpdate = true;
  }

  private emitHud(warning: HudSnapshot['warning'] = null): void {
    const progressPct = Math.min(100, Math.round((this.distance / ROAD_LENGTH) * 100));
    const estRemaining = Math.max(0, Math.round((ROAD_LENGTH - this.distance) / Math.max(18, this.baseSpeed)));
    this.onHud({
      oilMl: Math.round(this.oilMl),
      timeLeftS: estRemaining,
      elapsedS: Math.round(this.elapsedRide),
      progressPct,
      speedKmh: Math.round(this.speed * 2.2),
      bottleTilt: this.bottleTilt,
      isSpilling: this.isSpilling,
      isBraking: this.braking,
      isJumping: !this.isGrounded,
      isRaining: this.rainLeftS > 0,
      hasShield: this.hasShield,
      slowLeftS: this.slowLeftS,
      magnetLeftS: this.magnetLeftS,
      combo: this.combo,
      maxCombo: this.maxCombo,
      dodges: this.dodges,
      warning,
      toast: this.toast,
      paused: this.paused,
      isPortrait: this.camera.aspect < 0.85,
    });
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.cleanupResize();
    this.sound.updateEngine(false, 0, false);
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
