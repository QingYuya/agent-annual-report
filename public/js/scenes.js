import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AGENT_THEMES,
  createAgentMascot,
  animateMascot,
  createBugLadybug,
  createFourPointStarGeo,
} from './mascots.js';

// Shared fluffy 3D cloud helper
function createCloud(scale = 1) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.0 });
  const puffs = [
    [0, 0, 0, 0.55],
    [-0.45, -0.08, 0.08, 0.38],
    [0.48, -0.06, 0.06, 0.42],
    [0.18, 0.22, -0.05, 0.36],
    [-0.22, 0.18, -0.06, 0.32],
  ];
  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), mat);
    m.position.set(x, y, z);
    m.scale.y = 0.78;
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

// Colorful 4-blade spinning pinwheel
function createPinwheel() {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 8), new THREE.MeshStandardMaterial({ color: 0x8b623f, roughness: 0.8 }));
  stick.position.y = 0.45;
  g.add(stick);

  const blades = new THREE.Group();
  blades.position.set(0, 0.88, 0.04);
  const colors = [0xff6b6b, 0xffd166, 0x06d6a0, 0x4ea8de];
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 4), new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.35 }));
    const pivot = new THREE.Group();
    pivot.rotation.z = (i * Math.PI) / 2;
    b.position.set(0.12, 0.14, 0);
    b.rotation.z = -0.5;
    pivot.add(b);
    blades.add(pivot);
  }
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  blades.add(pin);
  g.add(blades);
  g.userData.blades = blades;
  return g;
}

// Mint-green vintage toy convertible car (Page 1 & 2)
function createVintageCar(accentHex = '#6E7BF2') {
  const g = new THREE.Group();
  const mintMat = new THREE.MeshPhysicalMaterial({ color: 0x6be0c8, roughness: 0.25, clearcoat: 0.85, metalness: 0.1 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.3, metalness: 0.5 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.85 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x9c5b34, roughness: 0.65 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xdff5ff, transmission: 0.65, transparent: true, opacity: 0.55, roughness: 0.08 });

  // Lower chassis
  const body = new THREE.Mesh(new RoundedBoxGeometry(2.35, 0.62, 1.25, 5, 0.22), mintMat);
  body.position.y = 0.48;
  body.castShadow = true;
  g.add(body);

  // Hood bump
  const hood = new THREE.Mesh(new RoundedBoxGeometry(0.85, 0.36, 1.12, 4, 0.16), mintMat);
  hood.position.set(0.75, 0.72, 0);
  g.add(hood);

  // Windshield frame
  const ws = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.55, 1.06, 2, 0.02), glassMat);
  ws.position.set(0.42, 1.02, 0);
  ws.rotation.z = 0.22;
  g.add(ws);

  // Headlights
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xfff8cc, emissive: 0xffe588, emissiveIntensity: 0.9 });
  for (const z of [-0.4, 0.4]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), lightMat);
    hl.position.set(1.18, 0.58, z);
    g.add(hl);
  }

  // Vintage brown leather suitcase strapped to rear trunk
  const suitcase = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.42, 0.88, 3, 0.06), leatherMat);
  suitcase.position.set(-0.88, 0.96, 0);
  suitcase.rotation.z = 0.1;
  suitcase.castShadow = true;
  g.add(suitcase);
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x4e2d18, roughness: 0.7 });
  for (const z of [-0.24, 0.24]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.44, 0.06), strapMat);
    strap.position.set(-0.88, 0.96, z);
    strap.rotation.z = 0.1;
    g.add(strap);
  }

  // 4 Wheels
  const wheels = [];
  for (const [x, z] of [[-0.68, 0.62], [0.68, 0.62], [-0.68, -0.62], [0.68, -0.62]]) {
    const w = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 20), tireMat);
    tire.rotation.x = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.24, 14), trimMat);
    hub.rotation.x = Math.PI / 2;
    w.add(tire, hub);
    w.position.set(x, 0.28, z);
    g.add(w);
    wheels.push(w);
  }

  // Subtle accent stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.07, 1.27), new THREE.MeshStandardMaterial({ color: new THREE.Color(accentHex), roughness: 0.3 }));
  stripe.position.set(0.0, 0.48, 0);
  g.add(stripe);

  g.userData.wheels = wheels;
  return g;
}

