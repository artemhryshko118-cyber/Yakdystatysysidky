import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildApartment, type ApartmentScene } from './apartment';
import { createArtemCharacter, createNatashaCharacter, type ArtemRig, type NatashaRig } from './characters';
import { EPISODES } from './episodes';
import { sound } from './sound';
import { createTexturePack, type TexturePack } from './textures';
import {
  FLOOR_Y,
  PROP_POSITIONS,
  ROOM_BOUNDS,
  type CameraMode,
  type EpisodeConfig,
  type FloatingTextUI,
  type GamePhase,
  type HudSnapshot,
  type ItemId,
  type PrankDefinition,
  type PrankId,
  type PromptTooltipUI,
  type PropId,
  type RoomId,
  type SavedProgress,
} from './types';

const STORAGE_KEY = 'artem_vs_natasha_progress_v1';

interface Waypoint {
  x: number;
  y: number;
  z: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  spin: number;
}

interface ActiveFloatingText {
  id: number;
  text: string;
  subtext?: string;
  color: string;
  worldPos: THREE.Vector3;
  age: number;
  ttl: number;
}

// Module-level reusable math helpers (zero GC inside animation loop)
const _vec3 = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _camCurrentLook = new THREE.Vector3(0, 3.8, 0);
const _pointer = new THREE.Vector2();
const _planeF0 = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _planeF1 = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR_Y[1]);
const _hitPoint = new THREE.Vector3();

function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedProgress) : {};
  } catch {
    return {};
  }
}

