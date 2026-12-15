import * as THREE from 'three';
import { ObjectAnimator, SharedObjectRenderer } from './sharedRenderer';
import {
  createInstrumentDialTexture,
  getBarkTextures,
  getBlossomTexture,
  getBotanicalLeafTexture,
  getBrushedMetalTexture,
  getCoinReliefTextures,
  getKnurlBumpTexture
} from './studioMaterials';

/**
 * Saltmere-Class Studio Precision Instruments & Botanical Specimens
 * Skills: 3d-feature-objects, light-photorealistic-threejs-sets
 * Polish Pass 3 Complete Sweep:
 * - ZERO primitive faceted balls, brown octahedrons, or flat gauges anywhere on site
 * - Every Band 2 pillar, Band 3 keeper instrument, Band 5 receipt seal, Band 6 charter branch, and Band 8 chronometer
 *   uses multi-part machined metalwork, fasteners, optical lenses, and articulated live idle + hover animations!
 */
function makeInstrumentMaterials() {
  const brushed = getBrushedMetalTexture();
  const knurl = getKnurlBumpTexture();
  const bark = getBarkTextures();

  return {
    brass: new THREE.MeshStandardMaterial({
      color: 0xe6bb5a,
      bumpMap: brushed,
      bumpScale: 0.012,
      roughness: 0.24,
      metalness: 0.92
    }),
    antiqueBrass: new THREE.MeshStandardMaterial({
      color: 0x9c793a,
      bumpMap: brushed,
      bumpScale: 0.016,
      roughness: 0.34,
      metalness: 0.86
    }),
    copper: new THREE.MeshStandardMaterial({
      color: 0xc27747,
      bumpMap: brushed,
      bumpScale: 0.014,
      roughness: 0.28,
      metalness: 0.9
    }),
    knurledSteel: new THREE.MeshStandardMaterial({
      color: 0x262e32,
      bumpMap: knurl,
      bumpScale: 0.032,
      roughness: 0.32,
      metalness: 0.88
    }),
    polishedSteel: new THREE.MeshStandardMaterial({
      color: 0xcfdad5,
      bumpMap: brushed,
      bumpScale: 0.01,
      roughness: 0.2,
      metalness: 0.94
    }),
    gunmetal: new THREE.MeshStandardMaterial({
      color: 0x1a2124,
      bumpMap: brushed,
      bumpScale: 0.014,
      roughness: 0.34,
      metalness: 0.84
    }),
    darkChar: new THREE.MeshStandardMaterial({
      color: 0x171412,
      bumpMap: knurl,
      bumpScale: 0.045,
      roughness: 0.88,
      metalness: 0.14
    }),
    bluedSteel: new THREE.MeshStandardMaterial({
      color: 0x3b648f,
      roughness: 0.18,
      metalness: 0.92
    }),
    emeraldCore: new THREE.MeshStandardMaterial({
      color: 0x45c882,
      roughness: 0.18,
      metalness: 0.32,
      emissive: 0x165e36,
      emissiveIntensity: 0.78
    }),
    emberCore: new THREE.MeshStandardMaterial({
      color: 0xf07838,
      roughness: 0.32,
      metalness: 0.18,
      emissive: 0xd94612,
      emissiveIntensity: 1.15
    }),
    laserCore: new THREE.MeshBasicMaterial({
      color: 0x8df5ba,
      transparent: true,
      opacity: 0.88
    }),
    quartzPrism: new THREE.MeshPhysicalMaterial({
      color: 0xdcf5ec,
      roughness: 0.05,
      metalness: 0.08,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 2.5
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xf4faf7,
      roughness: 0.04,
      metalness: 0.08,
      transparent: true,
      opacity: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 2.2,
      depthWrite: false
    }),
    bark: new THREE.MeshStandardMaterial({
      color: 0x8c6f58,
      map: bark.map,
      bumpMap: bark.bumpMap,
      bumpScale: 0.085,
      roughnessMap: bark.roughnessMap,
      roughness: 0.9,
      metalness: 0.04
    })
  };
}

/**
 * Reusable Saltmere-class pressure/telemetry dial housing
 * Exposes needleGroup & optional secondNeedleGroup on userData for live idle/hover articulation!
 */
function buildPrecisionDialInstrument(
  m: ReturnType<typeof makeInstrumentMaterials>,
  opts: {
    radius: number;
    depth: number;
    dialTex: THREE.CanvasTexture;
    needleAngleRad: number;
    secondNeedleAngleRad?: number;
    withPipeStem?: boolean;
    withCrownBail?: boolean;
    withBezelScrews?: boolean;
    brassCase?: boolean;
  }
): THREE.Group {
  const g = new THREE.Group();
  const r = opts.radius;
  const d = opts.depth;

  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(r, r * 0.98, d, 64, 1, true),
    opts.brassCase ? m.antiqueBrass : m.knurledSteel
  );
  barrel.rotation.x = Math.PI / 2;
  g.add(barrel);

  const innerWall = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 0.9, r * 0.9, d * 0.26, 64, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x101613, roughness: 0.55, metalness: 0.7, side: THREE.BackSide })
  );
  innerWall.rotation.x = Math.PI / 2;
  innerWall.position.z = d * 0.39;
  g.add(innerWall);

  const backCap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.98, r * 0.98, 0.04, 48), m.gunmetal);
  backCap.rotation.x = Math.PI / 2;
  backCap.position.z = -d * 0.48;
  g.add(backCap);

  const outerBezel = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, r * 0.075, 20, 64), m.polishedSteel);
  outerBezel.position.z = d * 0.48;
  g.add(outerBezel);

  const innerBrassLip = new THREE.Mesh(new THREE.TorusGeometry(r * 0.9, r * 0.032, 16, 64), m.brass);
  innerBrassLip.position.z = d * 0.51;
  g.add(innerBrassLip);

  if (opts.withBezelScrews) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.04, r * 0.04, 0.04, 12), m.brass);
      screw.rotation.x = Math.PI / 2;
      screw.position.set(Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97, d * 0.53);
      g.add(screw);
    }
  }

  const dialFace = new THREE.Mesh(
    new THREE.CircleGeometry(r * 0.895, 64),
    new THREE.MeshStandardMaterial({
      map: opts.dialTex,
      roughness: 0.44,
      metalness: 0.06,
      emissiveMap: opts.dialTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.28
    })
  );
  dialFace.position.z = d * 0.38;
  g.add(dialFace);

  // Secondary reference/seconds needle if requested
  if (opts.secondNeedleAngleRad !== undefined) {
    const secGroup = new THREE.Group();
    secGroup.position.z = d * 0.425;
    secGroup.rotation.z = opts.secondNeedleAngleRad;
    const secBlade = new THREE.Mesh(new THREE.BoxGeometry(r * 0.022, r * 0.68, 0.012), m.brass);
    secBlade.position.y = r * 0.22;
    secGroup.add(secBlade);
    g.add(secGroup);
    g.userData.secondNeedle = secGroup;
  }

  const needleGroup = new THREE.Group();
  needleGroup.position.z = d * 0.445;
  needleGroup.rotation.z = opts.needleAngleRad;

  const needleBlade = new THREE.Mesh(new THREE.ConeGeometry(r * 0.048, r * 0.72, 4), m.bluedSteel);
  needleBlade.position.y = r * 0.28;
  needleBlade.scale.set(1, 1, 0.35);
  needleGroup.add(needleBlade);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(r * 0.036, r * 0.24, 4), m.polishedSteel);
  tail.position.y = -r * 0.1;
  tail.rotation.z = Math.PI;
  tail.scale.set(1, 1, 0.35);
  needleGroup.add(tail);

  const capNut = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.1, r * 0.12, 0.06, 24), m.brass);
  capNut.rotation.x = Math.PI / 2;
  needleGroup.add(capNut);
  g.add(needleGroup);
  g.userData.needle = needleGroup;

  const lensGeo = new THREE.SphereGeometry(r * 0.9, 48, 20, 0, Math.PI * 2, 0, Math.PI * 0.22);
  lensGeo.rotateX(Math.PI / 2);
  const lens = new THREE.Mesh(lensGeo, m.glass);
  lens.position.z = d * 0.48 - r * 0.9 * Math.cos(Math.PI * 0.22);
  g.add(lens);

  if (opts.withPipeStem) {
    const stemGroup = new THREE.Group();
    stemGroup.position.y = -r - 0.14;
    const hexNut = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.16, 6), m.brass);
    hexNut.position.y = 0.08;
    stemGroup.add(hexNut);
    const thread = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.14, r * 0.135, 0.22, 24), m.antiqueBrass);
    thread.position.y = -0.1;
    stemGroup.add(thread);
    for (let t = 0; t < 4; t++) {
      const groove = new THREE.Mesh(new THREE.TorusGeometry(r * 0.142, 0.012, 8, 24), m.brass);
      groove.rotation.x = Math.PI / 2;
      groove.position.y = -0.04 - t * 0.045;
      stemGroup.add(groove);
    }
    g.add(stemGroup);
  }

  if (opts.withCrownBail) {
    const crownGroup = new THREE.Group();
    crownGroup.position.y = r + 0.1;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.12, r * 0.15, 0.12, 20), m.antiqueBrass);
    crownGroup.add(neck);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.18, r * 0.18, 0.11, 28), m.brass);
    crown.position.y = 0.1;
    crownGroup.add(crown);
    const bail = new THREE.Mesh(new THREE.TorusGeometry(r * 0.18, 0.025, 12, 32), m.polishedSteel);
    bail.position.y = 0.26;
    crownGroup.add(bail);
    g.add(crownGroup);
  }

  return g;
}