// Silver metallic glass-dome UFO (Page 3)
function createUFO(accentHex = '#6E7BF2') {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshPhysicalMaterial({ color: 0xd8e0ec, roughness: 0.18, metalness: 0.78, clearcoat: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x8d9cb3, roughness: 0.3, metalness: 0.85 });
  const domeMat = new THREE.MeshPhysicalMaterial({ color: 0xe6f6ff, transmission: 0.78, transparent: true, opacity: 0.45, roughness: 0.05, clearcoat: 1.0 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xfff5b8, emissive: 0xffdf73, emissiveIntensity: 1.8 });
  const accentMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(accentHex), emissive: new THREE.Color(accentHex), emissiveIntensity: 0.7 });

  // Main saucer disc
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.55, 0.28, 36), metalMat);
  disc.scale.y = 0.85;
  disc.castShadow = true;
  g.add(disc);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(1.0, 28, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), rimMat);
  belly.scale.y = 0.42;
  belly.position.y = -0.08;
  g.add(belly);

  // Accent light ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.045, 10, 48), accentMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.02;
  g.add(ring);

  // Bottom glowing lights
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), glowMat);
    lamp.scale.y = 0.45;
    lamp.position.set(Math.cos(a) * 0.96, -0.18, Math.sin(a) * 0.96);
    g.add(lamp);
  }

  // Clear Glass Dome + Antenna
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.54), domeMat);
  dome.position.y = 0.1;
  g.add(dome);

  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.34, 8), rimMat);
  ant.position.y = 1.18;
  const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), accentMat);
  antTip.position.y = 1.38;
  g.add(ant, antTip);

  return g;
}

// Candy-colored 3D Ferris Wheel (Cover, Page 5, Page 6, Night Finale)
function createFerrisWheel(radius = 2.6, isNight = false) {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({
    color: isNight ? 0xffd573 : 0xeef5ff,
    emissive: isNight ? 0xffa833 : 0x000000,
    emissiveIntensity: isNight ? 1.15 : 0,
    roughness: 0.35,
    metalness: 0.4,
  });

  // A-frame support legs
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, radius * 1.4, 8), frameMat);
    leg.position.set(s * 0.8, -radius * 0.55, -0.35);
    leg.rotation.z = s * 0.32;
    g.add(leg);
  }

  const wheel = new THREE.Group();
  const rim1 = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.055, 10, 48), frameMat);
  const rim2 = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.72, 0.035, 8, 36), frameMat);
  wheel.add(rim1, rim2);

  const cabinColors = [0xff8fab, 0x6be0c8, 0xffd166, 0x90dbf4, 0xc8b6ff, 0xffb38a, 0x80ed99, 0xf9c74f];
  const cabins = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    // Spoke
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, radius * 2, 6), frameMat);
    spoke.rotation.z = angle;
    wheel.add(spoke);

    // Gondola cabin
    const cabinPivot = new THREE.Group();
    cabinPivot.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.16);
    const cMat = new THREE.MeshPhysicalMaterial({
      color: cabinColors[i % cabinColors.length],
      emissive: isNight ? cabinColors[i % cabinColors.length] : 0x000000,
      emissiveIntensity: isNight ? 0.55 : 0,
      roughness: 0.28,
      clearcoat: 0.6,
    });
    const cab = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.58, 0.46, 4, 0.12), cMat);
    cab.position.y = -0.3;
    cabinPivot.add(cab);
    wheel.add(cabinPivot);
    cabins.push(cabinPivot);
  }

  g.add(wheel);
  g.userData.wheel = wheel;
  g.userData.cabins = cabins;
  return g;
}

// Mini Pastel Fairy Castle (Cover background)
function createCastle() {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfbf4e4, roughness: 0.5 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x4ea8de, roughness: 0.35 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.5 });

  const mainWall = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.9, 0.65, 3, 0.06), wallMat);
  mainWall.position.y = 0.45;
  g.add(mainWall);

  const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.68, 16), new THREE.MeshStandardMaterial({ color: 0x7395b8 }));
  arch.rotation.x = Math.PI / 2;
  arch.position.set(0, 0.28, 0);
  g.add(arch);

  for (const x of [-0.72, 0.72]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 1.35, 16), wallMat);
    tower.position.set(x, 0.68, 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.68, 16), roofMat);
    roof.position.set(x, 1.68, 0);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), goldMat);
    finial.position.set(x, 2.04, 0);
    g.add(tower, roof, finial);
  }
  return g;
}

// Mini Red-and-White Carousel Tent (Page 6)
function createCarousel() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.24, 24), new THREE.MeshStandardMaterial({ color: 0xfff3d6, roughness: 0.5 }));
  base.position.y = 0.12;
  g.add(base);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.28, 0.85, 16), new THREE.MeshStandardMaterial({ color: 0xf25c54, roughness: 0.45 }));
  roof.position.y = 1.48;
  g.add(roof);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.6, roughness: 0.3 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 8), poleMat);
    pole.position.set(Math.cos(a) * 0.82, 0.68, Math.sin(a) * 0.82);
    g.add(pole);
  }
  return g;
}

