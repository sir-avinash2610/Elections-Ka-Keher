import * as THREE from 'three';
import { BannerSkinDef, Side } from '../types';
import { ProceduralTexturePack } from './textures';

export interface BaseBuildResult {
  group: THREE.Group;
  leaderLocalPos: THREE.Vector3;
  turretLocalPositions: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  floatingPart?: THREE.Object3D;
  bannerCloth?: THREE.Mesh;
  crackPlanes: THREE.Mesh[];
  damageLight?: THREE.PointLight;
}

export interface PollingBoothRig {
  group: THREE.Group;
  zoneRing: THREE.Mesh;
  zoneMat: THREE.MeshBasicMaterial;
  flagCloth: THREE.Mesh;
  flagMat: THREE.MeshStandardMaterial;
  beaconLight: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
  progressFill: THREE.Mesh;
  progressMat: THREE.MeshBasicMaterial;
}

export interface TurretRig {
  group: THREE.Group;
  barrelPivot: THREE.Group;
  barrelMesh: THREE.Mesh;
  muzzlePoint: THREE.Vector3;
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

function addCyl(
  parent: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  seg: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function buildBaseGroup(
  side: Side,
  age: number,
  textures: ProceduralTexturePack,
  bannerSkin?: BannerSkinDef
): BaseBuildResult {
  const group = new THREE.Group();
  const faceDir = side === 'left' ? 1 : -1;
  const accentHex = side === 'left' && bannerSkin ? bannerSkin.primary : side === 'left' ? 0xf59e0b : 0x14b8a6;
  const accentDarkHex = side === 'left' && bannerSkin ? bannerSkin.secondary : side === 'left' ? 0xb45309 : 0x0f766e;

  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.42,
    metalness: 0.18,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentDarkHex,
    roughness: 0.5,
    metalness: 0.25,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
  const gateMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9, metalness: 0.1 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.25,
    metalness: 0.82,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  // Ground pedestal / contact pad
  addBox(group, 6.8, 0.3, 5.2, new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.95 }), 0, 0.15, 0, false, true);

  let leaderLocalPos = new THREE.Vector3(-faceDir * 0.6, 5.8, 0.9);
  let floatingPart: THREE.Object3D | undefined;

