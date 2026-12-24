import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const AGENT_THEMES = {
  antigravity: {
    id: 'antigravity',
    name: 'Antigravity',
    shortName: 'AGY',
    landName: 'ANTIGRAVITY LAND',
    tagline: 'BUILD BEYOND GRAVITY',
    accent: '#6E7BF2',
    accentSoft: '#B9A7FF',
    skyTop: '#56B4FA',
    skyBottom: '#CBEBFF',
    nightTop: '#070E24',
    nightBottom: '#161D42',
    cardGrad: ['#8A7BFF', '#53B7FF'],
    roleTitle: '星辰失重领航员',
    description: '珍珠幻彩星芒头盔、双子星光纹与悬浮星环的 AGY 定制星辰萌宠',
  },
  claude: {
    id: 'claude',
    name: 'Claude Code',
    shortName: 'Claude',
    landName: 'CLAUDE VALLEY',
    tagline: 'CRAFT THOUGHTFULLY WITH CLAUDE',
    accent: '#D97757',
    accentSoft: '#F6B69C',
    skyTop: '#64B8F5',
    skyBottom: '#FCE8D5',
    nightTop: '#16101B',
    nightBottom: '#2B1B24',
    cardGrad: ['#E38262', '#B75D82'],
    roleTitle: '暖橘像素终端精灵',
    description: '标志性陶土暖橘圆角终端与琥珀像素笑眼，背着小行囊探索代码山谷',
  },
  codex: {
    id: 'codex',
    name: 'Codex',
    shortName: 'Codex',
    landName: 'CODEX LAB PARK',
    tagline: 'ENGINEER AT WARP SPEED',
    accent: '#10B981',
    accentSoft: '#7CE8C4',
    skyTop: '#4CB6F4',
    skyBottom: '#D6F5EE',
    nightTop: '#06171C',
    nightBottom: '#0E2E33',
    cardGrad: ['#10B981', '#2563EB'],
    roleTitle: '陶瓷轨道生态机偶',
    description: '极简白瓷球形机身配翠绿悬浮能量光环与微缩玻璃生态温室',
  },
  cursor: {
    id: 'cursor',
    name: 'Cursor',
    shortName: 'Cursor',
    landName: 'CURSOR CITY',
    tagline: 'TAB INTO THE FUTURE',
    accent: '#38BDF8',
    accentSoft: '#C084FC',
    skyTop: '#4A9EF5',
    skyBottom: '#DCE9FF',
    nightTop: '#090914',
    nightBottom: '#1C1638',
    cardGrad: ['#38BDF8', '#A855F7'],
    roleTitle: '棱镜光标未来机偶',
    description: '曜石黑六棱切面头部搭配青紫幻彩光标双眼，穿梭晴空赛博高架',
  },
  gemini: {
    id: 'gemini',
    name: 'Gemini CLI',
    shortName: 'Gemini',
    landName: 'GEMINI SKYPARK',
    tagline: 'SPARK IDEAS IN THE CLOUDS',
    accent: '#6366F1',
    accentSoft: '#A5B4FC',
    skyTop: '#4E9FF8',
    skyBottom: '#E0E7FF',
    nightTop: '#080B26',
    nightBottom: '#1B1E54',
    cardGrad: ['#60A5FA', '#A78BFA'],
    roleTitle: '双子星水晶精灵',
    description: '晶莹通透的钴蓝星紫四芒星水晶萌宠，携迷你伴生星漫步云海城堡',
  },
  trae: {
    id: 'trae',
    name: 'TRAE / Custom',
    shortName: 'TRAE',
    landName: 'TRAE LAND',
    tagline: 'SHIP FASTER WITH TRAE',
    accent: '#22C55E',
    accentSoft: '#86EFAC',
    skyTop: '#56B8FA',
    skyBottom: '#C8ECFF',
    nightTop: '#071122',
    nightBottom: '#11223E',
    cardGrad: ['#8B5CF6', '#3B82F6'],
    roleTitle: '方块像素眼积木人',
    description: '深炭灰磨砂方块头与发光白色菱形像素眼，怀抱七星瓢虫（Bug）',
  },
};

export const AGENT_ORDER = ['antigravity', 'claude', 'codex', 'cursor', 'gemini', 'trae'];

// --- Helper: Pearlescent gradient texture ---
function createGradientTexture(stops, vertical = true) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = vertical
    ? ctx.createLinearGradient(0, 0, 0, 256)
    : ctx.createLinearGradient(0, 0, 256, 256);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// --- Helper: 4-Pointed Star Extrude Geometry ---
export function createFourPointStarGeo(outerR = 0.24, innerR = 0.075, depth = 0.055, bevel = 0.02) {
  const shape = new THREE.Shape();
  shape.moveTo(0, outerR);
  shape.quadraticCurveTo(innerR * 0.45, innerR * 0.45, outerR, 0);
  shape.quadraticCurveTo(innerR * 0.45, -innerR * 0.45, 0, -outerR);
  shape.quadraticCurveTo(-innerR * 0.45, -innerR * 0.45, -outerR, 0);
  shape.quadraticCurveTo(-innerR * 0.45, innerR * 0.45, 0, outerR);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 5,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 24,
  });
  geo.center();
  return geo;
}

