import * as THREE from 'three';
import { SkyHazardEntity, UltEffect } from '../types';
import { ProceduralTexturePack } from './textures';

const WORLD_SCALE = 0.04;

interface GroundImpactFx {
  group: THREE.Group;
  reticle: THREE.Mesh;
  reticleMat: THREE.MeshBasicMaterial;
  impactGlow: THREE.Sprite;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  ring2Mesh: THREE.Mesh;
  ring2Mat: THREE.MeshBasicMaterial;
  sparks: THREE.Mesh[];
  sparkDirs: THREE.Vector3[];
}

interface LightningParts {
  boltPivot: THREE.Group;
  coreMats: THREE.MeshBasicMaterial[];
  sheathMats: THREE.MeshBasicMaterial[];
  haloMats: THREE.MeshBasicMaterial[];
  cloudGlow: THREE.Sprite;
  impactGlow: THREE.Sprite;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  sparks: THREE.Mesh[];
  sparkDirs: THREE.Vector3[];
}

interface ActiveHazardVisual {
  group: THREE.Group;
  bodyGroup?: THREE.Group;
  beam?: THREE.Mesh;
  beamCore?: THREE.Mesh;
  beamRing?: THREE.Mesh;
  guideBeam?: THREE.Mesh;
  jet?: THREE.Group;
  ufo?: THREE.Group;
  impactFx?: GroundImpactFx;
  lightning?: LightningParts;
  ultType: SkyHazardEntity['ultType'];
  accentHex: number;
}

export class SkyUltimateManager {
  private group = new THREE.Group();
  private visuals = new Map<number, ActiveHazardVisual>();
  private textures: ProceduralTexturePack;
  private flashLight = new THREE.PointLight(0xf97316, 0, 58, 1.35);
  private riftDisc: THREE.Mesh;
  private riftInner: THREE.Mesh;
  private stormCanopy: THREE.Group;
  private stormCloudMat: THREE.MeshStandardMaterial;

