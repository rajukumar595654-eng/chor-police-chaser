import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from '../audio/SoundEngine';
import {
  BiomeType,
  CollectibleKind,
  GameCallbacks,
  GamePhase,
  GameSettings,
  InventoryCounts,
  WeaponKind,
} from '../types/game';
import {
  animateHumanRun,
  animateHumanWalk,
  applyRagdollPose,
  createBirdProp,
  createCityBuilding,
  createCollectibleMesh,
  createHumanCharacter,
  createJungleTree,
  createKhandarRuin,
  createMonkeyProp,
  createObstacleMesh,
  createWeaponMesh,
  HumanRig,
  ObstacleKind,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';

const LANE_X = [-2.4, 0, 2.4] as const;
const SEGMENT_LEN = 18;
const SEGMENT_COUNT = 14;
const GRAVITY = 36;
const JUMP_VELOCITY = 13.8;
const BIOME_LENGTH_M = 216; // 12 segments per biome

interface RoadSegment {
  group: THREE.Group;
  zStart: number; // +Z edge; segment spans [zStart - SEGMENT_LEN, zStart]
  biome: BiomeType;
  isGap: boolean;
  isCollapsing: boolean;
  collapseProgress: number;
  deckMesh: THREE.Mesh;
  leftRail: THREE.Group;
  rightRail: THREE.Group;
  scenery: THREE.Group;
  waterPlane: THREE.Mesh;
  monkeys: THREE.Group[];
  birds: THREE.Group[];
}

interface ActiveObstacle {
  mesh: THREE.Group;
  kind: ObstacleKind;
  lane: number;
  z: number;
  minY: number;
  maxY: number;
  hitByBoy: boolean;
  hitByChor: boolean;
  dogPhase: number;
}

interface ActiveCollectible {
  mesh: THREE.Group;
  kind: CollectibleKind;
  lane: number;
  z: number;
  baseY: number;
  collected: boolean;
}

interface ActiveWeapon {
  mesh: THREE.Group;
  kind: WeaponKind;
  lane: number;
  z: number;
  consumed: boolean;
}

interface ActiveProjectile {
  mesh: THREE.Group;
  kind: WeaponKind;
  x: number;
  y: number;
  z: number;
  spin: number;
  active: boolean;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  active: boolean;
}

interface SpeedLine {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  zOffset: number;
  speed: number;
}

const _camTarget = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function biomeAtMeters(meters: number): BiomeType {
  const idx = Math.floor((meters % (BIOME_LENGTH_M * 4)) / BIOME_LENGTH_M);
  if (idx === 0) return 'city';
  if (idx === 1) return 'bridge';
  if (idx === 2) return 'jungle';
  return 'khandar';
}

export class ChorPoliceEngine {
  private container: HTMLElement;
  private callbacks: GameCallbacks;
  private sound: SoundEngine;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private textures: ProceduralTextureSet;

  // Characters
  private boyRig: HumanRig;
  private gfRig: HumanRig;
  private chorRig: HumanRig;

  // Slap shock indicator above GF
  private slapShockGroup: THREE.Group;
  // Stagger timer indicator above Chor
  private staggerHalo: THREE.Mesh;

  // Dynamic world pools
  private segments: RoadSegment[] = [];
  private obstacles: ActiveObstacle[] = [];
  private collectibles: ActiveCollectible[] = [];
  private weapons: ActiveWeapon[] = [];
  private projectiles: ActiveProjectile[] = [];
  private particles: Particle[] = [];
  private speedLines: SpeedLine[] = [];

  // Shared particle/line geometries
  private particleGeo = new THREE.SphereGeometry(0.11, 6, 6);
  private dustMat = new THREE.MeshBasicMaterial({ color: 0xe7d3b5 });
  private waterMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  private sparkleMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  private hitMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  // Settings & Game State
  private settings: GameSettings = {
    sound: true,
    music: true,
    difficulty: 'medium',
    vibration: true,
    graphics: 'high',
  };

  private phase: GamePhase = 'home';
  private introTime = 0;
  private slapPlayed = false;

  // Boy state
  private boyLane = 1;
  private boyX = 0;
  private boyY = 0;
  private boyZ = 0;
  private boyVy = 0;
  private boyRunPhase = 0;
  private boyStepHalf = 0;
  private boySlideTimer = 0;
  private boyKickTimer = 0;
  private boyRagdollTimer = 0;
  private boyRagdollWater = false;
  private jumpBufferTimer = 0;
  private slideBufferTimer = 0;

  // Girlfriend state (stays in city at intro spot)
  private gfZ = 0;
  private gfX = 0.65;
  private gfSlapReact = 0;

  // Chor state
  private chorLane = 1;
  private chorX = 0;
  private chorY = 0;
  private chorZ = -48;
  private chorVy = 0;
  private chorRunPhase = 0;
  private chorSlideTimer = 0;
  private chorRagdollTimer = 0;
  private chorStaggerTimer = 0;
  private chorHits = 0;
  private chorLostForever = false;

  // World spawning cursors (negative Z advances forward)
  private nextSegmentZ = SEGMENT_LEN * 2;
  private nextObstacleZ = -42;
  private nextCollectibleZ = -24;
  private startZ = 0;
  private nextWeaponAtMeters = 165;
  private lastWeaponKicked: WeaponKind | null = null;

  // Camera & Juice
  private camShake = 0;
  private hitstopTimer = 0;
  private hudThrottle = 0;
  private winDelayTimer = 0;
  private pendingWin = false;
  private catchReason: 'proximity' | 'double_hit' | null = null;
  private catchElapsed = 0;

  private runLoot: InventoryCounts = { gift: 0, coin: 0, diamond: 0, mango: 0, star: 0 };

  // Loop
  private frameId = 0;
  private lastTime = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    callbacks: GameCallbacks,
    sound: SoundEngine,
    initialSettings: GameSettings,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.sound = sound;
    this.settings = { ...initialSettings };
    this.isSoftwareGl = detectSoftwareGl();

    // Renderer setup following Three.js skill standards
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, this.settings.graphics === 'high' ? 2 : 1.25),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    // Scene & bright sunny sky
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7dd3fc);
    this.scene.fog = new THREE.Fog(0xbae6fd, 58, 175);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera
    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.2, 240);

    // Studio Daylight Rig (warm sun key + cool hemisphere fill)
    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0xa16207, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.85);
    this.sunLight.position.set(16, 28, 18);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 95;
    const d = 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Textures
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Characters
    this.boyRig = createHumanCharacter('boy', this.textures);
    this.gfRig = createHumanCharacter('girlfriend', this.textures);
    this.chorRig = createHumanCharacter('chor', this.textures);
    this.scene.add(this.boyRig.root, this.gfRig.root, this.chorRig.root);

    // Slap shock cartoon burst
    this.slapShockGroup = new THREE.Group();
    const starMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), starMat);
      const a = (i / 4) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32);
      this.slapShockGroup.add(s);
    }
    this.slapShockGroup.visible = false;
    this.gfRig.root.add(this.slapShockGroup);
    this.slapShockGroup.position.y = 2.05;

    // Chor stagger spinning warning halo
    this.staggerHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.045, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xef4444 }),
    );
    this.staggerHalo.rotation.x = Math.PI / 2;
    this.staggerHalo.position.y = 2.05;
    this.staggerHalo.visible = false;
    this.chorRig.root.add(this.staggerHalo);

    // Pre-allocate Particle Pool (48)
    for (let i = 0; i < 48; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, this.dustMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.5, active: false });
    }

    // Pre-allocate Wind Speed Lines (20)
    const lineGeo = new THREE.BoxGeometry(0.035, 0.035, 4.2);
    const lineMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.35,
    });
    for (let i = 0; i < 20; i++) {
      const mesh = new THREE.Mesh(lineGeo, lineMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.speedLines.push({
        mesh,
        x: (Math.random() > 0.5 ? 1 : -1) * (3.2 + Math.random() * 4.5),
        y: 0.7 + Math.random() * 3.8,
        zOffset: -Math.random() * 24,
        speed: 22 + Math.random() * 18,
      });
    }

    // Build initial road world
    this.resetWorldToHome();

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    this.lastTime = performance.now();
    this.tick();
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public applySettings(newSettings: GameSettings) {
    this.settings = { ...newSettings };
    this.sound.setSettings(newSettings.sound, newSettings.music);
    if (!this.isSoftwareGl) {
      this.renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, newSettings.graphics === 'high' ? 2 : 1.25),
      );
      this.sunLight.castShadow = newSettings.graphics === 'high';
    }
  }

  private vibrate(ms: number | number[]) {
    if (this.settings.vibration && typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(ms);
      } catch {
        // Ignore on unsupported browsers
      }
    }
  }

  // ==========================================
  // INPUT HANDLERS (Swipe + Keyboard)
  // ==========================================

  public swipeLeft() {
    if (this.phase !== 'playing' || this.boyRagdollTimer > 0) return;
    this.boyLane = Math.max(0, this.boyLane - 1);
  }

  public swipeRight() {
    if (this.phase !== 'playing' || this.boyRagdollTimer > 0) return;
    this.boyLane = Math.min(2, this.boyLane + 1);
  }

  public swipeUp() {
    if (this.phase !== 'playing' || this.boyRagdollTimer > 0) return;
    this.jumpBufferTimer = 0.14;
  }

  public swipeDown() {
    if (this.phase !== 'playing' || this.boyRagdollTimer > 0) return;
    this.slideBufferTimer = 0.14;
  }

  // ==========================================
  // STATE FLOW
  // ==========================================

  public resetToHome() {
    this.sound.stopMusic();
    this.resetWorldToHome();
    this.phase = 'home';
    this.callbacks.onPhaseChange('home', { ...this.runLoot });
    this.emitHud(true);
  }

  public startNewRun() {
    this.sound.unlock();
    this.resetWorldToHome();
    this.phase = 'intro';
    this.introTime = 0;
    this.slapPlayed = false;
    this.sound.startMusic();
    this.callbacks.onPhaseChange('intro', { ...this.runLoot });
    this.emitHud(true);
  }

  private clearDynamicWorld() {
    for (const seg of this.segments) this.scene.remove(seg.group);
    this.segments = [];
    for (const ob of this.obstacles) this.scene.remove(ob.mesh);
    this.obstacles = [];
    for (const col of this.collectibles) this.scene.remove(col.mesh);
    this.collectibles = [];
    for (const w of this.weapons) this.scene.remove(w.mesh);
    this.weapons = [];
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
    for (const pt of this.particles) {
      pt.active = false;
      pt.mesh.visible = false;
    }
  }

  private resetWorldToHome() {
    this.clearDynamicWorld();

    this.boyLane = 1;
    this.boyX = -0.55; // Walks slightly left alongside Girlfriend on home screen
    this.boyY = 0;
    this.boyZ = 0;
    this.boyVy = 0;
    this.boyRunPhase = 0;
    this.boySlideTimer = 0;
    this.boyKickTimer = 0;
    this.boyRagdollTimer = 0;
    this.boyRagdollWater = false;
    this.jumpBufferTimer = 0;
    this.slideBufferTimer = 0;

    this.gfX = 0.65;
    this.gfZ = 0;
    this.gfSlapReact = 0;
    if (this.gfRig.heldBag) this.gfRig.heldBag.visible = true;
    this.gfRig.root.visible = true;
    this.gfRig.root.rotation.set(0, 0, 0);
    this.slapShockGroup.visible = false;

    this.chorLane = 1;
    this.chorX = 0.7;
    this.chorY = 0;
    this.chorZ = 8.5; // Starts BEHIND Boy & GF, sneaks/sprints in during intro!
    this.chorVy = 0;
    this.chorRunPhase = 0;
    this.chorSlideTimer = 0;
    this.chorRagdollTimer = 0;
    this.chorStaggerTimer = 0;
    this.chorHits = 0;
    this.chorLostForever = false;
    if (this.chorRig.heldBag) this.chorRig.heldBag.visible = false;
    if (this.chorRig.handcuffs) this.chorRig.handcuffs.visible = false;
    this.chorRig.root.rotation.set(0, 0, 0);
    this.staggerHalo.visible = false;

    this.boyRig.root.position.set(this.boyX, 0, this.boyZ);
    this.boyRig.root.rotation.set(0, 0, 0);
    this.gfRig.root.position.set(this.gfX, 0, this.gfZ);
    this.chorRig.root.position.set(this.chorX, 0, this.chorZ);

    this.startZ = 0;
    this.nextSegmentZ = SEGMENT_LEN * 2;
    this.nextObstacleZ = -54;
    this.nextCollectibleZ = -34;
    this.nextWeaponAtMeters = 160 + Math.random() * 35; // 160-195m rare spawn
    this.lastWeaponKicked = null;
    this.camShake = 0;
    this.hitstopTimer = 0;
    this.pendingWin = false;
    this.winDelayTimer = 0;
    this.catchReason = null;
    this.catchElapsed = 0;

    this.runLoot = { gift: 0, coin: 0, diamond: 0, mango: 0, star: 0 };

    // Spawn initial 14 segments
    for (let i = 0; i < SEGMENT_COUNT; i++) {
      this.spawnNextSegment(i < 5); // First 5 segments safe city road for intro
    }

    this.camera.position.set(0, 2.75, 5.6);
    this.camera.lookAt(0, 1.45, -8);
  }

  // ==========================================
  // PROCEDURAL SEGMENT & OBSTACLE SPAWNER
  // ==========================================

  private spawnNextSegment(safeZone = false) {
    const zStart = this.nextSegmentZ;
    const zCenter = zStart - SEGMENT_LEN / 2;
    const distMeters = Math.max(0, Math.round(this.startZ - zCenter));
    const biome = safeZone ? 'city' : biomeAtMeters(distMeters);

    const group = new THREE.Group();
    group.position.set(0, 0, zCenter);

    // Determine bridge hazards (collapsing plank or river jump gap)
    const isGap = !safeZone && biome === 'bridge' && Math.random() < 0.24;
    const isCollapsing = !safeZone && biome === 'bridge' && !isGap && Math.random() < 0.35;

    // Road / Bridge / Trail / Khandar deck
    const roadTex =
      biome === 'city'
        ? this.textures.cityRoad
        : biome === 'bridge'
          ? this.textures.woodenBridge
          : biome === 'jungle'
            ? this.textures.junglePath
            : this.textures.khandarStone;

    const deckLen = isGap ? SEGMENT_LEN - 4.4 : SEGMENT_LEN;
    const deckGeo = new THREE.BoxGeometry(8.6, 0.5, deckLen);
    const deckMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: biome === 'bridge' ? 0.85 : 0.78,
      metalness: 0.04,
    });
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    deckMesh.position.y = -0.25;
    if (isGap) {
      // Shift deck back slightly leaving a 4.4m river jump gap at the front (-Z) edge
      deckMesh.position.z = 2.2;
    }
    deckMesh.receiveShadow = true;
    group.add(deckMesh);

    // Side environment / ground plane
    const groundColor =
      biome === 'city'
        ? 0xd6b48c
        : biome === 'bridge'
          ? 0x0ea5e9
          : biome === 'jungle'
            ? 0x2f6b29
            : 0xb08d57;

    const waterPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(78, SEGMENT_LEN),
      biome === 'bridge'
        ? new THREE.MeshStandardMaterial({
            map: this.textures.riverWater,
            roughness: 0.18,
            metalness: 0.15,
          })
        : new THREE.MeshStandardMaterial({ color: groundColor, roughness: 0.95 }),
    );
    waterPlane.rotation.x = -Math.PI / 2;
    waterPlane.position.y = biome === 'bridge' ? -2.2 : -0.04;
    waterPlane.receiveShadow = true;
    group.add(waterPlane);

    const leftRail = new THREE.Group();
    const rightRail = new THREE.Group();
    const scenery = new THREE.Group();
    const monkeys: THREE.Group[] = [];
    const birds: THREE.Group[] = [];

    if (biome === 'bridge') {
      // Wooden side railings
      const railMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.88 });
      for (const side of [-1, 1]) {
        const targetGroup = side < 0 ? leftRail : rightRail;
        const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, SEGMENT_LEN), railMat);
        topBar.position.set(side * 4.25, 1.05, 0);
        topBar.castShadow = true;
        targetGroup.add(topBar);

        for (let pz = -6; pz <= 6; pz += 4) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.25, 0.26), railMat);
          post.position.set(side * 4.25, 0.55, pz);
          post.castShadow = true;
          targetGroup.add(post);
        }
      }
      // Occasional bird flying above river
      if (Math.random() < 0.45) {
        const bird = createBirdProp();
        bird.position.set((Math.random() - 0.5) * 9, 4.4 + Math.random() * 2, 0);
        scenery.add(bird);
        birds.push(bird);
      }
    } else if (biome === 'city') {
      const palette = [0xfef08a, 0xfdba74, 0xfda4af, 0x93c5fd, 0xc4b5fd];
      for (const side of [-1, 1]) {
        const bHeight = 5.5 + Math.random() * 4.5;
        const b = createCityBuilding(
          palette[Math.floor(Math.random() * palette.length)],
          bHeight,
        );
        b.position.set(side * 7.4, 0, (Math.random() - 0.5) * 3);
        b.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        scenery.add(b);

        if (Math.random() < 0.6) {
          const tree = createJungleTree(0.75);
          tree.position.set(side * 5.2, 0, 5.2);
          scenery.add(tree);
        }
      }
    } else if (biome === 'jungle') {
      for (const side of [-1, 1]) {
        for (let tz = -5; tz <= 5; tz += 5) {
          const tree = createJungleTree(0.95 + Math.random() * 0.45);
          tree.position.set(side * (5.6 + Math.random() * 2.5), 0, tz);
          scenery.add(tree);
        }
      }
      // Animated monkey sitting on roadside branch/post
      if (Math.random() < 0.5) {
        const side = Math.random() > 0.5 ? 1 : -1;
        const perch = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.22, 2.2, 8),
          new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 }),
        );
        perch.position.set(side * 4.8, 1.1, 0);
        scenery.add(perch);

        const monkey = createMonkeyProp();
        monkey.position.set(side * 4.8, 2.2, 0);
        monkey.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        scenery.add(monkey);
        monkeys.push(monkey);
      }
      if (Math.random() < 0.5) {
        const bird = createBirdProp();
        bird.position.set((Math.random() - 0.5) * 7, 5.2, 0);
        scenery.add(bird);
        birds.push(bird);
      }
    } else {
      // Old Khandar Ruins
      for (const side of [-1, 1]) {
        const ruin = createKhandarRuin(Math.random() < 0.45);
        ruin.position.set(side * 5.6, 0, -2 + Math.random() * 4);
        if (side > 0) ruin.rotation.y = Math.PI;
        scenery.add(ruin);
      }
      if (Math.random() < 0.35) {
        const monkey = createMonkeyProp();
        monkey.position.set(-5.6, 4.95, 0);
        monkey.rotation.y = Math.PI / 2;
        scenery.add(monkey);
        monkeys.push(monkey);
      }
      if (Math.random() < 0.4) {
        const bird = createBirdProp();
        bird.position.set((Math.random() - 0.5) * 8, 5.0, 0);
        scenery.add(bird);
        birds.push(bird);
      }
    }

    group.add(leftRail, rightRail, scenery);
    this.scene.add(group);

    this.segments.push({
      group,
      zStart,
      biome,
      isGap,
      isCollapsing,
      collapseProgress: 0,
      deckMesh,
      leftRail,
      rightRail,
      scenery,
      waterPlane,
      monkeys,
      birds,
    });

    this.nextSegmentZ -= SEGMENT_LEN;

    // Populate obstacles, collectibles & rare weapons if not safeZone
    if (!safeZone && !isGap) {
      this.populateSegmentEntities(zStart, zStart - SEGMENT_LEN, biome);
    } else if (isGap) {
      // Helpful jump arc of coins over the river gap!
      const lane = Math.floor(Math.random() * 3);
      for (let k = 0; k < 3; k++) {
        const col = createCollectibleMesh('coin');
        const cz = zStart - SEGMENT_LEN + 1.1 + k * 1.1;
        const cy = 1.65 + Math.sin(((k + 0.5) / 3) * Math.PI) * 1.35;
        col.position.set(LANE_X[lane], cy, cz);
        this.scene.add(col);
        this.collectibles.push({
          mesh: col,
          kind: 'coin',
          lane,
          z: cz,
          baseY: cy,
          collected: false,
        });
      }
    }
  }

  private populateSegmentEntities(zStart: number, zEnd: number, biome: BiomeType) {
    const zMid = (zStart + zEnd) * 0.5;
    const distMeters = Math.max(0, this.startZ - zMid);

    // 1. Check Rare Weapon Spawn (only every 150-200m!)
    if (distMeters >= this.nextWeaponAtMeters) {
      const kinds: WeaponKind[] = ['football', 'ball', 'bottle', 'lathi'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const lane = Math.floor(Math.random() * 3);
      const mesh = createWeaponMesh(kind, this.textures);
      mesh.position.set(LANE_X[lane], 0, zMid);
      this.scene.add(mesh);
      this.weapons.push({ mesh, kind, lane, z: zMid, consumed: false });

      // Next weapon spacing: 150-195m (or ~148m if Chor already staggered so 2nd hit is reachable within 5s)
      const spacing = this.chorStaggerTimer > 0 ? 148 : 155 + Math.random() * 42;
      this.nextWeaponAtMeters = distMeters + spacing;
      return; // Keep weapon lane clean without overlapping obstacle
    }

    // 2. Spawn Obstacles
    const minSpacing =
      this.settings.difficulty === 'simple'
        ? 25
        : this.settings.difficulty === 'medium'
          ? 20
          : 16;

    if (zMid <= this.nextObstacleZ) {
      const lane = Math.floor(Math.random() * 3);
      let pool: ObstacleKind[] = ['stone', 'cart', 'barricade', 'dog'];
      if (biome === 'jungle') pool = ['stone', 'branch', 'branch', 'stone'];
      else if (biome === 'bridge') pool = ['stone', 'barricade'];
      else if (biome === 'khandar') pool = ['stone', 'barricade', 'branch'];
      else pool = ['cart', 'dog', 'stone', 'barricade'];

      const kind = pool[Math.floor(Math.random() * pool.length)];
      const mesh = createObstacleMesh(kind);
      mesh.position.set(LANE_X[lane], 0, zMid);
      this.scene.add(mesh);

      const isHighSlide = kind === 'branch' || kind === 'barricade';
      const minY = isHighSlide ? 1.1 : 0;
      const maxY = isHighSlide ? 2.45 : kind === 'cart' ? 1.28 : 1.05;

      this.obstacles.push({
        mesh,
        kind,
        lane,
        z: zMid,
        minY,
        maxY,
        hitByBoy: false,
        hitByChor: false,
        dogPhase: Math.random() * 6,
      });

      this.nextObstacleZ = zMid - minSpacing - Math.random() * 10;

      // Coin arc over jumpable obstacle!
      if (!isHighSlide && Math.random() < 0.7) {
        for (let k = -1; k <= 1; k++) {
          const cy = 1.9 - Math.abs(k) * 0.45;
          const cz = zMid + k * 1.4;
          const coin = createCollectibleMesh('coin');
          coin.position.set(LANE_X[lane], cy, cz);
          this.scene.add(coin);
          this.collectibles.push({
            mesh: coin,
            kind: 'coin',
            lane,
            z: cz,
            baseY: cy,
            collected: false,
          });
        }
      }
      return;
    }

    // 3. Collectibles trail (Coins, Mango, Diamond Heera, Star, Gift)
    if (zMid <= this.nextCollectibleZ) {
      const lane = Math.floor(Math.random() * 3);
      const roll = Math.random();
      let special: CollectibleKind = 'coin';
      if (roll < 0.06) special = 'gift';
      else if (roll < 0.16) special = 'diamond';
      else if (roll < 0.3) special = 'mango';
      else if (roll < 0.42) special = 'star';

      const count = special === 'coin' ? 4 : 1;
      for (let i = 0; i < count; i++) {
        const cz = zStart - 3 - i * 2.3;
        const kind = special;
        const mesh = createCollectibleMesh(kind);
        mesh.position.set(LANE_X[lane], 0.95, cz);
        this.scene.add(mesh);
        this.collectibles.push({
          mesh,
          kind,
          lane,
          z: cz,
          baseY: 0.95,
          collected: false,
        });
      }
      this.nextCollectibleZ = zMid - 18 - Math.random() * 10;
    }
  }

  // ==========================================
  // PARTICLES & AUTO-KICK
  // ==========================================

  private spawnBurst(x: number, y: number, z: number, kind: 'dust' | 'water' | 'sparkle' | 'hit', count = 12) {
    const mat =
      kind === 'water'
        ? this.waterMat
        : kind === 'sparkle'
          ? this.sparkleMat
          : kind === 'hit'
            ? this.hitMat
            : this.dustMat;
    let spawned = 0;
    for (const pt of this.particles) {
      if (!pt.active) {
        pt.active = true;
        pt.mesh.material = mat;
        pt.mesh.position.set(
          x + (Math.random() - 0.5) * 0.5,
          y + Math.random() * 0.4,
          z + (Math.random() - 0.5) * 0.5,
        );
        pt.mesh.scale.setScalar(0.8 + Math.random() * 0.9);
        pt.mesh.visible = true;
        pt.vx = (Math.random() - 0.5) * (kind === 'water' ? 6 : 4.5);
        pt.vy = 2.5 + Math.random() * (kind === 'water' ? 7.5 : 4.5);
        pt.vz = (Math.random() - 0.5) * 4.5;
        pt.life = 0;
        pt.maxLife = 0.42 + Math.random() * 0.3;
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  private launchAutoKick(weapon: ActiveWeapon) {
    weapon.consumed = true;
    this.scene.remove(weapon.mesh);
    this.boyKickTimer = 0.28;
    this.lastWeaponKicked = weapon.kind;
    this.sound.playKick();
    this.vibrate(30);

    const projMesh = createWeaponMesh(weapon.kind, this.textures);
    // Hide the ground halo ring on flying projectile
    const ring = projMesh.getObjectByName('haloRing');
    if (ring) ring.visible = false;
    projMesh.position.set(this.boyX, 0.65, this.boyZ - 0.6);
    this.scene.add(projMesh);

    this.projectiles.push({
      mesh: projMesh,
      kind: weapon.kind,
      x: this.boyX,
      y: 0.65,
      z: this.boyZ - 0.6,
      spin: 0,
      active: true,
    });

    // When hit #1 happens or kick launches, ensure a 2nd weapon is reachable within 5s if this was hit 0
    const currentMeters = Math.max(0, this.startZ - this.boyZ);
    if (this.chorHits === 0) {
      this.nextWeaponAtMeters = Math.min(this.nextWeaponAtMeters, currentMeters + 146);
    }
  }

  // ==========================================
  // MAIN SIMULATION LOOP
  // ==========================================

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);

    this.update(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number) {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.camShake > 0) {
      this.camShake = Math.max(0, this.camShake - dt * 3.2);
    }

    // Update particles
    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        pt.active = false;
        pt.mesh.visible = false;
        continue;
      }
      pt.vy -= 16 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.06, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      const s = 1 - pt.life / pt.maxLife;
      pt.mesh.scale.setScalar(s);
    }

    // Update ambient biome props (monkeys, birds, collapsing bridge planks)
    const timeSec = performance.now() * 0.001;
    for (const seg of this.segments) {
      for (const m of seg.monkeys) {
        const la = m.getObjectByName('leftArm');
        const ra = m.getObjectByName('rightArm');
        if (la && ra) {
          la.rotation.z = -0.6 + Math.sin(timeSec * 6 + seg.zStart) * 0.45;
          ra.rotation.z = 0.6 - Math.cos(timeSec * 6 + seg.zStart) * 0.45;
        }
        m.position.y = (seg.biome === 'khandar' ? 4.95 : 2.2) + Math.abs(Math.sin(timeSec * 3.5 + seg.zStart)) * 0.14;
      }
      for (const b of seg.birds) {
        const lw = b.getObjectByName('leftWing');
        const rw = b.getObjectByName('rightWing');
        if (lw && rw) {
          const flap = Math.sin(timeSec * 14 + seg.zStart) * 0.65;
          lw.rotation.z = flap;
          rw.rotation.z = -flap;
        }
        b.position.x += Math.sin(timeSec * 1.6 + seg.zStart) * 1.4 * dt;
      }

      if (seg.isCollapsing && this.phase === 'playing') {
        const distAhead = this.boyZ - (seg.zStart - SEGMENT_LEN / 2);
        if (distAhead < 14 && distAhead > -12) {
          seg.collapseProgress = Math.min(1, seg.collapseProgress + dt * 0.85);
          seg.deckMesh.position.y = -0.25 - seg.collapseProgress * 1.45;
          seg.deckMesh.rotation.x = seg.collapseProgress * 0.22;
        }
      }
    }

    if (this.phase === 'home') {
      this.updateHome(dt);
    } else if (this.phase === 'intro') {
      this.updateIntro(dt);
    } else if (this.phase === 'playing') {
      this.updatePlaying(dt);
    } else if (this.phase === 'won' || this.phase === 'lost') {
      this.updateEnd(dt);
    }

    // Recycle road segments behind camera
    this.recycleSegments();

    // Keep sunlight shadow frustum locked smoothly onto Boy
    this.sunLight.position.set(this.boyX + 16, 28, this.boyZ + 18);
    this.sunLight.target.position.set(this.boyX, 0, this.boyZ - 14);
    this.sunLight.target.updateMatrixWorld();

    // Update HUD at ~18Hz to avoid React re-render overhead
    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.055) {
      this.hudThrottle = 0;
      this.emitHud(false);
    }
  }

  private updateHome(dt: number) {
    // Boy & Girlfriend strolling calmly together down sunlit Indian road
    const walkSpeed = 3.2;
    this.boyZ -= walkSpeed * dt;
    this.gfZ = this.boyZ;
    this.startZ = this.boyZ;

    this.boyRunPhase += dt * 7.5;
    animateHumanWalk(this.boyRig, this.boyRunPhase);
    animateHumanWalk(this.gfRig, this.boyRunPhase + 0.4);

    this.boyRig.root.position.set(this.boyX, 0, this.boyZ);
    this.gfRig.root.position.set(this.gfX, 0, this.gfZ);
    // Keep Chor hidden behind camera on home screen until PLAY starts
    this.chorZ = this.boyZ + 11;
    this.chorRig.root.position.set(this.chorX, 0, this.chorZ);

    // Camera ALWAYS behind Boy
    _camTarget.set(0, 2.7, this.boyZ + 5.5);
    this.camera.position.lerp(_camTarget, 1 - Math.exp(-8 * dt));
    _lookTarget.set(0, 1.45, this.boyZ - 10);
    this.camera.lookAt(_lookTarget);
  }

  private updateIntro(dt: number) {
    // ONE CONTINUOUS SHOT, NO BLACK SCREEN, NO CUTS!
    this.introTime += dt;
    const t = this.introTime;

    if (t < 0.95) {
      // Phase 1: Boy & GF walking forward; Chor sprints up from behind!
      const walkSpeed = 3.4;
      this.boyZ -= walkSpeed * dt;
      this.gfZ = this.boyZ;
      this.boyRunPhase += dt * 8;
      animateHumanWalk(this.boyRig, this.boyRunPhase);
      animateHumanWalk(this.gfRig, this.boyRunPhase + 0.4);

      this.chorZ -= 14.5 * dt;
      this.chorX = THREE.MathUtils.damp(this.chorX, this.gfX + 0.35, 8, dt);
      this.chorRunPhase += dt * 18;
      animateHumanRun(this.chorRig, this.chorRunPhase, 1, false, false, 0, 0);
    } else if (t < 1.55) {
      // Phase 2: Chor slaps Girlfriend & snatches her Red Bag!
      if (!this.slapPlayed) {
        this.slapPlayed = true;
        this.sound.playSlap();
        this.vibrate(45);
        this.gfSlapReact = 1;
        this.slapShockGroup.visible = true;
        if (this.gfRig.heldBag) this.gfRig.heldBag.visible = false;
        if (this.chorRig.heldBag) this.chorRig.heldBag.visible = true;
        this.spawnBurst(this.gfX, 1.45, this.gfZ, 'hit', 10);
        this.camShake = 0.25;
      }

      this.gfSlapReact = Math.max(0, this.gfSlapReact - dt * 1.4);
      this.slapShockGroup.rotation.y += dt * 10;

      // GF stumbles slightly sideways holding cheek
      this.gfX = THREE.MathUtils.damp(this.gfX, 1.35, 8, dt);
      this.gfRig.spine.rotation.z = -0.28;
      this.gfRig.rightShoulder.rotation.x = 1.65;
      this.gfRig.rightElbow.rotation.x = 1.25;

      // Chor swings arm & bolts forward!
      this.chorZ -= 18 * dt;
      this.chorX = THREE.MathUtils.damp(this.chorX, 0, 6, dt);
      this.chorRunPhase += dt * 20;
      animateHumanRun(this.chorRig, this.chorRunPhase, 1.1, false, false, 0, 0);

      // Boy reacts with shock, stops walking, looks toward GF then forward!
      this.boyRig.spine.rotation.y = -0.45;
      this.boyRig.headGroup.rotation.y = -0.35;
      this.boyRig.leftShoulder.rotation.x = 0.7;
      this.boyRig.rightShoulder.rotation.x = 0.7;
    } else if (t < 3.05) {
      // Phase 3: Boy turns forward & launches into chase sprint in same continuous shot!
      this.slapShockGroup.visible = false;
      this.chorZ -= 24 * dt;
      this.chorRunPhase += dt * 21;
      animateHumanRun(this.chorRig, this.chorRunPhase, 1.2, false, false, 0, 0);

      // Boy accelerates into lane 1 (center) and sprints forward!
      const sprintBlend = Math.min(1, (t - 1.55) / 0.8);
      const boySpeed = 6 + sprintBlend * 22;
      this.boyZ -= boySpeed * dt;
      this.boyX = THREE.MathUtils.damp(this.boyX, 0, 9, dt);
      this.boyRunPhase += dt * (12 + sprintBlend * 11);
      animateHumanRun(this.boyRig, this.boyRunPhase, sprintBlend, false, false, 0, 0);

      // Keep startZ anchored at start of active chase
      if (t < 2.95) this.startZ = this.boyZ;
    } else {
      // Seamless transition into full gameplay!
      this.startZ = this.boyZ;
      this.gfRig.root.visible = false;
      this.phase = 'playing';
      this.callbacks.onPhaseChange('playing', { ...this.runLoot });
    }

    this.boyRig.root.position.set(this.boyX, 0, this.boyZ);
    this.gfRig.root.position.set(this.gfX, 0, this.gfZ);
    this.chorRig.root.position.set(this.chorX, 0, this.chorZ);

    // Continuous smooth camera behind Boy
    const shakeX = (Math.random() - 0.5) * this.camShake;
    const shakeY = (Math.random() - 0.5) * this.camShake;
    _camTarget.set(this.boyX * 0.4 + shakeX, 2.95 + shakeY, this.boyZ + 6.1);
    this.camera.position.lerp(_camTarget, 1 - Math.exp(-7 * dt));
    _lookTarget.set(this.boyX * 0.35, 1.45, this.boyZ - 12);
    this.camera.lookAt(_lookTarget);
  }

  private updatePlaying(dt: number) {
    const runMeters = Math.max(0, this.startZ - this.boyZ);

    // Base speed 30% faster + gentle distance ramp
    const diffMult =
      this.settings.difficulty === 'simple'
        ? 0.94
        : this.settings.difficulty === 'medium'
          ? 1.0
          : 1.08;
    const baseSpeed = (30.5 + Math.min(7.5, runMeters * 0.008)) * diffMult;

    if (this.pendingWin) {
      // Catch Animation Sequence (Proximity Grab OR Double-Hit Ragdoll Catch)
      this.catchElapsed += dt;
      this.winDelayTimer -= dt;

      if (this.catchReason === 'proximity') {
        // Boy grabs Chor's shirt/hand from behind -> Chor falls -> Handcuffs snap on!
        this.boyX = THREE.MathUtils.damp(this.boyX, this.chorX, 14, dt);
        this.boyZ = THREE.MathUtils.damp(this.boyZ, this.chorZ + 0.82, 14, dt);
        this.boyY = THREE.MathUtils.damp(this.boyY, 0, 14, dt);
        this.boyRig.root.position.set(this.boyX, this.boyY, this.boyZ);
        this.boyRig.root.rotation.set(0, 0, 0);
        animateHumanWalk(this.boyRig, 0);
        // Reach both arms forward to grab Chor's shirt/shoulders from behind
        this.boyRig.spine.rotation.x = 0.34;
        this.boyRig.leftShoulder.rotation.x = 1.45;
        this.boyRig.rightShoulder.rotation.x = 1.45;
        this.boyRig.leftElbow.rotation.x = 0.25;
        this.boyRig.rightElbow.rotation.x = 0.25;

        if (this.catchElapsed > 0.38 && this.chorRig.handcuffs && !this.chorRig.handcuffs.visible) {
          this.chorRig.handcuffs.visible = true;
          this.spawnBurst(this.chorX, 0.7, this.chorZ, 'sparkle', 14);
        }
      } else {
        // Double-hit: Boy sprints right up to fallen Chor and locks police handcuffs
        this.boyX = THREE.MathUtils.damp(this.boyX, this.chorX, 10, dt);
        this.boyZ = THREE.MathUtils.damp(this.boyZ, this.chorZ + 1.05, 10, dt);
        this.boyY = THREE.MathUtils.damp(this.boyY, 0, 14, dt);
        this.boyRunPhase += dt * 16;
        animateHumanRun(this.boyRig, this.boyRunPhase, 1, false, false, 0, 0);
        this.boyRig.root.position.set(this.boyX, this.boyY, this.boyZ);
        this.boyRig.root.rotation.set(0, 0, 0);
        if (this.catchElapsed > 0.65 && this.chorRig.handcuffs && !this.chorRig.handcuffs.visible) {
          this.chorRig.handcuffs.visible = true;
          this.spawnBurst(this.chorX, 0.5, this.chorZ, 'sparkle', 14);
        }
      }

      this.updateChor(dt, baseSpeed);

      if (this.winDelayTimer <= 0) {
        this.pendingWin = false;
        this.phase = 'won';
        this.sound.stopMusic();
        this.sound.playWinCatch();
        this.vibrate([80, 50, 120]);
        this.callbacks.onPhaseChange('won', { ...this.runLoot });
      }

      const sx = (Math.random() - 0.5) * this.camShake;
      const sy = (Math.random() - 0.5) * this.camShake;
      _camTarget.set(this.boyX * 0.55 + sx, 2.85 + sy, this.boyZ + 5.6);
      this.camera.position.lerp(_camTarget, 1 - Math.exp(-10 * dt));
      _lookTarget.set(this.chorX * 0.5, 1.05, this.chorZ - 1);
      this.camera.lookAt(_lookTarget);
      for (const sl of this.speedLines) sl.mesh.visible = false;
      return;
    }

    // 1. Update Boy Physics & Controls
    if (this.boyRagdollTimer > 0) {
      this.boyRagdollTimer -= dt;
      // Ragdoll gravity & ground bounce
      this.boyVy -= GRAVITY * dt;
      this.boyY += this.boyVy * dt;
      if (this.boyY <= 0) {
        this.boyY = 0;
        if (this.boyVy < -5) {
          this.boyVy = -this.boyVy * 0.32;
          this.spawnBurst(this.boyX, 0.1, this.boyZ, this.boyRagdollWater ? 'water' : 'dust', 6);
        } else {
          this.boyVy = 0;
        }
      }
      // Small forward slide during fall, slows to 0 so never passes through obstacle
      this.boyZ -= Math.max(0, this.boyRagdollTimer * 3.5) * dt;
      this.boyRig.root.position.set(this.boyX, this.boyY, this.boyZ);
      this.boyRig.root.rotation.x = -Math.PI * 0.44;
      applyRagdollPose(this.boyRig, this.boyRagdollTimer * 5, 1.3);

      if (this.boyRagdollTimer <= 0) {
        // Stand back up cleanly!
        this.boyRig.root.rotation.set(0, 0, 0);
        this.boyRagdollWater = false;
      }
    } else {
      // Normal Running / Jumping / Sliding
      this.boyZ -= baseSpeed * dt;
      this.boyX = THREE.MathUtils.damp(this.boyX, LANE_X[this.boyLane], 16, dt);

      // Process buffered Jump / Slide
      if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer -= dt;
        if (this.boyY <= 0.05) {
          this.boyVy = JUMP_VELOCITY;
          this.boyY = 0.06;
          this.boySlideTimer = 0;
          this.jumpBufferTimer = 0;
          this.sound.playJump();
        }
      }

      if (this.slideBufferTimer > 0) {
        this.slideBufferTimer -= dt;
        if (this.boySlideTimer <= 0) {
          this.boySlideTimer = 0.65;
          if (this.boyY > 0.15) {
            // Fast-fall into slide!
            this.boyVy = Math.min(this.boyVy, -20);
          }
          this.slideBufferTimer = 0;
          this.sound.playSlide();
        }
      }

      // Vertical gravity
      if (this.boyY > 0 || this.boyVy > 0) {
        this.boyVy -= GRAVITY * dt;
        this.boyY += this.boyVy * dt;
        if (this.boyY <= 0) {
          this.boyY = 0;
          this.boyVy = 0;
          this.spawnBurst(this.boyX, 0.05, this.boyZ, 'dust', 5);
        }
      }

      if (this.boySlideTimer > 0) {
        this.boySlideTimer -= dt;
        if (Math.random() < 0.45) {
          this.spawnBurst(this.boyX, 0.08, this.boyZ + 0.3, 'dust', 1);
        }
      }
      if (this.boyKickTimer > 0) {
        this.boyKickTimer -= dt;
      }

      // Footstep audio sync
      const prevHalf = this.boyStepHalf;
      this.boyRunPhase += dt * (baseSpeed * 0.72);
      this.boyStepHalf = Math.floor(this.boyRunPhase / Math.PI);
      if (this.boyStepHalf !== prevHalf && this.boyY <= 0.05 && this.boySlideTimer <= 0) {
        const b = biomeAtMeters(runMeters);
        const surf = b === 'bridge' ? 'wood' : b === 'jungle' ? 'dirt' : b === 'khandar' ? 'stone' : 'road';
        this.sound.playFootstep(surf);
      }

      const isJumping = this.boyY > 0.12;
      const isSliding = this.boySlideTimer > 0 && this.boyY <= 0.18;
      animateHumanRun(
        this.boyRig,
        this.boyRunPhase,
        1.25,
        isJumping,
        isSliding,
        this.boyKickTimer,
        0,
      );
      this.boyRig.root.position.set(this.boyX, this.boyY, this.boyZ);
      this.boyRig.root.rotation.set(0, 0, (LANE_X[this.boyLane] - this.boyX) * -0.07);

      // Contact shadow scales down while jumping
      const shScale = Math.max(0.35, 1 - this.boyY * 0.22);
      this.boyRig.contactShadow.scale.setScalar(shScale);
      this.boyRig.contactShadow.position.y = -this.boyY + 0.025;
    }

    // 2. Check River Gap Fall on Bridge!
    if (this.boyRagdollTimer <= 0) {
      for (const seg of this.segments) {
        if (seg.isGap) {
          // Gap occupies the front 4.4m of the segment: [seg.zStart - SEGMENT_LEN, seg.zStart - SEGMENT_LEN + 4.4]
          const gapBack = seg.zStart - SEGMENT_LEN + 4.2;
          const gapFront = seg.zStart - SEGMENT_LEN;
          if (this.boyZ < gapBack && this.boyZ > gapFront && this.boyY < 0.28) {
            // Fell into river! CHHAPAK splash!
            this.boyRagdollTimer = 1.05;
            this.boyRagdollWater = true;
            this.boyVy = 5.5;
            this.boyY = -0.35;
            this.boyZ = gapFront - 1.2; // Climb onto bank after splash
            this.sound.playWaterSplash();
            this.vibrate([50, 40, 80]);
            this.camShake = 0.42;
            this.spawnBurst(this.boyX, 0.2, gapBack - 1.5, 'water', 22);
            break;
          }
        }
      }
    }

    // 3. Update Chor AI & Physics
    this.updateChor(dt, baseSpeed);

    // 4. Update Flying Auto-Kick Projectiles
    for (const proj of this.projectiles) {
      if (!proj.active) continue;
      const projSpeed = baseSpeed + 34;
      proj.z -= projSpeed * dt;
      proj.x = THREE.MathUtils.damp(proj.x, this.chorX, 14, dt);
      const distLeft = Math.max(0, proj.z - this.chorZ);
      proj.y = 1.05 + Math.sin(Math.min(1, distLeft / 30) * Math.PI) * 1.1;
      proj.spin += dt * 16;

      proj.mesh.position.set(proj.x, proj.y, proj.z);
      proj.mesh.rotation.x = -proj.spin;
      proj.mesh.rotation.z = proj.spin * 0.5;

      if (proj.z <= this.chorZ + 0.65) {
        proj.active = false;
        this.scene.remove(proj.mesh);
        this.onProjectileHitChor();
      }
    }

    // 5. Check Obstacles, Collectibles, Weapons
    this.checkCollisions();

    // 6. Check Proximity Catch (< 2m) & Loss Distance
    const distToChor = Math.max(0, this.boyZ - this.chorZ);
    this.sound.setChaseCloseness(distToChor);

    if (!this.pendingWin && this.boyRagdollTimer <= 0 && !this.chorLostForever) {
      if (distToChor < 2.0) {
        // PROXIMITY CATCH: Boy reaches < 2m, grabs Chor from behind, Chor falls, handcuffs snap!
        this.catchReason = 'proximity';
        this.catchElapsed = 0;
        this.pendingWin = true;
        this.winDelayTimer = 1.25;
        this.chorStaggerTimer = 0;
        this.chorVy = 3.6;
        this.chorRagdollTimer = 0.01;
        this.sound.playChorHit();
        this.vibrate([70, 35, 90]);
        this.camShake = 0.35;
        this.spawnBurst(this.chorX, 1.0, this.chorZ, 'dust', 16);
        this.emitHud(true);
      } else if (distToChor > 135) {
        this.chorLostForever = true;
        this.phase = 'lost';
        this.sound.stopMusic();
        this.sound.playLose();
        this.callbacks.onPhaseChange('lost', { ...this.runLoot });
      }
    }

    // 7. Camera Chase + Dynamic FOV + Wind Speed Lines
    const targetFov = 61 + Math.min(9, (baseSpeed - 28) * 0.9);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
    this.camera.updateProjectionMatrix();

    const sx = (Math.random() - 0.5) * this.camShake;
    const sy = (Math.random() - 0.5) * this.camShake;
    _camTarget.set(this.boyX * 0.55 + sx, 3.15 + this.boyY * 0.45 + sy, this.boyZ + 6.4);
    this.camera.position.lerp(_camTarget, 1 - Math.exp(-12 * dt));
    _lookTarget.set(this.boyX * 0.4, 1.55 + this.boyY * 0.35, this.boyZ - 14);
    this.camera.lookAt(_lookTarget);

    // Wind Speed Lines
    const showLines = this.settings.graphics === 'high' && this.boyRagdollTimer <= 0;
    for (const sl of this.speedLines) {
      sl.mesh.visible = showLines;
      if (!showLines) continue;
      sl.zOffset += sl.speed * dt;
      if (sl.zOffset > 7) {
        sl.zOffset = -22 - Math.random() * 10;
        sl.x = (Math.random() > 0.5 ? 1 : -1) * (3.0 + Math.random() * 4.5);
        sl.y = 0.7 + Math.random() * 3.8;
      }
      sl.mesh.position.set(this.boyX + sl.x, sl.y, this.boyZ + sl.zOffset);
    }
  }

  private updateChor(dt: number, boyBaseSpeed: number) {
    if (this.pendingWin) {
      // Chor is down in permanent ragdoll while Boy runs up to catch him!
      this.chorRagdollTimer += dt;
      this.chorVy -= GRAVITY * dt;
      this.chorY = Math.max(0, this.chorY + this.chorVy * dt);
      this.chorRig.root.position.set(this.chorX, this.chorY, this.chorZ);
      this.chorRig.root.rotation.x = -Math.PI * 0.46;
      applyRagdollPose(this.chorRig, this.chorRagdollTimer * 4, 2.7);
      this.staggerHalo.visible = false;
      return;
    }

    if (this.chorStaggerTimer > 0) {
      this.chorStaggerTimer -= dt;
      this.staggerHalo.visible = true;
      this.staggerHalo.rotation.z += dt * 7;
      if (this.chorStaggerTimer <= 0) {
        this.chorStaggerTimer = 0;
        this.chorHits = 0; // Reset if no 2nd hit within 5 seconds!
        this.staggerHalo.visible = false;
      }
    } else {
      this.staggerHalo.visible = false;
    }

    if (this.chorRagdollTimer > 0) {
      this.chorRagdollTimer -= dt;
      this.chorVy -= GRAVITY * dt;
      this.chorY += this.chorVy * dt;
      if (this.chorY <= 0) {
        this.chorY = 0;
        this.chorVy = this.chorVy < -4 ? -this.chorVy * 0.25 : 0;
      }
      this.chorZ -= 4 * dt;
      this.chorRig.root.position.set(this.chorX, this.chorY, this.chorZ);
      this.chorRig.root.rotation.x = -Math.PI * 0.44;
      applyRagdollPose(this.chorRig, this.chorRagdollTimer * 5, 3.1);
      if (this.chorRagdollTimer <= 0) {
        this.chorRig.root.rotation.set(0, 0, 0);
      }
      return;
    }

    // Chor Speed NEVER decreases on its own! Constant full fast speed unless hit by an item.
    let chorSpeed = boyBaseSpeed;
    if (this.chorStaggerTimer > 0) {
      chorSpeed = boyBaseSpeed * 0.72; // Slowed for 5 seconds ONLY when hit by an item!
    }

    this.chorZ -= chorSpeed * dt;

    // Chor AI: look ahead for river gaps & obstacles
    for (const seg of this.segments) {
      if (seg.isGap) {
        const gapEdge = seg.zStart - SEGMENT_LEN + 4.4;
        if (this.chorZ - gapEdge < 4.5 && this.chorZ - gapEdge > 0 && this.chorY <= 0.05) {
          this.chorVy = JUMP_VELOCITY;
          this.chorY = 0.08;
        }
      }
    }

    for (const ob of this.obstacles) {
      if (ob.hitByChor) continue;
      const dz = this.chorZ - ob.z;
      if (dz > 1.5 && dz < 10.5 && ob.lane === this.chorLane) {
        // Occasional mistake on simple difficulty
        if (this.settings.difficulty === 'simple' && Math.random() < 0.025) continue;

        if (ob.kind === 'branch' || ob.kind === 'barricade') {
          if (this.chorSlideTimer <= 0) this.chorSlideTimer = 0.65;
        } else if (Math.random() < 0.55) {
          // Lane dodge
          this.chorLane = this.chorLane === 1 ? (Math.random() > 0.5 ? 2 : 0) : 1;
        } else if (this.chorY <= 0.05) {
          // Jump over stone/cart/dog
          this.chorVy = JUMP_VELOCITY;
          this.chorY = 0.08;
        }
      }
    }

    this.chorX = THREE.MathUtils.damp(this.chorX, LANE_X[this.chorLane], 12, dt);

    if (this.chorY > 0 || this.chorVy > 0) {
      this.chorVy -= GRAVITY * dt;
      this.chorY += this.chorVy * dt;
      if (this.chorY <= 0) {
        this.chorY = 0;
        this.chorVy = 0;
      }
    }
    if (this.chorSlideTimer > 0) this.chorSlideTimer -= dt;

    this.chorRunPhase += dt * (chorSpeed * 0.72);
    animateHumanRun(
      this.chorRig,
      this.chorRunPhase,
      this.chorStaggerTimer > 0 ? 0.7 : 1.25,
      this.chorY > 0.12,
      this.chorSlideTimer > 0 && this.chorY <= 0.18,
      0,
      this.chorStaggerTimer,
    );
    this.chorRig.root.position.set(this.chorX, this.chorY, this.chorZ);
    this.chorRig.root.rotation.set(0, 0, (LANE_X[this.chorLane] - this.chorX) * -0.07);
    this.chorRig.contactShadow.scale.setScalar(Math.max(0.35, 1 - this.chorY * 0.22));
    this.chorRig.contactShadow.position.y = -this.chorY + 0.025;
  }

  private onProjectileHitChor() {
    this.sound.playChorHit();
    this.vibrate([60, 40, 60]);
    this.camShake = 0.38;
    this.hitstopTimer = 0.055; // Punchy 55ms hitstop!
    this.spawnBurst(this.chorX, 1.2, this.chorZ, 'hit', 18);

    if (this.chorHits === 1 && this.chorStaggerTimer > 0) {
      // SECOND HIT WITHIN 5 SECONDS -> CHOR FALLS WITH RAGDOLL AND CANNOT GET UP!
      this.chorHits = 2;
      this.chorStaggerTimer = 0;
      this.chorVy = 6.5;
      this.chorRagdollTimer = 0.01;
      this.catchReason = 'double_hit';
      this.catchElapsed = 0;
      this.pendingWin = true;
      this.winDelayTimer = 1.25; // Watch Chor tumble in ragdoll & Boy handcuff him!
      this.spawnBurst(this.chorX, 0.3, this.chorZ, 'dust', 22);
    } else {
      // FIRST HIT -> Stumbles & slows for 5 seconds!
      this.chorHits = 1;
      this.chorStaggerTimer = 5.0;
    }
    this.emitHud(true);
  }

  private checkCollisions() {
    const boyBottom = this.boyY;
    const boyTop = this.boyY + (this.boySlideTimer > 0 ? 0.75 : 1.72);

    // 1. Obstacles (Boy & Chor)
    for (const ob of this.obstacles) {
      // Animate dogs trotting in place/lane
      if (ob.kind === 'dog') {
        ob.dogPhase += 0.14;
        const tail = ob.mesh.getObjectByName('tail');
        if (tail) tail.rotation.z = Math.sin(ob.dogPhase * 2) * 0.5;
      }

      // Boy collision
      if (!ob.hitByBoy && this.boyRagdollTimer <= 0) {
        const dz = Math.abs(this.boyZ - ob.z);
        const dx = Math.abs(this.boyX - LANE_X[ob.lane]);
        if (dz < 0.88 && dx < 0.92) {
          // Check vertical overlap (real solid geometry collision!)
          if (boyBottom < ob.maxY && boyTop > ob.minY) {
            ob.hitByBoy = true;
            this.boyRagdollTimer = 1.05;
            this.boyRagdollWater = false;
            this.boyVy = 5.2;
            // Push Boy slightly back so he never passes through the obstacle while falling
            this.boyZ = ob.z + 1.15;
            this.sound.playBoyFall();
            this.vibrate([90, 40, 100]);
            this.camShake = 0.48;
            this.hitstopTimer = 0.05;
            this.spawnBurst(this.boyX, 0.4, ob.z, 'dust', 18);
          }
        }
      }

      // Chor collision (if he failed to dodge)
      if (!ob.hitByChor && this.chorRagdollTimer <= 0 && !this.pendingWin) {
        const dz = Math.abs(this.chorZ - ob.z);
        const dx = Math.abs(this.chorX - LANE_X[ob.lane]);
        const chorTop = this.chorY + (this.chorSlideTimer > 0 ? 0.75 : 1.72);
        if (dz < 0.8 && dx < 0.88 && this.chorY < ob.maxY && chorTop > ob.minY) {
          ob.hitByChor = true;
          this.chorRagdollTimer = 0.75;
          this.chorVy = 4.5;
          this.chorZ = ob.z + 0.95;
          this.spawnBurst(this.chorX, 0.35, ob.z, 'dust', 14);
        }
      }
    }

    // 2. Collectibles
    const spinTime = performance.now() * 0.003;
    for (const col of this.collectibles) {
      if (col.collected) continue;
      col.mesh.rotation.y = spinTime;
      col.mesh.position.y = col.baseY + Math.sin(spinTime * 1.4 + col.z) * 0.12;

      const dz = Math.abs(this.boyZ - col.z);
      const dx = Math.abs(this.boyX - LANE_X[col.lane]);
      if (dz < 1.1 && dx < 1.1 && Math.abs(this.boyY + 0.85 - col.baseY) < 1.45) {
        col.collected = true;
        this.scene.remove(col.mesh);
        this.runLoot[col.kind] += 1;
        this.sound.playCollect(col.kind);
        this.spawnBurst(this.boyX, col.baseY, col.z, 'sparkle', 8);
        this.callbacks.onCollect(col.kind, 1);
      }
    }

    // 3. Auto-Kick Rare Weapons (Same lane touch -> auto kick!)
    for (const w of this.weapons) {
      if (w.consumed) continue;
      const vis = w.mesh.getObjectByName('itemVisual');
      if (vis) vis.rotation.y += 0.04;
      const ring = w.mesh.getObjectByName('haloRing');
      if (ring) ring.scale.setScalar(1 + Math.sin(spinTime * 3) * 0.1);

      const dz = Math.abs(this.boyZ - w.z);
      if (dz < 1.45 && this.boyLane === w.lane && this.boyY < 1.45 && this.boyRagdollTimer <= 0) {
        this.launchAutoKick(w);
      }
    }
  }

  private updateEnd(dt: number) {
    if (this.phase === 'won') {
      // Boy holds/stands right over handcuffed fallen Chor
      this.boyRig.root.rotation.set(0, 0, 0);
      this.boyX = THREE.MathUtils.damp(this.boyX, this.chorX - 0.55, 6, dt);
      this.boyZ = THREE.MathUtils.damp(this.boyZ, this.chorZ + 1.05, 6, dt);
      this.boyRig.root.position.set(this.boyX, 0, this.boyZ);
      animateHumanWalk(this.boyRig, 0);
      // Fist pump celebration from behind
      this.boyRig.rightShoulder.rotation.x = 2.5 + Math.sin(performance.now() * 0.008) * 0.3;
      this.boyRig.rightElbow.rotation.x = 0.25;

      // Chor stays sprawled in ragdoll with police handcuffs on
      if (this.chorRig.handcuffs) this.chorRig.handcuffs.visible = true;
      this.chorRig.root.position.set(this.chorX, 0, this.chorZ);
      this.chorRig.root.rotation.x = -Math.PI * 0.46;
    }

    for (const sl of this.speedLines) sl.mesh.visible = false;

    _camTarget.set(this.boyX * 0.5, 3.0, this.boyZ + 5.8);
    this.camera.position.lerp(_camTarget, 1 - Math.exp(-5 * dt));
    _lookTarget.set(this.chorX * 0.5, 1.1, this.chorZ - 1);
    this.camera.lookAt(_lookTarget);
  }

  private recycleSegments() {
    const pruneBehindZ = this.boyZ + 28;
    while (this.segments.length > 0 && this.segments[0].zStart - SEGMENT_LEN > pruneBehindZ) {
      const old = this.segments.shift()!;
      this.scene.remove(old.group);
      this.spawnNextSegment(this.phase === 'home');
    }

    this.obstacles = this.obstacles.filter((o) => {
      if (o.z > pruneBehindZ) {
        this.scene.remove(o.mesh);
        return false;
      }
      return true;
    });

    this.collectibles = this.collectibles.filter((c) => {
      if (c.z > pruneBehindZ && !c.collected) {
        this.scene.remove(c.mesh);
        return false;
      }
      return !c.collected;
    });

    this.weapons = this.weapons.filter((w) => {
      if (w.z > pruneBehindZ && !w.consumed) {
        this.scene.remove(w.mesh);
        return false;
      }
      return !w.consumed;
    });

    this.projectiles = this.projectiles.filter((p) => p.active);
  }

  private emitHud(force: boolean) {
    if (!force && this.disposed) return;
    const runMeters = Math.max(0, Math.round(this.startZ - this.boyZ));
    const distToChor = Math.max(0, Math.round(this.boyZ - this.chorZ));
    const nextWeaponMeters = Math.max(0, Math.round(this.nextWeaponAtMeters - runMeters));

    this.callbacks.onHudUpdate({
      phase: this.phase,
      distanceToChor: this.phase === 'home' ? 48 : distToChor,
      runMeters,
      nextWeaponMeters,
      chorStaggerRemaining: Math.max(0, Number(this.chorStaggerTimer.toFixed(1))),
      chorHits: this.chorHits,
      biome: biomeAtMeters(runMeters),
      runLoot: { ...this.runLoot },
      lastWeaponKicked: this.lastWeaponKicked,
      catchReason: this.catchReason,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.sound.stopMusic();
    this.textures.dispose();
    this.particleGeo.dispose();
    this.dustMat.dispose();
    this.waterMat.dispose();
    this.sparkleMat.dispose();
    this.hitMat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