// --- Helper: Chibi Starry Anime Face Texture for Antigravity (AGY) ---
function createAgyFaceTexture(blink = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Warm soft peach-cream skin gradient
  const skinGrad = ctx.createRadialGradient(256, 240, 25, 256, 256, 260);
  skinGrad.addColorStop(0, '#FFF1E8');
  skinGrad.addColorStop(0.7, '#FBE2D5');
  skinGrad.addColorStop(1, '#F1CEBE');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft pastel lavender-pink oval cheek blushes (closer to uploaded reference)
  const drawBlush = (cx, cy) => {
    const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, 46);
    g.addColorStop(0, 'rgba(202, 158, 224, 0.68)');
    g.addColorStop(0.55, 'rgba(232, 168, 212, 0.34)');
    g.addColorStop(1, 'rgba(232, 168, 212, 0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1.4, 0.78);
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawBlush(122, 336);
  drawBlush(390, 336);

  // Cute oval pastel-lavender eyebrows
  const drawBrow = (cx, cy, rot) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = '#AD98D4';
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawBrow(182, 168, -0.22);
  drawBrow(330, 168, 0.22);

  // Big starry Pop-Mart / anime eyes (matching user's uploaded chibi proportions!)
  const drawStar = (x, y, r, color = '#FFFFFF') => {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
    ctx.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
    ctx.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
    ctx.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const drawEye = (cx, cy, isLeft) => {
    if (blink) {
      ctx.strokeStyle = '#221E38';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy + 12, 42, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      return;
    }

    ctx.save();
    // Outer white sclera
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 62, 68, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep midnight-indigo to luminous violet starry iris
    const irisG = ctx.createLinearGradient(cx, cy - 64, cx, cy + 64);
    irisG.addColorStop(0, '#10122A');
    irisG.addColorStop(0.42, '#24275C');
    irisG.addColorStop(0.78, '#6660B8');
    irisG.addColorStop(1, '#C4BBF5');
    ctx.fillStyle = irisG;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 54, 60, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft glowing crescent at bottom of iris
    ctx.fillStyle = 'rgba(216, 228, 255, 0.52)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 36, 34, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pupil center
    ctx.fillStyle = 'rgba(10, 11, 30, 0.76)';
    ctx.beginPath();
    ctx.arc(cx, cy - 3, 24, 0, Math.PI * 2);
    ctx.fill();

    // Prominent white 4-pointed star sparkle inside upper-left iris
    drawStar(cx - 18, cy - 16, 27, '#FFFFFF');
    // Secondary star + round specular highlights
    drawStar(cx + 18, cy + 22, 11, '#F2F6FF');
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx + 22, cy - 22, 7, 0, Math.PI * 2);
    ctx.fill();

    // Crisp upper eyelash curve with cute outer wing
    ctx.strokeStyle = '#18152B';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isLeft) {
      ctx.moveTo(cx - 68, cy - 14);
      ctx.quadraticCurveTo(cx - 48, cy - 68, cx + 8, cy - 68);
      ctx.quadraticCurveTo(cx + 50, cy - 64, cx + 56, cy - 20);
    } else {
      ctx.moveTo(cx + 68, cy - 14);
      ctx.quadraticCurveTo(cx + 48, cy - 68, cx - 8, cy - 68);
      ctx.quadraticCurveTo(cx - 50, cy - 64, cx - 56, cy - 20);
    }
    ctx.stroke();

    // Lower delicate lash rim
    ctx.strokeStyle = 'rgba(38, 32, 68, 0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 58, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
    ctx.restore();
  };

  drawEye(174, 256, true);
  drawEye(338, 256, false);

  // Tiny button nose highlight
  ctx.fillStyle = 'rgba(205, 145, 132, 0.6)';
  ctx.beginPath();
  ctx.ellipse(256, 312, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Gentle upturned sweet smile
  ctx.strokeStyle = '#8A5D57';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(226, 342);
  ctx.quadraticCurveTo(256, 362, 286, 342);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// --- Helper: AGY Spacesuit Torso Texture (with Gemini symbols & lavender/blue panels) ---
function createAgySuitTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Pearlescent white-lavender base
  const g = ctx.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, '#F5F6FF');
  g.addColorStop(0.45, '#E4EEFF');
  g.addColorStop(0.75, '#EAE2FF');
  g.addColorStop(1, '#F8F7FF');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Side sky-blue suit panels
  ctx.fillStyle = '#88B4EE';
  ctx.fillRect(0, 60, 118, 390);
  ctx.fillRect(394, 60, 118, 390);

  // Sculpted lavender seam curves on front chest (center x=256)
  ctx.strokeStyle = '#A69BE0';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(150, 90);
  ctx.quadraticCurveTo(180, 260, 165, 420);
  ctx.moveTo(362, 90);
  ctx.quadraticCurveTo(332, 260, 347, 420);
  ctx.stroke();

  // Waist V-belt accent
  ctx.fillStyle = '#B8A8EB';
  ctx.beginPath();
  ctx.moveTo(155, 345);
  ctx.lineTo(256, 405);
  ctx.lineTo(357, 345);
  ctx.lineTo(357, 376);
  ctx.lineTo(256, 438);
  ctx.lineTo(155, 376);
  ctx.closePath();
  ctx.fill();

  // Tiny Gemini symbols (♊) on upper left & right chest
  const drawGemini = (cx, cy) => {
    ctx.strokeStyle = '#8D8AC8';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy - 22, 16, Math.PI * 0.25, Math.PI * 0.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + 22, 16, Math.PI * 1.25, Math.PI * 1.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy - 11);
    ctx.lineTo(cx - 5, cy + 11);
    ctx.moveTo(cx + 5, cy - 11);
    ctx.lineTo(cx + 5, cy + 11);
    ctx.stroke();
  };
  drawGemini(200, 152);
  drawGemini(312, 152);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =========================================================================
