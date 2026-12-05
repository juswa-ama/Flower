// Vertex shader for Stargazer lily petals with exact finite-difference normals
// (Prepended with petalCommon.glsl at compile time)

varying vec2 vPetalUv;      // x: u in [-1, 1], y: v in [0, 1]
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vViewDir;
varying float vThickness;
varying float vBloomLocal;

void main() {
  // Base plane geometry encodes u in position.x [-1, 1] and v in position.y [0, 1]
  float u = position.x;
  float v = position.y;

  PetalSample center = evalPetalSample(u, v);

  // Finite-difference tangent & bitangent for razor-accurate ruffled normals
  float du = 0.014;
  float dv = 0.012;
  vec3 posU1 = evalPetalSample(min(1.0, u + du), v).position;
  vec3 posU0 = evalPetalSample(max(-1.0, u - du), v).position;
  vec3 posV1 = evalPetalSample(u, min(1.0, v + dv)).position;
  vec3 posV0 = evalPetalSample(u, max(0.0, v - dv)).position;

  vec3 dPdu = posU1 - posU0;
  vec3 dPdv = posV1 - posV0;

  // Ensure normal points out of the upper/inner flower face (matching spineNormal)
  vec3 localNormal = normalize(cross(dPdv, dPdu));
  if (dot(localNormal, center.spineNormal) < 0.0) {
    localNormal = -localNormal;
  }

  vec4 worldPos = modelMatrix * vec4(center.position, 1.0);
  vWorldPos = worldPos.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * localNormal);
  vViewDir = normalize(cameraPosition - worldPos.xyz);
  vPetalUv = vec2(u, v);
  vBloomLocal = uBloom;

  // Thin outer edges & tip allow warm backlit subsurface translucency
  float edgeThin = smoothstep(0.35, 1.0, abs(u));
  float tipThin = smoothstep(0.45, 1.0, v);
  float midribThick = exp(-u * u * 16.0) * (1.0 - v * 0.65);
  vThickness = clamp(0.85 - 0.52 * edgeThin - 0.25 * tipThin + 0.35 * midribThick, 0.10, 1.0);

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
