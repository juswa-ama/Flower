import * as THREE from 'three';
import { createLilyPetals } from './petals.js';
import { createBotanicalStructure } from './leaves.js';

const FILAMENT_VERT = `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FILAMENT_FRAG = `
  precision highp float;

  uniform vec3 uKeyLightPos;
  uniform vec3 uRimLightPos;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  vec3 toLinear(vec3 srgb) {
    return pow(max(srgb, vec3(0.0)), vec3(2.2));
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 Lkey = normalize(uKeyLightPos - vWorldPos);
    vec3 Lrim = normalize(uRimLightPos - vWorldPos);

    // Authentic lily stamen filament: chartreuse-green base -> pale cream -> soft rose tip
    float t = vUv.x;
    vec3 baseGreen = toLinear(vec3(0.42, 0.74, 0.18));
    vec3 midCream  = toLinear(vec3(0.94, 0.92, 0.82));
    vec3 tipBlush  = toLinear(vec3(0.98, 0.48, 0.70));

    vec3 col = mix(baseGreen, midCream, smoothstep(0.05, 0.55, t));
    col = mix(col, tipBlush, smoothstep(0.62, 1.0, t));

    float diff = clamp((dot(N, Lkey) + 0.38) / 1.38, 0.0, 1.0);
    float rim  = clamp((dot(N, Lrim) + 0.22) / 1.22, 0.0, 1.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.6);

    vec3 lit = col * (vec3(0.10, 0.08, 0.09) + vec3(1.12, 1.05, 1.02) * diff + toLinear(vec3(1.0, 0.46, 0.76)) * rim * 0.40);
    lit += toLinear(vec3(1.0, 0.85, 0.92)) * fresnel * 0.22;
    gl_FragColor = vec4(lit, 1.0);
  }
`;

const ANTHER_FRAG = `
  precision highp float;

  uniform vec3 uKeyLightPos;
  uniform vec3 uRimLightPos;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  vec3 toLinear(vec3 srgb) {
    return pow(max(srgb, vec3(0.0)), vec3(2.2));
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 Lkey = normalize(uKeyLightPos - vWorldPos);
    vec3 Lrim = normalize(uRimLightPos - vWorldPos);

    // Rich velvety burnt-amber & 24k golden-orange pollen texture
    float grain = hash21(floor(vUv * vec2(38.0, 82.0)));
    vec3 amberCore  = toLinear(vec3(0.66, 0.20, 0.02));
    vec3 warmGold   = toLinear(vec3(0.98, 0.56, 0.05));
    vec3 brightDust = toLinear(vec3(1.00, 0.86, 0.22));

    vec3 col = mix(amberCore, warmGold, smoothstep(0.12, 0.78, grain));
    col = mix(col, brightDust, smoothstep(0.72, 0.98, grain) * 0.78);

    float diff = clamp((dot(N, Lkey) + 0.35) / 1.35, 0.0, 1.0);
    float rim  = clamp((dot(N, Lrim) + 0.24) / 1.24, 0.0, 1.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);

    vec3 lit = col * (vec3(0.14, 0.08, 0.02) + vec3(1.22, 1.04, 0.86) * diff + toLinear(vec3(1.0, 0.65, 0.16)) * rim * 0.52);
    // Luminous golden pollen velvet halo along curved anther rim
    lit += toLinear(vec3(1.0, 0.76, 0.18)) * fresnel * 0.58;
    gl_FragColor = vec4(lit, 1.0);
  }