// 1. ANTIGRAVITY (AGY) — Custom Starry Iridescent Chibi from User Image
// =========================================================================
function buildAntigravityMascot(withPedestal = false) {
  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  const pearlTex = createGradientTexture([
    [0, '#C7BAFF'],
    [0.35, '#A9DBFF'],
    [0.68, '#F1ECFF'],
    [1, '#9EB8F8'],
  ], false);

  const hornTex = createGradientTexture([
    [0, '#C89BFA'],
    [0.48, '#9F93F2'],
    [1, '#689CE6'],
  ], true);

  const spikeTex = createGradientTexture([
    [0, '#D7A3FA'],
    [0.48, '#A5D6FA'],
    [1, '#DDDFF8'],
  ], true);

  const pearlMat = new THREE.MeshPhysicalMaterial({
    map: pearlTex,
    roughness: 0.24,
    metalness: 0.14,
    clearcoat: 0.82,
    clearcoatRoughness: 0.16,
    iridescence: 1.0,
    iridescenceIOR: 1.36,
    iridescenceThicknessRange: [180, 520],
  });

  const spikeMat = new THREE.MeshPhysicalMaterial({
    map: spikeTex,
    roughness: 0.18,
    metalness: 0.22,
    clearcoat: 0.92,
    clearcoatRoughness: 0.1,
    iridescence: 1.0,
    iridescenceIOR: 1.42,
    iridescenceThicknessRange: [220, 560],
  });

  const hornMat = new THREE.MeshPhysicalMaterial({
    map: hornTex,
    roughness: 0.2,
    metalness: 0.25,
    clearcoat: 0.9,
    iridescence: 1.0,
    iridescenceIOR: 1.45,
  });

  const starMetalMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6e0ff,
    emissive: 0x3b3d85,
    emissiveIntensity: 0.22,
    roughness: 0.14,
    metalness: 0.45,
    clearcoat: 1.0,
    iridescence: 1.0,
    iridescenceIOR: 1.5,
  });

  const rimMetalMat = new THREE.MeshPhysicalMaterial({
    color: 0x9aa4e8,
    roughness: 0.22,
    metalness: 0.48,
    clearcoat: 0.85,
    iridescence: 0.85,
  });

  const bluePanelMat = new THREE.MeshPhysicalMaterial({
    color: 0x89b8f2,
    roughness: 0.22,
    metalness: 0.2,
    clearcoat: 0.88,
    iridescence: 0.8,
  });

  const glassHaloMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0ecff,
    roughness: 0.06,
    metalness: 0.05,
    transmission: 0.72,
    transparent: true,
    opacity: 0.78,
    thickness: 0.3,
    iridescence: 1.0,
    clearcoat: 1.0,
  });

  // --- HEAD GROUP ---
  const head = new THREE.Group();
  head.position.set(0, 0.86, 0);
  bodyRoot.add(head);

  // Pearlescent Helmet Shell
  const helmetGeo = new THREE.SphereGeometry(0.66, 40, 32);
  const helmet = new THREE.Mesh(helmetGeo, pearlMat);
  helmet.scale.set(1.03, 0.96, 0.98);
  helmet.castShadow = true;
  helmet.receiveShadow = true;
  head.add(helmet);

  // Face Opening Rim Collar (sleek oval silver-lavender ring around face)
  const faceRim = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.042, 18, 48), pearlMat);
  faceRim.position.set(0, -0.05, 0.48);
  faceRim.scale.set(1.08, 0.91, 0.72);
  head.add(faceRim);

  // Chibi Face Dome (with hi-res CanvasTexture, cleanly protruding forward at +Z!)
  const faceTexOpen = createAgyFaceTexture(false);
  const faceTexBlink = createAgyFaceTexture(true);
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTexOpen,
    roughness: 0.52,
    metalness: 0.0,
  });
  // Solid warm peach skin backing dome so there are never seams around the edges
  const faceBackMat = new THREE.MeshStandardMaterial({ color: 0xfbe2d5, roughness: 0.55 });
  const faceBack = new THREE.Mesh(new THREE.SphereGeometry(0.48, 32, 24), faceBackMat);
  faceBack.position.set(0, -0.05, 0.21);
  faceBack.scale.set(1.06, 0.9, 0.94);
  head.add(faceBack);

  // Front-facing spherical patch: in Three.js SphereGeometry, phi=PI/2 points directly to +Z!
  const faceGeo = new THREE.SphereGeometry(0.486, 36, 28, Math.PI * 0.21, Math.PI * 0.58, Math.PI * 0.21, Math.PI * 0.58);
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.position.set(0, -0.05, 0.21);
  faceMesh.scale.set(1.06, 0.9, 0.96);
  head.add(faceMesh);

  // Top Center Big Star-Spike (sunburst crown)
  const makeRoundedSpike = (radius, height, mat) => {
    const g = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 28), mat);
    cone.position.y = height * 0.45;
    cone.castShadow = true;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.24, 16, 12), mat);
    tip.position.y = height * 0.88;
    g.add(cone, tip);
    return g;
  };

  const topSpike = makeRoundedSpike(0.24, 0.56, spikeMat);
  topSpike.position.set(0, 0.52, -0.02);
  head.add(topSpike);

  // Two Upper Curved Ribbed Horns (Left & Right)
  const makeCurvedRibbedHorn = (side) => {
    const g = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.16, 0.18, 0.02),
      new THREE.Vector3(side * 0.24, 0.38, 0.04),
      new THREE.Vector3(side * 0.21, 0.51, 0.05),
    ]);
    // Build tapered horn using 14 stacked blended spheres/frustums for silky ribbed silhouette
    const segments = 12;
    for (let i = 0; i < segments; i++) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;
      const p0 = curve.getPoint(t0);
      const p1 = curve.getPoint(t1);
      const dir = new THREE.Vector3().subVectors(p1, p0);
      const len = dir.length();
      const r0 = THREE.MathUtils.lerp(0.155, 0.036, t0);
      const r1 = THREE.MathUtils.lerp(0.155, 0.036, t1);
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len * 1.15, 18), hornMat);
      seg.position.copy(p0).lerp(p1, 0.5);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      seg.castShadow = true;
      g.add(seg);
    }
    // Rounded glossy tip
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), hornMat);
    tip.position.copy(curve.getPoint(1));
    g.add(tip);

    // 2 Horizontal Sculpted Ridge Bands (matching the uploaded image!)
    for (const rt of [0.28, 0.56]) {
      const pt = curve.getPoint(rt);
      const tan = curve.getTangent(rt).normalize();
      const ringR = THREE.MathUtils.lerp(0.148, 0.05, rt);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(ringR, 0.022, 10, 24), rimMetalMat);
      ring.position.copy(pt);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
      g.add(ring);
    }
    return g;
  };

  const leftHorn = makeCurvedRibbedHorn(-1);
  leftHorn.position.set(-0.42, 0.4, -0.05);
  head.add(leftHorn);

  const rightHorn = makeCurvedRibbedHorn(1);
  rightHorn.position.set(0.42, 0.4, -0.05);
  head.add(rightHorn);

  // Two Large Horizontal Side Spikes
  const leftSideSpike = makeRoundedSpike(0.21, 0.46, spikeMat);
  leftSideSpike.position.set(-0.56, -0.02, -0.04);
  leftSideSpike.rotation.z = Math.PI * 0.52;
  head.add(leftSideSpike);

  const rightSideSpike = makeRoundedSpike(0.21, 0.46, spikeMat);
  rightSideSpike.position.set(0.56, -0.02, -0.04);
  rightSideSpike.rotation.z = -Math.PI * 0.52;
  head.add(rightSideSpike);

  // Two Smaller Lower-Cheek Spikes
  const leftLowSpike = makeRoundedSpike(0.13, 0.3, bluePanelMat);
  leftLowSpike.position.set(-0.46, -0.34, -0.05);
  leftLowSpike.rotation.z = Math.PI * 0.76;
  head.add(leftLowSpike);

  const rightLowSpike = makeRoundedSpike(0.13, 0.3, bluePanelMat);
  rightLowSpike.position.set(0.46, -0.34, -0.05);
  rightLowSpike.rotation.z = -Math.PI * 0.76;
  head.add(rightLowSpike);

  // Forehead Prominent 3D 4-Pointed Star Emblem
  const browStarBack = new THREE.Mesh(createFourPointStarGeo(0.25, 0.084, 0.04, 0.015), rimMetalMat);
  browStarBack.position.set(0, 0.42, 0.56);
  browStarBack.rotation.x = -0.34;
  head.add(browStarBack);

  const browStar = new THREE.Mesh(createFourPointStarGeo(0.21, 0.07, 0.055, 0.018), starMetalMat);
  browStar.position.set(0, 0.425, 0.585);
  browStar.rotation.x = -0.34;
  browStar.castShadow = true;
  head.add(browStar);

  // --- TORSO ---
  const suitTex = createAgySuitTexture();
  const suitMat = new THREE.MeshPhysicalMaterial({
    map: suitTex,
    roughness: 0.22,
    metalness: 0.16,
    clearcoat: 0.85,
    iridescence: 0.9,
  });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.26, 16, 32), suitMat);
  torso.position.set(0, 0.04, 0);
  torso.scale.set(1.06, 0.95, 0.92);
  torso.rotation.y = -Math.PI / 2; // align front texture to +Z
  torso.castShadow = true;
  bodyRoot.add(torso);

  // Metallic Collar Ring
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.036, 14, 32), rimMetalMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.29, 0);
  bodyRoot.add(collar);

  // Chest 3D 4-Pointed Star Emblem
  const chestStarBack = new THREE.Mesh(createFourPointStarGeo(0.18, 0.06, 0.03, 0.01), rimMetalMat);
  chestStarBack.position.set(0, 0.09, 0.295);
  bodyRoot.add(chestStarBack);

  const chestStar = new THREE.Mesh(createFourPointStarGeo(0.15, 0.048, 0.04, 0.012), starMetalMat);
  chestStar.position.set(0, 0.09, 0.312);
  bodyRoot.add(chestStar);

  // Translucent Iridescent Glass Shoulder Halo/Wing Rings!
  const leftShoulderHalo = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.024, 14, 32), glassHaloMat);
  leftShoulderHalo.position.set(-0.34, 0.25, 0.02);
  leftShoulderHalo.rotation.set(0.35, 0.55, 0.72);
  bodyRoot.add(leftShoulderHalo);

  const rightShoulderHalo = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.024, 14, 32), glassHaloMat);
  rightShoulderHalo.position.set(0.34, 0.25, 0.02);
  rightShoulderHalo.rotation.set(0.35, -0.55, -0.72);
  bodyRoot.add(rightShoulderHalo);

  // --- ARMS & GLOVED HANDS ---
  const buildArm = (side) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.34, 0.18, 0.02);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.16, 10, 18), bluePanelMat);
    upper.position.set(side * 0.09, -0.09, 0.02);
    upper.rotation.z = side * 0.65;
    upper.castShadow = true;
    armPivot.add(upper);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.024, 10, 20), rimMetalMat);
    cuff.position.set(side * 0.19, -0.19, 0.04);
    cuff.rotation.set(0.2, 0.1, side * 0.7);
    armPivot.add(cuff);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 16), pearlMat);
    glove.scale.set(1.12, 0.9, 0.82);
    glove.position.set(side * 0.26, -0.25, 0.06);
    glove.castShadow = true;
    armPivot.add(glove);

    // Cute tiny thumb
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), pearlMat);
    thumb.position.set(side * 0.22, -0.19, 0.11);
    armPivot.add(thumb);

    return armPivot;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  bodyRoot.add(leftArm, rightArm);

  // --- LEGS & BOOTS ---
  const buildLeg = (side) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.16, -0.24, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.15, 10, 18), bluePanelMat);
    thigh.position.set(0, -0.12, 0);
    thigh.castShadow = true;
    legPivot.add(thigh);

    const kneeBand = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.022, 10, 20), rimMetalMat);
    kneeBand.rotation.x = Math.PI / 2;
    kneeBand.position.set(0, -0.22, 0.01);
    legPivot.add(kneeBand);

    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.1, 12, 18), pearlMat);
    boot.position.set(0, -0.32, 0.03);
    boot.scale.set(1.0, 0.95, 1.18);
    boot.castShadow = true;
    legPivot.add(boot);

    return legPivot;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyRoot.add(leftLeg, rightLeg);

  // --- TWO FLOATING MINI 4-POINTED STARS BESIDE HANDS ---
  const floatStarL = new THREE.Mesh(createFourPointStarGeo(0.105, 0.032, 0.025, 0.008), starMetalMat);
  floatStarL.position.set(-0.76, 0.06, 0.16);
  const floatStarR = new THREE.Mesh(createFourPointStarGeo(0.088, 0.028, 0.022, 0.007), starMetalMat);
  floatStarR.position.set(0.75, -0.05, 0.18);
  bodyRoot.add(floatStarL, floatStarR);

  // Align feet to y = 0 (lowest boot ~ -0.68 -> shift bodyRoot up by 0.72 so character floats gently above ground)
  bodyRoot.position.y = 0.76;

  if (withPedestal) {
    root.add(buildCloudIslandPedestal(0x98b5ff, 0x89db76));
  }

  return {
    root,
    bodyRoot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    floaters: [floatStarL, floatStarR, leftShoulderHalo, rightShoulderHalo],
    setBlink(isBlink) {
      faceMat.map = isBlink ? faceTexBlink : faceTexOpen;
      faceMat.needsUpdate = true;
    },
  };
}

