/**
 * Choreographs the 4-phase, ~8.8-second BLOOM.exe opening sequence,
 * followed by continuous organic idle animation.
 */

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smooth(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t) {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

export const TOTAL_BLOOM_DURATION = 8.8;

export function createBloomTimeline() {
  let seqTime = 0;
  let idleTime = 0;
  let paused = false;

  function computeState() {
    // Phase 1: Initialization (0.0s -> 1.2s)
    // Phase 2: Stem & Leaves Generation (0.9s -> 3.6s)
    const stemProgress = easeOutCubic(clamp01((seqTime - 0.85) / 2.25));
    const leafProgress = smooth(1.45, 3.85, seqTime);

    // Phase 3: Flower Formation — 6 staggered petals unfold (3.0s -> 7.4s)
    const bloomProgress = smooth(2.95, 7.35, seqTime);

    // Phase 4: Final Beauty — golden stamens, pollen, typography (5.8s -> 8.8s)
    const stamenProgress = smooth(5.55, 7.65, seqTime);
    const pollenProgress = smooth(6.35, 8.60, seqTime);
    const titleProgress = smooth(6.60, 8.50, seqTime);

    let phase = 1;
    if (seqTime >= 6.2) phase = 4;
    else if (seqTime >= 3.0) phase = 3;
    else if (seqTime >= 0.9) phase = 2;

    const isComplete = seqTime >= TOTAL_BLOOM_DURATION;

    return {
      seqTime,
      idleTime,
      phase,
      isComplete,
      stemProgress,
      leafProgress,
      bloomProgress,
      stamenProgress,
      pollenProgress,
      titleProgress,
    };
  }

  return {
    step(dt) {
      const safeDt = Math.min(dt, 0.05);
      if (!paused) {
        seqTime += safeDt;
        idleTime += safeDt;
      }
      return computeState();
    },
    getState() {
      return computeState();
    },
    replay() {
      seqTime = 0;
      paused = false;
    },
    setPaused(value) {
      paused = Boolean(value);
    },
    togglePause() {
      paused = !paused;
      return paused;
    },
    isPaused() {
      return paused;
    },
  };
}
