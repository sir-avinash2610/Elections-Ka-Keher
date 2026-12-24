import * as THREE from 'three';
import { Projectile } from '../types';

interface ProjectileEntry {
  group: THREE.Group;
  type: Projectile['type'];
  trailMesh?: THREE.Line;
  trailGeo?: THREE.BufferGeometry;
  spinSpeed: number;
  wobblePhase: number;
}

const WORLD_SCALE = 0.04;
const MAX_TRAIL_POINTS = 10;

export class Projectile3DManager {
  private readonly parent: THREE.Group;
  private entries = new Map<number, ProjectileEntry>();

  // Shared geometries & materials for pooling / zero-leak rendering
  private readonly spearShaftGeo = new THREE.CylinderGeometry(0.032, 0.038, 1.05, 6);
  private readonly spearTipGeo = new THREE.ConeGeometry(0.085, 0.28, 6);
  private readonly potBodyGeo = new THREE.SphereGeometry(0.24, 10, 8);
  private readonly potRimGeo = new THREE.TorusGeometry(0.14, 0.04, 6, 12);
  private readonly potEmberGeo = new THREE.OctahedronGeometry(0.14, 0);
  private readonly flyerGeo = new THREE.BoxGeometry(0.42, 0.025, 0.28);
  private readonly sonicRingGeo = new THREE.TorusGeometry(0.32, 0.055, 8, 20);
  private readonly beamCoreGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.15, 8);
  private readonly beamGlowGeo = new THREE.CylinderGeometry(0.13, 0.13, 1.25, 8);

  private readonly woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  private readonly steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.82, roughness: 0.22 });
  private readonly clayMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.82 });
  private readonly emberMat = new THREE.MeshBasicMaterial({
    color: 0xfb923c,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private readonly whiteCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  private matCache = new Map<string, THREE.Material>();

  constructor(parent: THREE.Group) {
    this.parent = parent;
    this.spearShaftGeo.rotateZ(Math.PI / 2);
    this.spearTipGeo.rotateZ(-Math.PI / 2);
    this.beamCoreGeo.rotateZ(Math.PI / 2);
    this.beamGlowGeo.rotateZ(Math.PI / 2);
  }

  private getColorMat(key: string, hex: string, additive: boolean): THREE.Material {
    const cacheKey = `${key}:${hex}:${additive ? 1 : 0}`;
    let m = this.matCache.get(cacheKey);
    if (!m) {
      if (additive) {
        m = new THREE.MeshBasicMaterial({
          color: new THREE.Color(hex),
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
      } else {
        m = new THREE.MeshStandardMaterial({
          color: new THREE.Color(hex),
          roughness: 0.55,
          metalness: 0.1,
          side: THREE.DoubleSide,
        });
      }
      this.matCache.set(cacheKey, m);
    }
    return m;
  }

  private buildMesh(p: Projectile): ProjectileEntry {
    const group = new THREE.Group();
    let spinSpeed = 0;
    const wobblePhase = Math.random() * Math.PI * 2;

    if (p.type === 'boulder' || p.type === 'firework' || p.type === 'tea' || p.type === 'shell') {
      // Spinning terracotta clay fire-pot with ember crown
      const body = new THREE.Mesh(this.potBodyGeo, p.type === 'shell' ? this.steelMat : this.clayMat);
      body.scale.set(1.0, 0.9, 1.0);
      group.add(body);
      const rim = new THREE.Mesh(this.potRimGeo, this.getColorMat('rim', p.color, false));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.2;
      group.add(rim);
      const ember = new THREE.Mesh(this.potEmberGeo, this.emberMat);
      ember.position.y = 0.26;
      group.add(ember);
      spinSpeed = 10.5;
    } else if (p.type === 'flyer') {
      // Fluttering paper flyer sheet
      const sheet = new THREE.Mesh(this.flyerGeo, this.getColorMat('flyer', '#fef9c3', false));
      group.add(sheet);
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.032, 0.09),
        this.getColorMat('stripe', p.color, false)
      );
      group.add(stripe);
      spinSpeed = 4.2;
    } else if (p.type === 'sonic') {
      // Expanding translucent sonic wave ring
      const ring = new THREE.Mesh(this.sonicRingGeo, this.getColorMat('sonic', p.color, true));
      ring.rotation.y = Math.PI / 2;
      group.add(ring);
    } else if (
      p.type === 'laser' ||
      p.type === 'plasma' ||
      p.type === 'antimatter' ||
      p.type === 'flash'
    ) {
      // Additive glowing beam core + outer plasma sheath
      const glow = new THREE.Mesh(this.beamGlowGeo, this.getColorMat('glow', p.color, true));
      const core = new THREE.Mesh(this.beamCoreGeo, this.whiteCoreMat);
      group.add(glow);
      group.add(core);
      if (p.type === 'antimatter' || p.type === 'plasma') {
        const ring = new THREE.Mesh(this.potRimGeo, this.getColorMat('plasmaRing', p.color, true));
        ring.rotation.y = Math.PI / 2;
        ring.scale.setScalar(1.3);
        group.add(ring);
      }
    } else {
      // Velocity-oriented spear / arrow / scroll dart
      const shaft = new THREE.Mesh(this.spearShaftGeo, this.woodMat);
      const isHeroArrow = p.type === 'arrow';
      const tipMat = isHeroArrow
        ? this.getColorMat('arrowTip', '#fde047', true)
        : p.type === 'scroll'
          ? this.getColorMat('tip', p.color, false)
          : this.steelMat;
      const tip = new THREE.Mesh(this.spearTipGeo, tipMat);
      tip.position.x = isHeroArrow ? 0.6 : 0.56;
      if (isHeroArrow) tip.scale.set(1.25, 0.9, 0.9);
      const fletch = new THREE.Mesh(
        new THREE.BoxGeometry(isHeroArrow ? 0.28 : 0.22, isHeroArrow ? 0.16 : 0.14, 0.03),
        this.getColorMat('fletch', isHeroArrow ? '#f59e0b' : p.color, false)
      );
      fletch.position.x = -0.44;
      group.add(shaft, tip, fletch);
    }

    // Motion trail ribbon line
    const trailPositions = new Float32Array(MAX_TRAIL_POINTS * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    const trailMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(p.color),
      transparent: true,
      opacity: p.type === 'laser' || p.type === 'plasma' || p.type === 'antimatter' ? 0.85 : 0.45,
      blending: THREE.AdditiveBlending,
    });
    const trailMesh = new THREE.Line(trailGeo, trailMat);
    trailMesh.frustumCulled = false;

    this.parent.add(group);
    this.parent.add(trailMesh);

    return { group, type: p.type, trailMesh, trailGeo, spinSpeed, wobblePhase };
  }

  public sync(projectiles: Projectile[], groundY: number, timeSec: number): void {
    const aliveIds = new Set<number>();

    for (const p of projectiles) {
      aliveIds.add(p.id);
      let entry = this.entries.get(p.id);
      if (!entry) {
        entry = this.buildMesh(p);
        this.entries.set(p.id, entry);
      }

      const wx = p.x * WORLD_SCALE;
      const wy = Math.max(0.28, (groundY - p.y) * WORLD_SCALE);
      const wz = 0.2;
      entry.group.position.set(wx, wy, wz);

      if (p.type === 'boulder' || p.type === 'firework' || p.type === 'tea' || p.type === 'shell') {
        entry.group.rotation.z += entry.spinSpeed * 0.03 * (p.vx >= 0 ? -1 : 1);
        entry.group.rotation.x = Math.sin(timeSec * 12 + entry.wobblePhase) * 0.35;
      } else if (p.type === 'flyer') {
        entry.group.rotation.z = Math.sin(timeSec * 16 + entry.wobblePhase) * 0.65;
        entry.group.rotation.x = Math.cos(timeSec * 12 + entry.wobblePhase) * 0.48;
      } else if (p.type === 'sonic') {
        const pulse = 0.8 + Math.max(0, 1.5 - p.life) * 0.9;
        entry.group.scale.setScalar(Math.min(2.4, pulse));
        entry.group.rotation.z = Math.atan2(-p.vy, p.vx);
      } else {
        // Align along velocity vector (canvas-down vy inverted for 3D Y-up)
        entry.group.rotation.z = Math.atan2(-p.vy, p.vx);
      }

      // Update motion trail
      if (entry.trailGeo && entry.trailMesh) {
        const attr = entry.trailGeo.getAttribute('position') as THREE.BufferAttribute;
        const pts = p.trail;
        for (let i = 0; i < MAX_TRAIL_POINTS; i++) {
          const src = pts.length > 0 ? pts[Math.max(0, pts.length - 1 - i)] : { x: p.x, y: p.y };
          attr.setXYZ(i, src.x * WORLD_SCALE, Math.max(0.28, (groundY - src.y) * WORLD_SCALE), wz);
        }
        attr.needsUpdate = true;
      }
    }

    // Remove & clean up expired projectiles
    for (const [id, entry] of this.entries.entries()) {
      if (!aliveIds.has(id)) {
        this.parent.remove(entry.group);
        if (entry.trailMesh) {
          this.parent.remove(entry.trailMesh);
          (entry.trailMesh.material as THREE.Material).dispose();
        }
        if (entry.trailGeo) {
          entry.trailGeo.dispose();
        }
        this.entries.delete(id);
      }
    }
  }

  public dispose(): void {
    for (const entry of this.entries.values()) {
      this.parent.remove(entry.group);
      if (entry.trailMesh) {
        this.parent.remove(entry.trailMesh);
        (entry.trailMesh.material as THREE.Material).dispose();
      }
      if (entry.trailGeo) entry.trailGeo.dispose();
    }
    this.entries.clear();

    this.spearShaftGeo.dispose();
    this.spearTipGeo.dispose();
    this.potBodyGeo.dispose();
    this.potRimGeo.dispose();
    this.potEmberGeo.dispose();
    this.flyerGeo.dispose();
    this.sonicRingGeo.dispose();
    this.beamCoreGeo.dispose();
    this.beamGlowGeo.dispose();
    this.woodMat.dispose();
    this.steelMat.dispose();
    this.clayMat.dispose();
    this.emberMat.dispose();
    this.whiteCoreMat.dispose();
    for (const m of this.matCache.values()) m.dispose();
    this.matCache.clear();
  }
}