/**
 * Helper: Build a tapered organic gnarled branch mesh along a CatmullRomCurve3 (zero uniform pipe tubes!)
 */
function buildTaperedBranchMesh(
  curve: THREE.CatmullRomCurve3,
  rStart: number,
  rEnd: number,
  tubularSegs: number,
  radialSegs: number,
  mat: THREE.Material
): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const baseR = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 0.78));

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const gnarl = 1 + 0.11 * Math.sin(theta * 3 + t * 11) + 0.06 * Math.cos(t * 23);
      const rad = baseR * gnarl;
      const vx = pt.x + rad * (Math.cos(theta) * N.x + Math.sin(theta) * B.x);
      const vy = pt.y + rad * (Math.cos(theta) * N.y + Math.sin(theta) * B.y);
      const vz = pt.z + rad * (Math.cos(theta) * N.z + Math.sin(theta) * B.z);
      positions.push(vx, vy, vz);
      uvs.push(u, t * 3);
    }
  }

  const row = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      const c = (i + 1) * row + (j + 1);
      const d = i * row + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

/**
 * Helper: Build a detailed perforated pyrometric furnace crucible core (replaces any primitive orange ball!)
 */
function buildPyrometricCrucibleCore(m: ReturnType<typeof makeInstrumentMaterials>, scale = 1): {
  group: THREE.Group;
  emberMat: THREE.MeshStandardMaterial;
  sparks: THREE.Mesh[];
} {
  const grp = new THREE.Group();
  grp.scale.setScalar(scale);

  // Dark forged iron grate basket rings + vertical ribs
  for (let r = -2; r <= 2; r++) {
    const rad = 0.36 - Math.abs(r) * 0.038;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.022, 10, 28), m.knurledSteel);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = r * 0.14;
    grp.add(ring);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), m.antiqueBrass);
    rib.position.set(Math.cos(a) * 0.33, 0, Math.sin(a) * 0.33);
    grp.add(rib);
  }

  // Layered glowing molten ember heart wrapped in charred basalt slag shards
  const emberMat = m.emberCore.clone();
  const innerHeart = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.44, 18), emberMat);
  grp.add(innerHeart);

  // Sculpted dark slag plates clinging around the glowing core so hot cracks shine through
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + (i % 2) * 0.22;
    const y = ((i % 3) - 1) * 0.12;
    const shard = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.04), m.darkChar);
    shard.position.set(Math.cos(a) * 0.25, y, Math.sin(a) * 0.25);
    shard.lookAt(0, y, 0);
    shard.rotation.z = (i % 2 ? 1 : -1) * 0.18;
    grp.add(shard);
  }

  // Floating rising thermal micro-sparks inside glass chamber
  const sparks: THREE.Mesh[] = [];
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), sparkMat);
    const a = (i / 8) * Math.PI * 2;
    sp.position.set(Math.cos(a) * 0.18, -0.25 + (i / 8) * 0.55, Math.sin(a) * 0.18);
    sp.userData.baseA = a;
    sp.userData.seed = i * 0.83;
    grp.add(sp);
    sparks.push(sp);
  }

  return { group: grp, emberMat, sparks };
}

