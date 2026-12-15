import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {
  createInstrumentDialTexture,
  getBarkTextures,
  getBlossomTexture,
  getBotanicalLeafTexture,
  getCoinReliefTextures,
  getKnurlBumpTexture,
  getMossTextures,
  getStoneTextures,
  getStudioEnvironment
} from './studioMaterials';

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Quintic cinema S-curve for silky zero-jerk camera departures & landings */
function smoother01(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * c * (c * (c * 6 - 15) + 10);
}

/**
 * Helper to build a naturally tapered organic branch / trunk / root along a Catmull-Rom curve.
 */
function buildTaperedTube(
  points: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  tubularSegs = 20,
  radialSegs = 10
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.82));

    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(a);
      const cos = Math.cos(a);
      const flute = 1 + Math.sin(a * 5 + t * 3.8) * 0.055 * (1 - t);
      const nx = cos * N.x + sin * B.x;
      const ny = cos * N.y + sin * B.y;
      const nz = cos * N.z + sin * B.z;

      positions.push(p.x + r * flute * nx, p.y + r * flute * ny, p.z + r * flute * nz);
      normals.push(nx, ny, nz);
      uvs.push(j / radialSegs, t * 2.6);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Procedural Pinnate Pacific Northwest Sword-Fern Frond CanvasTexture
 */
let cachedFernTex: THREE.CanvasTexture | null = null;
function getFernFrondTexture(): THREE.CanvasTexture {
  if (cachedFernTex) return cachedFernTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 512);

  ctx.strokeStyle = '#335d38';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 502);
  ctx.quadraticCurveTo(124, 260, 128, 18);
  ctx.stroke();

  for (let i = 0; i < 18; i++) {
    const frac = i / 17;
    const y = 476 - frac * 448;
    const span = Math.sin(Math.pow(frac, 0.72) * Math.PI) * 96 + 12;
    const tilt = 16 + frac * 14;

    for (const side of [-1, 1]) {
      const grad = ctx.createLinearGradient(128, y, 128 + side * span, y - tilt);
      grad.addColorStop(0, '#1e4226');
      grad.addColorStop(0.55, '#35693f');
      grad.addColorStop(1, '#61965d');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(128, y + 3.5);
      ctx.quadraticCurveTo(128 + side * span * 0.55, y - tilt * 0.7 - 9, 128 + side * span, y - tilt);
      ctx.quadraticCurveTo(128 + side * span * 0.52, y - tilt * 0.2 + 8, 128, y - 3);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cachedFernTex = tex;
  return tex;
}

/** Soft radial AO contact-shadow grounding decal texture (light-photorealistic-threejs-sets) */
let cachedShadowTex: THREE.CanvasTexture | null = null;
function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 122);
  grad.addColorStop(0, 'rgba(2, 6, 4, 0.78)');
  grad.addColorStop(0.55, 'rgba(3, 8, 5, 0.42)');
  grad.addColorStop(1, 'rgba(3, 8, 5, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  cachedShadowTex = tex;
  return tex;
}