  if (age === 0) {
    // ERA 1: ANCIENT FORT (Stone + Timber Watchtower + Merlons)
    const wallMat = new THREE.MeshStandardMaterial({ map: textures.stoneWall, roughness: 0.9 });
    addBox(group, 5.8, 4.4, 4.2, wallMat, 0, 2.35, 0);
    // Corner watchtowers
    addBox(group, 1.5, 6.0, 1.5, wallMat, -faceDir * 2.3, 3.15, -1.5);
    addBox(group, 1.5, 5.2, 1.5, wallMat, faceDir * 2.2, 2.75, -1.5);
    // Timber roof over tall tower
    const roofMat = new THREE.MeshStandardMaterial({ map: textures.thatchRoof, roughness: 0.92 });
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.7, 4), roofMat);
    roof.position.set(-faceDir * 2.3, 7.0, -1.5);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);
    // Battlement merlons
    for (let i = -2; i <= 2; i++) {
      addBox(group, 0.72, 0.65, 0.45, wallMat, i * 1.15, 4.85, 1.88);
    }
    // Wooden Gate + Arch
    addBox(group, 1.9, 2.4, 0.4, darkWoodMat, faceDir * 2.85, 1.4, 0);
    addBox(group, 0.25, 2.7, 2.2, accentMat, faceDir * 2.85, 1.55, 0);
    // Glowing Brazier
    addCyl(group, 0.3, 0.2, 0.6, 8, darkWoodMat, faceDir * 2.1, 4.85, 1.4);
    const flame = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 1),
      new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xf97316, emissiveIntensity: 2 })
    );
    flame.position.set(faceDir * 2.1, 5.35, 1.4);
    group.add(flame);
    leaderLocalPos = new THREE.Vector3(-faceDir * 0.4, 4.55, 1.1);
  } else if (age === 1) {
    // ERA 2: ORNATE SANDSTONE CASTLE (Jharokha Domes + Minarets)
    const sandMat = new THREE.MeshStandardMaterial({ map: textures.sandstoneWall, roughness: 0.78 });
    addBox(group, 6.0, 4.9, 4.4, sandMat, 0, 2.6, 0);
    // Twin side towers
    addCyl(group, 0.85, 0.98, 6.6, 12, sandMat, -faceDir * 2.35, 3.4, -1.4);
    addCyl(group, 0.85, 0.98, 5.9, 12, sandMat, faceDir * 2.35, 3.05, -1.4);
    // Onion domes
    const dome1 = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), accentMat);
    dome1.scale.set(1, 1.15, 1);
    dome1.position.set(-faceDir * 2.35, 7.1, -1.4);
    dome1.castShadow = true;
    group.add(dome1);
    const dome2 = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), goldMat);
    dome2.position.set(faceDir * 2.35, 6.4, -1.4);
    group.add(dome2);
    // Center royal dome
    const bigDome = new THREE.Mesh(new THREE.SphereGeometry(1.45, 20, 14), accentMat);
    bigDome.scale.set(1, 1.1, 1);
    bigDome.position.set(-faceDir * 0.3, 5.8, -0.3);
    bigDome.castShadow = true;
    group.add(bigDome);
    addCyl(group, 0.06, 0.16, 1.0, 8, goldMat, -faceDir * 0.3, 7.65, -0.3);
    // Arched gateway
    addBox(group, 2.0, 2.6, 0.5, gateMat, faceDir * 2.95, 1.5, 0);
    addBox(group, 0.35, 0.45, 2.4, accentMat, faceDir * 2.95, 2.85, 0);
    leaderLocalPos = new THREE.Vector3(faceDir * 0.5, 5.05, 1.25);
  } else if (age === 2) {
    // ERA 3: BRICK HERITAGE MANSION & BUNGALOW WING
    const brickMat = new THREE.MeshStandardMaterial({ map: textures.brickWall, roughness: 0.85 });
    const tileMat = new THREE.MeshStandardMaterial({ map: textures.roofTiles, roughness: 0.72 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 });
    // Main two-story mansion
    addBox(group, 5.4, 4.6, 4.2, brickMat, -faceDir * 0.3, 2.45, -0.1);
    // White colonial porch pillars
    for (let i = -1; i <= 1; i++) {
      addCyl(group, 0.16, 0.18, 2.5, 8, creamMat, faceDir * 2.5, 1.45, i * 1.15);
    }
    // Pitched hip roof
    const pitchedRoof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 1.8, 4), tileMat);
    pitchedRoof.position.set(-faceDir * 0.3, 5.65, -0.1);
    pitchedRoof.rotation.y = Math.PI / 4;
    pitchedRoof.scale.set(1.2, 1, 0.86);
    pitchedRoof.castShadow = true;
    group.add(pitchedRoof);
    // Veranda bungalow wing & balcony rail
    addBox(group, 2.2, 0.25, 3.8, creamMat, faceDir * 1.8, 2.75, 0);
    addBox(group, 5.8, 0.32, 4.5, creamMat, -faceDir * 0.2, 4.82, -0.1);
    // Overhead water tank
    addCyl(group, 0.55, 0.55, 0.9, 10, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }), -faceDir * 1.8, 6.2, -1.2);
    // Gate door
    addBox(group, 0.3, 2.2, 1.7, darkWoodMat, faceDir * 2.5, 1.3, 0);
    leaderLocalPos = new THREE.Vector3(faceDir * 1.65, 2.88, 1.0);
  } else if (age === 3) {
    // ERA 4: GRAND RALLY CASTLE CITADEL (Stepped Fort + Twin Flag Towers + LED Banner)
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.65 });
    addBox(group, 6.2, 4.6, 4.6, stoneMat, 0, 2.45, 0);
    addBox(group, 4.2, 2.2, 3.4, trimMat, -faceDir * 0.4, 5.8, -0.3);
    // Twin towers
    addBox(group, 1.4, 7.6, 1.4, stoneMat, -faceDir * 2.45, 3.95, -1.4);
    addBox(group, 1.4, 6.8, 1.4, stoneMat, faceDir * 2.45, 3.55, -1.4);
    addBox(group, 1.7, 0.45, 1.7, accentMat, -faceDir * 2.45, 7.9, -1.4);
    addBox(group, 1.7, 0.45, 1.7, accentMat, faceDir * 2.45, 7.1, -1.4);
    // Huge Glowing Rally Ticker Board
    addBox(group, 3.6, 1.1, 0.25, glowMat, 0, 3.55, 2.38);
    // Arched portico
    addBox(group, 0.35, 2.6, 2.2, gateMat, faceDir * 3.12, 1.5, 0);
    addBox(group, 0.5, 0.5, 2.6, goldMat, faceDir * 3.12, 2.9, 0);
    leaderLocalPos = new THREE.Vector3(faceDir * 0.4, 4.75, 1.2);
  } else if (age === 4) {
    // ERA 5: GLASS BROADCAST STUDIO SPIRE & DISH ARRAY
    const glassMat = new THREE.MeshStandardMaterial({
      map: textures.studioGlass,
      roughness: 0.18,
      metalness: 0.72,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.3,
      metalness: 0.75,
    });
    addBox(group, 5.8, 5.2, 4.4, glassMat, 0, 2.75, 0);
    addBox(group, 3.2, 4.2, 3.0, glassMat, -faceDir * 1.1, 7.2, -0.5);
    // Steel ribs
    for (let i = -2; i <= 2; i++) {
      addBox(group, 0.18, 5.3, 4.6, steelMat, i * 1.35, 2.75, 0);
    }
    // Giant Satellite Dish
    const dish = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 0.25, 0.55, 16),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.8 })
    );
    dish.position.set(faceDir * 1.7, 6.2, -0.6);
    dish.rotation.z = -faceDir * 0.65;
    dish.castShadow = true;
    group.add(dish);
    // Red beacon antenna spire
    addCyl(group, 0.05, 0.16, 3.2, 8, steelMat, -faceDir * 1.1, 10.8, -0.5);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 3 })
    );
    beacon.position.set(-faceDir * 1.1, 12.45, -0.5);
    group.add(beacon);
    // Giant Live Screen
    addBox(group, 3.8, 1.8, 0.22, glowMat, 0, 3.4, 2.28);
    addBox(group, 0.35, 2.5, 2.0, gateMat, faceDir * 2.95, 1.45, 0);
    leaderLocalPos = new THREE.Vector3(faceDir * 1.3, 5.35, 1.2);
  } else if (age === 5) {
    // ERA 6: HOLOGRAPHIC SMART FORTRESS (Solar Fins + Neon Ring)
    const cyberMat = new THREE.MeshStandardMaterial({
      map: textures.cyberFacade,
      roughness: 0.28,
      metalness: 0.78,
    });
    addBox(group, 6.0, 5.4, 4.4, cyberMat, 0, 2.85, 0);
    // Angled solar wings
    for (let s = -1; s <= 1; s += 2) {
      const wing = addBox(group, 2.2, 4.2, 0.22, glowMat, s * 2.2, 5.6, -1.6);
      wing.rotation.z = s * -0.25;
    }
    const coreRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.75, 0.15, 10, 28),
      glowMat
    );
    coreRing.position.set(0, 7.2, -0.4);
    group.add(coreRing);
    floatingPart = coreRing;
    addBox(group, 0.35, 2.6, 2.2, gateMat, faceDir * 3.05, 1.5, 0);
    leaderLocalPos = new THREE.Vector3(faceDir * 0.8, 5.55, 1.2);
  } else if (age === 6) {
    // ERA 7: ORBITAL COMMAND BASTION (Titanium Hangar + Observation Dome)
    const tiMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.25, metalness: 0.86 });
    const darkTiMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.82 });
    addBox(group, 6.4, 4.6, 4.8, tiMat, 0, 2.45, 0);
    addCyl(group, 2.0, 2.4, 2.6, 12, darkTiMat, -faceDir * 0.5, 5.8, -0.3);
    // Glowing observation glass dome
    const obsDome = new THREE.Mesh(
      new THREE.SphereGeometry(1.75, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: side === 'left' ? 0xfef08a : 0x67e8f9,
        emissive: accentHex,
        emissiveIntensity: 0.7,
        roughness: 0.1,
        metalness: 0.6,
      })
    );
    obsDome.position.set(-faceDir * 0.5, 7.1, -0.3);
    group.add(obsDome);
    // Launch gantry pylons
    addCyl(group, 0.22, 0.38, 6.2, 8, tiMat, -faceDir * 2.7, 3.2, -1.7);
    addCyl(group, 0.22, 0.38, 6.2, 8, tiMat, faceDir * 2.7, 3.2, -1.7);
    addBox(group, 0.35, 2.6, 2.6, gateMat, faceDir * 3.22, 1.5, 0);
    leaderLocalPos = new THREE.Vector3(faceDir * 1.4, 4.78, 1.25);
  } else {
    // ERA 8: FLOATING GOLDEN MYTHIC STAR-CASTLE
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22, metalness: 0.45 });
    // Energy pedestal base
    addCyl(group, 3.0, 3.4, 0.85, 12, glowMat, 0, 0.42, 0);
    const castleGroup = new THREE.Group();
    castleGroup.position.set(0, 1.35, 0);
    group.add(castleGroup);
    floatingPart = castleGroup;

    addBox(castleGroup, 5.8, 4.2, 4.2, marbleMat, 0, 2.1, 0);
    addCyl(castleGroup, 0.75, 1.0, 6.5, 10, goldMat, -faceDir * 2.2, 3.6, -1.2);
    addCyl(castleGroup, 0.75, 1.0, 5.8, 10, goldMat, faceDir * 2.2, 3.2, -1.2);
    const spire = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), glowMat);
    spire.scale.set(0.85, 1.65, 0.85);
    spire.position.set(-faceDir * 0.2, 6.6, -0.3);
    castleGroup.add(spire);
    const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.14, 10, 32), goldMat);
    orbitRing.rotation.x = Math.PI / 2.6;
    orbitRing.position.set(0, 5.2, -0.3);
    castleGroup.add(orbitRing);
    addBox(group, 0.35, 2.5, 2.0, gateMat, faceDir * 2.95, 1.5, 0);
    leaderLocalPos = new THREE.Vector3(faceDir * 0.9, 5.65, 1.3);
  }

  // Flag Pole & Waving Banner
  const poleH = 2.6 + age * 0.2;
  const poleX = -faceDir * 2.1;
  const poleBaseY = 4.6 + age * 0.32;
  addCyl(group, 0.06, 0.08, poleH, 8, goldMat, poleX, poleBaseY + poleH / 2, 1.55);
  const bannerCloth = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.85, 0.08),
    new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.7, side: THREE.DoubleSide })
  );
  bannerCloth.position.set(poleX + faceDir * 0.82, poleBaseY + poleH - 0.52, 1.55);
  group.add(bannerCloth);

  const turretLocalPositions: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(faceDir * 2.1, 4.9 + Math.min(age, 4) * 0.15, 0.75),
    new THREE.Vector3(faceDir * 0.3, 4.9 + Math.min(age, 4) * 0.15, -0.55),
    new THREE.Vector3(-faceDir * 1.4, 5.15 + Math.min(age, 5) * 0.18, 0.7),
    new THREE.Vector3(-faceDir * 2.5, 5.6 + Math.min(age, 6) * 0.2, -0.7),
  ];

  // Progressive damage crack decal planes (revealed at <70% and <40% HP)
  const crackMat = new THREE.MeshBasicMaterial({
    map: textures.cracks,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const crackPlanes: THREE.Mesh[] = [];
  const crackGeo = new THREE.PlaneGeometry(2.7, 2.7);
  const c1 = new THREE.Mesh(crackGeo, crackMat);
  c1.position.set(faceDir * 1.1, 2.6, 2.46);
  c1.visible = false;
  const c2 = new THREE.Mesh(crackGeo, crackMat);
  c2.position.set(-faceDir * 1.2, 3.3, 2.48);
  c2.rotation.z = 1.1;
  c2.visible = false;
  group.add(c1, c2);
  crackPlanes.push(c1, c2);

  // Flickering warning/damage point light (active at <40% HP)
  const damageLight = new THREE.PointLight(0xff4500, 0, 12);
  damageLight.position.set(faceDir * 1.2, 3.4, 3.1);
  group.add(damageLight);

  // Prominent spotlighted leader nameplate banner beneath the balcony so Modi & Rahul are unmistakably clear!
  const plateTex = side === 'left' ? textures.modiPlate : textures.rahulPlate;
  const plateMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 1.0),
    new THREE.MeshBasicMaterial({ map: plateTex })
  );
  plateMesh.position.set(leaderLocalPos.x + faceDir * 0.15, leaderLocalPos.y - 0.52, leaderLocalPos.z + 1.08);
  group.add(plateMesh);

  return { group, leaderLocalPos, turretLocalPositions, floatingPart, bannerCloth, crackPlanes, damageLight };
}

