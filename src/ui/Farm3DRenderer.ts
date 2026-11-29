import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { FarmAnimalZoneId, FarmPlot, FarmSeedId } from '../types/game';
import { FarmSystem } from '../systems/FarmSystem';

interface ButterflyWaypoint {
  x: number;
  y: number;
  z: number;
}

interface Butterfly3D {
  group: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  waypoints: ButterflyWaypoint[];
  waypointIndex: number;
  perchTimer: number;
  wingPhase: number;
  speed: number;
}

export type FarmPickTarget =
  | { kind: 'plot'; plotIndex: number }
  | { kind: 'zone'; zoneId: FarmAnimalZoneId };

interface ZoneVisual3D {
  id: FarmAnimalZoneId;
  center: { x: number; z: number };
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  padMesh: THREE.Mesh;
  readyHalo: THREE.Mesh;
  lockMesh: THREE.Group;
  actors: AnimatedRigActor[];
  envMixer: THREE.AnimationMixer | null;
  productMesh: THREE.Group;
}

interface Particle3D {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface PlotVisual3D {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  soilMesh: THREE.Mesh;
  soilTileModel: THREE.Object3D | null;
  frameMesh: THREE.Mesh;
  lockMesh: THREE.Group;
  cropGroup: THREE.Group;
  readyHalo: THREE.Mesh;
  lastSignature: string;
}

interface AnimatedRigActor {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>;
  currentAction: string;
  baseX: number;
  baseZ: number;
  radius: number;
  speed: number;
  phase: number;
  excitedTimer: number;
}

const PLOT_COLS = 6;
const MAX_PLOTS = 36;
const MAX_VISIBLE_ACTORS = 8; // ponytail: hiển thị tối đa 8 con 3D mỗi khu để giữ 60fps
const PLOT_SPACING_X = 1.24;
const PLOT_SPACING_Z = 1.12;
const ANIMAL_ZONE_CENTERS: Record<FarmAnimalZoneId, { x: number; z: number }> = {
  chicken: { x: 6.75, z: -2.45 },
  cow: { x: -6.75, z: 1.7 },
  fish: { x: 7.45, z: 1.95 }
};

const SEED_MODEL_PATHS: Record<FarmSeedId, string> = {
  seed_clover: '/models/farm/clover.glb',
  seed_wheat: '/models/farm/wheat.glb',
  seed_carrot: '/models/farm/carrot.glb',
  seed_tomato: '/models/farm/tomato.glb',
  seed_corn: '/models/farm/corn.glb',
  seed_pumpkin: '/models/farm/pumpkin.glb',
  seed_golden: '/models/farm/sunflower.glb'
};

function createMilkBottleMesh(scale: number = 1, glow: boolean = false): THREE.Group {
  const bottle = new THREE.Group();
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    emissive: glow ? '#FEF08A' : '#E0F2FE',
    emissiveIntensity: glow ? 0.35 : 0.08,
    roughness: 0.25
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.38, 12), glassMat);
  body.position.y = 0.19;
  body.castShadow = true;

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.146, 0.148, 0.11, 12),
    new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.35 })
  );
  band.position.y = 0.19;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.135, 0.14, 10), glassMat);
  neck.position.y = 0.44;

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10),
    new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.4 })
  );
  cap.position.y = 0.53;

  bottle.add(body, band, neck, cap);
  bottle.scale.setScalar(scale);
  return bottle;
}

function createButterflyWingTexture(primaryHex: string, accentHex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  if (!g) return null;

  g.fillStyle = primaryHex;
  g.fillRect(0, 0, 64, 64);

  // Viền cánh sẫm màu & đốm trắng/vàng tự nhiên
  g.strokeStyle = '#1E1B18';
  g.lineWidth = 8;
  g.strokeRect(2, 2, 60, 60);

  g.fillStyle = accentHex;
  g.beginPath();
  g.arc(36, 26, 12, 0, Math.PI * 2);
  g.fill();

  g.fillStyle = '#FFFFFF';
  g.beginPath();
  g.arc(50, 14, 4, 0, Math.PI * 2);
  g.arc(52, 26, 3, 0, Math.PI * 2);
  g.arc(48, 48, 3.5, 0, Math.PI * 2);
  g.fill();

  // Gân cánh mảnh
  g.strokeStyle = 'rgba(20, 15, 10, 0.55)';
  g.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.moveTo(4, 32);
    g.lineTo(58, 10 + i * 14);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRealisticButterfly(primaryHex: string, accentHex: string): {
  group: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
} {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#1F1A17', roughness: 0.7 });

  // Thân mảnh + Đầu + Bụng thon + 2 Râu cong
  const thorax = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.06, 4, 6), bodyMat);
  thorax.rotation.x = Math.PI / 2;
  const abdomen = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.09, 4, 6), bodyMat);
  abdomen.rotation.x = Math.PI / 2;
  abdomen.position.z = -0.075;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), bodyMat);
  head.position.z = 0.05;
  group.add(thorax, abdomen, head);

  for (const side of [-1, 1]) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.06, 4), bodyMat);
    ant.position.set(side * 0.015, 0.028, 0.075);
    ant.rotation.x = 0.65;
    ant.rotation.z = -side * 0.35;
    group.add(ant);
  }

  // Hình dáng cánh trên & cánh dưới bằng ShapeGeometry uốn cong thực tế
  const foreShape = new THREE.Shape();
  foreShape.moveTo(0, 0);
  foreShape.bezierCurveTo(0.05, 0.12, 0.16, 0.13, 0.17, 0.05);
  foreShape.bezierCurveTo(0.15, -0.01, 0.06, -0.03, 0, -0.02);

  const hindShape = new THREE.Shape();
  hindShape.moveTo(0, -0.01);
  hindShape.bezierCurveTo(0.07, -0.01, 0.12, -0.06, 0.09, -0.11);
  hindShape.bezierCurveTo(0.05, -0.14, 0.01, -0.08, 0, -0.04);

  const foreGeo = new THREE.ShapeGeometry(foreShape);
  const hindGeo = new THREE.ShapeGeometry(hindShape);

  const tex = createButterflyWingTexture(primaryHex, accentHex);
  const wingMat = new THREE.MeshBasicMaterial({
    color: tex ? '#FFFFFF' : primaryHex,
    map: tex ?? null,
    side: THREE.DoubleSide
  });

  const wingR = new THREE.Group();
  const foreR = new THREE.Mesh(foreGeo, wingMat);
  foreR.rotation.x = -Math.PI / 2;
  const hindR = new THREE.Mesh(hindGeo, wingMat);
  hindR.rotation.x = -Math.PI / 2;
  wingR.add(foreR, hindR);

  const wingL = new THREE.Group();
  const foreL = new THREE.Mesh(foreGeo, wingMat);
  foreL.rotation.x = -Math.PI / 2;
  foreL.scale.x = -1;
  const hindL = new THREE.Mesh(hindGeo, wingMat);
  hindL.rotation.x = -Math.PI / 2;
  hindL.scale.x = -1;
  wingL.add(foreL, hindL);

  group.add(wingL, wingR);
  return { group, wingL, wingR };
}

function seedIdRotate(seedId: FarmSeedId, stage: 0 | 1 | 2 | 3): boolean {
  return seedId === 'seed_golden' && stage === 3;
}

function createBuySignTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d');
  if (!g) return null;

  g.fillStyle = '#B45309';
  g.fillRect(0, 0, 128, 64);
  g.strokeStyle = '#451A03';
  g.lineWidth = 6;
  g.strokeRect(3, 3, 122, 58);

  g.fillStyle = '#FEF08A';
  g.font = '900 34px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.strokeStyle = '#2B180A';
  g.lineWidth = 5;
  g.strokeText('MUA', 64, 34);
  g.fillText('MUA', 64, 34);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Chuẩn hóa kích thước & đặt đáy model chạm y = 0 để mọi asset Polyfork đứng khít mặt đất.
 */
function normalizeModelToHeight(obj: THREE.Object3D, targetHeight: number): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.add(obj);
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const safeH = Math.max(0.01, size.y);
  const scale = targetHeight / safeH;
  obj.scale.multiplyScalar(scale);
  obj.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return wrapper;
}

/**
 * Chuẩn hóa model vừa khít hộp kích thước (W × H × D), tránh tile đất bị phình to tràn ô khi mở đất.
 */
function normalizeModelToBox(
  obj: THREE.Object3D,
  targetW: number,
  targetH: number,
  targetD: number
): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.add(obj);
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const sx = targetW / Math.max(0.01, size.x);
  const sy = targetH / Math.max(0.01, size.y);
  const sz = targetD / Math.max(0.01, size.z);
  obj.scale.set(obj.scale.x * sx, obj.scale.y * sy, obj.scale.z * sz);
  obj.position.set(-center.x * sx, -box.min.y * sy, -center.z * sz);

  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return wrapper;
}

/**
 * Farm3DRenderer — Nông Trại Vua Gà 3D (Three.js + Polyfork Cozy Farm GLB & Animations):
 * - Góc nhìn 3/4 Isometric chuẩn nông trại.
 * - Tải và diễn hoạt bộ asset Polyfork (.glb): Gà & Cừu có xương AnimationMixer (Idle/Walk/Run),
 *   Tháp Cối Xay Gió quay cánh, Chuồng Gà đóng/mở nắp ổ, Cây Táo, Hàng Rào Gỗ, Ô Đất cày,
 *   Bình Tưới Nước nghiêng rót nước khi tưới & 4 loại cây trồng 3D (Dâu/Cỏ, Cà Rốt, Bắp, Hướng Dương Vàng).
 */
export class Farm3DRenderer {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private raycaster: THREE.Raycaster;
  private loader: GLTFLoader | null = null;
  private gltfCache: Map<string, GLTF> = new Map();
  private loadingPaths: Set<string> = new Set();
  private avatarCache: Map<string, HTMLCanvasElement> = new Map();