// Night Bicycle with Glowing Star Balloons (Page 7 transition)
function createStarBicycle() {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });

  const wheels = [];
  for (const x of [-0.62, 0.62]) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 10, 28), tireMat);
    w.position.set(x, 0.36, 0);
    g.add(w);
    wheels.push(w);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.24, 8), frameMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.56, 0);
  g.add(bar);

  // Glowing 3D star balloons floating above
  const balloons = [];
  const specs = [
    [-0.55, 1.9, -0.1, 0xffe066],
    [0.52, 2.05, -0.05, 0x74c0fc],
    [-0.1, 2.25, -0.2, 0xd0bfff],
  ];
  const stringMat = new THREE.LineBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.55 });
  for (const [x, y, z, col] of specs) {
    const star = new THREE.Mesh(
      createFourPointStarGeo(0.24, 0.1, 0.08, 0.04),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.25, roughness: 0.2 })
    );
    star.position.set(x, y, z);
    g.add(star);
    balloons.push(star);

    const pts = [new THREE.Vector3(x * 0.5, 0.65, 0), new THREE.Vector3(x, y - 0.16, z)];
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), stringMat);
    g.add(line);
  }

  g.userData.wheels = wheels;
  g.userData.balloons = balloons;
  return g;
}

// Cute Blue MCP Plug-Bot Buddy (Page 6 group selfie)
function createMcpBuddy() {
  const g = new THREE.Group();
  const blueMat = new THREE.MeshPhysicalMaterial({ color: 0x3b82f6, roughness: 0.3, clearcoat: 0.7 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });
  const cyanGlow = new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x22d3ee, emissiveIntensity: 1.8 });

  const head = new THREE.Mesh(new RoundedBoxGeometry(0.65, 0.54, 0.5, 4, 0.1), blueMat);
  head.position.y = 0.76;
  const screen = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.36, 0.04, 2, 0.03), darkMat);
  screen.position.set(0, 0.76, 0.245);
  const eL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.02), cyanGlow);
  eL.position.set(-0.1, 0.76, 0.27);
  const eR = eL.clone();
  eR.position.x = 0.1;

  // Plug prongs on top of head!
  for (const px of [-0.14, 0.14]) {
    const prong = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.2, 0.08, 2, 0.02), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 }));
    prong.position.set(px, 1.12, 0);
    g.add(prong);
  }

  const body = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.44, 0.34, 3, 0.08), blueMat);
  body.position.y = 0.28;
  const bug = createBugLadybug();
  bug.scale.setScalar(0.8);
  bug.position.set(0.28, 0.42, 0.22);

  g.add(head, screen, eL, eR, body, bug);
  return g;
}

// Cute Hovering Subagent Drone Buddy (Page 6 group selfie)
function createSubagentDrone() {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.22, clearcoat: 0.8 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xa5b4fc, emissive: 0x818cf8, emissiveIntensity: 1.8 });

  const body = new THREE.Mesh(new RoundedBoxGeometry(0.58, 0.36, 0.42, 4, 0.12), whiteMat);
  const visor = new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.2, 0.04, 2, 0.04), visorMat);
  visor.position.z = 0.2;
  const eL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), glowMat);
  eL.position.set(-0.1, 0, 0.22);
  const eR = eL.clone();
  eR.position.x = 0.1;

  // Mini rotors
  const rotors = [];
  for (const sx of [-0.36, 0.36]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.05), new THREE.MeshStandardMaterial({ color: 0x64748b }));
    r.position.set(sx, 0.24, 0);
    g.add(r);
    rotors.push(r);
  }
  g.add(body, visor, eL, eR);
  g.userData.rotors = rotors;
  return g;
}

// =========================================================================
// MAIN ANNUAL REPORT 3D ENGINE (Controls all 9 Story Stages!)
// =========================================================================
export class AnnualReport3DWorld {
  constructor(canvas, initialAgentId = 'antigravity') {
    this.canvas = canvas;
    this.agentId = initialAgentId;
    this.stageIndex = 0; // 0..8
    this.pointer = { x: 0, y: 0 };
    this.clock = new THREE.Clock();
    this.stageGroups = {};
    this.stageMascots = {};
    this.dynamicUpdaters = [];
    this.isNight = false;

    this.initRenderer();
    this.initSkyAndLights();
    this.buildAllStages();
    this.setStage(0, true);
    this.animate();
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true, // enables crisp PNG poster snapshots!
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 120);
    this.camera.position.set(0, 2.0, 8.2);
    this.targetCamPos = new THREE.Vector3(0, 2.0, 8.2);
    this.targetLookAt = new THREE.Vector3(0, 1.0, 0);
    this.currentLookAt = new THREE.Vector3(0, 1.0, 0);

