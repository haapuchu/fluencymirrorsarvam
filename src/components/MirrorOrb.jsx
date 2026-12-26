import React, { useMemo } from 'react';
import { Orb } from 'orb-ui';
import { SarvamLogomark } from './SarvamBrand.jsx';

const CAPTURE_RADIAL_APPEARANCE = {
  deepColor: '#090D16',
  cobaltColor: '#1D4ED8',
  aquaColor: '#38BDF8',
  paleColor: '#E0F2FE',
  membraneColor: '#60A5FA',
  seamColor: '#FFFFFF',
};

const AGENT_RADIAL_APPEARANCE = {
  deepColor: '#09090B',
  cobaltColor: '#1D4ED8',
  aquaColor: '#14B8A6',
  paleColor: '#CCFBF1',
  membraneColor: '#2DD4BF',
  seamColor: '#FFFFFF',
};

/**
 * Editorial Sarvam-themed reactive voice orb powered by orb-ui's WebGL radial shader
 * framed inside a minimalist precision optical aperture ring.
 */
export function MirrorOrb({
  mode = 'capture', // 'capture' | 'agent'
  state = 'idle', // 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'error'
  inputVolume = 0, // normalized 0..1
  outputVolume = 0, // normalized 0..1
  freezeAlert = false,
  cutOffAlert = false,
  size = 176,
  showFooterBadge = false,
  label = '',
  className = '',
}) {
  const clampedIn = Math.max(0, Math.min(1, Number(inputVolume) || 0));
  const clampedOut = Math.max(0, Math.min(1, Number(outputVolume) || 0));

  const orbTheme = useMemo(
    () => ({
      name: 'radial',
      preset: mode === 'agent' ? 'expressive' : 'balanced',
      appearance: mode === 'agent' ? AGENT_RADIAL_APPEARANCE : CAPTURE_RADIAL_APPEARANCE,
      geometry: {
        diameterRatio: 1,
        controlRatio: 0.16,
      },
      motion: {
        activityRiseMs: 140,
        activityFallMs: 320,
        stateTransitionMs: 520,
      },
    }),
    [mode]
  );

  const ringVisual = useMemo(() => {
    if (cutOffAlert || (mode === 'capture' && state === 'speaking')) {
      return {
        borderClass: 'border-rose-500/80',
        haloColor: 'rgba(225, 29, 72, 0.20)',
        tickColor: '#e11d48',
        pillClass: 'bg-rose-50 border-rose-200 text-rose-800',
        defaultLabel: 'Cut-Me-Off Speaking',
      };
    }
    if (freezeAlert) {
      return {
        borderClass: 'border-amber-500/90',
        haloColor: 'rgba(245, 158, 11, 0.24)',
        tickColor: '#d97706',
        pillClass: 'bg-amber-50 border-amber-200 text-amber-800',
        defaultLabel: 'Cadence Stall (>1.2s)',
      };
    }
    if (state === 'speaking') {
      return {
        borderClass: 'border-emerald-500/75',
        haloColor: `rgba(16, 185, 129, ${(0.14 + clampedOut * 0.18).toFixed(2)})`,
        tickColor: '#059669',
        pillClass: 'bg-emerald-50 border-emerald-200 text-emerald-800',
        defaultLabel: 'Counterpart Speaking',
      };
    }
    if (state === 'listening') {
      return {
        borderClass: 'border-blue-500/75',
        haloColor: `rgba(37, 99, 235, ${(0.12 + clampedIn * 0.2).toFixed(2)})`,
        tickColor: '#2563eb',
        pillClass: 'bg-blue-50 border-blue-200 text-blue-800',
        defaultLabel: 'Listening · 16 kHz PCM',
      };
    }
    if (state === 'thinking' || state === 'connecting') {
      return {
        borderClass: 'border-indigo-400/80',
        haloColor: 'rgba(79, 70, 229, 0.16)',
        tickColor: '#4f46e5',
        pillClass: 'bg-indigo-50 border-indigo-200 text-indigo-800',
        defaultLabel: state === 'connecting' ? 'Arming Audio' : 'Evaluating Turn',
      };
    }
    return {
      borderClass: 'border-zinc-300/90',
      haloColor: 'rgba(15, 23, 42, 0.08)',
      tickColor: '#71717a',
      pillClass: 'bg-slate-100 border-zinc-200 text-zinc-700',
      defaultLabel: 'Mirror Standby',
    };
  }, [clampedIn, clampedOut, cutOffAlert, freezeAlert, mode, state]);

  const outerSize = size;
  const orbCanvasSize = Math.max(56, Math.round(size * 0.88));
  const statusLabel = label || ringVisual.defaultLabel;

  return (
    <div className={`inline-flex flex-col items-center gap-2.5 select-none ${className}`}>
      <div
        className={`relative flex items-center justify-center rounded-full bg-white/95 border transition-all duration-300 ${ringVisual.borderClass}`}
        style={{
          width: `${outerSize}px`,
          height: `${outerSize}px`,
          boxShadow: `0 14px 34px -10px ${ringVisual.haloColor}, inset 0 1px 0 rgba(255,255,255,0.9)`,
        }}
      >
        {/* Minimalist optical dial hairlines */}
        <svg
          viewBox="0 0 120 120"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx="60"
            cy="60"
            r="57.5"
            fill="none"
            stroke={ringVisual.tickColor}
            strokeWidth="0.65"
            strokeOpacity="0.32"
            strokeDasharray="1.2 4.8"
          />
          <circle
            cx="60"
            cy="60"
            r="53"
            fill="none"
            stroke={ringVisual.tickColor}
            strokeWidth="0.5"
            strokeOpacity="0.18"
          />
        </svg>

        {/* WebGL Radial Shader Orb */}
        <div
          className="relative flex items-center justify-center rounded-full overflow-hidden ring-1 ring-black/10"
          style={{
            width: `${orbCanvasSize}px`,
            height: `${orbCanvasSize}px`,
          }}
        >
          <Orb
            theme={orbTheme}
            size={orbCanvasSize}
            interactive={false}
            signal={{
              state,
              inputVolume: clampedIn,
              outputVolume: clampedOut,
            }}
            style={{
              '--orb-ui-radial-control-surround': 'transparent',
            }}
            aria-label={statusLabel}
          />
        </div>

        {/* Subtle bezel mark anchored cleanly outside the glass edge */}
        <span
          className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-white border border-zinc-200/90 shadow-sm flex items-center justify-center"
          title="Powered by Sarvam AI"
        >
          <SarvamLogomark tone="dark" size={11} />
        </span>
      </div>

      {showFooterBadge && (
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-colors ${ringVisual.pillClass}`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              freezeAlert
                ? 'bg-amber-500 animate-pulse'
                : cutOffAlert
                  ? 'bg-rose-600 animate-pulse'
                  : state === 'listening'
                    ? 'bg-blue-600 animate-pulse'
                    : state === 'speaking'
                      ? 'bg-emerald-500 animate-pulse'
                      : 'bg-zinc-400'
            }`}
          />
          <span>{statusLabel}</span>
        </span>
      )}
    </div>
  );
}