  private plots: PlotVisual3D[] = [];
  private zones: Map<FarmAnimalZoneId, ZoneVisual3D> = new Map();
  private windmillWheel: THREE.Object3D | null = null;
  private windmillYaw: THREE.Object3D | null = null;
  private fallbackBlades: THREE.Group;
  private coopLidA: THREE.Object3D | null = null;
  private scarecrowHat: THREE.Object3D | null = null;
  private scarecrowGroup: THREE.Object3D | null = null;

  private hemiLight: THREE.HemisphereLight | null = null;
  private sunLight: THREE.DirectionalLight | null = null;
  private lanternLights: THREE.PointLight[] = [];
  public timeOfDay: 'day' | 'sunset' = 'day';

  private sheepActor: AnimatedRigActor | null = null;
  private fallbackChicken: THREE.Group;
  private butterflies: Butterfly3D[] = [];
  private fishingRodGroup: THREE.Group;
  private fishingBobber: THREE.Mesh;
  private fishingRipple: THREE.Mesh;
  private fishingVisualState: 'idle' | 'waiting' | 'biting' = 'idle';

  private wateringCanGroup: THREE.Group;
  private wateringCanModel: THREE.Object3D | null = null;
  private wateringAnim: { plotIdx: number; timer: number; duration: number; dripAccum: number } | null = null;
  private readonly wateringDropGeo = new THREE.SphereGeometry(0.06, 6, 6);
  private readonly wateringDropMat = new THREE.MeshBasicMaterial({ color: '#38BDF8' });

  private clouds: THREE.Group[] = [];
  private particles3D: Particle3D[] = [];
  private particleMeshPool: THREE.Mesh[] = [];
  private readonly burstGeo = new THREE.SphereGeometry(0.09, 8, 8);
  private readonly burstMatCache = new Map<string, THREE.MeshStandardMaterial>();
  private shadowUpdateAccum: number = 0;
  private width: number;
  private height: number;
  private unavailable: boolean = false;
  public polyforkModelsLoaded: number = 0;

  // Điều khiển Camera 3D góc nhìn 3/4 (Phóng to / Thu nhỏ / Xoay nhẹ quanh nông trại)
  public zoomLevel: number = 1.0;
  public orbitAzimuth: number = 0.62; // ~35.5° (góc nhìn 3/4)
  public orbitPolar: number = 0.88; // ~50° từ đỉnh xuống
  public targetOffsetX: number = 0;
  public targetOffsetZ: number = 0.1;

  constructor(width: number = 814, height: number = 458) {
    this.width = width;
    this.height = height;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7DD3FC');
    this.scene.fog = new THREE.Fog('#BAE6FD', 18, 44);

    // Góc nhìn 3/4 Isometric chuẩn Nông Trại Cute
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 75);
    this.applyCameraTransform();

    this.raycaster = new THREE.Raycaster();
    this.fallbackBlades = new THREE.Group();
    this.fallbackChicken = new THREE.Group();
    this.wateringCanGroup = new THREE.Group();
    this.wateringCanGroup.visible = false;
    this.scene.add(this.wateringCanGroup);

