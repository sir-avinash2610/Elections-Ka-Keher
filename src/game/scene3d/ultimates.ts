import * as THREE from 'three';
import { SkyHazardEntity, UltEffect } from '../types';
import { ProceduralTexturePack } from './textures';

const WORLD_SCALE = 0.04;

interface ActiveHazardVisual {
  group: THREE.Group;
  beam?: THREE.Mesh;
  jet?: THREE.Group;
  ufo?: THREE.Group;
  ultType: SkyHazardEntity['ultType'];
}

export class SkyUltimateManager {
  private group = new THREE.Group();
  private visuals = new Map<number, ActiveHazardVisual>();
  private textures: ProceduralTexturePack;
  private flashLight = new THREE.PointLight(0xf97316, 0, 38, 1.5);
  private riftDisc: THREE.Mesh;
  private stormCanopy: THREE.Group;

  constructor(scene: THREE.Scene, textures: ProceduralTexturePack) {
    this.textures = textures;
    scene.add(this.group);
    scene.add(this.flashLight);

    // Swirling cosmic rift for Era 8 Alien Invasion
    this.riftDisc = new THREE.Mesh(
      new THREE.RingGeometry(2.5, 11.5, 32),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      })
    );
    this.riftDisc.rotation.x = Math.PI / 2;
    this.riftDisc.position.set(48, 22, -2);
    this.riftDisc.visible = false;
    this.group.add(this.riftDisc);

    // Dark thundercloud canopy for Era 3 Lightning Storm
    this.stormCanopy = new THREE.Group();
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.95,
      emissive: 0x0f172a,
      emissiveIntensity: 0.6,
    });
    for (let i = 0; i < 14; i++) {
      const c = new THREE.Mesh(new THREE.DodecahedronGeometry(3.8 + (i % 3) * 1.4, 0), cloudMat);
      c.scale.set(1.5, 0.55, 1.2);
      c.position.set(8 + i * 6.5, 18.5 + (i % 2) * 1.6, -1 + ((i % 3) - 1) * 3);
      this.stormCanopy.add(c);
    }
    this.stormCanopy.visible = false;
    this.group.add(this.stormCanopy);
  }

  private buildHazardVisual(h: SkyHazardEntity): ActiveHazardVisual {
    const g = new THREE.Group();
    const scaleMult = 1 + h.age * 0.09;
    let beam: THREE.Mesh | undefined;
    let jet: THREE.Group | undefined;
    let ufo: THREE.Group | undefined;

    if (h.ultType === 'volcano') {
      // Jagged glowing molten obsidian meteor rock
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.92 * scaleMult, 0),
        new THREE.MeshStandardMaterial({
          color: 0x292524,
          emissive: 0xea580c,
          emissiveIntensity: 1.8,
          roughness: 0.72,
        })
      );
      g.add(rock);
      const fireTail = new THREE.Mesh(
        new THREE.ConeGeometry(1.15 * scaleMult, 4.8 * scaleMult, 8),
        new THREE.MeshBasicMaterial({
          color: 0xf97316,
          transparent: true,
          opacity: 0.78,
        })
      );
      fireTail.position.set(-0.6, 2.5 * scaleMult, 0);
      fireTail.rotation.z = 0.28;
      g.add(fireTail);
    } else if (h.ultType === 'firestorm') {
      // Blazing copper fire-pot / flaming festival comet
      const pot = new THREE.Mesh(
        new THREE.SphereGeometry(0.75 * scaleMult, 10, 10),
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0xf59e0b,
          emissiveIntensity: 2.2,
        })
      );
      g.add(pot);
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.glowSprite,
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
        })
      );
      halo.scale.setScalar(3.4 * scaleMult);
      g.add(halo);
    } else if (h.ultType === 'lightning') {
      // Jagged vertical branching bolt!
      const pts: THREE.Vector3[] = [];
      const segments = 9;
      for (let i = 0; i <= segments; i++) {
        const y = (1 - i / segments) * 19;
        const jx = i === 0 || i === segments ? 0 : (Math.random() - 0.5) * 1.9;
        const jz = i === 0 || i === segments ? 0 : (Math.random() - 0.5) * 1.2;
        pts.push(new THREE.Vector3(jx, y, jz));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const boltGeo = new THREE.TubeGeometry(curve, 18, 0.24 * scaleMult, 6, false);
      const bolt = new THREE.Mesh(
        boltGeo,
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
      );
      g.add(bolt);
      // Outer cyan aura sheath
      const sheath = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 18, 0.48 * scaleMult, 6, false),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.42,
        })
      );
      g.add(sheath);
      beam = bolt;
    } else if (h.ultType === 'air_missiles') {
      // Finned air-to-ground missile with smoke plume + roaring fighter jet silhouette overhead
      const missile = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2 * scaleMult, 0.26 * scaleMult, 2.5 * scaleMult, 10),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.8 })
      );
      body.rotation.z = Math.PI;
      missile.add(body);
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.26 * scaleMult, 0.72 * scaleMult, 10),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 })
      );
      tip.position.y = -1.55 * scaleMult;
      tip.rotation.z = Math.PI;
      missile.add(tip);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.32 * scaleMult, 2.4 * scaleMult, 8),
        new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.85 })
      );
      flame.position.y = 2.4 * scaleMult;
      missile.add(flame);
      g.add(missile);

      // Swept-wing jet passing overhead
      const jetG = new THREE.Group();
      const jetMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.25 });
      const fuse = new THREE.Mesh(new THREE.ConeGeometry(0.35, 3.6, 6), jetMat);
      fuse.rotation.z = -Math.PI / 2;
      jetG.add(fuse);
      const wings = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 3.4), jetMat);
      wings.position.x = -0.35;
      jetG.add(wings);
      jetG.position.set(0, 14.5, -1);
      g.add(jetG);
      jet = jetG;
    } else if (h.ultType === 'drone_lasers') {
      // Hovering quad-rotor strike drone + vertical crimson/magenta laser beam!
      const drone = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 0.42, 1.3),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.25 })
      );
      drone.add(body);
      for (const [rx, rz] of [
        [-0.85, -0.85],
        [-0.85, 0.85],
        [0.85, -0.85],
        [0.85, 0.85],
      ]) {
        const rotor = new THREE.Mesh(
          new THREE.RingGeometry(0.18, 0.42, 12),
          new THREE.MeshBasicMaterial({ color: 0xe879f9, side: THREE.DoubleSide })
        );
        rotor.rotation.x = Math.PI / 2;
        rotor.position.set(rx, 0.24, rz);
        drone.add(rotor);
      }
      drone.position.y = 12.2;
      g.add(drone);
      ufo = drone;

      beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28 * scaleMult, 0.65 * scaleMult, 12.4, 10),
        new THREE.MeshBasicMaterial({
          color: 0xf43f5e,
          transparent: true,
          opacity: 0.8,
          blending: THREE.AdditiveBlending,
        })
      );
      beam.position.y = 6.2;
      g.add(beam);
    } else if (h.ultType === 'orbital_railgun') {
      // Supersonic glowing cyan-magenta tungsten rail rod + impact pillar
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18 * scaleMult, 0.34 * scaleMult, 11.5, 8),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9 })
      );
      g.add(rod);
      const sheath = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55 * scaleMult, 0.85 * scaleMult, 12.5, 10),
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
        })
      );
      g.add(sheath);
      beam = rod;
    } else if (h.ultType === 'drop_pods') {
      // Heavy armored reentry canister inside plasma fire cone
      const pod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65 * scaleMult, 0.92 * scaleMult, 2.2 * scaleMult, 8),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.28 })
      );
      g.add(pod);
      const plasmaCone = new THREE.Mesh(
        new THREE.ConeGeometry(1.55 * scaleMult, 3.6 * scaleMult, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xa78bfa,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        })
      );
      plasmaCone.position.y = -0.3;
      plasmaCone.rotation.x = Math.PI;
      g.add(plasmaCone);
    } else {
      // ERA 8: ALIEN INVASION SAUCER & ANNIHILATION BEAM!
      const saucer = new THREE.Group();
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2 * scaleMult, 3.1 * scaleMult, 0.68, 20),
        new THREE.MeshStandardMaterial({
          color: 0x1e1b4b,
          metalness: 0.92,
          roughness: 0.16,
          emissive: 0x701a75,
          emissiveIntensity: 0.6,
        })
      );
      saucer.add(disc);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.3 * scaleMult, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({
          color: 0x34d399,
          emissive: 0x10b981,
          emissiveIntensity: 1.8,
          roughness: 0.1,
        })
      );
      dome.position.y = 0.28;
      saucer.add(dome);
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(2.6 * scaleMult, 0.16, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
      );
      rim.rotation.x = Math.PI / 2;
      saucer.add(rim);
      saucer.position.y = 13.5;
      g.add(saucer);
      ufo = saucer;

      beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9 * scaleMult, 2.5 * scaleMult, 13.6, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x10b981,
          transparent: true,
          opacity: 0.56,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        })
      );
      beam.position.y = 6.7;
      g.add(beam);
    }

    this.group.add(g);
    return { group: g, beam, jet, ufo, ultType: h.ultType };
  }

  public update(
    hazards: SkyHazardEntity[],
    ultEffects: UltEffect[],
    cameraCenterX: number,
    worldTime: number
  ): void {
    // Toggle atmospheric canopies
    const hasLightning = ultEffects.some((u) => u.ultType === 'lightning');
    const hasAlien = ultEffects.some((u) => u.ultType === 'alien_invasion');
    this.stormCanopy.visible = hasLightning;
    if (hasLightning) {
      this.stormCanopy.position.x = Math.sin(worldTime * 0.8) * 1.5;
    }
    this.riftDisc.visible = hasAlien;
    if (hasAlien) {
      this.riftDisc.position.x = cameraCenterX;
      this.riftDisc.rotation.z = worldTime * 1.6;
      const m = this.riftDisc.material as THREE.MeshBasicMaterial;
      m.opacity = 0.55 + Math.sin(worldTime * 6) * 0.2;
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

      if (h.elapsed < h.delay) {
        vis.group.visible = false;
        continue;
      }
      vis.group.visible = true;

      const t = Math.max(0, Math.min(1, (h.elapsed - h.delay) / Math.max(0.01, h.duration)));
      const sx = h.startX * WORLD_SCALE;
      const tx = h.targetX * WORLD_SCALE;
      const tz = h.targetZ;

      if (h.ultType === 'lightning') {
        vis.group.position.set(tx, 0, tz);
        vis.group.visible = t < 0.78;
        if (t < 0.35) {
          peakFlash = 48;
          flashX = tx;
          flashColor = 0x38bdf8;
        }
      } else if (h.ultType === 'drone_lasers') {
        vis.group.position.set(tx, 0, tz);
        if (vis.ufo) {
          vis.ufo.position.y = 14 - Math.sin(Math.min(1, t * 2) * Math.PI * 0.5) * 2.2;
          vis.ufo.rotation.y = worldTime * 2.5;
        }
        if (vis.beam) {
          vis.beam.visible = t > 0.28;
          const beamMat = vis.beam.material as THREE.MeshBasicMaterial;
          beamMat.opacity = 0.35 + Math.sin(t * Math.PI) * 0.6;
        }
        if (t > 0.4 && t < 0.85) {
          peakFlash = 36;
          flashX = tx;
          flashColor = 0xf43f5e;
        }
      } else if (h.ultType === 'alien_invasion') {
        vis.group.position.set(THREE.MathUtils.lerp(sx, tx, Math.min(1, t * 1.4)), 0, tz);
        if (vis.ufo) {
          vis.ufo.rotation.y = worldTime * 1.8;
          vis.ufo.position.y = 14 - Math.sin(t * Math.PI) * 3.8;
        }
        if (vis.beam) {
          vis.beam.visible = t > 0.2;
          const bm = vis.beam.material as THREE.MeshBasicMaterial;
          bm.opacity = 0.25 + Math.sin(t * Math.PI) * 0.52;
        }
        if (t > 0.35 && t < 0.85) {
          peakFlash = 44;
          flashX = tx;
          flashColor = 0x10b981;
        }
      } else {
        // Falling diagonal projectiles: volcano meteors, firestorm pots, air missiles, orbital railgun, drop pods
        const ease = t * t;
        const curX = THREE.MathUtils.lerp(sx, tx, ease);
        const curY = THREE.MathUtils.lerp(h.startY, 0.35, ease);
        vis.group.position.set(curX, curY, tz);
        if (h.ultType === 'volcano' || h.ultType === 'firestorm') {
          vis.group.rotation.y += 0.08;
        }
        if (vis.jet) {
          vis.jet.position.set((t - 0.5) * 28, 13.5 - curY * 0.15, -1.5);
        }
        if (t > 0.82) {
          peakFlash = 42;
          flashX = tx;
          flashColor = new THREE.Color(h.color).getHex();
        }
      }
    }

    // Remove expired visuals cleanly
    for (const [id, vis] of this.visuals.entries()) {
      if (!activeIds.has(id)) {
        this.group.remove(vis.group);
        vis.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
            obj.geometry?.dispose?.();
            const mat = obj.material;
            if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
            else mat?.dispose?.();
          }
        });
        this.visuals.delete(id);
      }
    }

    if (peakFlash > 0) {
      this.flashLight.color.setHex(flashColor);
      this.flashLight.intensity = peakFlash;
      this.flashLight.position.set(flashX, 5.5, 2.5);
    } else {
      this.flashLight.intensity *= 0.78;
    }
  }

  public dispose(): void {
    for (const [, vis] of this.visuals.entries()) {
      this.group.remove(vis.group);
    }
    this.visuals.clear();
  }
}
