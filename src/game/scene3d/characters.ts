import * as THREE from 'three';
import { CharacterId, HeroMode, TroopPaletteDef, UnitEntity } from '../types';
import { ProceduralTexturePack } from './textures';

export interface WheelRef {
  hub: THREE.Group;
  radius: number;
}

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  head?: THREE.Group;
  leftArm?: THREE.Group;
  rightArm?: THREE.Group;
  leftLeg?: THREE.Group;
  rightLeg?: THREE.Group;
  wheels: WheelRef[];
  animalLegs: THREE.Object3D[];
  cape?: THREE.Object3D;
  muffler?: THREE.Object3D;
  muzzle?: THREE.Mesh;
  turret?: THREE.Object3D;
  trunk?: THREE.Object3D;
  auraRing?: THREE.Mesh;
  hpBarGroup: THREE.Group;
  heroTimerFill?: THREE.Mesh;
  buffGlow?: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  shadow: THREE.Mesh;
  flashMaterials: THREE.MeshStandardMaterial[];
  baseEmissive: number[];
  kind: 'humanoid' | 'elephant' | 'vehicle' | 'mech' | 'hover';
  runStyle: 'sprint' | 'march' | 'stomp' | 'wheel' | 'hover';
  attackStyle: 'smash' | 'cleave' | 'jab' | 'bow' | 'sling' | 'rifle' | 'cannon';
  baseScale: number;
  heroMode?: HeroMode;
  starLevel: number;
}

function makeMat(
  color: number,
  roughness = 0.65,
  metalness = 0.1,
  emissive = 0x000000,
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity });
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

function createWheelAssembly(
  parent: THREE.Object3D,
  radius: number,
  width: number,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  x: number,
  y: number,
  z: number,
  segments = 14
): WheelRef {
  // Hub rotates cleanly around local Z so wheels roll forward/back in the XY plane like real life!
  const hub = new THREE.Group();
  hub.position.set(x, y, z);
  parent.add(hub);

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, segments), tireMat);
  tire.rotation.x = Math.PI / 2;
  tire.castShadow = true;
  hub.add(tire);

  // Outer rim ring on both sides
  const rimRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.68, radius * 0.09, 6, segments),
    rimMat
  );
  rimRing.position.z = width * 0.51;
  hub.add(rimRing);
  const rimRingBack = rimRing.clone();
  rimRingBack.position.z = -width * 0.51;
  hub.add(rimRingBack);

  // Center hubcap
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, width + 0.05, 8),
    rimMat
  );
  cap.rotation.x = Math.PI / 2;
  hub.add(cap);

  // Visible cross spokes so circular rolling motion is crystal clear!
  const spokeThick = Math.max(0.035, radius * 0.14);
  const spokeGeo = new THREE.BoxGeometry(radius * 1.48, spokeThick, width + 0.035);
  const s1 = new THREE.Mesh(spokeGeo, rimMat);
  const s2 = new THREE.Mesh(spokeGeo, rimMat);
  s2.rotation.z = Math.PI / 2;
  hub.add(s1, s2);

  // 4 small tread notches along tire circumference for extra rolling readability
  const treadGeo = new THREE.BoxGeometry(radius * 0.24, radius * 0.12, width + 0.02);
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const tr = new THREE.Mesh(treadGeo, rimMat);
    tr.position.set(Math.cos(ang) * radius * 0.94, Math.sin(ang) * radius * 0.94, 0);
    tr.rotation.z = ang + Math.PI / 2;
    hub.add(tr);
  }

  return { hub, radius };
}

function createHpBarAndShadow(
  root: THREE.Group,
  textures: ProceduralTexturePack,
  height: number,
  shadowRadius: number,
  isBig: boolean,
  isHeroOrBoss: boolean
): { hpBarGroup: THREE.Group; hpBarFill: THREE.Mesh; shadow: THREE.Mesh } {
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(shadowRadius * 2.2, shadowRadius * 1.4),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const barW = isHeroOrBoss ? 1.85 : isBig ? 1.48 : 1.15;
  const barH = isHeroOrBoss ? 0.25 : isBig ? 0.2 : 0.15;
  const pad = 0.08;

  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, height, 0);
  root.add(hpBarGroup);

  const border = new THREE.Mesh(
    new THREE.PlaneGeometry(barW + 0.08, barH + 0.08),
    new THREE.MeshBasicMaterial({
      color: isHeroOrBoss ? 0xfbbf24 : 0x09090b,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.92,
    })
  );
  border.renderOrder = 24;
  hpBarGroup.add(border);

  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(barW, barH),
    new THREE.MeshBasicMaterial({
      color: 0x09090b,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.95,
    })
  );
  bg.position.z = 0.005;
  bg.renderOrder = 25;
  hpBarGroup.add(bg);

  const innerW = barW - pad;
  const fillGeo = new THREE.PlaneGeometry(innerW, barH - 0.05);
  fillGeo.translate(innerW / 2, 0, 0);
  const hpBarFill = new THREE.Mesh(
    fillGeo,
    new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 1,
    })
  );
  hpBarFill.position.set(-innerW / 2, 0, 0.012);
  hpBarFill.renderOrder = 26;
  hpBarGroup.add(hpBarFill);

  return { hpBarGroup, hpBarFill, shadow };
}

function addStarAura(root: THREE.Group, starLevel: number, radius: number, headY: number): void {
  if (starLevel < 2) return;
  const goldCol = starLevel >= 3 ? 0xfbbf24 : 0xfde047;
  const ringMat = new THREE.MeshBasicMaterial({
    color: goldCol,
    transparent: true,
    opacity: starLevel >= 3 ? 0.85 : 0.55,
    side: THREE.DoubleSide,
  });
  const footRing = new THREE.Mesh(new THREE.RingGeometry(radius * 0.72, radius * 0.92, 20), ringMat);
  footRing.rotation.x = -Math.PI / 2;
  footRing.position.y = 0.06;
  root.add(footRing);

  if (starLevel >= 3) {
    const crown = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.055, 8, 16),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.5,
        metalness: 0.9,
        roughness: 0.2,
      })
    );
    crown.rotation.x = Math.PI / 2;
    crown.position.y = headY + 0.35;
    root.add(crown);
  }
}