export function buildPollingBooth(textures: ProceduralTexturePack): PollingBoothRig {
  const group = new THREE.Group();

  // Capture zone ground ring (radius = 155 * 0.04 = 6.2)
  const zoneMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const zoneRing = new THREE.Mesh(new THREE.RingGeometry(5.65, 6.2, 48), zoneMat);
  zoneRing.rotation.x = -Math.PI / 2;
  zoneRing.position.y = 0.08;
  group.add(zoneRing);

  // Raised circular rally podium behind the combat lane (Z = -2.35 so units never clip inside)
  const stageMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.25 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.75 });
  addCyl(group, 2.35, 2.65, 0.45, 24, stageMat, 0, 0.22, -2.55);
  addCyl(group, 2.4, 2.42, 0.08, 24, trimMat, 0, 0.48, -2.55);

  // Voting Booth kiosk canopy
  const wallMat = new THREE.MeshStandardMaterial({ map: textures.brickWall, color: 0xf8fafc, roughness: 0.65 });
  addBox(group, 2.3, 1.9, 1.35, wallMat, 0, 1.4, -2.75);
  const awning = addBox(group, 2.9, 0.26, 2.0, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 }), 0, 2.48, -2.65);
  awning.rotation.x = 0.14;

  // Big crisp "VOTE HERE" signboard on the Polling Booth front!
  const voteBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 0.85),
    new THREE.MeshBasicMaterial({ map: textures.voteSign })
  );
  voteBanner.position.set(0, 1.95, -2.04);
  group.add(voteBanner);

  // Glowing mini EVM ballot box prop on the stage
  const evmBody = addBox(group, 0.72, 0.44, 0.56, new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 }), -1.55, 0.72, -2.25);
  void evmBody;
  addBox(group, 0.58, 0.1, 0.42, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2 }), -1.55, 0.96, -2.25);

  // Overhead beacon orb
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xe2e8f0,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const beaconLight = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), beaconMat);
  beaconLight.position.set(0, 3.05, -2.55);
  group.add(beaconLight);

  // Flagpole + color-shifting faction flag
  addCyl(group, 0.06, 0.08, 4.4, 8, trimMat, 1.75, 2.65, -2.55);
  const flagMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.6,
    side: THREE.DoubleSide,
  });
  const flagCloth = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.85, 0.06), flagMat);
  flagCloth.position.set(2.5, 4.35, -2.55);
  group.add(flagCloth);

  // Diegetic overhead capture progress bar (always visible above booth)
  const bgBar = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 0.32),
    new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
    })
  );
  bgBar.position.set(0, 4.0, -2.5);
  bgBar.renderOrder = 22;
  group.add(bgBar);

  const progressMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    opacity: 1,
  });
  const progressFill = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.2), progressMat);
  progressFill.position.set(0, 4.0, -2.46);
  progressFill.renderOrder = 23;
  progressFill.scale.x = 0.001;
  group.add(progressFill);

  return { group, zoneRing, zoneMat, flagCloth, flagMat, beaconLight, beaconMat, progressFill, progressMat };
}