// =========================================================================
// 2. CLAUDE CODE — Terracotta Pixel Terminal Sprite
// =========================================================================
function createClaudeFaceTexture(blink = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#FFF0DC';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle pixel cheeks
  ctx.fillStyle = 'rgba(229, 130, 96, 0.35)';
  ctx.fillRect(36, 150, 28, 16);
  ctx.fillRect(192, 150, 28, 16);

  ctx.fillStyle = '#57311E';
  if (blink) {
    ctx.fillRect(62, 122, 34, 10);
    ctx.fillRect(160, 122, 34, 10);
  } else {
    // Pixel square eyes with bright white corner glint
    ctx.fillRect(66, 98, 26, 36);
    ctx.fillRect(164, 98, 26, 36);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(72, 104, 10, 10);
    ctx.fillRect(170, 104, 10, 10);
  }

  // Cute pixel smile
  ctx.fillStyle = '#57311E';
  ctx.fillRect(112, 152, 32, 8);
  ctx.fillRect(104, 144, 8, 8);
  ctx.fillRect(144, 144, 8, 8);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildClaudeMascot(withPedestal = false) {
  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  const terraMat = new THREE.MeshPhysicalMaterial({
    color: 0xd97757,
    roughness: 0.42,
    metalness: 0.04,
    clearcoat: 0.25,
    clearcoatRoughness: 0.4,
  });
  const darkTerraMat = new THREE.MeshStandardMaterial({ color: 0x9e4c33, roughness: 0.55 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfce7cf, roughness: 0.45 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x8b5a3c, roughness: 0.65 });

  const head = new THREE.Group();
  head.position.set(0, 0.86, 0);
  bodyRoot.add(head);

  const headBox = new THREE.Mesh(new RoundedBoxGeometry(1.06, 0.88, 0.82, 6, 0.2), terraMat);
  headBox.castShadow = true;
  head.add(headBox);

  // Cream Screen Face
  const fOpen = createClaudeFaceTexture(false);
  const fBlink = createClaudeFaceTexture(true);
  const screenMat = new THREE.MeshStandardMaterial({ map: fOpen, roughness: 0.35 });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.62), screenMat);
  screen.position.set(0, 0, 0.415);
  head.add(screen);

  // Side Ear Knobs
  const earL = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.28, 0.24, 3, 0.05), darkTerraMat);
  earL.position.set(-0.56, 0, 0);
  const earR = earL.clone();
  earR.position.x = 0.56;
  head.add(earL, earR);

  // Torso
  const torso = new THREE.Mesh(new CapsuleOrBox(0.32, 0.34), terraMat);
  torso.position.set(0, 0.14, 0);
  torso.castShadow = true;
  bodyRoot.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), creamMat);
  belly.scale.set(1.0, 1.15, 0.42);
  belly.position.set(0, 0.12, 0.22);
  bodyRoot.add(belly);

  // Cute Explorer Backpack
  const pack = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.5, 0.26, 4, 0.08), packMat);
  pack.position.set(0, 0.16, -0.34);
  pack.castShadow = true;
  bodyRoot.add(pack);
  const buckle = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.1, 0.06, 2, 0.02), creamMat);
  buckle.position.set(0, 0.24, -0.47);
  bodyRoot.add(buckle);

  // Arms & Legs
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.36, 0.24, 0);
  const aL = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.2, 8, 16), terraMat);
  aL.position.set(-0.08, -0.1, 0);
  aL.rotation.z = 0.45;
  leftArm.add(aL);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.36, 0.24, 0);
  const aR = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.2, 8, 16), terraMat);
  aR.position.set(0.08, -0.1, 0);
  aR.rotation.z = -0.45;
  rightArm.add(aR);
  bodyRoot.add(leftArm, rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.16, -0.14, 0);
  const lL = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.18, 8, 16), terraMat);
  lL.position.y = -0.14;
  leftLeg.add(lL);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.16, -0.14, 0);
  const lR = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.18, 8, 16), terraMat);
  lR.position.y = -0.14;
  rightLeg.add(lR);
  bodyRoot.add(leftLeg, rightLeg);

  bodyRoot.position.y = 0.56;

  if (withPedestal) {
    root.add(buildMeadowRailPedestal());
  }

  return {
    root,
    bodyRoot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    floaters: [],
    setBlink(isBlink) {
      screenMat.map = isBlink ? fBlink : fOpen;
      screenMat.needsUpdate = true;
    },
  };
}