export function buildUnitRig(
  unit: UnitEntity,
  textures: ProceduralTexturePack,
  palette?: TroopPaletteDef
): CharacterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const isLeft = unit.side === 'left';
  const dir = isLeft ? 1 : -1;
  const usePalette = isLeft && !unit.isSpecial && !unit.isBoss && palette;
  const primaryHex = unit.isBoss
    ? unit.bossType === 'rath'
      ? 0xb91c1c
      : 0x334155
    : unit.isHero
      ? unit.heroId === 'modi'
        ? 0xf97316
        : 0x0d9488
      : unit.isSpecial
        ? 0x0284c7
        : usePalette
          ? palette.primary
          : isLeft
            ? 0xf97316
            : 0x0d9488;
  const secondaryHex = unit.isBoss
    ? 0xfef08a
    : unit.isSpecial
      ? 0xe0f2fe
      : usePalette
        ? palette.secondary
        : isLeft
          ? 0xfef3c7
          : 0xe2e8f0;
  const accentHex = unit.isBoss
    ? unit.bossType === 'rath'
      ? 0xfbbf24
      : 0xe879f9
    : unit.isSpecial
      ? 0x38bdf8
      : usePalette
        ? palette.accent
        : isLeft
          ? 0xfbbf24
          : 0x2dd4bf;
  const darkHex = unit.isSpecial
    ? 0x1e3a8a
    : usePalette
      ? palette.dark
      : isLeft
        ? 0x7c2d12
        : 0x115e59;

  const flashMaterials: THREE.MeshStandardMaterial[] = [];
  const trackMat = (m: THREE.MeshStandardMaterial) => {
    flashMaterials.push(m);
    return m;
  };

  const pMat = trackMat(makeMat(primaryHex, 0.62, unit.age >= 5 ? 0.52 : 0.08));
  const sMat = trackMat(makeMat(secondaryHex, 0.72, 0.05));
  const aMat = trackMat(makeMat(accentHex, 0.35, unit.age >= 4 ? 0.65 : 0.25));
  const dMat = trackMat(makeMat(darkHex, 0.75, 0.12));
  const skinMat = trackMat(makeMat(unit.age >= 6 && !unit.isSpecial ? 0x94a3b8 : 0xc68642, 0.78));
  const metalMat = trackMat(makeMat(0x475569, 0.32, 0.78));
  const goldMat = trackMat(makeMat(0xfbbf24, 0.24, 0.86));
  const glowMat = trackMat(makeMat(accentHex, 0.2, 0.3, accentHex, 1.4));

  const style = unit.def.style;
  const wheels: WheelRef[] = [];
  const animalLegs: THREE.Object3D[] = [];
  let head: THREE.Group | undefined;
  let leftArm: THREE.Group | undefined;
  let rightArm: THREE.Group | undefined;
  let leftLeg: THREE.Group | undefined;
  let rightLeg: THREE.Group | undefined;
  let cape: THREE.Object3D | undefined;
  let muffler: THREE.Object3D | undefined;
  let muzzle: THREE.Mesh | undefined;
  let turret: THREE.Object3D | undefined;
  let trunk: THREE.Object3D | undefined;

  let kind: CharacterRig['kind'] = 'humanoid';
  let runStyle: CharacterRig['runStyle'] = unit.def.class === 'melee' ? 'sprint' : 'march';
  let attackStyle: CharacterRig['attackStyle'] =
    unit.def.class === 'ranged' || unit.isSpecial ? 'rifle' : 'cleave';

  if (style === 'rath') {
    // Mini-Boss 1: Giant Armored Rath Chariot Fortress
    kind = 'vehicle';
    runStyle = 'wheel';
    attackStyle = 'smash';
    addPart(body, new THREE.BoxGeometry(2.6, 0.95, 1.48), dMat, 0, 0.92, 0);
    addPart(body, new THREE.BoxGeometry(2.75, 0.2, 1.62), goldMat, 0, 1.42, 0);
    // Heavy sloped front ramming shield
    const ramShield = addPart(body, new THREE.BoxGeometry(0.42, 1.35, 1.56), metalMat, dir * 1.38, 1.0, 0);
    ramShield.rotation.z = -dir * 0.28;
    // Ornate crimson chariot canopy + golden shikhara dome
    for (const [px, pz] of [
      [-0.85, 0.56],
      [-0.85, -0.56],
      [0.65, 0.56],
      [0.65, -0.56],
    ]) {
      addPart(body, new THREE.CylinderGeometry(0.08, 0.09, 1.25, 8), goldMat, px, 2.02, pz);
    }
    addPart(body, new THREE.BoxGeometry(2.05, 0.24, 1.38), pMat, -dir * 0.1, 2.62, 0);
    const dome = addPart(body, new THREE.ConeGeometry(0.95, 1.3, 8), goldMat, -dir * 0.1, 3.35, 0);
    void dome;
    addPart(body, new THREE.SphereGeometry(0.28, 10, 8), glowMat, -dir * 0.1, 4.08, 0);
    // Marigold election garland draped across the front of the Rath!
    const marigoldMat = makeMat(0xf97316, 0.75, 0.05);
    const yellowMat = makeMat(0xfacc15, 0.75, 0.05);
    for (let i = -3; i <= 3; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), i % 2 === 0 ? marigoldMat : yellowMat);
      m.position.set(dir * 1.48, 1.56 - Math.abs(i) * 0.08, i * 0.22);
      body.add(m);
    }
    // Huge iron-rimmed rolling spoked wheels
    const rathTire = makeMat(0x27272a, 0.75, 0.45);
    for (const [wx, wz] of [
      [-0.82, 0.86],
      [-0.82, -0.86],
      [0.72, 0.86],
      [0.72, -0.86],
    ]) {
      wheels.push(createWheelAssembly(body, 0.56, 0.22, rathTire, goldMat, wx, 0.56, wz, 16));
    }
    turret = ramShield;
  } else if (style === 'media_mech') {
    // Mini-Boss 2: Tall Media Broadcast Mech Walker with LIVE BREAKING NEWS screen!
    kind = 'mech';
    runStyle = 'stomp';
    attackStyle = 'cannon';
    // Towering steel chassis
    addPart(body, new THREE.BoxGeometry(1.45, 1.65, 1.15), pMat, 0, 2.05, 0);
    // Side & front "BREAKING NEWS" TV screens
    const tvMat = new THREE.MeshBasicMaterial({ map: textures.breakingNews });
    const frontTv = addPart(body, new THREE.BoxGeometry(0.12, 1.05, 1.24), tvMat, dir * 0.76, 2.12, 0);
    void frontTv;
    const sideTv = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.88), tvMat);
    sideTv.position.set(0, 2.12, 0.6);
    body.add(sideTv);
    const sideTvBack = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.88), tvMat);
    sideTvBack.position.set(0, 2.12, -0.6);
    sideTvBack.rotation.y = Math.PI;
    body.add(sideTvBack);
    // Broadcast satellite dish head + red antenna mast
    head = new THREE.Group();
    head.position.set(0, 3.05, 0);
    const dish = addPart(head, new THREE.CylinderGeometry(0.75, 0.16, 0.34, 14), sMat, dir * 0.18, 0.15, 0);
    dish.rotation.z = -dir * 1.1;
    addPart(head, new THREE.CylinderGeometry(0.05, 0.08, 1.25, 8), metalMat, -dir * 0.25, 0.65, 0);
    addPart(head, new THREE.SphereGeometry(0.18, 8, 8), makeMat(0xf43f5e, 0.2, 0.3, 0xf43f5e, 2.6), -dir * 0.25, 1.32, 0);
    body.add(head);
    // Giant sonic cannon arms
    rightArm = new THREE.Group();
    rightArm.position.set(0, 2.32, 0.85);
    addPart(rightArm, new THREE.CylinderGeometry(0.32, 0.16, 1.15, 12), metalMat, dir * 0.55, -0.08, 0).rotation.z =
      -dir * Math.PI / 2;
    addPart(rightArm, new THREE.TorusGeometry(0.28, 0.06, 8, 14), glowMat, dir * 1.12, -0.08, 0).rotation.y = Math.PI / 2;
    body.add(rightArm);
    leftArm = new THREE.Group();
    leftArm.position.set(0, 2.32, -0.85);
    addPart(leftArm, new THREE.CylinderGeometry(0.26, 0.14, 0.98, 10), metalMat, dir * 0.45, -0.1, 0).rotation.z =
      -dir * Math.PI / 2;
    body.add(leftArm);
    // Hydraulic walker legs
    leftLeg = new THREE.Group();
    leftLeg.position.set(0, 1.32, -0.44);
    addPart(leftLeg, new THREE.BoxGeometry(0.42, 1.28, 0.38), metalMat, 0, -0.64, 0);
    body.add(leftLeg);
    rightLeg = new THREE.Group();
    rightLeg.position.set(0, 1.32, 0.44);
    addPart(rightLeg, new THREE.BoxGeometry(0.42, 1.28, 0.38), metalMat, 0, -0.64, 0);
    body.add(rightLeg);
  } else if (style === 'elephant') {
    kind = 'elephant';
    runStyle = 'stomp';
    attackStyle = 'smash';
    const eMat = trackMat(makeMat(0x64748b, 0.86));
    addPart(body, new THREE.BoxGeometry(1.75, 1.1, 1.12), eMat, 0, 1.08, 0);
    // Legs
    for (const [lx, lz] of [
      [-0.58, -0.38],
      [-0.58, 0.38],
      [0.58, -0.38],
      [0.58, 0.38],
    ]) {
      const leg = addPart(body, new THREE.CylinderGeometry(0.18, 0.2, 0.78, 8), eMat, lx, 0.39, lz);
      animalLegs.push(leg);
    }
    // Head + Ears + Tusks
    head = new THREE.Group();
    head.position.set(dir * 0.95, 1.32, 0);
    body.add(head);
    addPart(head, new THREE.BoxGeometry(0.68, 0.68, 0.72), eMat, 0, 0, 0);
    addPart(head, new THREE.BoxGeometry(0.12, 0.56, 0.42), eMat, -dir * 0.14, 0.04, 0.46);
    addPart(head, new THREE.BoxGeometry(0.12, 0.56, 0.42), eMat, -dir * 0.14, 0.04, -0.46);
    // Ivory tusks
    const tL = addPart(head, new THREE.ConeGeometry(0.08, 0.62, 6), sMat, dir * 0.42, -0.22, 0.22);
    tL.rotation.z = -dir * 1.15;
    const tR = addPart(head, new THREE.ConeGeometry(0.08, 0.62, 6), sMat, dir * 0.42, -0.22, -0.22);
    tR.rotation.z = -dir * 1.15;
    // Trunk pivot
    const tr = new THREE.Group();
    tr.position.set(dir * 0.35, -0.08, 0);
    addPart(tr, new THREE.CylinderGeometry(0.1, 0.14, 0.78, 8), eMat, dir * 0.1, -0.35, 0);
    head.add(tr);
    trunk = tr;
    // Ornate Royal Howdah Blanket & Seat
    addPart(body, new THREE.BoxGeometry(1.15, 0.22, 1.2), pMat, 0, 1.65, 0);
    addPart(body, new THREE.BoxGeometry(0.75, 0.52, 0.78), goldMat, -dir * 0.05, 1.98, 0);
  } else if (
    style === 'chariot' ||
    style === 'wagon' ||
    style === 'carriage' ||
    style === 'ram' ||
    style === 'cannon'
  ) {
    kind = 'vehicle';
    runStyle = 'wheel';
    attackStyle = style === 'cannon' ? 'cannon' : 'smash';
    const woodMat = trackMat(makeMat(0x78350f, 0.86));
    addPart(body, new THREE.BoxGeometry(1.85, 0.68, 1.05), style === 'ram' ? woodMat : pMat, 0, 0.75, 0);
    if (style === 'ram') {
      // Slanted timber siege roof
      const roof = addPart(body, new THREE.BoxGeometry(2.05, 0.18, 1.28), woodMat, 0, 1.38, 0);
      void roof;
      // Swinging iron-tipped battering log
      turret = addPart(body, new THREE.CylinderGeometry(0.14, 0.16, 2.25, 8), metalMat, dir * 0.25, 0.92, 0);
      turret.rotation.z = Math.PI / 2;
    } else if (style === 'cannon') {
      turret = addPart(body, new THREE.CylinderGeometry(0.16, 0.24, 1.25, 10), metalMat, dir * 0.45, 1.38, 0);
      turret.rotation.z = -dir * 1.15;
    } else {
      // Hooded wagon / royal chariot railing
      addPart(body, new THREE.BoxGeometry(1.45, 0.62, 0.98), sMat, -dir * 0.1, 1.35, 0);
      addPart(body, new THREE.BoxGeometry(1.55, 0.16, 1.08), aMat, -dir * 0.1, 1.72, 0);
    }
    // 4 spoked rolling wheels
    for (const [wx, wz] of [
      [-0.65, 0.58],
      [-0.65, -0.58],
      [0.65, 0.58],
      [0.65, -0.58],
    ]) {
      wheels.push(createWheelAssembly(body, 0.38, 0.14, woodMat, goldMat, wx, 0.38, wz, 14));
    }
  } else if (
    style === 'scooter' ||
    style === 'van' ||
    style === 'truck' ||
    style === 'djtruck' ||
    style === 'satvan' ||
    style === 'broadcast'
  ) {
    kind = 'vehicle';
    runStyle = 'wheel';
    attackStyle = style === 'scooter' || style === 'djtruck' || style === 'satvan' ? 'cannon' : 'smash';
    if (style === 'scooter') {
      addPart(body, new THREE.BoxGeometry(1.2, 0.42, 0.58), pMat, 0, 0.52, 0);
      addPart(body, new THREE.BoxGeometry(0.28, 0.72, 0.44), aMat, dir * 0.42, 0.85, 0);
      turret = addPart(body, new THREE.CylinderGeometry(0.13, 0.17, 0.75, 8), metalMat, -dir * 0.12, 1.08, 0);
      turret.rotation.z = -dir * 0.9;
      for (const wx of [-0.42, 0.42]) {
        wheels.push(createWheelAssembly(body, 0.26, 0.14, makeMat(0x18181b, 0.9), goldMat, wx, 0.26, 0, 12));
      }
    } else {
      // Campaign Van / Rally Truck / DJ Artillery / Broadcast Satellite Van
      addPart(body, new THREE.BoxGeometry(2.15, 0.95, 1.15), pMat, 0, 0.88, 0);
      addPart(body, new THREE.BoxGeometry(0.72, 0.62, 1.06), makeMat(0xbae6fd, 0.18, 0.7), dir * 0.78, 1.05, 0);
      addPart(body, new THREE.BoxGeometry(2.2, 0.18, 1.2), aMat, 0, 1.42, 0);
      // Glowing Rally Stripe
      addPart(body, new THREE.BoxGeometry(2.18, 0.16, 1.18), glowMat, 0, 0.68, 0);
      if (style === 'djtruck') {
        const spk = addPart(body, new THREE.BoxGeometry(0.85, 0.72, 0.85), metalMat, -dir * 0.25, 1.85, 0);
        addPart(spk, new THREE.CylinderGeometry(0.22, 0.22, 0.9, 10), glowMat, 0, 0.05, 0).rotation.z = Math.PI / 2;
        turret = spk;
      } else if (style === 'satvan' || style === 'broadcast') {
        const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.14, 0.28, 12), sMat);
        dish.position.set(-dir * 0.2, 1.88, 0);
        dish.rotation.z = -dir * 0.6;
        body.add(dish);
        turret = dish;
      }
      const tireMat = makeMat(0x18181b, 0.92);
      const rimMat = makeMat(0xe2e8f0, 0.3, 0.75);
      for (const [wx, wz] of [
        [-0.7, 0.62],
        [-0.7, -0.62],
        [0.7, 0.62],
        [0.7, -0.62],
      ]) {
        wheels.push(createWheelAssembly(body, 0.34, 0.18, tireMat, rimMat, wx, 0.34, wz, 14));
      }
    }
  } else if (style === 'bulletmech' || style === 'metromech' || style === 'railwalker' || style === 'titan') {
    kind = 'mech';
    runStyle = 'stomp';
    attackStyle = style === 'railwalker' ? 'cannon' : 'smash';
    // Armored bipedal mech torso
    addPart(body, new THREE.BoxGeometry(1.15, 1.25, 0.95), pMat, 0, 1.75, 0);
    // Glowing chest reactor core
    addPart(body, new THREE.SphereGeometry(0.26, 12, 10), glowMat, dir * 0.56, 1.78, 0);
    // Shoulder pauldrons
    addPart(body, new THREE.BoxGeometry(0.56, 0.52, 1.32), aMat, 0, 2.28, 0);
    // Head visor
    head = new THREE.Group();
    head.position.set(dir * 0.1, 2.55, 0);
    addPart(head, new THREE.BoxGeometry(0.55, 0.42, 0.52), metalMat, 0, 0, 0);
    addPart(head, new THREE.BoxGeometry(0.14, 0.16, 0.46), glowMat, dir * 0.25, 0.04, 0);
    body.add(head);
    // Articulated Heavy Arms / Railgun
    rightArm = new THREE.Group();
    rightArm.position.set(dir * 0.15, 1.98, 0.68);
    addPart(rightArm, new THREE.BoxGeometry(0.95, 0.28, 0.28), metalMat, dir * 0.45, -0.1, 0);
    addPart(rightArm, new THREE.CylinderGeometry(0.12, 0.14, 0.9, 8), glowMat, dir * 0.85, -0.1, 0).rotation.z =
      Math.PI / 2;
    body.add(rightArm);

    leftArm = new THREE.Group();
    leftArm.position.set(dir * 0.15, 1.98, -0.68);
    addPart(leftArm, new THREE.BoxGeometry(0.88, 0.3, 0.3), metalMat, dir * 0.38, -0.15, 0);
    body.add(leftArm);

    // Legs
    leftLeg = new THREE.Group();
    leftLeg.position.set(0, 1.12, -0.34);
    addPart(leftLeg, new THREE.BoxGeometry(0.36, 1.08, 0.32), metalMat, 0, -0.54, 0);
    body.add(leftLeg);

    rightLeg = new THREE.Group();
    rightLeg.position.set(0, 1.12, 0.34);
    addPart(rightLeg, new THREE.BoxGeometry(0.36, 1.08, 0.32), metalMat, 0, -0.54, 0);
    body.add(rightLeg);
  } else if (style === 'hovertank' || style === 'orbital' || style === 'dreadnought') {
    kind = 'hover';
    runStyle = 'hover';
    attackStyle = 'cannon';
    // Sleek levitating hull
    const hullW = style === 'dreadnought' ? 2.4 : 1.9;
    addPart(body, new THREE.BoxGeometry(hullW, 0.68, 1.25), pMat, 0, 1.15, 0);
    addPart(body, new THREE.BoxGeometry(hullW * 0.72, 0.38, 1.02), aMat, -dir * 0.15, 1.62, 0);
    // Glowing thruster ring underneath
    const hoverRing = new THREE.Mesh(new THREE.TorusGeometry(hullW * 0.42, 0.08, 8, 20), glowMat);
    hoverRing.rotation.x = Math.PI / 2;
    hoverRing.position.set(0, 0.68, 0);
    body.add(hoverRing);
    // Turret barrel
    turret = new THREE.Group();
    turret.position.set(0, 1.72, 0);
    addPart(turret, new THREE.CylinderGeometry(0.11, 0.16, 1.55, 8), glowMat, dir * 0.78, 0, 0).rotation.z =
      Math.PI / 2;
    body.add(turret);
  } else {
    // DETAILED ARTICULATED HUMANOID (All melee, ranged, and special Kejriwal!)
    kind = 'humanoid';
    const isMelee = unit.def.class === 'melee';
    runStyle = unit.isSpecial ? 'sprint' : isMelee ? 'sprint' : unit.def.class === 'heavy' ? 'stomp' : 'march';
    if (unit.isHero && unit.heroMode === 'archery') attackStyle = 'bow';
    else if (style === 'club' || style === 'lathi' || style === 'guard' || style === 'anchor') attackStyle = 'smash';
    else if (style === 'spear' || style === 'pikeman') attackStyle = 'jab';
    else if (style === 'archer') attackStyle = 'bow';
    else if (style === 'slinger' || style === 'brewer' || style === 'spice' || style === 'chaiwala') attackStyle = 'sling';
    else if (isMelee || unit.def.class === 'heavy') attackStyle = 'cleave';
    else attackStyle = 'rifle';

    // Legs (with sandals/boots)
    leftLeg = new THREE.Group();
    leftLeg.position.set(0, 0.72, -0.15);
    addPart(leftLeg, new THREE.BoxGeometry(0.22, 0.58, 0.2), unit.age <= 2 ? sMat : dMat, 0, -0.29, 0);
    addPart(leftLeg, new THREE.BoxGeometry(0.28, 0.14, 0.22), makeMat(0x27272a), dir * 0.04, -0.62, 0);
    body.add(leftLeg);

    rightLeg = new THREE.Group();
    rightLeg.position.set(0, 0.72, 0.15);
    addPart(rightLeg, new THREE.BoxGeometry(0.22, 0.58, 0.2), unit.age <= 2 ? sMat : dMat, 0, -0.29, 0);
    addPart(rightLeg, new THREE.BoxGeometry(0.28, 0.14, 0.22), makeMat(0x27272a), dir * 0.04, -0.62, 0);
    body.add(rightLeg);

    // Torso (Garment layered with vest/sash/armor)
    const torsoW = unit.def.class === 'heavy' ? 0.54 : 0.44;
    const torsoD = unit.def.class === 'heavy' ? 0.68 : 0.54;
    addPart(body, new THREE.BoxGeometry(torsoW, 0.78, torsoD), unit.isSpecial ? makeMat(0x0369a1) : pMat, 0, 1.12, 0);
    // Era-specific dressing detail
    if (unit.age <= 2 && !unit.isSpecial) {
      // Diagonal draped cloth sash
      const sash = addPart(body, new THREE.BoxGeometry(torsoW + 0.04, 0.12, torsoD + 0.06), aMat, 0, 1.15, 0);
      sash.rotation.x = 0.55;
    } else if (unit.age >= 3 && unit.age <= 4 && !unit.isSpecial) {
      // Tailored kurta + Nehru waistcoat / blazer trim
      addPart(body, new THREE.BoxGeometry(torsoW + 0.05, 0.52, torsoD + 0.04), dMat, 0, 1.24, 0);
      addPart(body, new THREE.BoxGeometry(0.08, 0.5, 0.12), sMat, dir * (torsoW / 2 + 0.03), 1.22, 0);
    } else if (unit.age >= 5) {
      // Chest armor plate + glowing core strip
      addPart(body, new THREE.BoxGeometry(torsoW + 0.08, 0.46, torsoD + 0.12), metalMat, 0, 1.28, 0);
      addPart(body, new THREE.BoxGeometry(0.06, 0.24, 0.24), glowMat, dir * (torsoW / 2 + 0.06), 1.28, 0);
    }

    // Star-tier golden pauldrons
    if (unit.starLevel >= 2) {
      addPart(body, new THREE.BoxGeometry(0.32, 0.22, 0.24), goldMat, 0, 1.5, -0.34);
      addPart(body, new THREE.BoxGeometry(0.32, 0.22, 0.24), goldMat, 0, 1.5, 0.34);
    }

    // Flowing cape for Era 8 Paladins / Photons / Heavy champions
    if (unit.age >= 7 || unit.starLevel >= 3) {
      const c = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.92, 0.56),
        new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.7, side: THREE.DoubleSide })
      );
      c.position.set(-dir * 0.28, 1.0, 0);
      c.rotation.z = -dir * 0.18;
      body.add(c);
      cape = c;
    }

    // Head + Era Headgear / Glasses (slightly chunkier comical caricature proportions for Heroes & Kejriwal!)
    head = new THREE.Group();
    head.position.set(0, 1.72, 0);
    const headR = unit.isHero ? 0.34 : unit.isSpecial ? 0.31 : 0.24;
    addPart(head, new THREE.SphereGeometry(headR, 14, 12), skinMat, 0, 0, 0);
    // Eyes
    const eyeMat = makeMat(0x0f172a, 0.2);
    const eyeX = headR * 0.86;
    const eyeZ = headR * 0.38;
    addPart(head, new THREE.SphereGeometry(unit.isHero || unit.isSpecial ? 0.042 : 0.032, 6, 6), eyeMat, dir * eyeX, 0.04, eyeZ, false);
    addPart(head, new THREE.SphereGeometry(unit.isHero || unit.isSpecial ? 0.042 : 0.032, 6, 6), eyeMat, dir * eyeX, 0.04, -eyeZ, false);

    if (unit.isHero) {
      // Champion Leader Drop: unmistakable caricature Modi / Rahul features!
      if (unit.heroId === 'modi') {
        addPart(
          head,
          new THREE.SphereGeometry(0.35, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
          makeMat(0xe5e7eb, 0.82),
          -dir * 0.03,
          0.06,
          0
        );
        // Fluffy sculpted silver-white beard + round golden spectacles
        addPart(head, new THREE.SphereGeometry(0.3, 12, 10), makeMat(0xf1f5f9, 0.85), dir * 0.14, -0.18, 0);
        addPart(head, new THREE.BoxGeometry(0.08, 0.12, 0.44), goldMat, dir * 0.31, 0.06, 0);
      } else {
        // Rahul: dark spiky hair + light stubble + bright grin bar
        addPart(
          head,
          new THREE.SphereGeometry(0.35, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
          makeMat(0x18181b, 0.82),
          -dir * 0.03,
          0.06,
          0
        );
        addPart(head, new THREE.SphereGeometry(0.25, 10, 8), makeMat(0x27272a, 0.9), dir * 0.12, -0.2, 0);
        addPart(head, new THREE.BoxGeometry(0.06, 0.07, 0.24), makeMat(0xffffff), dir * 0.32, -0.07, 0);
      }
      addPart(head, new THREE.TorusGeometry(0.38, 0.055, 8, 18), goldMat, 0, 0.39, 0).rotation.x = Math.PI / 2;
    } else if (unit.isSpecial) {
      // Arvind Kejriwal: iconic white cap, bold black spectacles, & extra-long billowing maroon muffler!
      addPart(head, new THREE.BoxGeometry(0.56, 0.2, 0.32), makeMat(0xf8fafc), 0, 0.27, 0);
      addPart(head, new THREE.BoxGeometry(0.08, 0.13, 0.42), makeMat(0x09090b, 0.3, 0.7), dir * 0.28, 0.05, 0);
      addPart(head, new THREE.BoxGeometry(0.08, 0.06, 0.18), makeMat(0x18181b), dir * 0.29, -0.08, 0); // mustache
      const muf = addPart(body, new THREE.BoxGeometry(0.62, 0.2, 0.5), makeMat(0x7c2d12, 0.9), -dir * 0.1, 1.5, 0);
      addPart(muf, new THREE.BoxGeometry(0.18, 0.92, 0.22), makeMat(0x9a3412, 0.9), -dir * 0.34, -0.35, 0.16);
      addPart(muf, new THREE.BoxGeometry(0.18, 0.78, 0.22), makeMat(0x7c2d12, 0.9), -dir * 0.32, -0.28, -0.16);
      muffler = muf;
    } else if (unit.age <= 1) {
      // Royal / Folk Turban (Pagdi)
      const turb = addPart(head, new THREE.TorusGeometry(0.21, 0.095, 8, 14), aMat, 0, 0.12, 0);
      turb.rotation.x = Math.PI / 2;
      addPart(head, new THREE.SphereGeometry(0.12, 8, 8), pMat, 0, 0.22, 0);
    } else if (unit.age === 2 || unit.age === 3) {
      // Rally Cap / Gandhi Topi
      addPart(head, new THREE.BoxGeometry(0.42, 0.15, 0.28), sMat, 0, 0.21, 0);
    } else if (unit.age === 4) {
      // Studio Hair + Headset mic
      addPart(head, new THREE.SphereGeometry(0.25, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), makeMat(0x1e1b4b), 0, 0.04, 0);
      addPart(head, new THREE.BoxGeometry(0.26, 0.05, 0.05), glowMat, dir * 0.16, -0.06, 0.2);
    } else if (unit.age === 5 || unit.age === 6) {
      // Full Tactical Visor Helmet
      addPart(head, new THREE.BoxGeometry(0.5, 0.44, 0.48), metalMat, 0, 0.04, 0);
      addPart(head, new THREE.BoxGeometry(0.1, 0.14, 0.42), glowMat, dir * 0.24, 0.04, 0);
    } else {
      // Mythic Crowned Helm
      addPart(head, new THREE.BoxGeometry(0.48, 0.42, 0.46), goldMat, 0, 0.04, 0);
      addPart(head, new THREE.BoxGeometry(0.1, 0.14, 0.4), glowMat, dir * 0.24, 0.04, 0);
      addPart(head, new THREE.ConeGeometry(0.12, 0.34, 4), goldMat, 0, 0.38, 0);
    }
    body.add(head);

    // Left Arm (+ Shield on heavies / guards)
    leftArm = new THREE.Group();
    leftArm.position.set(0, 1.42, -0.34);
    addPart(leftArm, new THREE.BoxGeometry(0.18, 0.56, 0.18), pMat, 0, -0.24, 0);
    if (unit.isHero && unit.heroMode === 'archery') {
      // Quiver silhouette angled behind back shoulder for Hero Archery mode
      addPart(body, new THREE.CylinderGeometry(0.11, 0.08, 0.72, 6), makeMat(0x78350f, 0.75), -dir * 0.28, 1.38, -0.26).rotation.z =
        dir * 0.35;
      addPart(body, new THREE.BoxGeometry(0.14, 0.16, 0.04), goldMat, -dir * 0.38, 1.72, -0.26);
    } else if (style === 'guard' || style === 'paladin' || unit.def.class === 'heavy') {
      addPart(leftArm, new THREE.BoxGeometry(0.1, 0.72, 0.56), unit.age >= 6 ? glowMat : goldMat, dir * 0.24, -0.22, -0.08);
    }
    body.add(leftArm);

    // Right Arm (+ Distinct Sculpted Weapon!)
    rightArm = new THREE.Group();
    rightArm.position.set(0, 1.42, 0.34);
    addPart(rightArm, new THREE.BoxGeometry(0.18, 0.56, 0.18), pMat, 0, -0.24, 0);

    const wScale = unit.starLevel >= 3 ? 1.28 : 1;
    const wMat = unit.starLevel >= 3 ? goldMat : unit.age >= 5 ? glowMat : metalMat;
    if (unit.isSpecial) {
      // Oversized Golden-Bristle Jhaadu (Broom)!
      addPart(rightArm, new THREE.CylinderGeometry(0.04, 0.04, 1.25, 6), makeMat(0x78350f), dir * 0.34, -0.2, 0).rotation.z =
        -dir * 1.1;
      addPart(rightArm, new THREE.ConeGeometry(0.28, 0.68, 8), makeMat(0xfacc15), dir * 0.98, 0.06, 0).rotation.z =
        -dir * 1.57;
    } else if (style === 'spear' || style === 'pikeman' || style === 'paladin') {
      addPart(rightArm, new THREE.CylinderGeometry(0.03, 0.03, 1.55 * wScale, 6), makeMat(0x78350f), dir * 0.42, -0.24, 0).rotation.z =
        -dir * 1.57;
      addPart(rightArm, new THREE.ConeGeometry(0.09 * wScale, 0.34, 6), wMat, dir * 1.2, -0.24, 0).rotation.z =
        -dir * 1.57;
    } else if (style === 'club' || style === 'lathi') {
      addPart(rightArm, new THREE.CylinderGeometry(0.09 * wScale, 0.04, 0.92 * wScale, 6), makeMat(0x78350f), dir * 0.24, -0.08, 0).rotation.z =
        -dir * 0.4;
    } else if (unit.isHero && unit.heroMode === 'archery') {
      // Golden-trimmed Recurve Bow + Bowstring + Notched Arrow!
      const bow = addPart(
        rightArm,
        new THREE.TorusGeometry(0.56, 0.048, 8, 18, Math.PI),
        unit.starLevel >= 3 ? goldMat : makeMat(0x92400e, 0.45, 0.25),
        dir * 0.36,
        -0.16,
        0
      );
      bow.rotation.z = (-dir * Math.PI) / 2;
      addPart(rightArm, new THREE.CylinderGeometry(0.012, 0.012, 1.12, 5), makeMat(0xfef3c7, 0.3), dir * 0.36, -0.16, 0);
      addPart(rightArm, new THREE.CylinderGeometry(0.022, 0.022, 0.88, 6), goldMat, dir * 0.62, -0.16, 0).rotation.z =
        (-dir * Math.PI) / 2;
      addPart(rightArm, new THREE.ConeGeometry(0.06, 0.18, 6), glowMat, dir * 1.08, -0.16, 0).rotation.z =
        (-dir * Math.PI) / 2;
    } else if (style === 'archer') {
      const bow = addPart(rightArm, new THREE.TorusGeometry(0.42, 0.035, 6, 12, Math.PI), makeMat(0x78350f), dir * 0.38, -0.18, 0);
      bow.rotation.z = -dir * Math.PI / 2;
    } else if (unit.def.class === 'ranged') {
      // Megaphone / Camera / Plasma Rifle / Photon Staff
      addPart(rightArm, new THREE.BoxGeometry(0.75 * wScale, 0.16, 0.14), wMat, dir * 0.4, -0.24, 0);
      muzzle = addPart(
        rightArm,
        new THREE.SphereGeometry(0.14, 8, 8),
        makeMat(0xfef08a, 0.2, 0, accentHex, 3),
        dir * 0.84,
        -0.24,
        0,
        false
      );
      muzzle.visible = false;
    } else {
      // Blade / Rally Flag / Energy Sword
      addPart(rightArm, new THREE.BoxGeometry(0.95 * wScale, 0.12, 0.08), wMat, dir * 0.48, -0.2, 0);
    }
    body.add(rightArm);
  }

  const baseScale = unit.def.size * (unit.starLevel >= 3 ? 1.12 : unit.starLevel === 2 ? 1.05 : 1);
  root.scale.setScalar(baseScale);

  const isBigUnit = unit.role === 'TANK' || unit.role === 'SIEGE' || unit.def.size >= 1.25;
  const isHeroOrBoss = Boolean(unit.isHero || unit.isBoss);
  const headY =
    unit.bossType === 'rath'
      ? 4.05
      : unit.bossType === 'media_mech'
        ? 4.15
        : kind === 'elephant' || kind === 'mech'
          ? 2.85
          : kind === 'vehicle' || kind === 'hover'
            ? 2.35
            : 2.32;
  addStarAura(root, unit.starLevel, kind === 'humanoid' ? 0.65 : 1.15, headY);
  const { hpBarGroup, hpBarFill, shadow } = createHpBarAndShadow(
    root,
    textures,
    headY + (isHeroOrBoss ? 0.35 : 0.25),
    kind === 'humanoid' ? 0.6 : 1.15,
    isBigUnit,
    isHeroOrBoss
  );

  // Subtle rally-buff ring beneath unit when inside friendly Leader Hero Aura
  const buffGlow = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 18),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  buffGlow.rotation.x = -Math.PI / 2;
  buffGlow.position.y = 0.08;
  buffGlow.visible = false;
  root.add(buffGlow);

  // Leader Hero glowing ground Rally Aura + overhead duration timer bar inside hpBarGroup
  let auraRing: THREE.Mesh | undefined;
  let heroTimerFill: THREE.Mesh | undefined;
  if (unit.isHero) {
    const auraR = ((unit.auraRadius ?? 175) * 0.04) / baseScale;
    auraRing = new THREE.Mesh(
      new THREE.RingGeometry(auraR - 0.16, auraR, 40),
      new THREE.MeshBasicMaterial({
        color: isLeft ? 0xfbbf24 : 0x2dd4bf,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.07;
    root.add(auraRing);

    const tBg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.85, 0.12),
      new THREE.MeshBasicMaterial({
        color: 0x0f172a,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        opacity: 0.92,
      })
    );
    tBg.position.set(0, -0.22, 0.005);
    tBg.renderOrder = 25;
    hpBarGroup.add(tBg);

    const tGeo = new THREE.PlaneGeometry(1.77, 0.075);
    tGeo.translate(0.885, 0, 0);
    heroTimerFill = new THREE.Mesh(
      tGeo,
      new THREE.MeshBasicMaterial({
        color: isLeft ? 0xfbbf24 : 0x2dd4bf,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        opacity: 1,
      })
    );
    heroTimerFill.position.set(-0.885, -0.22, 0.012);
    heroTimerFill.renderOrder = 26;
    hpBarGroup.add(heroTimerFill);
  }

  const baseEmissive = flashMaterials.map((m) => m.emissiveIntensity);

  return {
    root,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    wheels,
    animalLegs,
    cape,
    muffler,
    muzzle,
    turret,
    trunk,
    auraRing,
    hpBarGroup,
    heroTimerFill,
    buffGlow,
    hpBarFill,
    shadow,
    flashMaterials,
    baseEmissive,
    kind,
    runStyle,
    attackStyle,
    baseScale,
    heroMode: unit.heroMode,
    starLevel: unit.starLevel,
  };
}

