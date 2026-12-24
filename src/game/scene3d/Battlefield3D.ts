import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AGES, BASE_WIDTH, LEFT_BASE_X, POLLING_BOOTH_X, RIGHT_BASE_X } from '../config';
import { getBannerDef, getPaletteDef } from '../storage';
import { BannerId, GameWorldState, PaletteId, ProjectedLabel, Side } from '../types';
import {
  BaseBuildResult,
  buildBaseGroup,
  buildEraSceneryGroup,
  buildPollingBooth,
  buildTurretGroup,
  PollingBoothRig,
  TurretRig,
} from './buildings';
import {
  animateUnitRig,
  buildLeaderRig,
  buildUnitRig,
  CharacterRig,
  LeaderRig,
} from './characters';
import { Projectile3DManager } from './projectiles3d';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import { SkyUltimateManager } from './ultimates';

const WORLD_SCALE = 0.04;
const MAX_BURST_PARTICLES = 180;
const MAX_WEATHER_PARTICLES = 140;
const MAX_SCORCH_MARKS = 26;
const MAX_SHOCKWAVES = 24;
const MAX_DEATH_TUMBLES = 28;

export class Battlefield3D {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTexturePack;
  private ultManager: SkyUltimateManager;
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private isSoftwareGl = false;

  private groundMesh: THREE.Mesh;
  private roadMesh: THREE.Mesh;
  private skyMesh: THREE.Mesh;
  private skyTexture: THREE.CanvasTexture | null = null;
  private sceneryGroup: THREE.Group | null = null;

  private leftBase: BaseBuildResult | null = null;
  private rightBase: BaseBuildResult | null = null;
  private boothRig: PollingBoothRig;
  private leftLeader: LeaderRig;
  private rightLeader: LeaderRig;
  private leftTurrets: Array<{ age: number; rig: TurretRig } | null> = [null, null, null, null];
  private rightTurrets: Array<{ age: number; rig: TurretRig } | null> = [null, null, null, null];

  private currentLeftAge = -1;
  private currentRightAge = -1;
  private currentSceneryAge = -1;
  private currentBannerId: BannerId = 'default';
  private currentPaletteId: PaletteId = 'default';

  private unitRigs = new Map<number, CharacterRig>();
  private projManager: Projectile3DManager;
  private particleMesh: THREE.InstancedMesh;
  private weatherMesh: THREE.InstancedMesh;
  private scorchMesh: THREE.InstancedMesh;
  private shockwaveMesh: THREE.InstancedMesh;
  private tumbleMesh: THREE.InstancedMesh;

  private scratchObj = new THREE.Object3D();
  private scratchColor = new THREE.Color();
  private scratchVec = new THREE.Vector3();

  private viewW = 1280;
  private viewH = 720;
  private smoothCamX = 18;
  private smoothCamY = 8.2;
  private smoothCamZ = 24.5;
  private smoothLookY = 3.3;
  private contextLost = false;
  private lastDrawTime = 0;
  private qualityTier: 'high' | 'medium' | 'low' = 'high';
  private perfAccum = 0;
  private perfFrames = 0;
  private slowStreak = 0;
  private fastStreak = 0;