export function buildTurretGroup(age: number, colorHex: string, side: Side): TurretRig {
  const group = new THREE.Group();
  const faceDir = side === 'left' ? 1 : -1;
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness: 0.32,
    metalness: 0.55,
    emissive: age >= 4 ? new THREE.Color(colorHex) : new THREE.Color(0x000000),
    emissiveIntensity: age >= 4 ? 0.55 : 0,
  });

  // Pedestal base
  addCyl(group, 0.48, 0.58, 0.45, 10, baseMat, 0, 0.22, 0);

  const barrelPivot = new THREE.Group();
  barrelPivot.position.set(0, 0.56, 0);
  group.add(barrelPivot);

  let barrelMesh: THREE.Mesh;
  if (age === 0) {
    // Stone catapult frame & arm
    addBox(barrelPivot, 0.75, 0.25, 0.55, new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 }), 0, 0, 0);
    barrelMesh = addBox(barrelPivot, 1.05, 0.16, 0.22, accentMat, faceDir * 0.42, 0.22, 0);
  } else if (age === 1 || age === 2) {
    // Brass mortar / sling
    barrelMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1.05, 10), accentMat);
    barrelMesh.rotation.z = -faceDir * (Math.PI / 2.6);
    barrelMesh.position.set(faceDir * 0.35, 0.15, 0);
    barrelPivot.add(barrelMesh);
  } else if (age === 3 || age === 4) {
    // Loudspeaker / Spotlight Cannon
    barrelMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.18, 1.1, 12), accentMat);
    barrelMesh.rotation.z = -faceDir * (Math.PI / 2);
    barrelMesh.position.set(faceDir * 0.45, 0.12, 0);
    barrelPivot.add(barrelMesh);
  } else {
    // Futuristic Laser / Ion / Antimatter Prism Cannon
    addBox(barrelPivot, 0.65, 0.48, 0.58, baseMat, 0, 0.08, 0);
    barrelMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.45, 10), accentMat);
    barrelMesh.rotation.z = -faceDir * (Math.PI / 2);
    barrelMesh.position.set(faceDir * 0.55, 0.12, 0);
    barrelPivot.add(barrelMesh);
  }

  return {
    group,
    barrelPivot,
    barrelMesh,
    muzzlePoint: new THREE.Vector3(faceDir * 1.15, 0.62, 0),
  };
}