export interface LeaderRig {
  root: THREE.Group;
  rightArm: THREE.Group;
  leftArm: THREE.Group;
  head: THREE.Group;
  muffler?: THREE.Object3D;
}

export function buildLeaderRig(character: CharacterId): LeaderRig {
  const root = new THREE.Group();
  const isModi = character === 'modi';
  const dir = isModi ? 1 : -1;

  const skinMat = makeMat(0xc98a50, 0.72);
  const kurtaMat = makeMat(0xf8fafc, 0.76);
  const vestMat = makeMat(isModi ? 0xf97316 : 0x0f172a, 0.65);
  const trouserMat = makeMat(isModi ? 0xfef3c7 : 0x1e3a8a, 0.78);
  const hairMat = makeMat(isModi ? 0xe5e7eb : 0x18181b, 0.8);

  // Legs
  addPart(root, new THREE.BoxGeometry(0.24, 0.75, 0.24), trouserMat, 0, 0.37, -0.18);
  addPart(root, new THREE.BoxGeometry(0.24, 0.75, 0.24), trouserMat, 0, 0.37, 0.18);

  // Kurta & Waistcoat
  addPart(root, new THREE.BoxGeometry(0.56, 1.0, 0.68), kurtaMat, 0, 1.25, 0);
  if (isModi) {
    addPart(root, new THREE.BoxGeometry(0.6, 0.72, 0.72), vestMat, 0, 1.38, 0);
    addPart(root, new THREE.BoxGeometry(0.1, 0.65, 0.18), kurtaMat, dir * 0.28, 1.35, 0);
  }

  // Head + Bigger Funny Caricature Proportions + Beard / Hair / Spectacles / Smile!
  const head = new THREE.Group();
  head.position.set(0, 2.08, 0);
  addPart(head, new THREE.SphereGeometry(0.42, 16, 14), skinMat, 0, 0, 0);
  // Crisp expressive eyes
  const eyeMat = makeMat(0x09090b, 0.15);
  addPart(head, new THREE.SphereGeometry(0.052, 8, 8), eyeMat, dir * 0.36, 0.08, 0.15, false);
  addPart(head, new THREE.SphereGeometry(0.052, 8, 8), eyeMat, dir * 0.36, 0.08, -0.15, false);
  addPart(
    head,
    new THREE.SphereGeometry(0.43, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat,
    -dir * 0.04,
    0.06,
    0
  );
  if (isModi) {
    // Iconic sculpted fluffy silver beard, mustache & round golden spectacles!
    addPart(head, new THREE.SphereGeometry(0.35, 14, 12), makeMat(0xf1f5f9, 0.85), dir * 0.18, -0.2, 0);
    addPart(head, new THREE.BoxGeometry(0.09, 0.14, 0.5), makeMat(0xfbbf24, 0.25, 0.85), dir * 0.37, 0.07, 0);
  } else {
    // Dark stubble + big enthusiastic grin + eyebrows!
    addPart(head, new THREE.SphereGeometry(0.28, 12, 10), makeMat(0x27272a, 0.9), dir * 0.15, -0.22, 0);
    addPart(head, new THREE.BoxGeometry(0.06, 0.08, 0.28), makeMat(0xffffff), dir * 0.39, -0.09, 0);
    addPart(head, new THREE.BoxGeometry(0.06, 0.06, 0.16), hairMat, dir * 0.38, 0.19, 0.14);
    addPart(head, new THREE.BoxGeometry(0.06, 0.06, 0.16), hairMat, dir * 0.38, 0.19, -0.14);
  }
  root.add(head);

  // Arms (slightly bigger expressive wave hand!)
  const leftArm = new THREE.Group();
  leftArm.position.set(0, 1.62, -0.44);
  addPart(leftArm, new THREE.BoxGeometry(0.22, 0.72, 0.22), kurtaMat, 0, -0.25, 0);
  addPart(leftArm, new THREE.SphereGeometry(0.14, 8, 8), skinMat, 0, -0.66, 0);
  root.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0, 1.62, 0.44);
  addPart(rightArm, new THREE.BoxGeometry(0.22, 0.72, 0.22), kurtaMat, 0, -0.25, 0);
  addPart(rightArm, new THREE.SphereGeometry(0.16, 8, 8), skinMat, 0, -0.66, 0);
  root.add(rightArm);

  // Scale up leaders dramatically so public figures are unmistakable on base balconies!
  root.scale.setScalar(1.52);

  return { root, rightArm, leftArm, head };
}

