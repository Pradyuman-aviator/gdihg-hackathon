// Rolling frame-time governor that adapts DPR, selective bloom, and particle
// draw count to keep Desktop ~60 FPS and Mobile >= 30 FPS automatically.

// `dpr` is the page's devicePixelRatio, which a worker does not have.
export function createAdaptiveQualityManager({ isMobile = false, dpr = 1, onChange } = {}) {
  const weak = (navigator.deviceMemory && navigator.deviceMemory <= 2)
    || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);

  let tier = weak || isMobile ? 'medium' : 'high';
  let sumMs = 0;
  let frames = 0;
  let slowFrames = 0;
  let lastApply = performance.now();

  const settingsFor = t => {
    const nativePr = Math.min(dpr || 1, isMobile ? 1.25 : 1.5);
    if (t === 'low') {
      return {
        tier: 'low',
        pixelRatio: isMobile ? 0.9 : 1.0,
        bloom: false,
        particleRatio: 0.45,
      };
    }
    if (t === 'medium') {
      return {
        tier: 'medium',
        pixelRatio: Math.min(nativePr, isMobile ? 1.05 : 1.25),
        bloom: !weak,
        particleRatio: 0.72,
      };
    }
    return {
      tier: 'high',
      pixelRatio: nativePr,
      bloom: true,
      particleRatio: 1.0,
    };
  };

  let current = settingsFor(tier);

  return {
    getCurrent() {
      return current;
    },
    forceLite() {
      if (tier === 'low') return;
      tier = 'low';
      current = settingsFor('low');
      onChange?.(current);
    },
    sample(dtSeconds) {
      const ms = dtSeconds * 1000;
      if (ms > 220) return; // Ignore tab switches / pauses.
      sumMs += ms;
      frames++;
      if (ms > 36) slowFrames++;

      if (frames < 75) return;
      const avg = sumMs / frames;
      const slowShare = slowFrames / frames;
      const now = performance.now();
      sumMs = 0;
      frames = 0;
      slowFrames = 0;

      if (now - lastApply < 2500) return;
      if ((avg > 28 || slowShare > 0.25) && tier !== 'low') {
        tier = tier === 'high' ? 'medium' : 'low';
        current = settingsFor(tier);
        lastApply = now;
        onChange?.(current);
      } else if (avg < 15 && slowShare === 0 && !weak && !isMobile && tier === 'medium') {
        tier = 'high';
        current = settingsFor('high');
        lastApply = now;
        onChange?.(current);
      }
    },
  };
}
