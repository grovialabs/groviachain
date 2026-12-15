import * as THREE from 'three';

/**
 * Band 9: Rebuilt Layered Detailed Grove Horizon + Integrated Molten-Gold GROVIA Wordmark
 * - ZERO jagged paper-cut spike silhouettes! Uses bespoke photorealistic Pacific Northwest
 *   old-growth conifer valley horizon plate (/assets/footer-grove-horizon.webp) with 2.5D depth parallax,
 *   animated dawn stream shimmer, volumetric sunrise glow, drifting valley mist, and 180 warm fireflies.
 * - Molten morning-gold SDF wordmark (animate-chrome-wordmarks) integrated harmoniously in the misty valley opening.
 */
export class HorizonWordmarkScene {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private horizonMat: THREE.ShaderMaterial;
  private wordmarkMat: THREE.ShaderMaterial;
  private mistMat: THREE.ShaderMaterial;
  private firefliesMat: THREE.ShaderMaterial;
  private horizonMesh: THREE.Mesh;

  private pointerX = 0;
  private smoothedPointerX = 0;
  private elapsed = 0;
  private visible = true;
  private paused = false;
  private reducedMotion = false;
  private observer: IntersectionObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(canvas: HTMLCanvasElement, reducedMotion: boolean) {
    this.canvas = canvas;
    this.reducedMotion = reducedMotion;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 16 / 5, 0.1, 50);
    this.camera.position.set(0, 0.18, 8.2);
    this.camera.lookAt(0, 0.12, 0);

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.04;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    } catch {
      this.renderer = null;
    }

    const loader = new THREE.TextureLoader();
    const horizonTex = loader.load('/assets/footer-grove-horizon.webp', () => {
      this.renderOnce();
    });
    horizonTex.colorSpace = THREE.SRGBColorSpace;
    horizonTex.wrapS = THREE.ClampToEdgeWrapping;
    horizonTex.wrapT = THREE.ClampToEdgeWrapping;
    horizonTex.minFilter = THREE.LinearMipmapLinearFilter;
    horizonTex.magFilter = THREE.LinearFilter;
    if (this.renderer) {
      horizonTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    }

    // === Layer 1: Photorealistic Layered Pacific Northwest Forest Valley Horizon ===
    this.horizonMat = new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: {
        uTex: { value: horizonTex },
        uTime: { value: 0 },
        uLightMode: { value: 0 },
        uParallax: { value: 0 },
        uAspect: { value: 16 / 5 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        uniform float uTime;
        uniform float uLightMode;
        uniform float uParallax;
        uniform float uAspect;
        varying vec2 vUv;

        vec2 coverUv(vec2 uv, float targetAspect) {
          float plateAspect = 1920.0 / 680.0;
          vec2 c = uv - 0.5;
          if (targetAspect > plateAspect) {
            c.y *= plateAspect / targetAspect;
          } else {
            c.x *= targetAspect / plateAspect;
          }
          return c + 0.5;
        }

        void main() {
          vec2 uv = coverUv(vUv, uAspect);
          // 2.5D depth parallax: dark foreground conifer edges move faster than distant golden valley ridges
          float edgeDepth = smoothstep(0.18, 0.48, abs(uv.x - 0.5)) * 0.65 + (1.0 - uv.y) * 0.35;
          vec2 pUv = clamp(uv + vec2(uParallax * 0.018 * (edgeDepth - 0.3), 0.0), 0.002, 0.998);
          vec3 texCol = texture2D(uTex, pUv).rgb;

          // Grade cleanly for GROVIA Dark Grove vs Light Morning Clearing themes
          vec3 darkGrade = pow(texCol, vec3(1.12)) * vec3(0.76, 0.84, 0.78);
          // Deepen outer night shadows while keeping warm golden dawn clearing luminous
          float valleyGlow = exp(-pow((uv.x - 0.5) * 2.5, 2.0)) * exp(-pow((uv.y - 0.62) * 2.6, 2.0));
          darkGrade += vec3(0.42, 0.31, 0.12) * valleyGlow * 0.42;

          vec3 lightGrade = mix(texCol, vec3(0.93, 0.95, 0.90), 0.16);
          vec3 col = mix(darkGrade, lightGrade, uLightMode);

          // Soft diagonal dawn rays sweeping across the misty valley opening
          float diag = (uv.x - 0.5) * 1.15 - uv.y * 0.65;
          float ray = pow(max(0.0, sin(diag * 14.0 + uTime * 0.18)), 4.0) * valleyGlow;
          col += vec3(1.0, 0.85, 0.48) * ray * mix(0.16, 0.08, uLightMode);

          // Gentle golden dawn water shimmer down the central forest stream
          float streamMask = exp(-pow((uv.x - 0.505) * 12.0, 2.0)) * smoothstep(0.46, 0.08, uv.y);
          float rip = pow(sin(uv.y * 92.0 - uTime * 2.4 + sin(uv.x * 32.0)) * 0.5 + 0.5, 3.0);
          col += vec3(0.98, 0.82, 0.44) * rip * streamMask * mix(0.28, 0.16, uLightMode);

          // Seamless top blend into page ground & soft bottom grounding
          vec3 groundCol = mix(vec3(0.031, 0.047, 0.035), vec3(0.949, 0.957, 0.933), uLightMode);
          float topBlend = smoothstep(1.0, 0.76, vUv.y);
          col = mix(groundCol, col, topBlend);
          float botVignette = smoothstep(0.0, 0.14, vUv.y);
          col = mix(groundCol * 0.85, col, botVignette * 0.35 + 0.65);

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.horizonMesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 7.5), this.horizonMat);
    this.horizonMesh.position.set(0, 0.15, -3.4);
    this.scene.add(this.horizonMesh);

    // === Layer 2: Integrated Molten Morning-Gold SDF GROVIA Wordmark (animate-chrome-wordmarks) ===
    const sdfTex = loader.load('/assets/horizon-sdf-field.png', () => {
      this.renderOnce();
    });
    sdfTex.minFilter = THREE.LinearFilter;
    sdfTex.magFilter = THREE.LinearFilter;
    sdfTex.wrapS = THREE.ClampToEdgeWrapping;
    sdfTex.wrapT = THREE.ClampToEdgeWrapping;
    sdfTex.flipY = false;

    this.wordmarkMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uAtlas: { value: sdfTex },
        uTime: { value: reducedMotion ? 5.2 : 0.0 },
        uLightMode: { value: 0.0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uAtlas;
        uniform float uTime;
        uniform float uLightMode;
        varying vec2 vUv;

        float decodeSdf(vec2 uvTop) {
          vec3 s = texture2D(uAtlas, vec2(uvTop.x, uvTop.y * 0.5)).rgb;
          return (s.r - 0.5) * 0.64;
        }

        void main() {
          vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
          vec3 top = texture2D(uAtlas, vec2(uv.x, uv.y * 0.5)).rgb;
          float arc = texture2D(uAtlas, vec2(uv.x, 0.5 + uv.y * 0.5)).r;

          float sdfExact = (top.r - 0.5) * 0.64;
          float sdfSoft = (top.g - 0.5) * 0.64;
          float ribbon = top.b;

          float settle = smoothstep(0.0, 2.4, uTime);
          float beadPulse = smoothstep(0.32, 0.0, abs(arc - fract(uTime * 0.13))) * (1.0 - settle * 0.85);
          float d = mix(sdfSoft - ribbon * 0.05, sdfExact, settle);

          float edgeGuard = smoothstep(0.03, 0.10, vUv.y) * smoothstep(0.97, 0.90, vUv.y)
                          * smoothstep(0.01, 0.05, vUv.x) * smoothstep(0.99, 0.95, vUv.x);
          float mask = smoothstep(-0.008, 0.012, d) * edgeGuard;
          if (mask < 0.02) discard;

          float eps = 0.0035;
          float gx = decodeSdf(uv + vec2(eps, 0.0)) - decodeSdf(uv - vec2(eps, 0.0));
          float gy = decodeSdf(uv + vec2(0.0, eps)) - decodeSdf(uv - vec2(0.0, eps));
          vec3 n = normalize(vec3(-gx * 16.0, -gy * 16.0, 0.45));

          float sweep = sin(uTime * 0.42) * 0.22;
          float reflY = clamp(n.y * 0.5 + 0.5 + sweep * 0.18 + n.x * 0.18, 0.0, 1.0);
          vec3 skyBand = mix(vec3(0.99, 0.95, 0.82), vec3(0.10, 0.22, 0.15), uLightMode);
          vec3 darkHorizon = mix(vec3(0.07, 0.12, 0.09), vec3(0.04, 0.08, 0.06), uLightMode);
          vec3 warmGround = vec3(0.93, 0.74, 0.34);

          vec3 env = mix(warmGround, darkHorizon, smoothstep(0.24, 0.48, reflY));
          env = mix(env, skyBand, smoothstep(0.52, 0.82, reflY));

          float glint = pow(max(0.0, 1.0 - abs(vUv.x - fract(uTime * 0.10 + 0.2)) * 4.2), 3.0) * 0.45;
          vec3 col = env + vec3(1.0, 0.90, 0.64) * (glint + beadPulse * 0.25);

          // Soft lower mist integration so wordmark settles naturally into the valley fog
          float mistFade = smoothstep(0.04, 0.32, vUv.y);
          gl_FragColor = vec4(col, mask * (0.58 + 0.40 * mistFade));
        }
      `
    });
    const wmMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 2.05), this.wordmarkMat);
    wmMesh.position.set(0, 0.46, -1.2);
    this.scene.add(wmMesh);

    // === Layer 3: Drifting Valley Mist Weaving Across the Treetops & Stream ===
    this.mistMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uLightMode: { value: 0 },
        uParallax: { value: 0 }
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
        uniform float uLightMode;
        uniform float uParallax;

        float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
                     mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
        }

        void main() {
          vec2 uv = vUv;
          float n1 = noise(vec2(uv.x * 5.8 - uTime * 0.048 + uParallax * 0.12, uv.y * 3.8));
          float n2 = noise(vec2(uv.x * 11.5 + uTime * 0.026, uv.y * 6.0));
          float fbm = n1 * 0.62 + n2 * 0.38;
          float band = exp(-pow((uv.y - 0.36) * 5.4, 2.0)) * smoothstep(0.02, 0.18, uv.x) * smoothstep(0.98, 0.82, uv.x);
          vec3 tint = mix(vec3(0.56, 0.66, 0.54), vec3(0.96, 0.95, 0.88), uLightMode);
          float alpha = smoothstep(0.32, 0.84, fbm) * band * mix(0.28, 0.22, uLightMode);
          gl_FragColor = vec4(tint, alpha);
        }
      `
    });
    const mistMesh = new THREE.Mesh(new THREE.PlaneGeometry(24, 5.2), this.mistMat);
    mistMesh.position.set(0, -0.15, 0.1);
    this.scene.add(mistMesh);

    // === Layer 4: 180 Warm Floating Grove Fireflies ===
    const ffCount = window.innerWidth <= 680 ? 72 : 180;
    const ffPos = new Float32Array(ffCount * 3);
    const ffSeed = new Float32Array(ffCount * 2);
    for (let i = 0; i < ffCount; i++) {
      ffPos[i * 3] = (Math.random() - 0.5) * 20.0;
      ffPos[i * 3 + 1] = -1.6 + Math.random() * 3.1;
      ffPos[i * 3 + 2] = 0.6 + Math.random() * 1.4;
      ffSeed[i * 2] = Math.random() * 6.28;
      ffSeed[i * 2 + 1] = Math.random();
    }
    const ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    ffGeo.setAttribute('aSeed', new THREE.BufferAttribute(ffSeed, 2));
    this.firefliesMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
      },
      vertexShader: `
        attribute vec2 aSeed;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vGlow;
        varying float vWarm;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.42 + aSeed.x) * 0.32;
          p.y += mod(uTime * (0.08 + aSeed.y * 0.08) + aSeed.x, 2.8) - 1.4;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = mix(2.0, 4.8, aSeed.y) * uPixelRatio;
          vGlow = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 2.4 + aSeed.x * 3.0));
          vWarm = aSeed.y;
        }
      `,
      fragmentShader: `
        varying float vGlow;
        varying float vWarm;
        void main() {
          vec2 c = gl_PointCoord - vec2(0.5);
          float r2 = dot(c, c);
          if (r2 > 0.25) discard;
          vec3 col = mix(vec3(0.56, 0.94, 0.68), vec3(1.0, 0.85, 0.44), vWarm);
          gl_FragColor = vec4(col, exp(-r2 * 13.0) * vGlow * 0.92);
        }
      `
    });
    this.scene.add(new THREE.Points(ffGeo, this.firefliesMat));

    canvas.addEventListener('pointermove', (e: PointerEvent) => {
      if (this.reducedMotion || e.pointerType === 'touch') return;
      const r = canvas.getBoundingClientRect();
      this.pointerX = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
    });
    canvas.addEventListener('pointerleave', () => {
      this.pointerX = 0;
    });

    this.observer = new IntersectionObserver(
      (entries) => {
        this.visible = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: '120px 0px' }
    );
    this.observer.observe(canvas);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
  }

  public setPaused(p: boolean) {
    this.paused = p;
  }

  public resize() {
    if (!this.renderer) return;
    const r = this.canvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(r.width));
    const h = Math.max(180, Math.round(r.height));
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    // Keep full-bleed horizon mesh filling frustum exactly across desktop & 390px mobile
    const dist = 8.2 - -3.4;
    const visH = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * dist;
    const visW = visH * aspect;
    this.horizonMesh.scale.set((visW / 24) * 1.04, (visH / 7.5) * 1.04, 1);
    this.horizonMat.uniforms.uAspect.value = aspect;

    this.renderOnce();
  }

  public tick(dt: number) {
    if (!this.renderer || !this.visible || this.paused) return;
    if (!this.reducedMotion) {
      this.elapsed += dt;
      this.smoothedPointerX += (this.pointerX - this.smoothedPointerX) * (1 - Math.exp(-4.5 * dt));
      this.wordmarkMat.uniforms.uTime.value = this.elapsed + 2.6;
      this.horizonMat.uniforms.uTime.value = this.elapsed;
      this.horizonMat.uniforms.uParallax.value = this.smoothedPointerX;
      this.mistMat.uniforms.uTime.value = this.elapsed;
      this.mistMat.uniforms.uParallax.value = this.smoothedPointerX;
      this.firefliesMat.uniforms.uTime.value = this.elapsed;
    }
    const isLight = document.documentElement.dataset.theme === 'light' ? 1.0 : 0.0;
    this.wordmarkMat.uniforms.uLightMode.value = isLight;
    this.horizonMat.uniforms.uLightMode.value = isLight;
    this.mistMat.uniforms.uLightMode.value = isLight;
    this.renderOnce();
  }

  private renderOnce() {
    if (!this.renderer) return;
    this.renderer.render(this.scene, this.camera);
  }

  public dispose() {
    this.observer?.disconnect();
    this.resizeObserver?.disconnect();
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
