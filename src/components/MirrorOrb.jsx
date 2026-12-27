import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Orb } from 'orb-ui';
import { SarvamLogomark } from './SarvamBrand.jsx';

const PALETTES = {
  capture: {
    deep: [9 / 255, 13 / 255, 22 / 255],
    cobalt: [29 / 255, 78 / 255, 216 / 255],
    aqua: [56 / 255, 189 / 255, 248 / 255],
    pale: [224 / 255, 242 / 255, 254 / 255],
    membrane: [96 / 255, 165 / 255, 250 / 255],
    haloRgb: '37, 99, 235',
  },
  agent: {
    deep: [9 / 255, 9 / 255, 11 / 255],
    cobalt: [29 / 255, 78 / 255, 216 / 255],
    aqua: [20 / 255, 184 / 255, 166 / 255],
    pale: [204 / 255, 251 / 255, 241 / 255],
    membrane: [45 / 255, 212 / 255, 191 / 255],
    haloRgb: '16, 185, 129',
  },
};

const VERTEX_SHADER = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform float u_rotation;
uniform float u_audio;
uniform float u_freeze;
uniform float u_cutoff;
uniform float u_speaking;

uniform vec3 u_deep;
uniform vec3 u_cobalt;
uniform vec3 u_aqua;
uniform vec3 u_pale;
uniform vec3 u_membrane;

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  vec2 p = (uv - 0.5) * 2.0;
  float radius = length(p);
  float edge = 1.0 - smoothstep(0.992, 1.0, radius);

  if (edge <= 0.0) discard;

  float angle = atan(p.y, p.x);

  // Noticeable voice-reactive fluid distortion across all 4 radial lobes
  float warpStrength = 0.036 + u_audio * 0.21 + u_speaking * 0.04;
  float angularWarp =
    sin(angle * 3.0 - u_time * (0.72 + u_audio * 1.4) + radius * 2.3) +
    0.52 * sin(angle * 5.0 + u_time * (0.45 + u_audio * 1.1) - radius * 3.9) +
    0.26 * sin(angle * 8.0 - u_time * 0.35 + radius * 5.4);

  float phase = angle - 1.78 - u_rotation + angularWarp * warpStrength * (0.22 + radius * 0.85);
  float lobeField = cos(phase * 2.0);
  float darkMix = smoothstep(-0.06, 0.36, lobeField);

  vec3 activeDeep = u_deep;
  vec3 activeCobalt = mix(u_cobalt, vec3(0.75, 0.14, 0.28), u_cutoff * 0.72);
  vec3 activeAqua = mix(u_aqua, vec3(0.96, 0.62, 0.04), u_freeze * 0.78);
  activeAqua = mix(activeAqua, vec3(0.98, 0.44, 0.52), u_cutoff * 0.72);

  float radialPulse = 0.5 + 0.5 * sin(radius * (3.2 + u_audio * 2.6) - u_time * (0.4 + u_audio * 2.2));
  vec3 darkColor = mix(activeCobalt, activeDeep, 0.38 + 0.38 * radius);
  float darkRay = pow(max(lobeField, 0.0), 9.0);
  darkColor = mix(darkColor, activeAqua, darkRay * (0.22 + radialPulse * (0.22 + u_audio * 0.35)));

  vec3 lightColor = mix(u_pale, activeAqua, 0.46 + 0.24 * sin(radius * 3.5 + phase * 2.0));
  float lightRay = pow(max(-lobeField, 0.0), 4.5);
  lightColor = mix(lightColor, activeCobalt, lightRay * (0.26 + u_audio * 0.16));

  vec3 color = mix(lightColor, darkColor, darkMix);

  // Traveling energy streaks
  float secondaryRay = 0.5 + 0.5 * sin(phase * 6.0 + radius * 2.0 - u_time * (0.55 + u_audio * 1.4));
  float rayStrength = (0.065 + u_audio * 0.16) * (0.25 + radius * 0.75);
  color = mix(color, u_pale, secondaryRay * rayStrength * 0.42);

  // Active translucent outer acoustic membrane pulled dynamically by voice envelope
  float rimWave =
    0.055 * sin(angle * 3.0 + u_time * 1.5) +
    0.035 * sin(angle * 5.0 - u_time * 1.05 + 1.4) +
    0.022 * sin(angle * 7.0 + u_time * 0.75 - 0.8);
  rimWave *= (1.0 + u_audio * 1.15);
  float rimInner = 0.85 + rimWave - u_audio * 0.25;
  float rim = smoothstep(rimInner - 0.025, rimInner + 0.015, radius);
  float rimStrength = rim * (0.28 + u_audio * 0.48);

  vec3 memTone = mix(u_membrane, vec3(0.96, 0.62, 0.04), u_freeze * 0.85);
  memTone = mix(memTone, vec3(0.96, 0.25, 0.37), u_cutoff * 0.85);
  vec3 membrane = mix(memTone, u_pale, smoothstep(0.76, 1.0, radius) * (1.0 - u_freeze * 0.6 - u_cutoff * 0.6));
  color = mix(color, membrane, clamp(rimStrength, 0.0, 0.82));

  // Crisp luminous seam ribbons
  float seamDirection = max(0.0, -sin(phase * 2.0));
  float seamExponent = mix(26.0, 2.8, smoothstep(0.05, 1.0, radius));
  float seam = pow(seamDirection, seamExponent) * (0.76 + radius * 0.24 + u_audio * 0.22);
  color = mix(color, vec3(0.99, 0.995, 1.0), clamp(seam, 0.0, 0.96));

  gl_FragColor = vec4(color * edge, edge);
}
`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

function setupRadialWebGL(canvas, cssSize, palette) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const prog = gl.createProgram();
  const buf = gl.createBuffer();
  if (!prog || !buf) {
    if (prog) gl.deleteProgram(prog);
    if (buf) gl.deleteBuffer(buf);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    gl.deleteBuffer(buf);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  const posLoc = gl.getAttribLocation(prog, 'a_position');
  const uRes = gl.getUniformLocation(prog, 'u_resolution');
  const uTime = gl.getUniformLocation(prog, 'u_time');
  const uRot = gl.getUniformLocation(prog, 'u_rotation');
  const uAudio = gl.getUniformLocation(prog, 'u_audio');
  const uFreeze = gl.getUniformLocation(prog, 'u_freeze');
  const uCutoff = gl.getUniformLocation(prog, 'u_cutoff');
  const uSpeaking = gl.getUniformLocation(prog, 'u_speaking');
  const uDeep = gl.getUniformLocation(prog, 'u_deep');
  const uCobalt = gl.getUniformLocation(prog, 'u_cobalt');
  const uAqua = gl.getUniformLocation(prog, 'u_aqua');
  const uPale = gl.getUniformLocation(prog, 'u_pale');
  const uMembrane = gl.getUniformLocation(prog, 'u_membrane');

  const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
  const px = Math.max(1, Math.round(cssSize * dpr));
  canvas.width = px;
  canvas.height = px;
  gl.viewport(0, 0, px, px);

  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  gl.uniform2f(uRes, px, px);
  gl.uniform3fv(uDeep, palette.deep);
  gl.uniform3fv(uCobalt, palette.cobalt);
  gl.uniform3fv(uAqua, palette.aqua);
  gl.uniform3fv(uPale, palette.pale);
  gl.uniform3fv(uMembrane, palette.membrane);

  return {
    draw(timeVal, rotVal, audioVal, freezeVal, cutoffVal, speakingVal) {
      gl.uniform1f(uTime, timeVal);
      gl.uniform1f(uRot, rotVal);
      gl.uniform1f(uAudio, audioVal);
      gl.uniform1f(uFreeze, freezeVal);
      gl.uniform1f(uCutoff, cutoffVal);
      gl.uniform1f(uSpeaking, speakingVal);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    },
    destroy() {
      gl.deleteProgram(prog);
      gl.deleteBuffer(buf);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    },
  };
}

/**
 * Editorial Sarvam-themed reactive voice orb powered by orb-ui's signal lifecycle
 * and a custom continuous WebGL fluid radial shader that responds smoothly at 60fps
 * to user microphone speech and Bulbul output audio (even when OS reduced-motion is set).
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
  const palette = mode === 'agent' ? PALETTES.agent : PALETTES.capture;
  const clampedIn = Math.max(0, Math.min(1, Number(inputVolume) || 0));
  const clampedOut = Math.max(0, Math.min(1, Number(outputVolume) || 0));

  const orbCanvasSize = Math.max(56, Math.round(size * 0.88));
  const canvasRef = useRef(null);
  const lensRef = useRef(null);
  const dialRef = useRef(null);
  const frameBoxRef = useRef(null);

  const liveRef = useRef({
    state,
    inVol: clampedIn,
    outVol: clampedOut,
    freeze: Boolean(freezeAlert),
    cutoff: Boolean(cutOffAlert),
    haloRgb: palette.haloRgb,
  });

  liveRef.current = {
    state,
    inVol: clampedIn,
    outVol: clampedOut,
    freeze: Boolean(freezeAlert),
    cutoff: Boolean(cutOffAlert),
    haloRgb: palette.haloRgb,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const renderer = setupRadialWebGL(canvas, orbCanvasSize, palette);
    let rafId = 0;
    let lastTs = performance.now();
    let flowTime = 0;
    let rotAngle = 0;
    let dialDeg = 0;
    let smoothAudio = 0;
    let smoothFreeze = 0;
    let smoothCutoff = 0;
    let smoothSpeak = 0;

    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const cur = liveRef.current;
      const targetVol =
        cur.state === 'speaking'
          ? cur.outVol
          : cur.state === 'listening'
            ? cur.inVol
            : cur.state === 'thinking' || cur.state === 'connecting'
              ? 0.24 + 0.1 * Math.sin(now * 0.004)
              : 0;

      const riseAlpha = targetVol > smoothAudio ? 1 - Math.exp(-dt * 18) : 1 - Math.exp(-dt * 6.5);
      smoothAudio += (targetVol - smoothAudio) * riseAlpha;

      const targetFreeze = cur.freeze ? 1 : 0;
      const targetCutoff = cur.cutoff ? 1 : 0;
      const targetSpeak = cur.state === 'speaking' ? 1 : 0;

      smoothFreeze += (targetFreeze - smoothFreeze) * (1 - Math.exp(-dt * 8));
      smoothCutoff += (targetCutoff - smoothCutoff) * (1 - Math.exp(-dt * 10));
      smoothSpeak += (targetSpeak - smoothSpeak) * (1 - Math.exp(-dt * 6));

      // Subtle perpetual calm shimmer when idle; dynamic acceleration with voice
      const speedMul =
        cur.freeze
          ? 0.35
          : cur.state === 'speaking'
            ? 1.15 + smoothAudio * 2.1
            : cur.state === 'listening'
              ? 0.65 + smoothAudio * 2.4
              : cur.state === 'thinking' || cur.state === 'connecting'
                ? 1.1
                : 0.42;

      flowTime += dt * speedMul;
      const swayFreq = 1.1 + smoothAudio * 2.4;
      rotAngle =
        Math.sin(flowTime * 0.85) * (0.14 + smoothAudio * 0.34) +
        Math.sin(flowTime * swayFreq + 0.9) * (0.04 + smoothAudio * 0.16);
      dialDeg = (dialDeg + dt * (6 + smoothAudio * 48)) % 360;

      if (renderer) {
        renderer.draw(flowTime, rotAngle, smoothAudio, smoothFreeze, smoothCutoff, smoothSpeak);
      } else if (lensRef.current) {
        lensRef.current.style.transform = `scale(${(1 + smoothAudio * 0.1).toFixed(4)}) rotate(${(rotAngle * 40).toFixed(2)}deg)`;
      }

      if (lensRef.current && renderer) {
        lensRef.current.style.transform = `scale(${(1 + smoothAudio * 0.085).toFixed(4)})`;
      }
      if (dialRef.current) {
        dialRef.current.style.transform = `rotate(${dialDeg.toFixed(2)}deg)`;
      }
      if (frameBoxRef.current) {
        const activeHalo = cur.cutoff
          ? '225, 29, 72'
          : cur.freeze
            ? '245, 158, 11'
            : cur.haloRgb;
        const glowRadius = 18 + smoothAudio * 34;
        const glowOpacity = (0.12 + smoothAudio * 0.32).toFixed(3);
        const frameScale = (1 + smoothAudio * 0.04).toFixed(4);
        frameBoxRef.current.style.transform = `scale(${frameScale})`;
        frameBoxRef.current.style.boxShadow = `0 10px ${glowRadius.toFixed(1)}px -4px rgba(${activeHalo}, ${glowOpacity}), inset 0 1px 0 rgba(255,255,255,0.9)`;
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      renderer?.destroy();
    };
  }, [orbCanvasSize, palette]);

  const statusMeta = useMemo(() => {
    if (cutOffAlert || (mode === 'capture' && state === 'speaking')) {
      return {
        borderClass: 'border-rose-500/85',
        tickColor: '#e11d48',
        pillClass: 'bg-rose-50 border-rose-200 text-rose-800',
        defaultLabel: 'Cut-Me-Off Speaking',
      };
    }
    if (freezeAlert) {
      return {
        borderClass: 'border-amber-500/90',
        tickColor: '#d97706',
        pillClass: 'bg-amber-50 border-amber-200 text-amber-800',
        defaultLabel: 'Cadence Stall (>1.2s)',
      };
    }
    if (state === 'speaking') {
      return {
        borderClass: 'border-emerald-500/80',
        tickColor: '#059669',
        pillClass: 'bg-emerald-50 border-emerald-200 text-emerald-800',
        defaultLabel: 'Counterpart Speaking',
      };
    }
    if (state === 'listening') {
      return {
        borderClass: 'border-blue-500/80',
        tickColor: '#2563eb',
        pillClass: 'bg-blue-50 border-blue-200 text-blue-800',
        defaultLabel: 'Listening · 16 kHz PCM',
      };
    }
    if (state === 'thinking' || state === 'connecting') {
      return {
        borderClass: 'border-indigo-400/85',
        tickColor: '#4f46e5',
        pillClass: 'bg-indigo-50 border-indigo-200 text-indigo-800',
        defaultLabel: state === 'connecting' ? 'Arming Audio' : 'Evaluating Turn',
      };
    }
    return {
      borderClass: 'border-slate-300/90',
      tickColor: '#71717a',
      pillClass: 'bg-slate-100 border-slate-200 text-slate-700',
      defaultLabel: 'Mirror Standby',
    };
  }, [cutOffAlert, freezeAlert, mode, state]);

  const statusLabel = label || statusMeta.defaultLabel;

  const renderReactiveTheme = useCallback(
    ({ rootProps }) => (
      <span
        {...rootProps}
        ref={(el) => {
          rootProps.ref(el);
          lensRef.current = el;
        }}
        style={{
          ...rootProps.style,
          width: `${orbCanvasSize}px`,
          height: `${orbCanvasSize}px`,
          display: 'block',
          position: 'relative',
          borderRadius: '50%',
          transition: 'transform 45ms linear',
        }}
      >
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          data-radial-surface=""
          data-orb-ui-slot="surface"
          style={{
            display: 'block',
            width: `${orbCanvasSize}px`,
            height: `${orbCanvasSize}px`,
            borderRadius: '50%',
            background:
              mode === 'agent'
                ? 'conic-gradient(from 12deg, #09090B 0deg, #1D4ED8 72deg, #CCFBF1 92deg, #14B8A6 172deg, #09090B 196deg, #1D4ED8 254deg, #CCFBF1 278deg, #14B8A6 360deg)'
                : 'conic-gradient(from 12deg, #090D16 0deg, #1D4ED8 72deg, #E0F2FE 92deg, #38BDF8 172deg, #090D16 196deg, #1D4ED8 254deg, #E0F2FE 278deg, #38BDF8 360deg)',
          }}
        />
      </span>
    ),
    [mode, orbCanvasSize]
  );

  return (
    <div className={`inline-flex flex-col items-center gap-2.5 select-none ${className}`}>
      <div
        ref={frameBoxRef}
        className={`relative flex items-center justify-center rounded-full bg-white/95 border transition-colors duration-200 ${statusMeta.borderClass}`}
        style={{
          width: `${size}px`,
          height: `${size}px`,
        }}
      >
        {/* Minimalist optical dial hairlines */}
        <svg
          ref={dialRef}
          viewBox="0 0 120 120"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx="60"
            cy="60"
            r="57.5"
            fill="none"
            stroke={statusMeta.tickColor}
            strokeWidth="0.7"
            strokeOpacity="0.38"
            strokeDasharray="1.2 4.8"
          />
          <circle
            cx="60"
            cy="60"
            r="53"
            fill="none"
            stroke={statusMeta.tickColor}
            strokeWidth="0.55"
            strokeOpacity="0.22"
          />
        </svg>

        <div
          className="relative flex items-center justify-center rounded-full overflow-hidden ring-1 ring-black/10"
          style={{
            width: `${orbCanvasSize}px`,
            height: `${orbCanvasSize}px`,
          }}
        >
          <Orb
            size={orbCanvasSize}
            interactive={false}
            signal={{
              state,
              inputVolume: clampedIn,
              outputVolume: clampedOut,
            }}
            renderTheme={renderReactiveTheme}
            aria-label={statusLabel}
          />
        </div>

        <span
          className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-white border border-slate-200/90 shadow-sm flex items-center justify-center"
          title="Powered by Sarvam AI"
        >
          <SarvamLogomark tone="dark" size={11} />
        </span>
      </div>

      {showFooterBadge && (
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-colors ${statusMeta.pillClass}`}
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
                      : 'bg-slate-400'
            }`}
          />
          <span>{statusLabel}</span>
        </span>
      )}
    </div>
  );
}
