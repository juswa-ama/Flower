import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createLilyFlower } from './flower.js';
import { createAtmosphericParticles } from './particles.js';

const AURA_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AURA_FRAG = `
  precision highp float;
  uniform float uIntensity;
  varying vec2 vUv;

  void main() {
    // Whisper-subtle dark rose depth aura behind flower silhouette — preserves pure black void
    vec2 p = (vUv - vec2(0.50, 0.55)) * vec2(1.15, 1.0);
    float d = length(p);
    float glow = exp(-d * d * 11.5) * 0.036;
    float halo = exp(-d * d * 4.0) * 0.010;
    vec3 col = vec3(0.42, 0.015, 0.16) * glow + vec3(0.12, 0.006, 0.08) * halo;
    gl_FragColor = vec4(col * uIntensity, 1.0);
  }
`;

const QUALITY_PROFILES = {
  LOW:   { maxDpr: 1.15, bloomStrength: 0.24, bloomRadius: 0.55, bloomThreshold: 0.62 },
  HIGH:  { maxDpr: 1.75, bloomStrength: 0.34, bloomRadius: 0.68, bloomThreshold: 0.55 },
  ULTRA: { maxDpr: 3.0, bloomStrength: 0.38, bloomRadius: 0.72, bloomThreshold: 0.52 },
};

/**
 * Manages the Three.js WebGL stage, studio lighting, subtle UnrealBloom post-processing,
 * atmospheric backdrop glow, pointer parallax, and quality presets.
 */
export function createBloomScene(container, initialQuality = 'HIGH') {
  let quality = initialQuality;
  let profile = QUALITY_PROFILES[quality] || QUALITY_PROFILES.HIGH;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000000');

  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);

  function computeCameraZ(w, h) {
    const aspect = w / Math.max(h, 1);
    // Ensures all 6 petals fit inside the right half with generous black margins at any screen ratio
    return Math.max(10.5, 7.15 / Math.max(aspect, 0.44));
  }

  // Camera framed so the hero pink lily sits cleanly below the top toolbar and above the bottom text
  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
  const baseCamPos = new THREE.Vector3(0.04, -0.22, computeCameraZ(width, height));
  const baseLookAt = new THREE.Vector3(-0.04, -0.52, 0.0);
  camera.position.copy(baseCamPos);
  camera.lookAt(baseLookAt);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  let pixelRatio = Math.min(window.devicePixelRatio || 1, profile.maxDpr);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height);
  container.appendChild(renderer.domElement);

  // Post-processing composer for tasteful gallery-grade soft pink bloom
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    profile.bloomStrength,
    profile.bloomRadius,
    profile.bloomThreshold
  );
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  // Studio botanical light rig (shared coordinates drive custom petal/leaf GLSL shaders)
  const lights = {
    keyPos: new THREE.Vector3(3.6, 4.4, 6.2),
    rimPos: new THREE.Vector3(-4.2, 3.2, -4.6),
    fillPos: new THREE.Vector3(-2.6, -2.2, 4.2),
  };

  const ambientLight = new THREE.AmbientLight('#361428', 0.85);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight('#fff2f8', 2.0);
  keyLight.position.copy(lights.keyPos);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight('#ff5cb8', 3.4, 18, 1.5);
  rimLight.position.copy(lights.rimPos);
  scene.add(rimLight);

  const fillLight = new THREE.PointLight('#9e3674', 1.4, 14, 1.6);
  fillLight.position.copy(lights.fillPos);
  scene.add(fillLight);

  // Subtle dark rose atmospheric aura directly behind the flower silhouette
  const auraGeo = new THREE.PlaneGeometry(14, 14);
  const auraUniforms = { uIntensity: { value: 0 } };
  const auraMat = new THREE.ShaderMaterial({
    vertexShader: AURA_VERT,
    fragmentShader: AURA_FRAG,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: auraUniforms,
  });
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraMesh.position.set(0, 0.25, -3.4);
  scene.add(auraMesh);

  let flower = createLilyFlower(lights, quality);
  let particles = createAtmosphericParticles(quality);
  scene.add(flower.root);
  scene.add(particles.points);

  // Subtle interactive pointer parallax (smooth damped camera orbit)
  const pointerTarget = { x: 0, y: 0 };
  const pointerCurrent = { x: 0, y: 0 };

  const onPointerMove = (e) => {
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerTarget.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    pointerTarget.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
  };
  const onPointerLeave = () => {
    pointerTarget.x = 0;
    pointerTarget.y = 0;
  };
  container.addEventListener('pointermove', onPointerMove);
  container.addEventListener('pointerleave', onPointerLeave);

  function resize() {
    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    pixelRatio = Math.min(window.devicePixelRatio || 1, profile.maxDpr);
    camera.aspect = w / h;
    baseCamPos.z = computeCameraZ(w, h);
    camera.updateProjectionMatrix();

    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  }

  function setQuality(nextQuality) {
    if (!QUALITY_PROFILES[nextQuality] || nextQuality === quality) return;
    quality = nextQuality;
    profile = QUALITY_PROFILES[quality];

    // Rebuild flower & particles cleanly with zero leaks
    scene.remove(flower.root);
    flower.dispose();
    scene.remove(particles.points);
    particles.dispose();

    flower = createLilyFlower(lights, quality);
    particles = createAtmosphericParticles(quality);
    scene.add(flower.root);
    scene.add(particles.points);

    bloomPass.strength = profile.bloomStrength;
    bloomPass.radius = profile.bloomRadius;
    bloomPass.threshold = profile.bloomThreshold;
    resize();
  }

  function render(elapsedTime, state) {
    // Gentle living breathing camera + smooth pointer parallax
    pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * 0.045;
    pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * 0.045;

    const camDriftX = Math.sin(elapsedTime * 0.28) * 0.14 + pointerCurrent.x * 0.55;
    const camDriftY = Math.cos(elapsedTime * 0.22) * 0.08 - pointerCurrent.y * 0.32;

    // Slight cinematic push-in during blooming sequence
    const introPull = (1.0 - state.bloomProgress) * 0.55;
    camera.position.set(
      baseCamPos.x + camDriftX,
      baseCamPos.y + camDriftY,
      baseCamPos.z + introPull
    );
    camera.lookAt(baseLookAt);

    auraUniforms.uIntensity.value = 0.22 + 0.78 * state.bloomProgress;
    flower.update(elapsedTime, state);
    particles.update(elapsedTime, state.pollenProgress, pixelRatio);

    composer.render();
  }

  function dispose() {
    container.removeEventListener('pointermove', onPointerMove);
    container.removeEventListener('pointerleave', onPointerLeave);
    flower.dispose();
    particles.dispose();
    auraGeo.dispose();
    auraMat.dispose();
    composer.dispose();
    renderer.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  }

  return {
    render,
    resize,
    setQuality,
    getFibreCount: () => flower.totalFibres,
    getQuality: () => quality,
    dispose,
  };
}