  constructor(container: HTMLElement) {
    this.container = container;
    this.viewW = container.clientWidth || window.innerWidth;
    this.viewH = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });

    // Detect software WebGL rasterizers (e.g. SwiftShader) to protect frame rate
    const gl = this.renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const renStr = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
      this.isSoftwareGl = /swiftshader|llvmpipe|software/i.test(renStr);
    }

    const isTouchPhone =
      typeof window !== 'undefined' &&
      ((window.matchMedia?.('(pointer: coarse)').matches ?? false) || navigator.maxTouchPoints > 0) &&
      Math.min(window.innerWidth, window.innerHeight) <= 560;
    this.qualityTier = this.isSoftwareGl ? 'low' : isTouchPhone ? 'medium' : 'high';
    this.renderer.setPixelRatio(this.getTargetPixelRatio());
    this.renderer.setSize(this.viewW, this.viewH);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = this.qualityTier !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(canvas);

    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xd97706, 0.0115);

    this.camera = new THREE.PerspectiveCamera(40, this.viewW / Math.max(1, this.viewH), 0.5, 220);
    this.camera.position.set(18, 8.2, 24.5);
    this.camera.lookAt(18, 3.3, -1.5);

    // Environment & Lighting
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;

    this.hemiLight = new THREE.HemisphereLight(0xfef3c7, 0x334155, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.85);
    this.sunLight.position.set(42, 34, 24);
    this.sunLight.castShadow = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.left = -58;
      this.sunLight.shadow.camera.right = 58;
      this.sunLight.shadow.camera.top = 24;
      this.sunLight.shadow.camera.bottom = -16;
      this.sunLight.shadow.camera.near = 2;
      this.sunLight.shadow.camera.far = 120;
      this.sunLight.shadow.bias = -0.0008;
    }
    this.scene.add(this.sunLight);

    // Procedural textures
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Sky Backdrop Plane (tracks camera X cleanly)
    const skyGeo = new THREE.PlaneGeometry(180, 74);
    const skyMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthWrite: false, fog: false });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh.position.set(48, 22, -48);
    this.scene.add(this.skyMesh);

    // Terrain Ground Plane
    this.groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 110),
      new THREE.MeshStandardMaterial({
        map: this.textures.grassGround,
        color: 0x3f6212,
        roughness: 0.94,
        metalness: 0.02,
      })
    );
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.position.set(48, -0.04, -18);
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);

    // Battle Lane Roadway
    this.roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(118, 6.2),
      new THREE.MeshStandardMaterial({
        map: this.textures.roadDirt,
        roughness: 0.88,
        metalness: 0.05,
      })
    );
    this.roadMesh.rotation.x = -Math.PI / 2;
    this.roadMesh.position.set(48, 0.0, 0);
    this.roadMesh.receiveShadow = true;
    this.scene.add(this.roadMesh);

    // Leaders standing on bases
    this.leftLeader = buildLeaderRig('modi');
    this.rightLeader = buildLeaderRig('rahul');
    this.scene.add(this.leftLeader.root);
    this.scene.add(this.rightLeader.root);

    // Instanced Particles & VFX pools (zero per-frame allocations!)
    this.particleMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.28, 0.28, 0.28),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      MAX_BURST_PARTICLES
    );
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.particleMesh);

    this.weatherMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.14),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65 }),
      MAX_WEATHER_PARTICLES
    );
    this.weatherMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.weatherMesh);

    this.scorchMesh = new THREE.InstancedMesh(
      new THREE.CircleGeometry(1, 14),
      new THREE.MeshBasicMaterial({ color: 0x09090b, transparent: true, opacity: 0.58, depthWrite: false }),
      MAX_SCORCH_MARKS
    );
    this.scorchMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.scorchMesh);

    this.shockwaveMesh = new THREE.InstancedMesh(
      new THREE.RingGeometry(0.76, 1.0, 20),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
      MAX_SHOCKWAVES
    );
    this.shockwaveMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.shockwaveMesh);

    this.tumbleMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.58, 0.96, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }),
      MAX_DEATH_TUMBLES
    );
    this.tumbleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.tumbleMesh);

    // Sculpted 3D Projectiles & Motion Trails
    const projGroup = new THREE.Group();
    this.scene.add(projGroup);
    this.projManager = new Projectile3DManager(projGroup);

    // Mid-lane Captureable Polling Booth / Rally Stage
    this.boothRig = buildPollingBooth(this.textures);
    this.boothRig.group.position.set(POLLING_BOOTH_X * WORLD_SCALE, 0, 0);
    this.scene.add(this.boothRig.group);

    // 3D Sky Ultimate Manager
    this.ultManager = new SkyUltimateManager(this.scene, this.textures);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
  };

  public getDomElement(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  private getTargetPixelRatio(): number {
    const rawDpr = window.devicePixelRatio || 1;
    if (this.qualityTier === 'low') return 1;
    if (this.qualityTier === 'medium') return Math.min(rawDpr, 1.35);
    return Math.min(rawDpr, 2);
  }

  private applyQualityTier(nextTier: 'high' | 'medium' | 'low'): void {
    if (this.qualityTier === nextTier) return;
    this.qualityTier = nextTier;
    this.renderer.setPixelRatio(this.getTargetPixelRatio());
    this.renderer.setSize(this.viewW, this.viewH);
    const useShadows = nextTier !== 'low';
    this.renderer.shadowMap.enabled = useShadows;
    this.sunLight.castShadow = useShadows;
    this.renderer.shadowMap.needsUpdate = true;
  }

  private updateAdaptiveQuality(rawDt: number): void {
    if (this.isSoftwareGl || rawDt <= 0 || rawDt > 0.25) return;
    this.perfAccum += rawDt;
    this.perfFrames++;
    if (this.perfAccum < 1.25) return;
    const avgMs = (this.perfAccum / Math.max(1, this.perfFrames)) * 1000;
    this.perfAccum = 0;
    this.perfFrames = 0;
    if (avgMs > 28) {
      this.slowStreak++;
      this.fastStreak = 0;
      if (this.slowStreak >= 2) {
        this.slowStreak = 0;
        if (this.qualityTier === 'high') this.applyQualityTier('medium');
        else if (this.qualityTier === 'medium') this.applyQualityTier('low');
      }
    } else if (avgMs < 17.5) {
      this.fastStreak++;
      this.slowStreak = 0;
      if (this.fastStreak >= 5) {
        this.fastStreak = 0;
        if (this.qualityTier === 'low') this.applyQualityTier('medium');
        else if (this.qualityTier === 'medium') this.applyQualityTier('high');
      }
    } else {
      this.slowStreak = 0;
      this.fastStreak = 0;
    }
  }

  public resize(width: number, height: number): void {
    this.viewW = Math.max(1, width);
    this.viewH = Math.max(1, height);
    this.camera.aspect = this.viewW / this.viewH;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.getTargetPixelRatio());
    this.renderer.setSize(this.viewW, this.viewH);
  }

  private disposeGroup(group: THREE.Object3D): void {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
        obj.geometry?.dispose?.();
        const mat = obj.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose?.();
      }
    });
  }

  private rebuildBase(side: Side, age: number, bannerId: BannerId = this.currentBannerId): void {
    const old = side === 'left' ? this.leftBase : this.rightBase;
    if (old) {
      this.scene.remove(old.group);
      this.disposeGroup(old.group);
    }

    const built = buildBaseGroup(
      side,
      age,
      this.textures,
      side === 'left' ? getBannerDef(bannerId) : undefined
    );
    const baseWorldX =
      side === 'left'
        ? (LEFT_BASE_X + BASE_WIDTH / 2) * WORLD_SCALE
        : (RIGHT_BASE_X + BASE_WIDTH / 2) * WORLD_SCALE;
    built.group.position.set(baseWorldX, 0, 0);
    this.scene.add(built.group);

    if (side === 'left') {
      this.leftBase = built;
      this.currentLeftAge = age;
      this.leftLeader.root.position.set(
        baseWorldX + built.leaderLocalPos.x,
        built.leaderLocalPos.y,
        built.leaderLocalPos.z
      );
      this.leftTurrets = [null, null, null, null];
    } else {
      this.rightBase = built;
      this.currentRightAge = age;
      this.rightLeader.root.position.set(
        baseWorldX + built.leaderLocalPos.x,
        built.leaderLocalPos.y,
        built.leaderLocalPos.z
      );
      this.rightTurrets = [null, null, null, null];
    }
  }

  private rebuildEraScenery(age: number): void {
    if (this.sceneryGroup) {
      this.scene.remove(this.sceneryGroup);
      this.disposeGroup(this.sceneryGroup);
    }
    const era = AGES[age];
    const scenery = buildEraSceneryGroup(age, this.textures);
    this.sceneryGroup = scenery.group;
    this.scene.add(this.sceneryGroup);
    this.currentSceneryAge = age;

    // Sky texture & fog
    if (this.skyTexture) this.skyTexture.dispose();
    this.skyTexture = this.textures.createSkyTexture(era.skyTop, era.skyMid, era.skyBot, age >= 6);
    const skyMat = this.skyMesh.material as THREE.MeshBasicMaterial;
    skyMat.map = this.skyTexture;
    skyMat.needsUpdate = true;

    const fogColor = new THREE.Color(era.skyMid).lerp(new THREE.Color(era.skyBot), 0.38);
    this.scene.fog = new THREE.FogExp2(fogColor.getHex(), age >= 6 ? 0.01 : 0.012);
    this.scene.background = fogColor;

    // Ground & roadway swap
    const gMat = this.groundMesh.material as THREE.MeshStandardMaterial;
    gMat.color.set(era.groundColor);

    const rMat = this.roadMesh.material as THREE.MeshStandardMaterial;
    rMat.map =
      age <= 1 ? this.textures.roadDirt : age <= 4 ? this.textures.roadAsphalt : this.textures.roadCyber;
    rMat.needsUpdate = true;

    // Lighting mood
    this.sunLight.color.set(age >= 6 ? 0xe0e7ff : age === 4 ? 0xf5d0fe : 0xfffbeb);
    this.sunLight.intensity = age >= 6 ? 1.4 : 1.9;
    this.hemiLight.color.set(era.skyBot);
    this.hemiLight.groundColor.set(era.groundColor);
  }

  private syncTurrets(side: Side, game: GameWorldState): void {
    const base = side === 'left' ? this.leftBase : this.rightBase;
    if (!base) return;
    const faction = side === 'left' ? game.left : game.right;
    const rigs = side === 'left' ? this.leftTurrets : this.rightTurrets;

    for (let s = 0; s < 4; s++) {
      const state = faction.turrets[s];
      const existing = rigs[s];
      if (!state && existing) {
        base.group.remove(existing.rig.group);
        this.disposeGroup(existing.rig.group);
        rigs[s] = null;
      } else if (state && (!existing || existing.age !== state.age)) {
        if (existing) {
          base.group.remove(existing.rig.group);
          this.disposeGroup(existing.rig.group);
        }
        const rig = buildTurretGroup(state.age, state.color, side);
        rig.group.position.copy(base.turretLocalPositions[s]);
        base.group.add(rig.group);
        rigs[s] = { age: state.age, rig };
      }

      if (state && rigs[s]) {
        const r = rigs[s]!.rig;
        const recoil = state.recoil * 0.22;
        const dir = side === 'left' ? 1 : -1;
        r.barrelPivot.position.x = -dir * recoil;
        const clampedAngle =
          side === 'left'
            ? THREE.MathUtils.clamp(-state.angle, -0.5, 0.35)
            : THREE.MathUtils.clamp(state.angle - Math.PI, -0.5, 0.35);
        r.barrelPivot.rotation.z = clampedAngle;
      }
    }
  }

  public render(
    game: GameWorldState,
    groundY: number,
    worldTimeSec: number,
    rawDt: number
  ): ProjectedLabel[] {
    if (this.contextLost) return [];

    // Throttle slightly on software WebGL to avoid stalling browser UI
    if (this.isSoftwareGl) {
      const now = performance.now();
      if (now - this.lastDrawTime < 30) return [];
      this.lastDrawTime = now;
    } else {
      this.updateAdaptiveQuality(rawDt);
    }

    // Subtle lighting mood feedback for Live Election Events (Power Cut dims briefly)
    const baseSunIntensity = Math.max(game.left.age, game.right.age) >= 6 ? 1.4 : 1.9;
    if (game.activeEvent?.id === 'power_cut') {
      const flicker = Math.sin(worldTimeSec * 19) > 0.72 ? 0.55 : 0.85;
      this.sunLight.intensity = baseSunIntensity * 0.52 * flicker;
    } else {
      this.sunLight.intensity = baseSunIntensity;
    }

    // Check era & skin theme transitions
    if (this.currentBannerId !== game.equippedBanner) {
      this.currentBannerId = game.equippedBanner;
      this.rebuildBase('left', game.left.age, game.equippedBanner);
    }
    if (this.currentPaletteId !== game.equippedPalette) {
      this.currentPaletteId = game.equippedPalette;
      for (const [id, rig] of this.unitRigs.entries()) {
        this.scene.remove(rig.root);
        this.disposeGroup(rig.root);
        this.unitRigs.delete(id);
      }
    }
    if (this.currentLeftAge !== game.left.age) this.rebuildBase('left', game.left.age, game.equippedBanner);
    if (this.currentRightAge !== game.right.age) this.rebuildBase('right', game.right.age);
    const highestVisualAge = Math.max(game.left.age, game.right.age);
    if (this.currentSceneryAge !== highestVisualAge) this.rebuildEraScenery(highestVisualAge);

    this.syncTurrets('left', game);
    this.syncTurrets('right', game);

    // Progressive Base Damage & Collapse Animation
    const applyBaseDamage = (base: BaseBuildResult | null, hp: number, maxHp: number, side: Side) => {
      if (!base) return;
      const ratio = hp / Math.max(1, maxHp);
      if (base.crackPlanes[0]) base.crackPlanes[0].visible = ratio < 0.7;
      if (base.crackPlanes[1]) base.crackPlanes[1].visible = ratio < 0.4;
      if (base.damageLight) {
        if (ratio < 0.15) {
          base.damageLight.color.setHex(0xff1e00);
          base.damageLight.intensity = 3.2 + Math.sin(worldTimeSec * 18) * 2.2;
        } else if (ratio < 0.4) {
          base.damageLight.color.setHex(0xff6b00);
          base.damageLight.intensity = 1.4 + Math.sin(worldTimeSec * 11) * 0.9;
        } else {
          base.damageLight.intensity = 0;
        }
      }

      // Dramatic 2.5s base collapse sequence
      if (game.collapsing && game.collapseSide === side) {
        const p = Math.max(0, Math.min(1, 1 - game.collapseTimer / Math.max(0.1, game.collapseDuration)));
        const dir = side === 'left' ? -1 : 1;
        base.group.rotation.z = dir * p * p * 0.42;
        base.group.position.y = -p * p * 4.8;
        base.group.position.x =
          (side === 'left' ? (LEFT_BASE_X + BASE_WIDTH / 2) : (RIGHT_BASE_X + BASE_WIDTH / 2)) * WORLD_SCALE +
          Math.sin(worldTimeSec * 48) * 0.25 * (1 - p * 0.5);
      } else {
        base.group.rotation.z = 0;
        base.group.position.y = 0;
        base.group.position.x =
          (side === 'left' ? (LEFT_BASE_X + BASE_WIDTH / 2) : (RIGHT_BASE_X + BASE_WIDTH / 2)) * WORLD_SCALE;
      }
    };
    applyBaseDamage(this.leftBase, game.left.hp, game.left.maxHp, 'left');
    applyBaseDamage(this.rightBase, game.right.hp, game.right.maxHp, 'right');

    // Sync Mid-Lane Polling Booth
    const booth = game.booth;
    const ownerHex =
      booth.owner === 'left' ? 0xf59e0b : booth.owner === 'right' ? 0x14b8a6 : booth.contested ? 0xfef08a : 0xe2e8f0;
    this.boothRig.zoneMat.color.setHex(ownerHex);
    this.boothRig.zoneMat.opacity = booth.contested
      ? 0.45 + Math.sin(worldTimeSec * 12) * 0.2
      : booth.owner
        ? 0.55
        : 0.32;
    this.boothRig.flagMat.color.setHex(ownerHex);
    this.boothRig.flagCloth.rotation.y = Math.sin(worldTimeSec * 4.8) * 0.22;
    this.boothRig.beaconMat.color.setHex(ownerHex);
    this.boothRig.beaconMat.emissive.setHex(ownerHex);
    this.boothRig.beaconMat.emissiveIntensity = booth.contested ? 2.6 : 1.5;
    const absProg = Math.max(0.001, Math.min(1, Math.abs(booth.progress)));
    this.boothRig.progressFill.scale.x = absProg;
    this.boothRig.progressMat.color.setHex(booth.progress >= 0 ? 0xfbbf24 : 0x2dd4bf);

    // Animate base banners & floating parts (Era 6/8)
    if (this.leftBase?.floatingPart) {
      this.leftBase.floatingPart.rotation.y = worldTimeSec * 0.7;
      if (game.left.age >= 7) {
        this.leftBase.floatingPart.position.y = 1.35 + Math.sin(worldTimeSec * 2) * 0.22;
      }
    }
    if (this.rightBase?.floatingPart) {
      this.rightBase.floatingPart.rotation.y = -worldTimeSec * 0.7;
      if (game.right.age >= 7) {
        this.rightBase.floatingPart.position.y = 1.35 + Math.cos(worldTimeSec * 2) * 0.22;
      }
    }
    if (this.leftBase?.bannerCloth) {
      this.leftBase.bannerCloth.rotation.y = Math.sin(worldTimeSec * 4.5) * 0.22;
    }
    if (this.rightBase?.bannerCloth) {
      this.rightBase.bannerCloth.rotation.y = Math.sin(worldTimeSec * 4.5 + 1.5) * 0.22;
    }

    // Animate leaders (Modi & Rahul cheering/waving!)
    this.leftLeader.root.visible = !game.collapsing || game.collapseSide !== 'left';
    this.rightLeader.root.visible = !game.collapsing || game.collapseSide !== 'right';
    this.leftLeader.rightArm.rotation.z =
      game.left.leaderCheer > 0 ? Math.PI * 0.78 + Math.sin(worldTimeSec * 14) * 0.28 : 0.2 + Math.sin(worldTimeSec * 2.5) * 0.1;
    this.leftLeader.head.rotation.y = Math.sin(worldTimeSec * 1.4) * 0.12;
    this.rightLeader.rightArm.rotation.z =
      game.right.leaderCheer > 0 ? -(Math.PI * 0.78 + Math.sin(worldTimeSec * 14) * 0.28) : -0.2 - Math.sin(worldTimeSec * 2.5) * 0.1;
    this.rightLeader.head.rotation.y = Math.sin(worldTimeSec * 1.4 + 2) * 0.12;

    // Camera exponential damping + zoom-out preset + responsive framing for tablets & landscape phones
    const isZoomOut = game.cameraPreset === 'zoom_out';
    const aspect = this.viewW / Math.max(1, this.viewH);
    const isShortLandscape = this.viewH <= 540;
    const tabletPullback = aspect < 1.6 ? Math.min(1.32, 1.68 / Math.max(1.0, aspect)) : 1;
    const targetCamCenterX = isZoomOut ? 48 : (game.cameraX + this.viewW * 0.5) * WORLD_SCALE;
    const targetCamY = isZoomOut
      ? 17.8 * (tabletPullback > 1 ? 1 + (tabletPullback - 1) * 0.45 : 1)
      : isShortLandscape
        ? 9.1
        : 9.4 * (tabletPullback > 1 ? 1 + (tabletPullback - 1) * 0.35 : 1);
    const targetCamZ = isZoomOut
      ? 56.0 * tabletPullback
      : isShortLandscape
        ? 29.0
        : 27.0 * tabletPullback;
    const targetLookY = isZoomOut ? 2.6 : isShortLandscape ? 3.5 : 4.1;

    this.smoothCamX = THREE.MathUtils.damp(this.smoothCamX, targetCamCenterX, 10, rawDt);
    this.smoothCamY = THREE.MathUtils.damp(this.smoothCamY, targetCamY, 7, rawDt);
    this.smoothCamZ = THREE.MathUtils.damp(this.smoothCamZ, targetCamZ, 7, rawDt);
    this.smoothLookY = THREE.MathUtils.damp(this.smoothLookY, targetLookY, 7, rawDt);

    const shakeAmt = game.screenShake * 0.9;
    const shX = (Math.random() - 0.5) * shakeAmt;
    const shY = (Math.random() - 0.5) * shakeAmt * 0.7;

    this.camera.position.set(this.smoothCamX + shX, this.smoothCamY + shY, this.smoothCamZ);
    this.camera.lookAt(this.smoothCamX + shX * 0.35, this.smoothLookY, -1.5);
    this.skyMesh.position.x = this.smoothCamX;

    // Sync Units (with equipped Troop Palette for player units + billboarded HP bars!)
    const paletteDef = getPaletteDef(game.equippedPalette);
    const aliveIds = new Set<number>();
    const camQuat = this.camera.quaternion;
    for (const u of game.units) {
      aliveIds.add(u.id);
      let rig = this.unitRigs.get(u.id);
      if (rig && u.isHero && (rig.heroMode !== u.heroMode || rig.starLevel !== u.starLevel)) {
        this.scene.remove(rig.root);
        this.disposeGroup(rig.root);
        this.unitRigs.delete(u.id);
        rig = undefined;
      }
      if (!rig) {
        rig = buildUnitRig(u, this.textures, paletteDef);
        this.scene.add(rig.root);
        this.unitRigs.set(u.id, rig);
      }
      const laneZ = u.isBoss ? 0 : u.isHero ? 0.35 : ((u.id % 5) - 2) * 0.34;
      rig.root.position.set(u.x * WORLD_SCALE, Math.max(0, (groundY - u.y) * WORLD_SCALE), laneZ);
      rig.hpBarGroup.quaternion.copy(camQuat);
      animateUnitRig(rig, u, worldTimeSec, rawDt);
    }

    for (const [id, rig] of this.unitRigs.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(rig.root);
        this.disposeGroup(rig.root);
        this.unitRigs.delete(id);
      }
    }

    // Sync Knockback Death Tumbles
    let tIdx = 0;
    for (const dt of game.deathTumbles) {
      if (tIdx >= MAX_DEATH_TUMBLES) break;
      const ratio = Math.max(0.05, dt.life / dt.maxLife);
      this.scratchObj.position.set(dt.x * WORLD_SCALE, Math.max(0.3, (groundY - dt.y) * WORLD_SCALE), 0.1);
      this.scratchObj.rotation.set(0, 0, dt.rotZ);
      this.scratchObj.scale.setScalar(dt.size * ratio);
      this.scratchObj.updateMatrix();
      this.tumbleMesh.setMatrixAt(tIdx, this.scratchObj.matrix);
      this.scratchColor.set(dt.color);
      this.tumbleMesh.setColorAt(tIdx, this.scratchColor);
      tIdx++;
    }
    this.tumbleMesh.count = tIdx;
    this.tumbleMesh.instanceMatrix.needsUpdate = true;
    if (this.tumbleMesh.instanceColor) this.tumbleMesh.instanceColor.needsUpdate = true;

    // Sync Sculpted 3D Projectiles & Motion Trails
    this.projManager.sync(game.projectiles, groundY, worldTimeSec);

    // Sync Explosion Particles
    let bIdx = 0;
    for (const pt of game.particles) {
      if (bIdx >= MAX_BURST_PARTICLES) break;
      const py = Math.max(0.1, (groundY - pt.y) * WORLD_SCALE);
      const lifeRatio = Math.max(0.05, pt.life / pt.maxLife);
      this.scratchObj.position.set(pt.x * WORLD_SCALE, py, ((bIdx % 7) - 3) * 0.16);
      this.scratchObj.scale.setScalar(pt.size * 0.26 * lifeRatio);
      this.scratchObj.rotation.set(worldTimeSec * 4 + bIdx, worldTimeSec * 3, 0);
      this.scratchObj.updateMatrix();
      this.particleMesh.setMatrixAt(bIdx, this.scratchObj.matrix);
      this.scratchColor.set(pt.color);
      this.particleMesh.setColorAt(bIdx, this.scratchColor);
      bIdx++;
    }
    this.particleMesh.count = bIdx;
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;

    // Sync Weather
    const era = AGES[highestVisualAge];
    let wIdx = 0;
    const wColor =
      era.weather === 'rain'
        ? 0x93c5fd
        : era.weather === 'embers'
          ? 0xfb923c
          : era.weather === 'neon'
            ? 0x22d3ee
            : era.weather === 'starlight'
              ? 0xfef08a
              : 0xfde68a;
    this.scratchColor.setHex(wColor);
    const maxWeather =
      this.qualityTier === 'low' ? 36 : this.qualityTier === 'medium' ? 76 : MAX_WEATHER_PARTICLES;
    for (const wp of game.weatherParticles) {
      if (wIdx >= maxWeather) break;
      this.scratchObj.position.set(
        this.smoothCamX - 24 + (wp.x % 48),
        Math.max(0.2, (groundY - wp.y) * 0.032),
        ((wIdx % 9) - 4) * 1.4
      );
      this.scratchObj.scale.set(
        era.weather === 'rain' ? 0.35 : wp.size * 0.5,
        era.weather === 'rain' ? 3.5 : wp.size * 0.5,
        0.5
      );
      this.scratchObj.rotation.set(0, 0, era.weather === 'rain' ? 0.22 : 0);
      this.scratchObj.updateMatrix();
      this.weatherMesh.setMatrixAt(wIdx, this.scratchObj.matrix);
      this.weatherMesh.setColorAt(wIdx, this.scratchColor);
      wIdx++;
    }
    this.weatherMesh.count = wIdx;
    this.weatherMesh.instanceMatrix.needsUpdate = true;
    if (this.weatherMesh.instanceColor) this.weatherMesh.instanceColor.needsUpdate = true;

    // Sync Scorch Marks on ground
    let sIdx = 0;
    for (const sm of game.scorchMarks) {
      if (sIdx >= MAX_SCORCH_MARKS) break;
      this.scratchObj.position.set(sm.x * WORLD_SCALE, 0.04, 0);
      this.scratchObj.rotation.set(-Math.PI / 2, 0, 0);
      const scale = sm.radius * WORLD_SCALE * Math.min(1, sm.life / 1.5);
      this.scratchObj.scale.set(scale * 1.2, scale * 0.72, 1);
      this.scratchObj.updateMatrix();
      this.scorchMesh.setMatrixAt(sIdx, this.scratchObj.matrix);
      sIdx++;
    }
    this.scorchMesh.count = sIdx;
    this.scorchMesh.instanceMatrix.needsUpdate = true;

    // Sync Shockwave Rings
    let swIdx = 0;
    for (const sw of game.shockwaves) {
      if (swIdx >= MAX_SHOCKWAVES) break;
      this.scratchObj.position.set(sw.x * WORLD_SCALE, 0.14, 0.2);
      this.scratchObj.rotation.set(-Math.PI / 2, 0, 0);
      this.scratchObj.scale.setScalar(Math.max(0.1, sw.radius * WORLD_SCALE));
      this.scratchObj.updateMatrix();
      this.shockwaveMesh.setMatrixAt(swIdx, this.scratchObj.matrix);
      this.scratchColor.set(sw.color);
      this.shockwaveMesh.setColorAt(swIdx, this.scratchColor);
      swIdx++;
    }
    this.shockwaveMesh.count = swIdx;
    this.shockwaveMesh.instanceMatrix.needsUpdate = true;
    if (this.shockwaveMesh.instanceColor) this.shockwaveMesh.instanceColor.needsUpdate = true;

    // Update 3D Sky Ultimates!
    this.ultManager.update(game.skyHazards, game.ultEffects, this.smoothCamX, worldTimeSec);

    // Render 3D Scene
    this.renderer.render(this.scene, this.camera);

    // Project floating labels & speech bubbles to screen coordinates
    const labels: ProjectedLabel[] = [];
    for (let i = 0; i < game.floatTexts.length; i++) {
      const ft = game.floatTexts[i];
      // Banner announcement stays centered near top (tucked closer on short landscape phones)
      if (ft.text.startsWith('⚡') || ft.text.startsWith('🌊')) {
        const bannerBaseY = isShortLandscape ? 86 : 168;
        labels.push({
          id: `ft-${i}-${ft.text.slice(0, 6)}`,
          x: this.viewW * 0.5,
          y: bannerBaseY - (1 - ft.life / ft.maxLife) * (isShortLandscape ? 16 : 24),
          text: ft.text,
          color: ft.color,
          size: isShortLandscape ? Math.max(12, Math.round(ft.size * 0.78)) : ft.size,
          opacity: Math.max(0, ft.life / ft.maxLife),
        });
        continue;
      }
      this.scratchVec.set(ft.x * WORLD_SCALE, Math.max(1.2, (groundY - ft.y) * WORLD_SCALE), 0.2);
      this.scratchVec.project(this.camera);
      if (this.scratchVec.z > 1) continue;
      labels.push({
        id: `ft-${i}`,
        x: (this.scratchVec.x * 0.5 + 0.5) * this.viewW,
        y: (-this.scratchVec.y * 0.5 + 0.5) * this.viewH,
        text: ft.text,
        color: ft.color,
        size: ft.size,
        opacity: Math.max(0, ft.life / ft.maxLife),
      });
    }

    for (let i = 0; i < game.speechBubbles.length; i++) {
      const sb = game.speechBubbles[i];
      this.scratchVec.set(sb.x * WORLD_SCALE, Math.max(3.6, (groundY - sb.y) * WORLD_SCALE), 0.8);
      this.scratchVec.project(this.camera);
      if (this.scratchVec.z > 1) continue;
      labels.push({
        id: `sb-${i}`,
        x: (this.scratchVec.x * 0.5 + 0.5) * this.viewW,
        y: (-this.scratchVec.y * 0.5 + 0.5) * this.viewH,
        text: sb.text,
        color: sb.color,
        size: 12,
        opacity: Math.min(1, (sb.life / sb.maxLife) * 3.5),
        isBubble: true,
      });
    }

    // Project crisp comic nameplates above public figures (Heroes, Kejriwal, Mini-Bosses)
    for (const u of game.units) {
      if (!u.isHero && !u.isSpecial && !u.isBoss) continue;
      const rig = this.unitRigs.get(u.id);
      if (!rig) continue;
      const tagHeight = rig.hpBarGroup.position.y * rig.baseScale + (u.isBoss ? 0.95 : 0.72);
      const laneZ = u.isBoss ? 0 : u.isHero ? 0.35 : ((u.id % 5) - 2) * 0.34;
      this.scratchVec.set(
        u.x * WORLD_SCALE,
        Math.max(0, (groundY - u.y) * WORLD_SCALE) + tagHeight,
        laneZ
      );
      this.scratchVec.project(this.camera);
      if (this.scratchVec.z > 1) continue;
      const tagText = u.isHero
        ? u.heroId === 'modi'
          ? 'MODI JI'
          : 'RAHUL'
        : u.isSpecial
          ? 'KEJRIWAL'
          : u.bossType === 'rath'
            ? 'ARMORED RATH'
            : 'LIVE NEWS MECH';
      const tagColor = u.isHero
        ? u.heroId === 'modi'
          ? '#fde047'
          : '#5eead4'
        : u.isSpecial
          ? '#7dd3fc'
          : '#fb7185';
      const tagTopMin = isShortLandscape ? 46 : 76;
      const tagBotMax = this.viewH - (isShortLandscape ? 78 : 120);
      labels.push({
        id: `tag-${u.id}`,
        x: (this.scratchVec.x * 0.5 + 0.5) * this.viewW,
        y: Math.max(tagTopMin, Math.min(tagBotMax, (-this.scratchVec.y * 0.5 + 0.5) * this.viewH)),
        text: tagText,
        color: tagColor,
        size: isShortLandscape ? (u.isBoss ? 10 : 9) : u.isBoss ? 12 : 11,
        opacity: 1,
      });
    }

    return labels;
  }

  public dispose(): void {
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.projManager.dispose();
    this.ultManager.dispose();
    this.textures.dispose();
    this.envRT.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose?.();
        const mat = obj.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose?.();
      }
    });
  }
}
