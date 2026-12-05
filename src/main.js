import './style.css';
import { createBloomScene } from './scene.js';
import { createBloomTimeline } from './animation.js';

function bootstrap() {
  const canvasHost = document.getElementById('canvas-host');
  const bloomScene = createBloomScene(canvasHost, 'ULTRA');
  const timeline = createBloomTimeline();

  window.addEventListener('keydown', (event) => {
    if (event.key === 'r' || event.key === 'R') timeline.replay();
  });

  const onResize = () => bloomScene.resize();
  window.addEventListener('resize', onResize);

  let rafId = 0;
  let lastTime = performance.now();

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    const state = timeline.step(dt);
    bloomScene.render(state.idleTime, state);
  }

  rafId = requestAnimationFrame(frame);

  window.addEventListener('beforeunload', () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    bloomScene.dispose();
  });
}

bootstrap();