    this.fishingRodGroup = new THREE.Group();
    this.fishingBobber = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#EF4444', emissive: '#F87171', emissiveIntensity: 0.35 })
    );
    this.fishingRipple = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.34, 24),
      new THREE.MeshBasicMaterial({ color: '#FFFFFF', side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.buildFishingPierAndRod();

    this.buildEnvironment();
    this.buildPlotMeshes();
    this.buildAnimalZones();
    this.applyCameraTransform();
    this.scene.updateMatrixWorld(true);
    this.initWebGL();

    if (this.isWebGLReady()) {
      this.loader = new GLTFLoader();
      this.preloadPolyforkAssets();
    }
  }

  public setViewportSize(w: number, h: number): void {
    const cleanW = Math.max(200, Math.round(w));
    const cleanH = Math.max(160, Math.round(h));
    if (cleanW === this.width && cleanH === this.height) return;
    this.width = cleanW;
    this.height = cleanH;
    this.camera.aspect = cleanW / cleanH;
    this.camera.updateProjectionMatrix();
    if (this.renderer) {
      this.renderer.setSize(cleanW, cleanH, false);
    }
  }

  public setFishingVisualState(state: 'idle' | 'waiting' | 'biting'): void {
    this.fishingVisualState = state;
    if (state !== 'idle') {
      this.spawnBurstAt(ANIMAL_ZONE_CENTERS.fish.x, ANIMAL_ZONE_CENTERS.fish.z, '#38BDF8');
    }
  }

  private buildFishingPierAndRod(): void {
    const fc = ANIMAL_ZONE_CENTERS.fish;
    const pier = new THREE.Group();
    pier.position.set(fc.x - 2.65, 0.25, fc.z + 0.15);

    const woodMat = new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.8 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.12, 0.92), woodMat);
    deck.position.set(0.35, 0.2, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    pier.add(deck);

    for (const px of [-0.15, 0.85]) {
      for (const pz of [-0.35, 0.35]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.55, 6), woodMat);
        post.position.set(px, 0, pz);
        pier.add(post);
      }
    }

    // Cần câu tre 3D + Dây câu + Phao đỏ + Vòng sóng nước
    this.fishingRodGroup.position.set(0.75, 0.3, 0);
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.05, 1.85, 6),
      new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.6 })
    );
    pole.position.set(0.55, 0.58, 0);
    pole.rotation.z = -0.82;
    this.fishingRodGroup.add(pole);
    pier.add(this.fishingRodGroup);

    this.fishingBobber.position.set(fc.x - 0.15, 0.38, fc.z + 0.15);
    this.fishingBobber.visible = false;
    this.fishingRipple.rotation.x = -Math.PI / 2;
    this.fishingRipple.position.set(fc.x - 0.15, 0.37, fc.z + 0.15);
    this.fishingRipple.visible = false;

    this.scene.add(pier, this.fishingBobber, this.fishingRipple);
  }

  public applyCameraTransform(): void {
    const baseDist = 18.2 / Math.max(0.48, Math.min(2.4, this.zoomLevel));
    const sinP = Math.sin(this.orbitPolar);
    const cosP = Math.cos(this.orbitPolar);
    const cx = this.targetOffsetX + Math.sin(this.orbitAzimuth) * sinP * baseDist;
    const cy = 0.25 + cosP * baseDist;
    const cz = this.targetOffsetZ + Math.cos(this.orbitAzimuth) * sinP * baseDist;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(this.targetOffsetX, 0.25, this.targetOffsetZ);
    this.camera.updateMatrixWorld(true);
  }

  public setZoom(nextZoom: number): number {
    this.zoomLevel = Math.max(0.48, Math.min(2.4, Math.round(nextZoom * 100) / 100));
    this.applyCameraTransform();
    return this.zoomLevel;
  }

  public zoomBy(delta: number): number {
    return this.setZoom(this.zoomLevel + delta);
  }

  public panByScreenDelta(dx: number, dy: number): void {
    const scale = 0.025 / Math.max(0.48, this.zoomLevel);
    const cosA = Math.cos(this.orbitAzimuth);
    const sinA = Math.sin(this.orbitAzimuth);
    // Trượt ngang theo trục phải của camera và dọc theo trục tiến/lùi trên mặt đất
    const moveX = -dx * cosA * scale - dy * sinA * scale;
    const moveZ = dx * sinA * scale - dy * cosA * scale;
    this.targetOffsetX = Math.max(-8.8, Math.min(8.8, this.targetOffsetX + moveX));
    this.targetOffsetZ = Math.max(-5.8, Math.min(5.8, this.targetOffsetZ + moveZ));
    this.applyCameraTransform();
  }

  public panByWorld(deltaX: number, deltaZ: number): void {
    this.targetOffsetX = Math.max(-8.8, Math.min(8.8, this.targetOffsetX + deltaX));
    this.targetOffsetZ = Math.max(-5.8, Math.min(5.8, this.targetOffsetZ + deltaZ));
    this.applyCameraTransform();
  }

  public orbitBy(deltaAzimuth: number, deltaPolar: number = 0): void {
    this.orbitAzimuth += deltaAzimuth;
    this.orbitPolar = Math.max(0.4, Math.min(1.25, this.orbitPolar + deltaPolar));
    this.applyCameraTransform();
  }

  public resetCamera(): void {
    this.zoomLevel = 1.0;
    this.orbitAzimuth = 0.62;
    this.orbitPolar = 0.88;
    this.targetOffsetX = 0;
    this.targetOffsetZ = 0.1;
    this.applyCameraTransform();
  }

  public toggleTimeOfDay(): 'day' | 'sunset' {
    this.timeOfDay = this.timeOfDay === 'day' ? 'sunset' : 'day';
    const isSunset = this.timeOfDay === 'sunset';
    this.scene.background = new THREE.Color(isSunset ? '#FDBA74' : '#7DD3FC');
    this.scene.fog = new THREE.Fog(isSunset ? '#FED7AA' : '#BAE6FD', 18, 44);
    if (this.hemiLight) {
      this.hemiLight.color.set(isSunset ? '#FFEDD5' : '#E0F2FE');
      this.hemiLight.groundColor.set(isSunset ? '#451A03' : '#14532D');
      this.hemiLight.intensity = isSunset ? 0.78 : 1.08;
    }
    if (this.sunLight) {
      this.sunLight.color.set(isSunset ? '#FB923C' : '#FFFBEB');
      this.sunLight.intensity = isSunset ? 1.35 : 1.55;
      this.sunLight.position.set(isSunset ? -9 : 7.5, isSunset ? 7.5 : 13, isSunset ? 7.5 : 6.5);
    }
    for (const light of this.lanternLights) {
      light.intensity = isSunset ? 2.4 : 0.35;
    }
    this.markShadowDirty();
    return this.timeOfDay;
  }

  private markShadowDirty(): void {
    if (this.renderer) {
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  private initWebGL(): void {
    if (typeof document === 'undefined' || typeof WebGLRenderingContext === 'undefined') {
      this.unavailable = true;
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      canvas.width = this.width;
      canvas.height = this.height;
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: false,
        powerPreference: 'low-power'
      });
      this.renderer.setSize(this.width, this.height, false);
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    } catch {
      this.renderer = null;
      this.unavailable = true;
    }
  }

  public isWebGLReady(): boolean {
    return Boolean(this.renderer && !this.unavailable);
  }

  public getDomCanvas(): HTMLCanvasElement | null {
    return this.renderer?.domElement ?? null;
  }

  public getAssetAvatar(key: FarmSeedId | FarmAnimalZoneId): HTMLCanvasElement | null {
    return this.avatarCache.get(key) ?? null;
  }

  private bakeAssetAvatar(key: FarmSeedId | FarmAnimalZoneId, rawScene: THREE.Object3D, bgHex: string): void {
    if (!this.renderer || typeof document === 'undefined' || this.avatarCache.has(key)) return;
    const thumbSize = 96;
    const out = document.createElement('canvas');
    out.width = thumbSize;
    out.height = thumbSize;
    const outCtx = out.getContext('2d');
    if (!outCtx) return;

    const thumbScene = new THREE.Scene();
    thumbScene.background = new THREE.Color(bgHex);
    thumbScene.add(new THREE.HemisphereLight('#FFFFFF', '#1E293B', 1.25));
    const dir = new THREE.DirectionalLight('#FFFBEB', 1.65);
    dir.position.set(2.5, 4, 3);
    thumbScene.add(dir);

    const model = normalizeModelToHeight(rawScene, key === 'fish' ? 0.82 : 1.28);
    model.rotation.y = key === 'fish' ? 0.78 : -0.45;
    thumbScene.add(model);

    const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
    cam.position.set(1.65, 1.35, 2.1);
    cam.lookAt(0, key === 'fish' ? 0.42 : 0.6, 0);

    const prevW = this.width;
    const prevH = this.height;
    this.renderer.setSize(thumbSize, thumbSize, false);
    this.renderer.render(thumbScene, cam);
    outCtx.drawImage(this.renderer.domElement, 0, 0, thumbSize, thumbSize);
    this.renderer.setSize(prevW, prevH, false);

    this.avatarCache.set(key, out);
  }

  private loadModel(path: string, onLoaded: (gltf: GLTF) => void): void {
    const cached = this.gltfCache.get(path);
    if (cached) {
      onLoaded(cached);
      return;
    }
    if (!this.loader || this.loadingPaths.has(path)) return;
    this.loadingPaths.add(path);
    this.loader.load(
      path,
      (gltf) => {
        this.loadingPaths.delete(path);
        this.gltfCache.set(path, gltf);
        this.polyforkModelsLoaded += 1;
        onLoaded(gltf);
        this.markShadowDirty();
      },
      undefined,
      () => {
        this.loadingPaths.delete(path);
      }
    );
  }

  private preloadPolyforkAssets(): void {
    // 1. Tháp Cối Xay Gió (Windpump Tower) góc Tây-Bắc
    this.loadModel('/models/farm/windpump.glb', (gltf) => {
      const wrapped = normalizeModelToHeight(gltf.scene.clone(), 3.6);
      wrapped.position.set(-6.3, 0, -3.65);
      wrapped.rotation.y = Math.PI / 5;
      this.windmillWheel = wrapped.getObjectByName('wheel') || wrapped.getObjectByName('fan-wheel') || null;
      this.windmillYaw = wrapped.getObjectByName('yaw') || wrapped.getObjectByName('head') || null;
      this.fallbackBlades.visible = false;
      this.scene.add(wrapped);
    });

    // 2. Chuồng Gà Cute (Chicken Coop) đặt tại Khu Nuôi Gà
    this.loadModel('/models/farm/coop.glb', (gltf) => {
      const chickenZone = this.zones.get('chicken');
      if (!chickenZone) return;
      const wrapped = normalizeModelToHeight(gltf.scene.clone(), 1.85);
      wrapped.position.set(0.35, 0.08, -0.55);
      wrapped.rotation.y = -Math.PI / 4;
      this.coopLidA = wrapped.getObjectByName('nest-lid-a') || null;
      chickenZone.group.add(wrapped);
    });

    // 3. Cây Táo Xanh (Apple Tree) góc Tây & góc Đông-Bắc tạo bóng mát hai bên vườn
    this.loadModel('/models/farm/apple-tree.glb', (gltf) => {
      const treeW = normalizeModelToHeight(gltf.scene.clone(), 3.2);
      treeW.position.set(-7.1, 0, -0.9);
      this.scene.add(treeW);

      const treeNE = normalizeModelToHeight(gltf.scene.clone(), 2.85);
      treeNE.position.set(9.1, 0, -2.9);
      treeNE.rotation.y = 1.2;
      this.scene.add(treeNE);
    });

    // 3b. Bụi Dâu Rừng, Bụi Xanh, Dương Xỉ & Hoa Dại Polyfork cho khu vườn xanh mướt
    this.loadModel('/models/farm/berry-bush.glb', (gltf) => {
      const spots: [number, number, number][] = [
        [-2.35, -3.7, 0.85],
        [3.65, -3.6, 0.9],
        [-4.95, 0.85, 0.8],
        [4.15, -1.3, 0.78],
        [-7.6, 3.65, 0.88],
        [10.2, 3.6, 0.85]
      ];
      for (const [bx, bz, h] of spots) {
        const bush = normalizeModelToHeight(gltf.scene.clone(), h);
        bush.position.set(bx, 0, bz);
        bush.rotation.y = bx * 0.7;
        this.scene.add(bush);
      }
    });

    this.loadModel('/models/farm/round-bush.glb', (gltf) => {
      const spots: [number, number, number][] = [
        [-8.3, -2.5, 0.95],
        [-4.25, -4.3, 0.85],
        [4.2, -4.4, 0.9],
        [-8.4, 3.3, 0.92],
        [3.95, 3.7, 0.82],
        [10.55, 0.4, 0.95],
        [10.45, -1.9, 0.88]
      ];
      for (const [bx, bz, h] of spots) {
        const bush = normalizeModelToHeight(gltf.scene.clone(), h);
        bush.position.set(bx, 0, bz);
        bush.rotation.y = bz * 0.9;
        this.scene.add(bush);
      }
    });

    this.loadModel('/models/farm/fern.glb', (gltf) => {
      const spots: [number, number, number][] = [
        [4.55, 0.15, 0.52],
        [4.45, 3.75, 0.56],
        [9.85, 3.9, 0.55],
        [10.1, 1.4, 0.5],
        [-6.9, -2.4, 0.54],
        [-5.1, -3.1, 0.48],
        [-8.0, 0.55, 0.5],
        [-4.35, 3.75, 0.52]
      ];
      for (const [fx, fz, h] of spots) {
        const fern = normalizeModelToHeight(gltf.scene.clone(), h);
        fern.position.set(fx, 0, fz);
        fern.rotation.y = fx + fz;
        this.scene.add(fern);
      }
    });

    this.loadModel('/models/farm/wildflower.glb', (gltf) => {
      const spots: [number, number, number][] = [
        [-6.6, -1.2, 0.42],
        [-6.2, -0.7, 0.36],
        [-4.55, 1.15, 0.38],
        [-4.1, 2.3, 0.4],
        [-3.1, 3.85, 0.42],
        [-1.8, 3.95, 0.38],
        [0.4, 3.9, 0.4],
        [2.2, 3.85, 0.42],
        [3.95, 2.9, 0.38],
        [4.35, -0.55, 0.4],
        [8.5, -2.55, 0.42],
        [9.4, -2.3, 0.38],
        [9.7, 3.35, 0.42],
        [4.9, 4.15, 0.4]
      ];
      for (const [wx, wz, h] of spots) {
        const fl = normalizeModelToHeight(gltf.scene.clone(), h);
        fl.position.set(wx, 0, wz);
        fl.rotation.y = wx * 1.3;
        this.scene.add(fl);
      }
    });

    // 4. Hàng Rào Gỗ Polyfork phía sau & khu bò
    this.loadModel('/models/farm/fence.glb', (gltf) => {
      for (let i = -4; i <= 4; i++) {
        const seg = normalizeModelToHeight(gltf.scene.clone(), 0.92);
        seg.position.set(i * 1.9, 0, -5.1);
        this.scene.add(seg);
      }
      const cowZone = this.zones.get('cow');
      if (cowZone) {
        const cowFence = normalizeModelToHeight(gltf.scene.clone(), 0.85);
        cowFence.position.set(0, 0.06, -1.28);
        cowZone.group.add(cowFence);
      }
    });

    // 5. Ô Đất Cày Polyfork (Tilled Soil Tile) vừa khít lọt lòng khung 36 ô (1.08 × 0.96)
    this.loadModel('/models/farm/soil.glb', (gltf) => {
      this.plots.forEach((pv) => {
        const tile = normalizeModelToBox(gltf.scene.clone(), 0.92, 0.08, 0.82);
        tile.position.y = 0.16;
        pv.soilTileModel = tile;
        pv.group.add(tile);
      });
    });

    // 6. Bình Tưới Nước Polyfork (Watering Can)
    this.loadModel('/models/farm/watering-can.glb', (gltf) => {
      const can = normalizeModelToHeight(gltf.scene.clone(), 0.75);
      this.wateringCanModel = can;
      this.wateringCanGroup.add(can);
    });

    // 7. Đàn Gà Vàng Polyfork (lên tới 8 con 3D có xương Idle/Walk/Run) trong Khu Nuôi Gà
    this.loadModel('/models/farm/chicken.glb', (gltf) => {
      this.bakeAssetAvatar('chicken', cloneSkeleton(gltf.scene), '#3B2F13');
      const chickenZone = this.zones.get('chicken');
      if (!chickenZone) return;
      this.fallbackChicken.visible = false;
      for (let i = 0; i < MAX_VISIBLE_ACTORS; i++) {
        const cloned = cloneSkeleton(gltf.scene);
        const wrapped = normalizeModelToHeight(cloned, 0.72);
        wrapped.position.set(-0.55 + (i % 4) * 0.35, 0.08, 0.35);
        wrapped.visible = i === 0;
        chickenZone.group.add(wrapped);

        const mixer = new THREE.AnimationMixer(cloned);
        const actions = new Map<string, THREE.AnimationAction>();
        for (const clip of gltf.animations) {
          actions.set(clip.name, mixer.clipAction(clip));
        }
        const startName = actions.has('Walk') ? 'Walk' : actions.keys().next().value || '';
        if (startName) actions.get(startName)?.play();

        chickenZone.actors.push({
          root: wrapped,
          mixer,
          actions,
          currentAction: startName,
          baseX: -0.15 + ((i % 3) - 1) * 0.28,
          baseZ: 0.35 + (i >= 4 ? 0.25 : 0),
          radius: 0.42 + (i % 4) * 0.16,
          speed: 0.85 + (i % 3) * 0.16,
          phase: i * 1.15,
          excitedTimer: 0
        });
      }
    });

    // 8. Kệ Bình Sữa & Đàn Bò Sữa Polyfork (Walk/Idle/Run) trong Khu Nuôi Bò
    this.loadModel('/models/farm/milk-stand.glb', (gltf) => {
      const cowZone = this.zones.get('cow');
      if (!cowZone) return;
      const stand = normalizeModelToHeight(gltf.scene.clone(), 1.28);
      stand.position.set(-0.85, 0.08, -0.58);
      stand.rotation.y = Math.PI / 5;
      cowZone.group.add(stand);
      if (gltf.animations.length > 0) {
        cowZone.envMixer = new THREE.AnimationMixer(stand);
        cowZone.envMixer.clipAction(gltf.animations[0])?.play();
      }
    });

    this.loadModel('/models/farm/cow.glb', (gltf) => {
      this.bakeAssetAvatar('cow', cloneSkeleton(gltf.scene), '#1F3A1E');
      const cowZone = this.zones.get('cow');
      if (!cowZone) return;
      for (let i = 0; i < MAX_VISIBLE_ACTORS; i++) {
        const cloned = cloneSkeleton(gltf.scene);
        const wrapped = normalizeModelToHeight(cloned, 0.95);
        wrapped.position.set(0.2, 0.08, 0.2);
        wrapped.visible = false;
        cowZone.group.add(wrapped);

        const mixer = new THREE.AnimationMixer(cloned);
        const actions = new Map<string, THREE.AnimationAction>();
        for (const clip of gltf.animations) {
          actions.set(clip.name, mixer.clipAction(clip));
        }
        const startName = actions.has('Idle') ? 'Idle' : actions.keys().next().value || '';
        if (startName) actions.get(startName)?.play();

        cowZone.actors.push({
          root: wrapped,
          mixer,
          actions,
          currentAction: startName,
          baseX: 0.15 + ((i % 3) - 1) * 0.25,
          baseZ: 0.25 + (i >= 4 ? 0.25 : 0),
          radius: 0.45 + (i % 4) * 0.14,
          speed: 0.52 + (i % 3) * 0.08,
          phase: i * 1.25,
          excitedTimer: 0
        });
      }
    });

    // 9. Hồ Cá Koi MỞ RỘNG (5.6 × 4.4) & Đàn Cá Koi nhỏ nhắn bơi chậm thanh bình
    this.loadModel('/models/farm/pond.glb', (gltf) => {
      const fishZone = this.zones.get('fish');
      if (!fishZone) return;
      const pond = normalizeModelToBox(gltf.scene.clone(), 5.6, 0.78, 4.4);
      pond.position.set(0, 0.04, 0);
      fishZone.group.add(pond);
      if (gltf.animations.length > 0) {
        fishZone.envMixer = new THREE.AnimationMixer(pond);
        fishZone.envMixer.clipAction(gltf.animations[0])?.play();
      }
    });

    this.loadModel('/models/farm/koi.glb', (gltf) => {
      this.bakeAssetAvatar('fish', cloneSkeleton(gltf.scene), '#0F3D5E');
      const fishZone = this.zones.get('fish');
      if (!fishZone) return;
      for (let i = 0; i < MAX_VISIBLE_ACTORS; i++) {
        const cloned = cloneSkeleton(gltf.scene);
        const wrapped = normalizeModelToHeight(cloned, 0.24);
        wrapped.position.set(0, 0.35, 0);
        wrapped.visible = i < 3;
        fishZone.group.add(wrapped);

        const mixer = new THREE.AnimationMixer(cloned);
        mixer.timeScale = 0.55;
        const actions = new Map<string, THREE.AnimationAction>();
        for (const clip of gltf.animations) {
          actions.set(clip.name, mixer.clipAction(clip));
        }
        const startName = actions.has('Swim') ? 'Swim' : actions.keys().next().value || '';
        if (startName) actions.get(startName)?.play();

        fishZone.actors.push({
          root: wrapped,
          mixer,
          actions,
          currentAction: startName,
          baseX: 0.15,
          baseZ: 0.05,
          radius: 0.95 + (i % 4) * 0.34,
          speed: 0.3 + (i % 3) * 0.08,
          phase: i * 1.1,
          excitedTimer: 0
        });
      }
    });

    // 10. Cừu Bông Polyfork (Idle / Walk) đi dạo bên cối xay gió
    this.loadModel('/models/farm/sheep.glb', (gltf) => {
      const cloned = cloneSkeleton(gltf.scene);
      const wrapped = normalizeModelToHeight(cloned, 1.0);
      wrapped.position.set(-3.8, 0, -2.7);
      this.scene.add(wrapped);

      const mixer = new THREE.AnimationMixer(cloned);
      const actions = new Map<string, THREE.AnimationAction>();
      for (const clip of gltf.animations) {
        actions.set(clip.name, mixer.clipAction(clip));
      }
      const startName = actions.has('Idle') ? 'Idle' : actions.keys().next().value || '';
      if (startName) actions.get(startName)?.play();
      this.sheepActor = {
        root: wrapped,
        mixer,
        actions,
        currentAction: startName,
        baseX: -3.7,
        baseZ: -2.65,
        radius: 0.55,
        speed: 0.5,
        phase: 1.5,
        excitedTimer: 0
      };
    });

    // 11. Nhà Kho Đỏ (Red Barn) + Tháp Kho Thóc (Grain Silo) trung tâm phía Bắc
    this.loadModel('/models/farm/red-barn.glb', (gltf) => {
      const barn = normalizeModelToHeight(gltf.scene.clone(), 3.15);
      barn.position.set(-0.6, 0, -4.45);
      const doorL = barn.getObjectByName('door-l');
      const doorR = barn.getObjectByName('door-r');
      if (doorL) doorL.rotation.y = -0.45;
      if (doorR) doorR.rotation.y = 0.45;
      this.scene.add(barn);
    });

    this.loadModel('/models/farm/silo.glb', (gltf) => {
      const silo = normalizeModelToHeight(gltf.scene.clone(), 3.65);
      silo.position.set(2.15, 0, -4.6);
      this.scene.add(silo);
    });

    // 12. Bù Nhìn Rơm (Scarecrow) gác vườn + Xe Cút Kít (Wheelbarrow) + Đống Rơm (Hay Bales)
    this.loadModel('/models/farm/scarecrow.glb', (gltf) => {
      const sc = normalizeModelToHeight(gltf.scene.clone(), 1.45);
      sc.position.set(-4.4, 0, 0.2);
      sc.rotation.y = 0.35;
      this.scarecrowHat = sc.getObjectByName('hat') || null;
      this.scarecrowGroup = sc;
      this.scene.add(sc);
    });

    this.loadModel('/models/farm/wheelbarrow.glb', (gltf) => {
      const wb = normalizeModelToHeight(gltf.scene.clone(), 0.72);
      wb.position.set(4.3, 0, 0.25);
      wb.rotation.y = -0.75;
      this.scene.add(wb);
    });

    this.loadModel('/models/farm/hay-bale.glb', (gltf) => {
      const positions: [number, number, number, number][] = [
        [-6.65, 0, 3.05, 0.2],
        [-6.15, 0, 3.25, -0.35],
        [1.1, 0, -3.15, 0.1]
      ];
      for (const [hx, hy, hz, rot] of positions) {
        const hay = normalizeModelToHeight(gltf.scene.clone(), 0.48);
        hay.position.set(hx, hy, hz);
        hay.rotation.y = rot;
        this.scene.add(hay);
      }
    });

    // 13. Tải sẵn 7 mẫu cây trồng Polyfork & render avatar 3D cho từng loại nông sản
    const seedBg: Record<FarmSeedId, string> = {
      seed_clover: '#143D23',
      seed_wheat: '#3F320D',
      seed_carrot: '#42200B',
      seed_tomato: '#451215',
      seed_corn: '#3A2E0B',
      seed_pumpkin: '#431D08',
      seed_golden: '#452807'
    };
    for (const [seedId, seedPath] of Object.entries(SEED_MODEL_PATHS) as [FarmSeedId, string][]) {
      this.loadModel(seedPath, (gltf) => {
        this.bakeAssetAvatar(seedId, gltf.scene.clone(), seedBg[seedId]);
        this.plots.forEach((pv) => {
          pv.lastSignature = '';
        });
      });
    }
  }

  private buildEnvironment(): void {
    const hemi = new THREE.HemisphereLight('#E0F2FE', '#14532D', 1.08);
    this.hemiLight = hemi;
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFFBEB', 1.55);
    sun.position.set(7.5, 13, 6.5);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 32;
    sun.shadow.camera.left = -9.5;
    sun.shadow.camera.right = 9.5;
    sun.shadow.camera.top = 9.5;
    sun.shadow.camera.bottom = -9.5;
    this.sunLight = sun;
    this.scene.add(sun);

    // Đèn lồng ấm áp tại Nhà Kho Đỏ, Chuồng Gà & Hồ Cá (rực rỡ khi bật Hoàng Hôn)
    const lanternCoords: [number, number, number][] = [
      [-0.55, 1.85, -2.55],
      [5.4, 1.5, -2.2],
      [5.4, 1.15, 2.05]
    ];
    for (const [lx, ly, lz] of lanternCoords) {
      const pLight = new THREE.PointLight('#FBBF24', 0.35, 6.5);
      pLight.position.set(lx, ly, lz);
      this.lanternLights.push(pLight);
      this.scene.add(pLight);
    }

    // Đảo cỏ xanh tươi mở rộng (22.2 × 13.4) cho Hồ Cá rộng lớn & 36 ô đất
    const grass = new THREE.Mesh(
      new THREE.BoxGeometry(22.2, 0.5, 13.4),
      new THREE.MeshStandardMaterial({ color: '#4ADE80', roughness: 0.85 })
    );
    grass.position.set(0.85, -0.25, -0.15);
    grass.receiveShadow = true;
    this.scene.add(grass);

    const earth = new THREE.Mesh(
      new THREE.BoxGeometry(21.6, 0.95, 12.9),
      new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.95 })
    );
    earth.position.set(0.85, -0.97, -0.15);
    this.scene.add(earth);

    // Lối đi lát đá cuội ấm áp nối Nhà Kho Đỏ -> Khu Cây -> Khu Gà -> Khu Bò -> Hồ Cá
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#D6D3D1', roughness: 0.9 });
    const stoneGeo = new THREE.CylinderGeometry(0.28, 0.32, 0.05, 8);
    const pathPoints: [number, number][] = [
      [-0.5, -2.55], [0, -2.25], [1.2, -2.1], [2.6, -2.0], [3.7, -2.0],
      [-3.55, 1.55], [-4.15, 1.75], [3.65, 1.75], [3.95, 1.85],
      [0, 3.2], [-1.6, 3.3], [1.6, 3.3]
    ];
    for (const [sx, sz] of pathPoints) {
      const stone = new THREE.Mesh(stoneGeo, stoneMat);
      stone.position.set(sx, 0.025, sz);
      stone.receiveShadow = true;
      this.scene.add(stone);
    }

    // Lá sen xanh & hoa sen hồng nổi nhẹ trên Hồ Cá Koi mở rộng
    const padMat = new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.7 });
    const lotusMat = new THREE.MeshStandardMaterial({ color: '#F472B6', emissive: '#EC4899', emissiveIntensity: 0.2 });
    const lotusSpots: [number, number][] = [[5.55, 3.25], [9.15, 0.85], [8.95, 3.3], [5.85, 0.75]];
    for (const [px, pz] of lotusSpots) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 12), padMat);
      pad.position.set(px, 0.36, pz);
      const lotus = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.14, 6), lotusMat);
      lotus.position.set(px, 0.43, pz);
      lotus.rotation.x = Math.PI;
      this.scene.add(pad, lotus);
    }

    // 4 Chú Bướm 3D giải phẫu cánh thật bay tuần tự từ cụm hoa này sang cụm hoa khác quanh viền vườn (không bay rối giữa ô cây)
    const butterflySpecs: { primary: string; accent: string; speed: number; waypoints: ButterflyWaypoint[] }[] = [
      {
        primary: '#F59E0B',
        accent: '#FEF08A',
        speed: 0.95,
        waypoints: [
          { x: -6.6, y: 0.95, z: -1.1 },
          { x: -4.5, y: 1.05, z: 1.2 },
          { x: -4.2, y: 0.9, z: 3.6 },
          { x: -6.3, y: 1.2, z: 3.3 }
        ]
      },
      {
        primary: '#EC4899',
        accent: '#FBCFE8',
        speed: 0.88,
        waypoints: [
          { x: -2.9, y: 0.85, z: 3.85 },
          { x: -0.4, y: 0.95, z: 4.0 },
          { x: 2.3, y: 0.85, z: 3.85 },
          { x: 0.2, y: 1.15, z: 4.25 }
        ]
      },
      {
        primary: '#38BDF8',
        accent: '#E0F2FE',
        speed: 1.02,
        waypoints: [
          { x: 5.5, y: 0.78, z: 3.25 },
          { x: 8.9, y: 0.82, z: 3.3 },
          { x: 9.2, y: 0.85, z: 0.9 },
          { x: 5.8, y: 0.76, z: 0.75 }
        ]
      },
      {
        primary: '#A855F7',
        accent: '#FDE047',
        speed: 0.9,
        waypoints: [
          { x: 4.3, y: 1.0, z: -0.6 },
          { x: 8.4, y: 1.25, z: -2.4 },
          { x: 3.7, y: 1.1, z: -3.5 },
          { x: -2.2, y: 1.15, z: -3.6 }
        ]
      }
    ];
    for (let i = 0; i < butterflySpecs.length; i++) {
      const spec = butterflySpecs[i];
      const { group, wingL, wingR } = createRealisticButterfly(spec.primary, spec.accent);
      const startWp = spec.waypoints[0];
      group.position.set(startWp.x, startWp.y, startWp.z);
      this.scene.add(group);
      this.butterflies.push({
        group,
        wingL,
        wingR,
        waypoints: spec.waypoints,
        waypointIndex: 1,
        perchTimer: i * 0.45,
        wingPhase: i * 1.4,
        speed: spec.speed
      });
    }

    // Các cụm ngọn cỏ xanh 3D & hoa nhỏ xen kẽ quanh bãi cỏ (ngoài vùng 36 ô đất)
    const tuftMat = new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.75 });
    const tuftCoords: [number, number][] = [
      [-7.9, -1.6], [-7.5, 0.2], [-4.8, 2.9], [-3.7, 3.6], [-1.1, 3.85],
      [1.3, 3.85], [3.6, 3.55], [4.1, -1.4], [8.8, -1.2], [9.8, 0.1],
      [9.9, 2.7], [4.7, -3.5], [-3.3, -3.8], [0.8, -3.2], [-6.1, 3.7], [7.8, 4.1]
    ];
    for (const [tx, tz] of tuftCoords) {
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.26 + (b % 2) * 0.08, 4), tuftMat);
        blade.position.set(tx + (b - 1) * 0.09, 0.12, tz + (b % 2) * 0.07);
        blade.rotation.z = (b - 1) * 0.24;
        this.scene.add(blade);
      }
    }

    // Hoa cúc & sỏi nhỏ trang trí rìa cỏ cho vườn thêm cute
    const flowerPalette = ['#FEF08A', '#FB718B', '#F472B6', '#FFFFFF'];
    const flowerStemMat = new THREE.MeshStandardMaterial({ color: '#16A34A' });
    for (let i = 0; i < 14; i++) {
      const fx = i < 7 ? -5.8 + i * 0.48 : 3.9 + (i - 7) * 0.42;
      const fz = i < 7 ? 3.85 - (i % 2) * 0.45 : -0.8 + (i % 3) * 0.45;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 6), flowerStemMat);
      stem.position.set(fx, 0.11, fz);
      const bloom = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 8, 8),
        new THREE.MeshStandardMaterial({ color: flowerPalette[i % flowerPalette.length], roughness: 0.5 })
      );
      bloom.position.set(fx, 0.24, fz);
      this.scene.add(stem, bloom);
    }

    // Placeholder nhẹ cho cối xay gió & gà trước khi GLB tải xong
    this.fallbackBlades.position.set(-5.6, 2.0, -2.7);
    const bladeGeo = new THREE.BoxGeometry(0.16, 1.3, 0.05);
    const bladeMat = new THREE.MeshStandardMaterial({ color: '#FDE68A' });
    const b1 = new THREE.Mesh(bladeGeo, bladeMat);
    const b2 = new THREE.Mesh(bladeGeo, bladeMat);
    b2.rotation.z = Math.PI / 2;
    this.fallbackBlades.add(b1, b2);
    this.scene.add(this.fallbackBlades);

    this.fallbackChicken.position.set(5.4, 0, -1.7);
    const cBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#FACC15' })
    );
    cBody.position.y = 0.34;
    this.fallbackChicken.add(cBody);
    this.scene.add(this.fallbackChicken);

    // Mây 3D bồng bềnh
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.9 });
    for (let i = 0; i < 3; i++) {
      const cg = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), cloudMat);
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 10), cloudMat);
      s2.position.set(0.42, -0.06, 0);
      const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 10), cloudMat);
      s3.position.set(-0.38, -0.08, 0);
      cg.add(s1, s2, s3);
      cg.position.set(-4 + i * 4.2, 4.3 + (i % 2) * 0.45, -6.6);
      this.clouds.push(cg);
      this.scene.add(cg);
    }
  }

  private getPlotWorldCenter(index: number): { x: number; z: number } {
    const col = index % PLOT_COLS;
    const row = Math.floor(index / PLOT_COLS);
    return {
      x: (col - 2.5) * PLOT_SPACING_X,
      z: (row - 2.5) * PLOT_SPACING_Z + 0.35
    };
  }

  private buildPlotMeshes(): void {
    const frameGeo = new THREE.BoxGeometry(1.08, 0.18, 0.96);
    const soilGeo = new THREE.BoxGeometry(0.94, 0.2, 0.84);
    const hitGeo = new THREE.BoxGeometry(1.08, 0.24, 0.96);
    const haloGeo = new THREE.RingGeometry(0.42, 0.54, 20);
    const postGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.58, 6);
    const postMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.85 });
    const boardGeo = new THREE.BoxGeometry(0.56, 0.28, 0.07);
    const signTex = createBuySignTexture();
    const boardSideMat = new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.75 });
    const boardFrontMat = signTex
      ? new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.65 })
      : new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.65 });
    const boardMaterials = [
      boardSideMat,
      boardSideMat,
      boardSideMat,
      boardSideMat,
      boardFrontMat,
      boardFrontMat
    ];

    for (let i = 0; i < MAX_PLOTS; i++) {
      const pos = this.getPlotWorldCenter(i);
      const group = new THREE.Group();
      group.position.set(pos.x, 0, pos.z);

      const frameMat = new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.75 });
      const frameMesh = new THREE.Mesh(frameGeo, frameMat);
      frameMesh.position.y = 0.09;
      frameMesh.castShadow = true;
      frameMesh.receiveShadow = true;
      frameMesh.visible = i < 6;

      const soilMat = new THREE.MeshStandardMaterial({ color: '#5C2E14', roughness: 0.95 });
      const soilMesh = new THREE.Mesh(soilGeo, soilMat);
      soilMesh.position.y = 0.1;
      soilMesh.receiveShadow = true;
      soilMesh.visible = i < 6;

      const hitMesh = new THREE.Mesh(
        hitGeo,
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      hitMesh.position.y = 0.12;
      hitMesh.userData.plotIndex = i;

      // Cọc gỗ 3D cắm ngay trên ô chưa mua với bảng gỗ ghi chữ "MUA"
      const lockMesh = new THREE.Group();
      const stakePost = new THREE.Mesh(postGeo, postMat);
      stakePost.position.y = 0.29;
      stakePost.castShadow = true;
      stakePost.userData.plotIndex = i;
      const stakeBoard = new THREE.Mesh(boardGeo, boardMaterials);
      stakeBoard.position.set(0, 0.56, 0.02);
      stakeBoard.rotation.y = 0.42; // Xoay hướng thẳng về góc camera 3/4 để đọc chữ MUA rõ nhất
      stakeBoard.castShadow = true;
      stakeBoard.userData.plotIndex = i;
      lockMesh.add(stakePost, stakeBoard);
      lockMesh.visible = i === 6;

      const haloMat = new THREE.MeshBasicMaterial({
        color: '#4ADE80',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.8
      });
      const readyHalo = new THREE.Mesh(haloGeo, haloMat);
      readyHalo.rotation.x = -Math.PI / 2;
      readyHalo.position.y = 0.21;
      readyHalo.visible = false;

      const cropGroup = new THREE.Group();
      cropGroup.position.y = 0.2;

      group.add(frameMesh, soilMesh, hitMesh, lockMesh, readyHalo, cropGroup);
      this.scene.add(group);

      this.plots.push({
        group,
        hitMesh,
        soilMesh,
        soilTileModel: null,
        frameMesh,
        lockMesh,
        cropGroup,
        readyHalo,
        lastSignature: ''
      });
    }
  }

  private buildAnimalZones(): void {
    const configs: {
      id: FarmAnimalZoneId;
      padColor: string;
      productColor: string;
      w: number;
      d: number;
      haloR: number;
    }[] = [
      { id: 'chicken', padColor: '#CA8A04', productColor: '#FEF08A', w: 3.15, d: 2.65, haloR: 1.25 },
      { id: 'cow', padColor: '#65A30D', productColor: '#F8FAFC', w: 3.15, d: 2.65, haloR: 1.25 },
      { id: 'fish', padColor: '#4ADE80', productColor: '#38BDF8', w: 5.85, d: 4.65, haloR: 2.35 }
    ];

    for (const cfg of configs) {
      const center = ANIMAL_ZONE_CENTERS[cfg.id];
      const group = new THREE.Group();
      group.position.set(center.x, 0, center.z);

      const padMesh = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w, 0.14, cfg.d),
        new THREE.MeshStandardMaterial({ color: cfg.padColor, roughness: 0.85 })
      );
      padMesh.position.y = 0.06;
      padMesh.receiveShadow = true;

      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w + 0.1, 1.45, cfg.d + 0.1),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      hitMesh.position.y = 0.65;
      hitMesh.userData.zoneId = cfg.id;

      const lockMesh = new THREE.Group();
      const lockBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.48, 0.28),
        new THREE.MeshStandardMaterial({ color: '#FACC15', metalness: 0.4, roughness: 0.3 })
      );
      lockBody.position.y = 0.52;
      const lockShackle = new THREE.Mesh(
        new THREE.TorusGeometry(0.18, 0.05, 8, 16, Math.PI),
        new THREE.MeshStandardMaterial({ color: '#E2E8F0', metalness: 0.6, roughness: 0.3 })
      );
      lockShackle.position.y = 0.76;
      lockMesh.add(lockBody, lockShackle);
      if (cfg.id === 'fish') {
        lockMesh.position.set(1.2, 0.15, 0.8);
      }

      const readyHalo = new THREE.Mesh(
        new THREE.RingGeometry(cfg.haloR, cfg.haloR + 0.26, 28),
        new THREE.MeshBasicMaterial({
          color: '#4ADE80',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.82
        })
      );
      readyHalo.rotation.x = -Math.PI / 2;
      readyHalo.position.y = 0.16;
      readyHalo.visible = false;

      // Vật phẩm thu hoạch 3D nổi lơ lửng khi sẵn sàng (Trứng vàng / Bình Sữa Bò 3D / Cá vàng)
      const productMesh = new THREE.Group();
      for (let k = 0; k < 3; k++) {
        if (cfg.id === 'cow') {
          const milkBottle = createMilkBottleMesh(0.95, true);
          milkBottle.position.set((k - 1) * 0.48, 0.72, 0.35);
          productMesh.add(milkBottle);
        } else {
          const orb = new THREE.Mesh(
            new THREE.SphereGeometry(0.16, 10, 10),
            new THREE.MeshStandardMaterial({
              color: cfg.productColor,
              emissive: '#FACC15',
              emissiveIntensity: 0.45,
              roughness: 0.25
            })
          );
          orb.scale.set(1, cfg.id === 'chicken' ? 1.25 : 1, 1);
          orb.position.set((k - 1) * 0.42, 0.95, 0.35);
          productMesh.add(orb);
        }
      }
      productMesh.visible = false;

      // Đặt sẵn 2 bình sữa 3D dễ nhận biết ngay góc chuồng bò
      if (cfg.id === 'cow') {
        const displayBottleA = createMilkBottleMesh(0.85, false);
        displayBottleA.position.set(-1.1, 0.13, 0.75);
        const displayBottleB = createMilkBottleMesh(0.75, false);
        displayBottleB.position.set(-0.78, 0.13, 0.9);
        group.add(displayBottleA, displayBottleB);
      }

      group.add(padMesh, hitMesh, lockMesh, readyHalo, productMesh);
      this.scene.add(group);

      this.zones.set(cfg.id, {
        id: cfg.id,
        center,
        group,
        hitMesh,
        padMesh,
        readyHalo,
        lockMesh,
        actors: [],
        envMixer: null,
        productMesh
      });
    }
  }

  public getCropStage(ratio: number, isReady: boolean): 0 | 1 | 2 | 3 {
    if (isReady || ratio >= 1) return 3;
    if (ratio >= 0.6) return 2;
    if (ratio >= 0.25) return 1;
    return 0;
  }

  private rebuildCropMesh(plotVisual: PlotVisual3D, seedId: FarmSeedId | null, stage: 0 | 1 | 2 | 3): void {
    while (plotVisual.cropGroup.children.length > 0) {
      plotVisual.cropGroup.remove(plotVisual.cropGroup.children[0]);
    }
    if (!seedId) return;

    const leafMat = new THREE.MeshStandardMaterial({ color: '#22C55E', roughness: 0.6 });
    const stemMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.7 });

    // Giai đoạn 0: Hạt nảy mầm (mô đất nhỏ + 2 lá mầm xanh)
    if (stage === 0) {
      const mound = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.95 })
      );
      mound.scale.set(1.3, 0.5, 1.3);
      mound.position.y = 0.04;
      const sprout = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.18, 6), stemMat);
      sprout.position.y = 0.13;
      const leafL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), leafMat);
      leafL.scale.set(1.4, 0.35, 0.75);
      leafL.position.set(-0.07, 0.22, 0);
      leafL.rotation.z = 0.35;
      const leafR = leafL.clone();
      leafR.position.set(0.07, 0.22, 0);
      leafR.rotation.z = -0.35;
      plotVisual.cropGroup.add(mound, sprout, leafL, leafR);
      return;
    }

    // Giai đoạn 1: Cây con vươn lá xanh xòe đều 4 hướng
    if (stage === 1) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.34, 8), stemMat);
      stem.position.y = 0.17;
      stem.castShadow = true;
      plotVisual.cropGroup.add(stem);
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2 + 0.4;
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), leafMat);
        leaf.scale.set(1.5, 0.35, 0.8);
        leaf.position.set(Math.cos(ang) * 0.14, 0.26 + (i % 2) * 0.06, Math.sin(ang) * 0.14);
        leaf.rotation.y = -ang;
        leaf.rotation.z = -0.25;
        leaf.castShadow = true;
        plotVisual.cropGroup.add(leaf);
      }
      return;
    }

    // Giai đoạn 2 (Đơm hoa / Kết nụ) & Giai đoạn 3 (Chín rực rỡ / Trĩu quả): Dùng asset Polyfork GLB + chi tiết sinh trưởng
    const isReady = stage === 3;
    const path = SEED_MODEL_PATHS[seedId];
    const cached = this.gltfCache.get(path);
    if (cached) {
      const heightBySeed: Record<FarmSeedId, number> = {
        seed_clover: 0.5,
        seed_wheat: 0.78,
        seed_carrot: 0.58,
        seed_tomato: 0.9,
        seed_corn: 0.88,
        seed_pumpkin: 0.56,
        seed_golden: 0.96
      };
      const fullH = heightBySeed[seedId] ?? 0.65;
      const targetH = isReady ? fullH : fullH * 0.78;
      const model = normalizeModelToHeight(cached.scene.clone(), targetH);
      model.traverse((obj) => {
        if (obj.name === 'fruit' || obj.name === 'yield') {
          obj.visible = isReady;
        }
      });
      plotVisual.cropGroup.add(model);

      // Nụ hoa đặc trưng ở Giai đoạn 2
      if (!isReady) {
        let budColor = '#FDE047';
        if (seedId === 'seed_clover') budColor = '#FCA5A5';
        else if (seedId === 'seed_tomato') budColor = '#FEF08A';
        else if (seedId === 'seed_carrot' || seedId === 'seed_pumpkin') budColor = '#FDBA74';
        else if (seedId === 'seed_corn' || seedId === 'seed_wheat') budColor = '#FEF08A';
        const bud = new THREE.Mesh(
          new THREE.SphereGeometry(0.1, 8, 8),
          new THREE.MeshStandardMaterial({ color: budColor, emissive: budColor, emissiveIntensity: 0.2 })
        );
        bud.position.y = targetH + 0.04;
        plotVisual.cropGroup.add(bud);
        return;
      }

      // Giai đoạn 3 chín rực rỡ: thêm hào quang vàng / đồng xu vàng quay trên Cây Vàng Thần
      if (seedId === 'seed_golden') {
        const coinGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.03, 12);
        const coinMat = new THREE.MeshStandardMaterial({
          color: '#FEF08A',
          emissive: '#F59E0B',
          emissiveIntensity: 0.5,
          metalness: 0.75,
          roughness: 0.2
        });
        for (let c = 0; c < 3; c++) {
          const coin = new THREE.Mesh(coinGeo, coinMat);
          const a = (c * Math.PI * 2) / 3;
          coin.position.set(Math.cos(a) * 0.38, 0.88, Math.sin(a) * 0.38);
          coin.rotation.x = Math.PI / 2;
          plotVisual.cropGroup.add(coin);
        }
      }
      return;
    }

    // Fallback gọn nhẹ khi GLB đang nạp frame đầu
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.42, 8), stemMat);
    stem.position.y = 0.21;
    const bud = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 10),
      new THREE.MeshStandardMaterial({ color: seedId === 'seed_golden' ? '#FACC15' : '#22C55E' })
    );
    bud.position.y = 0.46;
    plotVisual.cropGroup.add(stem, bud);
  }

  public triggerWateringAnimation(plotIndex: number): void {
    this.wateringAnim = { plotIdx: plotIndex, timer: 0, duration: 0.95, dripAccum: 0 };
    this.spawnBurst(plotIndex, '#38BDF8');
  }

  public triggerChickenCelebrate(): void {
    const chickenZone = this.zones.get('chicken');
    if (chickenZone) {
      chickenZone.actors.forEach((a) => {
        a.excitedTimer = 2.6;
      });
    }
  }

  public triggerZoneCelebrate(zoneId: FarmAnimalZoneId, color: string): void {
    const zv = this.zones.get(zoneId);
    if (!zv) return;
    zv.actors.forEach((a) => {
      a.excitedTimer = 2.6;
    });
    this.spawnBurstAt(zv.center.x, zv.center.z, color);
  }

  public spawnBurst(plotIndex: number, hexColor: string): void {
    const pos = this.getPlotWorldCenter(plotIndex);
    this.spawnBurstAt(pos.x, pos.z, hexColor);
  }

  private acquireParticleMesh(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
    const recycled = this.particleMeshPool.pop();
    if (recycled) {
      recycled.geometry = geo;
      recycled.material = mat;
      recycled.scale.setScalar(1);
      recycled.visible = true;
      return recycled;
    }
    const mesh = new THREE.Mesh(geo, mat);
    this.scene.add(mesh);
    return mesh;
  }

  private spawnBurstAt(wx: number, wz: number, hexColor: string): void {
    let mat = this.burstMatCache.get(hexColor);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color: hexColor, emissive: hexColor, emissiveIntensity: 0.45 });
      this.burstMatCache.set(hexColor, mat);
    }
    for (let i = 0; i < 14; i++) {
      const mesh = this.acquireParticleMesh(this.burstGeo, mat);
      mesh.position.set(wx, 0.65, wz);
      const ang = (i / 14) * Math.PI * 2;
      const spd = 1.4 + Math.random() * 1.8;
      this.particles3D.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: 2.3 + Math.random() * 2.0,
        vz: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.78
      });
    }
  }

  private switchActorAction(actor: AnimatedRigActor, nextName: string): void {
    if (!nextName || actor.currentAction === nextName || !actor.actions.has(nextName)) return;
    const prev = actor.actions.get(actor.currentAction);
    const next = actor.actions.get(nextName);
    if (!next) return;
    next.reset().fadeIn(0.22).play();
    prev?.fadeOut(0.22);
    actor.currentAction = nextName;
  }

  private updateActor(
    actor: AnimatedRigActor | null,
    dt: number,
    t: number,
    reducedMotion: boolean,
    isAquatic: boolean = false
  ): void {
    if (!actor || !actor.root.visible) return;
    actor.mixer.update(dt);
    if (reducedMotion) return;

    const fastClip = isAquatic ? 'Swim fast' : 'Run';
    const moveClip = isAquatic ? 'Swim' : 'Walk';

    if (actor.excitedTimer > 0) {
      actor.excitedTimer = Math.max(0, actor.excitedTimer - dt);
      this.switchActorAction(actor, actor.actions.has(fastClip) ? fastClip : moveClip);
      actor.phase += dt * actor.speed * (isAquatic ? 1.5 : 2.3);
    } else if (isAquatic) {
      this.switchActorAction(actor, moveClip);
      actor.phase += dt * actor.speed;
    } else {
      const walkCycle = Math.sin(t * 0.55 + actor.phase);
      if (walkCycle > -0.25) {
        this.switchActorAction(actor, moveClip);
        actor.phase += dt * actor.speed;
      } else {
        this.switchActorAction(actor, 'Idle');
      }
    }

    const nextX = actor.baseX + Math.cos(actor.phase) * actor.radius;
    const nextZ = actor.baseZ + Math.sin(actor.phase) * actor.radius;
    const dx = nextX - actor.root.position.x;
    const dz = nextZ - actor.root.position.z;
    if (Math.abs(dx) + Math.abs(dz) > 0.001) {
      actor.root.rotation.y = Math.atan2(dx, dz);
    }
    actor.root.position.x = nextX;
    actor.root.position.z = nextZ;
  }

  public updateAndRender(
    farmSystem: FarmSystem,
    selectedPlotIndex: number,
    hoveredPlotIndex: number,
    dt: number,
    reducedMotion: boolean,
    selectedZoneId: FarmAnimalZoneId | null = null,
    hoveredZoneId: FarmAnimalZoneId | null = null
  ): void {
    const now = Date.now();
    const t = reducedMotion ? 0 : now / 1000;
    const state = farmSystem.getState();

    // Diễn hoạt Polyfork Windpump, Coop, Sheep & Mây
    if (!reducedMotion) {
      if (this.windmillWheel) {
        this.windmillWheel.rotation.z += dt * 2.2;
      } else {
        this.fallbackBlades.rotation.z += dt * 1.4;
      }
      if (this.windmillYaw) {
        this.windmillYaw.rotation.y = Math.sin(t * 0.45) * 0.18;
      }
      if (this.coopLidA) {
        this.coopLidA.rotation.x = -0.18 - Math.max(0, Math.sin(t * 1.4)) * 0.25;
      }
      if (this.scarecrowGroup) {
        this.scarecrowGroup.rotation.z = Math.sin(t * 1.6) * 0.045;
      }
      if (this.scarecrowHat) {
        this.scarecrowHat.rotation.z = Math.sin(t * 2.2) * 0.08;
      }
      for (const bf of this.butterflies) {
        if (bf.perchTimer > 0) {
          bf.perchTimer = Math.max(0, bf.perchTimer - dt);
          bf.wingPhase += dt * 4.5;
          const restFlap = 0.28 + Math.sin(bf.wingPhase) * 0.26;
          bf.wingL.rotation.z = -restFlap;
          bf.wingR.rotation.z = restFlap;
          continue;
        }

        const target = bf.waypoints[bf.waypointIndex];
        const dx = target.x - bf.group.position.x;
        const dy = target.y - bf.group.position.y;
        const dz = target.z - bf.group.position.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < 0.08) {
          bf.waypointIndex = (bf.waypointIndex + 1) % bf.waypoints.length;
          bf.perchTimer = 1.1;
          continue;
        }

        const step = Math.min(dist, bf.speed * dt);
        bf.group.position.x += (dx / dist) * step;
        bf.group.position.z += (dz / dist) * step;
        bf.group.position.y += (dy / dist) * step + Math.sin(bf.wingPhase * 0.5) * 0.002;
        if (Math.abs(dx) + Math.abs(dz) > 0.001) {
          bf.group.rotation.y = Math.atan2(dx, dz);
        }
        bf.wingPhase += dt * 11.5;
        const flap = Math.sin(bf.wingPhase) * 0.68;
        bf.wingL.rotation.z = flap;
        bf.wingR.rotation.z = -flap;
      }
      const chickenActorsCount = this.zones.get('chicken')?.actors.length ?? 0;
      if (chickenActorsCount === 0) {
        this.fallbackChicken.position.y = Math.abs(Math.sin(t * 3.2)) * 0.08;
      }
      this.clouds.forEach((c, idx) => {
        c.position.x += dt * (0.24 + idx * 0.08);
        if (c.position.x > 8.5) c.position.x = -8.5;
      });
    }

    this.updateActor(this.sheepActor, dt, t, reducedMotion);

    // Cập nhật 3 Khu Chăn Nuôi (Gà, Bò, Cá)
    this.zones.forEach((zv, zoneId) => {
      const zState = state.animals?.[zoneId];
      const prog = farmSystem.getAnimalProgress(zState, now);
      const unlocked = Boolean(zState?.unlocked);
      const count = zState?.count ?? 0;
      const isReady = prog.status === 'ready';
      const isSel = selectedZoneId === zoneId;
      const isHov = hoveredZoneId === zoneId;

      zv.lockMesh.visible = !unlocked;
      zv.readyHalo.visible = isReady;
      zv.productMesh.visible = isReady;
      if (isReady && !reducedMotion) {
        zv.readyHalo.scale.setScalar(1 + Math.sin(t * 5) * 0.06);
        zv.productMesh.position.y = Math.sin(t * 4) * 0.12;
      }
      const padMat = zv.padMesh.material as THREE.MeshStandardMaterial;
      if (zoneId === 'fish') {
        if (isReady) padMat.color.set('#22C55E');
        else if (isSel || isHov) padMat.color.set('#86EFAC');
        else padMat.color.set('#4ADE80');
      } else if (!unlocked) {
        padMat.color.set('#334155');
      } else if (isReady) {
        padMat.color.set('#22C55E');
      } else if (isSel || isHov) {
        padMat.color.set('#FACC15');
      } else {
        padMat.color.set(zoneId === 'chicken' ? '#CA8A04' : '#65A30D');
      }

      zv.group.position.y = isHov && !reducedMotion ? 0.08 : 0;

      if (zv.envMixer && !reducedMotion) {
        zv.envMixer.update(dt);
      }

      zv.actors.forEach((actor, idx) => {
        if (zoneId === 'fish') {
          actor.root.visible = unlocked ? idx < count : idx < 3;
        } else {
          actor.root.visible = unlocked && idx < count;
        }
        if ((isReady || (zoneId === 'fish' && this.fishingVisualState === 'biting')) && actor.excitedTimer <= 0) {
          actor.excitedTimer = 0.4;
        }
        this.updateActor(actor, dt, t, reducedMotion, zoneId === 'fish');
      });
    });

    // Diễn hoạt Cần Câu & Phao 3D trên Hồ Câu Cá
    if (this.fishingVisualState === 'idle') {
      this.fishingBobber.visible = false;
      this.fishingRipple.visible = false;
      this.fishingRodGroup.rotation.z = 0;
    } else {
      this.fishingBobber.visible = true;
      this.fishingRipple.visible = true;
      const isBiting = this.fishingVisualState === 'biting';
      const bobY = isBiting ? Math.sin(t * 18) * 0.14 : Math.sin(t * 3) * 0.04;
      this.fishingBobber.position.y = 0.38 + bobY;
      this.fishingRodGroup.rotation.z = isBiting ? Math.sin(t * 16) * 0.16 : Math.sin(t * 2.5) * 0.03;
      const ripScale = isBiting ? 1 + ((t * 3.5) % 1) * 1.4 : 1 + ((t * 1.2) % 1) * 0.6;
      this.fishingRipple.scale.setScalar(ripScale);
    }

    // Bình tưới nước 3D nghiêng rót nước trên ô đang tưới
    if (this.wateringAnim && this.wateringCanModel) {
      this.wateringAnim.timer += dt;
      if (this.wateringAnim.timer >= this.wateringAnim.duration) {
        this.wateringAnim = null;
        this.wateringCanGroup.visible = false;
      } else {
        const p = this.wateringAnim.timer / this.wateringAnim.duration;
        const pos = this.getPlotWorldCenter(this.wateringAnim.plotIdx);
        this.wateringCanGroup.visible = true;
        this.wateringCanGroup.position.set(pos.x + 0.65, 1.35 + Math.sin(p * Math.PI) * 0.25, pos.z + 0.15);
        this.wateringCanGroup.rotation.set(0, -0.4, Math.sin(p * Math.PI) * 0.65);

        this.wateringAnim.dripAccum += dt;
        if (this.wateringAnim.dripAccum >= 0.08 && !reducedMotion) {
          this.wateringAnim.dripAccum = 0;
          const drop = this.acquireParticleMesh(this.wateringDropGeo, this.wateringDropMat);
          drop.position.set(pos.x + (Math.random() - 0.5) * 0.35, 1.1, pos.z + (Math.random() - 0.5) * 0.35);
          this.particles3D.push({ mesh: drop, vx: 0, vy: -2.4, vz: 0, life: 0, maxLife: 0.35 });
        }
      }
    } else {
      this.wateringCanGroup.visible = false;
    }

    // Cập nhật 36 ô đất 3D (chỉ hiển thị duy nhất 1 cọc gỗ "MUA" ở ô chưa mở tiếp theo)
    const nextBuyPlotIdx = state.plots.findIndex((p) => !p.unlocked);
    state.plots.forEach((plot: FarmPlot, idx: number) => {
      const pv = this.plots[idx];
      if (!pv) return;
      const prog = farmSystem.getPlotProgress(plot, now);
      const isLocked = prog.status === 'locked';
      const isNextBuyStake = isLocked && idx === nextBuyPlotIdx;
      const isReady = prog.status === 'ready';
      const isSelected = idx === selectedPlotIndex;
      const isHovered = idx === hoveredPlotIndex;

      const prevLockVis = pv.lockMesh.visible;
      const prevSoilVis = pv.soilMesh.visible;
      pv.lockMesh.visible = isNextBuyStake;
      pv.frameMesh.visible = !isLocked;
      pv.soilMesh.visible = !isLocked;
      if (pv.soilTileModel) {
        pv.soilTileModel.visible = !isLocked;
      }
      if (prevLockVis !== pv.lockMesh.visible || prevSoilVis !== pv.soilMesh.visible) {
        this.markShadowDirty();
      }
      pv.readyHalo.visible = isReady;
      if (isReady && !reducedMotion) {
        pv.readyHalo.scale.setScalar(1 + Math.sin(t * 5) * 0.06);
      }

      if (isNextBuyStake) {
        pv.lockMesh.scale.setScalar(isHovered || isSelected ? 1.2 : 1.0);
      } else if (!isLocked) {
        const soilMat = pv.soilMesh.material as THREE.MeshStandardMaterial;
        soilMat.color.set(plot.watered ? '#3E1F0D' : '#5C2E14');

        const frameMat = pv.frameMesh.material as THREE.MeshStandardMaterial;
        if (isReady) frameMat.color.set('#22C55E');
        else if (isSelected || isHovered) frameMat.color.set('#FACC15');
        else frameMat.color.set('#92400E');
      }

      pv.group.position.y = isHovered && !reducedMotion ? 0.08 : 0;

      const stage = this.getCropStage(prog.ratio, isReady);
      const sig = `${plot.seedId || 'none'}_s${stage}`;
      if (pv.lastSignature !== sig) {
        pv.lastSignature = sig;
        this.rebuildCropMesh(pv, plot.seedId, stage);
        this.markShadowDirty();
      }

      if (plot.seedId) {
        const stageScale = stage === 0 ? 0.92 : stage === 1 ? 0.96 : stage === 2 ? 0.95 : 1.06;
        pv.cropGroup.scale.setScalar(stageScale);
        pv.cropGroup.rotation.z = reducedMotion ? 0 : Math.sin(t * 2.6 + idx) * (isReady ? 0.08 : 0.035);
        if (seedIdRotate(plot.seedId, stage) && !reducedMotion) {
          pv.cropGroup.rotation.y += dt * 0.95;
        } else {
          pv.cropGroup.rotation.y = 0;
        }
        if (isReady && !reducedMotion) {
          pv.cropGroup.position.y = 0.2 + Math.abs(Math.sin(t * 3.5 + idx)) * 0.06;
        } else {
          pv.cropGroup.position.y = 0.2;
        }
      }
    });

    // Cập nhật hạt 3D (pool mesh tái sử dụng tránh GC & rò rỉ GPU)
    for (let i = this.particles3D.length - 1; i >= 0; i--) {
      const p = this.particles3D[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.mesh.visible = false;
        if (this.particleMeshPool.length < 96) {
          this.particleMeshPool.push(p.mesh);
        } else {
          this.scene.remove(p.mesh);
        }
        this.particles3D.splice(i, 1);
        continue;
      }
      p.vy -= 7.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const s = Math.max(0.01, 1 - p.life / p.maxLife);
      p.mesh.scale.setScalar(s);
    }

    if (this.renderer) {
      if (!reducedMotion) {
        this.shadowUpdateAccum += dt;
        if (this.shadowUpdateAccum >= 0.12) {
          this.shadowUpdateAccum = 0;
          this.renderer.shadowMap.needsUpdate = true;
        }
      }
      this.renderer.render(this.scene, this.camera);
    } else {
      this.scene.updateMatrixWorld(true);
    }
  }

  public pickTargetAt(normX: number, normY: number): FarmPickTarget | null {
    const ndc = new THREE.Vector2(normX * 2 - 1, -(normY * 2 - 1));
    this.raycaster.setFromCamera(ndc, this.camera);
    const targets: THREE.Object3D[] = [
      ...this.plots.filter((p) => p.frameMesh.visible || p.lockMesh.visible).map((p) => p.hitMesh),
      ...this.plots.filter((p) => p.lockMesh.visible).flatMap((p) => p.lockMesh.children),
      ...Array.from(this.zones.values()).map((z) => z.hitMesh)
    ];
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length === 0) return null;
    const data = hits[0].object.userData;
    if (typeof data.plotIndex === 'number') {
      return { kind: 'plot', plotIndex: data.plotIndex };
    }
    if (data.zoneId === 'chicken' || data.zoneId === 'cow' || data.zoneId === 'fish') {
      return { kind: 'zone', zoneId: data.zoneId };
    }
    return null;
  }

  public pickPlotAt(normX: number, normY: number): number {
    const target = this.pickTargetAt(normX, normY);
    return target && target.kind === 'plot' ? target.plotIndex : -1;
  }

  public projectPlotToViewport(
    index: number,
    viewX: number,
    viewY: number,
    viewW: number,
    viewH: number
  ): { x: number; y: number } {
    const pos = this.getPlotWorldCenter(index);
    const v = new THREE.Vector3(pos.x, 0.15, pos.z);
    v.project(this.camera);
    return {
      x: viewX + ((v.x + 1) / 2) * viewW,
      y: viewY + ((-v.y + 1) / 2) * viewH
    };
  }

  public projectZoneToViewport(
    zoneId: FarmAnimalZoneId,
    viewX: number,
    viewY: number,
    viewW: number,
    viewH: number
  ): { x: number; y: number } {
    const pos = ANIMAL_ZONE_CENTERS[zoneId];
    const v = new THREE.Vector3(pos.x, 0.35, pos.z);
    v.project(this.camera);
    return {
      x: viewX + ((v.x + 1) / 2) * viewW,
      y: viewY + ((-v.y + 1) / 2) * viewH
    };
  }
}