// Helper for varied background & midground buildings across every arena
function buildVillageHouse(textures: ProceduralTexturePack, hueColor: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const w = 2.6 + (seed % 3) * 0.45;
  const h = 2.0 + (seed % 2) * 0.55;
  const d = 2.4 + (seed % 2) * 0.4;
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.mudWall,
    color: hueColor,
    roughness: 0.92,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: seed % 2 === 0 ? textures.thatchRoof : textures.roofTiles,
    roughness: 0.88,
  });
  addBox(g, w, h, d, wallMat, 0, h / 2, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 1.35, 4), roofMat);
  roof.position.set(0, h + 0.65, 0);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.08, 1, 0.95);
  roof.castShadow = true;
  g.add(roof);
  // Door & glowing window
  addBox(g, 0.55, 1.05, 0.12, new THREE.MeshStandardMaterial({ color: 0x3b1f0d }), -w * 0.18, 0.52, d / 2 + 0.04);
  addBox(
    g,
    0.52,
    0.52,
    0.1,
    new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xd97706, emissiveIntensity: 0.45 }),
    w * 0.22,
    h * 0.6,
    d / 2 + 0.04
  );
  return g;
}

function buildBungalow(textures: ProceduralTexturePack, wallTint: number, roofTint: number): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: wallTint, roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ map: textures.roofTiles, color: roofTint, roughness: 0.72 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  // Wide single/split-level bungalow body
  addBox(g, 4.6, 2.35, 3.2, wallMat, 0, 1.18, 0);
  // Front veranda overhang + columns
  addBox(g, 4.9, 0.22, 1.1, roofMat, 0, 2.0, 2.0);
  for (let i = -2; i <= 2; i += 2) {
    addCyl(g, 0.1, 0.11, 2.0, 8, trimMat, i * 0.95, 1.0, 2.4);
  }
  // Low hipped tiled roof
  const topRoof = new THREE.Mesh(new THREE.ConeGeometry(3.5, 1.35, 4), roofMat);
  topRoof.position.set(0, 3.02, 0);
  topRoof.rotation.y = Math.PI / 4;
  topRoof.scale.set(1.22, 1, 0.85);
  topRoof.castShadow = true;
  g.add(topRoof);
  // Warm bungalow windows
  const winMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.5 });
  addBox(g, 0.95, 0.7, 0.08, winMat, -1.2, 1.35, 1.62);
  addBox(g, 0.95, 0.7, 0.08, winMat, 1.2, 1.35, 1.62);
  addBox(g, 0.68, 1.25, 0.1, new THREE.MeshStandardMaterial({ color: 0x451a03 }), 0, 0.62, 1.62);
  return g;
}