export function buildFeatureObject(kind: string): THREE.Group {
  const m = makeInstrumentMaterials();
  const g = new THREE.Group();

  switch (kind) {
    // === BAND 3 (KEEP 100% SALTMERE-CLASS + ADD LIVE ARTICULATED MOTION!) ===
    case 'keeper-graft': {
      const dialTex = createInstrumentDialTexture({
        key: 'keeper-graft-dial',
        theme: 'ivory',
        labels: ['0%', '5%', '10%', '15%', '20%', '25%'],
        topCaption: 'NVDA · SPY RESERVE',
        bottomCaption: 'CAP 25% · BEACON'
      });
      const gauge = buildPrecisionDialInstrument(m, {
        radius: 1.06,
        depth: 0.36,
        dialTex,
        needleAngleRad: -0.92,
        withPipeStem: true,
        withBezelScrews: true
      });
      gauge.position.y = 0.08;
      g.add(gauge);
      const needle = gauge.userData.needle as THREE.Group;
      g.userData.animate = ((_dt, elapsed, hoverMix) => {
        needle.rotation.z = -0.92 + Math.sin(elapsed * 1.15) * 0.14 - hoverMix * 0.34;
      }) as ObjectAnimator;
      break;
    }

    case 'keeper-support': {
      const probe = new THREE.Group();
      probe.rotation.z = -0.52;

      const mainBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 1.05, 36), m.gunmetal);
      mainBody.position.y = 0.12;
      probe.add(mainBody);

      const bandSpecs = [
        { y: 0.44, h: 0.07, mat: m.polishedSteel, r: 0.25 },
        { y: 0.24, h: 0.09, mat: m.brass, r: 0.252 },
        { y: 0.02, h: 0.05, mat: m.polishedSteel, r: 0.242 },
        { y: -0.18, h: 0.06, mat: m.antiqueBrass, r: 0.236 },
        { y: -0.36, h: 0.09, mat: m.polishedSteel, r: 0.232 }
      ];
      for (const b of bandSpecs) {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(b.r, b.r, b.h, 36), b.mat);
        ring.position.y = b.y;
        probe.add(ring);
      }

      const tipCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.08, 28), m.polishedSteel);
      tipCap.position.y = -0.92;
      probe.add(tipCap);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.54, 10), m.polishedSteel);
        bar.position.set(Math.cos(a) * 0.165, -0.65, Math.sin(a) * 0.165);
        probe.add(bar);
      }

      const sensorGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.42, 24), m.glass);
      sensorGlass.position.y = -0.64;
      probe.add(sensorGlass);
      const coreMat = m.emeraldCore.clone();
      const sensorCore = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.36, 16), coreMat);
      sensorCore.position.y = -0.64;
      probe.add(sensorCore);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 0.22, 24), m.knurledSteel);
      collar.position.y = 0.74;
      probe.add(collar);
      const cableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.84, 0),
        new THREE.Vector3(0.04, 1.12, 0.02),
        new THREE.Vector3(0.32, 1.28, -0.05),
        new THREE.Vector3(0.68, 1.22, -0.1)
      ]);
      probe.add(new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 22, 0.036, 10, false), m.gunmetal));

      g.add(probe);
      g.userData.animate = ((_dt, elapsed, hoverMix) => {
        coreMat.emissiveIntensity = 0.65 + Math.sin(elapsed * 2.4) * 0.28 + hoverMix * 0.55;
        probe.position.y = Math.sin(elapsed * 1.1) * 0.04;
      }) as ObjectAnimator;
      break;
    }

    case 'keeper-trim': {
      const dialTex = createInstrumentDialTexture({
        key: 'keeper-trim-compass',
        theme: 'obsidian',
        labels: ['TRIM', 'E', '8%', 'W'],
        topCaption: 'CANOPY',
        bottomCaption: 'SLIP < 1.5%',
        compass: true
      });
      const compass = buildPrecisionDialInstrument(m, {
        radius: 0.86,
        depth: 0.28,
        dialTex,
        needleAngleRad: -0.58,
        withCrownBail: true,
        brassCase: true
      });
      compass.position.y = -0.08;
      g.add(compass);
      const needle = compass.userData.needle as THREE.Group;
      g.userData.animate = ((_dt, elapsed, hoverMix) => {
        needle.rotation.z = -0.58 + Math.sin(elapsed * 1.45) * 0.22 + Math.sin(elapsed * 3.1) * 0.04 + hoverMix * 0.55;
      }) as ObjectAnimator;
      break;
    }

    case 'keeper-burn': {
      const botFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.78, 0.18, 36), m.gunmetal);
      botFlange.position.y = -0.62;
      g.add(botFlange);
      const topFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.16, 36), m.gunmetal);
      topFlange.position.y = 0.56;
      g.add(topFlange);

      const brassCrown = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.035, 14, 48), m.brass);
      brassCrown.rotation.x = Math.PI / 2;
      brassCrown.position.y = 0.64;
      g.add(brassCrown);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 1.32, 12), m.antiqueBrass);
        rod.position.set(Math.cos(a) * 0.62, -0.02, Math.sin(a) * 0.62);
        g.add(rod);
        const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.07, 6), m.brass);
        nut.position.set(Math.cos(a) * 0.62, 0.68, Math.sin(a) * 0.62);
        g.add(nut);
      }

      const sightGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 1.04, 36), m.glass);
      sightGlass.position.y = -0.03;
      g.add(sightGlass);

      // Sculpted perforated crucible grate & slag-wrapped molten core (no plain orange octahedron!)
      const crucible = buildPyrometricCrucibleCore(m, 1.0);
      crucible.group.position.y = -0.03;
      g.add(crucible.group);

      const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.22, 24), m.knurledSteel);
      vent.position.y = 0.74;
      g.add(vent);
      const ventCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 6), m.brass);
      ventCap.position.y = 0.88;
      g.add(ventCap);

      g.userData.animate = ((_dt, elapsed, hoverMix) => {
        crucible.emberMat.emissiveIntensity = 0.95 + Math.sin(elapsed * 2.8) * 0.3 + hoverMix * 0.5;
        crucible.group.rotation.y = elapsed * 0.22;
        crucible.sparks.forEach((sp) => {
          const s = (elapsed * 0.45 + (sp.userData.seed as number)) % 1;
          const a = (sp.userData.baseA as number) + elapsed * 0.6;
          sp.position.set(Math.cos(a) * (0.16 + s * 0.09), -0.32 + s * 0.68, Math.sin(a) * (0.16 + s * 0.09));
        });
      }) as ObjectAnimator;
      break;
    }

    case 'keeper-drop': {
      const coinTex = getCoinReliefTextures();
      const coinFaceMat = new THREE.MeshStandardMaterial({
        color: 0xf7cf74,
        map: coinTex.map,
        bumpMap: coinTex.bumpMap,
        bumpScale: 0.04,
        roughness: 0.22,
        metalness: 0.92
      });

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.84, 0.2, 40), m.gunmetal);
      base.position.y = -0.68;
      g.add(base);
      const baseTrim = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.035, 14, 48), m.brass);
      baseTrim.rotation.x = Math.PI / 2;
      baseTrim.position.y = -0.58;
      g.add(baseTrim);

      const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.06, 40), m.glass);
      chamber.position.y = -0.04;
      g.add(chamber);

      const coinsStack = new THREE.Group();
      for (let i = 0; i < 5; i++) {
        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.46, 0.46, 0.085, 40),
          [m.brass, coinFaceMat, coinFaceMat]
        );
        disc.position.set((i % 2 === 0 ? 1 : -1) * 0.03, -0.42 + i * 0.19, ((i % 3) - 1) * 0.02);
        disc.rotation.set(0.06 * (i % 2 ? 1 : -1), i * 0.6, 0.04);
        coinsStack.add(disc);
      }
      g.add(coinsStack);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.74, 0.16, 40), m.gunmetal);
      cap.position.y = 0.56;
      g.add(cap);
      const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.14, 24), m.brass);
      finial.position.y = 0.7;
      g.add(finial);

      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1.24, 12), m.polishedSteel);
        rod.position.set(Math.cos(a) * 0.68, -0.05, Math.sin(a) * 0.68);
        g.add(rod);
      }

      g.userData.animate = ((_dt, elapsed, hoverMix) => {
        coinsStack.rotation.y = elapsed * (0.28 + hoverMix * 0.4);
        coinsStack.position.y = Math.sin(elapsed * 1.3) * 0.025;
      }) as ObjectAnimator;
      break;
    }

    case 'keeper-valve': {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.72, 32), m.gunmetal);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.y = -0.34;
      g.add(pipe);

      for (const sx of [-0.82, 0.82]) {
        const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.11, 28), m.polishedSteel);
        flange.rotation.z = Math.PI / 2;
        flange.position.set(sx, -0.34, 0);
        g.add(flange);
        for (let b = 0; b < 6; b++) {
          const a = (b / 6) * Math.PI * 2;
          const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.16, 6), m.brass);
          bolt.rotation.z = Math.PI / 2;
          bolt.position.set(sx, -0.34 + Math.cos(a) * 0.3, Math.sin(a) * 0.3);
          g.add(bolt);
        }
      }

      const bonnet = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.42, 28), m.antiqueBrass);
      bonnet.position.y = -0.02;
      g.add(bonnet);
      const packNut = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 6), m.brass);
      packNut.position.y = 0.24;
      g.add(packNut);
      const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.46, 20), m.polishedSteel);
      spindle.position.y = 0.46;
      g.add(spindle);

      const wheelGroup = new THREE.Group();
      wheelGroup.position.y = 0.62;
      wheelGroup.rotation.x = Math.PI / 2;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.068, 18, 56), m.brass);
      wheelGroup.add(rim);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.14, 24), m.knurledSteel);
      hub.rotation.x = Math.PI / 2;
      wheelGroup.add(hub);
      for (let s = 0; s < 5; s++) {
        const a = (s / 5) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 1.18, 10), m.antiqueBrass);
        spoke.rotation.z = a;
        wheelGroup.add(spoke);
      }
      g.add(wheelGroup);

      const miniDial = createInstrumentDialTexture({
        key: 'valve-mini-cap',
        theme: 'ivory',
        labels: ['0', '15', '35%'],
        topCaption: 'CAP',
        bottomCaption: '24H'
      });
      const manometer = buildPrecisionDialInstrument(m, {
        radius: 0.36,
        depth: 0.14,
        dialTex: miniDial,
        needleAngleRad: -0.45
      });
      manometer.position.set(0.54, 0.14, 0.26);
      manometer.rotation.y = 0.24;
      g.add(manometer);

      const miniNeedle = manometer.userData.needle as THREE.Group;
      g.userData.animate = ((_dt, elapsed, hoverMix) => {
        wheelGroup.rotation.z = Math.sin(elapsed * 0.9) * 0.24 + hoverMix * 0.65;
        miniNeedle.rotation.z = -0.45 + Math.sin(elapsed * 1.6) * 0.18 - hoverMix * 0.28;
      }) as ObjectAnimator;
      break;
    }

    // === BAND 2 PILLARS: UPGRADED SALTMERE-CLASS PRECISION INSTRUMENTS ===
    case 'pillar-escrow': {
      // Hydrostatic Fee Sight-Glass Column with bolted flanges, brass float meniscus & needle valve
      const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.76, 0.2, 8), m.gunmetal);
      bot.position.y = -0.66;
      g.add(bot);
      const botCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.62, 0.1, 32), m.antiqueBrass);
      botCollar.position.y = -0.52;
      g.add(botCollar);

      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.16, 8), m.gunmetal);
      top.position.y = 0.56;
      g.add(top);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.034, 14, 48), m.brass);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.48;
      g.add(rim);

      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.0, 36), m.glass);
      glass.position.y = -0.02;
      g.add(glass);

      const fluidMat = m.emeraldCore.clone();
      const fluid = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.66, 32), fluidMat);
      fluid.position.y = -0.18;
      g.add(fluid);

      const meniscus = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.026, 12, 36), m.brass);
      meniscus.rotation.x = Math.PI / 2;
      meniscus.position.y = 0.15;
      g.add(meniscus);

      // 6 hex-bolted tie rods + graduated brass ruler strip
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.24, 10), m.polishedSteel);
        rod.position.set(Math.cos(a) * 0.56, -0.04, Math.sin(a) * 0.56);
        g.add(rod);
        const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.06, 6), m.brass);
        nut.position.set(Math.cos(a) * 0.56, 0.67, Math.sin(a) * 0.56);
        g.add(nut);
      }

      // Top pressure bleed wheel
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.22, 16), m.antiqueBrass);
      stem.position.y = 0.72;
      g.add(stem);
      const topWheel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 12, 32), m.brass);
      topWheel.rotation.x = Math.PI / 2;
      topWheel.position.y = 0.84;
      g.add(topWheel);

      g.userData.animate = ((_dt, elapsed, hoverMix) => {
        const lvl = Math.sin(elapsed * 1.4) * 0.06 + hoverMix * 0.08;
        fluid.scale.y = 1 + lvl * 0.8;
        meniscus.position.y = 0.15 + lvl * 0.3;
        fluidMat.emissiveIntensity = 0.7 + Math.sin(elapsed * 2.2) * 0.18 + hoverMix * 0.35;
        topWheel.rotation.z = elapsed * 0.4;
      }) as ObjectAnimator;
      break;
    }

    case 'pillar-caps': {
      // Forged C-Frame Vernier Hard-Cap Micrometer Lock + Micro 35% Cap Dial
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.78, 0.28, 0),
        new THREE.Vector3(-0.82, -0.34, 0),
        new THREE.Vector3(-0.26, -0.78, 0),
        new THREE.Vector3(0.46, -0.62, 0),
        new THREE.Vector3(0.56, 0.18, 0)
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(archCurve, 32, 0.115, 14, false), m.gunmetal));

      // Hardened carbide anvil left + rotating spindle right
      const anvil = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 24), m.polishedSteel);
      anvil.rotation.z = Math.PI / 2;
      anvil.position.set(-0.58, 0.24, 0);
      g.add(anvil);

      const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.58, 24), m.polishedSteel);
      spindle.rotation.z = Math.PI / 2;
      spindle.position.set(-0.02, 0.24, 0);
      g.add(spindle);

      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.46, 32), m.brass);
      sleeve.rotation.z = Math.PI / 2;
      sleeve.position.set(0.42, 0.24, 0);
      g.add(sleeve);

      const thimble = new THREE.Group();
      thimble.position.set(0.84, 0.24, 0);
      const thimbleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.5, 36), m.knurledSteel);
      thimbleBody.rotation.z = Math.PI / 2;
      thimble.add(thimbleBody);
      const ratchet = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 24), m.brass);
      ratchet.rotation.z = Math.PI / 2;
      ratchet.position.x = 0.32;
      thimble.add(ratchet);
      g.add(thimble);

      // Emerald lock jewel + brass cap badge on yoke belly
      const capDialTex = createInstrumentDialTexture({
        key: 'pillar-cap-mini',
        theme: 'obsidian',
        labels: ['0', '15', '35%'],
        topCaption: 'CAP',
        bottomCaption: 'LOCK'
      });
      const miniGauge = buildPrecisionDialInstrument(m, {
        radius: 0.34,
        depth: 0.14,
        dialTex: capDialTex,
        needleAngleRad: -0.62,
        brassCase: true
      });
      miniGauge.position.set(-0.22, -0.58, 0.12);
      g.add(miniGauge);

      const miniNeedle = miniGauge.userData.needle as THREE.Group;
      g.userData.animate = ((_dt, elapsed, hoverMix) => {
        thimble.rotation.x = elapsed * (0.55 + hoverMix * 1.1);
        miniNeedle.rotation.z = -0.62 + Math.sin(elapsed * 1.3) * 0.12 - hoverMix * 0.25;
      }) as ObjectAnimator;
      break;
    }

    case 'pillar-charter': {
      // Jeweler's Brass Assay Balance with octagonal plinth, degree arc, rocking beam & coin pans
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.76, 0.18, 8), m.gunmetal);
      foot.position.y = -0.76;
      g.add(foot);
      const footRim = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.028, 12, 32), m.brass);
      footRim.rotation.x = Math.PI / 2;
      footRim.position.y = -0.67;
      g.add(footRim);

      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const lv = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.09, 12), m.brass);
        lv.position.set(Math.cos(a) * 0.62, -0.84, Math.sin(a) * 0.62);
        g.add(lv);
      }

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 1.34, 24), m.antiqueBrass);
      col.position.y = -0.04;
      g.add(col);
      const collarMid = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 12, 24), m.brass);
      collarMid.rotation.x = Math.PI / 2;
      collarMid.position.y = -0.22;
      g.add(collarMid);

      // Degree index arc at column foot
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.018, 10, 24, Math.PI * 0.6), m.polishedSteel);
      arc.position.set(0, -0.45, 0.09);
      arc.rotation.z = Math.PI * 0.2;
      g.add(arc);

      const fulcrum = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.18, 6), m.polishedSteel);
      fulcrum.rotation.x = Math.PI / 2;
      fulcrum.position.y = 0.62;
      g.add(fulcrum);

      const beamPivot = new THREE.Group();
      beamPivot.position.y = 0.62;

      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.072, 0.09), m.brass);
      beamPivot.add(beam);
      const plumb = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.66, 6), m.bluedSteel);
      plumb.rotation.z = Math.PI;
      plumb.position.set(0, -0.34, 0.07);
      beamPivot.add(plumb);

      const pans: THREE.Group[] = [];
      for (const sx of [-0.76, 0.76]) {
        const panGrp = new THREE.Group();
        panGrp.position.set(sx, 0, 0);
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2;
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.62, 6), m.polishedSteel);
          rod.position.set(Math.cos(a) * 0.11, -0.31, Math.sin(a) * 0.11);
          rod.rotation.z = Math.cos(a) * 0.24;
          rod.rotation.x = -Math.sin(a) * 0.24;
          panGrp.add(rod);
        }
        const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.2, 0.08, 32), m.brass);
        pan.position.y = -0.62;
        panGrp.add(pan);
        // Assay weight on left, minted mini coin on right
        const weight =
          sx < 0
            ? new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.16, 18), m.knurledSteel)
            : new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 24), m.antiqueBrass);
        weight.position.y = sx < 0 ? -0.5 : -0.56;
        panGrp.add(weight);
        beamPivot.add(panGrp);
        pans.push(panGrp);
      }
      g.add(beamPivot);

      g.userData.animate = ((_dt, elapsed, hoverMix) => {
        const tilt = Math.sin(elapsed * 1.1) * (0.07 + hoverMix * 0.07);
        beamPivot.rotation.z = tilt;
        pans.forEach((p) => {
          p.rotation.z = -tilt;
        });
      }) as ObjectAnimator;
      break;
    }

    // === BAND 5 RECEIPT CARDS: TOTAL HIGH-CRAFT REBUILD (ZERO PRIMITIVES!) ===
    case 'receipt-lead': {
      // Museum-Grade Celestial Minting Seal & Dual-Axis Equatorial Gimbal Press
      const coinTex = getCoinReliefTextures();
      const faceMat = new THREE.MeshStandardMaterial({
        color: 0xf5cb6c,
        map: coinTex.map,
        bumpMap: coinTex.bumpMap,
        bumpScale: 0.055,
        roughness: 0.22,
        metalness: 0.92
      });

      // Stepped octagonal pedestal cradle
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.74, 0.16, 8), m.gunmetal);
      plinth.position.y = -0.94;
      g.add(plinth);
      const plinthTrim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.025, 12, 32), m.brass);
      plinthTrim.rotation.x = Math.PI / 2;
      plinthTrim.position.y = -0.86;
      g.add(plinthTrim);

      // Twin trunnion stanchion arms rising to gimbal pivots
      for (const sx of [-0.94, 0.94]) {
        const armCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx * 0.56, -0.88, 0),
          new THREE.Vector3(sx * 0.96, -0.45, 0),
          new THREE.Vector3(sx * 1.0, 0.06, 0)
        ]);
        g.add(new THREE.Mesh(new THREE.TubeGeometry(armCurve, 18, 0.048, 10, false), m.gunmetal));
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 24), m.brass);
        knob.rotation.z = Math.PI / 2;
        knob.position.set(sx * 1.04, 0.04, 0);
        g.add(knob);
      }

      const outerGimbal = new THREE.Group();
      outerGimbal.position.y = 0.04;
      const meridian = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.046, 18, 64), m.knurledSteel);
      outerGimbal.add(meridian);
      const meridianTrim = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.018, 12, 64), m.brass);
      outerGimbal.add(meridianTrim);

      const innerGimbal = new THREE.Group();
      const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.79, 0.03, 14, 64), m.antiqueBrass);
      innerGimbal.add(innerRing);

      // Milled thick antique-gold engraved receipt coin
      const coin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.68, 0.14, 64),
        [m.knurledSteel, faceMat, faceMat]
      );
      coin.rotation.x = Math.PI / 2;
      innerGimbal.add(coin);
      const coinRim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.032, 16, 64), m.brass);
      coinRim.position.z = 0.06;
      innerGimbal.add(coinRim);

      // Flush emerald authentication stud at center
      const gem = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.04, 16), m.emeraldCore);
      gem.rotation.x = Math.PI / 2;
      gem.position.z = 0.075;
      innerGimbal.add(gem);

      outerGimbal.add(innerGimbal);
      g.add(outerGimbal);

      g.userData.animate = ((_dt, elapsed, hoverMix) => {
        outerGimbal.rotation.x = Math.sin(elapsed * 0.65) * 0.14;
        innerGimbal.rotation.y = Math.sin(elapsed * 0.92) * (0.28 + hoverMix * 0.35);
      }) as ObjectAnimator;
      break;
    }

    case 'receipt-support': {
      // Hydrostatic Drawdown Barometer & Curved Copper Bourdon Tube Manifold (REPLACES flat gauge!)
      const dialTex = createInstrumentDialTexture({
        key: 'rec-sup-barometer-v3',
        theme: 'obsidian',
        labels: ['0%', '5%', '10%', '15%'],
        topCaption: 'ROOT SUPPORT',
        bottomCaption: 'SHA-256 SEAL'
      });
      const baro = buildPrecisionDialInstrument(m, {
        radius: 0.88,
        depth: 0.34,
        dialTex,
        needleAngleRad: -0.78,
        secondNeedleAngleRad: -1.18,
        withPipeStem: true,
        withBezelScrews: true
      });
      baro.position.set(-0.08, 0.08, 0);
      g.add(baro);

      // Curved copper Bourdon pressure feed tube + side hex valve nut
      const bourdonCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, -0.96, 0.02),
        new THREE.Vector3(0.42, -0.92, 0.08),
        new THREE.Vector3(0.96, -0.44, 0.05),
        new THREE.Vector3(0.92, 0.24, 0.02),
        new THREE.Vector3(0.76, 0.34, 0.0)
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(bourdonCurve, 28, 0.052, 12, false), m.copper));

      const sideCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 6), m.brass);
      sideCollar.rotation.z = Math.PI / 2;
      sideCollar.position.set(0.84, 0.29, 0.02);
      g.add(sideCollar);

      const bleedWheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.026, 10, 24), m.polishedSteel);
      bleedWheel.rotation.y = Math.PI / 2;
      bleedWheel.position.set(0.96, 0.29, 0.02);
      g.add(bleedWheel);

      const needle = baro.userData.needle as THREE.Group;
      g.userData.animate = ((_dt, elapsed, hoverMix) => {
        needle.rotation.z = -0.78 + Math.sin(elapsed * 1.35) * 0.16 - hoverMix * 0.32;
        bleedWheel.rotation.x = elapsed * 0.6;
      }) as ObjectAnimator;
      break;
    }

    case 'receipt-graft': {
      // Precision Equity Assay Loupe & Reserve Spectrometer + Gold Reserve Ingot Clamp
      const dialTex = createInstrumentDialTexture({
        key: 'rec-grf-assay-v3',
        theme: 'ivory',
        labels: ['0%', '8%', '16%', '25%'],
        topCaption: 'NVDA · BEACON',
        bottomCaption: 'GRAFTED'
      });
      const loupe = buildPrecisionDialInstrument(m, {
        radius: 0.84,
        depth: 0.32,
        dialTex,
        needleAngleRad: -1.04,
        withBezelScrews: true,
        brassCase: true
      });
      loupe.position.set(0, 0.16, 0);
      g.add(loupe);

      // Side knurled brass micrometer focus drum
      const focusDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.28, 28), m.knurledSteel);
      focusDrum.rotation.z = Math.PI / 2;
      focusDrum.position.set(0.96, 0.16, 0.02);
      g.add(focusDrum);
      const focusCap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 20), m.brass);
      focusCap.rotation.z = Math.PI / 2;
      focusCap.position.set(1.12, 0.16, 0.02);
      g.add(focusCap);

      // Lower precision bullion specimen clamp holding a beveled gold stock-reserve ingot
      const clampBase = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.14, 0.36), m.gunmetal);
      clampBase.position.set(0, -0.82, 0.04);
      g.add(clampBase);
      const ingot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.16, 4), m.brass);
      ingot.rotation.y = Math.PI / 4;
      ingot.scale.set(1.45, 1, 0.65);
      ingot.position.set(0, -0.68, 0.06);
      g.add(ingot);

      const needle = loupe.userData.needle as THREE.Group;
      g.userData.animate = ((_dt, elapsed, hoverMix) => {
        needle.rotation.z = -1.04 + Math.sin(elapsed * 1.1) * 0.14 - hoverMix * 0.26;
        focusDrum.rotation.x = elapsed * 0.5;
      }) as ObjectAnimator;
      break;
    }

    case 'receipt-burn': {
      // Sealed Pyrometric Incinerator Furnace & Side Flux Gauge (TOTALLY REPLACES primitive orange ball!)
      const botFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.16, 8), m.gunmetal);
      botFlange.position.y = -0.64;
      g.add(botFlange);
      const topFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.14, 8), m.gunmetal);
      topFlange.position.y = 0.54;
      g.add(topFlange);

      const topBezel = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.032, 12, 40), m.brass);
      topBezel.rotation.x = Math.PI / 2;
      topBezel.position.y = 0.62;
      g.add(topBezel);

      // 6 hex-bolted brass tie-rods + cooling fins
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.24, 10), m.antiqueBrass);
        rod.position.set(Math.cos(a) * 0.56, -0.04, Math.sin(a) * 0.56);
        g.add(rod);
        const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.06, 6), m.brass);
        nut.position.set(Math.cos(a) * 0.56, 0.64, Math.sin(a) * 0.56);
        g.add(nut);
      }

      const sightGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.02, 36), m.glass);
      sightGlass.position.y = -0.04;
      g.add(sightGlass);

      // Intricate perforated crucible grate + charred slag + glowing core + rising sparks
      const crucible = buildPyrometricCrucibleCore(m, 0.9);
      crucible.group.position.y = -0.04;
      g.add(crucible.group);

      // Top pressure relief stack
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.22, 20), m.knurledSteel);
      stack.position.y = 0.72;
      g.add(stack);
      const stackHex = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 6), m.brass);
      stackHex.position.y = 0.85;
      g.add(stackHex);

      // Side-mounted miniature analog pyrometer dial (0xDEAD)
      const pyroDial = createInstrumentDialTexture({
        key: 'rec-burn-pyro-v3',
        theme: 'obsidian',
        labels: ['0', '500', 'DEAD'],
        topCaption: 'BURN',
        bottomCaption: '0xDEAD'
      });
      const miniPyro = buildPrecisionDialInstrument(m, {
        radius: 0.34,
        depth: 0.14,
        dialTex: pyroDial,
        needleAngleRad: -0.95,
        brassCase: true
      });
      miniPyro.position.set(0.68, -0.18, 0.26);
      miniPyro.rotation.y = 0.26;
      g.add(miniPyro);

      const pyroNeedle = miniPyro.userData.needle as THREE.Group;
      g.userData.animate = ((_dt, elapsed, hoverMix) => {
        crucible.emberMat.emissiveIntensity = 0.92 + Math.sin(elapsed * 3.0) * 0.32 + hoverMix * 0.55;
        crucible.group.rotation.y = elapsed * 0.26;
        pyroNeedle.rotation.z = -0.95 + Math.sin(elapsed * 2.1) * 0.14 - hoverMix * 0.3;
        crucible.sparks.forEach((sp) => {
          const s = (elapsed * 0.5 + (sp.userData.seed as number)) % 1;
          const a = (sp.userData.baseA as number) + elapsed * 0.7;
          sp.position.set(Math.cos(a) * (0.14 + s * 0.08), -0.3 + s * 0.62, Math.sin(a) * (0.14 + s * 0.08));
        });
      }) as ObjectAnimator;
      break;
    }

    case 'receipt-epoch': {
      // ANU Optical Vacuum Cavity Interferometer (TOTALLY REPLACES primitive brown octahedron!)
      const benchBase = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 0.16, 12), m.gunmetal);
      benchBase.position.y = -0.78;
      g.add(benchBase);
      const benchTrim = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.028, 12, 40), m.brass);
      benchTrim.rotation.x = Math.PI / 2;
      benchTrim.position.y = -0.7;
      g.add(benchTrim);

      // 4 brass micrometer leveling feet
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.1, 16), m.brass);
        foot.position.set(Math.cos(a) * 0.66, -0.88, Math.sin(a) * 0.66);
        g.add(foot);
      }

      // Twin opposing optical laser emitter/detector vacuum barrels
      for (const sx of [-0.74, 0.74]) {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.42, 28), m.knurledSteel);
        barrel.rotation.z = Math.PI / 2;
        barrel.position.set(sx, 0.02, 0);
        g.add(barrel);
        const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 24), m.brass);
        flange.rotation.z = Math.PI / 2;
        flange.position.set(sx * 0.72, 0.02, 0);
        g.add(flange);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 20), m.quartzPrism);
        lens.rotation.z = Math.PI / 2;
        lens.position.set(sx * 0.62, 0.02, 0);
        g.add(lens);
      }

      // Evacuated spherical quartz optical cavity + coherent emerald-gold vacuum laser filament
      const cavity = new THREE.Mesh(new THREE.SphereGeometry(0.46, 36, 24), m.glass);
      cavity.position.y = 0.02;
      g.add(cavity);

      const beamMat = m.laserCore.clone();
      const laserBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.04, 12), beamMat);
      laserBeam.rotation.z = Math.PI / 2;
      laserBeam.position.y = 0.02;
      g.add(laserBeam);

      // Precision faceted optical quartz beam-splitter cube mounted in a tiny brass cradle
      const prismGroup = new THREE.Group();
      prismGroup.position.y = 0.02;
      const prism = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), m.quartzPrism);
      prism.rotation.set(Math.PI / 4, Math.PI / 4, 0);
      prismGroup.add(prism);
      const innerPulse = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), m.emeraldCore);
      prismGroup.add(innerPulse);
      const cradleRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 10, 32), m.brass);
      cradleRing.rotation.x = Math.PI / 2;
      prismGroup.add(cradleRing);
      g.add(prismGroup);

      // Dual counter-rotating calibrated vernier azimuth rings with machined brackets
      const ringA = new THREE.Group();
      ringA.position.y = 0.02;
      ringA.add(new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.036, 16, 64), m.polishedSteel));
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const stud = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.07), m.brass);
        stud.position.set(Math.cos(a) * 0.76, Math.sin(a) * 0.76, 0);
        ringA.add(stud);
      }
      g.add(ringA);

      const ringB = new THREE.Group();
      ringB.position.y = 0.02;
      ringB.add(new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.026, 14, 64), m.antiqueBrass));
      g.add(ringB);

      // Vertical support pillar connecting base to cavity ring
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.42, 20), m.gunmetal);
      post.position.y = -0.54;
      g.add(post);

      g.userData.animate = ((_dt, elapsed, hoverMix) => {
        ringA.rotation.set(0.55 + Math.sin(elapsed * 0.55) * 0.16, elapsed * (0.28 + hoverMix * 0.45), 0.2);
        ringB.rotation.set(-0.62, -elapsed * (0.38 + hoverMix * 0.55), 0.35);
        prismGroup.rotation.y = elapsed * 0.75;
        beamMat.opacity = 0.65 + Math.sin(elapsed * 4.2) * 0.25 + hoverMix * 0.1;
      }) as ObjectAnimator;
      break;
    }

    // === BAND 6 POLARITY FLIP: GNARLED BOTANICAL CEDAR SPECIMEN (ZERO FLOATING LEAVES OR TORUS HATS!) ===
    case 'macro-cutting': {
      const branchRoot = new THREE.Group();

      // Tapered gnarled main cedar bough
      const mainCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.26, -0.78, -0.14),
        new THREE.Vector3(-0.48, -0.26, 0.12),
        new THREE.Vector3(0.24, 0.22, 0.08),
        new THREE.Vector3(0.86, 0.62, -0.02),
        new THREE.Vector3(1.24, 0.92, -0.12)
      ]);
      branchRoot.add(buildTaperedBranchMesh(mainCurve, 0.115, 0.024, 42, 14, m.bark));

      // 5 organic curved secondary twigs springing cleanly from main bough
      const twigSpecs: [number, number, number][][] = [
        [[-0.78, -0.46, 0.02], [-0.94, -0.08, 0.18], [-1.04, 0.28, 0.12]],
        [[-0.34, -0.16, 0.12], [-0.46, 0.26, 0.22], [-0.52, 0.62, 0.14]],
        [[0.06, 0.10, 0.10], [0.46, -0.16, 0.22], [0.84, -0.34, 0.14]],
        [[0.36, 0.30, 0.06], [0.16, 0.72, -0.12], [0.02, 1.02, -0.08]],
        [[0.74, 0.54, 0.0], [1.06, 0.32, 0.14], [1.26, 0.20, 0.08]]
      ];

      const twigAnchors: THREE.Vector3[] = [];
      for (const pts of twigSpecs) {
        const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
        branchRoot.add(buildTaperedBranchMesh(c, 0.044, 0.011, 20, 10, m.bark));
        for (const t of [0.35, 0.58, 0.78, 0.94, 1.0]) {
          twigAnchors.push(c.getPoint(t));
        }
      }
      for (const t of [0.22, 0.42, 0.62, 0.82, 0.95]) {
        twigAnchors.push(mainCurve.getPoint(t));
      }

      // 3 Sculpted ribbed antique-gold equity fruits hanging from curved bronze pedicel stems with 5-sepal calyx crowns
      const fruitSpecs: { attach: [number, number, number]; drop: [number, number, number]; sc: number }[] = [
        { attach: [-0.38, -0.18, 0.12], drop: [-0.32, -0.46, 0.24], sc: 1.38 },
        { attach: [0.32, 0.28, 0.08], drop: [0.38, 0.02, 0.22], sc: 1.54 },
        { attach: [0.76, 0.54, -0.01], drop: [0.82, 0.30, 0.12], sc: 1.18 }
      ];
      const fruitGroups: THREE.Group[] = [];
      for (const f of fruitSpecs) {
        const fg = new THREE.Group();
        const aPt = new THREE.Vector3(...f.attach);
        const dPt = new THREE.Vector3(...f.drop);
        const mid = aPt.clone().lerp(dPt, 0.5).add(new THREE.Vector3(0.03, 0.02, 0.04));
        const stemCurve = new THREE.CatmullRomCurve3([aPt, mid, dPt]);
        fg.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 10, 0.013, 8, false), m.antiqueBrass));

        const prof: THREE.Vector2[] = [];
        for (let i = 0; i <= 14; i++) {
          const t = i / 14;
          const r = Math.max(0.004, Math.sin(Math.pow(t, 0.68) * Math.PI) * 0.115 * (1 + 0.08 * Math.sin(t * Math.PI * 2)));
          prof.push(new THREE.Vector2(r, -0.14 + t * 0.24));
        }
        const fGeo = new THREE.LatheGeometry(prof, 18);
        const fMesh = new THREE.Mesh(fGeo, m.brass);
        fMesh.scale.setScalar(f.sc);
        fMesh.position.copy(dPt).add(new THREE.Vector3(0, -0.06 * f.sc, 0));
        fg.add(fMesh);

        // 5-sepal botanical star calyx (no torus ring!)
        for (let s = 0; s < 5; s++) {
          const ang = (s / 5) * Math.PI * 2;
          const sepal = new THREE.Mesh(new THREE.ConeGeometry(0.024 * f.sc, 0.085 * f.sc, 4), m.antiqueBrass);
          sepal.position.set(
            fMesh.position.x + Math.cos(ang) * 0.042 * f.sc,
            fMesh.position.y + 0.095 * f.sc,
            fMesh.position.z + Math.sin(ang) * 0.042 * f.sc
          );
          sepal.rotation.set(Math.sin(ang) * 0.85, 0, -Math.cos(ang) * 0.85);
          fg.add(sepal);
        }
        branchRoot.add(fg);
        fruitGroups.push(fg);
      }

      // Small stamped antique-brass botanical specimen tag tied near lower limb
      const tagWire = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 6), m.polishedSteel);
      tagWire.position.set(-0.96, -0.66, 0.02);
      branchRoot.add(tagWire);
      const tagPlate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.016), m.antiqueBrass);
      tagPlate.position.set(-0.96, -0.78, 0.02);
      tagPlate.rotation.z = -0.14;
      branchRoot.add(tagPlate);

      // 170 tightly anchored botanical leaves + 64 cupped blossoms (anchored closely to twigs, zero detached float!)
      const leafTex = getBotanicalLeafTexture();
      const blosTex = getBlossomTexture();
      const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.34, side: THREE.DoubleSide, roughness: 0.48 });
      const blosMat = new THREE.MeshStandardMaterial({ map: blosTex, alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.44 });

      const dummy = new THREE.Object3D();
      let seed = 77421;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      const lInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.3), leafMat, 170);
      for (let i = 0; i < 170; i++) {
        const a = twigAnchors[i % twigAnchors.length];
        dummy.position.set(
          a.x + (rand() - 0.5) * 0.24,
          a.y + (rand() - 0.5) * 0.22,
          a.z + (rand() - 0.5) * 0.2
        );
        dummy.rotation.set((rand() - 0.5) * 1.8, rand() * 6.28, (rand() - 0.5) * 1.8);
        dummy.scale.setScalar(0.58 + rand() * 0.52);
        dummy.updateMatrix();
        lInst.setMatrixAt(i, dummy.matrix);
      }
      lInst.instanceMatrix.needsUpdate = true;
      branchRoot.add(lInst);

      const bInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.22), blosMat, 64);
      for (let i = 0; i < 64; i++) {
        const a = twigAnchors[Math.floor(rand() * twigAnchors.length)];
        dummy.position.set(
          a.x + (rand() - 0.5) * 0.24,
          a.y + (rand() - 0.5) * 0.22,
          a.z + (rand() - 0.5) * 0.18
        );
        dummy.lookAt(dummy.position.x * 2, dummy.position.y + 0.3, dummy.position.z * 2 + 2.5);
        dummy.rotateZ(rand() * 6.28);
        dummy.scale.setScalar(0.54 + rand() * 0.52);
        dummy.updateMatrix();
        bInst.setMatrixAt(i, dummy.matrix);
      }
      bInst.instanceMatrix.needsUpdate = true;
      branchRoot.add(bInst);

      g.add(branchRoot);
      g.userData.animate = ((_dt, elapsed, hoverMix) => {
        branchRoot.rotation.z = Math.sin(elapsed * 0.95) * (0.032 + hoverMix * 0.035);
        fruitGroups.forEach((fg, idx) => {
          fg.rotation.z = Math.sin(elapsed * 1.45 + idx * 1.2) * 0.038;
        });
      }) as ObjectAnimator;
      break;
    }

    // === BAND 8 FORECAST CONSOLE: 5-SECTOR MECHANICAL OBSERVATORY CHRONOMETER ===
    case 'predict-calyx':
    default: {
      // Machined antique-brass U-cradle desk mount + stepped plinth
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.78, 0.16, 12), m.gunmetal);
      base.position.y = -1.04;
      g.add(base);
      const cradleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.08, 0.04, 0),
        new THREE.Vector3(-0.98, -0.68, 0),
        new THREE.Vector3(0, -0.96, 0),
        new THREE.Vector3(0.98, -0.68, 0),
        new THREE.Vector3(1.08, 0.04, 0)
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(cradleCurve, 28, 0.052, 12, false), m.antiqueBrass));
      for (const sx of [-1.08, 1.08]) {
        const pivotKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 20), m.brass);
        pivotKnob.rotation.z = Math.PI / 2;
        pivotKnob.position.set(sx, 0.04, 0);
        g.add(pivotKnob);
      }

      const dialTex = createInstrumentDialTexture({
        key: 'predict-chronometer-v3',
        theme: 'obsidian',
        labels: ['GRAFT', 'BURN', 'DROP', 'SUPP', 'TRIM'],
        topCaption: 'HOURLY RING',
        bottomCaption: 'LOCK CALL',
        compass: true
      });
      const chrono = buildPrecisionDialInstrument(m, {
        radius: 0.94,
        depth: 0.34,
        dialTex,
        needleAngleRad: 0.0,
        secondNeedleAngleRad: 0.8,
        withCrownBail: true,
        withBezelScrews: true,
        brassCase: true
      });
      chrono.position.y = 0.04;
      g.add(chrono);

      const mainNeedle = chrono.userData.needle as THREE.Group;
      const sweepNeedle = chrono.userData.secondNeedle as THREE.Group;
      g.userData.animate = ((_dt, elapsed, hoverMix) => {
        // Continuous sweeping ring timer seconds hand + gentle crowd consensus pointer
        sweepNeedle.rotation.z = -elapsed * (0.65 + hoverMix * 1.2);
        mainNeedle.rotation.z = Math.sin(elapsed * 0.72) * 0.35 + hoverMix * 0.5;
      }) as ObjectAnimator;
      break;
    }
  }

  return g;
}

export function mountAllFeatureObjects(shared: SharedObjectRenderer) {
  const canvases = document.querySelectorAll<HTMLCanvasElement>('canvas[data-obj-kind]');
  canvases.forEach((canvas) => {
    const kind = canvas.dataset.objKind || 'predict-calyx';
    const id = canvas.dataset.objId || kind;
    const cameraZ =
      kind === 'macro-cutting'
        ? 3.8
        : kind === 'keeper-graft'
          ? 4.75
          : kind === 'predict-calyx'
            ? 4.75
            : kind.startsWith('pillar-')
              ? 3.58
              : 4.55;
    shared.register({
      id,
      canvas,
      cameraZ,
      buildObject: () => buildFeatureObject(kind)
    });
  });
}
