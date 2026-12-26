let sharedPlaybackCtx = null;

function getSharedPlaybackContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedPlaybackCtx || sharedPlaybackCtx.state === 'closed') {
    sharedPlaybackCtx = new AudioCtx();
  }
  if (sharedPlaybackCtx.state === 'suspended') {
    sharedPlaybackCtx.resume().catch(() => {});
  }
  return sharedPlaybackCtx;
}

/**
 * Emits a smooth 0..1 cadence envelope for fallback browser speechSynthesis playback
 * where direct Web Audio node sampling is unavailable.
 */
export function startSyntheticSpeechEnvelope(onLevel) {
  if (typeof window === 'undefined' || typeof requestAnimationFrame !== 'function') {
    onLevel?.(0.45);
    return () => onLevel?.(0);
  }
  let rafId = 0;
  let active = true;
  const startMs = performance.now();

  const tick = (now) => {
    if (!active) return;
    const t = (now - startMs) / 1000;
    const syllable = Math.abs(Math.sin(t * 7.2)) * 0.42 + Math.abs(Math.sin(t * 3.1)) * 0.28 + 0.14;
    onLevel?.(Math.min(0.95, Math.max(0.08, syllable)));
    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);
  return () => {
    active = false;
    cancelAnimationFrame(rafId);
    onLevel?.(0);
  };
}

/**
 * Attaches an AnalyserNode to a fresh HTMLAudioElement (same-origin / blob URL)
 * to extract a real-time 0..1 RMS envelope for reactive UI orbs.
 * Gracefully falls back to a cadenced speech envelope if Web Audio routing is restricted.
 */
export function startMediaElementEnvelope(audioEl, onLevel) {
  if (!audioEl) {
    return () => onLevel?.(0);
  }

  let ctx = null;
  let source = null;
  let analyser = null;
  let rafId = 0;
  let active = true;

  try {
    ctx = getSharedPlaybackContext();
    if (!ctx) {
      return startSyntheticSpeechEnvelope(onLevel);
    }
    source = ctx.createMediaElementSource(audioEl);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.65;
    source.connect(analyser);
    analyser.connect(ctx.destination);

    const buf = new Uint8Array(analyser.frequencyBinCount);
    const sample = () => {
      if (!active || !analyser) return;
      analyser.getByteTimeDomainData(buf);
      let sumSq = 0;
      for (let i = 0; i < buf.length; i += 1) {
        const norm = (buf[i] - 128) / 128;
        sumSq += norm * norm;
      }
      const rms = Math.sqrt(sumSq / buf.length);
      onLevel?.(Math.min(1, Math.max(0, rms * 3.8)));
      rafId = requestAnimationFrame(sample);
    };
    rafId = requestAnimationFrame(sample);

    return () => {
      active = false;
      cancelAnimationFrame(rafId);
      try {
        source?.disconnect();
        analyser?.disconnect();
      } catch {
        // ignore Web Audio teardown errors
      }
      onLevel?.(0);
    };
  } catch {
    return startSyntheticSpeechEnvelope(onLevel);
  }
}