`;

/**
 * Builds the intricate central floral anatomy:
 * - Sculpted green ovary & curved central pistil with glossy tri-lobed stigma
 * - Six gracefully arched stamens with golden-amber two-lobed pollen anthers
 * - Instanced micro-pollen grains clinging across the anthers
 */
function createFloralCenter(lights, quality = 'HIGH') {
  const centerGroup = new THREE.Group();
  centerGroup.name = 'FloralCenter';

  const disposableGeos = [];
  const disposableMats = [];

  // 1. Central green nectary receptacle & ovary base
  const ovaryGeo = new THREE.SphereGeometry(0.145, 20, 16);
  ovaryGeo.scale(1.0, 1.55, 1.0);
  disposableGeos.push(ovaryGeo);

  const pistilMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#86d83c'),
    emissive: new THREE.Color('#28520c'),
    emissiveIntensity: 0.72,
    roughness: 0.30,
    metalness: 0.04,
  });
  disposableMats.push(pistilMat);

  const ovary = new THREE.Mesh(ovaryGeo, pistilMat);
  ovary.position.y = 0.08;
  centerGroup.add(ovary);

  // 2. Graceful curving central pistil style + tri-lobed stigma
  const pistilCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.06, 0.0),
    new THREE.Vector3(0.02, 0.58, 0.04),
    new THREE.Vector3(0.05, 1.12, 0.12),
    new THREE.Vector3(0.07, 1.56, 0.24),
  ]);
  const styleGeo = new THREE.TubeGeometry(pistilCurve, 28, 0.036, 12, false);
  // Subtle swell toward stigma neck
  const stPos = styleGeo.attributes.position;
  const stUv = styleGeo.attributes.uv;
  for (let i = 0; i < stPos.count; i++) {
    const t = stUv.getX(i);
    const c = pistilCurve.getPointAt(THREE.MathUtils.clamp(t, 0, 1));
    const taper = THREE.MathUtils.lerp(1.18, 0.85, t) + 0.35 * Math.pow(t, 4.0);
    stPos.setXYZ(
      i,
      c.x + (stPos.getX(i) - c.x) * taper,
      c.y + (stPos.getY(i) - c.y) * taper,
      c.z + (stPos.getZ(i) - c.z) * taper
    );
  }
  styleGeo.computeVertexNormals();
  disposableGeos.push(styleGeo);
  centerGroup.add(new THREE.Mesh(styleGeo, pistilMat));

  // Tri-lobed glossy stigma crown at tip of pistil
  const stigmaPivot = new THREE.Group();
  stigmaPivot.position.copy(pistilCurve.getPointAt(1.0));
  const stigmaMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c8e67e'),
    emissive: new THREE.Color('#3b5214'),
    emissiveIntensity: 0.32,
    roughness: 0.22,
    metalness: 0.08,
  });
  disposableMats.push(stigmaMat);

  const lobeGeo = new THREE.SphereGeometry(0.058, 14, 12);
  lobeGeo.scale(1.15, 0.92, 0.95);
  disposableGeos.push(lobeGeo);

  for (let l = 0; l < 3; l++) {
    const ang = (l / 3) * Math.PI * 2;
    const lobe = new THREE.Mesh(lobeGeo, stigmaMat);
    lobe.position.set(Math.cos(ang) * 0.038, 0.025, Math.sin(ang) * 0.038);
    stigmaPivot.add(lobe);
  }
  centerGroup.add(stigmaPivot);

  // 3. Six sculptural arching stamens with two-lobed golden pollen anthers
  const filamentMat = new THREE.ShaderMaterial({
    vertexShader: FILAMENT_VERT,
    fragmentShader: FILAMENT_FRAG,
    uniforms: {
      uKeyLightPos: { value: lights.keyPos },
      uRimLightPos: { value: lights.rimPos },
    },
  });
  disposableMats.push(filamentMat);

  const antherMat = new THREE.ShaderMaterial({
    vertexShader: FILAMENT_VERT,
    fragmentShader: ANTHER_FRAG,
    uniforms: {
      uKeyLightPos: { value: lights.keyPos },
      uRimLightPos: { value: lights.rimPos },
    },
  });
  disposableMats.push(antherMat);

  // Sculpted crescent two-lobed anther capsule
  const antherGeo = new THREE.CapsuleGeometry(0.044, 0.24, 8, 14);
  const aPos = antherGeo.attributes.position;
  for (let i = 0; i < aPos.count; i++) {
    const x = aPos.getX(i);
    const y = aPos.getY(i);
    const z = aPos.getZ(i);
    // Subtle central bilobed pinch + graceful banana-like botanical arch
    const pinch = 1.0 - 0.24 * Math.exp(-x * x * 1800.0);
    const bend = 0.055 * (1.0 - (y * y) / 0.04);
    aPos.setXYZ(i, x * 1.15, y, z * pinch + bend);
  }
  antherGeo.computeVertexNormals();
  disposableGeos.push(antherGeo);

  // Clinging micro-pollen grains instanced around all 6 anthers
  const grainsPerAnther = quality === 'LOW' ? 14 : 34;
  const grainGeo = new THREE.IcosahedronGeometry(0.011, 0);
  const grainMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffae19') });
  disposableGeos.push(grainGeo);
  disposableMats.push(grainMat);

  const stamens = [];
  const antherTipPositions = [];

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + 0.35;
    const lenScale = 0.94 + (i % 2) * 0.12;
    const spread = 0.44 + (i % 3) * 0.07;

    const stamenPivot = new THREE.Group();
    stamenPivot.rotation.y = angle;

    const filCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.08, 0.05),
      new THREE.Vector3(0.0, 0.48 * lenScale, 0.16 * spread),
      new THREE.Vector3(0.0, 0.96 * lenScale, 0.44 * spread),
      new THREE.Vector3(0.0, 1.36 * lenScale, 0.62 * spread),
    ]);

    const filGeo = new THREE.TubeGeometry(filCurve, 22, 0.020, 8, false);
    const fPos = filGeo.attributes.position;
    const fUv = filGeo.attributes.uv;
    for (let k = 0; k < fPos.count; k++) {
      const t = fUv.getX(k);
      const c = filCurve.getPointAt(THREE.MathUtils.clamp(t, 0, 1));
      const rScale = THREE.MathUtils.lerp(1.32, 0.56, t);
      fPos.setXYZ(
        k,
        c.x + (fPos.getX(k) - c.x) * rScale,
        c.y + (fPos.getY(k) - c.y) * rScale,
        c.z + (fPos.getZ(k) - c.z) * rScale
      );
    }
    filGeo.computeVertexNormals();
    disposableGeos.push(filGeo);

    const filMesh = new THREE.Mesh(filGeo, filamentMat);
    stamenPivot.add(filMesh);

    // Anther perched crosswise (versatile T-attachment like real Lilium)
    const tip = filCurve.getPointAt(1.0);
    const antherHolder = new THREE.Group();
    antherHolder.position.copy(tip);
    antherHolder.rotation.set(0.32 + (i % 2) * 0.18, 0.25, Math.PI * 0.46);

    const antherMesh = new THREE.Mesh(antherGeo, antherMat);
    antherHolder.add(antherMesh);

    // Clinging golden pollen grains dotted across anther surface
    const pollenInst = new THREE.InstancedMesh(grainGeo, grainMat, grainsPerAnther);
    const dummy = new THREE.Object3D();
    for (let g = 0; g < grainsPerAnther; g++) {
      const theta = (g * 2.39996 + i * 1.3);
      const h = ((g / grainsPerAnther) - 0.5) * 0.27;
      const rad = 0.046 + (g % 3) * 0.008;
      dummy.position.set(Math.cos(theta) * rad, h, Math.sin(theta) * rad);
      const sc = 0.65 + ((g * 17) % 10) * 0.08;
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      pollenInst.setMatrixAt(g, dummy.matrix);
    }
    pollenInst.instanceMatrix.needsUpdate = true;
    antherHolder.add(pollenInst);

    stamenPivot.add(antherHolder);
    centerGroup.add(stamenPivot);

    // Store approximate local tip position for pollen particle emitter
    const worldApprox = tip.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
    antherTipPositions.push(worldApprox);

    stamens.push({
      pivot: stamenPivot,
      anther: antherHolder,
      baseRotY: angle,
      phase: i * 1.07 + 0.4,
    });
  }

  return {
    group: centerGroup,
    antherTipPositions,
    update(elapsedTime, stamenProgress) {
      const eased = 1 - Math.pow(1 - THREE.MathUtils.clamp(stamenProgress, 0, 1), 2.4);
      centerGroup.scale.setScalar(Math.max(0.001, eased));

      // Subtle living micro-sway of each stamen & pistil
      stigmaPivot.rotation.z = Math.sin(elapsedTime * 0.9) * 0.04;
      for (let i = 0; i < stamens.length; i++) {
        const s = stamens[i];
        s.pivot.rotation.x = Math.sin(elapsedTime * 1.15 + s.phase) * 0.042 * eased;
        s.pivot.rotation.z = Math.cos(elapsedTime * 0.92 + s.phase * 1.3) * 0.032 * eased;
        s.anther.rotation.x = 0.36 + Math.sin(elapsedTime * 1.65 + s.phase) * 0.065;
      }
    },
    dispose() {
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
    },
  };
}

/**
 * Assembles the complete generative Stargazer Pink Lily:
 * stem, arching leaves, unopened buds, 6 procedural velvet petals + fibres, and floral center.
 */
export function createLilyFlower(lights, quality = 'HIGH') {
  const root = new THREE.Group();
  root.name = 'BloomLilyRoot';

  const botanical = createBotanicalStructure(lights, quality);
  root.add(botanical.group);

  // Flower head mounted cleanly atop the curved stem, angled gracefully toward the viewer
  const headPivot = new THREE.Group();
  headPivot.name = 'LilyHead';
  headPivot.position.copy(botanical.stemTop);
  // Hero three-quarter presentation facing camera with natural slight upward-right elegance
  headPivot.rotation.set(1.16, 0.08, -0.10);

  // Subtle dark green calyx base seamlessly bridging stem top into petals
  const calyxGeo = new THREE.ConeGeometry(0.18, 0.34, 16);
  calyxGeo.rotateX(Math.PI);
  calyxGeo.translate(0, -0.12, 0);
  const calyxMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3a6e24'),
    roughness: 0.45,
    metalness: 0.02,
  });
  const calyxMesh = new THREE.Mesh(calyxGeo, calyxMat);
  headPivot.add(calyxMesh);

  const petals = createLilyPetals(lights, quality);
  headPivot.add(petals.group);

  const center = createFloralCenter(lights, quality);
  headPivot.add(center.group);

  root.add(headPivot);

  return {
    root,
    headPivot,
    totalFibres: petals.totalFibres,
    update(elapsedTime, state) {
      botanical.update(elapsedTime, state.stemProgress, state.leafProgress);

      // Keep flower head locked onto the gently swaying stem tip
      const top = botanical.getAnimatedStemTop(elapsedTime, state.stemProgress);
      headPivot.position.copy(top);

      // Reveal flower head bud smoothly as stem reaches the top
      const headAppear = THREE.MathUtils.clamp((state.stemProgress - 0.72) / 0.28, 0, 1);
      const headScale = THREE.MathUtils.lerp(0.001, 1.0, 1 - Math.pow(1 - headAppear, 2.2));
      headPivot.scale.setScalar(headScale);

      // Subtle living breathing nod of the flower head in the breeze
      headPivot.rotation.x = 1.16 + Math.sin(elapsedTime * 0.56) * 0.032 * state.bloomProgress;
      headPivot.rotation.y = 0.08 + Math.cos(elapsedTime * 0.44 + 0.6) * 0.042 * state.bloomProgress;
      headPivot.rotation.z = -0.10 + Math.sin(elapsedTime * 0.68 + 1.4) * 0.024 * state.bloomProgress;

      petals.update(elapsedTime, state.bloomProgress);
      center.update(elapsedTime, state.stamenProgress);
    },
    dispose() {
      calyxGeo.dispose();
      calyxMat.dispose();
      petals.dispose();
      center.dispose();
      botanical.dispose();
    },
  };
}
