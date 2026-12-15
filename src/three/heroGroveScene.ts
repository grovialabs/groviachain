import * as THREE from 'three';
import {
  getBarkTextures,
  getBlossomTexture,
  getBotanicalLeafTexture,
  getBrushedMetalTexture,
  getCoinReliefTextures,
  getKnurlBumpTexture,
  getMossTextures,
  getSinglePetalTexture,
  getStoneTextures,
  getStudioEnvironment
} from './studioMaterials';

export interface HeroDataBinding {
  reserveUsd: number;
  escrowEth: number;
  burnedPct: number;
  roundProgress: number;
}

export interface SpecimenInfo {
  id: string;
  name: string;
  desc: string;
}

export const HERO_SPECIMENS: SpecimenInfo[] = [
  { id: 'coin-tree', name: 'Coin-Tree Canopy', desc: 'Flowering gnarled cedar specimen rooted in mossy basalt with golden stock-token fruits.' },
  { id: 'fruit-cluster', name: 'Equity Fruit Cluster', desc: 'Botanical cedar bough bearing hammered golden NVDA and SPY stock-token fruits.' },
  { id: 'keeper-pruner', name: 'Keeper Caliper & Shear', desc: 'Precision machined bronze shear and Vernier cap gauge governing rally trims.' },
  { id: 'vacuum-seed', name: 'ANU Vacuum Resonator', desc: 'Gimbaled optical quantum chamber driving the scheduled 24-hour macro epoch.' },
  { id: 'receipt-stone', name: 'Sealed Hash Medallion', desc: 'Engraved gold-inlaid cryptographic seal chaining every keeper move into SHA-256 history.' }
];

interface SampledCloud {
  points: THREE.Points;
  material: THREE.ShaderMaterial;
  uniforms: Record<string, THREE.IUniform>;
}

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Builds an organic tapered, bark-fluted tube along a 3D spline
 */
function buildTaperedBarkTube(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  rStart: number,
  rEnd: number,
  radialSegments = 12,
  fluteAmp = 0.08,
  flareBase = false
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    let r = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.82));
    if (flareBase && t < 0.24) {
      const f = 1 - t / 0.24;
      r *= 1 + f * f * 0.68;
    }

    for (let j = 0; j <= radialSegments; j++) {
      const ang = (j / radialSegments) * Math.PI * 2;
      const flute = 1 + fluteAmp * Math.sin(ang * 5 + t * 9.0) + fluteAmp * 0.55 * Math.cos(ang * 3 - t * 6.5);
      const rad = r * flute;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);

      v.copy(pt)
        .addScaledVector(N, cos * rad)
        .addScaledVector(B, sin * rad);

      positions.push(v.x, v.y, v.z);
      uvs.push(j / radialSegments, t * 2.5);
    }
  }

  const row = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      const c = (i + 1) * row + (j + 1);
      const d = i * row + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved botanical card geometry (gently cupped leaf or blossom petal quad)
 */
function buildCuppedCardGeometry(width: number, height: number, cupDepth = 0.18): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 2, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (width * 0.5);
    const ny = y / (height * 0.5);
    const z = (nx * nx * 0.65 + ny * ny * 0.35) * cupDepth * width;
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Triangle-area barycentric weighted sampling across both normal meshes and InstancedMeshes
 * Implements hover-particle-dissolve skill accurately across the full botanical specimen.
 */
