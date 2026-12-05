// Shared parametric botanical geometry for Stargazer lily tepals & marginal fibres
// Guarantees exact surface lockstep between petal mesh and thousands of edge hairs.

const float PI_VAL = 3.14159265359;

uniform float uTime;
uniform float uBloom;
uniform float uLength;
uniform float uWidth;
uniform float uWhorl;        // 0.0 = inner petal (wider, fuller), 1.0 = outer tepal (more recurved)
uniform float uSeed;
uniform float uWindPhase;
uniform float uRuffleAmp;
uniform float uArchScale;

float petalWidthProfile(float v, float uSign) {
  float vClamped = clamp(v, 0.0, 1.0);
  // Broad ovate-lanceolate Stargazer lily silhouette peaking near v = 0.42
  float env = pow(sin(pow(vClamped, 0.74) * PI_VAL), 0.68);
  // Clawed base smoothly widening from receptacle
  float baseShape = mix(0.14, 1.0, smoothstep(0.0, 0.22, vClamped));
  // Graceful pointed acuminate tip
  float tipPoint = 1.0 - 0.14 * smoothstep(0.75, 0.98, vClamped);
  // Subtle organic left/right asymmetry per petal
  float asym = 1.0 + 0.042 * sin(vClamped * 6.5 + uSeed * 9.1) * uSign
                   + 0.025 * cos(vClamped * 13.0 + uSeed * 4.7);
  // Slight organic edge undulation in silhouette
  float marginWave = 1.0 + 0.032 * sin(vClamped * 18.0 + uSeed * 15.0) * sin(vClamped * PI_VAL);
  return max(0.0, env * baseShape * tipPoint * asym * marginWave);
}

// Compute petal spine angle theta(s) measured from +Y flower axis toward +Z radial outward
float petalSpineAngle(float s, float bloomVal, float breeze) {
  // Smooth delayed unfurling: base opens first, tips follow with organic lag
  float bBase = smoothstep(0.0, 0.72, bloomVal);
  float bMid  = smoothstep(0.10, 0.88, bloomVal);
  float bTip  = smoothstep(0.24, 1.0, bloomVal);

  // Closed bud profile: curves outward near base, then tucks back inward to a pointed bud
  float budAngle = mix(0.42, -0.34, pow(s, 0.92));

  // Fully open Stargazer lily profile:
  // Funnel trumpet throat -> wide radiant open face -> graceful backward recurve at tip
  float baseOpen = mix(0.28, 0.38, uWhorl);
  float midFlare = mix(1.06, 1.20, uWhorl) * uArchScale;
  float tipRecurve = mix(1.66, 1.88, uWhorl) * uArchScale;

  float openAngle = baseOpen
    + (midFlare - baseOpen) * smoothstep(0.0, 0.52, s)
    + (tipRecurve - midFlare) * pow(smoothstep(0.38, 1.0, s), 1.35);

  // Blend per-segment using lagged bloom progression
  float segBloom = mix(bBase, mix(bMid, bTip, smoothstep(0.35, 0.95, s)), smoothstep(0.0, 0.65, s));
  float angle = mix(budAngle, openAngle, segBloom);

  // Add subtle natural asymmetry and continuous slow breeze
  angle += 0.045 * sin(uSeed * 12.7 + s * 2.4) * segBloom;
  angle += breeze * pow(s, 1.45) * (0.25 + 0.75 * segBloom);

  return angle;
}

struct PetalSample {
  vec3 position;
  vec3 spineTangent;
  vec3 spineNormal;
  float halfWidth;
};

