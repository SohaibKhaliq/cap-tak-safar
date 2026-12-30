import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function drawLeafEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fill: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fill;

  // Center upright leaf
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.bezierCurveTo(size * 0.48, -size * 0.42, size * 0.36, size * 0.2, 0, size * 0.45);
  ctx.bezierCurveTo(-size * 0.36, size * 0.2, -size * 0.48, -size * 0.42, 0, -size);
  ctx.fill();

  // Left angled leaf
  ctx.save();
  ctx.rotate(-0.68);
  ctx.translate(-size * 0.14, size * 0.18);
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.72);
  ctx.bezierCurveTo(size * 0.34, -size * 0.28, size * 0.25, size * 0.22, 0, size * 0.36);
  ctx.bezierCurveTo(-size * 0.25, size * 0.22, -size * 0.34, -size * 0.28, 0, -size * 0.72);
  ctx.fill();
  ctx.restore();

  // Right angled leaf
  ctx.save();
  ctx.rotate(0.68);
  ctx.translate(size * 0.14, size * 0.18);
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.72);
  ctx.bezierCurveTo(size * 0.34, -size * 0.28, size * 0.25, size * 0.22, 0, size * 0.36);
  ctx.bezierCurveTo(-size * 0.25, size * 0.22, -size * 0.34, -size * 0.28, 0, -size * 0.72);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

export interface ProceduralTextures {
  deliveryBox: THREE.CanvasTexture;
  bottleLabel: THREE.CanvasTexture;
  helmetLeaf: THREE.CanvasTexture;
  curbStripes: THREE.CanvasTexture;
  speedBreaker: THREE.CanvasTexture;
  nakaBar: THREE.CanvasTexture;
  constructionBoard: THREE.CanvasTexture;
  archSign: THREE.CanvasTexture;
  awningRed: THREE.CanvasTexture;
  awningGreen: THREE.CanvasTexture;
  awningGold: THREE.CanvasTexture;
  pothole: THREE.CanvasTexture;
  mud: THREE.CanvasTexture;
  rainPuddle: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  shadowBlob: THREE.CanvasTexture;
}