function buildApartmentFlat(textures: ProceduralTexturePack, floors: number, cool: boolean, tint: number): THREE.Group {
  const g = new THREE.Group();
  const w = 4.2;
  const h = floors * 1.65;
  const d = 3.2;
  const tex = cool ? textures.flatWindowsCool : textures.flatWindowsWarm;
  const wallMat = new THREE.MeshStandardMaterial({ map: tex, color: tint, roughness: 0.62, metalness: 0.12 });
  const slabMat = new THREE.MeshStandardMaterial({ color: cool ? 0x64748b : 0xa8a29e, roughness: 0.8 });
  addBox(g, w, h, d, wallMat, 0, h / 2, 0);
  // Balconies & floor ledges
  for (let f = 1; f < floors; f++) {
    addBox(g, w + 0.3, 0.18, d + 0.35, slabMat, 0, f * 1.65, 0.12, false, true);
  }
  // Rooftop parapet + water tank + solar panel
  addBox(g, w + 0.2, 0.4, d + 0.2, slabMat, 0, h + 0.2, 0);
  addCyl(g, 0.45, 0.45, 0.85, 8, new THREE.MeshStandardMaterial({ color: 0x1e293b }), -1.0, h + 0.8, -0.4);
  const solar = addBox(g, 1.4, 0.08, 0.9, new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.8, roughness: 0.2 }), 0.95, h + 0.55, 0.2);
  solar.rotation.x = 0.3;
  return g;
}

function buildCastleKeep(textures: ProceduralTexturePack, tint: number, domeHex: number): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ map: textures.sandstoneWall, color: tint, roughness: 0.82 });
  const domeMat = new THREE.MeshStandardMaterial({ color: domeHex, roughness: 0.4, metalness: 0.25 });
  addBox(g, 4.6, 5.2, 3.6, wallMat, 0, 2.6, 0);
  // Four corner turrets
  for (const sx of [-2.0, 2.0]) {
    addCyl(g, 0.65, 0.72, 6.4, 10, wallMat, sx, 3.2, 1.2);
    const cone = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 10), domeMat);
    cone.position.set(sx, 6.65, 1.2);
    g.add(cone);
  }
  const mainDome = new THREE.Mesh(new THREE.SphereGeometry(1.3, 14, 10), domeMat);
  mainDome.position.set(0, 5.8, 0);
  g.add(mainDome);
  return g;
}

