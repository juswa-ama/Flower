// Fragment shader for Stargazer pink lily petals (True Linear-Space PBR/Velvet Rendering):
// Rich hot-pink/magenta/deep-rose gradients, blush-pink margins, chartreuse throat,
// raised dark crimson papillae/speckles, fine arcing veins, Charlie velvet sheen & SSS.

precision highp float;

uniform float uTime;
uniform float uSeed;
uniform float uWhorl;
uniform float uDetailLevel;
uniform vec3 uKeyLightPos;
uniform vec3 uRimLightPos;
uniform vec3 uFillLightPos;

varying vec2 vPetalUv;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;
varying float vThickness;
varying float vBloomLocal;

// Convert perceptual sRGB botanical colors into true Linear RGB for ACES + OutputPass
vec3 toLinear(vec3 srgb) {
  return pow(max(srgb, vec3(0.0)), vec3(2.2));
}

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float noise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise2D(p);
    p = rot * p * 2.05;
    a *= 0.5;
  }
  return v;
}

// Elongated dark crimson Stargazer speckles / raised botanical papillae
vec2 speckleLayer(vec2 uv, vec2 scale, float seedOff, float radiusMin, float radiusMax) {
  vec2 st = uv * scale;
  vec2 cell = floor(st);
  vec2 f = fract(st);

  float spotMask = 0.0;
  float spotBump = 0.0;

  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 nb = vec2(float(x), float(y));
      vec2 id = cell + nb;
      vec2 rnd = hash22(id + seedOff);
      if (rnd.x > 0.62) continue;

      vec2 center = nb + 0.16 + 0.68 * rnd;
      vec2 d = f - center;
      // Elongated along longitudinal vein axis
      d.x *= 1.42;
      d.y *= 0.76;
      float dist = length(d);
      float r = mix(radiusMin, radiusMax, hash21(id + seedOff * 1.9));
      float s = 1.0 - smoothstep(r * 0.22, r, dist);
      spotMask = max(spotMask, s);
      spotBump = max(spotBump, smoothstep(r, 0.0, dist));
    }
  }
  return vec2(spotMask, spotBump);
}