PetalSample evalPetalSample(float u, float v) {
  float vClamped = clamp(v, 0.0, 1.0);
  float absU = abs(u);
  float uSign = u >= 0.0 ? 1.0 : -1.0;

  // Slow, organic, multi-harmonic breeze (never mechanical)
  float breeze =
      0.042 * sin(uTime * 0.78 + uWindPhase)
    + 0.022 * sin(uTime * 1.29 + uWindPhase * 1.7 + uSeed * 3.1)
    + 0.011 * cos(uTime * 0.47 - uWindPhase * 0.8);

  float lateralSway =
      0.032 * sin(uTime * 0.63 + uWindPhase * 1.3 + uSeed * 5.2) * pow(vClamped, 1.75) * (0.2 + 0.8 * uBloom);

  // Exact arc-length integration along spine (12 steps) so petal never stretches during bloom
  const int STEPS = 12;
  float ds = (uLength * vClamped) / float(STEPS);
  float y = 0.0;
  float z = 0.035 + 0.022 * uWhorl;
  float lastAngle = 0.0;

  for (int i = 0; i < STEPS; i++) {
    float sMid = ((float(i) + 0.5) / float(STEPS)) * vClamped;
    float a = petalSpineAngle(sMid, uBloom, breeze);
    y += cos(a) * ds;
    z += sin(a) * ds;
    lastAngle = a;
  }

  // Tangent along petal spine and normal pointing into the upper/inner flower face
  vec3 spineT = vec3(0.0, cos(lastAngle), sin(lastAngle));
  vec3 spineN = vec3(0.0, sin(lastAngle), -cos(lastAngle));

  // Scale petal length slightly as it emerges from tiny bud at very start of bloom
  float growthScale = mix(0.28, 1.0, smoothstep(0.0, 0.32, uBloom));
  y *= growthScale;
  z *= growthScale;

  // Parametric half-width
  float wProfile = petalWidthProfile(vClamped, uSign);
  float budNarrow = mix(0.46, 1.0, smoothstep(0.04, 0.65, uBloom));
  float halfWidth = uWidth * 0.5 * wProfile * budNarrow * growthScale;
  float x = u * halfWidth + lateralSway;

  // Cross-sectional 3D botanical cupping:
  // Deeply cupped inward near throat & in bud, gracefully flaring/reflexed across mid-upper margins
  float budCup = mix(0.24, 0.0, smoothstep(0.15, 0.80, uBloom));
  float baseCup = 0.16 * (1.0 - smoothstep(0.0, 0.58, vClamped));
  float upperReflex = -0.14 * smoothstep(0.32, 0.92, vClamped) * smoothstep(0.25, 0.95, uBloom);
  float cupHeight = (budCup + baseCup + upperReflex) * (absU * absU) * (0.35 + 0.65 * wProfile) * growthScale;

  // Distinct lily midrib groove on upper face + raised central keel on underside
  float midribGroove = -0.052 * exp(-u * u * 24.0) * sin(vClamped * PI_VAL) * (0.4 + 0.6 * uBloom) * growthScale;

  // Delicate organic margin ruffling (characteristic of Oriental / Stargazer lilies)
  float edgeMask = pow(absU, 2.15) * smoothstep(0.14, 0.38, vClamped) * (1.0 - smoothstep(0.84, 1.0, vClamped));
  float ruffleWave =
      sin(vClamped * 16.5 + uSeed * 13.7 + uSign * 1.1 + uTime * 0.45) * 0.68
    + sin(vClamped * 28.0 - uSeed * 7.3 + u * 2.5) * 0.32;
  float ruffle = edgeMask * ruffleWave * 0.072 * uRuffleAmp * smoothstep(0.25, 0.95, uBloom) * growthScale;

  // Subtle longitudinal vein fluting across the blade
  float veinFlute = sin(absU * 19.0 - vClamped * 3.5) * 0.0055 * (1.0 - absU * 0.5) * sin(vClamped * PI_VAL) * growthScale;

  // Slight natural petal twist
  float twist = 0.055 * sin(uSeed * 8.4) * u * smoothstep(0.25, 1.0, vClamped) * uBloom * growthScale;

  float normalOffset = cupHeight + midribGroove + ruffle + veinFlute + twist;

  vec3 pos = vec3(x, y, z) + spineN * normalOffset;

  PetalSample result;
  result.position = pos;
  result.spineTangent = spineT;
  result.spineNormal = spineN;
  result.halfWidth = halfWidth;
  return result;
}