function buildGlassTower(textures: ProceduralTexturePack, height: number, cyber: boolean): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: cyber ? textures.cyberFacade : textures.studioGlass,
    roughness: 0.2,
    metalness: 0.78,
  });
  addBox(g, 3.6, height, 3.2, mat, 0, height / 2, 0);
  addBox(g, 2.4, 1.4, 2.2, mat, 0, height + 0.7, 0);
  addCyl(g, 0.06, 0.14, 2.8, 8, new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8 }), 0, height + 2.7, 0);
  if (cyber) {
    const band = addBox(
      g,
      3.85,
      0.24,
      3.45,
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 1.8 }),
      0,
      height * 0.72,
      0
    );
    void band;
  }
  return g;
}

function buildDomeHabitat(accentHex: number): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.72 });
  addCyl(g, 2.4, 2.7, 1.0, 14, baseMat, 0, 0.5, 0);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.35, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.45,
      roughness: 0.14,
      metalness: 0.55,
      transparent: true,
      opacity: 0.88,
    })
  );
  dome.position.set(0, 1.0, 0);
  g.add(dome);
  return g;
}

function buildFloatingPalace(accentHex: number): THREE.Group {
  const g = new THREE.Group();
  const marble = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.25, metalness: 0.4 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.82 });
  const glow = new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 1.6 });
  addCyl(g, 2.2, 0.2, 2.4, 8, glow, 0, 4.4, 0);
  addBox(g, 3.8, 2.6, 3.0, marble, 0, 6.8, 0);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.2, 6), gold);
  spire.position.set(0, 9.7, 0);
  g.add(spire);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.14, 8, 28), glow);
  ring.rotation.x = Math.PI / 2.2;
  ring.position.set(0, 6.2, 0);
  g.add(ring);
  return g;
}

export interface EraSceneryResult {
  group: THREE.Group;
  volcanoPeak?: THREE.Vector3;
}