void main() {
  float u = vPetalUv.x;
  float v = vPetalUv.y;
  float absU = abs(u);
  bool isFront = gl_FrontFacing;

  vec3 N = normalize(vWorldNormal);
  if (!isFront) N = -N;
  vec3 V = normalize(vViewDir);

  float organicNoise = fbm(vec2(u * 3.8 + uSeed * 5.0, v * 5.2 + uSeed * 3.0));
  float fineNoise = noise2D(vec2(u * 48.0 + uSeed * 11.0, v * 64.0));

  // ---------------------------------------------------------------------------
  // 1. TRUE LINEAR BOTANICAL COLOR PALETTE (Rich Hot-Pink / Magenta / Deep Rose)
  // ---------------------------------------------------------------------------
  vec3 deepBurgundy  = toLinear(vec3(0.46, 0.02, 0.18));
  vec3 deepRose      = toLinear(vec3(0.76, 0.05, 0.34));
  vec3 hotMagenta    = toLinear(vec3(0.95, 0.12, 0.49));
  vec3 luminousPink  = toLinear(vec3(0.99, 0.34, 0.65));
  vec3 softBlushEdge = toLinear(vec3(1.00, 0.72, 0.87));
  vec3 pearlTip      = toLinear(vec3(1.00, 0.84, 0.93));
  vec3 limeThroat    = toLinear(vec3(0.42, 0.74, 0.14));
  vec3 creamHalo     = toLinear(vec3(0.95, 0.82, 0.76));

  // Rich sculptural longitudinal & radial rose-magenta blend
  float centerBand = exp(-absU * absU * 3.6);
  vec3 baseCol = mix(luminousPink, hotMagenta, smoothstep(0.08, 0.88, centerBand + 0.16 * (1.0 - v)));

  // Sumptuous deep rose & velvet burgundy in lower-mid cup for dramatic depth
  float cupDepth = smoothstep(0.78, 0.12, v) * (1.0 - absU * 0.48);
  baseCol = mix(baseCol, deepRose, cupDepth * 0.62);
  baseCol = mix(baseCol, deepBurgundy, smoothstep(0.50, 0.10, v) * (1.0 - absU * 0.65) * 0.42);

  // Subtle luminous crimson-magenta central midrib ridge
  float midribStripe = exp(-absU * absU * 24.0) * smoothstep(0.08, 0.32, v) * (1.0 - smoothstep(0.76, 0.99, v));
  baseCol = mix(baseCol, toLinear(vec3(0.96, 0.18, 0.52)), midribStripe * 0.45);

  // Feathered lighter pink / blush edges (organic, not hard-edged)
  float edgeCoord = absU + (organicNoise - 0.5) * 0.14 + 0.035 * sin(v * 20.0 + uSeed * 7.0);
  float marginMask = smoothstep(0.71, 0.97, edgeCoord) * smoothstep(0.10, 0.28, v);
  float tipBlush = smoothstep(0.80, 0.99, v + (organicNoise - 0.5) * 0.08);
  baseCol = mix(baseCol, softBlushEdge, clamp(marginMask * 0.76, 0.0, 0.80));
  baseCol = mix(baseCol, pearlTip, clamp(tipBlush * 0.38 + marginMask * tipBlush * 0.25, 0.0, 0.55));

  // Fresh chartreuse-lime nectary star in the deep center throat
  float throatShape = smoothstep(0.24, 0.04, v + absU * 0.24 + (organicNoise - 0.5) * 0.04);
  float throatCore  = smoothstep(0.16, 0.02, v + absU * 0.38);
  baseCol = mix(baseCol, creamHalo, throatShape * 0.26);
  baseCol = mix(baseCol, limeThroat, throatCore * 0.90);

  // Underside of recurved tepals: slightly deeper velvet rose + faint green keel line
  if (!isFront) {
    float backKeel = exp(-absU * absU * 28.0) * (1.0 - smoothstep(0.25, 0.86, v));
    baseCol = mix(baseCol, toLinear(vec3(0.45, 0.66, 0.28)), backKeel * (0.28 + 0.24 * uWhorl));
    baseCol *= 0.80;
  }

  // ---------------------------------------------------------------------------
  // 2. CENTRAL VEINS, SECONDARY ARCING VEINS & VELVET MICRO-TEXTURE
  // ---------------------------------------------------------------------------
  float veinCoord = absU * 21.0 - pow(v, 0.86) * 5.6 + (organicNoise - 0.5) * 0.65;
  float primaryVeins = pow(0.5 + 0.5 * cos(veinCoord * 3.14159), 6.0);
  float fineVeins    = pow(0.5 + 0.5 * cos(veinCoord * 9.5), 4.0);
  float veinFade = smoothstep(0.05, 0.22, v) * (1.0 - smoothstep(0.84, 1.0, v)) * (1.0 - absU * 0.30);
  float veinSignal = (primaryVeins * 0.65 + fineVeins * 0.35) * veinFade;

  // Delicate contrast along parallel botanical veins
  baseCol *= (1.0 - veinSignal * 0.16);
  // Crisp highlight along the central midrib crease
  float centralVeinLine = exp(-absU * absU * 95.0) * smoothstep(0.08, 0.24, v) * (1.0 - smoothstep(0.85, 0.98, v));
  baseCol *= (1.0 + centralVeinLine * 0.14);

  // Soft velvet micro-grain
  float velvetGrain = noise2D(vec2(u * 145.0, v * 225.0)) * 0.5 + fineNoise * 0.5;
  baseCol *= (0.90 + 0.20 * velvetGrain);

  // ---------------------------------------------------------------------------
  // 3. DARK CRIMSON SPECKLES & RAISED BOTANICAL PAPILLAE (Stargazer Signature)
  // ---------------------------------------------------------------------------
  float speckleZone = smoothstep(0.10, 0.22, v)
                    * (1.0 - smoothstep(0.54, 0.76, v))
                    * (1.0 - smoothstep(0.38, 0.72, absU));
  float spotTotal = 0.0;
  float bumpTotal = 0.0;

  if (isFront && speckleZone > 0.01) {
    vec2 sp1 = speckleLayer(vec2(u, v), vec2(8.5, 13.0), uSeed * 19.3, 0.09, 0.20);
    vec2 sp2 = speckleLayer(vec2(u, v), vec2(15.5, 22.0), uSeed * 37.1 + 4.2, 0.06, 0.14);
    spotTotal = clamp((sp1.x * 0.90 + sp2.x * 0.62) * speckleZone, 0.0, 1.0);
    bumpTotal = clamp((sp1.y * 0.85 + sp2.y * 0.55) * speckleZone, 0.0, 1.0);

    float reveal = smoothstep(0.32, 0.86, vBloomLocal);
    spotTotal *= reveal;
    bumpTotal *= reveal;

    vec3 papillaColor = toLinear(vec3(0.28, 0.010, 0.11));
    baseCol = mix(baseCol, papillaColor, spotTotal * 0.84);
  }

  // Perturb surface normal from veins, velvet nap & raised papillae
  vec3 bumpOffset = vec3(
    (fineNoise - 0.5) * 0.10 + (primaryVeins - 0.5) * 0.08 * sign(u),
    (velvetGrain - 0.5) * 0.09 + bumpTotal * 0.22,
    (organicNoise - 0.5) * 0.06
  );
  N = normalize(N + bumpOffset * 0.48 * uDetailLevel);

  // ---------------------------------------------------------------------------
  // 4. CINEMATIC VELVET LIGHTING, SUBSURFACE TRANSLUCENCY & INTER-PETAL AO
  // ---------------------------------------------------------------------------
  vec3 Lkey  = normalize(uKeyLightPos - vWorldPos);
  vec3 Lrim  = normalize(uRimLightPos - vWorldPos);
  vec3 Lfill = normalize(uFillLightPos - vWorldPos);

  float wrapKey  = clamp((dot(N, Lkey) + 0.30) / 1.30, 0.0, 1.0);
  float wrapRim  = clamp((dot(N, Lrim) + 0.20) / 1.20, 0.0, 1.0);
  float wrapFill = clamp((dot(N, Lfill) + 0.40) / 1.40, 0.0, 1.0);

  vec3 keyLightCol  = vec3(1.18, 1.06, 1.10);
  vec3 rimLightCol  = toLinear(vec3(1.00, 0.44, 0.80)) * 0.95;
  vec3 fillLightCol = toLinear(vec3(0.75, 0.22, 0.52)) * 0.36;
  vec3 ambientCol   = toLinear(vec3(0.22, 0.04, 0.14)) * 0.65;

  vec3 lit = baseCol * (ambientCol + keyLightCol * wrapKey + rimLightCol * wrapRim * 0.50 + fillLightCol * wrapFill);

  // Soft warm golden inner-throat bounce from golden pollen anthers
  float stamenGlow = exp(-v * 5.2) * smoothstep(0.45, 1.0, vBloomLocal);
  lit += toLinear(vec3(0.95, 0.68, 0.18)) * stamenGlow * 0.14 * (0.4 + 0.6 * wrapKey);

  // Plush Velvet / Charlie Grazing Sheen (silky luminous pink crest highlights)
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndotv, 2.9);
  vec3 velvetSheenColor = mix(toLinear(vec3(1.00, 0.32, 0.72)), toLinear(vec3(1.00, 0.74, 0.90)), marginMask);
  float sheenStrength = (0.28 + 0.36 * marginMask) * (0.42 + 0.58 * wrapKey + 0.30 * wrapRim);
  lit += velvetSheenColor * fresnel * sheenStrength;

  // Backlit Subsurface Scattering (SSS) glowing magenta-pink through thinner margins
  vec3 backKeyDir = normalize(-Lkey + N * 0.36);
  vec3 backRimDir = normalize(-Lrim + N * 0.32);
  float sssKey = pow(clamp(dot(V, backKeyDir), 0.0, 1.0), 2.8);
  float sssRim = pow(clamp(dot(V, backRimDir), 0.0, 1.0), 2.3);
  float translucency = (1.0 - vThickness * 0.74);
  vec3 sssTint = mix(toLinear(vec3(1.00, 0.08, 0.48)), toLinear(vec3(1.00, 0.45, 0.76)), marginMask);
  lit += sssTint * (sssKey * 0.32 + sssRim * 0.55 + 0.12 * wrapRim) * translucency * (1.0 - spotTotal * 0.65);

  // Delicate glossy micro-specular along curved velvet crests & raised papillae
  vec3 Hkey = normalize(Lkey + V);
  float specBroad = pow(max(dot(N, Hkey), 0.0), 26.0) * 0.08;
  float specTight = pow(max(dot(N, Hkey), 0.0), 110.0) * (0.06 + 0.16 * bumpTotal + 0.05 * midribStripe);
  lit += toLinear(vec3(1.0, 0.78, 0.92)) * (specBroad + specTight);

  // Rich Natural Ambient Occlusion: dramatic deep throat & overlapping whorl shadows
  float throatAO = mix(0.24, 1.0, smoothstep(0.0, 0.32, v));
  float whorlOverlapAO = mix(1.0, mix(0.56, 1.0, smoothstep(0.08, 0.54, v)), uWhorl);
  float midribAO = 1.0 - 0.14 * exp(-absU * absU * 42.0) * sin(v * 3.14159);
  lit *= throatAO * whorlOverlapAO * midribAO;

  // Crisp delicate luminous pink rim highlight along the very edge
  float crispRim = pow(1.0 - ndotv, 4.5) * (0.30 + 0.70 * marginMask);
  lit += toLinear(vec3(1.0, 0.46, 0.80)) * crispRim * 0.38;

  gl_FragColor = vec4(lit, 1.0);
}