function saveProgress(data: SavedProgress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

function getRoomAt(x: number, y: number): RoomId {
  if (y < 2.1) return x < 0 ? 'hallway' : 'kitchen';
  return x < 0 ? 'living' : 'bathroom';
}

function buildStairWaypoints(
  from: { x: number; y: number; z: number },
  to: { x: number; y: number; z: number }
): Waypoint[] {
  const fromFloor = from.y < 2.1 ? 0 : 1;
  const toFloor = to.y < 2.1 ? 0 : 1;
  if (fromFloor === toFloor) {
    return [{ x: to.x, y: FLOOR_Y[toFloor], z: to.z }];
  }
  const pts: Waypoint[] = [];
  if (fromFloor === 0 && toFloor === 1) {
    pts.push({ x: -1.45, y: 0, z: 0.72 });
    pts.push({ x: -1.45, y: 0, z: -0.95 });
    pts.push({ x: 1.45, y: FLOOR_Y[1], z: -0.95 });
    pts.push({ x: 1.45, y: FLOOR_Y[1], z: 0.8 });
    pts.push({ x: to.x, y: FLOOR_Y[1], z: to.z });
  } else {
    pts.push({ x: 1.45, y: FLOOR_Y[1], z: 0.8 });
    pts.push({ x: 1.45, y: FLOOR_Y[1], z: -0.95 });
    pts.push({ x: -1.45, y: 0, z: -0.95 });
    pts.push({ x: -1.45, y: 0, z: 0.72 });
    pts.push({ x: to.x, y: 0, z: to.z });
  }
  return pts;
}

const EMPTY_PROMPT: PromptTooltipUI = {
  visible: false,
  x: 0,
  y: 0,
  title: '',
  action: '',
  keyHint: 'E',
  canUse: false,
};

export class PrankGameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: TexturePack;
  private apartment: ApartmentScene;
  private artemRig: ArtemRig;
  private natashaRig: NatashaRig;
  private raycaster = new THREE.Raycaster();
  private particles: Particle[] = [];
  private particleGeo = new THREE.SphereGeometry(0.11, 6, 6);

  // Frame loop management
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private lastHudEmit = 0;
  private lastHoverRaycast = 0;
  private shakeTime = 0;
  private zoomPrankTime = 0;

  // Input state
  private keys = new Set<string>();
  private hoveredProp: PropId | null = null;
  private mouseParallaxX = 0;
  private mouseParallaxY = 0;
  private pointerClientX = 0;
  private pointerClientY = 0;

  // Game state
  private phase: GamePhase = 'title';
  private episode: EpisodeConfig = EPISODES[0];
  private savedProgress: SavedProgress = loadProgress();
  private cameraMode: CameraMode = 'full';
  private lives = 3;
  private maxLives = 3;
  private score = 0;
  private combo = 0;
  private comboTimer = 0;
  private anger = 0;
  private timeLeft = 180;
  private earnedStars = 0;
  private lossReason: string | null = null;

  // Entities
  private artem = {
    x: -6.2,
    y: 0,
    z: 0.78,
    facing: 1,
    speed: 4.35,
    waypoints: [] as Waypoint[],
    pendingProp: null as PropId | null,
    hiddenProp: null as ('wardrobe_hall' | 'wardrobe_living') | null,
    hurtTimer: 0,
    invulnTimer: 0,
    interactTimer: 0,
    stepTimer: 0,
  };

  private natasha = {
    x: -4.2,
    y: FLOOR_Y[1] as number,
    z: 0.45,
    facing: -1,
    waypoints: [] as Waypoint[],
    patrolIdx: 0,
    activityTimer: 0,
    mode: 'patrol' as 'patrol' | 'alert' | 'confused' | 'prank',
    prankType: null as string | null,
    prankLabel: '',
    prankTimer: 0,
    confusedTimer: 0,
    alertLostTimer: 0,
    stepTimer: 0,
    mutterTimer: 11,
    blueHair: false,
  };

  private inventory: ItemId[] = [];
  private selectedItem: ItemId | null = null;
  private pickedItems = new Set<ItemId>();
  private prankStates = new Map<PrankId, 'todo' | 'armed' | 'done'>();
  private floatingTexts: ActiveFloatingText[] = [];
  private nextFloatId = 1;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    // Detect software WebGL strictly for rendering cost / pacing
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x281e18);
    this.scene.fog = new THREE.FogExp2(0x281e18, 0.012);

    // Zero-dependency procedural studio environment map for crisp metallic/glass highlights
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    this.camera.position.set(0, 4.7, 23.5);
    this.camera.lookAt(_camCurrentLook);

    // Balanced warm/cool lighting rig (single shadow caster with tight bounds)
    const hemi = new THREE.HemisphereLight(0xd9ecff, 0x5c3c24, 0.85);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff0cc, 1.55);
    keyLight.position.set(7.5, 13.5, 15.0);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 38;
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 11;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.bias = -0.0006;
    keyLight.shadow.normalBias = 0.03;
    this.scene.add(keyLight);

    // Warm rim/fill light inside rooms
    const fillLight = new THREE.DirectionalLight(0xffcf99, 0.52);
    fillLight.position.set(-9, 6, 9);
    this.scene.add(fillLight);

    // Soft interior room glow points (non-shadow casting)
    const roomLights: [number, number, number, number, number][] = [
      [-5.2, 3.2, 0.4, 0xffe4b5, 4.8],
      [5.2, 3.2, 0.4, 0xfff1d6, 5.2],
      [-5.2, 7.4, 0.4, 0xffe7ba, 5.4],
      [5.2, 7.4, 0.4, 0xdff5ff, 4.8],
    ];
    for (const [lx, ly, lz, color, intensity] of roomLights) {
      const pl = new THREE.PointLight(color, intensity, 10.5, 1.4);
      pl.position.set(lx, ly, lz);
      this.scene.add(pl);
    }

    this.textures = createTexturePack(this.renderer.capabilities.getMaxAnisotropy());
    this.apartment = buildApartment(this.textures);
    this.scene.add(this.apartment.root);

    this.artemRig = createArtemCharacter(this.textures);
    this.natashaRig = createNatashaCharacter(this.textures);
    this.scene.add(this.artemRig.root, this.natashaRig.root);

    this.setupEpisode(EPISODES[0], 'title');
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.clock.start();
    this.emitHud(true);
    this.tick();
  }

  public startEpisode(episodeId: number) {
    sound.unlock();
    const ep = EPISODES.find((e) => e.id === episodeId) ?? EPISODES[0];
    this.setupEpisode(ep, 'playing');
    this.emitHud(true);
  }

  public restartEpisode() {
    sound.unlock();
    this.setupEpisode(this.episode, 'playing');
    this.emitHud(true);
  }

  public goToTitle() {
    this.setupEpisode(this.episode, 'title');
    this.emitHud(true);
  }

  public togglePause() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      sound.pauseMusic();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      sound.resumeMusic();
    }
    this.emitHud(true);
  }

  public toggleCameraMode() {
    const order: CameraMode[] = ['full', 'artem', 'natasha'];
    const idx = (order.indexOf(this.cameraMode) + 1) % order.length;
    this.cameraMode = order[idx];
    this.emitHud(true);
  }

  public toggleMute() {
    sound.toggleMute();
    this.emitHud(true);
  }

  public toggleMusic() {
    sound.unlock();
    sound.toggleMusic();
    this.emitHud(true);
  }

  public selectItem(itemId: ItemId) {
    this.selectedItem = this.selectedItem === itemId ? null : itemId;
    this.emitHud(true);
  }

  public exitHideIfHidden() {
    if (this.artem.hiddenProp) {
      this.apartment.setDoorOpen(this.artem.hiddenProp, true);
      this.artem.hiddenProp = null;
      this.artemRig.root.visible = true;
      sound.playHide();
      this.emitHud(true);
    }
  }

  private setupEpisode(ep: EpisodeConfig, nextPhase: GamePhase) {
    this.episode = ep;
    this.phase = nextPhase;
    this.lives = this.maxLives;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.anger = 0;
    this.timeLeft = ep.timeLimit;
    this.earnedStars = 0;
    this.lossReason = null;
    this.inventory = [];
    this.selectedItem = null;
    this.pickedItems.clear();
    this.prankStates.clear();
    this.floatingTexts = [];
    this.zoomPrankTime = 0;
    this.shakeTime = 0;

    // Clear all particles
    for (const p of this.particles) this.scene.remove(p.mesh);
    this.particles = [];

    // Reset apartment props & markers
    this.apartment.props.forEach((_, propId) => {
      this.apartment.setItemMarker(propId, false);
      this.apartment.setTrapVisual(propId, false);
    });
    this.apartment.setTvStatic(false);
    this.apartment.setBathBlue(false);
    this.apartment.setSinkFlood(false);
    this.apartment.setDoorOpen('wardrobe_hall', false);
    this.apartment.setDoorOpen('wardrobe_living', false);

    // Activate pickup markers for this episode
    for (const item of ep.items) {
      this.apartment.setItemMarker(item.propId, true, item.color);
    }
    for (const prank of ep.pranks) {
      this.prankStates.set(prank.id, 'todo');
    }

    // Place Artem in Hallway
    this.artem.x = -5.6;
    this.artem.y = 0;
    this.artem.z = 0.85;
    this.artem.facing = 1;
    this.artem.waypoints = [];
    this.artem.pendingProp = null;
    this.artem.hiddenProp = null;
    this.artem.hurtTimer = 0;
    this.artem.invulnTimer = 0;
    this.artem.interactTimer = 0;
    this.artemRig.root.visible = true;
    this.artemRig.root.position.set(this.artem.x, this.artem.y, this.artem.z);

    // Place Natasha at her first patrol spot
    const firstStep = ep.patrol[0];
    this.natasha.patrolIdx = 0;
    this.natasha.x = firstStep.x;
    this.natasha.y = FLOOR_Y[firstStep.room === 'living' || firstStep.room === 'bathroom' ? 1 : 0];
    this.natasha.z = 0.55;
    this.natasha.facing = -1;
    this.natasha.waypoints = [];
    this.natasha.activityTimer = firstStep.duration;
    this.natasha.mode = 'patrol';
    this.natasha.prankType = null;
    this.natasha.prankTimer = 0;
    this.natasha.confusedTimer = 0;
    this.natasha.blueHair = false;
    this.natashaRig.root.position.set(this.natasha.x, this.natasha.y, this.natasha.z);
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);
    if (this.phase !== 'playing') return;

    if (code === 'KeyE' || code === 'Space') {
      const nearby = this.findNearestInteractableProp();
      if (nearby) {
        this.interactWithProp(nearby);
      } else if (this.artem.hiddenProp) {
        this.exitHideIfHidden();
      }
    } else if (code === 'Digit1' && this.inventory[0]) {
      this.selectItem(this.inventory[0]);
    } else if (code === 'Digit2' && this.inventory[1]) {
      this.selectItem(this.inventory[1]);
    } else if (code === 'Digit3' && this.inventory[2]) {
      this.selectItem(this.inventory[2]);
    } else if (code === 'Digit4' && this.inventory[3]) {
      this.selectItem(this.inventory[3]);
    } else if (code === 'Escape') {
      this.togglePause();
    } else if (code === 'KeyC') {
      this.toggleCameraMode();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private updatePointerNdc(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerClientX = e.clientX;
    this.pointerClientY = e.clientY;
    _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.mouseParallaxX = _pointer.x;
    this.mouseParallaxY = _pointer.y;
  }

  private handlePointerMove = (e: PointerEvent) => {
    this.updatePointerNdc(e);
    if (this.phase !== 'playing') {
      this.hoveredProp = null;
      this.apartment.hoverRing.visible = false;
      this.renderer.domElement.style.cursor = 'default';
      return;
    }

    const now = performance.now();
    if (now - this.lastHoverRaycast < 45) return;
    this.lastHoverRaycast = now;

    this.raycaster.setFromCamera(_pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.apartment.hitboxes, false);
    if (hits.length > 0) {
      const propId = hits[0].object.userData.propId as PropId;
      this.hoveredProp = propId;
      const p = PROP_POSITIONS[propId];
      this.apartment.hoverRing.visible = true;
      this.apartment.hoverRing.position.set(p.x, FLOOR_Y[p.room === 'living' || p.room === 'bathroom' ? 1 : 0] + 0.06, Math.min(1.0, p.z + 0.35));
      this.renderer.domElement.style.cursor = 'pointer';
    } else {
      this.hoveredProp = null;
      this.apartment.hoverRing.visible = false;
      this.renderer.domElement.style.cursor = 'default';
    }
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing') return;
    sound.unlock();
    this.updatePointerNdc(e);

    this.raycaster.setFromCamera(_pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.apartment.hitboxes, false);

    if (hits.length > 0) {
      const propId = hits[0].object.userData.propId as PropId;
      if (this.artem.hiddenProp && this.artem.hiddenProp === propId) {
        this.exitHideIfHidden();
        return;
      }
      if (this.artem.hiddenProp) this.exitHideIfHidden();

      const p = PROP_POSITIONS[propId];
      const targetFloorY = FLOOR_Y[p.room === 'living' || p.room === 'bathroom' ? 1 : 0];
      const dist = Math.hypot(this.artem.x - p.interactX, this.artem.y - targetFloorY);
      if (dist < 1.35) {
        this.interactWithProp(propId);
      } else {
        this.artem.pendingProp = propId;
        this.artem.waypoints = buildStairWaypoints(this.artem, {
          x: p.interactX,
          y: targetFloorY,
          z: p.interactZ,
        });
        this.apartment.moveMarker.visible = true;
        this.apartment.moveMarker.position.set(p.interactX, targetFloorY + 0.05, p.interactZ);
      }
      return;
    }

    // Otherwise click-to-walk on whichever floor plane fits the click
    const hit1 = this.raycaster.ray.intersectPlane(_planeF1, _hitPoint);
    if (hit1 && _hitPoint.y > 3.9 && _hitPoint.z > -2.1 && _hitPoint.z < 2.15 && Math.abs(_hitPoint.x) < 8.6) {
      this.commandWalkTo(_hitPoint.x, FLOOR_Y[1], THREE.MathUtils.clamp(_hitPoint.z, -0.3, 1.45));
      return;
    }
    const hit0 = this.raycaster.ray.intersectPlane(_planeF0, _hitPoint);
    if (hit0 && _hitPoint.z > -2.1 && _hitPoint.z < 2.15 && Math.abs(_hitPoint.x) < 8.6) {
      this.commandWalkTo(_hitPoint.x, FLOOR_Y[0], THREE.MathUtils.clamp(_hitPoint.z, -0.3, 1.45));
    }
  };

  private commandWalkTo(x: number, y: number, z: number) {
    if (this.artem.hiddenProp) this.exitHideIfHidden();
    const clampedX = THREE.MathUtils.clamp(x, -8.35, 8.35);
    this.artem.pendingProp = null;
    this.artem.waypoints = buildStairWaypoints(this.artem, { x: clampedX, y, z });
    this.apartment.moveMarker.visible = true;
    this.apartment.moveMarker.position.set(clampedX, y + 0.05, z);
  }

  private getPromptForProp(propId: PropId): { title: string; action: string; canUse: boolean } | null {
    // Hiding spot
    if (propId === 'wardrobe_hall' || propId === 'wardrobe_living') {
      if (this.artem.hiddenProp === propId) {
        return { title: 'Шафа-схованка', action: 'Вийти зі схованки', canUse: true };
      }
      return { title: 'Шафа-схованка', action: 'Сховатись від Наташі', canUse: true };
    }

    // Available collectible item on this prop?
    const item = this.episode.items.find((it) => it.propId === propId && !this.pickedItems.has(it.id));
    if (item) {
      return { title: item.name, action: `Взяти: ${item.shortLabel}`, canUse: true };
    }

    // Available prank on this prop?
    const prank = this.episode.pranks.find(
      (pr) => pr.targetPropId === propId && this.prankStates.get(pr.id) === 'todo'
    );
    if (prank) {
      if (!prank.requiredItem) {
        return { title: prank.title, action: 'Зробити пранк зараз!', canUse: true };
      }
      const hasItem = this.inventory.includes(prank.requiredItem);
      const reqMeta = this.episode.items.find((i) => i.id === prank.requiredItem);
      if (hasItem) {
        return { title: prank.title, action: `Поставити: ${reqMeta?.shortLabel ?? ''}`, canUse: true };
      }
      return { title: prank.title, action: `Потрібно: ${reqMeta?.shortLabel ?? 'предмет'}`, canUse: false };
    }

    return null;
  }

  private findNearestInteractableProp(): PropId | null {
    let best: PropId | null = null;
    let bestDist = 1.65;
    (Object.keys(PROP_POSITIONS) as PropId[]).forEach((propId) => {
      const p = PROP_POSITIONS[propId];
      const py = FLOOR_Y[p.room === 'living' || p.room === 'bathroom' ? 1 : 0];
      if (Math.abs(py - this.artem.y) > 0.9) return;
      const prompt = this.getPromptForProp(propId);
      if (!prompt) return;
      const d = Math.hypot(this.artem.x - p.interactX, this.artem.z - p.interactZ);
      if (d < bestDist) {
        bestDist = d;
        best = propId;
      }
    });
    return best;
  }

  private interactWithProp(propId: PropId) {
    // 1. Wardrobe hiding spot
    if (propId === 'wardrobe_hall' || propId === 'wardrobe_living') {
      if (this.artem.hiddenProp === propId) {
        this.exitHideIfHidden();
      } else {
        this.artem.hiddenProp = propId;
        this.artem.waypoints = [];
        this.artem.pendingProp = null;
        this.apartment.moveMarker.visible = false;
        this.apartment.setDoorOpen(propId, false);
        this.artemRig.root.visible = false;
        sound.playHide();
        this.spawnFloatingText('Сховався!', undefined, '#38bdf8', PROP_POSITIONS[propId].x, FLOOR_Y[propId === 'wardrobe_living' ? 1 : 0] + 2.4, -0.5);
        // If Natasha wasn't right on top of him, she loses track quickly
        if (this.natasha.mode === 'alert') {
          this.natasha.alertLostTimer = 1.0;
        }
      }
      this.emitHud(true);
      return;
    }

    // 2. Pick up collectible item
    const item = this.episode.items.find((it) => it.propId === propId && !this.pickedItems.has(it.id));
    if (item) {
      this.pickedItems.add(item.id);
      this.inventory.push(item.id);
      this.selectedItem = item.id;
      this.apartment.setItemMarker(propId, false);
      this.artem.interactTimer = 0.45;
      sound.playPickup();
      this.spawnBurst(PROP_POSITIONS[propId].x, PROP_POSITIONS[propId].y + 1.2, -0.6, item.color, 10);
      this.spawnFloatingText(`+ ${item.shortLabel}`, item.icon, '#fde68a', PROP_POSITIONS[propId].x, PROP_POSITIONS[propId].y + 1.9, -0.3);
      this.emitHud(true);
      return;
    }

    // 3. Set prank trap
    const prank = this.episode.pranks.find(
      (pr) => pr.targetPropId === propId && this.prankStates.get(pr.id) === 'todo'
    );
    if (prank) {
      if (prank.requiredItem && !this.inventory.includes(prank.requiredItem)) {
        const reqMeta = this.episode.items.find((i) => i.id === prank.requiredItem);
        this.spawnFloatingText(
          `Потрібен предмет: ${reqMeta?.shortLabel ?? ''}`,
          undefined,
          '#fca5a5',
          PROP_POSITIONS[propId].x,
          PROP_POSITIONS[propId].y + 1.9,
          0
        );
        return;
      }

      if (prank.requiredItem) {
        this.inventory = this.inventory.filter((id) => id !== prank.requiredItem);
        if (this.selectedItem === prank.requiredItem) {
          this.selectedItem = this.inventory[0] ?? null;
        }
      }

      this.prankStates.set(prank.id, 'armed');
      this.artem.interactTimer = 0.55;
      this.apartment.setTrapVisual(propId, true, prank.requiredItem ?? prank.id);
      if (prank.id === 'bend_antenna') this.apartment.setTvStatic(true);
      if (prank.id === 'flood_sink') this.apartment.setSinkFlood(true);
      if (prank.id === 'dye_bath') this.apartment.setBathBlue(true);
      sound.playSetTrap();
      this.spawnBurst(PROP_POSITIONS[propId].x, PROP_POSITIONS[propId].y + 1.0, -0.3, '#f97316', 12);
      this.spawnFloatingText('Пастка готова!', prank.title, '#86efac', PROP_POSITIONS[propId].x, PROP_POSITIONS[propId].y + 2.0, 0);
      this.emitHud(true);
    }
  }

  private triggerPrank(prank: PrankDefinition) {
    this.prankStates.set(prank.id, 'done');
    this.apartment.setTrapVisual(prank.targetPropId, false);

    // Combo multiplier!
    if (this.comboTimer > 0) this.combo += 1;
    else this.combo = 1;
    this.comboTimer = 18;

    const gainedPoints = Math.round(prank.points * (1 + (this.combo - 1) * 0.45));
    this.score += gainedPoints;
    this.anger = Math.min(this.episode.angerTarget, this.anger + prank.angerGain);

    // Natasha hilarious reaction!
    this.natasha.mode = 'prank';
    this.natasha.prankType = prank.reactionType;
    this.natasha.prankLabel = prank.reactionText;
    this.natasha.prankTimer = 3.0;
    this.natasha.waypoints = [];
    if (prank.id === 'dye_bath') this.natasha.blueHair = true;

    this.zoomPrankTime = 1.65;
    this.shakeTime = 0.35;
    sound.playPrank(prank.soundKey, prank.reactionType);

    const burstColor =
      prank.reactionType === 'dye' || prank.reactionType === 'flood'
        ? '#38bdf8'
        : prank.reactionType === 'shock'
        ? '#facc15'
        : prank.reactionType === 'sneeze' || prank.reactionType === 'boom'
        ? '#ef4444'
        : '#fde68a';
    this.spawnBurst(this.natasha.x, this.natasha.y + 1.5, this.natasha.z + 0.2, burstColor, 22);

    this.spawnFloatingText(
      `+${gainedPoints}`,
      this.combo > 1 ? `КОМБО x${this.combo}!` : prank.title,
      '#fde047',
      this.natasha.x,
      this.natasha.y + 2.55,
      this.natasha.z
    );

    // Check victory (all pranks done!)
    const remaining = this.episode.pranks.filter((p) => this.prankStates.get(p.id) !== 'done').length;
    if (remaining === 0) {
      this.finishEpisodeWin();
    }
    this.emitHud(true);
  }

  private finishEpisodeWin() {
    // Time bonus
    this.score += Math.round(this.timeLeft * 3.5);
    const [t1, t2, t3] = this.episode.starThresholds;
    this.earnedStars = this.score >= t3 ? 3 : this.score >= t2 ? 2 : this.score >= t1 ? 1 : 1;
    this.phase = 'won';
    sound.playVictory();

    const prev = this.savedProgress[this.episode.id];
    const timeUsed = Math.round(this.episode.timeLimit - this.timeLeft);
    this.savedProgress[this.episode.id] = {
      stars: Math.max(prev?.stars ?? 0, this.earnedStars),
      bestScore: Math.max(prev?.bestScore ?? 0, this.score),
      bestTime: prev ? Math.min(prev.bestTime, timeUsed) : timeUsed,
    };
    saveProgress(this.savedProgress);
    this.spawnBurst(0, 5.2, 1.5, '#fde047', 32);
    this.spawnBurst(-3, 5.5, 1.5, '#fb7185', 24);
    this.spawnBurst(3, 5.5, 1.5, '#38bdf8', 24);
  }

  private spawnBurst(x: number, y: number, z: number, color: string, count: number) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(x, y, z);
      const scale = 0.55 + Math.random() * 0.9;
      mesh.scale.setScalar(scale);
      const angle = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 3.4;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(angle) * spd, 2.2 + Math.random() * 3.5, Math.sin(angle) * spd * 0.5),
        life: 0.75 + Math.random() * 0.55,
        maxLife: 1.2,
        gravity: 9.5,
        spin: (Math.random() - 0.5) * 10,
      });
    }
  }

  private spawnFloatingText(text: string, subtext: string | undefined, color: string, x: number, y: number, z: number) {
    this.floatingTexts.push({
      id: this.nextFloatId++,
      text,
      subtext,
      color,
      worldPos: new THREE.Vector3(x, y, z),
      age: 0,
      ttl: 1.6,
    });
  }

  private projectToScreen(world: THREE.Vector3): { x: number; y: number; visible: boolean } {
    _vec3.copy(world).project(this.camera);
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    return {
      x: ((_vec3.x + 1) * 0.5) * w,
      y: ((-_vec3.y + 1) * 0.5) * h,
      visible: _vec3.z < 1 && _vec3.z > -1,
    };
  }

  private updateArtem(dt: number) {
    if (this.artem.hurtTimer > 0) this.artem.hurtTimer = Math.max(0, this.artem.hurtTimer - dt);
    if (this.artem.invulnTimer > 0) this.artem.invulnTimer = Math.max(0, this.artem.invulnTimer - dt);
    if (this.artem.interactTimer > 0) this.artem.interactTimer = Math.max(0, this.artem.interactTimer - dt);

    if (this.phase === 'title') {
      // Gentle playful sneaking idle loop on live title background
      const tx = -5.4 + Math.sin(this.elapsed * 0.55) * 1.9;
      this.artem.facing = tx >= this.artem.x ? 1 : -1;
      const spd = Math.abs(tx - this.artem.x) / Math.max(dt, 0.001);
      this.artem.x = tx;
      this.artemRig.root.position.set(this.artem.x, 0, 0.85);
      this.artemRig.root.rotation.y = this.artem.facing > 0 ? Math.PI * 0.42 : -Math.PI * 0.42;
      this.artemRig.animate(this.elapsed, Math.min(2.5, spd), true, 0, 0);
      return;
    }

    if (this.artem.hiddenProp) {
      // Blink slightly in shadow? No, stay hidden cleanly!
      return;
    }

    let movedSpeed = 0;

    // Direct keyboard movement cancels pending click-walk
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const up = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const down = this.keys.has('KeyS') || this.keys.has('ArrowDown');

    if ((left || right || up || down) && this.artem.hurtTimer <= 0) {
      this.artem.waypoints = [];
      this.artem.pendingProp = null;
      this.apartment.moveMarker.visible = false;

      const dx = (right ? 1 : 0) - (left ? 1 : 0);
      if (dx !== 0) {
        this.artem.x = THREE.MathUtils.clamp(this.artem.x + dx * this.artem.speed * dt, -8.35, 8.35);
        this.artem.facing = dx > 0 ? 1 : -1;
        movedSpeed = this.artem.speed;
      }
      // Stair climb shortcut near center stairwell
      if (up && this.artem.y < 1.0 && Math.abs(this.artem.x) < 2.2) {
        this.artem.waypoints = buildStairWaypoints(this.artem, { x: 2.0, y: FLOOR_Y[1], z: 0.78 });
      } else if (down && this.artem.y > 3.0 && Math.abs(this.artem.x) < 2.2) {
        this.artem.waypoints = buildStairWaypoints(this.artem, { x: -2.0, y: FLOOR_Y[0], z: 0.78 });
      }
    } else if (this.artem.waypoints.length > 0 && this.artem.hurtTimer <= 0) {
      const wp = this.artem.waypoints[0];
      const dx = wp.x - this.artem.x;
      const dy = wp.y - this.artem.y;
      const dz = wp.z - this.artem.z;
      const dist = Math.hypot(dx, dy, dz);
      const step = this.artem.speed * dt;
      if (dist <= step) {
        this.artem.x = wp.x;
        this.artem.y = wp.y;
        this.artem.z = wp.z;
        this.artem.waypoints.shift();
        if (this.artem.waypoints.length === 0) {
          this.apartment.moveMarker.visible = false;
          if (this.artem.pendingProp) {
            const p = this.artem.pendingProp;
            this.artem.pendingProp = null;
            this.interactWithProp(p);
          }
        }
      } else {
        this.artem.x += (dx / dist) * step;
        this.artem.y += (dy / dist) * step;
        this.artem.z += (dz / dist) * step;
        if (Math.abs(dx) > 0.05) this.artem.facing = dx > 0 ? 1 : -1;
        movedSpeed = this.artem.speed;
      }
    }

    if (movedSpeed > 0.2) {
      this.artem.stepTimer -= dt;
      if (this.artem.stepTimer <= 0) {
        this.artem.stepTimer = 0.29;
        sound.playStep(true);
      }
    }

    // Subtle invulnerability blink after getting bonked
    this.artemRig.root.visible = this.artem.invulnTimer <= 0 || Math.floor(this.elapsed * 14) % 2 === 0;
    this.artemRig.root.position.set(this.artem.x, this.artem.y, this.artem.z);
    const targetRotY = this.artem.facing > 0 ? Math.PI * 0.36 : -Math.PI * 0.36;
    this.artemRig.root.rotation.y = THREE.MathUtils.damp(this.artemRig.root.rotation.y, targetRotY, 12, dt);
    this.artemRig.animate(this.elapsed, movedSpeed, true, this.artem.hurtTimer, this.artem.interactTimer);
  }

  private updateNatasha(dt: number) {
    let movedSpeed = 0;

    if (this.natasha.mode === 'prank') {
      this.natasha.prankTimer -= dt;
      this.natashaRig.root.position.set(this.natasha.x, this.natasha.y, this.natasha.z);
      this.natashaRig.root.rotation.y = Math.sin(this.elapsed * 4) * 0.4;
      this.natashaRig.animate(this.elapsed, 0, this.anger / this.episode.angerTarget, 'prank', this.natasha.prankType, this.natasha.prankTimer, this.natasha.blueHair);
      if (this.natasha.prankTimer <= 0) {
        this.natasha.mode = 'patrol';
        this.natasha.prankType = null;
        this.advanceNatashaPatrol();
      }
      return;
    }

    if (this.natasha.mode === 'confused') {
      this.natasha.confusedTimer -= dt;
      this.natashaRig.root.position.set(this.natasha.x, this.natasha.y, this.natasha.z);
      this.natashaRig.animate(this.elapsed, 0, this.anger / this.episode.angerTarget, 'confused', null, 0, this.natasha.blueHair);
      if (this.natasha.confusedTimer <= 0) {
        this.natasha.mode = 'patrol';
        this.advanceNatashaPatrol();
      }
      return;
    }

    // Check line of sight to Artem (only during active play!)
    const artemRoom = getRoomAt(this.artem.x, this.artem.y);
    const natashaRoom = getRoomAt(this.natasha.x, this.natasha.y);
    const sameRoomFloor =
      this.phase === 'playing' &&
      !this.artem.hiddenProp &&
      this.artem.invulnTimer <= 0 &&
      Math.abs(this.artem.y - this.natasha.y) < 1.0 &&
      artemRoom === natashaRoom &&
      Math.abs(this.artem.x - this.natasha.x) < 6.4;

    if (sameRoomFloor) {
      if (this.natasha.mode !== 'alert') {
        this.natasha.mode = 'alert';
        this.natasha.alertLostTimer = 1.6;
        sound.playAlert();
        this.spawnFloatingText('ОЙ! АРТЕМ!', 'Тікай у шафу!', '#fb7185', this.natasha.x, this.natasha.y + 2.5, this.natasha.z);
      }
      this.natasha.alertLostTimer = 1.6;

      // Chase Artem aggressively!
      const chaseSpeed = this.episode.natashaSpeed * 1.38;
      const dx = this.artem.x - this.natasha.x;
      if (Math.abs(dx) > 0.25) {
        this.natasha.x += Math.sign(dx) * chaseSpeed * dt;
        this.natasha.facing = dx > 0 ? 1 : -1;
        movedSpeed = chaseSpeed;
      }

      // Caught!
      if (Math.abs(this.artem.x - this.natasha.x) < 0.95 && Math.abs(this.artem.y - this.natasha.y) < 0.9) {
        this.onArtemCaught();
        return;
      }
    } else if (this.natasha.mode === 'alert') {
      this.natasha.alertLostTimer -= dt;
      if (this.natasha.alertLostTimer <= 0) {
        this.natasha.mode = 'confused';
        this.natasha.confusedTimer = 1.7;
        sound.speakGrandma('confused');
      }
    } else {
      // Regular patrol loop
      const speed = this.episode.natashaSpeed;
      if (this.natasha.waypoints.length > 0) {
        const wp = this.natasha.waypoints[0];
        const dx = wp.x - this.natasha.x;
        const dy = wp.y - this.natasha.y;
        const dz = wp.z - this.natasha.z;
        const dist = Math.hypot(dx, dy, dz);
        const step = speed * dt;
        if (dist <= step) {
          this.natasha.x = wp.x;
          this.natasha.y = wp.y;
          this.natasha.z = wp.z;
          this.natasha.waypoints.shift();
        } else {
          this.natasha.x += (dx / dist) * step;
          this.natasha.y += (dy / dist) * step;
          this.natasha.z += (dz / dist) * step;
          if (Math.abs(dx) > 0.05) this.natasha.facing = dx > 0 ? 1 : -1;
          movedSpeed = speed;
        }
      } else {
        // Arrived at patrol step! Check if an armed prank awaits Natasha here!
        const currentStep = this.episode.patrol[this.natasha.patrolIdx];
        if (this.phase === 'playing' && currentStep.checkPranks) {
          const armedPrankId = currentStep.checkPranks.find((id) => this.prankStates.get(id) === 'armed');
          if (armedPrankId) {
            const pDef = this.episode.pranks.find((p) => p.id === armedPrankId);
            if (pDef) {
              this.triggerPrank(pDef);
              return;
            }
          }
        }
        // Perform cozy room activity
        this.natasha.activityTimer -= dt;
        if (this.phase === 'playing') {
          this.natasha.mutterTimer -= dt;
          if (this.natasha.mutterTimer <= 0) {
            this.natasha.mutterTimer = 16 + Math.random() * 10;
            const mutter = sound.speakGrandma('patrol');
            this.spawnFloatingText(mutter, undefined, '#fde68a', this.natasha.x, this.natasha.y + 2.35, this.natasha.z);
          }
        }
        if (this.natasha.activityTimer <= 0) {
          this.advanceNatashaPatrol();
        }
      }
    }

    if (movedSpeed > 0.2) {
      this.natasha.stepTimer -= dt;
      if (this.natasha.stepTimer <= 0) {
        this.natasha.stepTimer = 0.36;
        sound.playStep(false);
      }
    }

    this.natashaRig.root.position.set(this.natasha.x, this.natasha.y, this.natasha.z);
    const rotY = this.natasha.facing > 0 ? Math.PI * 0.36 : -Math.PI * 0.36;
    this.natashaRig.root.rotation.y = THREE.MathUtils.damp(this.natashaRig.root.rotation.y, rotY, 10, dt);
    this.natashaRig.animate(this.elapsed, movedSpeed, this.anger / this.episode.angerTarget, this.natasha.mode, null, 0, this.natasha.blueHair);
  }

  private advanceNatashaPatrol() {
    this.natasha.patrolIdx = (this.natasha.patrolIdx + 1) % this.episode.patrol.length;
    const next = this.episode.patrol[this.natasha.patrolIdx];
    this.natasha.activityTimer = next.duration;
    const targetY = FLOOR_Y[next.room === 'living' || next.room === 'bathroom' ? 1 : 0];
    this.natasha.waypoints = buildStairWaypoints(this.natasha, {
      x: next.x,
      y: targetY,
      z: 0.48,
    });
  }

  private onArtemCaught() {
    sound.playBonk();
    this.lives -= 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.shakeTime = 0.45;
    this.artem.hurtTimer = 0.7;
    this.artem.invulnTimer = 2.8;
    this.artem.waypoints = [];
    this.artem.pendingProp = null;

    // Knock Artem slightly away toward room safe edge
    const bounds = ROOM_BOUNDS[getRoomAt(this.artem.x, this.artem.y)];
    this.artem.x = this.natasha.x > bounds.centerX ? bounds.minX + 0.5 : bounds.maxX - 0.5;
    this.spawnBurst(this.artem.x, this.artem.y + 1.5, this.artem.z, '#fb7185', 16);
    this.spawnFloatingText('ОЙ! БАЦ!', 'Спіймала качалкою!', '#fb7185', this.artem.x, this.artem.y + 2.4, this.artem.z);

    this.natasha.mode = 'confused';
    this.natasha.confusedTimer = 2.0;

    if (this.lives <= 0) {
      this.phase = 'lost';
      this.lossReason = 'Баба Наташа зловила Артема качалкою!';
    }
    this.emitHud(true);
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * 0.7 * dt;
      const frac = Math.max(0.05, p.life / p.maxLife);
      p.mesh.scale.setScalar(frac * 0.9);
    }
  }

  private updateCamera(dt: number) {
    if (this.zoomPrankTime > 0) {
      this.zoomPrankTime = Math.max(0, this.zoomPrankTime - dt);
      _camTargetPos.set(this.natasha.x * 0.7, this.natasha.y + 1.9, 12.6);
      _camTargetLook.set(this.natasha.x, this.natasha.y + 1.25, 0);
    } else if (this.phase === 'title') {
      _camTargetPos.set(Math.sin(this.elapsed * 0.24) * 2.2, 4.9, 23.0);
      _camTargetLook.set(0, 4.0, 0);
    } else if (this.cameraMode === 'artem') {
      _camTargetPos.set(this.artem.x * 0.78, this.artem.y + 2.2, 13.8);
      _camTargetLook.set(this.artem.x, this.artem.y + 1.2, 0);
    } else if (this.cameraMode === 'natasha') {
      _camTargetPos.set(this.natasha.x * 0.78, this.natasha.y + 2.3, 13.8);
      _camTargetLook.set(this.natasha.x, this.natasha.y + 1.3, 0);
    } else {
      // Iconic full dollhouse front cutaway with subtle responsive parallax
      _camTargetPos.set(this.mouseParallaxX * 1.1, 4.7 + this.mouseParallaxY * 0.45, 22.8);
      _camTargetLook.set(this.mouseParallaxX * 0.35, 3.95, 0);
    }

    // Apply micro screen shake
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const amp = this.shakeTime * 0.65;
      _camTargetPos.x += (Math.random() - 0.5) * amp;
      _camTargetPos.y += (Math.random() - 0.5) * amp;
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 4.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 4.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 4.2, dt);

    _camCurrentLook.x = THREE.MathUtils.damp(_camCurrentLook.x, _camTargetLook.x, 5.2, dt);
    _camCurrentLook.y = THREE.MathUtils.damp(_camCurrentLook.y, _camTargetLook.y, 5.2, dt);
    _camCurrentLook.z = THREE.MathUtils.damp(_camCurrentLook.z, _camTargetLook.z, 5.2, dt);
    this.camera.lookAt(_camCurrentLook);
  }

  private emitHud(force = false) {
    const now = performance.now();
    if (!force && now - this.lastHudEmit < 65) return;
    this.lastHudEmit = now;

    // Project Natasha thought bubble
    const nScreen = this.projectToScreen(_vec3.set(this.natasha.x, this.natasha.y + 2.68, this.natasha.z));
    const currentStep = this.episode.patrol[this.natasha.patrolIdx];
    const iconMap: Record<string, string> = {
      tv: '📺',
      tea: '🍵',
      sink: '🚰',
      bath: '🛁',
      hall: '🚪',
      fridge: '🧊',
      microwave: '🍲',
      armchair: '🪑',
      carpet: '🧹',
    };
    const natashaBubble = {
      visible: nScreen.visible && this.phase === 'playing',
      x: nScreen.x,
      y: nScreen.y,
      mode: this.natasha.mode,
      label:
        this.natasha.mode === 'prank'
          ? this.natasha.prankLabel
          : this.natasha.mode === 'alert'
          ? 'Ану йди сюди!!'
          : this.natasha.mode === 'confused'
          ? 'Де цей бешкетник?'
          : currentStep.label,
      activityIcon:
        this.natasha.mode === 'prank'
          ? '💥'
          : this.natasha.mode === 'alert'
          ? '❗'
          : this.natasha.mode === 'confused'
          ? '❓'
          : iconMap[currentStep.activity] ?? '👀',
      progress:
        this.natasha.waypoints.length === 0 && this.natasha.mode === 'patrol'
          ? Math.max(0, Math.min(1, 1 - this.natasha.activityTimer / currentStep.duration))
          : 0,
    };

    // Project hovered prompt tooltip
    let hoveredPrompt = EMPTY_PROMPT;
    if (this.phase === 'playing' && this.hoveredProp) {
      const info = this.getPromptForProp(this.hoveredProp);
      if (info) {
        const handle = this.apartment.props.get(this.hoveredProp);
        if (handle) {
          const sp = this.projectToScreen(handle.anchorWorld);
          hoveredPrompt = {
            visible: sp.visible,
            x: sp.x,
            y: sp.y - 18,
            title: info.title,
            action: info.action,
            keyHint: 'Клік / E',
            canUse: info.canUse,
          };
        }
      }
    }

    // Nearby prompt (for keyboard players)
    let nearbyPrompt = EMPTY_PROMPT;
    if (this.phase === 'playing' && !this.artem.hiddenProp) {
      const near = this.findNearestInteractableProp();
      if (near && near !== this.hoveredProp) {
        const info = this.getPromptForProp(near);
        const handle = this.apartment.props.get(near);
        if (info && handle) {
          const sp = this.projectToScreen(handle.anchorWorld);
          nearbyPrompt = {
            visible: sp.visible,
            x: sp.x,
            y: sp.y - 16,
            title: info.title,
            action: info.action,
            keyHint: 'E',
            canUse: info.canUse,
          };
        }
      }
    }

    const floatingTexts: FloatingTextUI[] = this.floatingTexts.map((f) => {
      const sp = this.projectToScreen(f.worldPos);
      return { id: f.id, text: f.text, subtext: f.subtext, color: f.color, x: sp.x, y: sp.y };
    });

    const pranksList = this.episode.pranks.map((p) => ({
      id: p.id,
      title: p.title,
      hint: p.hint,
      state: this.prankStates.get(p.id) ?? 'todo',
      requiredItem: p.requiredItem,
    }));

    this.onHudUpdate({
      phase: this.phase,
      episodeId: this.episode.id,
      episodeTitle: this.episode.title,
      lives: this.lives,
      maxLives: this.maxLives,
      score: this.score,
      combo: this.combo,
      comboTimer: this.comboTimer,
      anger: this.anger,
      angerTarget: this.episode.angerTarget,
      timeLeft: this.timeLeft,
      pranksDone: pranksList.filter((p) => p.state === 'done').length,
      pranksTotal: pranksList.length,
      pranksList,
      inventory: this.inventory
        .map((id) => this.episode.items.find((i) => i.id === id)!)
        .filter(Boolean)
        .map((i) => ({ id: i.id, name: i.name, icon: i.icon, color: i.color })),
      selectedItem: this.selectedItem,
      isHidden: this.artem.hiddenProp !== null,
      cameraMode: this.cameraMode,
      muted: sound.isMuted(),
      musicMuted: sound.isMusicMuted(),
      natashaBubble,
      hoveredPrompt,
      nearbyPrompt,
      floatingTexts,
      earnedStars: this.earnedStars,
      lossReason: this.lossReason,
      savedProgress: { ...this.savedProgress },
      artemRoom: getRoomAt(this.artem.x, this.artem.y),
      natashaRoom: getRoomAt(this.natasha.x, this.natasha.y),
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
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

  private tick = () => {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.06);
    this.elapsed += dt;

    if (this.phase === 'playing') {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.phase = 'lost';
        this.lossReason = 'Час вичерпано! Наташа встигла заспокоїтись.';
        this.emitHud(true);
      }
      if (this.comboTimer > 0) {
        this.comboTimer = Math.max(0, this.comboTimer - dt);
        if (this.comboTimer === 0) this.combo = 0;
      }
    }

    if (this.phase !== 'paused') {
      this.updateArtem(dt);
      this.updateNatasha(dt);
      this.apartment.animate(this.elapsed, dt);
      this.updateParticles(dt);

      // Decay floating texts
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        this.floatingTexts[i].age += dt;
        if (this.floatingTexts[i].age >= this.floatingTexts[i].ttl) {
          this.floatingTexts.splice(i, 1);
        }
      }
    }

    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
    this.emitHud(false);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    sound.dispose();
    this.textures.dispose();
    this.particleGeo.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