function CapsuleOrBox(r, len) {
  return new THREE.CapsuleGeometry(r, len, 12, 24);
}

// =========================================================================
// 3. CODEX — Minimal Ceramic Sphere-Bot with Emerald Orbital Halo
// =========================================================================
function buildCodexMascot(withPedestal = false) {
  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  const ceramicMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7f9fc,
    roughness: 0.16,
    metalness: 0.08,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x141a21,
    roughness: 0.08,
    metalness: 0.3,
    clearcoat: 1.0,
  });
  const emeraldGlow = new THREE.MeshStandardMaterial({
    color: 0x34f5b5,
    emissive: 0x10e59e,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const darkJointMat = new THREE.MeshStandardMaterial({ color: 0x26313c, roughness: 0.4 });

  const head = new THREE.Group();
  head.position.set(0, 0.88, 0);
  bodyRoot.add(head);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.56, 36, 28), ceramicMat);
  headSphere.scale.set(1.06, 0.96, 1.0);
  headSphere.castShadow = true;
  head.add(headSphere);

  // Dark Glossy Visor Band
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.51, 32, 24, -0.75, 1.5, 1.05, 1.05), visorMat);
  visor.rotation.y = Math.PI / 2;
  visor.position.z = 0.08;
  head.add(visor);

  // Glowing Emerald Circular Eyes
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 16), emeraldGlow);
  eyeL.scale.set(1, 1.05, 0.5);
  eyeL.position.set(-0.18, -0.02, 0.55);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.18;
  head.add(eyeL, eyeR);

  // Ear Pods
  const podL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 20), ceramicMat);
  podL.rotation.z = Math.PI / 2;
  podL.position.set(-0.59, 0, 0);
  const podR = podL.clone();
  podR.position.x = 0.59;
  head.add(podL, podR);

  // Floating Emerald Orbital Halo
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.032, 14, 48), emeraldGlow);
  halo.rotation.x = Math.PI / 2;
  halo.position.set(0, 0.72, 0);
  head.add(halo);

  // Torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.29, 0.3, 12, 24), ceramicMat);
  torso.position.set(0, 0.12, 0);
  torso.castShadow = true;
  bodyRoot.add(torso);

  const chestDot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.04), emeraldGlow);
  chestDot.position.set(0, 0.18, 0.285);
  bodyRoot.add(chestDot);

  // Arms & Legs
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 0.22, 0);
  const aL = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.22, 8, 16), ceramicMat);
  aL.position.set(-0.06, -0.12, 0);
  aL.rotation.z = 0.32;
  leftArm.add(aL);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 0.22, 0);
  const aR = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.22, 8, 16), ceramicMat);
  aR.position.set(0.06, -0.12, 0);
  aR.rotation.z = -0.32;
  rightArm.add(aR);
  bodyRoot.add(leftArm, rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, -0.15, 0);
  const lL = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.2, 8, 16), ceramicMat);
  lL.position.y = -0.14;
  const soleL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.05, 16), darkJointMat);
  soleL.position.y = -0.28;
  leftLeg.add(lL, soleL);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, -0.15, 0);
  const lR = lL.clone();
  const soleR = soleL.clone();
  rightLeg.add(lR, soleR);
  bodyRoot.add(leftLeg, rightLeg);

  bodyRoot.position.y = 0.55;

  if (withPedestal) {
    root.add(buildLabDomePedestal());
  }

  return {
    root,
    bodyRoot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    floaters: [halo],
    setBlink(isBlink) {
      eyeL.scale.y = isBlink ? 0.15 : 1.05;
      eyeR.scale.y = isBlink ? 0.15 : 1.05;
    },
  };
}