  constructor(scene: THREE.Scene, textures: ProceduralTexturePack) {
    this.textures = textures;
    scene.add(this.group);
    scene.add(this.flashLight);

    // Swirling double-ring cosmic rift for Era 8 Alien Invasion
    this.riftDisc = new THREE.Mesh(
      new THREE.RingGeometry(3.5, 12.2, 36),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.riftDisc.rotation.x = Math.PI / 2;
    this.riftDisc.position.set(48, 22, -2);
    this.riftDisc.visible = false;
    this.group.add(this.riftDisc);

    this.riftInner = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 5.2, 28),
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.riftInner.rotation.x = Math.PI / 2;
    this.riftInner.position.set(48, 21.8, -2);
    this.riftInner.visible = false;
    this.group.add(this.riftInner);

    // Dark thundercloud canopy for Era 3 Lightning Storm
    this.stormCanopy = new THREE.Group();
    this.stormCloudMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.95,
      emissive: 0x0f172a,
      emissiveIntensity: 0.7,
    });
    for (let i = 0; i < 16; i++) {
      const c = new THREE.Mesh(
        new THREE.DodecahedronGeometry(4.0 + (i % 3) * 1.6, 1),
        this.stormCloudMat
      );
      c.scale.set(1.65, 0.58, 1.25);
      c.position.set(6 + i * 5.8, 19.2 + (i % 2) * 1.5, -1.2 + ((i % 3) - 1) * 3.1);
      this.stormCanopy.add(c);
    }
    this.stormCanopy.visible = false;
    this.group.add(this.stormCanopy);
  }

  private createGroundImpactFx(
    ringHex: number,
    sparkHexA: number,
    sparkHexB: number,
    scaleMult: number,
    sparkCount = 8
  ): GroundImpactFx {
    const group = new THREE.Group();

    const reticleMat = new THREE.MeshBasicMaterial({
      color: ringHex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const reticle = new THREE.Mesh(new THREE.RingGeometry(1.15 * scaleMult, 1.52 * scaleMult, 28), reticleMat);
    reticle.rotation.x = -Math.PI / 2;
    reticle.position.y = 0.09;
    group.add(reticle);

    const impactGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.glowSprite,
        color: sparkHexA,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    impactGlow.position.set(0, 1.0, 0.15);
    impactGlow.scale.setScalar(4.8 * scaleMult);
    group.add(impactGlow);

    const ringMat = new THREE.MeshBasicMaterial({
      color: ringHex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.12, 28), ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.14;
    group.add(ringMesh);

    const ring2Mat = new THREE.MeshBasicMaterial({
      color: sparkHexA,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring2Mesh = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.58, 22), ring2Mat);
    ring2Mesh.rotation.x = -Math.PI / 2;
    ring2Mesh.position.y = 0.2;
    group.add(ring2Mesh);

    const sparks: THREE.Mesh[] = [];
    const sparkDirs: THREE.Vector3[] = [];
    for (let s = 0; s < sparkCount; s++) {
      const ang = (s / sparkCount) * Math.PI * 2 + Math.random() * 0.45;
      const spark = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.56, 0.11),
        new THREE.MeshBasicMaterial({
          color: s % 2 === 0 ? sparkHexA : sparkHexB,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      spark.position.set(0, 0.25, 0);
      group.add(spark);
      sparks.push(spark);
      sparkDirs.push(new THREE.Vector3(Math.cos(ang), 1.05 + Math.random() * 1.15, Math.sin(ang)));
    }

    return { group, reticle, reticleMat, impactGlow, ringMesh, ringMat, ring2Mesh, ring2Mat, sparks, sparkDirs };
  }

  private updateGroundImpactFx(
    fx: GroundImpactFx,
    tx: number,
    tz: number,
    t: number,
    impactStart: number,
    worldTime: number,
    ringSpread: number
  ): number {
    fx.group.position.set(tx, 0, tz);

    if (t < impactStart) {
      // Telegraph phase: pulsing lock-on reticle warns before impact
      const charge = t / Math.max(0.01, impactStart);
      fx.reticleMat.opacity = 0.22 + charge * 0.58 + Math.sin(worldTime * 22) * 0.12;
      const rs = 1.4 - charge * 0.55;
      fx.reticle.scale.setScalar(rs);
      fx.reticle.rotation.z = worldTime * 2.2;
      (fx.impactGlow.material as THREE.SpriteMaterial).opacity = charge * 0.25;
      fx.impactGlow.scale.setScalar(1.8 + charge * 2.2);
      fx.ringMat.opacity = 0;
      fx.ring2Mat.opacity = 0;
      for (const s of fx.sparks) {
        (s.material as THREE.MeshBasicMaterial).opacity = 0;
      }
      return 0;
    }

    // Impact + shockwave + spark burst + dissipation
    const it = Math.min(1, (t - impactStart) / Math.max(0.01, 1 - impactStart));
    fx.reticleMat.opacity = Math.max(0, (1 - it * 2.5) * 0.5);

    const gMat = fx.impactGlow.material as THREE.SpriteMaterial;
    const peak = Math.sin(Math.min(1, it * 2.1) * Math.PI);
    gMat.opacity = Math.max(0, (1 - it) * 0.95);
    fx.impactGlow.scale.setScalar(3.4 + peak * 6.2);

    fx.ringMesh.scale.setScalar(1 + it * ringSpread);
    fx.ringMat.opacity = Math.max(0, (1 - it) * 0.88);
    fx.ring2Mesh.scale.setScalar(0.8 + it * (ringSpread * 0.65));
    fx.ring2Mat.opacity = Math.max(0, (1 - it * 1.18) * 0.9);

    for (let s = 0; s < fx.sparks.length; s++) {
      const spark = fx.sparks[s];
      const dir = fx.sparkDirs[s];
      const sm = spark.material as THREE.MeshBasicMaterial;
      const st = Math.min(1, it * 1.35);
      spark.position.set(
        dir.x * st * 4.2,
        0.25 + dir.y * st * 3.9 - st * st * 2.4,
        dir.z * st * 2.4
      );
      spark.rotation.set(st * 9 + s, st * 6, s * 0.8);
      sm.opacity = Math.max(0, (1 - st) * 0.95);
    }

    return Math.max(0, (1 - it) * (it < 0.25 ? 1.0 : 0.72));
  }

  private buildHazardVisual(h: SkyHazardEntity): ActiveHazardVisual {
    const g = new THREE.Group();
    const bodyGroup = new THREE.Group();
    g.add(bodyGroup);
    const scaleMult = 1 + h.age * 0.085;
    let beam: THREE.Mesh | undefined;
    let beamCore: THREE.Mesh | undefined;
    let beamRing: THREE.Mesh | undefined;
    let guideBeam: THREE.Mesh | undefined;
    let jet: THREE.Group | undefined;
    let ufo: THREE.Group | undefined;
    let impactFx: GroundImpactFx | undefined;
    let lightning: LightningParts | undefined;
    let accentHex = new THREE.Color(h.color).getHex();

    if (h.ultType === 'volcano') {
      // Era 1: Cracked incandescent obsidian meteor + layered fire cones + magma halo
      accentHex = 0xf97316;
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.95 * scaleMult, 1),
        new THREE.MeshStandardMaterial({
          color: 0x292524,
          emissive: 0xea580c,
          emissiveIntensity: 2.1,
          roughness: 0.72,
        })
      );
      bodyGroup.add(rock);

      const coreTail = new THREE.Mesh(
        new THREE.ConeGeometry(0.82 * scaleMult, 4.4 * scaleMult, 8),
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      coreTail.position.set(-0.52, 2.35 * scaleMult, 0);
      coreTail.rotation.z = 0.28;
      bodyGroup.add(coreTail);

      const outerTail = new THREE.Mesh(
        new THREE.ConeGeometry(1.45 * scaleMult, 6.2 * scaleMult, 10),
        new THREE.MeshBasicMaterial({
          color: 0xea580c,
          transparent: true,
          opacity: 0.52,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      outerTail.position.set(-0.78, 3.1 * scaleMult, 0);
      outerTail.rotation.z = 0.28;
      bodyGroup.add(outerTail);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.glowSprite,
          color: 0xf97316,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.scale.setScalar(4.4 * scaleMult);
      bodyGroup.add(halo);

      impactFx = this.createGroundImpactFx(0xf97316, 0xfef08a, 0xef4444, scaleMult, 10);
      this.group.add(impactFx.group);
    } else if (h.ultType === 'firestorm') {
      // Era 2: Blazing terracotta fire-pot comet with double additive gold/orange flare
      accentHex = 0xfbbf24;
      const pot = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.76 * scaleMult, 1),
        new THREE.MeshStandardMaterial({
          color: 0x9a3412,
          emissive: 0xf59e0b,
          emissiveIntensity: 2.3,
          roughness: 0.55,
        })
      );
      bodyGroup.add(pot);

      const flameSheath = new THREE.Mesh(
        new THREE.ConeGeometry(1.2 * scaleMult, 4.8 * scaleMult, 9),
        new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.6,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      flameSheath.position.set(-0.45, 2.35 * scaleMult, 0);
      flameSheath.rotation.z = 0.26;
      bodyGroup.add(flameSheath);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.glowSprite,
          color: 0xfde047,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.scale.setScalar(4.2 * scaleMult);
      bodyGroup.add(halo);

      const outerHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.glowSprite,
          color: 0x10b981,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      outerHalo.scale.setScalar(5.8 * scaleMult);
      bodyGroup.add(outerHalo);

      impactFx = this.createGroundImpactFx(0xfbbf24, 0xfef08a, 0xf97316, scaleMult, 10);
      this.group.add(impactFx.group);
    } else if (h.ultType === 'lightning') {
      // Era 3: Realistic multi-layer forked lightning bolt anchored at cloud base
      accentHex = 0xe0f2fe;
      const boltHeight = 20.5;
      const boltPivot = new THREE.Group();
      boltPivot.position.set(0, boltHeight, 0);
      g.add(boltPivot);

      const coreMats: THREE.MeshBasicMaterial[] = [];
      const sheathMats: THREE.MeshBasicMaterial[] = [];
      const haloMats: THREE.MeshBasicMaterial[] = [];

      const pts: THREE.Vector3[] = [];
      const segments = 15;
      for (let i = 0; i <= segments; i++) {
        const frac = i / segments;
        const y = -frac * boltHeight;
        const spread = i === 0 || i === segments ? 0 : Math.sin(frac * Math.PI) * 2.4;
        const jx = (Math.random() - 0.5) * spread * 1.25;
        const jz = (Math.random() - 0.5) * spread * 0.65;
        pts.push(new THREE.Vector3(jx, y, jz));
      }

      const addBoltChannel = (points: THREE.Vector3[], coreR: number, tubularSegs: number) => {
        const curve = new THREE.CatmullRomCurve3(points);
        const coreMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 1,
          depthWrite: false,
        });
        const coreMesh = new THREE.Mesh(
          new THREE.TubeGeometry(curve, tubularSegs, coreR * scaleMult, 6, false),
          coreMat
        );
        coreMesh.renderOrder = 14;
        boltPivot.add(coreMesh);
        coreMats.push(coreMat);

        const sheathMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const sheathMesh = new THREE.Mesh(
          new THREE.TubeGeometry(curve, tubularSegs, coreR * 2.4 * scaleMult, 6, false),
          sheathMat
        );
        sheathMesh.renderOrder = 13;
        boltPivot.add(sheathMesh);
        sheathMats.push(sheathMat);

        const haloMat = new THREE.MeshBasicMaterial({
          color: 0x818cf8,
          transparent: true,
          opacity: 0.34,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const haloMesh = new THREE.Mesh(
          new THREE.TubeGeometry(curve, tubularSegs, coreR * 4.5 * scaleMult, 6, false),
          haloMat
        );
        haloMesh.renderOrder = 12;
        boltPivot.add(haloMesh);
        haloMats.push(haloMat);

        return coreMesh;
      };

      beam = addBoltChannel(pts, 0.2, 26);

      const branchAnchors = [3, 5, 8, 11];
      for (const anchorIdx of branchAnchors) {
        const origin = pts[anchorIdx].clone();
        const sideDir = Math.random() < 0.5 ? -1 : 1;
        const bPts: THREE.Vector3[] = [origin];
        const bLen = 3 + Math.floor(Math.random() * 2);
        let cur = origin.clone();
        for (let b = 1; b <= bLen; b++) {
          cur = new THREE.Vector3(
            cur.x + sideDir * (0.65 + Math.random() * 0.95),
            cur.y - (1.2 + Math.random() * 1.15),
            cur.z + (Math.random() - 0.5) * 0.85
          );
          bPts.push(cur);
        }
        addBoltChannel(bPts, 0.085, 12);
      }

      const cloudGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.glowSprite,
          color: 0xbae6fd,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      cloudGlow.position.set(0, boltHeight - 0.6, 0);
      cloudGlow.scale.setScalar(9.5 * scaleMult);
      g.add(cloudGlow);

      const impactGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.glowSprite,
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      impactGlow.position.set(0, 0.85, 0.15);
      impactGlow.scale.setScalar(5.5 * scaleMult);
      g.add(impactGlow);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.05, 28), ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.14;
      g.add(ringMesh);

      const sparks: THREE.Mesh[] = [];
      const sparkDirs: THREE.Vector3[] = [];
      for (let s = 0; s < 8; s++) {
        const ang = (s / 8) * Math.PI * 2 + Math.random() * 0.4;
        const spark = new THREE.Mesh(
          new THREE.BoxGeometry(0.09, 0.52, 0.09),
          new THREE.MeshBasicMaterial({
            color: s % 2 === 0 ? 0xffffff : 0x38bdf8,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        spark.position.set(0, 0.25, 0);
        g.add(spark);
        sparks.push(spark);
        sparkDirs.push(new THREE.Vector3(Math.cos(ang), 1.05 + Math.random() * 0.9, Math.sin(ang)));
      }

      lightning = {
        boltPivot,
        coreMats,
        sheathMats,
        haloMats,
        cloudGlow,
        impactGlow,
        ringMesh,
        ringMat,
        sparks,
        sparkDirs,
      };
    } else if (h.ultType === 'air_missiles') {
      // Era 4: Finned missile + hot exhaust + swept-wing fighter jet with glowing afterburner
      accentHex = 0xfb923c;
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22 * scaleMult, 0.28 * scaleMult, 2.7 * scaleMult, 10),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.28, metalness: 0.85 })
      );
      body.rotation.z = Math.PI;
      bodyGroup.add(body);
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.28 * scaleMult, 0.78 * scaleMult, 10),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 })
      );
      tip.position.y = -1.72 * scaleMult;
      tip.rotation.z = Math.PI;
      bodyGroup.add(tip);
      // Tail fins
      const finMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
      for (const ang of [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.65 * scaleMult, 0.42 * scaleMult), finMat);
        fin.position.set(Math.cos(ang) * 0.28 * scaleMult, 0.95 * scaleMult, Math.sin(ang) * 0.28 * scaleMult);
        fin.rotation.y = ang;
        bodyGroup.add(fin);
      }
      const flameCore = new THREE.Mesh(
        new THREE.ConeGeometry(0.26 * scaleMult, 2.6 * scaleMult, 8),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      flameCore.position.y = 2.5 * scaleMult;
      bodyGroup.add(flameCore);
      const flameOuter = new THREE.Mesh(
        new THREE.ConeGeometry(0.55 * scaleMult, 4.1 * scaleMult, 10),
        new THREE.MeshBasicMaterial({
          color: 0xf97316,
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      flameOuter.position.y = 3.2 * scaleMult;
      bodyGroup.add(flameOuter);

      // Swept-wing jet passing overhead
      const jetG = new THREE.Group();
      const jetMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.25 });
      const fuse = new THREE.Mesh(new THREE.ConeGeometry(0.38, 3.8, 6), jetMat);
      fuse.rotation.z = -Math.PI / 2;
      jetG.add(fuse);
      const wings = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.09, 3.8), jetMat);
      wings.position.x = -0.35;
      jetG.add(wings);
      const burner = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.glowSprite,
          color: 0xfb923c,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      burner.position.set(-1.9, 0, 0);
      burner.scale.setScalar(2.4);
      jetG.add(burner);
      this.group.add(jetG);
      jet = jetG;

      impactFx = this.createGroundImpactFx(0xef4444, 0xfef08a, 0xf97316, scaleMult, 10);
      this.group.add(impactFx.group);
    } else if (h.ultType === 'drone_lasers') {
      // Era 5: Hovering tactical quad-rotor drone + targeting beam + multi-layer crimson/white laser
      accentHex = 0xf43f5e;
      const drone = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 0.44, 1.45),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.22 })
      );
      drone.add(body);
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e })
      );
      eye.position.y = -0.26;
      drone.add(eye);
      for (const [rx, rz] of [
        [-0.95, -0.95],
        [-0.95, 0.95],
        [0.95, -0.95],
        [0.95, 0.95],
      ]) {
        const rotor = new THREE.Mesh(
          new THREE.RingGeometry(0.18, 0.46, 14),
          new THREE.MeshBasicMaterial({
            color: 0xe879f9,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            transparent: true,
            opacity: 0.9,
          })
        );
        rotor.rotation.x = Math.PI / 2;
        rotor.position.set(rx, 0.25, rz);
        drone.add(rotor);
      }
      drone.position.y = 12.6;
      g.add(drone);
      ufo = drone;

      // Thin lock-on guide beam before firing
      guideBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.14, 12.8, 8),
        new THREE.MeshBasicMaterial({
          color: 0xfda4af,
          transparent: true,
          opacity: 0.4,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      guideBeam.position.y = 6.4;
      g.add(guideBeam);

      // Blinding white inner core
      beamCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18 * scaleMult, 0.34 * scaleMult, 12.8, 10),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
        })
      );
      beamCore.position.y = 6.4;
      g.add(beamCore);

      // Additive crimson outer sheath
      beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45 * scaleMult, 0.92 * scaleMult, 12.8, 14),
        new THREE.MeshBasicMaterial({
          color: 0xf43f5e,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      beam.position.y = 6.4;
      g.add(beam);

      impactFx = this.createGroundImpactFx(0xf43f5e, 0xffffff, 0xe879f9, scaleMult, 9);
      this.group.add(impactFx.group);
    } else if (h.ultType === 'orbital_railgun') {
      // Era 6: Orbital targeting laser + supersonic tungsten rod inside additive cyan/violet sheath
      accentHex = 0x22d3ee;
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18 * scaleMult, 0.32 * scaleMult, 12.5, 10),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.98,
          depthWrite: false,
        })
      );
      bodyGroup.add(rod);

      const sheath = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62 * scaleMult, 1.05 * scaleMult, 14.2, 12),
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      bodyGroup.add(sheath);

      const outerAura = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1 * scaleMult, 1.65 * scaleMult, 15.0, 12),
        new THREE.MeshBasicMaterial({
          color: 0xa855f7,
          transparent: true,
          opacity: 0.32,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      bodyGroup.add(outerAura);

      // Persistent vertical orbital targeting beam
      guideBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.16, 22, 8),
        new THREE.MeshBasicMaterial({
          color: 0x67e8f9,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      guideBeam.position.y = 11;
      this.group.add(guideBeam);

      beam = sheath;
      beamCore = rod;
      impactFx = this.createGroundImpactFx(0x22d3ee, 0xffffff, 0xc084fc, scaleMult, 10);
      this.group.add(impactFx.group);
    } else if (h.ultType === 'drop_pods') {
      // Era 7: Armored reentry capsule inside glowing violet-white plasma cone
      accentHex = 0xa78bfa;
      const pod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68 * scaleMult, 0.98 * scaleMult, 2.35 * scaleMult, 8),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.88, roughness: 0.25 })
      );
      bodyGroup.add(pod);
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.86 * scaleMult, 0.86 * scaleMult, 0.28, 12),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      band.position.y = 0.2;
      bodyGroup.add(band);

      const plasmaCone = new THREE.Mesh(
        new THREE.ConeGeometry(1.75 * scaleMult, 4.4 * scaleMult, 14, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xa78bfa,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      plasmaCone.position.y = -0.35;
      plasmaCone.rotation.x = Math.PI;
      bodyGroup.add(plasmaCone);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.glowSprite,
          color: 0xc4b5fd,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.scale.setScalar(4.8 * scaleMult);
      bodyGroup.add(halo);

      impactFx = this.createGroundImpactFx(0xa78bfa, 0xf5f3ff, 0x38bdf8, scaleMult, 10);
      this.group.add(impactFx.group);
    } else {
      // Era 8: ALIEN INVASION saucer + pulsing emerald/white annihilation column + energy ring
      accentHex = 0x10b981;
      const saucer = new THREE.Group();
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(2.3 * scaleMult, 3.3 * scaleMult, 0.72, 24),
        new THREE.MeshStandardMaterial({
          color: 0x1e1b4b,
          metalness: 0.92,
          roughness: 0.16,
          emissive: 0x701a75,
          emissiveIntensity: 0.65,
        })
      );
      saucer.add(disc);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.38 * scaleMult, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: 0x10b981,
          emissiveIntensity: 2.0,
          roughness: 0.08,
        })
      );
      dome.position.y = 0.28;
      saucer.add(dome);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(2.7 * scaleMult, 0.18, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
      );
      rim.rotation.x = Math.PI / 2;
      saucer.add(rim);
      saucer.position.y = 13.5;
      g.add(saucer);
      ufo = saucer;

      beamCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45 * scaleMult, 1.15 * scaleMult, 13.6, 14, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      beamCore.position.y = 6.7;
      g.add(beamCore);

      beam = new THREE.Mesh(
        new THREE.CylinderGeometry(1.05 * scaleMult, 2.85 * scaleMult, 13.6, 18, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x10b981,
          transparent: true,
          opacity: 0.56,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      beam.position.y = 6.7;
      g.add(beam);

      beamRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.85 * scaleMult, 0.14, 8, 24),
        new THREE.MeshBasicMaterial({
          color: 0x6ee7b7,
          transparent: true,
          opacity: 0.8,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      beamRing.rotation.x = Math.PI / 2;
      beamRing.position.y = 4;
      g.add(beamRing);

      impactFx = this.createGroundImpactFx(0x10b981, 0xffffff, 0xc084fc, scaleMult, 12);
      this.group.add(impactFx.group);
    }

    this.group.add(g);
    return {
      group: g,
      bodyGroup,
      beam,
      beamCore,
      beamRing,
      guideBeam,
      jet,
      ufo,
      impactFx,
      lightning,
      ultType: h.ultType,
      accentHex,
    };
  }

  public update(
    hazards: SkyHazardEntity[],
    ultEffects: UltEffect[],
    cameraCenterX: number,
    worldTime: number
  ): void {
    const hasLightning = ultEffects.some((u) => u.ultType === 'lightning');
    const hasAlien = ultEffects.some((u) => u.ultType === 'alien_invasion');
    this.stormCanopy.visible = hasLightning;
    if (hasLightning) {
      this.stormCanopy.position.x = Math.sin(worldTime * 0.8) * 1.5;
    }
    this.riftDisc.visible = hasAlien;
    this.riftInner.visible = hasAlien;
    if (hasAlien) {
      this.riftDisc.position.x = cameraCenterX;
      this.riftDisc.rotation.z = worldTime * 1.6;
      this.riftInner.position.x = cameraCenterX;
      this.riftInner.rotation.z = -worldTime * 2.4;
      (this.riftDisc.material as THREE.MeshBasicMaterial).opacity = 0.52 + Math.sin(worldTime * 6) * 0.2;
      (this.riftInner.material as THREE.MeshBasicMaterial).opacity = 0.65 + Math.cos(worldTime * 8) * 0.2;
    }

    const activeIds = new Set<number>();
    let peakFlash = 0;
    let flashX = cameraCenterX;
    let flashColor = 0xf59e0b;

    for (const h of hazards) {
      activeIds.add(h.id);
      let vis = this.visuals.get(h.id);
      if (!vis) {
        vis = this.buildHazardVisual(h);
        this.visuals.set(h.id, vis);
      }

      const hidden = h.elapsed < h.delay;
      vis.group.visible = !hidden;
      if (vis.impactFx) vis.impactFx.group.visible = !hidden;
      if (vis.jet) vis.jet.visible = !hidden;
      if (vis.guideBeam && h.ultType === 'orbital_railgun') vis.guideBeam.visible = !hidden;
      if (hidden) continue;

      const t = Math.max(0, Math.min(1, (h.elapsed - h.delay) / Math.max(0.01, h.duration)));
      const sx = h.startX * WORLD_SCALE;
      const tx = h.targetX * WORLD_SCALE;
      const tz = h.targetZ;

      if (h.ultType === 'lightning' && vis.lightning) {
        const L = vis.lightning;
        vis.group.position.set(tx, 0, tz);
        vis.group.visible = t < 1;

        let coreOp = 0;
        let sheathOp = 0;
        let haloOp = 0;
        let boltReveal = 1;
        let flashBoost = 0;

        if (t < 0.22) {
          boltReveal = Math.max(0.06, t / 0.22);
          coreOp = 0.55;
          sheathOp = 0.5;
          haloOp = 0.28;
          flashBoost = 0.35;
        } else if (t < 0.38) {
          boltReveal = 1;
          coreOp = 1.0;
          sheathOp = 0.95;
          haloOp = 0.58;
          flashBoost = 1.0;
        } else if (t < 0.72) {
          const restrike = (t - 0.38) / 0.34;
          const pulse =
            restrike < 0.16 ? 0.25 :
            restrike < 0.34 ? 0.96 :
            restrike < 0.52 ? 0.2 :
            restrike < 0.72 ? 0.85 :
            0.35;
          coreOp = pulse;
          sheathOp = 0.35 + pulse * 0.55;
          haloOp = 0.22 + pulse * 0.3;
          flashBoost = pulse * 0.85;
        } else {
          const fade = Math.max(0, 1 - (t - 0.72) / 0.28);
          coreOp = fade * fade * 0.45;
          sheathOp = fade * 0.55;
          haloOp = fade * 0.4;
          flashBoost = fade * 0.25;
        }

        L.boltPivot.scale.set(0.88 + flashBoost * 0.24, boltReveal, 0.88 + flashBoost * 0.24);
        for (const m of L.coreMats) m.opacity = coreOp;
        for (const m of L.sheathMats) m.opacity = sheathOp;
        for (const m of L.haloMats) m.opacity = haloOp;

        const cMat = L.cloudGlow.material as THREE.SpriteMaterial;
        cMat.opacity = Math.min(1, 0.25 + flashBoost * 0.75);
        L.cloudGlow.scale.setScalar(8.5 + flashBoost * 5.2);

        const impactT = Math.max(0, (t - 0.2) / 0.8);
        const iMat = L.impactGlow.material as THREE.SpriteMaterial;
        iMat.opacity = t < 0.2 ? 0.12 : Math.max(0, (1 - impactT) * (0.45 + flashBoost * 0.6));
        L.impactGlow.scale.setScalar(3.2 + Math.sin(Math.min(1, impactT * 1.8) * Math.PI) * 5.6);

        L.ringMesh.scale.setScalar(1 + impactT * 6.2);
        L.ringMat.opacity = t < 0.22 ? 0 : Math.max(0, (1 - impactT) * 0.82);

        for (let s = 0; s < L.sparks.length; s++) {
          const spark = L.sparks[s];
          const dir = L.sparkDirs[s];
          const sm = spark.material as THREE.MeshBasicMaterial;
          if (t < 0.22) {
            sm.opacity = 0;
          } else {
            const st = Math.min(1, (t - 0.22) / 0.58);
            spark.position.set(
              dir.x * st * 3.8,
              0.25 + dir.y * st * 3.4 - st * st * 2.1,
              dir.z * st * 2.2
            );
            spark.rotation.set(st * 8 + s, st * 5, s * 0.7);
            sm.opacity = Math.max(0, (1 - st) * 0.95);
          }
        }

        if (flashBoost > 0.2) {
          peakFlash = Math.max(peakFlash, 24 + flashBoost * 56);
          flashX = tx;
          flashColor = 0xe0f2fe;
        }
      } else if (h.ultType === 'drone_lasers') {
        vis.group.position.set(tx, 0, tz);
        const fireStart = 0.28;
        if (vis.ufo) {
          vis.ufo.position.y = 14.2 - Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) * 2.4;
          vis.ufo.rotation.y = worldTime * 3.2;
        }
        if (vis.guideBeam) {
          vis.guideBeam.visible = t < fireStart;
          (vis.guideBeam.material as THREE.MeshBasicMaterial).opacity =
            0.2 + Math.sin(worldTime * 28) * 0.16;
        }
        const active = t >= fireStart;
        const beamFade = active ? Math.sin(Math.min(1, (t - fireStart) / 0.72) * Math.PI) : 0;
        if (vis.beam) {
          vis.beam.visible = active;
          vis.beam.scale.set(0.75 + beamFade * 0.45, 1, 0.75 + beamFade * 0.45);
          (vis.beam.material as THREE.MeshBasicMaterial).opacity = 0.25 + beamFade * 0.65;
        }
        if (vis.beamCore) {
          vis.beamCore.visible = active;
          (vis.beamCore.material as THREE.MeshBasicMaterial).opacity = 0.4 + beamFade * 0.6;
        }
        const fBoost = vis.impactFx
          ? this.updateGroundImpactFx(vis.impactFx, tx, tz, t, fireStart, worldTime, 5.4)
          : 0;
        if (fBoost > 0.15) {
          peakFlash = Math.max(peakFlash, 22 + fBoost * 42);
          flashX = tx;
          flashColor = vis.accentHex;
        }
      } else if (h.ultType === 'alien_invasion') {
        const curX = THREE.MathUtils.lerp(sx, tx, Math.min(1, t * 1.45));
        vis.group.position.set(curX, 0, tz);
        const fireStart = 0.26;
        if (vis.ufo) {
          vis.ufo.rotation.y = worldTime * 2.1;
          vis.ufo.position.y = 14.2 - Math.sin(t * Math.PI) * 3.6;
        }
        const active = t >= fireStart;
        const beamPulse = active ? Math.sin(Math.min(1, (t - fireStart) / 0.74) * Math.PI) : 0;
        if (vis.beam) {
          vis.beam.visible = active;
          (vis.beam.material as THREE.MeshBasicMaterial).opacity = 0.2 + beamPulse * 0.56;
        }
        if (vis.beamCore) {
          vis.beamCore.visible = active;
          (vis.beamCore.material as THREE.MeshBasicMaterial).opacity = 0.3 + beamPulse * 0.65;
        }
        if (vis.beamRing) {
          vis.beamRing.visible = active;
          const rt = ((worldTime * 2.4 + h.id * 0.3) % 1);
          vis.beamRing.position.y = 11.5 - rt * 11.0;
          vis.beamRing.scale.setScalar(0.55 + rt * 1.15);
          (vis.beamRing.material as THREE.MeshBasicMaterial).opacity = beamPulse * 0.85;
        }
        const fBoost = vis.impactFx
          ? this.updateGroundImpactFx(vis.impactFx, curX, tz, t, fireStart, worldTime, 6.8)
          : 0;
        if (fBoost > 0.15) {
          peakFlash = Math.max(peakFlash, 24 + fBoost * 48);
          flashX = curX;
          flashColor = vis.accentHex;
        }
      } else {
        // Multi-phase falling strikes: volcano, firestorm, air_missiles, orbital_railgun, drop_pods
        const fallEnd = h.ultType === 'orbital_railgun' ? 0.52 : 0.6;
        const fallT = Math.min(1, t / fallEnd);
        const ease = fallT * fallT;
        const curX = THREE.MathUtils.lerp(sx, tx, ease);
        const curY = THREE.MathUtils.lerp(h.startY, 0.35, ease);

        vis.group.position.set(curX, curY, tz);
        if (vis.bodyGroup) {
          vis.bodyGroup.visible = t < fallEnd + 0.05;
          if (h.ultType === 'volcano' || h.ultType === 'firestorm') {
            vis.bodyGroup.rotation.y += 0.1;
          }
        }
        if (vis.guideBeam && h.ultType === 'orbital_railgun') {
          vis.guideBeam.position.set(tx, 0, tz);
          vis.guideBeam.visible = t < fallEnd + 0.15;
          (vis.guideBeam.material as THREE.MeshBasicMaterial).opacity =
            t < fallEnd ? 0.28 + Math.sin(worldTime * 30) * 0.16 : Math.max(0, 1 - (t - fallEnd) / 0.15) * 0.6;
        }
        if (vis.jet) {
          vis.jet.position.set(tx + (t - 0.35) * 38, 13.8, tz - 1.4);
          vis.jet.visible = t < 0.85;
        }

        const fBoost = vis.impactFx
          ? this.updateGroundImpactFx(vis.impactFx, tx, tz, t, fallEnd - 0.02, worldTime, 6.2)
          : 0;
        if (fBoost > 0.12) {
          peakFlash = Math.max(peakFlash, 24 + fBoost * 50);
          flashX = tx;
          flashColor = vis.accentHex;
        }
      }
    }

    // Dispose removed visuals cleanly (keep shared textures intact!)
    for (const [id, vis] of this.visuals.entries()) {
      if (!activeIds.has(id)) {
        const roots: THREE.Object3D[] = [vis.group];
        if (vis.impactFx) roots.push(vis.impactFx.group);
        if (vis.jet) roots.push(vis.jet);
        if (vis.guideBeam && vis.guideBeam.parent === this.group) roots.push(vis.guideBeam);
        for (const r of roots) {
          this.group.remove(r);
          r.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.geometry?.dispose?.();
              const mat = obj.material;
              if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
              else mat?.dispose?.();
            } else if (obj instanceof THREE.Sprite) {
              obj.material?.dispose?.();
            }
          });
        }
        this.visuals.delete(id);
      }
    }

    if (peakFlash > 0) {
      this.flashLight.color.setHex(flashColor);
      this.flashLight.intensity = peakFlash;
      this.flashLight.position.set(flashX, 7.5, 3.2);
      if (hasLightning) {
        this.stormCloudMat.emissive.setHex(0x38bdf8);
        this.stormCloudMat.emissiveIntensity = Math.min(1.65, 0.55 + peakFlash / 58);
      }
    } else {
      this.flashLight.intensity *= 0.86;
      if (hasLightning) {
        this.stormCloudMat.emissive.setHex(0x0f172a);
        this.stormCloudMat.emissiveIntensity = 0.7;
      }
    }
  }

  public dispose(): void {
    for (const [, vis] of this.visuals.entries()) {
      this.group.remove(vis.group);
      if (vis.impactFx) this.group.remove(vis.impactFx.group);
      if (vis.jet) this.group.remove(vis.jet);
      if (vis.guideBeam && vis.guideBeam.parent === this.group) this.group.remove(vis.guideBeam);
    }
    this.visuals.clear();
  }
}