/** Final Cinematic Film-Grade ShaderPass (Anamorphic shadow lift, warm gold highlights, optical vignette, 35mm micro-grain) */
const CINEMA_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uProgress: { value: 0.16 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uProgress;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      // Subtle peripheral optical lens chromatic separation near frame edges only
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);
      vec2 caShift = centered * r2 * 0.0042;
      float cr = texture2D(tDiffuse, clamp(vUv + caShift, 0.001, 0.999)).r;
      float cg = texture2D(tDiffuse, vUv).g;
      float cb = texture2D(tDiffuse, clamp(vUv - caShift, 0.001, 0.999)).b;
      vec3 col = vec3(cr, cg, cb);

      // Filmic S-curve contrast & split-toning (deep forest teal-moss shadows, warm champagne-gold highlights)
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = mix(vec3(0.92, 1.02, 0.96), vec3(0.95, 0.98, 0.94), uProgress);
      vec3 highTint = vec3(1.06, 1.01, 0.92);
      col *= mix(shadowTint, highTint, smoothstep(0.12, 0.78, lum));

      // Gentle highlight rolloff + rich midtone punch
      col = mix(col, col * col * (3.0 - 2.0 * clamp(col, 0.0, 1.0)), 0.24);

      // Soft cinema optical lens vignette preserving center clarity
      float vig = smoothstep(1.15, 0.34, length(centered * vec2(1.22, 1.15)));
      col *= mix(0.68, 1.04, vig);

      // Fine 35mm organic grain breaking up gradient banding in mist
      float grain = (hash12(vUv * vec2(1440.0, 900.0) + fract(uTime * 0.37)) - 0.5) * 0.022;
      col += grain * (0.4 + 0.6 * (1.0 - lum));

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `
};

/**
 * Film-Grade Photorealistic Real-Time 3D Grove Tour + Jatte Axial Coin Dolly Finale (Option 1 — ZERO AI Images)
 * - Full Post-Processing Pipeline: EffectComposer + RenderPass + UnrealBloomPass + 35mm Cinema Grade ShaderPass
 * - Real Soft Shadows (PCFSoftShadowMap) + Contact AO Grounding Decals on every sculpture & cedar
 * - Millimeter-Exact GLB Integration:
 *     1) Station 01 (-8.0): tour-escrow-basin.glb + animated emerald cauldron pool + sculpted gnarled bark roots with
 *        bioluminescent veins + dense Hero-class flowering bonsai sapling
 *     2) Station 02 ( 0.0): tour-keeper-lantern.glb + flame, flickering PointLight & glowing translucent amber glass
 *        anchored DEAD-CENTER INSIDE lantern_glass (1.05, 1.764, 0.0) + engraved clockwork dial on plaque_dial + glowing plaque_jewel
 *     3) Station 03 (+8.0): tour-coin-monument.glb + concentric brass equatorial gimbal (y=2.067) + sculpted 1024px high-relief
 *        gold coin + true Jatte 3D macro axial dolly
 * - Silky slow-damped cinema scroll inertia (quintic easing + damp 3.4/s across 520vh runway)
 *
 * Skills: light-photorealistic-threejs-sets, scroll-3d-scene-tour, block-first-person-camera-motion,
 * design-motion-for-shot-transitions, direct-procedural-short-films, render-depth-snow
 */
export class GroveTourScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;

  // Animated 3D hero elements
  private saplingCanopy: THREE.Group | null = null;
  private basinWaterMat: THREE.ShaderMaterial | null = null;
  private creekWaterMat: THREE.ShaderMaterial | null = null;
  private skyMat: THREE.ShaderMaterial | null = null;
  private mistMat: THREE.ShaderMaterial | null = null;
  private godRayMat: THREE.ShaderMaterial | null = null;
  private firefliesMat: THREE.ShaderMaterial | null = null;
  private conduitMats: THREE.ShaderMaterial[] = [];

  private lanternLight: THREE.PointLight | null = null;
  private lanternBounceLight: THREE.PointLight | null = null;
  private lanternGlassMat: THREE.MeshStandardMaterial | null = null;
  private lanternInnerHaloMat: THREE.ShaderMaterial | null = null;
  private lanternFlame: THREE.Mesh | null = null;

  private coinGimbalRing: THREE.Group | null = null;
  private coinPivot: THREE.Group | null = null;
  private coinSpecLight: THREE.PointLight | null = null;
  private monumentRoot: THREE.Group | null = null;
  private sunKeyLight: THREE.DirectionalLight | null = null;

  private targetProgress = 0.14;
  private smoothedProgress = 0.14;
  private pointerX = 0;
  private pointerY = 0;
  private smoothedPointerX = 0;
  private smoothedPointerY = 0;
  private elapsed = 0;
  private visible = true;
  private paused = false;
  private reducedMotion = false;
  private isMobile = false;
  private observer: IntersectionObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private tmpPos = new THREE.Vector3();
  private tmpLook = new THREE.Vector3();

  constructor(container: HTMLElement, reducedMotion: boolean) {
    this.container = container;
    this.reducedMotion = reducedMotion;
    this.isMobile = window.innerWidth <= 680;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050b08);
    // Atmospheric volumetric Pacific Northwest mist fog (veils distant silhouettes softly!)
    this.scene.fog = new THREE.FogExp2(0x07130d, 0.062);

    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 65);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.12;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.shadowMap.enabled = !this.isMobile;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.container.appendChild(this.renderer.domElement);

      this.scene.environment = getStudioEnvironment(this.renderer);

      // Film-Grade Post-Processing Pipeline (RenderPass -> UnrealBloomPass -> 35mm Cinema Grade)
      const rect = this.container.getBoundingClientRect();
      const initW = Math.max(320, Math.round(rect.width || 1280));
      const initH = Math.max(200, Math.round(rect.height || 720));
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(initW, initH),
        this.isMobile ? 0.28 : 0.35, // photographic halation on flame, emerald pool & gold rims without over-blowing collars
        0.58,
        0.78
      );
      this.composer.addPass(this.bloomPass);
      this.gradePass = new ShaderPass(CINEMA_GRADE_SHADER);
      this.composer.addPass(this.gradePass);
    } catch {
      this.renderer = null;
      this.composer = null;
    }

    this.setupLighting();
    this.buildAtmosphericDawnBackdrop();
    this.buildValleyTerrainAndCreek();
    this.buildOldGrowthForestAndFerns();
    this.buildMycelialConduits();
    this.buildStation1Sapling();
    this.buildStation2Keeper();
    this.buildStation3CoinMonument();
    this.buildAtmosphericLayers();

    container.addEventListener('pointermove', (e: PointerEvent) => {
      if (this.reducedMotion || e.pointerType === 'touch') return;
      const r = container.getBoundingClientRect();
      this.pointerX = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
      this.pointerY = -(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1);
    });
    container.addEventListener('pointerleave', () => {
      this.pointerX = 0;
      this.pointerY = 0;
    });

    this.observer = new IntersectionObserver(
      (entries) => {
        this.visible = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: '180px 0px' }
    );
    this.observer.observe(this.container);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);

    this.applyProgress(0.14);
    this.resize();
  }

  private addContactShadow(x: number, z: number, radiusX: number, radiusZ = radiusX, opacity = 0.85) {
    const mat = new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity,
      depthWrite: false
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.015, z);
    this.scene.add(m);
  }

  private setupLighting() {
    // Rich moody forest skylight + mossy earth bounce (preserves deep bark & moss texture detail!)
    const hemi = new THREE.HemisphereLight(0xbce0ce, 0x16291c, 1.28);
    this.scene.add(hemi);

    // Warm golden dawn sunlight casting REAL soft shadows across the 3 hero stations!
    this.sunKeyLight = new THREE.DirectionalLight(0xffe0a8, 2.85);
    this.sunKeyLight.position.set(-11, 14, 10);
    if (!this.isMobile) {
      this.sunKeyLight.castShadow = true;
      this.sunKeyLight.shadow.mapSize.set(2048, 2048);
      this.sunKeyLight.shadow.camera.near = 2;
      this.sunKeyLight.shadow.camera.far = 42;
      this.sunKeyLight.shadow.camera.left = -16;
      this.sunKeyLight.shadow.camera.right = 16;
      this.sunKeyLight.shadow.camera.top = 10;
      this.sunKeyLight.shadow.camera.bottom = -6;
      this.sunKeyLight.shadow.bias = -0.0005;
      this.sunKeyLight.shadow.normalBias = 0.025;
    }
    this.scene.add(this.sunKeyLight);

    // Cool misty Pacific Northwest rim light separating dark obsidian silhouettes from forest fog
    const mistRim = new THREE.DirectionalLight(0x66cda2, 1.4);
    mistRim.position.set(13, 8, -11);
    this.scene.add(mistRim);

    // Station 01: emerald escrow pool reflection illuminating sapling underside + warm dawn canopy accent
    const s1Emerald = new THREE.PointLight(0x3be092, 3.2, 8.5, 1.6);
    s1Emerald.position.set(-8.0, 1.1, 0.35);
    this.scene.add(s1Emerald);

    const s1Warm = new THREE.SpotLight(0xffe0a2, 4.2, 14, Math.PI / 4, 0.65, 1.3);
    s1Warm.position.set(-9.8, 5.2, 3.4);
    s1Warm.target.position.set(-8.0, 1.5, 0);
    this.scene.add(s1Warm);
    this.scene.add(s1Warm.target);

    // Station 02: practical warm flickering candle fire lights anchored DEAD-CENTER inside lantern_glass!
    // (World coordinates computed from station2 at (0,0,-0.5), rotationY=-0.26, local (1.05, 1.764, 0) -> x=1.015, y=1.764, z=-0.23)
    this.lanternLight = new THREE.PointLight(0xffa43c, 7.2, 14.5, 1.55);
    this.lanternLight.position.set(1.015, 1.764, -0.23);
    this.scene.add(this.lanternLight);

    // Warm downward fire pool spilled onto mossy stone & ferns beneath the lantern
    this.lanternBounceLight = new THREE.PointLight(0xff8c28, 3.4, 7.5, 1.8);
    this.lanternBounceLight.position.set(1.015, 0.85, -0.23);
    this.scene.add(this.lanternBounceLight);

    // Station 03: raking numismatic gold key + sweeping specular glint light + cool edge rim
    const s3Spot = new THREE.SpotLight(0xffe6aa, 5.0, 16, Math.PI / 5, 0.6, 1.2);
    s3Spot.position.set(5.4, 5.8, 5.2);
    s3Spot.target.position.set(8.0, 2.07, 0);
    this.scene.add(s3Spot);
    this.scene.add(s3Spot.target);

    this.coinSpecLight = new THREE.PointLight(0xfff1c2, 3.8, 8.5, 1.4);
    this.coinSpecLight.position.set(7.1, 2.65, 2.4);
    this.scene.add(this.coinSpecLight);

    // Warm front museum key illuminating the sculpted 1024px gold bonsai coin relief directly!
    const coinFaceFill = new THREE.PointLight(0xffeaaf, 4.4, 7.5, 1.35);
    coinFaceFill.position.set(7.85, 2.35, 2.95);
    this.scene.add(coinFaceFill);
  }

  /**
   * Photorealistic Atmospheric Forest Horizon Shader (ZERO cartoon sawtooth zigzag triangles!)
   * Smooth multi-layer backlit volumetric mist, soft blurred canopy bokeh depth, and golden dawn shafts.
   */
  private buildAtmosphericDawnBackdrop() {
    this.skyMat = new THREE.ShaderMaterial({
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0.14 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uProgress;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p *= 2.03;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          float y = vUv.y;
          // 3-act lighting mood progression: Cool Emerald Dawn (S1) -> Candlelit Deep Twilight (S2) -> Golden Sanctuary (S3)
          float s2Weight = smoothstep(0.28, 0.45, uProgress) * (1.0 - smoothstep(0.58, 0.74, uProgress));
          float s3Weight = smoothstep(0.65, 0.85, uProgress);

          vec3 zenith = vec3(0.012, 0.028, 0.022);
          vec3 midBase = vec3(0.036, 0.078, 0.062);
          midBase = mix(midBase, vec3(0.024, 0.048, 0.042), s2Weight);
          midBase = mix(midBase, vec3(0.056, 0.076, 0.052), s3Weight);

          vec3 horizon = vec3(0.11, 0.21, 0.16);
          horizon = mix(horizon, vec3(0.10, 0.14, 0.11), s2Weight);
          horizon = mix(horizon, vec3(0.24, 0.21, 0.12), s3Weight);

          vec3 col = mix(horizon, midBase, smoothstep(0.16, 0.55, y));
          col = mix(col, zenith, smoothstep(0.48, 0.96, y));

          // Soft backlit dawn solar aperture breaking softly through distant canopy mist
          vec2 sunPos = vec2(mix(0.26, 0.74, uProgress), 0.58);
          float dSun = length((vUv - sunPos) * vec2(2.0, 1.0));
          float sunCore = exp(-dSun * dSun * 7.5);
          float sunScatter = exp(-dSun * dSun * 1.9);
          vec3 sunCol = mix(vec3(0.92, 0.78, 0.46), vec3(1.0, 0.76, 0.36), s3Weight);
          col += sunCol * sunCore * (0.28 - s2Weight * 0.14);
          col += vec3(0.32, 0.54, 0.42) * sunScatter * 0.16;

          // Soft organic mist-veiled distant woodland canopy bokeh (NO sharp cartoon triangles!)
          float cloudMist = fbm(vec2(vUv.x * 5.5 - uTime * 0.012, y * 3.8));
          float softHorizon = 0.34 + 0.07 * sin(vUv.x * 4.5 + 1.1) + (cloudMist - 0.5) * 0.14;
          float woodlandMask = smoothstep(softHorizon + 0.10, softHorizon - 0.08, y);
          vec3 farWoodCol = mix(vec3(0.016, 0.038, 0.029), vec3(0.028, 0.052, 0.038), cloudMist);
          col = mix(col, farWoodCol, woodlandMask * 0.82);

          // Soft diagonal backlit volumetric dawn sunbeams in the deep forest mist
          float beamCoord = vUv.x * 1.25 - y * 0.48;
          float beamNoise = fbm(vec2(beamCoord * 5.0, uTime * 0.03));
          float beams = pow(smoothstep(0.36, 0.82, beamNoise), 2.2) * smoothstep(0.18, 0.76, y) * smoothstep(0.98, 0.65, y);
          col += vec3(0.92, 0.80, 0.48) * beams * (0.14 - s2Weight * 0.06);

          // Luminous valley floor fog band pooling low behind the cedar trunks
          float floorFog = exp(-pow((y - 0.24) * 5.2, 2.0)) * (0.55 + 0.45 * cloudMist);
          col += mix(vec3(0.16, 0.34, 0.26), vec3(0.26, 0.24, 0.15), s3Weight) * floorFog * 0.34;

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const skyWall = new THREE.Mesh(new THREE.PlaneGeometry(84, 32), this.skyMat);
    skyWall.position.set(0, 5.6, -19.5);
    this.scene.add(skyWall);
  }

  /**
   * Sculpted Wet-Moss Forest Terrain + Specular Creek & Mossy Boulders (receives real soft shadows!)
   */
  private buildValleyTerrainAndCreek() {
    const moss = getMossTextures();
    moss.map.repeat.set(10, 7);
    moss.bumpMap.repeat.set(10, 7);
    moss.roughnessMap.repeat.set(10, 7);

    const terrainGeo = new THREE.PlaneGeometry(48, 32, 112, 72);
    terrainGeo.rotateX(-Math.PI / 2);

    const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const colTmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);

      let h =
        Math.sin(x * 0.24) * Math.cos(z * 0.28) * 0.32 +
        Math.sin(x * 0.65 + z * 0.52) * 0.09 +
        Math.cos(x * 1.35 - z * 1.15) * 0.035 +
        Math.max(0, -z - 3.4) * 0.15;

      const streamZ = 2.35 + Math.sin(x * 0.32) * 0.85;
      const dStream = Math.abs(z - streamZ);
      h -= Math.exp(-dStream * dStream * 0.65) * 0.46;

      // Clean flat pads beneath the 3 monuments (proper Three.js smoothstep(x, min, max))
      const d1 = Math.hypot(x + 8.0, z);
      const d2 = Math.hypot(x, z + 0.5);
      const d3 = Math.hypot(x - 8.0, z);
      const padMask = Math.max(
        1.0 - THREE.MathUtils.smoothstep(d1, 1.3, 2.7),
        1.0 - THREE.MathUtils.smoothstep(d2, 1.2, 2.5),
        1.0 - THREE.MathUtils.smoothstep(d3, 1.4, 2.8)
      );
      h = THREE.MathUtils.lerp(h, 0.0, padMask);
      pos.setY(i, h);

      // Rich damp Pacific Northwest humus & velvet moss variation
      const bankHi = THREE.MathUtils.clamp(h * 0.55 + 0.32, 0, 1);
      const dampCreek = Math.exp(-dStream * dStream * 0.45);
      colTmp.setRGB(
        THREE.MathUtils.lerp(0.14, 0.36, bankHi) * (1 - dampCreek * 0.35),
        THREE.MathUtils.lerp(0.21, 0.48, bankHi) * (1 - dampCreek * 0.25),
        THREE.MathUtils.lerp(0.15, 0.30, bankHi) * (1 - dampCreek * 0.2)
      );
      colors[i * 3] = colTmp.r;
      colors[i * 3 + 1] = colTmp.g;
      colors[i * 3 + 2] = colTmp.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      map: moss.map,
      bumpMap: moss.bumpMap,
      bumpScale: 0.085,
      roughnessMap: moss.roughnessMap,
      roughness: 0.84, // slightly damp forest floor catches warm golden lantern & dawn highlights!
      metalness: 0.04,
      vertexColors: true
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // Animated Reflective Shimmering Forest Creek
    const creekGeo = new THREE.PlaneGeometry(38, 2.2, 84, 6);
    creekGeo.rotateX(-Math.PI / 2);
    const cp = creekGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i);
      const zOff = cp.getZ(i);
      cp.setZ(i, 2.35 + Math.sin(x * 0.32) * 0.85 + zOff);
      cp.setY(i, -0.21);
    }
    creekGeo.computeVertexNormals();

    this.creekWaterMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          float edge = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
          float w1 = sin(vUv.x * 46.0 - uTime * 2.0 + sin(vUv.y * 10.0) * 1.4) * 0.5 + 0.5;
          float w2 = sin(vUv.x * 86.0 - uTime * 2.8 - vUv.y * 9.0) * 0.5 + 0.5;
          float spec = pow(w1 * w2, 3.6);
          vec3 water = mix(vec3(0.02, 0.09, 0.07), vec3(0.10, 0.30, 0.22), w1 * 0.5);
          water += vec3(1.0, 0.84, 0.48) * spec * 0.72;
          gl_FragColor = vec4(water, edge * 0.74);
        }
      `
    });
    this.scene.add(new THREE.Mesh(creekGeo, this.creekWaterMat));

    // Moss-draped forest boulders with grounded AO shadows
    const stone = getStoneTextures();
    const rockMat = new THREE.MeshStandardMaterial({
      map: stone.map,
      bumpMap: stone.bumpMap,
      bumpScale: 0.065,
      color: 0x2f3f33,
      roughness: 0.88,
      metalness: 0.05
    });
    const rockGeo = new THREE.DodecahedronGeometry(0.45, 2);
    const rand = makeRng(8842);
    const rockPlacements: [number, number, number, number][] = [
      [-10.2, 0.04, 1.55, 1.15],
      [-6.0, -0.02, 1.4, 0.9],
      [-4.9, -0.04, -1.9, 1.3],
      [-2.3, 0.03, 1.5, 0.85],
      [2.25, 0.02, 1.45, 1.0],
      [4.9, 0.05, -2.0, 1.25],
      [6.1, -0.04, 1.65, 0.9],
      [10.2, 0.08, 1.25, 1.3],
      [-9.5, 0.14, -3.0, 1.6],
      [0.4, 0.12, -3.5, 1.45],
      [8.8, 0.15, -3.1, 1.55]
    ];
    for (const [rx, ry, rz, sc] of rockPlacements) {
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.position.set(rx, ry, rz);
      rock.scale.set(sc * (1.0 + rand() * 0.4), sc * (0.42 + rand() * 0.2), sc * (0.9 + rand() * 0.4));
      rock.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.3);
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.scene.add(rock);
      this.addContactShadow(rx, rz, sc * 0.65, sc * 0.6, 0.55);
    }
  }

  /**
   * Atmospheric Old-Growth Cathedral Cedars & Lush Pinnate Instanced 3D Ferns
   */
  private buildOldGrowthForestAndFerns() {
    const bark = getBarkTextures();
    const trunkMat = new THREE.MeshStandardMaterial({
      map: bark.map,
      bumpMap: bark.bumpMap,
      bumpScale: 0.09,
      roughnessMap: bark.roughnessMap,
      roughness: 0.92,
      metalness: 0.02,
      color: 0x45372b
    });

    const leafTex = getBotanicalLeafTexture();
    const boughMat = new THREE.MeshStandardMaterial({
      map: leafTex,
      alphaTest: 0.28,
      side: THREE.DoubleSide,
      color: 0x2a4e33,
      emissive: 0x07120a,
      emissiveIntensity: 0.32,
      roughness: 0.76
    });

    const rand = makeRng(1409);

    const trees: [number, number, number, number][] = [
      [-14.0, -6.8, 0.60, 12.6],
      [-11.0, -5.4, 0.50, 11.8],
      [-6.1, -6.2, 0.54, 12.2],
      [-3.4, -4.8, 0.46, 11.2],
      [-1.5, -6.8, 0.62, 12.8],
      [2.9, -5.0, 0.50, 11.8],
      [5.7, -5.8, 0.54, 12.2],
      [10.4, -5.2, 0.48, 11.6],
      [13.2, -6.4, 0.60, 12.6],
      [-12.8, 0.9, 0.50, 11.0],
      [-4.4, -2.8, 0.40, 10.6],
      [4.1, -2.7, 0.42, 10.8],
      [12.2, 0.7, 0.48, 11.0],
      [-8.6, -11.4, 0.72, 14.2],
      [-2.2, -12.0, 0.68, 14.4],
      [4.8, -11.6, 0.74, 14.2],
      [11.4, -10.8, 0.66, 13.6]
    ];

    const leafPlaneGeo = new THREE.PlaneGeometry(1.15, 1.55);

    for (const [tx, tz, baseR, height] of trees) {
      const leanX = (rand() - 0.5) * 0.55;
      const leanZ = (rand() - 0.5) * 0.45;
      const pts = [
        new THREE.Vector3(tx, -0.45, tz),
        new THREE.Vector3(tx + leanX * 0.08, 0.65, tz + leanZ * 0.08),
        new THREE.Vector3(tx + leanX * 0.34, height * 0.32, tz + leanZ * 0.34),
        new THREE.Vector3(tx + leanX * 0.74, height * 0.68, tz + leanZ * 0.74),
        new THREE.Vector3(tx + leanX, height, tz + leanZ)
      ];
      const trunkMesh = new THREE.Mesh(buildTaperedTube(pts, baseR * 1.48, baseR * 0.34, 14, 10), trunkMat);
      trunkMesh.castShadow = true;
      trunkMesh.receiveShadow = true;
      this.scene.add(trunkMesh);
      this.addContactShadow(tx, tz, baseR * 2.2, baseR * 2.0, 0.68);

      const mound = new THREE.Mesh(
        new THREE.SphereGeometry(baseR * 1.85, 12, 8),
        new THREE.MeshStandardMaterial({ color: 0x1b2c1d, roughness: 0.96 })
      );
      mound.scale.set(1.18, 0.34, 1.18);
      mound.position.set(tx, -0.05, tz);
      mound.receiveShadow = true;
      this.scene.add(mound);

      for (let b = 0; b < 7; b++) {
        const a = rand() * Math.PI * 2;
        const by = 4.0 + rand() * 3.8;
        const rad = 0.85 + rand() * 1.6;
        const card = new THREE.Mesh(leafPlaneGeo, boughMat);
        card.position.set(tx + Math.cos(a) * rad, by, tz + Math.sin(a) * rad);
        card.rotation.set(0.45 + rand() * 0.4, a, (rand() - 0.5) * 0.7);
        card.scale.setScalar(1.0 + rand() * 0.75);
        this.scene.add(card);
      }
    }

    // Lush Pinnate 3D Sword Ferns
    const fernTex = getFernFrondTexture();
    const fernMat = new THREE.MeshStandardMaterial({
      map: fernTex,
      alphaTest: 0.22,
      side: THREE.DoubleSide,
      color: 0x5c9460,
      emissive: 0x0d2112,
      emissiveIntensity: 0.4,
      roughness: 0.76,
      metalness: 0.02
    });

    const fernFrondGeo = new THREE.PlaneGeometry(0.58, 1.05, 1, 4);
    const fp = fernFrondGeo.attributes.position as THREE.BufferAttribute;
    const fn = fernFrondGeo.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < fp.count; i++) {
      const y = fp.getY(i) + 0.525;
      const frac = y / 1.05;
      fp.setY(i, y * 0.82);
      fp.setZ(i, Math.pow(frac, 1.65) * 0.52);
      fn.setXYZ(i, 0, 0.86, 0.50);
    }

    const fernClusters = this.isMobile ? 24 : 48;
    const frondsPerCluster = 7;
    const fernInst = new THREE.InstancedMesh(fernFrondGeo, fernMat, fernClusters * frondsPerCluster);
    const dummy = new THREE.Object3D();
    let idx = 0;

    for (let c = 0; c < fernClusters; c++) {
      const fx = -12.8 + (c / fernClusters) * 25.6 + (rand() - 0.5) * 1.2;
      const frontRow = c % 2 === 0;
      const fz = frontRow ? 1.9 + rand() * 1.65 : -2.4 - rand() * 3.2;
      const fScale = 0.62 + rand() * 0.46;

      for (let f = 0; f < frondsPerCluster; f++) {
        const a = (f / frondsPerCluster) * Math.PI * 2 + rand() * 0.45;
        dummy.position.set(fx, -0.06, fz);
        dummy.rotation.set(0.30 + rand() * 0.24, a, (rand() - 0.5) * 0.14);
        dummy.scale.setScalar(fScale * (0.82 + rand() * 0.34));
        dummy.updateMatrix();
        fernInst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    fernInst.instanceMatrix.needsUpdate = true;
    this.scene.add(fernInst);
  }

  /**
   * Subtle Glowing Mycelial Root Sap Conduits pulsing through the mossy ground from Station 01 -> 02 -> 03
   */
  private buildMycelialConduits() {
    const makeConduitMat = (phase: number) =>
      new THREE.ShaderMaterial({
        transparent: true,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: phase }
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec2 vUv;
          uniform float uTime;
          uniform float uPhase;
          void main() {
            // Subtle organic bark core with golden-emerald bioluminescent energy pulse (triggers gentle bloom!)
            float flow = sin(vUv.x * 22.0 - uTime * 2.8 + uPhase) * 0.5 + 0.5;
            float pulse = pow(flow, 5.0);
            vec3 bark = vec3(0.08, 0.18, 0.12);
            vec3 emerald = vec3(0.24, 0.85, 0.54);
            vec3 gold = vec3(1.15, 0.90, 0.42);
            vec3 col = mix(bark, emerald, 0.45 + pulse * 0.55);
            col = mix(col, gold, pulse * 0.72);
            gl_FragColor = vec4(col, 0.85);
          }
        `
      });

    const paths: THREE.Vector3[][] = [
      [
        new THREE.Vector3(-6.8, 0.04, 0.42),
        new THREE.Vector3(-5.0, 0.02, 0.82),
        new THREE.Vector3(-3.0, -0.05, 0.52),
        new THREE.Vector3(-1.1, 0.03, -0.15),
        new THREE.Vector3(-0.35, 0.04, -0.4)
      ],
      [
        new THREE.Vector3(-6.7, 0.03, -0.35),
        new THREE.Vector3(-4.5, 0.02, -0.82),
        new THREE.Vector3(-2.2, 0.03, -0.72),
        new THREE.Vector3(-0.4, 0.04, -0.5)
      ],
      [
        new THREE.Vector3(0.45, 0.04, -0.25),
        new THREE.Vector3(2.4, 0.02, 0.62),
        new THREE.Vector3(4.8, 0.03, 0.45),
        new THREE.Vector3(6.9, 0.04, 0.12)
      ],
      [
        new THREE.Vector3(0.45, 0.03, -0.55),
        new THREE.Vector3(2.8, 0.02, -0.92),
        new THREE.Vector3(5.3, 0.03, -0.60),
        new THREE.Vector3(7.0, 0.04, -0.22)
      ]
    ];

    paths.forEach((pts, i) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, 44, 0.024, 7, false);
      const mat = makeConduitMat(i * 1.4);
      this.conduitMats.push(mat);
      this.scene.add(new THREE.Mesh(geo, mat));
    });
  }

  /**
   * Enhance Sculta GLB meshes with studio roughness/bump, shadow casting, and part-specific materials!
   */
  private polishScultaModel(root: THREE.Object3D, role: 'basin' | 'lantern' | 'monument') {
    const stone = getStoneTextures();
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      const name = (obj.name || '').toLowerCase();

      // Station 02 Lantern specific material upgrades (EXACT mesh names from tour-keeper-lantern.glb!)
      if (role === 'lantern') {
        if (name.includes('lantern_glass')) {
          this.lanternGlassMat = new THREE.MeshStandardMaterial({
            color: 0xffd596,
            emissive: 0xff9b2c,
            emissiveIntensity: 1.05,
            transparent: true,
            opacity: 0.44,
            roughness: 0.16,
            metalness: 0.06,
            side: THREE.DoubleSide
          });
          obj.material = this.lanternGlassMat;
          obj.castShadow = false;
          return;
        }
        if (name.includes('lantern_flame')) {
          // Bright incandescent candle flame core INSIDE the glass cage (drives authentic UnrealBloom!)
          obj.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.75, 0.95) });
          obj.castShadow = false;
          return;
        }
        if (name.includes('plaque_jewel')) {
          // Real glowing emerald jewel on the front bronze plaque (ZERO floating duplicate orb!)
          obj.material = new THREE.MeshStandardMaterial({
            color: 0x3ef095,
            emissive: 0x26d878,
            emissiveIntensity: 1.6,
            roughness: 0.1,
            metalness: 0.1
          });
          return;
        }
      }

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial) {
          if (m.metalness < 0.35 && m.color.r < 0.25) {
            m.bumpMap = stone.bumpMap;
            m.bumpScale = 0.032;
            m.roughness = Math.max(0.70, m.roughness);
            m.envMapIntensity = 0.85;
          } else if (m.metalness >= 0.5) {
            m.envMapIntensity = 1.55;
            m.roughness = Math.min(0.28, m.roughness);
          }
          m.needsUpdate = true;
        }
      }
    });
  }

  /**
   * STATION 01 (-8.0, 0, 0): Sculta Octagonal Basalt Escrow Basin + Glowing Emerald Pool +
   * Sculpted Gnarled Bark Roots with Bioluminescent Sap Veins + Ultra-Lush Hero-Class Bonsai Sapling
   */
  private buildStation1Sapling() {
    const station1 = new THREE.Group();
    station1.position.set(-8.0, 0, 0);
    this.scene.add(station1);
    this.addContactShadow(-8.0, 0, 1.9, 1.9, 0.86);

    const loader = new GLTFLoader();
    loader.load(
      '/assets/models/tour-escrow-basin.glb',
      (gltf) => {
        const model = gltf.scene;
        model.scale.setScalar(1.06);
        this.polishScultaModel(model, 'basin');
        station1.add(model);
        this.renderOnce();
      },
      undefined,
      () => {}
    );

    // Emerald-gold escrow pool seated cleanly inside the octagonal brass rim (y = 0.675, radius = 1.03)
    this.basinWaterMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          vec2 c = vUv - 0.5;
          float r = length(c) * 2.0;
          if (r > 1.0) discard;
          float ripple = sin(r * 24.0 - uTime * 2.4) * 0.5 + 0.5;
          float swirl = sin(atan(c.y, c.x) * 5.0 + r * 9.0 - uTime * 1.2) * 0.5 + 0.5;
          float caustic = pow(ripple * swirl, 2.8);
          vec3 deep = vec3(0.03, 0.20, 0.14);
          vec3 emerald = vec3(0.18, 0.78, 0.48);
          vec3 gold = vec3(1.25, 0.96, 0.42);
          vec3 col = mix(deep, emerald, ripple * 0.45 + (1.0 - r) * 0.45);
          col += gold * caustic * 0.72 * (1.0 - r * 0.45);
          // Darkened ambient-occlusion rim where water meets basalt wall
          col *= smoothstep(1.02, 0.74, r) * 0.75 + 0.25;
          gl_FragColor = vec4(col, 0.94);
        }
      `
    });
    const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(1.03, 32), this.basinWaterMat);
    waterDisc.rotation.x = -Math.PI / 2;
    waterDisc.position.y = 0.675;
    station1.add(waterDisc);

    // Rich Hero-class Living 3D Flowering Bonsai Sapling
    const bark = getBarkTextures();
    const barkMat = new THREE.MeshStandardMaterial({
      map: bark.map,
      bumpMap: bark.bumpMap,
      bumpScale: 0.068,
      roughnessMap: bark.roughnessMap,
      roughness: 0.85,
      metalness: 0.02,
      color: 0x5c4430
    });

    const sapling = new THREE.Group();
    sapling.position.y = 0.58;
    station1.add(sapling);

    const trunkPts = [
      new THREE.Vector3(0.0, 0.0, 0.0),
      new THREE.Vector3(-0.18, 0.44, 0.08),
      new THREE.Vector3(0.14, 0.96, -0.05),
      new THREE.Vector3(-0.06, 1.48, 0.06),
      new THREE.Vector3(0.04, 1.88, 0.0)
    ];
    const trunkMesh = new THREE.Mesh(buildTaperedTube(trunkPts, 0.18, 0.044, 22, 12), barkMat);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    sapling.add(trunkMesh);

    // Sculpted dark-bark roots tightly gripping the octagonal basin walls + delicate bioluminescent sap vein core
    // (Replaces flat bright-mint floating ribbons!)
    const sapVeinMat = new THREE.MeshStandardMaterial({
      color: 0x36c87a,
      emissive: 0x3ef098,
      emissiveIntensity: 1.35,
      roughness: 0.3
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const rPts = [
        new THREE.Vector3(Math.cos(a) * 0.12, 0.22, Math.sin(a) * 0.12),
        new THREE.Vector3(Math.cos(a) * 0.42, 0.08, Math.sin(a) * 0.42),
        new THREE.Vector3(Math.cos(a) * 0.88, 0.08, Math.sin(a) * 0.88),
        new THREE.Vector3(Math.cos(a) * 1.16, 0.22, Math.sin(a) * 1.16), // hugs brass rim cleanly
        new THREE.Vector3(Math.cos(a) * 1.28, -0.18, Math.sin(a) * 1.28), // clasps down basalt face
        new THREE.Vector3(Math.cos(a) * 1.56, -0.58, Math.sin(a) * 1.56) // anchors cleanly into mossy earth
      ];
      const barkRoot = new THREE.Mesh(buildTaperedTube(rPts, 0.046, 0.016, 18, 7), barkMat);
      barkRoot.castShadow = true;
      sapling.add(barkRoot);

      // Hairline glowing emerald sap filament nestled right atop the dark bark root
      const veinPts = rPts.map((pt) => new THREE.Vector3(pt.x, pt.y + 0.018, pt.z));
      sapling.add(new THREE.Mesh(buildTaperedTube(veinPts, 0.011, 0.004, 18, 5), sapVeinMat));
    }

    this.saplingCanopy = new THREE.Group();
    sapling.add(this.saplingCanopy);

    const branchDefs: [THREE.Vector3[], number, number][] = [
      [[new THREE.Vector3(0.02, 0.84, 0.0), new THREE.Vector3(0.46, 1.08, 0.22), new THREE.Vector3(0.92, 1.28, 0.28)], 0.062, 0.015],
      [[new THREE.Vector3(-0.04, 1.02, 0.02), new THREE.Vector3(-0.54, 1.30, 0.18), new THREE.Vector3(-0.98, 1.44, 0.20)], 0.058, 0.015],
      [[new THREE.Vector3(0.04, 1.26, -0.02), new THREE.Vector3(0.50, 1.60, -0.26), new THREE.Vector3(0.88, 1.82, -0.30)], 0.048, 0.013],
      [[new THREE.Vector3(-0.02, 1.44, 0.04), new THREE.Vector3(-0.44, 1.76, -0.22), new THREE.Vector3(-0.76, 1.98, -0.24)], 0.044, 0.012],
      [[new THREE.Vector3(0.04, 1.64, 0.02), new THREE.Vector3(0.24, 1.96, 0.24), new THREE.Vector3(0.46, 2.20, 0.28)], 0.036, 0.011],
      [[new THREE.Vector3(0.02, 1.76, 0.0), new THREE.Vector3(-0.18, 2.06, 0.16), new THREE.Vector3(-0.34, 2.24, 0.14)], 0.032, 0.010],
      [[new THREE.Vector3(0.0, 1.84, 0.0), new THREE.Vector3(0.06, 2.12, -0.14), new THREE.Vector3(0.10, 2.34, -0.16)], 0.028, 0.009]
    ];

    // Dense Hero-class delicate botanical leaves & luminous ivory-gold blossoms
    const leafGeo = new THREE.PlaneGeometry(0.14, 0.18);
    const leafMat = new THREE.MeshStandardMaterial({
      map: getBotanicalLeafTexture(),
      alphaTest: 0.3,
      side: THREE.DoubleSide,
      color: 0x629662,
      roughness: 0.56,
      metalness: 0.04
    });
    const blossomGeo = new THREE.PlaneGeometry(0.14, 0.14);
    const blossomMat = new THREE.MeshStandardMaterial({
      map: getBlossomTexture(),
      alphaTest: 0.3,
      side: THREE.DoubleSide,
      emissive: 0xffe4a0,
      emissiveIntensity: 0.38,
      roughness: 0.38
    });
    const fruitMat = new THREE.MeshStandardMaterial({
      color: 0xf6c95a,
      emissive: 0xa66c12,
      emissiveIntensity: 0.42,
      metalness: 0.94,
      roughness: 0.16,
      envMapIntensity: 1.7
    });
    const fruitGeo = new THREE.SphereGeometry(0.086, 20, 16);
    const rand = makeRng(3101);

    for (const [bPts, r0, r1] of branchDefs) {
      const bMesh = new THREE.Mesh(buildTaperedTube(bPts, r0, r1, 14, 7), barkMat);
      bMesh.castShadow = true;
      this.saplingCanopy.add(bMesh);
      const tip = bPts[bPts.length - 1];
      const mid = bPts[1];

      for (const anchor of [mid, tip]) {
        const count = anchor === tip ? 32 : 18;
        for (let k = 0; k < count; k++) {
          const a = (k / count) * Math.PI * 2 + rand() * 0.5;
          const dist = 0.04 + rand() * 0.34;
          const lf = new THREE.Mesh(leafGeo, leafMat);
          lf.position.set(
            anchor.x + Math.cos(a) * dist,
            anchor.y + (rand() - 0.35) * 0.24,
            anchor.z + Math.sin(a) * dist
          );
          lf.rotation.set((rand() - 0.5) * 1.25, a, (rand() - 0.5) * 0.95);
          lf.scale.setScalar(0.72 + rand() * 0.55);
          this.saplingCanopy.add(lf);
        }
      }

      for (let b = 0; b < 16; b++) {
        const a = rand() * Math.PI * 2;
        const dist = 0.04 + rand() * 0.30;
        const fl = new THREE.Mesh(blossomGeo, blossomMat);
        fl.position.set(
          tip.x + Math.cos(a) * dist,
          tip.y + 0.01 + rand() * 0.22,
          tip.z + Math.sin(a) * dist
        );
        fl.rotation.set((rand() - 0.5) * 0.7, rand() * Math.PI * 2, (rand() - 0.5) * 0.7);
        fl.scale.setScalar(0.72 + rand() * 0.50);
        this.saplingCanopy.add(fl);
      }
    }

    const fruitCoords: [number, number, number][] = [
      [0.68, 1.12, 0.24],
      [-0.74, 1.28, 0.20],
      [0.62, 1.62, -0.22],
      [-0.46, 1.76, -0.16]
    ];
    for (const [fx, fy, fz] of fruitCoords) {
      const fruit = new THREE.Mesh(fruitGeo, fruitMat);
      fruit.position.set(fx, fy, fz);
      fruit.scale.set(1.0, 1.14, 1.0);
      fruit.castShadow = true;
      this.saplingCanopy.add(fruit);
    }
  }

  /**
   * STATION 02 (0.0, 0, -0.5): Sculta Keeper Waymarker Lantern
   * - Flame, glowing inner glass & subtle volumetric aura anchored EXACTLY inside lantern_glass (1.05, 1.764, 0.0)!
   * - Engraved brass Keeper pressure dial mounted cleanly on plaque_dial (0.0, 1.218, 0.458)!
   * - Zero duplicate floating green dot above plaque!
   */
  private buildStation2Keeper() {
    const station2 = new THREE.Group();
    station2.position.set(0.0, 0, -0.5);
    station2.rotation.y = -0.26;
    this.scene.add(station2);
    this.addContactShadow(0.0, -0.5, 1.45, 1.45, 0.85);

    const loader = new GLTFLoader();
    loader.load(
      '/assets/models/tour-keeper-lantern.glb',
      (gltf) => {
        const model = gltf.scene;
        model.scale.setScalar(1.05);
        this.polishScultaModel(model, 'lantern');
        station2.add(model);
        this.renderOnce();
      },
      undefined,
      () => {}
    );

    // Sculpted flickering teardrop flame core EXACTLY at lantern_flame center: local (1.05, 1.764, 0.0)
    const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.85, 0.95) });
    this.lanternFlame = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 14), flameMat);
    this.lanternFlame.scale.set(0.75, 1.65, 0.75);
    this.lanternFlame.position.set(1.05, 1.764, 0.0);
    station2.add(this.lanternFlame);

    // Subtle soft amber volumetric mist scatter centered DEAD-ON inside the glass cage (NOT on top of the roof!)
    this.lanternInnerHaloMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          vec2 c = vUv - 0.5;
          float d = length(c);
          float flick = 0.88 + 0.08 * sin(uTime * 6.2) + 0.04 * cos(uTime * 13.7);
          float inner = exp(-d * d * 26.0);
          float mist = exp(-d * d * 5.2);
          vec3 col = vec3(1.0, 0.84, 0.45) * inner * 0.48 + vec3(0.96, 0.56, 0.16) * mist * 0.28;
          gl_FragColor = vec4(col, (inner * 0.42 + mist * 0.26) * flick);
        }
      `
    });
    const haloPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), this.lanternInnerHaloMat);
    haloPlane.position.set(1.05, 1.764, 0.06);
    station2.add(haloPlane);

    // Crisp engraved Keeper pressure gauge face seated directly on plaque_dial: local (0.0, 1.218, 0.456)
    const dialTex = createInstrumentDialTexture({
      key: 'tour-keeper-waymarker',
      theme: 'obsidian',
      labels: ['0%', '10%', '20%', '35%'],
      topCaption: 'KEEPER CAP',
      bottomCaption: 'ON-CHAIN',
      ticks: 32
    });
    const dialFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.132, 32),
      new THREE.MeshStandardMaterial({
        map: dialTex,
        roughness: 0.22,
        metalness: 0.12
      })
    );
    dialFace.position.set(0.0, 1.218, 0.456);
    station2.add(dialFace);
  }

  /**
   * STATION 03 (+8.0, 0, 0): Sculta Astronomical Coin Monument + Concentric Equatorial Gimbal (y=2.067 exact!)
   * & Upright Thick Milled-Edge 1024px Sculpted Botanical Relief Gold GROVIA Seal Coin
   */
  private buildStation3CoinMonument() {
    this.monumentRoot = new THREE.Group();
    this.monumentRoot.position.set(8.0, 0, 0);
    this.scene.add(this.monumentRoot);
    this.addContactShadow(8.0, 0, 1.85, 1.85, 0.88);

    const loader = new GLTFLoader();
    loader.load(
      '/assets/models/tour-coin-monument.glb',
      (gltf) => {
        const model = gltf.scene;
        model.scale.setScalar(1.06);
        this.polishScultaModel(model, 'monument');
        this.monumentRoot?.add(model);
        this.renderOnce();
      },
      undefined,
      () => {}
    );

    // Exact mathematical center of meridian_ring & knurl_drum axles in tour-coin-monument.glb: 1.95 * 1.06 = 2.067!
    const ringCenterY = 2.067;

    this.coinGimbalRing = new THREE.Group();
    this.coinGimbalRing.position.set(0, ringCenterY, 0);
    this.monumentRoot.add(this.coinGimbalRing);

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe2b85c,
      metalness: 0.92,
      roughness: 0.20,
      envMapIntensity: 1.65
    });
    const darkBronzeMat = new THREE.MeshStandardMaterial({
      color: 0x262016,
      metalness: 0.86,
      roughness: 0.34
    });

    const eqRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.036, 18, 72), brassMat);
    eqRing.castShadow = true;
    this.coinGimbalRing.add(eqRing);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.08, 12), darkBronzeMat);
      collar.position.set(Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0);
      collar.rotation.z = a + Math.PI / 2;
      this.coinGimbalRing.add(collar);
    }

    const topPin = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 12), brassMat);
    topPin.position.set(0, 0.85, 0);
    this.coinGimbalRing.add(topPin);
    const botPin = topPin.clone();
    botPin.position.set(0, -0.85, 0);
    this.coinGimbalRing.add(botPin);

    this.coinPivot = new THREE.Group();
    this.coinGimbalRing.add(this.coinPivot);

    const coinTex = getCoinReliefTextures();
    const knurlBump = getKnurlBumpTexture();

    const coinRimMat = new THREE.MeshStandardMaterial({
      color: 0xeac058,
      bumpMap: knurlBump,
      bumpScale: 0.03,
      metalness: 0.95,
      roughness: 0.19,
      envMapIntensity: 1.7
    });

    const coinFaceMat = new THREE.MeshStandardMaterial({
      map: coinTex.map,
      bumpMap: coinTex.bumpMap,
      bumpScale: 0.048,
      metalness: 0.88,
      roughness: 0.22,
      envMapIntensity: 1.6
    });

    // Upright front-facing milled gold coin
    const coinGeo = new THREE.CylinderGeometry(0.78, 0.78, 0.115, 72);
    coinGeo.rotateX(Math.PI / 2);
    coinGeo.rotateZ(Math.PI);
    const coinMesh = new THREE.Mesh(coinGeo, [coinRimMat, coinFaceMat, coinFaceMat]);
    coinMesh.castShadow = true;
    this.coinPivot.add(coinMesh);

    const bevelMat = new THREE.MeshStandardMaterial({
      color: 0xfae08a,
      metalness: 0.96,
      roughness: 0.14,
      envMapIntensity: 1.85
    });
    const frontRim = new THREE.Mesh(new THREE.TorusGeometry(0.755, 0.024, 14, 72), bevelMat);
    frontRim.position.z = 0.052;
    this.coinPivot.add(frontRim);
    const backRim = frontRim.clone();
    backRim.position.z = -0.052;
    this.coinPivot.add(backRim);

    const emeraldMat = new THREE.MeshStandardMaterial({
      color: 0x3ef095,
      emissive: 0x24d878,
      emissiveIntensity: 1.5,
      metalness: 0.1,
      roughness: 0.08
    });
    const crownJewel = new THREE.Mesh(new THREE.SphereGeometry(0.042, 14, 14), emeraldMat);
    crownJewel.position.set(0, 0.76, 0.062);
    crownJewel.scale.set(1, 1, 0.55);
    this.coinPivot.add(crownJewel);
  }

  /**
   * Volumetric Dawn God Rays, Drifting 3D Valley Mist & Optical-Depth Bokeh Fireflies
   */
  private buildAtmosphericLayers() {
    this.godRayMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0.14 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uProgress;
        void main() {
          float macroDim = 1.0 - smoothstep(0.84, 0.96, uProgress) * 0.78;
          float beam = exp(-pow((vUv.x - 0.5) * 4.0, 2.0));
          float shimmer = 0.86 + 0.14 * sin(vUv.x * 16.0 + uTime * 0.42);
          float vert = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.65, vUv.y);
          gl_FragColor = vec4(vec3(1.0, 0.86, 0.54), beam * vert * shimmer * 0.14 * macroDim);
        }
      `
    });
    const rayPositions: [number, number, number, number][] = [
      [-8.3, 4.4, -1.8, -0.26],
      [-0.4, 4.6, -2.6, -0.22],
      [7.6, 4.4, -1.9, -0.25]
    ];
    for (const [rx, ry, rz, rotZ] of rayPositions) {
      const ray = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 10.8), this.godRayMat);
      ray.position.set(rx, ry, rz);
      ray.rotation.z = rotZ;
      this.scene.add(ray);
    }

    this.mistMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0.14 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uProgress;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
        }
        void main() {
          float macroDim = 1.0 - smoothstep(0.84, 0.96, uProgress) * 0.88;
          float n = noise(vec2(vUv.x * 8.0 - uTime * 0.055, vUv.y * 2.5)) * 0.65
                  + noise(vec2(vUv.x * 16.0 + uTime * 0.038, vUv.y * 5.0)) * 0.35;
          float mask = smoothstep(0.0, 0.36, vUv.y) * smoothstep(1.0, 0.1, vUv.y)
                     * smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
          float a = smoothstep(0.36, 0.86, n) * mask * 0.25 * macroDim;
          gl_FragColor = vec4(vec3(0.48, 0.68, 0.56), a);
        }
      `
    });
    const mistBack = new THREE.Mesh(new THREE.PlaneGeometry(38, 4.0), this.mistMat);
    mistBack.position.set(0, 1.1, -3.8);
    this.scene.add(mistBack);
    const mistFront = new THREE.Mesh(new THREE.PlaneGeometry(34, 2.3), this.mistMat);
    mistFront.position.set(0, 0.55, 2.3);
    this.scene.add(mistFront);

    const rand = makeRng(20261214);
    const ffCount = this.isMobile ? 120 : 300;
    const ffPos = new Float32Array(ffCount * 3);
    const ffSeed = new Float32Array(ffCount * 3);
    for (let i = 0; i < ffCount; i++) {
      ffPos[i * 3] = (rand() - 0.5) * 26.0;
      ffPos[i * 3 + 1] = 0.25 + rand() * 4.4;
      ffPos[i * 3 + 2] = -4.5 + rand() * 8.5;
      ffSeed[i * 3] = rand() * 6.283;
      ffSeed[i * 3 + 1] = rand();
      ffSeed[i * 3 + 2] = 0.45 + rand() * 0.85;
    }
    const ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    ffGeo.setAttribute('aSeed', new THREE.BufferAttribute(ffSeed, 3));

    this.firefliesMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
      },
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vGlow;
        varying float vWarm;
        varying float vBokeh;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.42 * aSeed.z + aSeed.x) * 0.38;
          p.y += cos(uTime * 0.54 * aSeed.z + aSeed.x * 1.3) * 0.24;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float viewDist = max(1.1, -mv.z);
          float blur = clamp(abs(viewDist - 5.2) / 3.6, 0.0, 1.0);
          vBokeh = blur;
          gl_PointSize = mix(2.4, 6.4, aSeed.y) * (1.0 + blur * 1.45) * uPixelRatio * (5.0 / viewDist);
          vGlow = 0.34 + 0.66 * (0.5 + 0.5 * sin(uTime * 2.0 + aSeed.x * 3.1));
          vWarm = aSeed.y;
        }
      `,
      fragmentShader: `
        varying float vGlow;
        varying float vWarm;
        varying float vBokeh;
        void main() {
          vec2 c = gl_PointCoord - vec2(0.5);
          float r2 = dot(c, c);
          if (r2 > 0.25) discard;
          float falloff = mix(15.0, 5.2, vBokeh);
          float s = exp(-r2 * falloff);
          float alpha = mix(0.92, 0.36, vBokeh) * vGlow * s;
          vec3 col = mix(vec3(0.46, 0.98, 0.68), vec3(1.18, 0.90, 0.44), vWarm);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    this.scene.add(new THREE.Points(ffGeo, this.firefliesMat));
  }

  public setProgress(p: number, snap = false) {
    this.targetProgress = THREE.MathUtils.clamp(p, 0, 1);
    if (snap || this.reducedMotion) {
      this.smoothedProgress = this.targetProgress;
      this.applyProgress(this.smoothedProgress);
      this.renderOnce();
    }
  }

  public setPaused(p: boolean) {
    this.paused = p;
  }

  /**
   * Unhurried Quintic Station-Locked Camera Staging across 520vh scroll runway
   */
  private sampleCameraPose(p: number, outPos: THREE.Vector3, outLook: THREE.Vector3) {
    const frames: [number, number, number, number, number, number, number][] = [
      [0.00, -9.28, 2.42, 6.75, -8.82, 1.66, 0.0],
      [0.24, -8.98, 2.18, 6.22, -8.78, 1.62, 0.0],
      [0.44, 1.32, 2.12, 6.05, 1.12, 1.62, -0.5],
      [0.60, 1.12, 1.98, 5.45, 1.08, 1.60, -0.5],
      [0.76, 6.95, 2.22, 5.90, 7.22, 1.72, 0.0],
      [0.85, 7.12, 2.12, 4.95, 7.36, 1.92, 0.0],
      [1.00, 7.52, 2.07, 3.16, 7.66, 2.06, 0.0]
    ];

    if (p <= frames[0][0]) {
      outPos.set(frames[0][1], frames[0][2], frames[0][3]);
      outLook.set(frames[0][4], frames[0][5], frames[0][6]);
      return;
    }
    const last = frames[frames.length - 1];
    if (p >= last[0]) {
      outPos.set(last[1], last[2], last[3]);
      outLook.set(last[4], last[5], last[6]);
      return;
    }

    for (let i = 0; i < frames.length - 1; i++) {
      const a = frames[i];
      const b = frames[i + 1];
      if (p >= a[0] && p <= b[0]) {
        const localT = smoother01((p - a[0]) / Math.max(0.0001, b[0] - a[0]));
        const travelArc = i === 1 || i === 3 ? Math.sin(localT * Math.PI) * 0.42 : 0;
        outPos.set(
          THREE.MathUtils.lerp(a[1], b[1], localT),
          THREE.MathUtils.lerp(a[2], b[2], localT) + travelArc * 0.58,
          THREE.MathUtils.lerp(a[3], b[3], localT) + travelArc * 1.12
        );
        outLook.set(
          THREE.MathUtils.lerp(a[4], b[4], localT),
          THREE.MathUtils.lerp(a[5], b[5], localT),
          THREE.MathUtils.lerp(a[6], b[6], localT)
        );
        return;
      }
    }
  }

  private applyProgress(u: number) {
    const p = THREE.MathUtils.clamp(u, 0, 1);
    this.sampleCameraPose(p, this.tmpPos, this.tmpLook);

    if (this.isMobile) {
      this.tmpPos.z += 1.6;
      this.tmpPos.y += 0.22;
      if (p < 0.34) this.tmpLook.x = -8.0;
      else if (p < 0.67) this.tmpLook.x = 0.25;
      else this.tmpLook.x = 8.0;
    }

    const macroWeight = THREE.MathUtils.smoothstep(p, 0.84, 0.99);
    const parallaxScale = 1.0 - macroWeight * 0.68;
    const breathX = Math.sin(this.elapsed * 0.38) * 0.038 * parallaxScale;
    const breathY = Math.cos(this.elapsed * 0.31) * 0.022 * parallaxScale;

    this.camera.position.set(
      this.tmpPos.x + this.smoothedPointerX * 0.26 * parallaxScale + breathX,
      this.tmpPos.y + this.smoothedPointerY * 0.15 * parallaxScale + breathY,
      this.tmpPos.z
    );
    this.camera.lookAt(this.tmpLook);

    const desiredFov = THREE.MathUtils.lerp(this.isMobile ? 44 : 38, this.isMobile ? 38 : 33, macroWeight);
    if (Math.abs(this.camera.fov - desiredFov) > 0.02) {
      this.camera.fov = desiredFov;
      this.camera.updateProjectionMatrix();
    }

    if (this.skyMat) this.skyMat.uniforms.uProgress.value = p;
    if (this.godRayMat) this.godRayMat.uniforms.uProgress.value = p;
    if (this.mistMat) this.mistMat.uniforms.uProgress.value = p;
    if (this.gradePass) this.gradePass.uniforms.uProgress.value = p;
  }

  public resize() {
    if (!this.renderer) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width));
    const h = Math.max(200, Math.round(rect.height));
    this.isMobile = window.innerWidth <= 680;
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
    this.bloomPass?.resolution.set(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.applyProgress(this.smoothedProgress);
    this.renderOnce();
  }

  public tick(dt: number) {
    if (!this.renderer || !this.visible || this.paused) return;
    this.elapsed += dt;

    if (!this.reducedMotion) {
      // Single-layer responsive silky cinema dolly damper (6.2/s -> smooth 160ms glide, zero sluggishness!)
      const damp = 1 - Math.exp(-6.2 * dt);
      this.smoothedProgress += (this.targetProgress - this.smoothedProgress) * damp;
      const pDamp = 1 - Math.exp(-4.2 * dt);
      this.smoothedPointerX += (this.pointerX - this.smoothedPointerX) * pDamp;
      this.smoothedPointerY += (this.pointerY - this.smoothedPointerY) * pDamp;

      if (this.skyMat) this.skyMat.uniforms.uTime.value = this.elapsed;
      if (this.basinWaterMat) this.basinWaterMat.uniforms.uTime.value = this.elapsed;
      if (this.creekWaterMat) this.creekWaterMat.uniforms.uTime.value = this.elapsed;
      if (this.godRayMat) this.godRayMat.uniforms.uTime.value = this.elapsed;
      if (this.mistMat) this.mistMat.uniforms.uTime.value = this.elapsed;
      if (this.firefliesMat) this.firefliesMat.uniforms.uTime.value = this.elapsed;
      if (this.lanternInnerHaloMat) this.lanternInnerHaloMat.uniforms.uTime.value = this.elapsed;
      if (this.gradePass) this.gradePass.uniforms.uTime.value = this.elapsed;
      for (const cm of this.conduitMats) cm.uniforms.uTime.value = this.elapsed;

      if (this.saplingCanopy) {
        this.saplingCanopy.rotation.z = Math.sin(this.elapsed * 1.05) * 0.024;
        this.saplingCanopy.rotation.x = Math.cos(this.elapsed * 0.78) * 0.015;
      }

      // Organic candle flame flicker illuminating both the translucent glass & surrounding mossy ground
      const flick = 0.88 + 0.08 * Math.sin(this.elapsed * 6.0) + 0.04 * Math.cos(this.elapsed * 13.4);
      if (this.lanternLight) this.lanternLight.intensity = 7.2 * flick;
      if (this.lanternBounceLight) this.lanternBounceLight.intensity = 3.4 * flick;
      if (this.lanternGlassMat) this.lanternGlassMat.emissiveIntensity = 1.02 * flick;
      if (this.lanternFlame) {
        this.lanternFlame.scale.set(0.72 + 0.06 * flick, 1.52 + 0.22 * flick, 0.72 + 0.06 * flick);
      }

      const macroFocus = THREE.MathUtils.smoothstep(this.smoothedProgress, 0.84, 0.98);
      if (this.coinGimbalRing) {
        this.coinGimbalRing.rotation.x = Math.sin(this.elapsed * 0.45) * (0.20 - macroFocus * 0.16);
        this.coinGimbalRing.rotation.y = Math.cos(this.elapsed * 0.34) * (0.12 - macroFocus * 0.09);
      }
      if (this.coinPivot) {
        const freeSpin = this.elapsed * 0.52;
        const regalTurn = Math.sin(this.elapsed * 0.5 + this.smoothedPointerX * 0.55) * 0.26;
        this.coinPivot.rotation.y = THREE.MathUtils.lerp(freeSpin % (Math.PI * 2), regalTurn, macroFocus);
        this.coinPivot.rotation.z = Math.sin(this.elapsed * 0.38) * 0.025;
      }
      if (this.coinSpecLight) {
        this.coinSpecLight.position.x = 7.4 + Math.sin(this.elapsed * 0.72) * 1.65;
        this.coinSpecLight.position.y = 2.55 + Math.cos(this.elapsed * 0.58) * 0.52;
      }

      this.applyProgress(this.smoothedProgress);
    }

    this.renderOnce();
  }

  private renderOnce() {
    if (!this.renderer) return;
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose() {
    this.observer?.disconnect();
    this.resizeObserver?.disconnect();
    this.composer?.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.renderer?.dispose();
    this.renderer = null;
  }
}
