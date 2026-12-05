import * as THREE from 'three';
import petalCommon from './shaders/petalCommon.glsl?raw';
import petalVertSrc from './shaders/petal.vert?raw';
import petalFragSrc from './shaders/petal.frag?raw';
import fibreVertSrc from './shaders/fibre.vert?raw';
import fibreFragSrc from './shaders/fibre.frag?raw';

const PETAL_VERT = `${petalCommon}\n${petalVertSrc}`;
const FIBRE_VERT = `${petalCommon}\n${fibreVertSrc}`;

// Deterministic seeded PRNG so every flower bloom looks curated and organic
function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Builds parametric grid BufferGeometry for a lily tepal:
 * x encodes u in [-1, 1], y encodes v in [0, 1].
 */
function createPetalPlaneGeometry(uSegments, vSegments) {
  const cols = uSegments + 1;
  const rows = vSegments + 1;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices = [];

  let pIdx = 0;
  let uvIdx = 0;
  for (let iy = 0; iy < rows; iy++) {
    // Slightly concentrate vertices near base & tip for smooth curvature
    const rawV = iy / vSegments;
    const v = rawV;
    for (let ix = 0; ix < cols; ix++) {
      const rawU = (ix / uSegments) * 2 - 1;
      // Slightly higher density near edges for crisp margin ruffling
      const u = Math.sign(rawU) * Math.pow(Math.abs(rawU), 0.92);
      positions[pIdx++] = u;
      positions[pIdx++] = v;
      positions[pIdx++] = 0;
      uvs[uvIdx++] = (u + 1) * 0.5;
      uvs[uvIdx++] = v;
    }
  }

  for (let iy = 0; iy < vSegments; iy++) {
    for (let ix = 0; ix < uSegments; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = (iy + 1) * cols + ix;
      const d = c + 1;
      // Counter-clockwise winding when viewed from the upper/inner flower face (+spineNormal)
      indices.push(a, d, b);
      indices.push(a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  // Generous bounding sphere so frustum culling never clips vertex-displaced petals
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0.8), 3.6);
  return geo;
}

/**
 * Builds thousands of fine hair-like velvet fibres along a petal's ruffled edges
 * and upper velvet margin in a single batched BufferGeometry (zero draw-call bloat).
 */
function createPetalFibresGeometry(fibreCount, seed) {
  const rng = createRng(Math.floor(seed * 9973) + 17);
  const segsPerHair = 3;
  const vertsPerHair = (segsPerHair + 1) * 2;
  const trisPerHair = segsPerHair * 2;

  const totalVerts = fibreCount * vertsPerHair;
  const positions = new Float32Array(totalVerts * 3);
  const rootUv = new Float32Array(totalVerts * 2);
  const hairLen = new Float32Array(totalVerts);
  const hairWidth = new Float32Array(totalVerts);
  const outAngle = new Float32Array(totalVerts);
  const curl = new Float32Array(totalVerts);
  const phase = new Float32Array(totalVerts);
  const segCoord = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(fibreCount * trisPerHair * 3);

  let vOffset = 0;
  let iOffset = 0;

  for (let h = 0; h < fibreCount; h++) {
    const isMarginHair = rng() < 0.78;
    const sideSign = rng() < 0.5 ? -1 : 1;

    // Marginal cilia densely line both ruffled edges; remaining hairs add soft surface fuzz
    let u;
    let v;
    let len;
    let width;

    if (isMarginHair) {
      u = sideSign * (0.91 + rng() * 0.09);
      // Concentrate along visible mid-to-upper petal margin
      v = 0.09 + Math.pow(rng(), 0.92) * 0.89;
      len = 0.075 + rng() * 0.125;
      width = 0.0028 + rng() * 0.0030;
    } else {
      u = sideSign * (0.48 + rng() * 0.44);
      v = 0.14 + rng() * 0.80;
      len = 0.042 + rng() * 0.065;
      width = 0.0022 + rng() * 0.0022;
    }

    const angleBias = (rng() - 0.5) * 1.4;
    const hairCurl = (rng() - 0.35) * 0.55;
    const hairPhase = rng() * Math.PI * 2;

    const baseVertex = vOffset;
    for (let s = 0; s <= segsPerHair; s++) {
      const t = s / segsPerHair;
      for (let side = -1; side <= 1; side += 2) {
        const idx3 = vOffset * 3;
        positions[idx3] = 0;
        positions[idx3 + 1] = 0;
        positions[idx3 + 2] = 0;

        const idx2 = vOffset * 2;
        rootUv[idx2] = u;
        rootUv[idx2 + 1] = v;

        hairLen[vOffset] = len;
        hairWidth[vOffset] = width;
        outAngle[vOffset] = angleBias;
        curl[vOffset] = hairCurl;
        phase[vOffset] = hairPhase;

        segCoord[idx2] = side;
        segCoord[idx2 + 1] = t;
        vOffset++;
      }
    }

    for (let s = 0; s < segsPerHair; s++) {
      const r0 = baseVertex + s * 2;
      const r1 = r0 + 1;
      const r2 = r0 + 2;
      const r3 = r0 + 3;
      indices[iOffset++] = r0;
      indices[iOffset++] = r1;
      indices[iOffset++] = r3;
      indices[iOffset++] = r0;
      indices[iOffset++] = r3;
      indices[iOffset++] = r2;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aRootUv', new THREE.BufferAttribute(rootUv, 2));
  geo.setAttribute('aHairLen', new THREE.BufferAttribute(hairLen, 1));
  geo.setAttribute('aHairWidth', new THREE.BufferAttribute(hairWidth, 1));
  geo.setAttribute('aOutAngle', new THREE.BufferAttribute(outAngle, 1));
  geo.setAttribute('aCurl', new THREE.BufferAttribute(curl, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  geo.setAttribute('aSegCoord', new THREE.BufferAttribute(segCoord, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0.8), 3.8);
  return geo;
}

const QUALITY_CONFIG = {
  LOW: { uSegs: 26, vSegs: 38, fibresPerPetal: 360, detailLevel: 0.7 },
  HIGH: { uSegs: 44, vSegs: 64, fibresPerPetal: 920, detailLevel: 1.0 },
  ULTRA: { uSegs: 56, vSegs: 80, fibresPerPetal: 1350, detailLevel: 1.2 },
};

/**
 * Generates the 6 procedural tepals (3 inner petals + 3 outer sepals)
 * of a Stargazer pink lily, complete with velvet shaders and marginal fibres.
 */
export function createLilyPetals(lights, quality = 'HIGH') {
  const cfg = QUALITY_CONFIG[quality] || QUALITY_CONFIG.HIGH;
  const group = new THREE.Group();
  group.name = 'LilyPetals';

  const sharedPlaneGeo = createPetalPlaneGeometry(cfg.uSegs, cfg.vSegs);
  const petals = [];
  const disposableGeos = [sharedPlaneGeo];
  const disposableMats = [];

  // Six tepals in two alternating botanical whorls of 3 (60 deg apart)
  // Oriented so a grand star-shaped lily opens cleanly toward the camera.
  const petalSpecs = [
    // Inner whorl (0°, 120°, 240° shifted by 30° for optimal sculptural composition)
    { angle: Math.PI * (30 / 180),  whorl: 0, len: 2.38, wid: 1.26, ruffle: 1.12, arch: 0.98, delay: 0.14, seed: 1.17 },
    { angle: Math.PI * (150 / 180), whorl: 0, len: 2.32, wid: 1.24, ruffle: 1.05, arch: 1.01, delay: 0.22, seed: 2.41 },
    { angle: Math.PI * (270 / 180), whorl: 0, len: 2.42, wid: 1.28, ruffle: 1.15, arch: 0.96, delay: 0.08, seed: 3.73 },
    // Outer whorl (90°, 210°, 330° — slightly narrower, more gracefully recurved)
    { angle: Math.PI * (90 / 180),  whorl: 1, len: 2.34, wid: 1.08, ruffle: 0.92, arch: 1.06, delay: 0.00, seed: 4.59 },
    { angle: Math.PI * (210 / 180), whorl: 1, len: 2.30, wid: 1.06, ruffle: 0.96, arch: 1.04, delay: 0.05, seed: 5.83 },
    { angle: Math.PI * (330 / 180), whorl: 1, len: 2.36, wid: 1.09, ruffle: 0.88, arch: 1.07, delay: 0.11, seed: 6.91 },
  ];

  for (let i = 0; i < petalSpecs.length; i++) {
    const spec = petalSpecs[i];
    const pivot = new THREE.Group();
    pivot.rotation.y = spec.angle;
    // Outer whorl sits slightly lower on the receptacle to avoid z-fighting & add depth
    pivot.position.y = spec.whorl === 1 ? -0.045 : 0.01;

    const sharedUniforms = {
      uTime: { value: 0 },
      uBloom: { value: 0 },
      uLength: { value: spec.len },
      uWidth: { value: spec.wid },
      uWhorl: { value: spec.whorl },
      uSeed: { value: spec.seed },
      uWindPhase: { value: i * 1.18 + spec.seed * 0.4 },
      uRuffleAmp: { value: spec.ruffle },
      uArchScale: { value: spec.arch },
    };

    const petalMat = new THREE.ShaderMaterial({
      vertexShader: PETAL_VERT,
      fragmentShader: petalFragSrc,
      side: THREE.DoubleSide,
      uniforms: {
        ...sharedUniforms,
        uDetailLevel: { value: cfg.detailLevel },
        uKeyLightPos: { value: lights.keyPos },
        uRimLightPos: { value: lights.rimPos },
        uFillLightPos: { value: lights.fillPos },
      },
    });
    disposableMats.push(petalMat);

    const petalMesh = new THREE.Mesh(sharedPlaneGeo, petalMat);
    petalMesh.frustumCulled = false;
    pivot.add(petalMesh);

    // Fine hair-like fibres locked to the exact same petal shader uniforms
    const fibreGeo = createPetalFibresGeometry(cfg.fibresPerPetal, spec.seed);
    disposableGeos.push(fibreGeo);

    const fibreMat = new THREE.ShaderMaterial({
      vertexShader: FIBRE_VERT,
      fragmentShader: fibreFragSrc,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: sharedUniforms,
    });
    disposableMats.push(fibreMat);

    const fibreMesh = new THREE.Mesh(fibreGeo, fibreMat);
    fibreMesh.frustumCulled = false;
    fibreMesh.renderOrder = 2;
    pivot.add(fibreMesh);

    group.add(pivot);
    petals.push({
      pivot,
      uniforms: sharedUniforms,
      delay: spec.delay,
      whorl: spec.whorl,
    });
  }

  return {
    group,
    totalFibres: cfg.fibresPerPetal * petalSpecs.length,
    update(elapsedTime, bloomProgress) {
      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        p.uniforms.uTime.value = elapsedTime;
        // Staggered organic opening per petal (outer tepals lead slightly)
        const span = 1.0 - p.delay;
        const localRaw = THREE.MathUtils.clamp((bloomProgress - p.delay) / span, 0, 1);
        // Smooth organic botanical S-curve with gentle ease-out settle
        const eased = 1 - Math.pow(1 - localRaw, 2.65);
        p.uniforms.uBloom.value = eased;
      }
    },
    dispose() {
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
    },
  };
}
