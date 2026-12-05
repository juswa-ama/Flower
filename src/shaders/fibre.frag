// Fragment shader for thousands of delicate silky hair-like petal cilia / fibres
// True Linear-Space rendering so fibres glow luminous hot-pink/rose without blowing out to white.

precision highp float;

uniform float uTime;
uniform float uBloom;

varying float vT;
varying float vSide;
varying float vEdgeFactor;
varying float vPhase;
varying float vViewRim;

vec3 toLinear(vec3 srgb) {
  return pow(max(srgb, vec3(0.0)), vec3(2.2));
}

void main() {
  float across = 1.0 - abs(vSide);
  float softCore = smoothstep(0.0, 0.72, across);

  // Sumptuous hot-pink root -> rose mid -> luminous soft blush-pink gossamer tip
  vec3 rootPink = toLinear(vec3(0.88, 0.08, 0.44));
  vec3 midRose  = toLinear(vec3(0.98, 0.32, 0.68));
  vec3 tipBlush = toLinear(vec3(1.00, 0.76, 0.90));

  vec3 col = mix(rootPink, midRose, smoothstep(0.0, 0.55, vT));
  col = mix(col, tipBlush, smoothstep(0.48, 1.0, vT));

  // Gentle organic shimmer catching rim light
  float glint = 0.78 + 0.26 * sin(uTime * 1.55 + vPhase * 2.3);
  col *= (0.72 + 0.42 * vViewRim) * glint;

  // Whisper-soft taper at root and gossamer tip
  float tipFade = 1.0 - smoothstep(0.55, 1.0, vT);
  float rootFade = smoothstep(0.0, 0.16, vT);
  float alpha = softCore * tipFade * rootFade * mix(0.18, 0.46, vEdgeFactor) * smoothstep(0.26, 0.86, uBloom);

  if (alpha < 0.008) discard;
  gl_FragColor = vec4(col, alpha);
}
