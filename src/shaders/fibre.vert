// Vertex shader for thousands of fine hair-like velvet fibres along petal margins
// Prepended with petalCommon.glsl so every fibre stays locked to the curved, blooming petal.

attribute vec2 aRootUv;       // (u, v) anchor on petal surface
attribute float aHairLen;     // length of this individual fibre
attribute float aHairWidth;   // half-width at root
attribute float aOutAngle;    // outward flare bias
attribute float aCurl;        // natural micro-curl
attribute float aPhase;       // per-fibre shimmer phase
attribute vec2 aSegCoord;     // x: side (-1 or +1), y: t along hair [0..1]

varying float vT;
varying float vSide;
varying float vEdgeFactor;
varying float vPhase;
varying float vViewRim;

void main() {
  float u = aRootUv.x;
  float v = aRootUv.y;
  float t = aSegCoord.y;
  float side = aSegCoord.x;

  // Sample exact moving petal surface & local tangent frame at fibre root
  PetalSample root = evalPetalSample(u, v);

  float du = 0.015;
  float dv = 0.014;
  vec3 posU1 = evalPetalSample(min(1.0, u + du), v).position;
  vec3 posU0 = evalPetalSample(max(-1.0, u - du), v).position;
  vec3 posV1 = evalPetalSample(u, min(1.0, v + dv)).position;
  vec3 posV0 = evalPetalSample(u, max(0.0, v - dv)).position;

  vec3 tangentU = normalize(posU1 - posU0 + vec3(1e-5, 0.0, 0.0));
  vec3 tangentV = normalize(posV1 - posV0 + vec3(0.0, 1e-5, 0.0));
  vec3 surfaceN = normalize(cross(tangentV, tangentU));
  if (dot(surfaceN, root.spineNormal) < 0.0) {
    surfaceN = -surfaceN;
  }

  // Outward margin direction (points away from midrib along edge, slightly forward & lifted)
  float uSign = u >= 0.0 ? 1.0 : -1.0;
  vec3 outwardEdge = normalize(tangentU * uSign * 0.88 + tangentV * (0.28 + aOutAngle * 0.25));
  float edgeBlend = smoothstep(0.74, 0.98, abs(u));

  // Marginal fibres fan gently outward like fine botanical cilia; interior fuzz lifts gently off velvet
  vec3 growDir = normalize(mix(
    surfaceN * 0.82 + tangentV * 0.38 + tangentU * uSign * 0.22,
    outwardEdge * 0.86 + surfaceN * (0.34 + aOutAngle * 0.22),
    edgeBlend
  ));

  // Fibres emerge gracefully as the petal unfolds
  float emerge = smoothstep(0.28, 0.92, uBloom);
  float len = aHairLen * emerge * mix(0.45, 1.0, sin(clamp(v, 0.0, 1.0) * PI_VAL));

  // Gentle wind shimmer on individual fine hairs
  float shimmer = sin(uTime * 2.1 + aPhase + v * 6.0) * 0.014 * t * t;
  vec3 curlVec = (surfaceN * aCurl + tangentV * abs(aCurl) * 0.45 + tangentU * shimmer) * (t * t * len * 0.85);

  vec3 hairPos = root.position + growDir * (t * len) + curlVec;

  // Billboard ribbon width perpendicular to view ray so thin hairs never vanish edge-on
  vec4 worldRoot = modelMatrix * vec4(hairPos, 1.0);
  vec3 viewDir = normalize(cameraPosition - worldRoot.xyz);
  vec3 worldGrow = normalize(mat3(modelMatrix) * growDir);
  vec3 sideVec = normalize(cross(worldGrow, viewDir) + vec3(1e-5));

  // Taper smoothly from root width to whisper-fine pointed tip
  float taper = pow(1.0 - t, 1.15);
  float width = aHairWidth * taper * emerge;

  vec3 finalWorld = worldRoot.xyz + sideVec * (side * width);

  vT = t;
  vSide = side;
  vEdgeFactor = edgeBlend;
  vPhase = aPhase;
  vViewRim = 1.0 - abs(dot(normalize(mat3(modelMatrix) * surfaceN), viewDir));

  gl_Position = projectionMatrix * viewMatrix * vec4(finalWorld, 1.0);
}
