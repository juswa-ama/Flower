import * as THREE from 'three';

const STEM_VERT = `
  uniform float uTime;
  uniform float uGrowth;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vAlong;

  void main() {
    vUv = uv;
    vAlong = uv.x; // TubeGeometry uv.x runs 0 (bottom) -> 1 (top)

    vec3 pos = position;
    // Gentle organic breeze sway increasing smoothly toward upper stem
    float sway = sin(uTime * 0.62) * 0.055 * pow(vAlong, 1.8) * uGrowth;
    float swayZ = cos(uTime * 0.48 + 0.9) * 0.035 * pow(vAlong, 1.8) * uGrowth;
    pos.x += sway;
    pos.z += swayZ;

    // Taper smoothly near the growing tip while stem is growing
    float tipFactor = smoothstep(uGrowth - 0.12, uGrowth, vAlong);
    vec3 nLocal = normal;
    pos -= nLocal * (tipFactor * 0.045);

    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * nLocal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const STEM_FRAG = `
  precision highp float;

  uniform float uGrowth;
  uniform vec3 uKeyLightPos;
  uniform vec3 uRimLightPos;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vAlong;

  vec3 toLinear(vec3 srgb) {
    return pow(max(srgb, vec3(0.0)), vec3(2.2));
  }

  void main() {
    if (vAlong > uGrowth) discard;

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 Lkey = normalize(uKeyLightPos - vWorldPos);
    vec3 Lrim = normalize(uRimLightPos - vWorldPos);

    // Rich linear-space botanical stem: deep forest green -> fresh vibrant emerald near calyx
    vec3 darkStem = toLinear(vec3(0.05, 0.22, 0.06));
    vec3 midStem  = toLinear(vec3(0.11, 0.42, 0.11));
    vec3 topStem  = toLinear(vec3(0.22, 0.56, 0.14));

    vec3 baseCol = mix(darkStem, midStem, smoothstep(0.0, 0.55, vAlong));
    baseCol = mix(baseCol, topStem, smoothstep(0.55, 1.0, vAlong));

    float striation = 0.5 + 0.5 * sin(vUv.y * 62.83 + vAlong * 8.0);
    baseCol *= (0.90 + 0.16 * striation);

    float diffKey = clamp((dot(N, Lkey) + 0.32) / 1.32, 0.0, 1.0);
    float diffRim = clamp((dot(N, Lrim) + 0.20) / 1.20, 0.0, 1.0);

    vec3 H = normalize(Lkey + V);
    float waxSpec = pow(max(dot(N, H), 0.0), 40.0) * 0.18;
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2) * 0.14;

    vec3 col = baseCol * (vec3(0.06, 0.09, 0.05) + vec3(1.12, 1.08, 1.00) * diffKey + toLinear(vec3(0.85, 0.35, 0.65)) * diffRim * 0.38);
    col += toLinear(vec3(0.65, 0.88, 0.52)) * waxSpec;
    col += toLinear(vec3(0.32, 0.68, 0.28)) * fresnel;

    // Smooth dark fade near bottom edge so stem emerges cleanly from black void
    float bottomFade = smoothstep(0.0, 0.18, vAlong);
    col *= bottomFade;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const LEAF_VERT = `
  uniform float uTime;
  uniform float uEmerge;
  uniform float uLength;
  uniform float uWidth;
  uniform float uArch;
  uniform float uTwist;
  uniform float uPhase;

  varying vec2 vLeafUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  vec3 evalLeafPos(float u, float v) {
    float vc = clamp(v, 0.0, 1.0);
    float absU = abs(u);
    float grow = smoothstep(0.0, 1.0, uEmerge);

    // Classic glossy lanceolate lily leaf silhouette
    float widthProfile = pow(sin(pow(vc, 0.76) * 3.14159265), 0.72) * mix(0.24, 1.0, smoothstep(0.0, 0.14, vc));
    float x = u * uWidth * 0.5 * widthProfile * grow;

    // Arch outward and gracefully droop near the pointed tip
    float breeze = (0.045 * sin(uTime * 0.82 + uPhase) + 0.022 * cos(uTime * 1.35 + uPhase * 1.4)) * pow(vc, 1.6) * grow;
    float archAngle = mix(0.28, uArch, grow) + breeze;
    float s = vc * uLength * grow;

    float z = s * cos(archAngle * 0.42 * vc);
    float y = s * sin(0.62 - archAngle * 0.88 * pow(vc, 1.12)) - 0.18 * uArch * vc * vc * grow;

    // V-trough cupping along central midrib
    float cup = (0.085 * absU - 0.045 * exp(-u * u * 30.0)) * sin(vc * 3.14159) * grow;

    // Natural gentle longitudinal twist
    float tw = uTwist * vc * grow;
    float ct = cos(tw);
    float st = sin(tw);
    vec3 p = vec3(x, y + cup, z);
    float rx = p.x * ct - p.y * st;
    float ry = p.x * st + p.y * ct;
    return vec3(rx, ry, p.z);
  }

  void main() {
    float u = position.x;
    float v = position.y;
    vLeafUv = vec2(u, v);

    vec3 center = evalLeafPos(u, v);
    vec3 pU1 = evalLeafPos(min(1.0, u + 0.02), v);
    vec3 pU0 = evalLeafPos(max(-1.0, u - 0.02), v);
    vec3 pV1 = evalLeafPos(u, min(1.0, v + 0.02));
    vec3 pV0 = evalLeafPos(u, max(0.0, v - 0.02));

    vec3 nLocal = normalize(cross(pU1 - pU0, pV1 - pV0));
    if (nLocal.y < -0.5) nLocal = -nLocal;

    vec4 worldPos = modelMatrix * vec4(center, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * nLocal);

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const LEAF_FRAG = `
  precision highp float;

  uniform float uShade;
  uniform float uEmerge;
  uniform vec3 uKeyLightPos;
  uniform vec3 uRimLightPos;

  varying vec2 vLeafUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  vec3 toLinear(vec3 srgb) {
    return pow(max(srgb, vec3(0.0)), vec3(2.2));
  }

  void main() {
    if (uEmerge < 0.01) discard;

    float u = vLeafUv.x;
    float v = vLeafUv.y;
    float absU = abs(u);

    vec3 N = normalize(vWorldNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 Lkey = normalize(uKeyLightPos - vWorldPos);
    vec3 Lrim = normalize(uRimLightPos - vWorldPos);

    // Lush linear-space botanical emerald, forest jade, and sunlit olive greens
    vec3 deepEmerald = toLinear(mix(vec3(0.04, 0.24, 0.07), vec3(0.07, 0.30, 0.09), uShade));
    vec3 richLeaf    = toLinear(mix(vec3(0.10, 0.44, 0.12), vec3(0.18, 0.54, 0.16), uShade));
    vec3 sunlitTip   = toLinear(mix(vec3(0.24, 0.58, 0.16), vec3(0.36, 0.66, 0.20), uShade));

    vec3 col = mix(deepEmerald, richLeaf, smoothstep(0.0, 0.55, v));
    col = mix(col, sunlitTip, smoothstep(0.60, 1.0, v) * 0.55);

    // Distinct central midrib vein + delicate parallel secondary lily leaf veins
    float midrib = exp(-absU * absU * 52.0) * (1.0 - v * 0.45);
    float parallelVeins = pow(0.5 + 0.5 * cos(absU * 26.0 - v * 2.2), 5.0) * (1.0 - absU * 0.35);
    col = mix(col, toLinear(vec3(0.34, 0.72, 0.22)), midrib * 0.72);
    col *= (0.88 + 0.24 * parallelVeins);

    if (!gl_FrontFacing) col *= 0.82;

    float diffKey = clamp((dot(N, Lkey) + 0.42) / 1.42, 0.0, 1.0);
    float diffRim = clamp((dot(N, Lrim) + 0.28) / 1.28, 0.0, 1.0);

    vec3 H = normalize(Lkey + V);
    float spec = pow(max(dot(N, H), 0.0), 44.0) * 0.22;
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
    float sss = pow(clamp(dot(V, normalize(-Lkey + N * 0.3)), 0.0, 1.0), 2.5) * (0.45 + 0.55 * absU);

    vec3 lit = col * (vec3(0.08, 0.16, 0.07) + vec3(1.12, 1.14, 1.00) * diffKey + toLinear(vec3(0.38, 0.72, 0.42)) * diffRim * 0.32);
    lit += toLinear(vec3(0.58, 0.88, 0.48)) * spec;
    lit += toLinear(vec3(0.22, 0.66, 0.14)) * sss * 0.38;
    // Ultra-subtle emerald-rose ambient bounce along glossy leaf margin
    lit += toLinear(vec3(0.36, 0.56, 0.28)) * fresnel * 0.14;

    lit *= mix(0.38, 1.0, smoothstep(0.0, 0.20, v));
    gl_FragColor = vec4(lit, 1.0);
  }
`;

const BUD_FRAG = `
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

    float v = vUv.y;
    // Sculpted unopened lily bud: rich green base -> dusty rose -> vibrant hot-magenta tip
    vec3 budGreen = toLinear(vec3(0.18, 0.48, 0.14));
    vec3 budBlush = toLinear(vec3(0.84, 0.32, 0.58));
    vec3 budPink  = toLinear(vec3(0.95, 0.10, 0.48));

    vec3 col = mix(budGreen, budBlush, smoothstep(0.12, 0.52, v));
    col = mix(col, budPink, smoothstep(0.42, 0.92, v));

    float rib = 0.5 + 0.5 * cos(vUv.x * 6.283185 * 3.0);
    col = mix(col * 0.78, col * 1.12, smoothstep(0.18, 0.85, rib));

    float diffKey = clamp((dot(N, Lkey) + 0.32) / 1.32, 0.0, 1.0);
    float diffRim = clamp((dot(N, Lrim) + 0.22) / 1.22, 0.0, 1.0);
    vec3 H = normalize(Lkey + V);
    float spec = pow(max(dot(N, H), 0.0), 38.0) * 0.18;
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

    vec3 lit = col * (vec3(0.07, 0.04, 0.06) + vec3(1.15, 1.08, 1.10) * diffKey + toLinear(vec3(1.0, 0.38, 0.74)) * diffRim * 0.45);
    lit += toLinear(vec3(1.0, 0.78, 0.92)) * spec;
    lit += toLinear(vec3(1.0, 0.40, 0.72)) * fresnel * 0.28;

    gl_FragColor = vec4(lit, 1.0);
  }
