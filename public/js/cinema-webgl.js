import * as THREE from 'three';

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Cinema 2.5D Depth-Parallax + Seamless Widescreen Sky-Bleed + Liquid Optical Dissolve + Living Water Shimmer
const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform vec2 uTexASize;
  uniform vec2 uTexBSize;
  uniform vec2 uResolution;
  uniform float uProgress;
  uniform float uTime;
  uniform vec2 uMouse;
  uniform float uWaterA;
  uniform float uWaterB;
  uniform float uNightMix;
  uniform float uFocusZoomA;
  uniform float uFocusZoomB;
  uniform vec2 uFocusOffsetA;
  uniform vec2 uFocusOffsetB;
  uniform float uReducedMotion;

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  // Ultra-fast 120fps sunlit sky & soft cloud puffs for wide desktop wings (zero heavy FBM loop!)
  vec3 renderAmbientSkyWings(vec2 uv, float motionAmp) {
    vec3 skyTop = vec3(0.28, 0.67, 0.96);
    vec3 skyMid = vec3(0.54, 0.82, 0.98);
    vec3 skyLow = vec3(0.80, 0.93, 1.00);
    vec3 sky = mix(skyLow, skyMid, smoothstep(0.0, 0.52, uv.y));
    sky = mix(sky, skyTop, smoothstep(0.45, 1.0, uv.y));

    float drift = uTime * 0.03 * motionAmp;
    vec2 p = vec2(uv.x * 3.1 - drift + uMouse.x * 0.03 * motionAmp, uv.y * 2.4);
    float c = sin(p.x * 2.1 + sin(p.y * 2.8)) * cos(p.y * 2.2 - cos(p.x * 1.7)) * 0.5 + 0.5;
    float cloudMask = smoothstep(0.52, 0.86, c) * smoothstep(0.08, 0.32, uv.y) * smoothstep(0.96, 0.65, uv.y);
    return mix(sky, vec3(0.98, 0.99, 1.0), cloudMask * 0.62);
  }

  vec3 samplePortrait(sampler2D tex, vec2 texSize, vec2 baseUv, float hasWater, float focusZoom, vec2 focusOffset, float motionAmp) {
    float viewAspect = uResolution.x / max(uResolution.y, 1.0);
    float imgAspect = texSize.x / max(texSize.y, 1.0);

    float depthFactor = mix(0.45, 1.35, 1.0 - baseUv.y);
    vec2 parallax = vec2(-uMouse.x * 0.018, -uMouse.y * 0.012) * depthFactor * motionAmp;
    float breatheZoom = focusZoom + sin(uTime * 0.45) * 0.012 * motionAmp;

    if (viewAspect <= imgAspect * 1.12) {
      vec2 scale = vec2(viewAspect / imgAspect, 1.0);
      vec2 uv = (baseUv - 0.5) * scale / breatheZoom + 0.5 + parallax + focusOffset;
      if (hasWater > 0.5 && motionAmp > 0.01) {
        float waterMask = smoothstep(0.46, 0.28, baseUv.y) * smoothstep(0.05, 0.16, baseUv.y);
        uv.x += (sin(uv.y * 54.0 - uTime * 2.2 + uv.x * 10.0) * 0.0024) * waterMask * motionAmp;
      }
      return texture2D(tex, clamp(uv, vec2(0.002), vec2(0.998))).rgb;
    }

    float stageHalfW = (imgAspect / viewAspect) * 0.5;
    vec2 stageUv = vec2((baseUv.x - 0.5) / (stageHalfW * 2.0) + 0.5, baseUv.y);
    stageUv = (stageUv - 0.5) / breatheZoom + 0.5 + parallax + focusOffset;
    if (hasWater > 0.5 && motionAmp > 0.01) {
      float waterMask = smoothstep(0.46, 0.28, baseUv.y) * smoothstep(0.05, 0.16, baseUv.y);
      stageUv.x += (sin(stageUv.y * 54.0 - uTime * 2.2 + stageUv.x * 10.0) * 0.0024) * waterMask * motionAmp;
    }
    return texture2D(tex, clamp(stageUv, vec2(0.002), vec2(0.998))).rgb;
  }

  void main() {
    float motionAmp = 1.0 - uReducedMotion;
    float p = smoothstep(0.0, 1.0, uProgress);

    float viewAspect = uResolution.x / max(uResolution.y, 1.0);
    float imgAspect = uTexBSize.x / max(uTexBSize.y, 1.0);
    float stageHalfW = (imgAspect / viewAspect) * 0.5;
    float dx = abs(vUv.x - 0.5);
    float isWide = step(imgAspect * 1.12, viewAspect);
    float wingFeather = isWide * smoothstep(stageHalfW * 0.96, stageHalfW * 1.015, dx);

    vec3 col;
    float transPeak = sin(p * 3.14159265);

    if (wingFeather > 0.995) {
      // Outside center 9:16 portrait stage on desktop: render pure fast sky wings (0 image texture lookups!)
      col = renderAmbientSkyWings(vUv, motionAmp);
    } else {
      vec3 portraitCol;
      if (p >= 0.999) {
        portraitCol = samplePortrait(uTexB, uTexBSize, vUv, uWaterB, uFocusZoomB, uFocusOffsetB, motionAmp);
      } else {
        vec2 dir = vUv - 0.5;
        float n = noise(vUv * 4.5 + vec2(0.0, uTime * 0.25));
        vec2 warpA = dir * (transPeak * 0.036 * motionAmp);
        vec2 warpB = -dir * (transPeak * 0.036 * motionAmp);
        vec3 colA = samplePortrait(uTexA, uTexASize, vUv + warpA, uWaterA, uFocusZoomA, uFocusOffsetA, motionAmp);
        vec3 colB = samplePortrait(uTexB, uTexBSize, vUv + warpB, uWaterB, uFocusZoomB, uFocusOffsetB, motionAmp);
        float wipe = smoothstep(p * 1.3 - 0.3, p * 1.3, vUv.y * 0.45 + n * 0.35 + 0.15);
        portraitCol = mix(colA, colB, clamp(mix(p, 1.0 - wipe, 0.35), 0.0, 1.0));
      }
      col = wingFeather > 0.001 ? mix(portraitCol, renderAmbientSkyWings(vUv, motionAmp), wingFeather) : portraitCol;
    }

    // Midnight aurora & starry twilight grading for Finale stage
    if (uNightMix > 0.001) {
      vec3 nightSky = mix(vec3(0.035, 0.055, 0.15), vec3(0.095, 0.11, 0.29), smoothstep(0.0, 1.0, vUv.y));
      float aurora = sin(vUv.x * 3.2 + uTime * 0.32) * 0.5 + 0.5;
      float auroraBand = smoothstep(0.18, 0.65, vUv.y) * smoothstep(0.95, 0.45, vUv.y);
      nightSky += mix(vec3(0.18, 0.12, 0.38), vec3(0.08, 0.25, 0.44), aurora) * auroraBand * 0.58;
      vec3 tintedScene = col * vec3(0.16, 0.20, 0.42);
      vec3 nightComposite = mix(nightSky, tintedScene + nightSky * 0.72, 0.28);
      col = mix(col, nightComposite, uNightMix);
    }

    // Gentle sunlit diagonal shimmer / night aura bloom
    float ray = sin((vUv.x * 2.4 + vUv.y * 1.6) - uTime * 0.38) * 0.5 + 0.5;
    float rayMask = smoothstep(0.45, 0.98, vUv.y) * smoothstep(0.0, 0.6, ray);
    vec3 dayGlow = vec3(1.0, 0.98, 0.94) * rayMask * 0.055 * (1.0 - uNightMix) * motionAmp;
    vec3 nightGlow = vec3(0.46, 0.48, 0.95) * rayMask * 0.09 * uNightMix * motionAmp;
    col += dayGlow + nightGlow + vec3(transPeak * 0.06);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const PARTICLE_VERT = /* glsl */ `
  precision highp float;
  attribute float aScale;
  attribute float aPhase;
  uniform float uTime;
  uniform vec2 uMouse;
  uniform float uNightMix;
  uniform float uReducedMotion;
  varying float vAlpha;
  varying float vPhase;

  void main() {
    float motion = 1.0 - uReducedMotion;
    vec3 pos = position;
    pos.y += mod(uTime * (0.09 + aScale * 0.04) * motion + aPhase, 4.0) - 2.0;
    pos.x += sin(uTime * 0.55 + aPhase * 6.28) * 0.18 * motion + uMouse.x * 0.22 * aScale * motion;
    pos.y += uMouse.y * 0.14 * aScale * motion;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = (18.0 + aScale * 26.0) * (1.0 / -mvPos.z);

    float twinkle = 0.55 + 0.45 * sin(uTime * (1.8 + aScale) + aPhase * 12.0);
    vAlpha = twinkle * mix(0.46, 0.88, uNightMix);
    vPhase = aPhase;
  }
`;

const PARTICLE_FRAG = /* glsl */ `
  precision highp float;
  uniform float uNightMix;
  varying float vAlpha;
  varying float vPhase;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float soft = exp(-d * d * 14.0);
    float star = max(0.0, 1.0 - abs(c.x) * 9.0) * max(0.0, 1.0 - abs(c.y) * 2.2)
               + max(0.0, 1.0 - abs(c.y) * 9.0) * max(0.0, 1.0 - abs(c.x) * 2.2);
    float shape = mix(soft, max(soft, star * 0.78), uNightMix);

    vec3 dayCol = mix(vec3(1.0, 0.99, 0.92), vec3(0.84, 0.94, 1.0), vPhase);
    vec3 nightCol = mix(vec3(1.0, 0.91, 0.56), vec3(0.65, 0.84, 1.0), vPhase);
    vec3 col = mix(dayCol, nightCol, uNightMix);
    gl_FragColor = vec4(col, shape * vAlpha);
  }
`;

export class CinemaWebGLEngine {
  constructor(canvas, sceneManifest) {
    this.canvas = canvas;
    this.manifest = sceneManifest;
    this.textures = new Map();
    this.currentId = 0;
    this.mouseTarget = new THREE.Vector2(0, 0);
    this.mouseCurrent = new THREE.Vector2(0, 0);
    this.clock = new THREE.Clock();
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0;

    this.init();
  }

  init() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.bgScene = new THREE.Scene();
    this.bgCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const placeholder = new THREE.DataTexture(new Uint8Array([102, 184, 248, 255]), 1, 1);
    placeholder.needsUpdate = true;

    this.uniforms = {
      uTexA: { value: placeholder },
      uTexB: { value: placeholder },
      uTexASize: { value: new THREE.Vector2(9, 16) },
      uTexBSize: { value: new THREE.Vector2(9, 16) },
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uProgress: { value: 1.0 },
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uWaterA: { value: 0 },
      uWaterB: { value: 0 },
      uNightMix: { value: 0 },
      uFocusZoomA: { value: 1.04 },
      uFocusZoomB: { value: 1.04 },
      uFocusOffsetA: { value: new THREE.Vector2(0, 0) },
      uFocusOffsetB: { value: new THREE.Vector2(0, 0) },
      uReducedMotion: { value: this.reducedMotion },
    };

    const quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        uniforms: this.uniforms,
        depthWrite: false,
        depthTest: false,
      })
    );
    this.bgScene.add(quad);

    // Overlay 3D Floating Atmosphere Particles Scene
    this.fxScene = new THREE.Scene();
    this.fxCamera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 20);
    this.fxCamera.position.z = 4.2;

    const count = 90;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 7.2;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 4.6;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 2.5;
      scales[i] = 0.4 + Math.random() * 1.1;
      phases[i] = Math.random();
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pGeo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    pGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.fxUniforms = {
      uTime: this.uniforms.uTime,
      uMouse: this.uniforms.uMouse,
      uNightMix: this.uniforms.uNightMix,
      uReducedMotion: this.uniforms.uReducedMotion,
    };

    const particles = new THREE.Points(
      pGeo,
      new THREE.ShaderMaterial({
        vertexShader: PARTICLE_VERT,
        fragmentShader: PARTICLE_FRAG,
        uniforms: this.fxUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.fxScene.add(particles);

    this.renderer.autoClear = false;

    window.addEventListener('resize', () => this.onResize());
    window.addEventListener('pointermove', (e) => {
      this.mouseTarget.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouseTarget.y = -(e.clientY / window.innerHeight) * 2 + 1;
    }, { passive: true });

    this.preloadAll();
    this.animate();
  }

  preloadAll() {
    const loader = new THREE.TextureLoader();
    const urlCache = new Map();
    for (const [id, info] of Object.entries(this.manifest)) {
      const numId = Number(id);
      const onLoaded = (tex) => {
        this.textures.set(numId, {
          tex,
          w: tex.image?.naturalWidth || 900,
          h: tex.image?.naturalHeight || 1600,
          water: info.water ? 1 : 0,
          night: info.night ? 1 : 0,
          zoom: info.zoom ?? 1.04,
          offset: info.offset ?? [0, 0],
        });
        if (this.currentId === numId) {
          this.applyTextureImmediate(numId);
        }
      };

      if (urlCache.has(info.url)) {
        const entry = urlCache.get(info.url);
        if (entry.tex) onLoaded(entry.tex);
        else entry.waiters.push(onLoaded);
      } else {
        const entry = { tex: null, waiters: [onLoaded] };
        urlCache.set(info.url, entry);
        loader.load(info.url, (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          entry.tex = tex;
          for (const fn of entry.waiters) fn(tex);
        });
      }
    }
  }

  applyTextureImmediate(id) {
    const item = this.textures.get(id);
    if (!item) return;
    this.uniforms.uTexA.value = item.tex;
    this.uniforms.uTexB.value = item.tex;
    this.uniforms.uTexASize.value.set(item.w, item.h);
    this.uniforms.uTexBSize.value.set(item.w, item.h);
    this.uniforms.uWaterA.value = item.water;
    this.uniforms.uWaterB.value = item.water;
    this.uniforms.uNightMix.value = item.night;
    this.uniforms.uFocusZoomA.value = item.zoom;
    this.uniforms.uFocusZoomB.value = item.zoom;
    this.uniforms.uFocusOffsetA.value.set(item.offset[0], item.offset[1]);
    this.uniforms.uFocusOffsetB.value.set(item.offset[0], item.offset[1]);
    this.uniforms.uProgress.value = 1.0;
  }

  transitionTo(id, gsapInstance) {
    this.currentId = id;
    const next = this.textures.get(id);
    if (!next) return;

    this.uniforms.uTexA.value = this.uniforms.uTexB.value;
    this.uniforms.uTexASize.value.copy(this.uniforms.uTexBSize.value);
    this.uniforms.uWaterA.value = this.uniforms.uWaterB.value;
    this.uniforms.uFocusZoomA.value = this.uniforms.uFocusZoomB.value;
    this.uniforms.uFocusOffsetA.value.copy(this.uniforms.uFocusOffsetB.value);

    this.uniforms.uTexB.value = next.tex;
    this.uniforms.uTexBSize.value.set(next.w, next.h);
    this.uniforms.uWaterB.value = next.water;
    this.uniforms.uFocusZoomB.value = next.zoom;
    this.uniforms.uFocusOffsetB.value.set(next.offset[0], next.offset[1]);

    if (gsapInstance && !this.reducedMotion) {
      this.uniforms.uProgress.value = 0;
      gsapInstance.killTweensOf(this.uniforms.uProgress);
      gsapInstance.to(this.uniforms.uProgress, {
        value: 1,
        duration: 0.85,
        ease: 'power3.inOut',
      });
      gsapInstance.to(this.uniforms.uNightMix, {
        value: next.night,
        duration: 0.9,
        ease: 'power2.inOut',
      });
    } else {
      this.uniforms.uProgress.value = 1;
      this.uniforms.uNightMix.value = next.night;
    }
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.uniforms.uResolution.value.set(w, h);
    this.fxCamera.aspect = w / h;
    this.fxCamera.updateProjectionMatrix();
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    this.uniforms.uTime.value = this.clock.getElapsedTime();
    this.mouseCurrent.lerp(this.mouseTarget, 0.055);
    this.uniforms.uMouse.value.copy(this.mouseCurrent);

    this.renderer.clear();
    this.renderer.render(this.bgScene, this.bgCamera);
    this.renderer.clearDepth();
    this.renderer.render(this.fxScene, this.fxCamera);
  }
}
