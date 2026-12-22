import * as THREE from 'three';

export interface ProceduralTexturePack {
  brickWall: THREE.CanvasTexture;
  stoneWall: THREE.CanvasTexture;
  sandstoneWall: THREE.CanvasTexture;
  mudWall: THREE.CanvasTexture;
  roofTiles: THREE.CanvasTexture;
  thatchRoof: THREE.CanvasTexture;
  flatWindowsWarm: THREE.CanvasTexture;
  flatWindowsCool: THREE.CanvasTexture;
  studioGlass: THREE.CanvasTexture;
  cyberFacade: THREE.CanvasTexture;
  roadDirt: THREE.CanvasTexture;
  roadAsphalt: THREE.CanvasTexture;
  roadCyber: THREE.CanvasTexture;
  grassGround: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  cracks: THREE.CanvasTexture;
  voteSign: THREE.CanvasTexture;
  breakingNews: THREE.CanvasTexture;
  modiPlate: THREE.CanvasTexture;
  rahulPlate: THREE.CanvasTexture;
  createSkyTexture: (top: string, mid: string, bot: string, stars?: boolean) => THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, anisotropy);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(anisotropy = 4): ProceduralTexturePack {
  const tracked: THREE.CanvasTexture[] = [];
  const track = (t: THREE.CanvasTexture) => {
    tracked.push(t);
    return t;
  };

  // 1. Brick Wall
  const [brickC, bCtx] = makeCanvas(256, 256);
  bCtx.fillStyle = '#5c4338';
  bCtx.fillRect(0, 0, 256, 256);
  const bH = 32;
  const bW = 64;
  for (let row = 0; row < 8; row++) {
    const offset = row % 2 === 0 ? 0 : -32;
    for (let col = 0; col < 5; col++) {
      const shade = 135 + ((row * 17 + col * 31) % 36);
      const red = Math.min(255, shade + 24);
      const grn = Math.max(0, shade - 35);
      const blu = Math.max(0, shade - 55);
      bCtx.fillStyle = `rgb(${red},${grn},${blu})`;
      bCtx.fillRect(offset + col * bW + 2, row * bH + 2, bW - 4, bH - 4);
    }
  }
  const brickWall = track(finalizeTexture(brickC, 2, 2, anisotropy));

  // 2. Stone Wall
  const [stoneC, sCtx] = makeCanvas(256, 256);
  sCtx.fillStyle = '#47433d';
  sCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 6; row++) {
    const y = row * 42;
    const off = (row % 2) * 34;
    for (let col = -1; col < 5; col++) {
      const v = 112 + ((row * 29 + col * 19 + 40) % 44);
      sCtx.fillStyle = `rgb(${v + 8},${v + 2},${v - 8})`;
      sCtx.fillRect(col * 68 + off + 3, y + 3, 62, 36);
    }
  }
  const stoneWall = track(finalizeTexture(stoneC, 2, 2, anisotropy));

  // 3. Sandstone Wall (warm royal forts & castles)
  const [sandC, saCtx] = makeCanvas(256, 256);
  saCtx.fillStyle = '#8b5a36';
  saCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const off = (row % 2) * 32;
    for (let col = -1; col < 5; col++) {
      const v = 175 + ((row * 13 + col * 23) % 34);
      saCtx.fillStyle = `rgb(${v + 28},${v - 18},${v - 62})`;
      saCtx.fillRect(col * 64 + off + 2, row * 32 + 2, 60, 28);
    }
  }
  const sandstoneWall = track(finalizeTexture(sandC, 2, 2, anisotropy));

  // 4. Mud Plaster Wall (village houses & huts)
  const [mudC, mCtx] = makeCanvas(256, 256);
  mCtx.fillStyle = '#b98f66';
  mCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const sz = 6 + (i % 14);
    mCtx.fillStyle = i % 2 === 0 ? 'rgba(130, 92, 58, 0.16)' : 'rgba(235, 204, 162, 0.14)';
    mCtx.fillRect(x, y, sz, sz * 0.7);
  }
  const mudWall = track(finalizeTexture(mudC, 1, 1, anisotropy));

  // 5. Terracotta Roof Tiles
  const [tileC, tCtx] = makeCanvas(256, 256);
  tCtx.fillStyle = '#7c2d12';
  tCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const x = col * 32;
      const y = row * 32;
      tCtx.fillStyle = (row + col) % 2 === 0 ? '#b45309' : '#9a3412';
      tCtx.beginPath();
      tCtx.arc(x + 16, y + 18, 15, Math.PI, 0, false);
      tCtx.lineTo(x + 31, y + 32);
      tCtx.lineTo(x + 1, y + 32);
      tCtx.closePath();
      tCtx.fill();
      tCtx.strokeStyle = 'rgba(40,15,5,0.45)';
      tCtx.stroke();
    }
  }
  const roofTiles = track(finalizeTexture(tileC, 2, 1.5, anisotropy));

  // 6. Thatch Roof
  const [thatchC, thCtx] = makeCanvas(256, 256);
  thCtx.fillStyle = '#a16207';
  thCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    thCtx.strokeStyle = i % 3 === 0 ? '#ca8a04' : i % 3 === 1 ? '#713f12' : '#eab308';
    thCtx.lineWidth = 2;
    thCtx.beginPath();
    thCtx.moveTo(x, y);
    thCtx.lineTo(x + ((i % 7) - 3), y + 18 + (i % 10));
    thCtx.stroke();
  }
  const thatchRoof = track(finalizeTexture(thatchC, 2, 1.5, anisotropy));

  // 7. Apartment Flat Windows (Warm concrete/beige residential flats)
  const [fwC, fwCtx] = makeCanvas(256, 256);
  fwCtx.fillStyle = '#cfc5b4';
  fwCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 6; r++) {
    fwCtx.fillStyle = 'rgba(60,55,48,0.22)';
    fwCtx.fillRect(0, r * 42 + 34, 256, 6);
    for (let c = 0; c < 4; c++) {
      const lit = (r * 7 + c * 11) % 3 !== 0;
      fwCtx.fillStyle = '#2d3748';
      fwCtx.fillRect(c * 64 + 12, r * 42 + 8, 40, 24);
      fwCtx.fillStyle = lit ? '#fde68a' : '#4a5568';
      fwCtx.fillRect(c * 64 + 15, r * 42 + 11, 16, 18);
      fwCtx.fillStyle = lit ? '#fbbf24' : '#334155';
      fwCtx.fillRect(c * 64 + 34, r * 42 + 11, 15, 18);
    }
  }
  const flatWindowsWarm = track(finalizeTexture(fwC, 1, 1, anisotropy));

  // 8. Apartment Flat Windows (Cool teal/blue urban flats)
  const [fcC, fcCtx] = makeCanvas(256, 256);
  fcCtx.fillStyle = '#94a3b8';
  fcCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 6; r++) {
    fcCtx.fillStyle = 'rgba(15,23,42,0.26)';
    fcCtx.fillRect(0, r * 42 + 35, 256, 5);
    for (let c = 0; c < 4; c++) {
      const lit = (r * 5 + c * 13) % 2 === 0;
      fcCtx.fillStyle = '#0f172a';
      fcCtx.fillRect(c * 64 + 10, r * 42 + 7, 44, 24);
      fcCtx.fillStyle = lit ? '#bae6fd' : '#1e293b';
      fcCtx.fillRect(c * 64 + 13, r * 42 + 10, 38, 18);
    }
  }
  const flatWindowsCool = track(finalizeTexture(fcC, 1, 1, anisotropy));

  // 9. Studio Glass Curtain Wall
  const [sgC, sgCtx] = makeCanvas(256, 256);
  const sGrad = sgCtx.createLinearGradient(0, 0, 256, 256);
  sGrad.addColorStop(0, '#312e81');
  sGrad.addColorStop(0.5, '#4c1d95');
  sGrad.addColorStop(1, '#1e1b4b');
  sgCtx.fillStyle = sGrad;
  sgCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r * 3 + c * 7) % 5 === 0) {
        sgCtx.fillStyle = 'rgba(232,121,249,0.5)';
        sgCtx.fillRect(c * 32 + 3, r * 32 + 3, 26, 26);
      } else {
        sgCtx.fillStyle = 'rgba(148,163,184,0.16)';
        sgCtx.fillRect(c * 32 + 3, r * 32 + 3, 26, 26);
      }
    }
  }
  const studioGlass = track(finalizeTexture(sgC, 1, 2, anisotropy));

  // 10. Cyber Smart-City Facade
  const [cyC, cyCtx] = makeCanvas(256, 256);
  cyCtx.fillStyle = '#0f172a';
  cyCtx.fillRect(0, 0, 256, 256);
  cyCtx.strokeStyle = 'rgba(34,211,238,0.4)';
  cyCtx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    cyCtx.strokeRect(i * 32 + 2, 0, 28, 256);
    const bandY = (i * 47) % 240;
    cyCtx.fillStyle = i % 2 === 0 ? 'rgba(34,211,238,0.7)' : 'rgba(244,63,94,0.5)';
    cyCtx.fillRect(i * 32 + 6, bandY, 20, 8);
    cyCtx.fillStyle = 'rgba(103,232,249,0.35)';
    cyCtx.fillRect(i * 32 + 6, (bandY + 90) % 240, 20, 14);
  }
  const cyberFacade = track(finalizeTexture(cyC, 1, 2, anisotropy));

  // 11. Dirt / Cobble Road
  const [rdC, rdCtx] = makeCanvas(256, 256);
  rdCtx.fillStyle = '#92704b';
  rdCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = (i * 61) % 256;
    const y = (i * 113) % 256;
    const r = 2 + (i % 6);
    rdCtx.fillStyle = i % 2 === 0 ? 'rgba(110,76,44,0.28)' : 'rgba(196,164,124,0.22)';
    rdCtx.beginPath();
    rdCtx.arc(x, y, r, 0, Math.PI * 2);
    rdCtx.fill();
  }
  const roadDirt = track(finalizeTexture(rdC, 24, 1, anisotropy));

  // 12. Asphalt Road
  const [raC, raCtx] = makeCanvas(256, 256);
  raCtx.fillStyle = '#2a2e35';
  raCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1100; i++) {
    const x = (i * 89) % 256;
    const y = (i * 41) % 256;
    raCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
    raCtx.fillRect(x, y, 2, 2);
  }
  raCtx.fillStyle = '#facc15';
  for (let x = 8; x < 256; x += 64) {
    raCtx.fillRect(x, 122, 34, 10);
  }
  const roadAsphalt = track(finalizeTexture(raC, 20, 1, anisotropy));

  // 13. Cyber / Space Road
  const [rcC, rcCtx] = makeCanvas(256, 256);
  rcCtx.fillStyle = '#0f172a';
  rcCtx.fillRect(0, 0, 256, 256);
  rcCtx.strokeStyle = 'rgba(34,211,238,0.35)';
  rcCtx.lineWidth = 3;
  for (let i = 0; i < 256; i += 64) {
    rcCtx.beginPath();
    rcCtx.moveTo(i, 0);
    rcCtx.lineTo(i, 256);
    rcCtx.stroke();
    rcCtx.beginPath();
    rcCtx.moveTo(0, i);
    rcCtx.lineTo(256, i);
    rcCtx.stroke();
  }
  rcCtx.fillStyle = 'rgba(251,191,36,0.65)';
  rcCtx.fillRect(0, 124, 256, 8);
  const roadCyber = track(finalizeTexture(rcC, 22, 1, anisotropy));

  // 14. Grass / Terrain Grain
  const [grC, grCtx] = makeCanvas(256, 256);
  grCtx.fillStyle = '#cbd5e1';
  grCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const x = (i * 47) % 256;
    const y = (i * 93) % 256;
    const v = 185 + (i % 55);
    grCtx.fillStyle = `rgba(${v},${v},${v},0.4)`;
    grCtx.fillRect(x, y, 4, 4);
  }
  const grassGround = track(finalizeTexture(grC, 18, 18, anisotropy));

  // 15. Soft Contact Shadow Blob
  const [csC, csCtx] = makeCanvas(128, 128);
  const csGrad = csCtx.createRadialGradient(64, 64, 8, 64, 64, 58);
  csGrad.addColorStop(0, 'rgba(0,0,0,0.52)');
  csGrad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  csGrad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = track(new THREE.CanvasTexture(csC));
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 16. Soft Glow Sprite
  const [glC, glCtx] = makeCanvas(128, 128);
  const glGrad = glCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  glGrad.addColorStop(0, 'rgba(255,255,255,1)');
  glGrad.addColorStop(0.28, 'rgba(255,255,255,0.65)');
  glGrad.addColorStop(0.65, 'rgba(255,255,255,0.16)');
  glGrad.addColorStop(1, 'rgba(255,255,255,0)');
  glCtx.fillStyle = glGrad;
  glCtx.fillRect(0, 0, 128, 128);
  const glowSprite = track(new THREE.CanvasTexture(glC));
  glowSprite.colorSpace = THREE.SRGBColorSpace;

  // 17. Crack Decal Overlay for Progressive Base Damage
  const [crC, crCtx] = makeCanvas(256, 256);
  crCtx.clearRect(0, 0, 256, 256);
  crCtx.strokeStyle = 'rgba(15, 10, 8, 0.88)';
  crCtx.lineCap = 'round';
  crCtx.lineJoin = 'round';
  const drawCrackBranch = (x: number, y: number, ang: number, len: number, width: number, depth: number) => {
    if (depth <= 0 || len < 10) return;
    const nx = x + Math.cos(ang) * len;
    const ny = y + Math.sin(ang) * len;
    crCtx.lineWidth = width;
    crCtx.beginPath();
    crCtx.moveTo(x, y);
    crCtx.lineTo((x + nx) / 2 + Math.sin(ang * 3) * 6, (y + ny) / 2 + Math.cos(ang * 2) * 5);
    crCtx.lineTo(nx, ny);
    crCtx.stroke();
    drawCrackBranch(nx, ny, ang + 0.55, len * 0.65, width * 0.7, depth - 1);
    drawCrackBranch(nx, ny, ang - 0.5, len * 0.6, width * 0.65, depth - 1);
  };
  drawCrackBranch(128, 128, -1.2, 54, 6, 3);
  drawCrackBranch(128, 128, 0.8, 52, 6, 3);
  drawCrackBranch(128, 128, 2.4, 48, 5, 3);
  drawCrackBranch(128, 128, -2.6, 44, 5, 2);
  const cracks = track(new THREE.CanvasTexture(crC));
  cracks.colorSpace = THREE.SRGBColorSpace;

  // 18. Polling Booth "VOTE HERE" Sign
  const [vsC, vsCtx] = makeCanvas(512, 160);
  vsCtx.fillStyle = '#0f172a';
  vsCtx.fillRect(0, 0, 512, 160);
  vsCtx.fillStyle = '#f59e0b';
  vsCtx.fillRect(0, 0, 512, 18);
  vsCtx.fillStyle = '#14b8a6';
  vsCtx.fillRect(0, 142, 512, 18);
  vsCtx.fillStyle = '#fef08a';
  vsCtx.font = '900 68px sans-serif';
  vsCtx.textAlign = 'center';
  vsCtx.textBaseline = 'middle';
  vsCtx.fillText('VOTE HERE', 256, 82);
  const voteSign = track(new THREE.CanvasTexture(vsC));
  voteSign.colorSpace = THREE.SRGBColorSpace;

  // 19. Media Broadcast Mech "BREAKING NEWS" Ticker
  const [bnC, bnCtx] = makeCanvas(512, 256);
  bnCtx.fillStyle = '#991b1b';
  bnCtx.fillRect(0, 0, 512, 256);
  bnCtx.fillStyle = '#facc15';
  bnCtx.fillRect(0, 0, 512, 74);
  bnCtx.fillStyle = '#09090b';
  bnCtx.font = '900 54px sans-serif';
  bnCtx.textAlign = 'center';
  bnCtx.textBaseline = 'middle';
  bnCtx.fillText('BREAKING', 256, 40);
  bnCtx.fillStyle = '#ffffff';
  bnCtx.font = '900 66px sans-serif';
  bnCtx.fillText('LIVE TV!', 256, 146);
  bnCtx.fillStyle = '#fef08a';
  bnCtx.fillRect(0, 206, 512, 50);
  bnCtx.fillStyle = '#b91c1c';
  bnCtx.font = '900 28px sans-serif';
  bnCtx.fillText('WHO WINS THE BOOTH?!', 256, 232);
  const breakingNews = track(new THREE.CanvasTexture(bnC));
  breakingNews.colorSpace = THREE.SRGBColorSpace;

  // 20. Leader Balcony Nameplates
  const makeLeaderPlate = (title: string, sub: string, bg: string, border: string, fg: string) => {
    const [pc, pCtx] = makeCanvas(512, 160);
    pCtx.fillStyle = bg;
    pCtx.fillRect(0, 0, 512, 160);
    pCtx.strokeStyle = border;
    pCtx.lineWidth = 14;
    pCtx.strokeRect(7, 7, 498, 146);
    pCtx.fillStyle = fg;
    pCtx.font = '900 72px sans-serif';
    pCtx.textAlign = 'center';
    pCtx.textBaseline = 'middle';
    pCtx.fillText(title, 256, 66);
    pCtx.fillStyle = '#fefce8';
    pCtx.font = '800 32px sans-serif';
    pCtx.fillText(sub, 256, 124);
    const tex = track(new THREE.CanvasTexture(pc));
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const modiPlate = makeLeaderPlate('MODI JI', 'MITRON!', '#7c2d12', '#fbbf24', '#fde047');
  const rahulPlate = makeLeaderPlate('RAHUL', 'YATRA!', '#0f766e', '#5eead4', '#ccfbf1');

  const createSkyTexture = (top: string, mid: string, bot: string, stars = false) => {
    const [sc, ctx] = makeCanvas(512, 512);
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, top);
    g.addColorStop(0.54, mid);
    g.addColorStop(0.88, bot);
    g.addColorStop(1, bot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    if (stars) {
      for (let i = 0; i < 240; i++) {
        const sx = (i * 193.7) % 512;
        const sy = (i * 79.3) % 300;
        const r = 0.7 + (i % 3) * 0.55;
        ctx.fillStyle = `rgba(255,255,255,${0.4 + ((i * 17) % 60) / 100})`;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const t = new THREE.CanvasTexture(sc);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };

  return {
    brickWall,
    stoneWall,
    sandstoneWall,
    mudWall,
    roofTiles,
    thatchRoof,
    flatWindowsWarm,
    flatWindowsCool,
    studioGlass,
    cyberFacade,
    roadDirt,
    roadAsphalt,
    roadCyber,
    grassGround,
    contactShadow,
    glowSprite,
    cracks,
    voteSign,
    breakingNews,
    modiPlate,
    rahulPlate,
    createSkyTexture,
    dispose: () => {
      for (const tex of tracked) tex.dispose();
    },
  };
}