// =========================================================================
// 4. CURSOR — Obsidian Faceted Prism Bot with Neon Arrow-Cursor Eyes
// =========================================================================
function createCursorFaceTexture(blink = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0D1017';
  ctx.fillRect(0, 0, 256, 256);

  const grad = ctx.createLinearGradient(40, 80, 220, 180);
  grad.addColorStop(0, '#38BDF8');
  grad.addColorStop(0.5, '#A855F7');
  grad.addColorStop(1, '#EC4899');
  ctx.fillStyle = grad;

  if (blink) {
    ctx.fillRect(52, 124, 52, 10);
    ctx.fillRect(152, 124, 52, 10);
  } else {
    // Left arrow cursor pointing up-left
    ctx.save();
    ctx.translate(78, 126);
    ctx.rotate(-0.35);
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(26, 26);
    ctx.lineTo(0, 12);
    ctx.lineTo(-26, 26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Right arrow cursor pointing up-right
    ctx.save();
    ctx.translate(178, 126);
    ctx.rotate(0.35);
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(26, 26);
    ctx.lineTo(0, 12);
    ctx.lineTo(-26, 26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCursorMascot(withPedestal = false) {
  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  const obsidianMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b1f2a,
    roughness: 0.24,
    metalness: 0.55,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
  });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xa6b4cc, roughness: 0.25, metalness: 0.85 });

  const head = new THREE.Group();
  head.position.set(0, 0.88, 0);
  bodyRoot.add(head);

  // Faceted Hexagonal Prism Head
  const hexHead = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.78, 6), obsidianMat);
  hexHead.rotation.x = Math.PI / 2;
  hexHead.castShadow = true;
  head.add(hexHead);

  // Crown Chamfer Cap
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.12, 6), obsidianMat);
  cap.rotation.x = Math.PI / 2;
  cap.position.z = 0.42;
  head.add(cap);

  // Glowing Arrow Cursor Screen
  const fOpen = createCursorFaceTexture(false);
  const fBlink = createCursorFaceTexture(true);
  const screenMat = new THREE.MeshStandardMaterial({
    map: fOpen,
    emissiveMap: fOpen,
    emissive: 0xffffff,
    emissiveIntensity: 0.95,
    roughness: 0.15,
  });
  const facePlane = new THREE.Mesh(new THREE.CircleGeometry(0.42, 6), screenMat);
  facePlane.position.z = 0.485;
  facePlane.rotation.z = Math.PI / 6;
  head.add(facePlane);

  // Silver Side Ear Pods
  const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 20), silverMat);
  earL.rotation.z = Math.PI / 2;
  earL.position.set(-0.56, 0, 0);
  const earR = earL.clone();
  earR.position.x = 0.56;
  head.add(earL, earR);

  // Sleek Dark Torso
  const torso = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.62, 0.42, 4, 0.12), obsidianMat);
  torso.position.set(0, 0.12, 0);
  torso.castShadow = true;
  bodyRoot.add(torso);

  const chestV = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.14, 3), silverMat);
  chestV.rotation.z = Math.PI;
  chestV.position.set(0, 0.18, 0.22);
  bodyRoot.add(chestV);

  // Arms & Legs
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 0.24, 0);
  const aL = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.22, 8, 14), obsidianMat);
  aL.position.set(-0.07, -0.12, 0);
  aL.rotation.z = 0.35;
  leftArm.add(aL);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 0.24, 0);
  const aR = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.22, 8, 14), obsidianMat);
  aR.position.set(0.07, -0.12, 0);
  aR.rotation.z = -0.35;
  rightArm.add(aR);
  bodyRoot.add(leftArm, rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.15, -0.16, 0);
  const lL = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.2, 8, 14), obsidianMat);
  lL.position.y = -0.14;
  leftLeg.add(lL);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.15, -0.16, 0);
  const lR = lL.clone();
  rightLeg.add(lR);
  bodyRoot.add(leftLeg, rightLeg);

  bodyRoot.position.y = 0.56;

  if (withPedestal) {
    root.add(buildSkyBridgePedestal());
  }

  return {
    root,
    bodyRoot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    floaters: [],
    setBlink(isBlink) {
      screenMat.map = isBlink ? fBlink : fOpen;
      screenMat.emissiveMap = isBlink ? fBlink : fOpen;
      screenMat.needsUpdate = true;
    },
  };
}

// =========================================================================
// 5. GEMINI CLI — Translucent Cobalt-Lavender Four-Pointed Star Sprite
// =========================================================================
function buildGeminiMascot(withPedestal = false) {
  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  const starTex = createGradientTexture([
    [0, '#B794F4'],
    [0.5, '#63B3ED'],
    [1, '#D6BCFA'],
  ], false);

  const crystalMat = new THREE.MeshPhysicalMaterial({
    map: starTex,
    roughness: 0.14,
    metalness: 0.08,
    transmission: 0.42,
    transparent: true,
    opacity: 0.94,
    thickness: 0.8,
    clearcoat: 1.0,
    iridescence: 1.0,
    iridescenceIOR: 1.45,
    emissive: 0x3b48a8,
    emissiveIntensity: 0.18,
  });

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1e2c6b, roughness: 0.2 });

  const head = new THREE.Group();
  head.position.set(0, 0.9, 0);
  bodyRoot.add(head);

  // Plump Inflated 4-Pointed Star Head!
  const starGeo = createFourPointStarGeo(0.76, 0.34, 0.28, 0.14);
  const starHead = new THREE.Mesh(starGeo, crystalMat);
  starHead.castShadow = true;
  head.add(starHead);

  // Cute minimal face on star center
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 12), eyeMat);
  eyeL.position.set(-0.13, 0.04, 0.29);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.13;
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.015, 8, 16, Math.PI), eyeMat);
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.02, 0.29);
  head.add(eyeL, eyeR, smile);

  // Translucent Body
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.28, 12, 22), crystalMat);
  torso.position.set(0, 0.14, 0);
  torso.castShadow = true;
  bodyRoot.add(torso);

  // Arms & Legs
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.26, 0.2, 0);
  const aL = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.18, 8, 14), crystalMat);
  aL.position.set(-0.08, -0.1, 0);
  aL.rotation.z = 0.55;
  leftArm.add(aL);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.26, 0.2, 0);
  const aR = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.18, 8, 14), crystalMat);
  aR.position.set(0.08, -0.1, 0);
  aR.rotation.z = -0.55;
  rightArm.add(aR);
  bodyRoot.add(leftArm, rightArm);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.12, -0.12, 0);
  const lL = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.16, 8, 14), crystalMat);
  lL.position.y = -0.12;
  leftLeg.add(lL);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.12, -0.12, 0);
  const lR = lL.clone();
  rightLeg.add(lR);
  bodyRoot.add(leftLeg, rightLeg);

  // Orbiting Companion Mini Star
  const miniStar = new THREE.Mesh(createFourPointStarGeo(0.2, 0.08, 0.06, 0.03), crystalMat);
  miniStar.position.set(0.76, 0.52, 0.22);
  bodyRoot.add(miniStar);

  bodyRoot.position.y = 0.54;

  if (withPedestal) {
    root.add(buildCloudCastlePedestal());
  }

  return {
    root,
    bodyRoot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    floaters: [miniStar],
    setBlink(isBlink) {
      eyeL.scale.y = isBlink ? 0.2 : 1;
      eyeR.scale.y = isBlink ? 0.2 : 1;
    },
  };
}