function sampleGroupSurface(root: THREE.Object3D, count: number, foliageAnchors: THREE.Vector3[]): SampledCloud {
  root.updateMatrixWorld(true);
  const triangles: {
    a: THREE.Vector3;
    b: THREE.Vector3;
    c: THREE.Vector3;
    na: THREE.Vector3;
    nb: THREE.Vector3;
    nc: THREE.Vector3;
    color: THREE.Color;
    area: number;
  }[] = [];

  const invRoot = root.matrixWorld.clone().invert();
  let totalArea = 0;

  root.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) return; // Handled cleanly via foliageAnchors below
    if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
    if (obj.userData.noSample) return;
    const geom = obj.geometry;
    const pos = geom.getAttribute('position');
    if (!pos) return;
    const norm = geom.getAttribute('normal');
    const idx = geom.getIndex();

    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    const baseColor =
      mat && 'color' in mat && mat.color instanceof THREE.Color
        ? mat.color.clone()
        : new THREE.Color(0xe3b34c);

    const relMat = invRoot.clone().multiply(obj.matrixWorld);
    const normMat = new THREE.Matrix3().getNormalMatrix(relMat);

    const triCount = idx ? idx.count / 3 : pos.count / 3;
    const va = new THREE.Vector3();
    const vb = new THREE.Vector3();
    const vc = new THREE.Vector3();
    const ab = new THREE.Vector3();
    const ac = new THREE.Vector3();

    for (let i = 0; i < triCount; i++) {
      const i0 = idx ? idx.getX(i * 3) : i * 3;
      const i1 = idx ? idx.getX(i * 3 + 1) : i * 3 + 1;
      const i2 = idx ? idx.getX(i * 3 + 2) : i * 3 + 2;

      va.fromBufferAttribute(pos, i0).applyMatrix4(relMat);
      vb.fromBufferAttribute(pos, i1).applyMatrix4(relMat);
      vc.fromBufferAttribute(pos, i2).applyMatrix4(relMat);

      ab.subVectors(vb, va);
      ac.subVectors(vc, va);
      const area = ab.cross(ac).length() * 0.5;
      if (area < 1e-6) continue;

      const na = norm ? new THREE.Vector3().fromBufferAttribute(norm, i0).applyMatrix3(normMat).normalize() : new THREE.Vector3(0, 1, 0);
      const nb = norm ? new THREE.Vector3().fromBufferAttribute(norm, i1).applyMatrix3(normMat).normalize() : new THREE.Vector3(0, 1, 0);
      const nc = norm ? new THREE.Vector3().fromBufferAttribute(norm, i2).applyMatrix3(normMat).normalize() : new THREE.Vector3(0, 1, 0);

      totalArea += area;
      triangles.push({ a: va.clone(), b: vb.clone(), c: vc.clone(), na, nb, nc, color: baseColor, area: totalArea });
    }
  });

  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);

  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const rand = makeRng(133791);

  const foliageRatio = foliageAnchors.length > 0 ? 0.58 : 0;
  const foliageCount = Math.floor(count * foliageRatio);

  for (let i = 0; i < count; i++) {
    if (i < foliageCount && foliageAnchors.length > 0) {
      const anchor = foliageAnchors[Math.floor(rand() * foliageAnchors.length)];
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const rad = 0.05 + Math.pow(rand(), 0.7) * 0.34;
      p.set(
        anchor.x + Math.sin(phi) * Math.cos(theta) * rad,
        anchor.y + Math.cos(phi) * rad * 0.78,
        anchor.z + Math.sin(phi) * Math.sin(theta) * rad
      );
      n.set(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)).normalize();

      const isBlossom = rand() < 0.44;
      colors[i * 3] = isBlossom ? 0.98 : 0.32 + rand() * 0.22;
      colors[i * 3 + 1] = isBlossom ? 0.85 : 0.62 + rand() * 0.24;
      colors[i * 3 + 2] = isBlossom ? 0.52 : 0.40 + rand() * 0.16;
    } else if (triangles.length > 0) {
      const target = rand() * totalArea;
      let lo = 0;
      let hi = triangles.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (triangles[mid].area < target) lo = mid + 1;
        else hi = mid;
      }
      const tri = triangles[lo] ?? triangles[0];
      const u = Math.sqrt(rand());
      const v = rand();
      const w0 = 1 - u;
      const w1 = u * (1 - v);
      const w2 = u * v;

      p.set(
        tri.a.x * w0 + tri.b.x * w1 + tri.c.x * w2,
        tri.a.y * w0 + tri.b.y * w1 + tri.c.y * w2,
        tri.a.z * w0 + tri.b.z * w1 + tri.c.z * w2
      );
      n.set(
        tri.na.x * w0 + tri.nb.x * w1 + tri.nc.x * w2,
        tri.na.y * w0 + tri.nb.y * w1 + tri.nc.y * w2,
        tri.na.z * w0 + tri.nb.z * w1 + tri.nc.z * w2
      ).normalize();

      const isPollen = rand() < 0.28;
      colors[i * 3] = isPollen ? 0.98 : Math.min(1, tri.color.r * 1.35);
      colors[i * 3 + 1] = isPollen ? 0.82 : Math.min(1, tri.color.g * 1.35);
      colors[i * 3 + 2] = isPollen ? 0.42 : Math.min(1, tri.color.b * 1.25);
    }

    positions[i * 3] = p.x;
    positions[i * 3 + 1] = p.y;
    positions[i * 3 + 2] = p.z;
    normals[i * 3] = n.x;
    normals[i * 3 + 1] = n.y;
    normals[i * 3 + 2] = n.z;

    // 65% close, 26% mid drift, 9% far wind-borne pollen (hover-particle-dissolve)
    const rTier = rand();
    const tier = rTier < 0.65 ? 0.26 : rTier < 0.91 ? 0.72 : 1.48;
    seeds[i * 3] = rand();
    seeds[i * 3 + 1] = tier;
    seeds[i * 3 + 2] = rand() * 6.28318;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aNormal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

  const uniforms: Record<string, THREE.IUniform> = {
    uBrush: { value: new THREE.Vector3(99, 99, 99) },
    uRadius: { value: 1.05 },
    uExposure: { value: 0 },
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uAmbientScan: { value: 0.14 }
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aNormal;
      attribute vec3 aColor;
      attribute vec3 aSeed;
      uniform vec3 uBrush;
      uniform float uRadius;
      uniform float uExposure;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uAmbientScan;
      varying vec3 vColor;
      varying float vAlpha;

      float hash3(vec3 p) {
        return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
      }

      void main() {
        vec3 rest = position;
        float dist = distance(rest, uBrush);
        float noise = (hash3(floor(rest * 16.0) * 0.0625) - 0.5) * 0.24;
        float thresh = dist / uRadius + noise;
        float localExp = clamp((uExposure - thresh + 0.36) * 2.35, 0.0, 1.0);

        float shimmer = smoothstep(0.62, 1.0, sin(rest.y * 3.8 - uTime * 1.1 + aSeed.z)) * uAmbientScan * 0.18;
        float driftAmt = localExp * aSeed.y;
        vec3 flow = vec3(
          sin(uTime * 1.4 + rest.y * 2.4 + aSeed.z) * 0.34 + 0.22,
          cos(uTime * 1.0 + rest.x * 2.1 + aSeed.z) * 0.26 + 0.28,
          sin(uTime * 1.15 + rest.z * 2.2) * 0.24
        );
        vec3 displaced = rest + (aNormal * 0.32 + flow * 0.65) * driftAmt;

        vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float baseSize = mix(1.6, 4.2, aSeed.x) * uPixelRatio;
        gl_PointSize = baseSize * (3.7 / max(1.2, -mvPosition.z)) * (0.48 + localExp * 0.92);

        vColor = mix(aColor, vec3(1.0, 0.86, 0.48), localExp * 0.58);
        vAlpha = clamp(localExp * 0.92 + shimmer, 0.0, 0.95);
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.02) discard;
        vec2 c = gl_PointCoord - vec2(0.5);
        float r2 = dot(c, c);
        if (r2 > 0.25) discard;
        float soft = exp(-r2 * 11.5);
        gl_FragColor = vec4(vColor, vAlpha * soft);
      }
    `
  });

  const points = new THREE.Points(geo, material);
  return { points, material, uniforms };
}

/**
 * Builds a single high-detail golden stock-fruit pendant with sculpted 5-point bronze calyx
 */
function buildStockFruitPendant(
  goldMat: THREE.Material,
  bronzeMat: THREE.Material,
  scale = 1.0
): THREE.Group {
  const g = new THREE.Group();

  // Curved thin bronze stem
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.18, 0),
    new THREE.Vector3(0.015, 0.1, 0.01),
    new THREE.Vector3(0, 0.03, 0)
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 10, 0.0085, 8, false), bronzeMat));

  // Lathe pear-faceted stock fruit body (not a smooth plastic egg!)
  const profile: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const y = -0.115 + t * 0.175;
    const r = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.088;
    profile.push(new THREE.Vector2(Math.max(0.004, r), y));
  }
  const fruitGeo = new THREE.LatheGeometry(profile, 14);
  // Subtle botanical ribbing along the golden fruit
  const fp = fruitGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const x = fp.getX(i);
    const z = fp.getZ(i);
    const a = Math.atan2(z, x);
    const rib = 1 + 0.075 * Math.cos(a * 7);
    fp.setX(i, x * rib);
    fp.setZ(i, z * rib);
  }
  fruitGeo.computeVertexNormals();
  const body = new THREE.Mesh(fruitGeo, goldMat);
  g.add(body);

  // Sculpted 5-sepal dark bronze crown calyx embracing the top of the fruit
  const capRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 8, 18), bronzeMat);
  capRing.rotation.x = Math.PI / 2;
  capRing.position.y = 0.048;
  g.add(capRing);

  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2;
    const sepal = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.055, 5), bronzeMat);
    sepal.position.set(Math.cos(a) * 0.038, 0.036, Math.sin(a) * 0.038);
    sepal.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7);
    g.add(sepal);
  }

  g.scale.setScalar(scale);
  return g;
}

/**
 * Builds the Saltmere-Class Photorealistic Flowering Coin-Tree & 4 companion precision specimens
 */
function buildSpecimenMesh(
  id: string,
  isMobile: boolean
): {
  group: THREE.Group;
  canopyGroup: THREE.Group;
  fruitMeshes: THREE.Mesh[];
  rootMeshes: THREE.Mesh[];
  emberMesh: THREE.Mesh | null;
  pickTargets: THREE.Object3D[];
  foliageAnchors: THREE.Vector3[];
  anchors: { fruit: THREE.Vector3; roots: THREE.Vector3; burn: THREE.Vector3 };
} {
  const group = new THREE.Group();
  const canopyGroup = new THREE.Group();
  group.add(canopyGroup);

  const fruitMeshes: THREE.Mesh[] = [];
  const rootMeshes: THREE.Mesh[] = [];
  const pickTargets: THREE.Object3D[] = [];
  const foliageAnchors: THREE.Vector3[] = [];
  let emberMesh: THREE.Mesh | null = null;

  const barkTex = getBarkTextures();
  const mossTex = getMossTextures();
  const stoneTex = getStoneTextures();
  const leafTex = getBotanicalLeafTexture();
  const blossomTex = getBlossomTexture();
  const brushedTex = getBrushedMetalTexture();
  const knurlTex = getKnurlBumpTexture();
  const coinTex = getCoinReliefTextures();

  const barkMat = new THREE.MeshStandardMaterial({
    color: 0xa48870,
    map: barkTex.map,
    bumpMap: barkTex.bumpMap,
    bumpScale: 0.115,
    roughnessMap: barkTex.roughnessMap,
    roughness: 0.96,
    metalness: 0.03
  });

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x86908c,
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.072,
    roughness: 0.72,
    metalness: 0.12
  });

  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x627058,
    map: mossTex.map,
    bumpMap: mossTex.bumpMap,
    bumpScale: 0.09,
    roughnessMap: mossTex.roughnessMap,
    roughness: 0.97,
    metalness: 0.01
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf2c661,
    bumpMap: brushedTex,
    bumpScale: 0.012,
    roughness: 0.22,
    metalness: 0.92,
    emissive: 0x5c3a06,
    emissiveIntensity: 0.34
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x5c462a,
    bumpMap: brushedTex,
    bumpScale: 0.014,
    roughness: 0.38,
    metalness: 0.84
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xc2d0c6,
    bumpMap: brushedTex,
    bumpScale: 0.01,
    roughness: 0.24,
    metalness: 0.9
  });

  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x1b231e,
    bumpMap: knurlTex,
    bumpScale: 0.02,
    roughness: 0.34,
    metalness: 0.82
  });

  const rootVeinMat = new THREE.MeshStandardMaterial({
    color: 0x62d692,
    roughness: 0.32,
    metalness: 0.28,
    emissive: 0x1e6b3f,
    emissiveIntensity: 0.72
  });

  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xe67a45,
    roughness: 0.34,
    metalness: 0.18,
    emissive: 0xc94816,
    emissiveIntensity: 0.85
  });

  const rand = makeRng(20261214);

  // === Detailed Wet Mossy Basalt Plinth (matching Saltmere boulder + moss + dew speckles) ===
  const boulderGeo = new THREE.SphereGeometry(1.22, 56, 36);
  const bp = boulderGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i);
    const y = bp.getY(i);
    const z = bp.getZ(i);
    const flatY = y > 0 ? y * 0.22 : y * 0.38;
    const shelf = 1 + 0.1 * Math.sin(x * 3.1 + z * 2.5) + 0.06 * Math.cos(x * 5.6 - z * 4.4);
    const ridge = 0.032 * Math.sin(x * 7.2 + z * 6.4);
    bp.setXYZ(i, x * shelf, flatY + ridge, z * shelf * 0.88);
  }
  boulderGeo.computeVertexNormals();
  const boulder = new THREE.Mesh(boulderGeo, stoneMat);
  boulder.position.y = -1.24;
  group.add(boulder);
  pickTargets.push(boulder);

  // Restrained, textured dark forest moss mantle hugging the wet basalt crown (zero cartoon green slab)
  const mossCapGeo = new THREE.SphereGeometry(1.04, 52, 24);
  const mp = mossCapGeo.attributes.position;
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i);
    const y = mp.getY(i);
    const z = mp.getZ(i);
    const h = y > 0 ? y * 0.088 : y * 0.032;
    const lump = 1 + 0.09 * Math.sin(x * 7.2 + z * 5.8) + 0.05 * Math.cos(x * 11.4 - z * 8.2);
    mp.setXYZ(i, x * lump, h + 0.018 * Math.sin(x * 13 + z * 11), z * lump * 0.85);
  }
  mossCapGeo.computeVertexNormals();
  const mossCap = new THREE.Mesh(mossCapGeo, mossMat);
  mossCap.position.y = -1.038;
  group.add(mossCap);

  // Fine dark desaturated forest moss & humus clumps hugging root crevices
  const tuftCount = isMobile ? 180 : 380;
  const tuftGeo = new THREE.DodecahedronGeometry(0.024, 1);
  tuftGeo.scale(1.15, 0.36, 1.05);
  const tuftMat = new THREE.MeshStandardMaterial({
    color: 0x7b8870,
    map: mossTex.map,
    bumpMap: mossTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.96,
    metalness: 0.0
  });
  const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  for (let i = 0; i < tuftCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 0.94;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r * 0.83;
    const y = -0.995 + (1 - r * r * 0.68) * 0.055;
    dummy.position.set(x, y, z);
    dummy.rotation.set((rand() - 0.5) * 0.32, rand() * Math.PI * 2, (rand() - 0.5) * 0.32);
    const sc = 0.45 + rand() * 0.95;
    dummy.scale.set(sc, sc * (0.55 + rand() * 0.5), sc);
    dummy.updateMatrix();
    tufts.setMatrixAt(i, dummy.matrix);
    // Darkened, desaturated organic moss & humus variation (no cartoon green)
    const isSoil = rand() < 0.24;
    if (isSoil) {
      cTmp.setHSL(0.09 + (rand() - 0.5) * 0.04, 0.16 + rand() * 0.08, 0.10 + rand() * 0.07);
    } else {
      cTmp.setHSL(0.25 + (rand() - 0.5) * 0.05, 0.17 + rand() * 0.11, 0.12 + rand() * 0.09);
    }
    tufts.setColorAt(i, cTmp);
  }
  tufts.instanceMatrix.needsUpdate = true;
  if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
  group.add(tufts);

  // Damp river pebbles & basalt grit nestled around roots on mossy stone
  const pebbleGeo = new THREE.DodecahedronGeometry(0.042, 1);
  const pebbles = new THREE.InstancedMesh(pebbleGeo, stoneMat, 38);
  for (let i = 0; i < 38; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.28 + rand() * 0.72;
    dummy.position.set(Math.cos(a) * r, -0.985 + (1 - r * 0.42) * 0.036, Math.sin(a) * r * 0.82);
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    dummy.scale.set(0.55 + rand() * 1.15, 0.32 + rand() * 0.42, 0.55 + rand() * 1.0);
    dummy.updateMatrix();
    pebbles.setMatrixAt(i, dummy.matrix);
  }
  pebbles.instanceMatrix.needsUpdate = true;
  group.add(pebbles);

  // Luminous dew/mineral speckles across the boulder edge (Saltmere boulder texture signature!)
  const dewCount = isMobile ? 160 : 380;
  const dewPos = new Float32Array(dewCount * 3);
  for (let i = 0; i < dewCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.78 + rand() * 0.42;
    const h = -1.34 + rand() * 0.36;
    dewPos[i * 3] = Math.cos(a) * r;
    dewPos[i * 3 + 1] = h;
    dewPos[i * 3 + 2] = Math.sin(a) * r * 0.86;
  }
  const dewGeo = new THREE.BufferGeometry();
  dewGeo.setAttribute('position', new THREE.BufferAttribute(dewPos, 3));
  const dewMat = new THREE.PointsMaterial({
    color: 0xffe4a8,
    size: 0.022,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  group.add(new THREE.Points(dewGeo, dewMat));

  if (id === 'coin-tree') {
    // === 1. Sculptural Gnarled Bonsai Trunk (Saltmere organic S-curve silhouette!) ===
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, -1.04, 0.04),
      new THREE.Vector3(0.06, -0.58, 0.14),
      new THREE.Vector3(-0.08, -0.06, 0.06),
      new THREE.Vector3(0.24, 0.46, -0.06),
      new THREE.Vector3(0.08, 0.96, 0.04),
      new THREE.Vector3(-0.14, 1.32, 0.08)
    ]);
    const trunkMesh = new THREE.Mesh(
      buildTaperedBarkTube(trunkCurve, 48, 0.21, 0.048, 16, 0.11, true),
      barkMat
    );
    group.add(trunkMesh);
    pickTargets.push(trunkMesh);

    // === 2. Gnarled Buttress Roots Gripping the Mossy Stone ===
    for (let r = 0; r < 9; r++) {
      const ang = (r / 9) * Math.PI * 2 + (rand() - 0.5) * 0.26;
      const reach = 0.72 + rand() * 0.36;
      const rootCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.06 + Math.cos(ang) * 0.14, -0.78, 0.04 + Math.sin(ang) * 0.14),
        new THREE.Vector3(Math.cos(ang + 0.1) * reach * 0.5, -0.94, Math.sin(ang + 0.1) * reach * 0.44),
        new THREE.Vector3(Math.cos(ang + 0.2) * reach * 0.82, -1.02, Math.sin(ang + 0.2) * reach * 0.74),
        new THREE.Vector3(Math.cos(ang + 0.26) * reach, -1.11, Math.sin(ang + 0.26) * reach * 0.86)
      ]);
      const rMesh = new THREE.Mesh(buildTaperedBarkTube(rootCurve, 22, 0.072, 0.012, 10, 0.12), barkMat);
      group.add(rMesh);
      pickTargets.push(rMesh);

      // Luminous emerald-gold fee escrow mineral vein nested alongside primary roots
      if (r % 2 === 0) {
        const veinCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(Math.cos(ang + 0.06) * 0.22, -0.88, Math.sin(ang + 0.06) * 0.2),
          new THREE.Vector3(Math.cos(ang + 0.14) * reach * 0.62, -0.99, Math.sin(ang + 0.14) * reach * 0.54),
          new THREE.Vector3(Math.cos(ang + 0.22) * reach * 0.96, -1.08, Math.sin(ang + 0.22) * reach * 0.82)
        ]);
        const vein = new THREE.Mesh(new THREE.TubeGeometry(veinCurve, 18, 0.012, 8, false), rootVeinMat.clone());
        group.add(vein);
        rootMeshes.push(vein);
      }
    }

    // === 3. Multi-Order Organic Branching Hierarchy (Primary -> Secondary -> Twigs) ===
    const primaryBoughs: { pts: [number, number, number][]; r0: number; r1: number; fruitAt?: [number, number, number] }[] = [
      // Lower-left sweeping bonsai arm
      {
        pts: [[-0.04, -0.22, 0.08], [-0.48, -0.14, 0.28], [-0.94, -0.02, 0.34], [-1.22, 0.16, 0.22]],
        r0: 0.095,
        r1: 0.022,
        fruitAt: [-0.88, -0.04, 0.32]
      },
      // Lower-right graceful upward arm
      {
        pts: [[0.08, -0.1, 0.04], [0.56, 0.02, 0.16], [1.02, 0.16, 0.12], [1.28, 0.34, -0.02]],
        r0: 0.092,
        r1: 0.02,
        fruitAt: [0.96, 0.14, 0.14]
      },
      // Mid-left arched limb
      {
        pts: [[0.0, 0.24, 0.02], [-0.46, 0.44, 0.12], [-0.96, 0.56, -0.06], [-1.24, 0.78, -0.18]],
        r0: 0.086,
        r1: 0.018,
        fruitAt: [-0.74, 0.50, 0.06]
      },
      // Mid-right gnarled S-bough
      {
        pts: [[0.2, 0.38, -0.04], [0.68, 0.56, -0.12], [1.08, 0.72, 0.08], [1.26, 0.94, 0.16]],
        r0: 0.082,
        r1: 0.018,
        fruitAt: [0.84, 0.62, 0.02]
      },
      // Back-depth balancing bough (gives 3D silhouette thickness!)
      {
        pts: [[0.14, 0.48, -0.06], [-0.22, 0.76, -0.52], [-0.54, 0.98, -0.74], [-0.72, 1.18, -0.62]],
        r0: 0.072,
        r1: 0.016,
        fruitAt: [-0.42, 0.88, -0.62]
      },
      // Back-right crown bough
      {
        pts: [[0.18, 0.68, -0.04], [0.54, 0.96, -0.44], [0.82, 1.18, -0.34], [0.96, 1.38, -0.12]],
        r0: 0.068,
        r1: 0.015
      },
      // Upper-left crown arm
      {
        pts: [[0.06, 0.92, 0.04], [-0.36, 1.18, 0.22], [-0.74, 1.34, 0.14], [-0.92, 1.52, 0.02]],
        r0: 0.064,
        r1: 0.015,
        fruitAt: [-0.46, 1.22, 0.22]
      },
      // Apex crown finial bough
      {
        pts: [[-0.08, 1.16, 0.06], [0.18, 1.42, 0.16], [0.42, 1.58, 0.04], [0.22, 1.72, -0.06]],
        r0: 0.056,
        r1: 0.014,
        fruitAt: [0.26, 1.46, 0.16]
      },
      // Lower front sculptural twig
      {
        pts: [[-0.02, -0.42, 0.12], [-0.44, -0.36, 0.44], [-0.78, -0.22, 0.48]],
        r0: 0.055,
        r1: 0.014
      }
    ];

    for (const b of primaryBoughs) {
      const curve = new THREE.CatmullRomCurve3(b.pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
      const bMesh = new THREE.Mesh(buildTaperedBarkTube(curve, 24, b.r0, b.r1, 10, 0.09), barkMat);
      canopyGroup.add(bMesh);
      pickTargets.push(bMesh);

      // Spawn 3 secondary limbs + fine twigs per primary bough
      const subAnchors = [0.38, 0.66, 0.92];
      for (const t of subAnchors) {
        const origin = curve.getPoint(t);
        const tangent = curve.getTangent(t);
        for (let side = -1; side <= 1; side += 2) {
          const dir = new THREE.Vector3(
            tangent.x * 0.55 + side * (0.45 + rand() * 0.35),
            0.32 + rand() * 0.42,
            tangent.z * 0.55 + (rand() - 0.5) * 0.72
          ).normalize();
          const len = 0.28 + rand() * 0.28;
          const mid = origin.clone().addScaledVector(dir, len * 0.55).add(new THREE.Vector3(0, 0.06, 0));
          const tip = origin.clone().addScaledVector(dir, len);

          const subCurve = new THREE.CatmullRomCurve3([origin, mid, tip]);
          const subMesh = new THREE.Mesh(
            buildTaperedBarkTube(subCurve, 10, b.r0 * (1 - t * 0.55) * 0.58, 0.009, 7, 0.06),
            barkMat
          );
          canopyGroup.add(subMesh);

          foliageAnchors.push(mid.clone(), tip.clone());

          // Fine tertiary twig fork
          const twigDir = dir
            .clone()
            .add(new THREE.Vector3((rand() - 0.5) * 0.85, 0.25 + rand() * 0.35, (rand() - 0.5) * 0.85))
            .normalize();
          const twigTip = mid.clone().addScaledVector(twigDir, 0.18 + rand() * 0.16);
          const twigCurve = new THREE.CatmullRomCurve3([
            mid,
            mid.clone().lerp(twigTip, 0.5).add(new THREE.Vector3(0, 0.03, 0)),
            twigTip
          ]);
          canopyGroup.add(new THREE.Mesh(buildTaperedBarkTube(twigCurve, 6, 0.014, 0.006, 5, 0.04), barkMat));
          foliageAnchors.push(twigTip);
        }
      }

      // Tip foliage anchor
      foliageAnchors.push(curve.getPoint(1.0));

      // Attach detailed golden stock-fruit pendant if specified
      if (b.fruitAt) {
        const fruit = buildStockFruitPendant(goldMat.clone(), bronzeMat, 0.88 + rand() * 0.24);
        fruit.position.set(b.fruitAt[0], b.fruitAt[1] - 0.14, b.fruitAt[2]);
        canopyGroup.add(fruit);
        fruit.traverse((ch) => {
          if (ch instanceof THREE.Mesh && ch.material !== bronzeMat) {
            fruitMeshes.push(ch);
            pickTargets.push(ch);
          }
        });
      }
    }

    // === 4. Thousands of Individual Instanced Leaves & Blossoms (Saltmere delicate bonsai proportions!) ===
    const leafCount = isMobile ? 920 : 1950;
    const leafGeo = buildCuppedCardGeometry(0.108, 0.168, 0.18);
    const leafMat = new THREE.MeshStandardMaterial({
      map: leafTex,
      alphaTest: 0.34,
      side: THREE.DoubleSide,
      roughness: 0.48,
      metalness: 0.05
    });
    const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
    leafInst.userData.noSample = true;

    for (let i = 0; i < leafCount; i++) {
      const anchor = foliageAnchors[i % foliageAnchors.length];
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const rad = 0.02 + Math.pow(rand(), 0.78) * 0.24;
      const lx = anchor.x + Math.sin(phi) * Math.cos(theta) * rad;
      const ly = anchor.y + Math.cos(phi) * rad * 0.68;
      const lz = anchor.z + Math.sin(phi) * Math.sin(theta) * rad;

      dummy.position.set(lx, ly, lz);
      dummy.rotation.set(
        (rand() - 0.5) * 1.9,
        theta + (rand() - 0.5) * 1.4,
        (rand() - 0.5) * 1.8
      );
      const sc = 0.52 + rand() * 0.72;
      dummy.scale.set(sc, sc * (0.85 + rand() * 0.3), sc);
      dummy.updateMatrix();
      leafInst.setMatrixAt(i, dummy.matrix);

      // Deep spruce & sunlit sage tones so golden blossoms & trunk bark read with Saltmere contrast
      const heightFactor = THREE.MathUtils.clamp((ly + 0.3) / 2.0, 0, 1);
      cTmp.setHSL(
        0.39 + (rand() - 0.5) * 0.05,
        0.34 + rand() * 0.18,
        0.18 + heightFactor * 0.18 + rand() * 0.12
      );
      leafInst.setColorAt(i, cTmp);
    }
    leafInst.instanceMatrix.needsUpdate = true;
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    canopyGroup.add(leafInst);

    // Instanced delicate 5-petal morning-gold & cream blossoms (tight organic clusters around branch tips!)
    const blossomCount = isMobile ? 420 : 880;
    const blossomGeo = buildCuppedCardGeometry(0.118, 0.118, 0.28);
    const blossomMat = new THREE.MeshStandardMaterial({
      map: blossomTex,
      alphaTest: 0.32,
      side: THREE.DoubleSide,
      roughness: 0.44,
      metalness: 0.06,
      emissive: 0x382608,
      emissiveIntensity: 0.18
    });
    const blossomInst = new THREE.InstancedMesh(blossomGeo, blossomMat, blossomCount);
    blossomInst.userData.noSample = true;

    for (let i = 0; i < blossomCount; i++) {
      const anchor = foliageAnchors[Math.floor(rand() * foliageAnchors.length)];
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const rad = 0.03 + Math.pow(rand(), 0.72) * 0.26;
      const bx = anchor.x + Math.sin(phi) * Math.cos(theta) * rad;
      const by = anchor.y + Math.cos(phi) * rad * 0.72 + 0.02;
      const bz = anchor.z + Math.sin(phi) * Math.sin(theta) * rad;

      dummy.position.set(bx, by, bz);
      dummy.lookAt(bx * 2.1, by + 0.65, bz * 2.1 + 1.8);
      dummy.rotateZ(rand() * Math.PI * 2);
      const sc = 0.48 + rand() * 0.78;
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      blossomInst.setMatrixAt(i, dummy.matrix);

      const tone = rand();
      if (tone < 0.38) cTmp.setRGB(0.98, 0.92, 0.76);
      else if (tone < 0.78) cTmp.setRGB(0.94, 0.78, 0.44);
      else cTmp.setRGB(0.86, 0.62, 0.32);
      blossomInst.setColorAt(i, cTmp);
    }
    blossomInst.instanceMatrix.needsUpdate = true;
    if (blossomInst.instanceColor) blossomInst.instanceColor.needsUpdate = true;
    canopyGroup.add(blossomInst);

    // Invisible picking proxy cloud so hover particle dissolve raycasts cleanly across the whole canopy
    const pickSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.26, 16, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    pickSphere.position.set(0.02, 0.62, 0.02);
    pickSphere.userData.noSample = true;
    canopyGroup.add(pickSphere);
    pickTargets.push(pickSphere);

    // Subtle glowing ember fissure nestled organically inside trunk bark hollow (no floating donut!)
    const scarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.02, -0.78, 0.19),
      new THREE.Vector3(0.05, -0.58, 0.18),
      new THREE.Vector3(0.01, -0.38, 0.14)
    ]);
    emberMesh = new THREE.Mesh(new THREE.TubeGeometry(scarCurve, 14, 0.018, 8, false), emberMat.clone());
    group.add(emberMesh);
  } else if (id === 'fruit-cluster') {
    // Detailed botanical cedar branch + 320 leaves + 120 blossoms + 4 golden stock fruits
    const branch = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.92, -0.82, -0.14),
      new THREE.Vector3(-0.22, -0.15, 0.16),
      new THREE.Vector3(0.32, 0.46, 0.08),
      new THREE.Vector3(0.86, 1.05, -0.08)
    ]);
    const bMesh = new THREE.Mesh(buildTaperedBarkTube(branch, 32, 0.11, 0.026, 14, 0.1), barkMat);
    canopyGroup.add(bMesh);
    pickTargets.push(bMesh);

    const subCoords: [number, number, number][] = [
      [-0.45, 0.12, 0.25],
      [0.36, 0.24, 0.24],
      [-0.12, 0.72, -0.18],
      [0.54, 0.88, 0.16]
    ];
    for (const [fx, fy, fz] of subCoords) {
      const f = buildStockFruitPendant(goldMat.clone(), bronzeMat, 1.55);
      f.position.set(fx, fy, fz);
      canopyGroup.add(f);
      foliageAnchors.push(new THREE.Vector3(fx, fy + 0.18, fz));
      f.traverse((ch) => {
        if (ch instanceof THREE.Mesh && ch.material !== bronzeMat) {
          fruitMeshes.push(ch);
          pickTargets.push(ch);
        }
      });
    }

    const lfGeo = buildCuppedCardGeometry(0.19, 0.28, 0.2);
    const lfMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.34, side: THREE.DoubleSide, roughness: 0.44 });
    const lInst = new THREE.InstancedMesh(lfGeo, lfMat, 260);
    lInst.userData.noSample = true;
    for (let i = 0; i < 260; i++) {
      const pt = branch.getPoint(0.18 + rand() * 0.8);
      dummy.position.set(pt.x + (rand() - 0.5) * 0.55, pt.y + (rand() - 0.5) * 0.45, pt.z + (rand() - 0.5) * 0.48);
      dummy.rotation.set((rand() - 0.5) * 2, rand() * 6.28, (rand() - 0.5) * 2);
      dummy.scale.setScalar(0.65 + rand() * 0.75);
      dummy.updateMatrix();
      lInst.setMatrixAt(i, dummy.matrix);
    }
    lInst.instanceMatrix.needsUpdate = true;
    canopyGroup.add(lInst);
  } else if (id === 'keeper-pruner') {
    // Precision Machined Bronze & Steel Vernier Calibration Caliper / Shear
    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.055, 20, 72), gunmetalMat);
    baseRing.position.y = 0.22;
    canopyGroup.add(baseRing);
    pickTargets.push(baseRing);

    const brassInner = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.024, 16, 72), goldMat.clone());
    brassInner.position.set(0, 0.22, 0.04);
    canopyGroup.add(brassInner);
    fruitMeshes.push(brassInner);

    // Sculpted curved shear blades
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, -0.78);
    bladeShape.quadraticCurveTo(0.16, -0.2, 0.14, 0.45);
    bladeShape.quadraticCurveTo(0.08, 0.88, -0.04, 1.02);
    bladeShape.quadraticCurveTo(-0.08, 0.4, -0.06, -0.78);
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3 });
    bladeGeo.center();

    const b1 = new THREE.Mesh(bladeGeo, steelMat);
    b1.position.set(-0.08, 0.26, 0.035);
    b1.rotation.z = -0.3;
    canopyGroup.add(b1);
    pickTargets.push(b1);

    const b2 = new THREE.Mesh(bladeGeo, bronzeMat);
    b2.position.set(0.08, 0.26, -0.035);
    b2.rotation.y = Math.PI;
    b2.rotation.z = -0.3;
    canopyGroup.add(b2);
    pickTargets.push(b2);

    // Machined pivot bolt + knurled tension nut
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 24), goldMat.clone());
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(0, 0.22, 0);
    canopyGroup.add(bolt);
    fruitMeshes.push(bolt);
  } else if (id === 'vacuum-seed') {
    // Precision Gimbaled Optical ANU Quantum Chamber
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), goldMat.clone());
    core.position.y = 0.28;
    canopyGroup.add(core);
    fruitMeshes.push(core);
    pickTargets.push(core);

    const glassShell = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.64, 3),
      new THREE.MeshPhysicalMaterial({
        color: 0xd9f2e4,
        roughness: 0.08,
        metalness: 0.05,
        transmission: 0.72,
        transparent: true,
        opacity: 0.42,
        clearcoat: 1.0
      })
    );
    glassShell.position.y = 0.28;
    canopyGroup.add(glassShell);

    const ringSpecs = [
      { r: 0.84, tube: 0.035, rx: 0.35, ry: 0.2, mat: goldMat.clone() },
      { r: 0.98, tube: 0.032, rx: 1.2, ry: -0.45, mat: steelMat },
      { r: 1.12, tube: 0.04, rx: -0.55, ry: 0.85, mat: gunmetalMat }
    ];
    for (const rs of ringSpecs) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rs.r, rs.tube, 16, 72), rs.mat);
      ring.position.y = 0.28;
      ring.rotation.set(rs.rx, rs.ry, 0);
      canopyGroup.add(ring);
      pickTargets.push(ring);
      if (rs.mat instanceof THREE.MeshStandardMaterial) rootMeshes.push(ring);
    }
  } else {
    // Engraved Minted GROVIA Cryptographic Medallion
    const coinBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 0.88, 0.16, 72),
      [
        new THREE.MeshStandardMaterial({ color: 0xe3b34c, bumpMap: knurlTex, bumpScale: 0.035, roughness: 0.24, metalness: 0.92 }),
        new THREE.MeshStandardMaterial({ map: coinTex.map, bumpMap: coinTex.bumpMap, bumpScale: 0.045, roughness: 0.26, metalness: 0.88 }),
        new THREE.MeshStandardMaterial({ map: coinTex.map, bumpMap: coinTex.bumpMap, bumpScale: 0.045, roughness: 0.26, metalness: 0.88 })
      ]
    );
    coinBody.rotation.x = Math.PI / 2;
    coinBody.position.y = 0.24;
    canopyGroup.add(coinBody);
    pickTargets.push(coinBody);

    const outerBezel = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.055, 18, 72), gunmetalMat);
    outerBezel.position.y = 0.24;
    canopyGroup.add(outerBezel);
    const goldLip = new THREE.Mesh(new THREE.TorusGeometry(0.89, 0.022, 14, 72), goldMat.clone());
    goldLip.position.set(0, 0.24, 0.075);
    canopyGroup.add(goldLip);
    fruitMeshes.push(goldLip);
  }

  return {
    group,
    canopyGroup,
    fruitMeshes,
    rootMeshes,
    emberMesh,
    pickTargets,
    foliageAnchors,
    anchors: {
      fruit: new THREE.Vector3(0.98, 0.42, 0.22),
      roots: new THREE.Vector3(0.84, -0.96, 0.36),
      burn: new THREE.Vector3(-0.34, 1.28, 0.18)
    }
  };
}

export class HeroGroveScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pivot: THREE.Group;
  private specimenWrap: THREE.Group;
  private canopyGroup: THREE.Group | null = null;
  private currentCloud: SampledCloud | null = null;
  private pickTargets: THREE.Object3D[] = [];
  private fruitMeshes: THREE.Mesh[] = [];
  private rootMeshes: THREE.Mesh[] = [];
  private emberMesh: THREE.Mesh | null = null;
  private anchors = {
    fruit: new THREE.Vector3(0.98, 0.42, 0.22),
    roots: new THREE.Vector3(0.84, -0.96, 0.36),
    burn: new THREE.Vector3(-0.34, 1.28, 0.18)
  };

  // Interactive Atmospheric Layers (God Rays, Mist, Depth Spores, Falling Petals)
  private pollenField: THREE.Points | null = null;
  private sunShaft: THREE.Mesh | null = null;
  private mistMesh: THREE.Mesh | null = null;
  private fallingPetals: THREE.InstancedMesh | null = null;
  private petalData: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    rz: number;
    srx: number;
    sry: number;
    scale: number;
    phase: number;
  }[] = [];
  private petalDummy = new THREE.Object3D();

  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2(9, 9);
  private pointerParallax = new THREE.Vector2(0, 0);
  private smoothedParallax = new THREE.Vector2(0, 0);
  private brushWorld = new THREE.Vector3(99, 99, 99);
  private brushSmoothed = new THREE.Vector3(99, 99, 99);
  private brushActive = false;
  private exposure = 0;
  private hoveredPinKey: 'fruit' | 'roots' | 'burn' | null = null;

  private yaw = -0.22;
  private targetYaw = -0.22;
  private pitch = 0.06;
  private targetPitch = 0.06;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;

  private specimenIndex = 0;
  private paused = false;
  private reducedMotion = false;
  private visible = true;
  private elapsed = 0;
  private data: HeroDataBinding = { reserveUsd: 42850, escrowEth: 3.84, burnedPct: 6.42, roundProgress: 0.64 };
  private pinElements: { fruit?: HTMLElement | null; roots?: HTMLElement | null; burn?: HTMLElement | null } = {};
  private backdropEl: HTMLElement | null = null;
  private observer: IntersectionObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, reducedMotion: boolean) {
    this.container = container;
    this.reducedMotion = reducedMotion;
    this.backdropEl = document.querySelector<HTMLElement>('.hero-backdrop');

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 45);
    this.camera.position.set(-0.22, 0.28, 9.35);
    this.camera.lookAt(0.14, 0.10, 0);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.14;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.container.appendChild(this.renderer.domElement);

      // Attach calibrated studio PMREM environment for real metallic/botanical specular response
      this.scene.environment = getStudioEnvironment(this.renderer);
    } catch {
      this.renderer = null;
    }

    // Photorealistic Dawn Volumetric Lighting
    const sunKey = new THREE.DirectionalLight(0xffe7ba, 2.85);
    sunKey.position.set(-4.8, 6.2, 4.2);
    this.scene.add(sunKey);

    const blossomRim = new THREE.DirectionalLight(0x88e6b0, 1.55);
    blossomRim.position.set(4.5, 2.6, -3.5);
    this.scene.add(blossomRim);

    const fill = new THREE.HemisphereLight(0xe5f0e2, 0x101c13, 1.05);
    this.scene.add(fill);

    const fruitWarmBounce = new THREE.PointLight(0xffd27a, 1.6, 8, 1.5);
    fruitWarmBounce.position.set(1.2, 0.6, 2.8);
    this.scene.add(fruitWarmBounce);

    this.pivot = new THREE.Group();
    this.pivot.position.set(0.48, -0.14, 0);
    this.pivot.scale.setScalar(0.88);
    this.scene.add(this.pivot);

    this.specimenWrap = new THREE.Group();
    this.pivot.add(this.specimenWrap);

    this.buildVolumetricDawnShaft();
    this.buildDriftingValleyMist();
    this.buildDepthPollenMotes();
    this.buildFallingPetals();
    this.loadSpecimen(0);
    this.bindEvents();
    this.resize();

    this.observer = new IntersectionObserver(
      (entries) => {
        this.visible = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: '120px 0px' }
    );
    this.observer.observe(this.container);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);

    this.renderOnce();
  }

  public setPinElements(pins: { fruit?: HTMLElement | null; roots?: HTMLElement | null; burn?: HTMLElement | null }) {
    this.pinElements = pins;
    const bindPinHover = (el: HTMLElement | null | undefined, key: 'fruit' | 'roots' | 'burn') => {
      if (!el) return;
      el.addEventListener('pointerenter', () => {
        this.hoveredPinKey = key;
      });
      el.addEventListener('pointerleave', () => {
        if (this.hoveredPinKey === key) this.hoveredPinKey = null;
      });
      el.addEventListener('focus', () => {
        this.hoveredPinKey = key;
      });
      el.addEventListener('blur', () => {
        if (this.hoveredPinKey === key) this.hoveredPinKey = null;
      });
    };
    bindPinHover(pins.fruit, 'fruit');
    bindPinHover(pins.roots, 'roots');
    bindPinHover(pins.burn, 'burn');
    this.updatePins();
  }

  public setDataBinding(data: Partial<HeroDataBinding>) {
    this.data = { ...this.data, ...data };
    const fruitGlow = THREE.MathUtils.clamp(0.24 + this.data.reserveUsd / 85000, 0.26, 0.96);
    for (const fm of this.fruitMeshes) {
      const m = fm.material as THREE.MeshStandardMaterial;
      if (m && 'emissiveIntensity' in m) m.emissiveIntensity = fruitGlow;
    }
    const rootGlow = THREE.MathUtils.clamp(0.35 + this.data.escrowEth * 0.16, 0.35, 1.15);
    for (const rm of this.rootMeshes) {
      const m = rm.material as THREE.MeshStandardMaterial;
      if (m && 'emissiveIntensity' in m) m.emissiveIntensity = rootGlow;
    }
    if (this.emberMesh) {
      const em = this.emberMesh.material as THREE.MeshStandardMaterial;
      em.emissiveIntensity = THREE.MathUtils.clamp(0.4 + this.data.burnedPct * 0.08, 0.4, 1.2);
    }
  }

  public setPaused(p: boolean) {
    this.paused = p;
  }

  public getSpecimenIndex() {
    return this.specimenIndex;
  }

  public cycleSpecimen(dir: number): SpecimenInfo {
    const next = (this.specimenIndex + dir + HERO_SPECIMENS.length) % HERO_SPECIMENS.length;
    this.loadSpecimen(next);
    this.renderOnce();
    return HERO_SPECIMENS[next];
  }

  public triggerKeyboardDissolvePreview() {
    if (this.reducedMotion) return;
    this.brushWorld.set(0.18, 0.46, 0.24);
    this.brushSmoothed.copy(this.brushWorld);
    this.brushActive = true;
    this.exposure = 1.0;
    window.setTimeout(() => {
      this.brushActive = false;
    }, 1400);
  }

  private buildVolumetricDawnShaft() {
    const geo = new THREE.PlaneGeometry(8.8, 8.2);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uCursor: { value: new THREE.Vector2(0, 0) }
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
        uniform vec2 uCursor;
        void main() {
          float shift = uCursor.x * 0.065 + sin(uTime * 0.35) * 0.02;
          float diag = vUv.x * 0.66 + vUv.y * 0.75 + shift;
          float beam1 = exp(-pow((diag - 0.84) * 5.6, 2.0));
          float beam2 = exp(-pow((diag - 0.64) * 8.2, 2.0)) * 0.62;
          float beam3 = exp(-pow((diag - 1.04) * 9.0, 2.0)) * 0.46;
          float beam4 = exp(-pow((diag - 0.48) * 11.0, 2.0)) * 0.32;
          float fadeY = smoothstep(0.02, 0.38, vUv.y) * smoothstep(1.0, 0.62, vUv.y);
          float fadeX = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.72, vUv.x);
          float breathe = 0.85 + 0.15 * sin(uTime * 0.55 + diag * 9.0);
          float alpha = (beam1 + beam2 + beam3 + beam4) * fadeY * fadeX * breathe * 0.22;
          vec3 col = mix(vec3(0.56, 0.88, 0.70), vec3(1.0, 0.88, 0.56), vUv.y);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    this.sunShaft = new THREE.Mesh(geo, mat);
    this.sunShaft.position.set(-0.75, 0.85, -2.1);
    this.scene.add(this.sunShaft);
  }

  private buildDriftingValleyMist() {
    const geo = new THREE.PlaneGeometry(11.5, 4.4);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uCursor: { value: new THREE.Vector2(0, 0) }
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
        uniform vec2 uCursor;
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 p) {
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
            v += a * noise(p);
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }
        void main() {
          vec2 uv = vUv;
          float n1 = fbm(vec2(uv.x * 3.4 - uTime * 0.055 + uCursor.x * 0.14, uv.y * 2.2));
          float n2 = fbm(vec2(uv.x * 5.8 + uTime * 0.032, uv.y * 3.6 - uTime * 0.02));
          float wisp = smoothstep(0.32, 0.85, n1 * 0.65 + n2 * 0.45);
          float vert = smoothstep(0.0, 0.42, uv.y) * smoothstep(1.0, 0.25, uv.y);
          float edge = smoothstep(0.0, 0.18, uv.x) * smoothstep(1.0, 0.82, uv.x);
          vec3 col = mix(vec3(0.34, 0.50, 0.42), vec3(0.82, 0.84, 0.72), n2);
          gl_FragColor = vec4(col, wisp * vert * edge * 0.22);
        }
      `
    });
    this.mistMesh = new THREE.Mesh(geo, mat);
    this.mistMesh.position.set(0, -0.95, -1.85);
    this.scene.add(this.mistMesh);
  }

  /**
   * Optical depth windblown spores & golden pollen motes (render-depth-snow technique)
   */
  private buildDepthPollenMotes() {
    const isMobile = window.innerWidth <= 680;
    const count = isMobile ? 180 : 420;
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 10.2;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 6.2;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 5.2;
      seed[i * 3] = Math.random();
      seed[i * 3 + 1] = 0.4 + Math.random() * 1.1;
      seed[i * 3 + 2] = Math.random() * 6.2831;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uCursor: { value: new THREE.Vector2(0, 0) },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
      },
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime;
        uniform vec2 uCursor;
        uniform float uPixelRatio;
        varying float vAlpha;
        varying float vWarm;
        void main() {
          vec3 p = position;
          p.x = mod(p.x + uTime * 0.16 * aSeed.y + uCursor.x * 0.35 + 5.1, 10.2) - 5.1;
          p.y = mod(p.y + sin(uTime * 0.55 + aSeed.z) * 0.28 + uTime * 0.045 + uCursor.y * 0.22 + 3.1, 6.2) - 3.1;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float focusDist = abs(-mv.z - 6.0);
          float bokeh = clamp(1.0 + focusDist * 0.55, 1.0, 3.4);
          gl_PointSize = mix(1.6, 4.2, aSeed.x) * bokeh * uPixelRatio;
          vAlpha = clamp((0.52 / bokeh) * (0.6 + 0.4 * sin(uTime * 1.5 + aSeed.z)), 0.08, 0.58);
          vWarm = aSeed.x;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        varying float vWarm;
        void main() {
          vec2 c = gl_PointCoord - vec2(0.5);
          float r2 = dot(c, c);
          if (r2 > 0.25) discard;
          float soft = smoothstep(0.25, 0.02, r2);
          vec3 col = mix(vec3(0.74, 0.94, 0.80), vec3(1.0, 0.86, 0.48), vWarm);
          gl_FragColor = vec4(col, vAlpha * soft);
        }
      `
    });
    this.pollenField = new THREE.Points(geo, mat);
    this.scene.add(this.pollenField);
  }

  /**
   * Falling & spiraling blossom petals around the living tree (Saltmere reference signature!)
   */
  private buildFallingPetals() {
    const isMobile = window.innerWidth <= 680;
    const count = isMobile ? 36 : 84;
    const geo = buildCuppedCardGeometry(0.082, 0.11, 0.22);
    const mat = new THREE.MeshStandardMaterial({
      map: getSinglePetalTexture(),
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.42,
      metalness: 0.05,
      emissive: 0x3a2a0a,
      emissiveIntensity: 0.24
    });

    this.fallingPetals = new THREE.InstancedMesh(geo, mat, count);
    this.petalData = [];
    const rand = makeRng(80802);

    for (let i = 0; i < count; i++) {
      this.petalData.push({
        x: (rand() - 0.5) * 4.4,
        y: -1.4 + rand() * 3.8,
        z: (rand() - 0.5) * 2.8,
        vx: 0.08 + rand() * 0.14,
        vy: -(0.14 + rand() * 0.18),
        vz: (rand() - 0.5) * 0.06,
        rx: rand() * Math.PI * 2,
        ry: rand() * Math.PI * 2,
        rz: rand() * Math.PI * 2,
        srx: (rand() - 0.5) * 1.6,
        sry: (rand() - 0.5) * 1.8,
        scale: 0.65 + rand() * 0.72,
        phase: rand() * Math.PI * 2
      });
    }
    this.updateFallingPetals(0);
    this.scene.add(this.fallingPetals);
  }

  private updateFallingPetals(dt: number) {
    if (!this.fallingPetals) return;
    for (let i = 0; i < this.petalData.length; i++) {
      const p = this.petalData[i];
      if (dt > 0 && !this.reducedMotion) {
        p.x += (p.vx + Math.sin(this.elapsed * 0.9 + p.phase) * 0.14 + this.smoothedParallax.x * 0.22) * dt;
        p.y += p.vy * dt;
        p.z += (p.vz + Math.cos(this.elapsed * 0.7 + p.phase) * 0.08) * dt;
        p.rx += p.srx * dt;
        p.ry += p.sry * dt;

        if (p.y < -1.65) {
          p.y = 2.05 + (i % 7) * 0.12;
          p.x = -1.6 + ((i * 0.73) % 3.2);
        }
        if (p.x > 2.6) p.x = -2.4;
      }
      this.petalDummy.position.set(p.x + 0.18, p.y, p.z);
      this.petalDummy.rotation.set(p.rx, p.ry, p.rz);
      this.petalDummy.scale.setScalar(p.scale);
      this.petalDummy.updateMatrix();
      this.fallingPetals.setMatrixAt(i, this.petalDummy.matrix);
    }
    this.fallingPetals.instanceMatrix.needsUpdate = true;
  }

  private loadSpecimen(index: number) {
    this.specimenIndex = index;
    while (this.specimenWrap.children.length > 0) {
      const child = this.specimenWrap.children[0];
      this.specimenWrap.remove(child);
      child.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
          o.geometry.dispose();
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material.dispose();
        }
      });
    }

    const isMobile = window.innerWidth <= 680;
    const spec = HERO_SPECIMENS[index] ?? HERO_SPECIMENS[0];
    const built = buildSpecimenMesh(spec.id, isMobile);
    this.specimenWrap.add(built.group);
    this.canopyGroup = built.canopyGroup;
    this.fruitMeshes = built.fruitMeshes;
    this.rootMeshes = built.rootMeshes;
    this.emberMesh = built.emberMesh;
    this.pickTargets = built.pickTargets;
    this.anchors = built.anchors;

    const sampleCount = isMobile ? 12000 : 26000;
    this.currentCloud = sampleGroupSurface(built.group, sampleCount, built.foliageAnchors);
    this.specimenWrap.add(this.currentCloud.points);

    this.setDataBinding(this.data);
    this.updatePins();
  }

  private bindEvents() {
    const heroEl = this.container.closest('.hero') as HTMLElement | null;
    const trackRoot = heroEl || this.container;

    trackRoot.addEventListener('pointermove', (e: PointerEvent) => {
      if (this.reducedMotion) return;
      const rect = this.container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.pointerParallax.set(THREE.MathUtils.clamp(nx, -1, 1), THREE.MathUtils.clamp(ny, -1, 1));
      this.pointerNdc.set(nx, ny);

      if (this.dragging) {
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.targetYaw += dx * 0.0085;
        this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dy * 0.0048, -0.35, 0.45);
      }

      if (e.pointerType !== 'touch') {
        this.updateRaycast();
      }
    });

    this.container.addEventListener('pointerdown', (e: PointerEvent) => {
      if (e.pointerType === 'touch' && window.innerWidth <= 680) return;
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.container.setPointerCapture(e.pointerId);
    });

    const release = () => {
      this.dragging = false;
    };
    this.container.addEventListener('pointerup', release);
    this.container.addEventListener('pointercancel', release);

    trackRoot.addEventListener('pointerleave', () => {
      this.dragging = false;
      this.brushActive = false;
      this.pointerNdc.set(9, 9);
      this.pointerParallax.set(0, 0);
    });
  }

  private updateRaycast() {
    if (!this.pickTargets.length) return;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickTargets, false);
    if (hits.length > 0) {
      const localPt = this.specimenWrap.worldToLocal(hits[0].point.clone());
      this.brushWorld.copy(localPt);
      this.brushActive = true;
    } else {
      this.brushActive = false;
    }
  }

  private updatePins() {
    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0 || window.innerWidth <= 680) return;

    this.pivot.updateMatrixWorld(true);
    const projectPin = (el: HTMLElement | null | undefined, localPos: THREE.Vector3) => {
      if (!el) return;
      const worldPos = localPos.clone().applyMatrix4(this.specimenWrap.matrixWorld);
      const eyePoint = worldPos.clone().applyMatrix4(this.camera.matrixWorldInverse);
      const ndc = worldPos.clone().project(this.camera);
      const inView = eyePoint.z < 0 && Math.abs(ndc.x) <= 0.96 && Math.abs(ndc.y) <= 0.92;
      if (!inView) {
        el.style.opacity = '0';
        return;
      }
      const x = (ndc.x * 0.5 + 0.5) * rect.width;
      const y = (0.5 - ndc.y * 0.5) * rect.height;
      el.style.opacity = '1';
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    };

    projectPin(this.pinElements.fruit, this.anchors.fruit);
    projectPin(this.pinElements.roots, this.anchors.roots);
    projectPin(this.pinElements.burn, this.anchors.burn);
  }

  public resize() {
    if (!this.renderer) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(280, Math.round(rect.width));
    const h = Math.max(240, Math.round(rect.height));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const isMobile = window.innerWidth <= 680;
    const wideBoost = isMobile ? 0 : Math.max(0, w / h - 1.6) * 1.45;
    this.camera.position.set(isMobile ? 0 : -0.22, isMobile ? 0.22 : 0.28, isMobile ? 8.5 : 9.35 + wideBoost);
    this.camera.lookAt(isMobile ? 0 : 0.14, isMobile ? 0.08 : 0.10, 0);
    this.camera.updateProjectionMatrix();
    this.pivot.position.set(isMobile ? 0 : 0.48, isMobile ? -0.16 : -0.08, 0);
    this.pivot.scale.setScalar(isMobile ? 0.90 : 0.87);
    this.renderOnce();
    this.updatePins();
  }

  public tick(dt: number) {
    if (!this.renderer || !this.visible || this.paused) return;
    this.elapsed += dt;

    if (!this.reducedMotion) {
      const pDamp = 1 - Math.exp(-5.2 * dt);
      this.smoothedParallax.lerp(this.pointerParallax, pDamp);

      // Layered background forest plate parallax answering cursor smoothly
      if (this.backdropEl && window.innerWidth > 680) {
        const bx = (-this.smoothedParallax.x * 16).toFixed(2);
        const by = (this.smoothedParallax.y * 10).toFixed(2);
        this.backdropEl.style.transform = `translate3d(${bx}px, ${by}px, 0) scale(1.06)`;
      }

      // Subtle interactive camera parallax breathing (centered clear of nav, headline, and bottom rule!)
      if (window.innerWidth > 680) {
        this.camera.position.x = -0.22 + this.smoothedParallax.x * 0.20;
        this.camera.position.y = 0.28 + this.smoothedParallax.y * 0.12;
        this.camera.lookAt(0.14, 0.10, 0);
      }

      // Gentle turntable drift + reactive pin hover focus
      if (!this.dragging) {
        const pinOffset =
          this.hoveredPinKey === 'fruit' ? -0.18 : this.hoveredPinKey === 'roots' ? 0.2 : this.hoveredPinKey === 'burn' ? 0.12 : 0;
        this.targetYaw += 0.045 * dt;
        const desiredYaw = this.targetYaw + pinOffset * 0.02 + this.smoothedParallax.x * 0.015;
        this.yaw += (desiredYaw - this.yaw) * (1 - Math.exp(-5.5 * dt));
      } else {
        this.yaw += (this.targetYaw - this.yaw) * (1 - Math.exp(-8 * dt));
      }

      this.pitch += (this.targetPitch - this.smoothedParallax.y * 0.05 - this.pitch) * (1 - Math.exp(-6 * dt));
      this.pivot.rotation.set(this.pitch, this.yaw, 0);

      // Natural botanical wind sway on the flowering canopy
      if (this.canopyGroup) {
        this.canopyGroup.rotation.z = Math.sin(this.elapsed * 0.95) * 0.018 + this.smoothedParallax.x * 0.016;
        this.canopyGroup.rotation.x = Math.cos(this.elapsed * 0.72) * 0.012;
      }

      // Highlight fruit/roots/burn subtly when corresponding inspect pin is hovered
      const pinBoost = this.hoveredPinKey ? 0.45 : 0;
      if (this.hoveredPinKey === 'fruit') {
        for (const fm of this.fruitMeshes) {
          const m = fm.material as THREE.MeshStandardMaterial;
          m.emissiveIntensity = 0.95 + Math.sin(this.elapsed * 5) * 0.18;
        }
      } else if (this.hoveredPinKey === 'roots') {
        for (const rm of this.rootMeshes) {
          const m = rm.material as THREE.MeshStandardMaterial;
          m.emissiveIntensity = 1.2 + Math.sin(this.elapsed * 5) * 0.2;
        }
      } else if (this.hoveredPinKey === 'burn' && this.emberMesh) {
        const em = this.emberMesh.material as THREE.MeshStandardMaterial;
        em.emissiveIntensity = 1.35 + Math.sin(this.elapsed * 6) * 0.22;
      } else if (pinBoost === 0) {
        // Gentle idle breathe on ember
        if (this.emberMesh) {
          const em = this.emberMesh.material as THREE.MeshStandardMaterial;
          em.emissiveIntensity = 0.65 + Math.sin(this.elapsed * 2.1) * 0.16;
        }
      }

      // Update hover particle dissolve brush (16/s movement, 7.8/s up, 3.6/s down)
      if (this.pointerNdc.x <= 1.1) this.updateRaycast();
      const brushDamp = 1 - Math.exp(-16 * dt);
      if (this.brushActive) {
        this.brushSmoothed.lerp(this.brushWorld, brushDamp);
        this.exposure += (1 - this.exposure) * (1 - Math.exp(-7.8 * dt));
      } else {
        this.exposure += (0 - this.exposure) * (1 - Math.exp(-3.6 * dt));
      }

      if (this.currentCloud) {
        this.currentCloud.uniforms.uBrush.value.copy(this.brushSmoothed);
        this.currentCloud.uniforms.uExposure.value = this.exposure;
        this.currentCloud.uniforms.uTime.value = this.elapsed;
      }

      if (this.sunShaft) {
        const sm = this.sunShaft.material as THREE.ShaderMaterial;
        sm.uniforms.uTime.value = this.elapsed;
        sm.uniforms.uCursor.value.copy(this.smoothedParallax);
      }
      if (this.mistMesh) {
        const mm = this.mistMesh.material as THREE.ShaderMaterial;
        mm.uniforms.uTime.value = this.elapsed;
        mm.uniforms.uCursor.value.copy(this.smoothedParallax);
      }
      if (this.pollenField) {
        const pm = this.pollenField.material as THREE.ShaderMaterial;
        pm.uniforms.uTime.value = this.elapsed;
        pm.uniforms.uCursor.value.copy(this.smoothedParallax);
      }
      this.updateFallingPetals(dt);
    }

    this.renderOnce();
    this.updatePins();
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