    window.addEventListener('resize', () => this.onResize());
    window.addEventListener('pointermove', (e) => {
      this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    });
  }

  initSkyAndLights() {
    this.hemiLight = new THREE.HemisphereLight(0xdff4ff, 0x7ac766, 1.15);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff9ed, 1.55);
    this.dirLight.position.set(5, 9, 7);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.dirLight);

    this.rimLight = new THREE.DirectionalLight(0xb8a6ff, 0.85);
    this.rimLight.position.set(-6, 4, -5);
    this.scene.add(this.rimLight);

    // Ambient floating clouds filling full desktop widescreen sky!
    this.ambientClouds = new THREE.Group();
    const cloudSpots = [
      [-6.8, 3.6, -7.5, 1.6],
      [6.4, 3.8, -8.0, 1.4],
      [-5.2, 1.2, -9.5, 1.2],
      [5.8, 1.5, -9.0, 1.35],
      [0.4, 4.6, -11.0, 1.7],
      [-9.0, 2.4, -10.5, 1.8],
      [9.2, 2.6, -10.5, 1.75],
    ];
    for (const [x, y, z, s] of cloudSpots) {
      const c = createCloud(s);
      c.position.set(x, y, z);
      c.userData.baseX = x;
      c.userData.speed = 0.08 + Math.random() * 0.08;
      this.ambientClouds.add(c);
    }
    this.scene.add(this.ambientClouds);

    // Night starfield particles (hidden during daytime)
    const starGeo = new THREE.BufferGeometry();
    const starCount = 320;
    const pos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 34;
      pos[i * 3 + 1] = Math.random() * 14 - 2;
      pos[i * 3 + 2] = -6 - Math.random() * 16;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xfef9c3, size: 0.12, transparent: true, opacity: 0 })
    );
    this.scene.add(this.starField);
  }

  clearStages() {
    for (const key of Object.keys(this.stageGroups)) {
      this.scene.remove(this.stageGroups[key]);
    }
    this.stageGroups = {};
    this.stageMascots = {};
    this.dynamicUpdaters = [];
  }

  setAgent(agentId) {
    if (!AGENT_THEMES[agentId]) return;
    this.agentId = agentId;
    this.clearStages();
    this.buildAllStages();
    this.setStage(this.stageIndex, true);
  }

  buildAllStages() {
    const theme = AGENT_THEMES[this.agentId] || AGENT_THEMES.antigravity;
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x67c454, roughness: 0.82 });
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x5ab8f0,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      transmission: 0.2,
    });

    // --- STAGE 0: Cover Landing (Tree, Lake, Castle, Ferris Wheel, Mascot looking forward) ---
    {
      const g = new THREE.Group();
      // Foreground grass hill
      const hill = new THREE.Mesh(new THREE.SphereGeometry(5.2, 32, 18), grassMat);
      hill.scale.set(1.4, 0.35, 1.0);
      hill.position.set(0, -2.0, 0.5);
      hill.receiveShadow = true;
      g.add(hill);

      // Sparkling lake
      const lake = new THREE.Mesh(new THREE.CircleGeometry(4.2, 36), waterMat);
      lake.rotation.x = -Math.PI / 2;
      lake.position.set(0.4, -0.42, -3.5);
      g.add(lake);

      // Far grassy island + Castle + Ferris Wheel
      const farHill = new THREE.Mesh(new THREE.SphereGeometry(3.2, 24, 16), grassMat);
      farHill.scale.set(1.3, 0.42, 1.0);
      farHill.position.set(0.7, -1.25, -6.2);
      g.add(farHill);

      const castle = createCastle();
      castle.position.set(0.65, -0.05, -6.0);
      castle.scale.setScalar(0.82);
      g.add(castle);

      const wheel = createFerrisWheel(1.4, false);
      wheel.position.set(2.1, 0.95, -6.8);
      g.add(wheel);

      // Stylized left foreground tree
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 3.6, 12), new THREE.MeshStandardMaterial({ color: 0x7c5032, roughness: 0.9 }));
      trunk.position.set(-1.55, 1.2, 0.2);
      g.add(trunk);
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x4ca83e, roughness: 0.78 });
      for (const [x, y, z, r] of [[-1.3, 2.8, 0.3, 0.95], [-0.55, 3.15, 0.2, 0.72], [-1.9, 2.4, 0.1, 0.8]]) {
        const foliage = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 14), leafMat);
        foliage.position.set(x, y, z);
        g.add(foliage);
      }

      // Hero Mascot (facing away-ish 3/4 toward castle, lower so cover title sits in open sky!)
      const m = createAgentMascot(this.agentId);
      m.root.position.set(-0.62, -0.58, 0.95);
      m.root.rotation.y = Math.PI * 0.72;
      m.root.scale.setScalar(0.68);
      g.add(m.root);

      // Animated Bug Ladybug hovering over lake
      const bug = createBugLadybug();
      bug.position.set(0.45, 0.25, -1.4);
      bug.scale.setScalar(1.3);
      g.add(bug);

      this.stageMascots[0] = m;
      this.stageGroups[0] = g;
      this.scene.add(g);
      this.dynamicUpdaters.push((t) => {
        if (!g.visible) return;
        wheel.userData.wheel.rotation.z = t * 0.25;
        wheel.userData.cabins.forEach((c) => (c.rotation.z = -t * 0.25));
        bug.position.y = 0.22 + Math.sin(t * 4.2) * 0.16;
        bug.position.x = 0.45 + Math.cos(t * 1.4) * 0.35;
        bug.rotation.y = Math.sin(t * 1.4) * 0.5;
        animateMascot(m, t, 'idle');
      });
    }

    // --- STAGE 1: Journey & Car Road Trip ---
    {
      const g = new THREE.Group();
      const lawn = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), grassMat);
      lawn.rotation.x = -Math.PI / 2;
      lawn.position.y = -0.5;
      lawn.receiveShadow = true;
      g.add(lawn);

      // Asphalt Road
      const road = new THREE.Mesh(new THREE.BoxGeometry(20, 0.06, 1.75), new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.9 }));
      road.position.set(0, -0.47, 0.4);
      g.add(road);
      for (let i = -5; i <= 5; i++) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.07, 0.08), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
        dash.position.set(i * 1.6, -0.46, 0.4);
        g.add(dash);
      }

      // Vintage Mint Car + Mascot driving!
      const carGroup = new THREE.Group();
      const car = createVintageCar(theme.accent);
      carGroup.add(car);

      const m = createAgentMascot(this.agentId);
      m.root.scale.setScalar(0.56);
      m.root.position.set(0.05, 0.38, 0);
      m.root.rotation.y = Math.PI * 0.42;
      carGroup.add(m.root);

      carGroup.position.set(-0.32, -0.45, 0.5);
      carGroup.rotation.y = -0.18;
      g.add(carGroup);

      // Wooden Road Signpost + Floating Pastel Balloons
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.55, 8), new THREE.MeshStandardMaterial({ color: 0x8b5e3c, roughness: 0.85 }));
      post.position.set(1.32, 0.25, -0.55);
      const sign = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 20), new THREE.MeshStandardMaterial({ color: 0xc89968, roughness: 0.75 }));
      sign.rotation.x = Math.PI / 2;
      sign.position.set(1.32, 1.0, -0.55);
      g.add(post, sign);

      const balloons = [];
      for (const [x, y, col] of [[1.55, 1.9, 0xffd166], [1.85, 1.78, 0xff8fab], [1.3, 1.72, 0x90dbf4]]) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 14), new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.25, clearcoat: 0.7 }));
        b.scale.y = 1.15;
        b.position.set(x, y, -0.6);
        g.add(b);
        balloons.push(b);
      }

      this.stageMascots[1] = m;
      this.stageGroups[1] = g;
      this.scene.add(g);
      this.dynamicUpdaters.push((t) => {
        if (!g.visible) return;
        carGroup.position.y = -0.45 + Math.sin(t * 9) * 0.015;
        car.userData.wheels.forEach((w) => (w.rotation.z = -t * 5));
        balloons.forEach((b, i) => (b.position.y += Math.sin(t * 2.5 + i) * 0.002));
        animateMascot(m, t, 'drive');
      });
    }

    // --- STAGE 2: Clock & Car Parked on Meadow + Pinwheel ---
    {
      const g = new THREE.Group();
      const lawn = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), grassMat);
      lawn.rotation.x = -Math.PI / 2;
      lawn.position.y = -0.95;
      lawn.receiveShadow = true;
      g.add(lawn);

      const carGroup = new THREE.Group();
      const car = createVintageCar(theme.accent);
      carGroup.add(car);
      const m = createAgentMascot(this.agentId);
      m.root.scale.setScalar(0.55);
      m.root.position.set(0.05, 0.38, 0);
      m.root.rotation.y = Math.PI * 0.15;
      carGroup.add(m.root);

      carGroup.position.set(0.0, -0.94, 0.5);
      carGroup.scale.setScalar(0.86);
      g.add(carGroup);

      const pinwheel = createPinwheel();
      pinwheel.position.set(1.25, -0.95, 1.55);
      g.add(pinwheel);

      // Colorful Diamond Kite floating upper-left
      const kite = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshStandardMaterial({ color: 0xff9f1c, roughness: 0.35 }));
      kite.scale.set(0.8, 1.25, 0.12);
      kite.position.set(-1.35, 0.35, 0.4);
      g.add(kite);

      this.stageMascots[2] = m;
      this.stageGroups[2] = g;
      this.scene.add(g);
      this.dynamicUpdaters.push((t) => {
        if (!g.visible) return;
        pinwheel.userData.blades.rotation.z = -t * 2.8;
        kite.position.y = 0.35 + Math.sin(t * 2.3) * 0.12;
        kite.rotation.z = Math.sin(t * 1.9) * 0.25;
        animateMascot(m, t, 'idle');
      });
    }

    // --- STAGE 3: Compute UFO Hovering Over Reflective Lake ---
    {
      const g = new THREE.Group();
      const water = new THREE.Mesh(new THREE.PlaneGeometry(24, 16), waterMat);
      water.rotation.x = -Math.PI / 2;
      water.position.y = -0.78;
      g.add(water);

      // Rippling water rings
      const ripple = new THREE.Mesh(
        new THREE.RingGeometry(0.9, 1.05, 36),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      );
      ripple.rotation.x = -Math.PI / 2;
      ripple.position.y = -0.76;
      g.add(ripple);

      // Grassy Foreground Bank + Pinwheel
      const bank = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.35, 24), grassMat);
      bank.position.set(0, -0.92, 3.6);
      g.add(bank);
      const pinwheel = createPinwheel();
      pinwheel.position.set(1.1, -0.78, 2.2);
      g.add(pinwheel);

      // Floating Grassy Sky Island (upper right)
      const island = new THREE.Group();
      const iRock = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.65, 8), new THREE.MeshStandardMaterial({ color: 0x9b8770, roughness: 0.9 }));
      iRock.rotation.x = Math.PI;
      const iGrass = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.72, 0.16, 18), grassMat);
      iGrass.position.y = 0.36;
      island.add(iRock, iGrass);
      island.position.set(1.38, 1.45, -1.6);
      g.add(island);

      // UFO + Hero Mascot inside glass dome (lowered slightly so upper copy sits in clear sky)
      const ufoGroup = new THREE.Group();
      const ufo = createUFO(theme.accent);
      ufoGroup.add(ufo);
      const m = createAgentMascot(this.agentId);
      m.root.scale.setScalar(0.46);
      m.root.position.set(0, 0.08, 0);
      ufoGroup.add(m.root);
      ufoGroup.position.set(0, -0.25, 0.25);
      ufoGroup.scale.setScalar(0.92);
      g.add(ufoGroup);

      this.stageMascots[3] = m;
      this.stageGroups[3] = g;
      this.scene.add(g);
      this.dynamicUpdaters.push((t) => {
        if (!g.visible) return;
        ufoGroup.position.y = -0.25 + Math.sin(t * 2.1) * 0.12;
        ufoGroup.rotation.z = Math.sin(t * 1.3) * 0.06;
        ufo.rotation.y = t * 0.5;
        const rScale = 1 + ((t * 0.55) % 1) * 1.1;
        ripple.scale.setScalar(rScale);
        ripple.material.opacity = 0.45 * (1 - ((t * 0.55) % 1));
        island.position.y = 1.45 + Math.sin(t * 1.6 + 1) * 0.08;
        pinwheel.userData.blades.rotation.z = -t * 3.1;
        animateMascot(m, t, 'wave');
      });
    }

    // --- STAGE 4: Peak Day Cloud Rollercoaster ---
    {
      const g = new THREE.Group();
      // Fluffy cloud sea
      for (const [x, y, z, s] of [[-1.6, 0.5, -2.5, 1.2], [1.7, 1.3, -2.8, 1.15], [-0.4, -0.5, -1.8, 1.0], [1.2, -0.3, -2.0, 0.9]]) {
        const c = createCloud(s);
        c.position.set(x, y, z);
        g.add(c);
      }

      // Silver Looping Track Curve
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.6, -1.0, 2.2),
        new THREE.Vector3(-0.6, 0.3, 0.6),
        new THREE.Vector3(0.5, 1.5, -0.5),
        new THREE.Vector3(1.5, 2.4, -1.8),
        new THREE.Vector3(0.4, 2.6, -3.0),
        new THREE.Vector3(-0.9, 1.8, -2.4),
      ]);
      const railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.72, roughness: 0.22 });
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.055, 8, false), railMat);
      const tube2 = tube.clone();
      tube2.position.x = 0.28;
      g.add(tube, tube2);

      // Coaster Cart + Mascot zooming down!
      const cartGroup = new THREE.Group();
      const cart = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.52, 1.25, 4, 0.14), new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, roughness: 0.24, clearcoat: 0.8 }));
      cart.position.y = 0.28;
      cartGroup.add(cart);

      const m = createAgentMascot(this.agentId);
      m.root.scale.setScalar(0.56);
      m.root.position.set(0, 0.35, 0.05);
      cartGroup.add(m.root);

      cartGroup.position.set(0.15, 0.9, 0.2);
      cartGroup.rotation.set(0.32, -0.35, -0.18);
      g.add(cartGroup);

      this.stageMascots[4] = m;
      this.stageGroups[4] = g;
      this.scene.add(g);
      this.dynamicUpdaters.push((t) => {
        if (!g.visible) return;
        const p = (Math.sin(t * 1.1) * 0.5 + 0.5) * 0.22 + 0.22;
        const pt = curve.getPoint(p);
        cartGroup.position.set(pt.x + 0.14, pt.y + 0.1, pt.z);
        animateMascot(m, t, 'celebrate');
      });
    }

    // --- STAGE 5: Models & Languages Cloud Ferris Wheel ---
    {
      const g = new THREE.Group();
      const fw = createFerrisWheel(2.05, false);
      fw.position.set(0.55, -0.15, -0.4);
      g.add(fw);

      const m = createAgentMascot(this.agentId);
      m.root.scale.setScalar(0.52);
      m.root.position.set(-0.95, -0.75, 1.1);
      m.root.rotation.y = 0.35;
      g.add(m.root);

      for (const [x, y, z, s] of [[-1.5, -1.1, 0.3, 1.0], [1.4, -1.2, -0.8, 1.2]]) {
        const c = createCloud(s);
        c.position.set(x, y, z);
        g.add(c);
      }

      this.stageMascots[5] = m;
      this.stageGroups[5] = g;
      this.scene.add(g);
      this.dynamicUpdaters.push((t) => {
        if (!g.visible) return;
        fw.userData.wheel.rotation.z = t * 0.3;
        fw.userData.cabins.forEach((c) => (c.rotation.z = -t * 0.3));
        animateMascot(m, t, 'wave');
      });
    }

    // --- STAGE 6: Toolchain / MCP / Subagent Group Selfie Meadow ---
    {
      const g = new THREE.Group();
      const lawn = new THREE.Mesh(new THREE.CircleGeometry(7, 32), grassMat);
      lawn.rotation.x = -Math.PI / 2;
      lawn.position.y = -0.85;
      lawn.receiveShadow = true;
      g.add(lawn);

      // Carousel + Ferris Wheel background
      const carousel = createCarousel();
      carousel.position.set(-1.35, -0.85, -2.5);
      carousel.scale.setScalar(0.85);
      g.add(carousel);

      const fw = createFerrisWheel(1.75, false);
      fw.position.set(1.3, 0.35, -3.3);
      g.add(fw);

      // Hero Agent Center + Selfie Stick!
      const hero = createAgentMascot(this.agentId);
      hero.root.scale.setScalar(0.68);
      hero.root.position.set(0.05, -0.85, 0.65);
      g.add(hero.root);

      // Selfie stick + glowing phone screen
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.05, 8), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8 }));
      stick.position.set(0.45, 0.15, 1.05);
      stick.rotation.set(0.35, 0, -0.45);
      const phone = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.22, 0.03, 2, 0.02), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
      phone.position.set(0.68, 0.56, 1.24);
      phone.rotation.set(0.15, -0.25, 0.05);
      const phScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.16), new THREE.MeshBasicMaterial({ color: 0xbae6fd }));
      phScreen.position.set(0.675, 0.56, 1.22);
      phScreen.rotation.set(0.15, Math.PI - 0.25, 0.05);
      g.add(stick, phone, phScreen);

      // Partner 1: Claude buddy (or TRAE if current is Claude)
      const buddyId = this.agentId === 'claude' ? 'trae' : 'claude';
      const buddy = createAgentMascot(buddyId);
      buddy.root.scale.setScalar(0.56);
      buddy.root.position.set(-0.92, -0.85, 0.45);
      buddy.root.rotation.y = 0.28;
      g.add(buddy.root);

      // Partner 2: Blue MCP Plug-Bot holding red Bug Ladybug
      const mcpBot = createMcpBuddy();
      mcpBot.scale.setScalar(0.75);
      mcpBot.position.set(0.98, -0.85, 0.4);
      mcpBot.rotation.y = -0.32;
      g.add(mcpBot);

      // Partner 3: Hovering Subagent Drone
      const drone = createSubagentDrone();
      drone.position.set(-0.72, 0.55, 0.3);
      drone.rotation.y = 0.25;
      g.add(drone);

      this.stageMascots[6] = hero;
      this.stageGroups[6] = g;
      this.scene.add(g);
      this.dynamicUpdaters.push((t) => {
        if (!g.visible) return;
        fw.userData.wheel.rotation.z = t * 0.22;
        fw.userData.cabins.forEach((c) => (c.rotation.z = -t * 0.22));
        carousel.rotation.y = t * 0.45;
        drone.position.y = 0.55 + Math.sin(t * 3.4) * 0.14;
        drone.userData.rotors.forEach((r) => (r.rotation.y = t * 18));
        animateMascot(hero, t, 'celebrate');
        animateMascot(buddy, t, 'wave');
      });
    }

    // --- STAGE 7: Nightfall Bicycle with Glowing Star Balloons ---
    {
      const g = new THREE.Group();
      const bikeGroup = new THREE.Group();
      const bike = createStarBicycle();
      bikeGroup.add(bike);

      const m = createAgentMascot(this.agentId);
      m.root.scale.setScalar(0.58);
      m.root.position.set(-0.08, 0.42, 0);
      m.root.rotation.y = Math.PI * 0.42;
      bikeGroup.add(m.root);

      bikeGroup.position.set(0, -0.25, 0.4);
      g.add(bikeGroup);

      this.stageMascots[7] = m;
      this.stageGroups[7] = g;
      this.scene.add(g);
      this.dynamicUpdaters.push((t) => {
        if (!g.visible) return;
        bikeGroup.position.y = -0.25 + Math.sin(t * 2.2) * 0.12;
        bike.userData.wheels.forEach((w) => (w.rotation.z = -t * 4));
        bike.userData.balloons.forEach((b, i) => {
          b.rotation.y = t * 1.4 + i;
          b.position.y += Math.sin(t * 2.8 + i) * 0.0025;
        });
        animateMascot(m, t, 'drive');
      });
    }

    // --- STAGE 8: Midnight Finale Golden Ferris Wheel + Hero Character Close-up ---
    {
      const g = new THREE.Group();
      // Background glowing golden ferris wheel (pushed gently to lower right)
      const nightWheel = createFerrisWheel(2.3, true);
      nightWheel.position.set(1.55, -1.25, -4.8);
      g.add(nightWheel);

      // Hero Mascot sized & framed cleanly INSIDE the holographic collectible card window above the footer!
      const m = createAgentMascot(this.agentId);
      m.root.scale.setScalar(0.54);
      m.root.position.set(0, 0.26, 0.3);
      g.add(m.root);

      // Floating glowing yellow & cyan 3D stars around hero
      const starA = new THREE.Mesh(
        createFourPointStarGeo(0.14, 0.052, 0.045, 0.018),
        new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffc300, emissiveIntensity: 1.4 })
      );
      starA.position.set(0.68, 1.25, 0.35);
      const starB = new THREE.Mesh(
        createFourPointStarGeo(0.11, 0.045, 0.04, 0.018),
        new THREE.MeshStandardMaterial({ color: 0x74c0fc, emissive: 0x38bdf8, emissiveIntensity: 1.4 })
      );
      starB.position.set(-0.7, 0.98, 0.35);
      g.add(starA, starB);

      this.stageMascots[8] = m;
      this.stageGroups[8] = g;
      this.scene.add(g);
      this.dynamicUpdaters.push((t) => {
        if (!g.visible) return;
        nightWheel.userData.wheel.rotation.z = t * 0.16;
        nightWheel.userData.cabins.forEach((c) => (c.rotation.z = -t * 0.16));
        starA.rotation.y = t * 1.4;
        starA.position.y = 1.25 + Math.sin(t * 2.4) * 0.07;
        starB.rotation.y = -t * 1.2;
        starB.position.y = 0.98 + Math.cos(t * 2.2) * 0.07;
        animateMascot(m, t, 'idle');
      });
    }
  }

  setStage(idx, instant = false) {
    this.stageIndex = idx;
    this.isNight = idx >= 7;

    for (const [k, grp] of Object.entries(this.stageGroups)) {
      grp.visible = Number(k) === idx;
    }

    // Per-stage carefully framed camera coordinates so the 3D subject never collides with HTML copy!
    const camPresets = {
      0: { pos: [0, 1.55, 6.8], look: [0, 0.72, -0.5] },
      1: { pos: [0, 1.55, 6.7], look: [0, 0.75, 0] },
      2: { pos: [0, 0.95, 6.2], look: [0, 0.35, 0] },
      3: { pos: [0, 1.15, 6.6], look: [0, 0.45, 0] },
      4: { pos: [0, 1.35, 6.0], look: [0, 0.55, -0.4] },
      5: { pos: [0, 1.05, 6.8], look: [0, 0.35, 0] },
      6: { pos: [0, 1.25, 7.0], look: [0, 0.45, 0] },
      7: { pos: [0, 1.15, 6.2], look: [0, 0.65, 0] },
      8: { pos: [0, 0.88, 6.4], look: [0, 0.52, 0.4] },
    };

    const preset = camPresets[idx] || camPresets[0];
    this.targetCamPos.set(...preset.pos);
    this.targetLookAt.set(...preset.look);

    if (instant) {
      this.camera.position.copy(this.targetCamPos);
      this.currentLookAt.copy(this.targetLookAt);
      this.camera.lookAt(this.currentLookAt);
    }

    // Day vs Night lighting & atmosphere
    this.ambientClouds.visible = !this.isNight;
    this.starField.material.opacity = this.isNight ? 0.9 : 0;
    this.hemiLight.intensity = this.isNight ? 0.55 : 1.18;
    this.dirLight.intensity = this.isNight ? 0.95 : 1.55;
    this.dirLight.color.setHex(this.isNight ? 0xdbeafe : 0xfff9ed);
    this.rimLight.intensity = this.isNight ? 1.55 : 0.85;
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const t = this.clock.getElapsedTime();

    // Smooth camera glide + subtle parallax
    const px = this.pointer.x * 0.25;
    const py = this.pointer.y * 0.14;
    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, this.targetCamPos.x + px, 0.06);
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, this.targetCamPos.y + py, 0.06);
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, this.targetCamPos.z, 0.06);
    this.currentLookAt.lerp(this.targetLookAt, 0.07);
    this.camera.lookAt(this.currentLookAt);

    // Drift sky clouds
    for (const c of this.ambientClouds.children) {
      c.position.x = c.userData.baseX + Math.sin(t * c.userData.speed) * 0.85;
    }

    if (this.isNight) {
      this.starField.rotation.y = t * 0.015;
    }

    for (const fn of this.dynamicUpdaters) fn(t);
    this.renderer.render(this.scene, this.camera);
  }
}