// =========================================================================
// 6. TRAE / CUSTOM — Classic Charcoal Cube-Head Bot + Voxel Ladybug ("Bug")
// =========================================================================
export function createBugLadybug() {
  const g = new THREE.Group();
  const redMat = new THREE.MeshPhysicalMaterial({ color: 0xe63946, roughness: 0.25, clearcoat: 0.8 });
  const blkMat = new THREE.MeshStandardMaterial({ color: 0x1d2026, roughness: 0.45 });

  const shell = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.14, 0.26, 3, 0.05), redMat);
  shell.position.y = 0.07;
  g.add(shell);

  const head = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.1, 0.1, 2, 0.03), blkMat);
  head.position.set(0, 0.06, 0.14);
  g.add(head);

  // Cute spots
  const spots = [[-0.06, 0.145, -0.04], [0.06, 0.145, -0.04], [-0.05, 0.145, 0.05], [0.05, 0.145, 0.05]];
  for (const [x, y, z] of spots) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.015, 0.045), blkMat);
    s.position.set(x, y, z);
    g.add(s);
  }
  return g;
}

function buildTraeMascot(withPedestal = false) {
  const root = new THREE.Group();
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  const charcoalMat = new THREE.MeshStandardMaterial({ color: 0x2a2d34, roughness: 0.52, metalness: 0.12 });
  const screenMat = new THREE.MeshPhysicalMaterial({ color: 0x111318, roughness: 0.15, clearcoat: 0.8 });
  const eyeGlow = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdff6ff,
    emissiveIntensity: 2.0,
    roughness: 0.1,
  });

  const head = new THREE.Group();
  head.position.set(0, 0.88, 0);
  bodyRoot.add(head);

  const cubeHead = new THREE.Mesh(new RoundedBoxGeometry(1.06, 0.86, 0.84, 5, 0.11), charcoalMat);
  cubeHead.castShadow = true;
  head.add(cubeHead);

  const screen = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.62, 0.06, 3, 0.04), screenMat);
  screen.position.z = 0.405;
  head.add(screen);

  // Iconic Glowing White Diamond Pixel Eyes
  const eyeGeo = new THREE.BoxGeometry(0.13, 0.13, 0.03);
  const eyeL = new THREE.Mesh(eyeGeo, eyeGlow);
  eyeL.rotation.z = Math.PI / 4;
  eyeL.position.set(-0.18, 0.0, 0.44);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.18;
  head.add(eyeL, eyeR);

  // Blocky Torso
  const torso = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.56, 0.42, 4, 0.08), charcoalMat);
  torso.position.set(0, 0.14, 0);
  torso.castShadow = true;
  bodyRoot.add(torso);

  // Arms holding cute Bug Ladybug
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 0.22, 0.05);
  const aL = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.34, 0.18, 3, 0.06), charcoalMat);
  aL.position.set(0.06, -0.1, 0.12);
  aL.rotation.set(-0.6, 0, -0.35);
  leftArm.add(aL);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 0.22, 0.05);
  const aR = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.34, 0.18, 3, 0.06), charcoalMat);
  aR.position.set(-0.06, -0.1, 0.12);
  aR.rotation.set(-0.6, 0, 0.35);
  rightArm.add(aR);
  bodyRoot.add(leftArm, rightArm);

  // Mini Bug Ladybug held in front!
  const bug = createBugLadybug();
  bug.position.set(0, 0.08, 0.34);
  bug.scale.setScalar(0.95);
  bodyRoot.add(bug);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.15, -0.14, 0);
  const lL = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.34, 0.24, 3, 0.06), charcoalMat);
  lL.position.y = -0.14;
  leftLeg.add(lL);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.15, -0.14, 0);
  const lR = lL.clone();
  rightLeg.add(lR);
  bodyRoot.add(leftLeg, rightLeg);

  bodyRoot.position.y = 0.56;

  if (withPedestal) {
    root.add(buildDaisyLawnPedestal());
  }

  return {
    root,
    bodyRoot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    floaters: [],
    setBlink(isBlink) {
      eyeL.scale.y = isBlink ? 0.18 : 1;
      eyeR.scale.y = isBlink ? 0.18 : 1;
    },
  };
}

// =========================================================================
// MINIATURE DIORAMA PEDESTALS (for 3D Showcase)
// =========================================================================
function buildCloudIslandPedestal(ringColor, grassColor) {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.28, 9), new THREE.MeshStandardMaterial({ color: 0x8f7a68, roughness: 0.9 }));
  rock.rotation.x = Math.PI;
  rock.position.y = -0.14;
  const grass = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.7, 0.14, 24), new THREE.MeshStandardMaterial({ color: grassColor, roughness: 0.78 }));
  grass.position.y = 0.0;
  grass.receiveShadow = true;
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.025, 12, 48), new THREE.MeshStandardMaterial({ color: ringColor, emissive: ringColor, emissiveIntensity: 0.5 }));
  haloRing.rotation.x = Math.PI / 2;
  haloRing.position.y = 0.08;

  // Mini clouds around base
  const cMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  for (const [x, y, z, s] of [[-0.68, 0.22, 0.15, 0.16], [0.68, 0.2, 0.12, 0.15]]) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(s, 14, 12), cMat);
    c.scale.set(1.5, 0.85, 1.0);
    c.position.set(x, y, z);
    g.add(c);
  }
  g.add(rock, grass, haloRing);
  return g;
}

function buildMeadowRailPedestal() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.86, 0.16, 28), new THREE.MeshStandardMaterial({ color: 0xc29b6e, roughness: 0.8 }));
  base.position.y = -0.08;
  const grass = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.82, 0.08, 28), new THREE.MeshStandardMaterial({ color: 0x7bc966, roughness: 0.78 }));
  grass.position.y = 0.02;
  grass.receiveShadow = true;
  g.add(base, grass);

  // Mini railway ties
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a5b3b, roughness: 0.8 });
  const rail = new THREE.MeshStandardMaterial({ color: 0x9aa6b2, metalness: 0.7, roughness: 0.3 });
  for (let i = -3; i <= 3; i++) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.05), wood);
    tie.position.set(0.32 + Math.sin(i * 0.2) * 0.06, 0.07, i * 0.14);
    g.add(tie);
  }
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.035, 0.95), rail);
  r1.position.set(0.26, 0.09, 0);
  const r2 = r1.clone();
  r2.position.x = 0.38;
  g.add(r1, r2);
  return g;
}

function buildLabDomePedestal() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.88, 0.14, 32), new THREE.MeshPhysicalMaterial({ color: 0xeaf0f6, roughness: 0.25, metalness: 0.2 }));
  base.position.y = -0.04;
  base.receiveShadow = true;
  const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.024, 10, 48), new THREE.MeshStandardMaterial({ color: 0x34f5b5, emissive: 0x10e59e, emissiveIntensity: 1.2 }));
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = 0.02;

  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(0.78, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.42),
    new THREE.MeshPhysicalMaterial({ color: 0xdffbf4, transmission: 0.78, transparent: true, opacity: 0.32, roughness: 0.08, side: THREE.DoubleSide })
  );
  glass.position.y = 0.02;
  g.add(base, glowRing, glass);
  return g;
}