export function buildEraSceneryGroup(age: number, textures: ProceduralTexturePack): EraSceneryResult {
  const group = new THREE.Group();
  let volcanoPeak: THREE.Vector3 | undefined;

  // Era 1 distant erupting volcano
  if (age === 0 || age === 1) {
    const vMat = new THREE.MeshStandardMaterial({ color: 0x3b2824, roughness: 0.96 });
    const volcano = new THREE.Mesh(new THREE.ConeGeometry(16, 22, 12), vMat);
    volcano.position.set(48, 10, -40);
    group.add(volcano);
    const lavaCap = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 3.8, 2.2, 12),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 2.2, roughness: 0.4 })
    );
    lavaCap.position.set(48, 20.6, -40);
    group.add(lavaCap);
    volcanoPeak = new THREE.Vector3(48, 22, -40);
  }

  // Rolling distant hills
  const hillColors = [0x6b4f35, 0x1e5c4a, 0x2f6a3c, 0x4b5563, 0x312e81, 0x0e475c, 0x1e1b4b, 0x3b0764];
  const hillMat = new THREE.MeshStandardMaterial({ color: hillColors[age] ?? 0x334155, roughness: 0.95 });
  for (let i = 0; i < 11; i++) {
    const radius = 8 + (i % 3) * 3.5;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8), hillMat);
    hill.scale.set(1.6, 0.52 + (i % 2) * 0.25, 0.8);
    hill.position.set(-4 + i * 10.8, -1.2, -32 - (i % 3) * 4);
    group.add(hill);
  }

  // Varied architectural skyline across the full lane (Z = -10.5 .. -21)
  const buildingCount = 15;
  for (let i = 0; i < buildingCount; i++) {
    const x = 6.5 + i * 5.8 + ((i * 19) % 10) * 0.14;
    const z = i % 2 === 0 ? -10.8 : -17.5;
    const pick = (i + age * 2) % 4;

    let b: THREE.Group;
    if (age === 0) {
      // Ancient Roots: mud houses, thatched huts, granary bungalows, stone castle watchtower
      b =
        pick === 0
          ? buildVillageHouse(textures, 0xefd5b2, i)
          : pick === 1
            ? buildVillageHouse(textures, 0xd4a373, i + 1)
            : pick === 2
              ? buildBungalow(textures, 0xe7c697, 0xb45309)
              : buildCastleKeep(textures, 0xc29568, 0xd97706);
    } else if (age === 1) {
      // Folk & Bazaar: painted courtyard houses, haveli bungalows, sandstone castles
      b =
        pick === 0
          ? buildCastleKeep(textures, 0xfde68a, 0x10b981)
          : pick === 1
            ? buildBungalow(textures, 0xfef08a, 0x0f766e)
            : pick === 2
              ? buildVillageHouse(textures, 0xfca5a5, i)
              : buildBungalow(textures, 0xa7f3d0, 0xbe123c);
    } else if (age === 2) {
      // Grassroots: village houses, garden bungalows, low brick apartment flats
      b =
        pick === 0
          ? buildBungalow(textures, 0xfef3c7, 0xc2410c)
          : pick === 1
            ? buildApartmentFlat(textures, 3, false, 0xfde68a)
            : pick === 2
              ? buildVillageHouse(textures, 0xd6d3d1, i)
              : buildCastleKeep(textures, 0xe7e5e4, 0x0d9488);
    } else if (age === 3) {
      // Campaign Rally: tall concrete apartment flats, colonial bungalows, rally castles
      b =
        pick === 0
          ? buildApartmentFlat(textures, 4 + (i % 2), false, 0xf5f5f4)
          : pick === 1
            ? buildCastleKeep(textures, 0xe7e5e4, 0xe11d48)
            : pick === 2
              ? buildBungalow(textures, 0xfef2f2, 0xb91c1c)
              : buildApartmentFlat(textures, 3, true, 0xfde68a);
    } else if (age === 4) {
      // Media & Debate: studio glass towers, tall urban flats, broadcast bungalows
      b =
        pick === 0
          ? buildGlassTower(textures, 8.5 + (i % 3) * 2.2, false)
          : pick === 1
            ? buildApartmentFlat(textures, 5, true, 0xe2e8f0)
            : pick === 2
              ? buildBungalow(textures, 0xddd6fe, 0x7e22ce)
              : buildGlassTower(textures, 6.8, false);
    } else if (age === 5) {
      // Digital Future: neon smart flats, cyber towers, smart glass bungalows
      b =
        pick === 0
          ? buildGlassTower(textures, 9.5 + (i % 3) * 2.4, true)
          : pick === 1
            ? buildApartmentFlat(textures, 4, true, 0xbae6fd)
            : pick === 2
              ? buildDomeHabitat(0x22d3ee)
              : buildGlassTower(textures, 7.2, true);
    } else if (age === 6) {
      // Orbital Command: geodesic dome bungalows, elevated habitat flats, steel towers
      b =
        pick === 0
          ? buildDomeHabitat(0x818cf8)
          : pick === 1
            ? buildGlassTower(textures, 10 + (i % 2) * 3, true)
            : pick === 2
              ? buildApartmentFlat(textures, 5, true, 0xc7d2fe)
              : buildDomeHabitat(0xfbbf24);
    } else {
      // Galactic Mythic: floating palaces, star-castles, crystal prism towers
      b =
        pick === 0
          ? buildFloatingPalace(0xfbbf24)
          : pick === 1
            ? buildCastleKeep(textures, 0xe9d5ff, 0xf59e0b)
            : pick === 2
              ? buildFloatingPalace(0xe879f9)
              : buildDomeHabitat(0xc084fc);
    }

    b.position.set(x, 0, z);
    b.scale.setScalar(i % 2 === 0 ? 0.92 : 1.12);
    group.add(b);
  }

  // Roadside trees / lamps / neon pylons for foreground depth
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
  const leafColor = [0x4d7c0f, 0x15803d, 0x16a34a, 0x166534, 0x6b21a8, 0x06b6d4, 0x6366f1, 0xfbbf24][age];
  const leafMat = new THREE.MeshStandardMaterial({
    color: leafColor,
    roughness: age >= 5 ? 0.3 : 0.85,
    emissive: age >= 5 ? leafColor : 0x000000,
    emissiveIntensity: age >= 5 ? 0.65 : 0,
  });
  for (let i = 0; i < 20; i++) {
    const px = 4 + i * 4.7;
    const pz = i % 2 === 0 ? -5.8 : -7.6;
    if (age <= 3) {
      addCyl(group, 0.14, 0.22, 1.5, 6, trunkMat, px, 0.75, pz, false);
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.88 + (i % 2) * 0.2, 0), leafMat);
      canopy.position.set(px, 2.05, pz);
      canopy.castShadow = false;
      group.add(canopy);
    } else {
      // Glowing modern/futuristic streetlamp or energy pylon
      addCyl(group, 0.08, 0.12, 3.2, 6, new THREE.MeshStandardMaterial({ color: 0x334155 }), px, 1.6, pz, false);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), leafMat);
      orb.position.set(px, 3.35, pz);
      group.add(orb);
    }
  }

  return { group, volcanoPeak };
}