export function createProceduralTextures(): ProceduralTextures {
  // 1. Zulfaya red delivery box face
  const [boxC, boxCtx] = makeCanvas(512, 512);
  const bg = boxCtx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#c81d25');
  bg.addColorStop(0.55, '#a2141b');
  bg.addColorStop(1, '#750c12');
  boxCtx.fillStyle = bg;
  boxCtx.fillRect(0, 0, 512, 512);

  // Subtle stitched/leather panel border
  boxCtx.strokeStyle = 'rgba(243, 246, 238, 0.28)';
  boxCtx.lineWidth = 6;
  boxCtx.strokeRect(24, 24, 464, 464);
  boxCtx.strokeStyle = 'rgba(200, 240, 74, 0.35)';
  boxCtx.lineWidth = 2;
  boxCtx.strokeRect(36, 36, 440, 440);

  drawLeafEmblem(boxCtx, 256, 178, 76, '#f3d8a0');

  boxCtx.fillStyle = '#f3f6ee';
  boxCtx.textAlign = 'center';
  boxCtx.font = '800 66px "Playfair Display", Georgia, serif';
  boxCtx.fillText('ZULFAYA', 256, 318);
  boxCtx.fillStyle = '#f6dfb2';
  boxCtx.font = '700 40px "Plus Jakarta Sans", system-ui, sans-serif';
  boxCtx.fillText('HAIR OIL', 256, 376);
  boxCtx.fillStyle = 'rgba(243,246,238,0.8)';
  boxCtx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
  boxCtx.fillText('145ml  •  BOTANICS', 256, 424);

  const deliveryBox = new THREE.CanvasTexture(boxC);
  deliveryBox.colorSpace = THREE.SRGBColorSpace;

  // 2. Curved cream bottle label wrap
  const [lblC, lblCtx] = makeCanvas(512, 256);
  lblCtx.fillStyle = '#f3f6ee';
  lblCtx.fillRect(0, 0, 512, 256);
  // Subtle warm paper shading
  const lg = lblCtx.createLinearGradient(0, 0, 0, 256);
  lg.addColorStop(0, '#eef1e6');
  lg.addColorStop(0.5, '#f8f8f1');
  lg.addColorStop(1, '#e1e5d6');
  lblCtx.fillStyle = lg;
  lblCtx.fillRect(0, 0, 512, 256);
  // Top & bottom deep green trims
  lblCtx.fillStyle = '#173322';
  lblCtx.fillRect(0, 0, 512, 16);
  lblCtx.fillRect(0, 240, 512, 16);
  lblCtx.fillStyle = '#c8f04a';
  lblCtx.fillRect(0, 16, 512, 5);
  lblCtx.fillRect(0, 235, 512, 5);

  // Repeat label on front & back of cylinder wrap
  [128, 384].forEach((cx) => {
    drawLeafEmblem(lblCtx, cx, 78, 34, '#2f7a2c');
    lblCtx.fillStyle = '#173322';
    lblCtx.textAlign = 'center';
    lblCtx.font = '800 38px "Playfair Display", Georgia, serif';
    lblCtx.fillText('ZULFAYA', cx, 146);
    lblCtx.fillStyle = '#8b151b';
    lblCtx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
    lblCtx.fillText('Hair Oil', cx, 178);
    lblCtx.fillStyle = '#173322';
    lblCtx.font = '800 24px "Plus Jakarta Sans", system-ui, sans-serif';
    lblCtx.fillText('145ml', cx, 214);
  });
  const bottleLabel = new THREE.CanvasTexture(lblC);
  bottleLabel.colorSpace = THREE.SRGBColorSpace;

  // 3. Helmet leaf decal
  const [hlC, hlCtx] = makeCanvas(256, 256);
  hlCtx.fillStyle = '#479d27';
  hlCtx.fillRect(0, 0, 256, 256);
  const hg = hlCtx.createRadialGradient(100, 80, 10, 128, 128, 170);
  hg.addColorStop(0, '#7de042');
  hg.addColorStop(0.55, '#469e24');
  hg.addColorStop(1, '#1d5618');
  hlCtx.fillStyle = hg;
  hlCtx.fillRect(0, 0, 256, 256);
  drawLeafEmblem(hlCtx, 128, 128, 52, '#f3f6ee');
  const helmetLeaf = new THREE.CanvasTexture(hlC);
  helmetLeaf.colorSpace = THREE.SRGBColorSpace;

  // 4. Lahore painted yellow & black curb stripes
  const [curbC, curbCtx] = makeCanvas(512, 64);
  for (let i = 0; i < 8; i++) {
    curbCtx.fillStyle = i % 2 === 0 ? '#e6ad24' : '#262925';
    curbCtx.fillRect(i * 64, 0, 64, 64);
  }
  // Subtle grime
  curbCtx.fillStyle = 'rgba(72, 48, 28, 0.22)';
  curbCtx.fillRect(0, 42, 512, 22);
  const curbStripes = new THREE.CanvasTexture(curbC);
  curbStripes.wrapS = THREE.RepeatWrapping;
  curbStripes.wrapT = THREE.RepeatWrapping;
  curbStripes.repeat.set(6, 1);
  curbStripes.colorSpace = THREE.SRGBColorSpace;

  // 5. Speed breaker yellow/black chevron stripes
  const [sbC, sbCtx] = makeCanvas(512, 128);
  sbCtx.fillStyle = '#33302b';
  sbCtx.fillRect(0, 0, 512, 128);
  sbCtx.fillStyle = '#f0b829';
  for (let i = -2; i < 10; i++) {
    sbCtx.beginPath();
    sbCtx.moveTo(i * 64, 0);
    sbCtx.lineTo(i * 64 + 34, 0);
    sbCtx.lineTo(i * 64 + 62, 128);
    sbCtx.lineTo(i * 64 + 28, 128);
    sbCtx.closePath();
    sbCtx.fill();
  }
  sbCtx.fillStyle = 'rgba(30,22,15,0.2)';
  sbCtx.fillRect(0, 0, 512, 18);
  sbCtx.fillRect(0, 110, 512, 18);
  const speedBreaker = new THREE.CanvasTexture(sbC);
  speedBreaker.colorSpace = THREE.SRGBColorSpace;

  // 6. Traffic naka yellow/black police barrier
  const [nkC, nkCtx] = makeCanvas(512, 160);
  nkCtx.fillStyle = '#e7b11f';
  nkCtx.fillRect(0, 0, 512, 160);
  nkCtx.fillStyle = '#181a18';
  for (let i = -1; i < 8; i++) {
    nkCtx.beginPath();
    nkCtx.moveTo(i * 78, 0);
    nkCtx.lineTo(i * 78 + 38, 0);
    nkCtx.lineTo(i * 78 + 10, 160);
    nkCtx.lineTo(i * 78 - 28, 160);
    nkCtx.closePath();
    nkCtx.fill();
  }
  nkCtx.fillStyle = '#173322';
  nkCtx.fillRect(72, 42, 368, 76);
  nkCtx.strokeStyle = '#f3f6ee';
  nkCtx.lineWidth = 4;
  nkCtx.strokeRect(76, 46, 360, 68);
  nkCtx.fillStyle = '#f3f6ee';
  nkCtx.textAlign = 'center';
  nkCtx.font = '800 42px "Plus Jakarta Sans", sans-serif';
  nkCtx.fillText('TRAFFIC NAKA', 256, 95);
  const nakaBar = new THREE.CanvasTexture(nkC);
  nakaBar.colorSpace = THREE.SRGBColorSpace;

  // 7. Construction diversion red/white board
  const [cnC, cnCtx] = makeCanvas(512, 160);
  cnCtx.fillStyle = '#c82026';
  cnCtx.fillRect(0, 0, 512, 160);
  cnCtx.fillStyle = '#f3f6ee';
  for (let i = -1; i < 8; i++) {
    cnCtx.beginPath();
    cnCtx.moveTo(i * 80, 0);
    cnCtx.lineTo(i * 80 + 38, 0);
    cnCtx.lineTo(i * 80 + 70, 160);
    cnCtx.lineTo(i * 80 + 32, 160);
    cnCtx.closePath();
    cnCtx.fill();
  }
  cnCtx.fillStyle = '#7e1217';
  cnCtx.fillRect(58, 42, 396, 76);
  cnCtx.strokeStyle = '#f3d8a0';
  cnCtx.lineWidth = 4;
  cnCtx.strokeRect(62, 46, 388, 68);
  cnCtx.fillStyle = '#f3f6ee';
  cnCtx.textAlign = 'center';
  cnCtx.font = '800 38px "Plus Jakarta Sans", sans-serif';
  cnCtx.fillText('KAAM JAARI HAI', 256, 94);
  const constructionBoard = new THREE.CanvasTexture(cnC);
  constructionBoard.colorSpace = THREE.SRGBColorSpace;

  // 8. Destination Zulfaya Arch signboard
  const [arC, arCtx] = makeCanvas(1024, 256);
  const ag = arCtx.createLinearGradient(0, 0, 0, 256);
  ag.addColorStop(0, '#1e462d');
  ag.addColorStop(1, '#102618');
  arCtx.fillStyle = ag;
  arCtx.fillRect(0, 0, 1024, 256);
  arCtx.strokeStyle = '#d9b45a';
  arCtx.lineWidth = 10;
  arCtx.strokeRect(14, 14, 996, 228);
  arCtx.strokeStyle = '#c8f04a';
  arCtx.lineWidth = 3;
  arCtx.strokeRect(28, 28, 968, 200);
  drawLeafEmblem(arCtx, 130, 128, 56, '#c8f04a');
  drawLeafEmblem(arCtx, 894, 128, 56, '#c8f04a');
  arCtx.textAlign = 'center';
  arCtx.fillStyle = '#f3f6ee';
  arCtx.font = '800 84px "Playfair Display", Georgia, serif';
  arCtx.fillText('ZULFAYA BOTANICS', 512, 132);
  arCtx.fillStyle = '#c8f04a';
  arCtx.font = '800 36px "Plus Jakarta Sans", sans-serif';
  arCtx.fillText('MANZIL  •  CAP MIL GAYA!', 512, 196);
  const archSign = new THREE.CanvasTexture(arC);
  archSign.colorSpace = THREE.SRGBColorSpace;

  // 9. Striped awnings
  const makeAwning = (c1: string, c2: string) => {
    const [c, ctx] = makeCanvas(256, 128);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? c1 : c2;
      ctx.fillRect(i * 32, 0, 32, 128);
    }
    const gr = ctx.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(0,0,0,0.08)');
    gr.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 256, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const awningRed = makeAwning('#b94832', '#ebd8be');
  const awningGreen = makeAwning('#1e6e58', '#d7e2d1');
  const awningGold = makeAwning('#c88a2b', '#f2e3c2');

  // 10. Pothole crater
  const [phC, phCtx] = makeCanvas(256, 256);
  phCtx.clearRect(0, 0, 256, 256);
  const pr = phCtx.createRadialGradient(128, 128, 18, 128, 128, 118);
  pr.addColorStop(0, 'rgba(18, 16, 14, 0.98)');
  pr.addColorStop(0.55, 'rgba(34, 28, 22, 0.94)');
  pr.addColorStop(0.76, 'rgba(92, 68, 48, 0.8)');
  pr.addColorStop(1, 'rgba(92, 68, 48, 0)');
  phCtx.fillStyle = pr;
  phCtx.beginPath();
  phCtx.ellipse(128, 128, 118, 86, 0.08, 0, Math.PI * 2);
  phCtx.fill();
  // Murky water sheen inside
  phCtx.fillStyle = 'rgba(72, 96, 108, 0.55)';
  phCtx.beginPath();
  phCtx.ellipse(122, 134, 72, 42, -0.1, 0, Math.PI * 2);
  phCtx.fill();
  phCtx.strokeStyle = 'rgba(205, 225, 232, 0.5)';
  phCtx.lineWidth = 4;
  phCtx.beginPath();
  phCtx.ellipse(110, 122, 42, 16, -0.15, 0, Math.PI * 2);
  phCtx.stroke();
  const pothole = new THREE.CanvasTexture(phC);
  pothole.colorSpace = THREE.SRGBColorSpace;

  // 11. Mud slick
  const [mdC, mdCtx] = makeCanvas(256, 256);
  const mr = mdCtx.createRadialGradient(128, 128, 20, 128, 128, 118);
  mr.addColorStop(0, 'rgba(78, 46, 22, 0.96)');
  mr.addColorStop(0.6, 'rgba(96, 62, 30, 0.88)');
  mr.addColorStop(0.84, 'rgba(110, 72, 36, 0.5)');
  mr.addColorStop(1, 'rgba(110, 72, 36, 0)');
  mdCtx.fillStyle = mr;
  mdCtx.beginPath();
  mdCtx.ellipse(128, 128, 114, 96, 0.25, 0, Math.PI * 2);
  mdCtx.fill();
  mdCtx.fillStyle = 'rgba(165, 122, 76, 0.35)';
  mdCtx.beginPath();
  mdCtx.ellipse(105, 102, 42, 18, -0.3, 0, Math.PI * 2);
  mdCtx.fill();
  const mud = new THREE.CanvasTexture(mdC);
  mud.colorSpace = THREE.SRGBColorSpace;

  // 12. Rain puddle
  const [rpC, rpCtx] = makeCanvas(256, 256);
  const rpr = rpCtx.createRadialGradient(128, 128, 10, 128, 128, 120);
  rpr.addColorStop(0, 'rgba(84, 122, 148, 0.68)');
  rpr.addColorStop(0.68, 'rgba(62, 92, 112, 0.42)');
  rpr.addColorStop(1, 'rgba(62, 92, 112, 0)');
  rpCtx.fillStyle = rpr;
  rpCtx.beginPath();
  rpCtx.ellipse(128, 128, 118, 92, 0.1, 0, Math.PI * 2);
  rpCtx.fill();
  rpCtx.strokeStyle = 'rgba(220, 240, 255, 0.45)';
  rpCtx.lineWidth = 3;
  rpCtx.beginPath();
  rpCtx.ellipse(128, 128, 62, 38, 0, 0, Math.PI * 2);
  rpCtx.stroke();
  const rainPuddle = new THREE.CanvasTexture(rpC);
  rainPuddle.colorSpace = THREE.SRGBColorSpace;

  // 13. Soft radial glow sprite
  const [glC, glCtx] = makeCanvas(128, 128);
  const gg = glCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  gg.addColorStop(0, 'rgba(255,255,255,1)');
  gg.addColorStop(0.35, 'rgba(255,245,200,0.65)');
  gg.addColorStop(1, 'rgba(255,210,120,0)');
  glCtx.fillStyle = gg;
  glCtx.fillRect(0, 0, 128, 128);
  const softGlow = new THREE.CanvasTexture(glC);

  // 14. Ground contact shadow blob
  const [shC, shCtx] = makeCanvas(128, 128);
  const sg = shCtx.createRadialGradient(64, 64, 12, 64, 64, 60);
  sg.addColorStop(0, 'rgba(20, 12, 6, 0.62)');
  sg.addColorStop(0.55, 'rgba(20, 12, 6, 0.30)');
  sg.addColorStop(1, 'rgba(20, 12, 6, 0)');
  shCtx.fillStyle = sg;
  shCtx.fillRect(0, 0, 128, 128);
  const shadowBlob = new THREE.CanvasTexture(shC);

  return {
    deliveryBox,
    bottleLabel,
    helmetLeaf,
    curbStripes,
    speedBreaker,
    nakaBar,
    constructionBoard,
    archSign,
    awningRed,
    awningGreen,
    awningGold,
    pothole,
    mud,
    rainPuddle,
    softGlow,
    shadowBlob,
  };
}