function buildSkyBridgePedestal() {
  const g = new THREE.Group();
  const deck = new THREE.Mesh(new RoundedBoxGeometry(1.55, 0.14, 1.15, 4, 0.05), new THREE.MeshStandardMaterial({ color: 0x262d3d, roughness: 0.3, metalness: 0.65 }));
  deck.position.y = -0.04;
  deck.receiveShadow = true;
  const neon = new THREE.Mesh(new RoundedBoxGeometry(1.42, 0.03, 0.96, 2, 0.01), new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.1 }));
  neon.position.y = 0.035;
  g.add(deck, neon);
  return g;
}

function buildCloudCastlePedestal() {
  const g = new THREE.Group();
  const cMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.75 });
  const puffs = [[0, 0, 0, 0.56], [-0.46, -0.04, 0.14, 0.36], [0.46, -0.04, 0.12, 0.38], [0, -0.06, -0.4, 0.38], [-0.32, -0.06, -0.32, 0.3], [0.34, -0.06, -0.3, 0.32]];
  for (const [x, y, z, r] of puffs) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 14), cMat);
    s.scale.y = 0.6;
    s.position.set(x, y, z);
    s.receiveShadow = true;
    g.add(s);
  }
  // Tiny pastel tower on back-left
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.32, 12), new THREE.MeshStandardMaterial({ color: 0xe2e8ff, roughness: 0.4 }));
  tower.position.set(-0.56, 0.24, -0.2);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.22, 12), new THREE.MeshStandardMaterial({ color: 0x93a8ff, roughness: 0.35 }));
  roof.position.set(-0.56, 0.5, -0.2);
  g.add(tower, roof);
  return g;
}

function buildDaisyLawnPedestal() {
  const g = new THREE.Group();
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.88, 0.14, 28), new THREE.MeshStandardMaterial({ color: 0x9b724b, roughness: 0.88 }));
  soil.position.y = -0.07;
  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.85, 0.08, 28), new THREE.MeshStandardMaterial({ color: 0x69c756, roughness: 0.78 }));
  lawn.position.y = 0.02;
  lawn.receiveShadow = true;
  g.add(soil, lawn);

  // Cute tiny white & yellow daisies
  const petalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  const centerMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const spots = [[-0.55, 0.07, 0.28], [0.56, 0.07, 0.22], [-0.42, 0.07, -0.45], [0.48, 0.07, -0.35], [0.18, 0.07, 0.58]];
  for (const [x, y, z] of spots) {
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.02, 8), petalMat);
    fl.position.set(x, y, z);
    const ct = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), centerMat);
    ct.position.set(x, y + 0.015, z);
    g.add(fl, ct);
  }
  return g;
}

// =========================================================================
// PUBLIC FACTORY + ANIMATION CONTROLLER
// =========================================================================
export function createAgentMascot(agentId = 'antigravity', options = {}) {
  const withPedestal = Boolean(options.withPedestal);
  switch (agentId) {
    case 'claude':
      return buildClaudeMascot(withPedestal);
    case 'codex':
      return buildCodexMascot(withPedestal);
    case 'cursor':
      return buildCursorMascot(withPedestal);
    case 'gemini':
      return buildGeminiMascot(withPedestal);
    case 'trae':
      return buildTraeMascot(withPedestal);
    case 'antigravity':
    default:
      return buildAntigravityMascot(withPedestal);
  }
}

export function animateMascot(rig, elapsed, mode = 'idle') {
  if (!rig) return;
  const baseY = rig.baseBodyY ?? (rig.baseBodyY = rig.bodyRoot.position.y);

  // Periodic natural blink every ~3.4s
  const blinkPhase = elapsed % 3.4;
  rig.setBlink(blinkPhase > 3.24 && blinkPhase < 3.36);

  if (mode === 'idle') {
    rig.bodyRoot.position.y = baseY + Math.sin(elapsed * 2.2) * 0.055;
    rig.head.rotation.y = Math.sin(elapsed * 1.1) * 0.14;
    rig.head.rotation.z = Math.sin(elapsed * 1.6) * 0.04;
    rig.leftArm.rotation.z = Math.sin(elapsed * 2.2) * 0.1;
    rig.rightArm.rotation.z = -Math.sin(elapsed * 2.2) * 0.1;
    rig.leftLeg.rotation.x = Math.sin(elapsed * 2.2) * 0.06;
    rig.rightLeg.rotation.x = -Math.sin(elapsed * 2.2) * 0.06;
  } else if (mode === 'wave') {
    rig.bodyRoot.position.y = baseY + Math.abs(Math.sin(elapsed * 3.8)) * 0.1;
    rig.head.rotation.z = Math.sin(elapsed * 3.8) * 0.1;
    rig.rightArm.rotation.z = -1.25 + Math.sin(elapsed * 10) * 0.35;
    rig.leftArm.rotation.z = 0.25;
  } else if (mode === 'jump') {
    const hop = Math.abs(Math.sin(elapsed * 4.5));
    rig.bodyRoot.position.y = baseY + hop * 0.36;
    rig.head.rotation.x = -hop * 0.12;
    rig.leftArm.rotation.z = 0.65 * hop;
    rig.rightArm.rotation.z = -0.65 * hop;
    rig.leftLeg.rotation.x = -0.3 * hop;
    rig.rightLeg.rotation.x = 0.3 * hop;
  } else if (mode === 'drive') {
    rig.bodyRoot.position.y = baseY + Math.sin(elapsed * 7.5) * 0.025;
    rig.head.rotation.y = Math.sin(elapsed * 1.5) * 0.16;
    rig.leftArm.rotation.x = -0.75;
    rig.rightArm.rotation.x = -0.75;
  } else if (mode === 'celebrate') {
    rig.bodyRoot.position.y = baseY + Math.sin(elapsed * 3.2) * 0.07;
    rig.head.rotation.y = Math.sin(elapsed * 1.8) * 0.18;
    rig.leftArm.rotation.z = 0.4 + Math.sin(elapsed * 4.5) * 0.22;
    rig.rightArm.rotation.z = -0.4 - Math.sin(elapsed * 4.5) * 0.22;
  }

  // Gently animate floating stars / halos
  if (rig.floaters && rig.floaters.length) {
    rig.floaters.forEach((f, idx) => {
      if (f.geometry?.type === 'TorusGeometry') {
        f.rotation.z += 0.008 * (idx % 2 === 0 ? 1 : -1);
      } else {
        f.position.y += Math.sin(elapsed * 3.1 + idx * 1.7) * 0.0022;
        f.rotation.y = elapsed * 1.3 + idx;
      }
    });
  }
}