`;

const BUD_VERT = `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

function createLeafPlaneGeometry(uSegs = 14, vSegs = 28) {
  const cols = uSegs + 1;
  const rows = vSegs + 1;
  const positions = new Float32Array(cols * rows * 3);
  const indices = [];

  let p = 0;
  for (let iy = 0; iy < rows; iy++) {
    const v = iy / vSegs;
    for (let ix = 0; ix < cols; ix++) {
      const u = (ix / uSegs) * 2 - 1;
      positions[p++] = u;
      positions[p++] = v;
      positions[p++] = 0;
    }
  }

  for (let iy = 0; iy < vSegs; iy++) {
    for (let ix = 0; ix < uSegs; ix++) {
      const a = iy * cols + ix;
      const b = a + 1;
      const c = (iy + 1) * cols + ix;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 1), 3.0);
  return geo;
}

/**
 * Builds a realistic fluted, pointed unopened lily bud (3 folded tepal ribs).
 */
function createLilyBudGeometry(length = 1.05, maxRadius = 0.21) {
  const radialSegs = 30;
  const heightSegs = 28;
  const geo = new THREE.CylinderGeometry(0.002, 0.042, length, radialSegs, heightSegs, false);
  geo.translate(0, length * 0.5, 0);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const v = THREE.MathUtils.clamp(y / length, 0, 1);
    const angle = Math.atan2(z, x);

    // Swollen pointed tear-drop lily bud profile
    const profile = Math.pow(Math.sin(Math.pow(v, 0.72) * Math.PI), 0.76);
    // Three subtle triangular ribs matching the 3 outer folded sepals
    const rib = 1.0 + 0.11 * Math.cos(angle * 3.0) * Math.sin(v * Math.PI);
    const r = (0.032 * (1 - v) + maxRadius * profile) * rib;

    // Graceful slight botanical curve toward tip
    const curveX = 0.09 * v * v;
    pos.setXYZ(i, Math.cos(angle) * r + curveX, y, Math.sin(angle) * r);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates the stem, spiral lanceolate leaves, and two unopened pink-tinged lily buds.
 */
export function createBotanicalStructure(lights, quality = 'HIGH') {
  const group = new THREE.Group();
  group.name = 'BotanicalStructure';

  const disposableGeos = [];
  const disposableMats = [];

  // Graceful S-curved stem rising from bottom-left into the upper-center flower head
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, -3.95, -0.58),
    new THREE.Vector3(-0.42, -2.55, -0.42),
    new THREE.Vector3(-0.22, -1.18, -0.24),
    new THREE.Vector3(-0.04, -0.15, -0.10),
    new THREE.Vector3(0.02, 0.58, 0.0),
  ]);

  const stemGeo = new THREE.TubeGeometry(stemCurve, quality === 'LOW' ? 36 : 64, 0.078, quality === 'LOW' ? 10 : 16, false);
  // Subtle natural taper from base (thicker) to neck (slender)
  const sPos = stemGeo.attributes.position;
  const sUv = stemGeo.attributes.uv;
  for (let i = 0; i < sPos.count; i++) {
    const t = sUv.getX(i);
    const center = stemCurve.getPointAt(THREE.MathUtils.clamp(t, 0, 1));
    const scale = THREE.MathUtils.lerp(1.22, 0.78, t);
    sPos.setXYZ(
      i,
      center.x + (sPos.getX(i) - center.x) * scale,
      center.y + (sPos.getY(i) - center.y) * scale,
      center.z + (sPos.getZ(i) - center.z) * scale
    );
  }
  stemGeo.computeVertexNormals();
  disposableGeos.push(stemGeo);

  const stemUniforms = {
    uTime: { value: 0 },
    uGrowth: { value: 0 },
    uKeyLightPos: { value: lights.keyPos },
    uRimLightPos: { value: lights.rimPos },
  };

  const stemMat = new THREE.ShaderMaterial({
    vertexShader: STEM_VERT,
    fragmentShader: STEM_FRAG,
    uniforms: stemUniforms,
  });
  disposableMats.push(stemMat);

  const stemMesh = new THREE.Mesh(stemGeo, stemMat);
  group.add(stemMesh);

  // Shared leaf geometry & curated spiral leaf layout along the stem
  const leafGeo = createLeafPlaneGeometry(quality === 'LOW' ? 10 : 16, quality === 'LOW' ? 18 : 30);
  disposableGeos.push(leafGeo);

  const leafSpecs = [
    { t: 0.22, rotY: -1.15, tiltX: 0.14, len: 2.05, wid: 0.56, arch: 1.05, twist:  0.22, shade: 0.25 },
    { t: 0.30, rotY:  1.42, tiltX: 0.10, len: 1.92, wid: 0.52, arch: 0.98, twist: -0.24, shade: 0.52 },
    { t: 0.42, rotY: -2.25, tiltX: 0.18, len: 1.88, wid: 0.50, arch: 0.92, twist:  0.18, shade: 0.15 },
    { t: 0.50, rotY:  0.65, tiltX: 0.08, len: 1.75, wid: 0.48, arch: 0.88, twist: -0.20, shade: 0.78 },
    { t: 0.60, rotY: -0.78, tiltX: 0.12, len: 1.64, wid: 0.44, arch: 0.84, twist:  0.15, shade: 0.64 },
    { t: 0.69, rotY:  2.28, tiltX: 0.16, len: 1.48, wid: 0.42, arch: 0.78, twist: -0.14, shade: 0.38 },
    { t: 0.77, rotY: -1.68, tiltX: 0.05, len: 1.32, wid: 0.38, arch: 0.72, twist:  0.12, shade: 0.88 },
  ];

  const leaves = [];
  for (let i = 0; i < leafSpecs.length; i++) {
    const spec = leafSpecs[i];
    const nodePos = stemCurve.getPointAt(spec.t);
    const pivot = new THREE.Group();
    pivot.position.copy(nodePos);
    pivot.rotation.set(spec.tiltX, spec.rotY, 0);

    const uniforms = {
      uTime: { value: 0 },
      uEmerge: { value: 0 },
      uLength: { value: spec.len },
      uWidth: { value: spec.wid },
      uArch: { value: spec.arch },
      uTwist: { value: spec.twist },
      uPhase: { value: i * 1.15 + 0.5 },
      uShade: { value: spec.shade },
      uKeyLightPos: { value: lights.keyPos },
      uRimLightPos: { value: lights.rimPos },
    };

    const leafMat = new THREE.ShaderMaterial({
      vertexShader: LEAF_VERT,
      fragmentShader: LEAF_FRAG,
      side: THREE.DoubleSide,
      uniforms,
    });
    disposableMats.push(leafMat);

    const mesh = new THREE.Mesh(leafGeo, leafMat);
    mesh.frustumCulled = false;
    pivot.add(mesh);
    group.add(pivot);

    leaves.push({ pivot, basePos: nodePos.clone(), t: spec.t, uniforms });
  }

  // Two sculpted unopened pink-blushed lily buds branching from upper stem
  const budMat = new THREE.ShaderMaterial({
    vertexShader: BUD_VERT,
    fragmentShader: BUD_FRAG,
    uniforms: {
      uKeyLightPos: { value: lights.keyPos },
      uRimLightPos: { value: lights.rimPos },
    },
  });
  disposableMats.push(budMat);

  const pedicelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2d6b24'),
    roughness: 0.42,
    metalness: 0.02,
  });
  disposableMats.push(pedicelMat);

  const budSpecs = [
    // Hero side bud peeking gracefully from upper-left of stem
    { t: 0.76, offset: new THREE.Vector3(-0.98, 0.78, -0.32), rot: new THREE.Euler(0.18, 0.3, 0.74), len: 1.12, rad: 0.22 },
    // Smaller lower-right companion bud
    { t: 0.65, offset: new THREE.Vector3(0.88, 0.42, -0.52), rot: new THREE.Euler(-0.15, -0.4, -0.82), len: 0.82, rad: 0.16 },
  ];

  const buds = [];
  for (let i = 0; i < budSpecs.length; i++) {
    const spec = budSpecs[i];
    const attach = stemCurve.getPointAt(spec.t);
    const budPivot = new THREE.Group();
    budPivot.position.copy(attach);

    // Delicate curved pedicel stalk connecting stem to bud
    const mid = spec.offset.clone().multiplyScalar(0.55);
    mid.y += 0.14;
    const pedicelCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      mid,
      spec.offset.clone(),
    ]);
    const pedGeo = new THREE.TubeGeometry(pedicelCurve, 18, 0.032, 8, false);
    disposableGeos.push(pedGeo);
    budPivot.add(new THREE.Mesh(pedGeo, pedicelMat));

    const budGeo = createLilyBudGeometry(spec.len, spec.rad);
    disposableGeos.push(budGeo);
    const budMesh = new THREE.Mesh(budGeo, budMat);
    budMesh.position.copy(spec.offset);
    budMesh.rotation.copy(spec.rot);
    budPivot.add(budMesh);

    budPivot.scale.setScalar(0.001);
    group.add(budPivot);
    buds.push({ pivot: budPivot, basePos: attach.clone(), t: spec.t, phase: i * 2.1 + 0.7 });
  }

  const topPoint = stemCurve.getPointAt(1.0);

  return {
    group,
    stemTop: topPoint,
    getAnimatedStemTop(elapsedTime, stemGrowth) {
      const swayX = Math.sin(elapsedTime * 0.62) * 0.055 * stemGrowth;
      const swayZ = Math.cos(elapsedTime * 0.48 + 0.9) * 0.035 * stemGrowth;
      return new THREE.Vector3(topPoint.x + swayX, topPoint.y, topPoint.z + swayZ);
    },
    update(elapsedTime, stemProgress, leafProgress) {
      stemUniforms.uTime.value = elapsedTime;
      stemUniforms.uGrowth.value = stemProgress;

      for (let i = 0; i < leaves.length; i++) {
        const l = leaves[i];
        l.uniforms.uTime.value = elapsedTime;
        // Each leaf unfurls naturally right after the growing stem passes its node
        const swayX = Math.sin(elapsedTime * 0.62) * 0.055 * Math.pow(l.t, 1.8) * stemProgress;
        const swayZ = Math.cos(elapsedTime * 0.48 + 0.9) * 0.035 * Math.pow(l.t, 1.8) * stemProgress;
        l.pivot.position.set(l.basePos.x + swayX, l.basePos.y, l.basePos.z + swayZ);

        const trigger = l.t * 0.72;
        const raw = THREE.MathUtils.clamp((leafProgress - trigger) / (1.0 - trigger * 0.75), 0, 1);
        l.uniforms.uEmerge.value = 1 - Math.pow(1 - raw, 2.4);
      }

      for (let i = 0; i < buds.length; i++) {
        const b = buds[i];
        const swayX = Math.sin(elapsedTime * 0.62) * 0.055 * Math.pow(b.t, 1.8) * stemProgress;
        const swayZ = Math.cos(elapsedTime * 0.48 + 0.9) * 0.035 * Math.pow(b.t, 1.8) * stemProgress;
        b.pivot.position.set(b.basePos.x + swayX, b.basePos.y, b.basePos.z + swayZ);

        const trigger = b.t * 0.80;
        const raw = THREE.MathUtils.clamp((leafProgress - trigger) / 0.34, 0, 1);
        const eased = 1 - Math.pow(1 - raw, 2.5);
        b.pivot.scale.setScalar(Math.max(0.001, eased));
        // Gentle breeze bob on buds
        b.pivot.rotation.z = Math.sin(elapsedTime * 0.85 + b.phase) * 0.035 * eased;
      }
    },
    dispose() {
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
    },
  };
}