export function animateUnitRig(
  rig: CharacterRig,
  unit: UnitEntity,
  worldTime: number,
  dt: number
): void {
  const dir = unit.dir;
  const walk = unit.walkPhase;
  const atk = unit.attackAnim;

  // Hit flash modulation (restore emissive cleanly)
  const flashOn = unit.hitFlash > 0;
  for (let i = 0; i < rig.flashMaterials.length; i++) {
    const m = rig.flashMaterials[i];
    if (flashOn) {
      m.emissive.setHex(0xffffff);
      m.emissiveIntensity = 1.6;
    } else {
      m.emissiveIntensity = rig.baseEmissive[i];
      if (rig.baseEmissive[i] === 0) m.emissive.setHex(0x000000);
    }
  }

  // HP Bar scale & color
  const hpRatio = Math.max(0.001, Math.min(1, unit.hp / Math.max(1, unit.maxHp)));
  rig.hpBarFill.scale.x = hpRatio;
  const hpMat = rig.hpBarFill.material as THREE.MeshBasicMaterial;
  hpMat.color.setHex(
    unit.isBoss ? 0xf43f5e : hpRatio > 0.55 ? 0x22c55e : hpRatio > 0.25 ? 0xf59e0b : 0xef4444
  );

  // Buff aura & hero rally aura animations
  if (rig.buffGlow) {
    rig.buffGlow.visible = Boolean(unit.buffed && !unit.isHero);
    if (rig.buffGlow.visible) {
      const pulse = 0.94 + Math.sin(worldTime * 8 + unit.id) * 0.08;
      rig.buffGlow.scale.set(pulse, pulse, 1);
    }
  }
  if (rig.auraRing) {
    const pulse = 0.97 + Math.sin(worldTime * 5) * 0.04;
    rig.auraRing.scale.set(pulse, pulse, 1);
  }
  if (rig.heroTimerFill && unit.heroMaxTimer) {
    rig.heroTimerFill.scale.x = Math.max(0.001, Math.min(1, (unit.heroTimer ?? 0) / unit.heroMaxTimer));
  }

  if (rig.kind === 'vehicle') {
    if (unit.isWalking) {
      // Exact physically accurate no-slip circular wheel rolling around local Z axle!
      const linearDist = unit.speed * 0.04 * dt;
      for (const w of rig.wheels) {
        const effR = Math.max(0.15, w.radius * rig.baseScale);
        w.hub.rotation.z -= (dir * linearDist) / effR;
      }
      rig.body.position.y = Math.abs(Math.sin(walk * 2)) * 0.04;
    } else {
      rig.body.position.y = 0;
    }
    if (rig.turret) {
      rig.turret.position.x = rig.turret.position.x * 0.8 + (atk > 0 ? -dir * 0.15 * atk : 0);
    }
    return;
  }

  if (rig.kind === 'hover') {
    rig.body.position.y = Math.sin(worldTime * 3.5 + unit.id) * 0.18;
    rig.body.rotation.z = unit.isWalking ? -dir * 0.08 : atk > 0 ? dir * 0.07 * atk : 0;
    if (rig.turret) {
      rig.turret.position.x = atk > 0 ? -dir * 0.18 * atk : 0;
    }
    return;
  }

  if (rig.kind === 'elephant') {
    if (unit.isWalking) {
      rig.body.position.y = Math.abs(Math.sin(walk * 1.1)) * 0.09;
      rig.animalLegs.forEach((leg, i) => {
        leg.rotation.z = Math.sin(walk + i * Math.PI) * 0.28;
      });
    }
    if (rig.trunk) {
      rig.trunk.rotation.z = atk > 0 ? dir * Math.sin(atk * Math.PI) * 0.85 : Math.sin(worldTime * 2.2 + unit.id) * 0.14;
    }
    return;
  }

  // Humanoid & Mech distinct Run / Melee / Ranged Animations!
  if (unit.isWalking) {
    const strideAmp = rig.runStyle === 'sprint' ? 0.82 : rig.runStyle === 'stomp' ? 0.45 : 0.6;
    const bounce = rig.runStyle === 'sprint' ? 0.13 : rig.runStyle === 'stomp' ? 0.06 : 0.09;
    rig.body.position.y = Math.abs(Math.sin(walk)) * bounce;
    rig.body.rotation.z = rig.runStyle === 'sprint' ? -dir * 0.16 : -dir * 0.05;
    if (rig.leftLeg && rig.rightLeg) {
      rig.leftLeg.rotation.z = Math.sin(walk) * strideAmp;
      rig.rightLeg.rotation.z = -Math.sin(walk) * strideAmp;
    }
    if (rig.leftArm && rig.rightArm) {
      rig.leftArm.rotation.z = -Math.sin(walk) * (strideAmp * 0.72);
      rig.rightArm.rotation.z =
        rig.attackStyle === 'rifle' ? dir * 1.15 : Math.sin(walk) * (strideAmp * 0.75);
    }
  } else {
    rig.body.position.y = Math.sin(worldTime * 2.5 + unit.id) * 0.02;
    rig.body.rotation.z = 0;
    if (rig.leftLeg && rig.rightLeg) {
      rig.leftLeg.rotation.z = 0;
      rig.rightLeg.rotation.z = 0;
    }
  }

  if (rig.muffler) {
    rig.muffler.rotation.z = Math.sin(worldTime * 7 + unit.id) * 0.14;
  }
  if (rig.cape) {
    rig.cape.rotation.z = -dir * (0.2 + Math.sin(worldTime * 6 + unit.id) * 0.1);
  }

  // Attack Choreography per class!
  if (atk > 0 && rig.rightArm) {
    const p = Math.sin(atk * Math.PI);
    if (rig.attackStyle === 'smash') {
      rig.rightArm.rotation.z = dir * (2.2 - p * 2.6);
      rig.body.rotation.z = -dir * p * 0.22;
    } else if (rig.attackStyle === 'jab') {
      rig.rightArm.rotation.z = dir * 1.5;
      rig.rightArm.position.x = dir * p * 0.42;
    } else if (rig.attackStyle === 'cleave') {
      rig.rightArm.rotation.z = dir * (1.8 - p * 2.1);
      rig.body.rotation.y = p * 0.42 * dir;
    } else if (rig.attackStyle === 'bow' || rig.attackStyle === 'sling') {
      rig.rightArm.rotation.z = dir * (1.3 + p * 0.55);
    } else {
      // rifle recoil kick + muzzle flash
      rig.rightArm.rotation.z = dir * (1.42 + p * 0.28);
      rig.rightArm.position.x = -dir * p * 0.16;
      if (rig.muzzle) rig.muzzle.visible = atk > 0.65;
    }
  } else if (rig.rightArm) {
    rig.rightArm.position.x = 0;
    rig.body.rotation.y = 0;
    if (rig.muzzle) rig.muzzle.visible = false;
  }
}
