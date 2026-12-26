import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { animate } from 'animejs';
import { loadSiteTourSeen, saveSiteTourSeen } from '../lib/storage.js';
import { SarvamLogomark } from './SarvamBrand.jsx';

const TOUR_STYLES = `
.fm-qt-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.46);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  box-sizing: border-box;
}
.fm-qt-backdrop *, .fm-qt-backdrop *::before, .fm-qt-backdrop *::after {
  box-sizing: border-box;
}
.fm-qt-dialog {
  width: 100%;
  max-width: 620px;
  max-height: calc(100dvh - 40px);
  overflow-y: auto;
  background: #ffffff;
  color: #0f172a;
  border: 1px solid rgba(15, 23, 42, 0.12);
  border-radius: 20px;
  box-shadow: 0 28px 80px -24px rgba(15, 23, 42, 0.36), 0 8px 24px -10px rgba(15, 23, 42, 0.12);
  padding: 24px;
  position: relative;
}
.fm-qt-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid #f1f5f9;
}
.fm-qt-kicker {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: 'Geist Mono', ui-monospace, SFMono-Regular, monospace;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #475569;
}
.fm-qt-close {
  appearance: none;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #475569;
  border-radius: 999px;
  width: 30px;
  height: 30px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
  transition: border-color 160ms ease, color 160ms ease, background 160ms ease;
}
.fm-qt-close:hover {
  border-color: #0f172a;
  color: #0f172a;
  background: #f8fafc;
}
.fm-qt-steps {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
  margin-top: 16px;
}
.fm-qt-step-btn {
  appearance: none;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #64748b;
  border-radius: 10px;
  padding: 7px 6px;
  font-family: 'Geist Mono', ui-monospace, SFMono-Regular, monospace;
  font-size: 10.5px;
  font-weight: 500;
  cursor: pointer;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 2px;
  transition: all 180ms ease;
  min-width: 0;
}
.fm-qt-step-btn:hover {
  border-color: #cbd5e1;
  color: #0f172a;
}
.fm-qt-step-btn.is-active {
  background: #0f172a;
  border-color: #0f172a;
  color: #ffffff;
}
.fm-qt-step-btn.is-done {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: #1d4ed8;
}
.fm-qt-step-label {
  font-family: 'Geist', sans-serif;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fm-qt-body {
  margin-top: 18px;
}
.fm-qt-visual {
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  background: linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%);
  padding: 16px;
  margin-bottom: 18px;
}
.fm-qt-route-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1d4ed8;
  font-family: 'Geist Mono', ui-monospace, monospace;
  font-size: 11px;
  font-weight: 500;
  margin-bottom: 10px;
}
.fm-qt-title {
  margin: 0;
  font-size: 21px;
  line-height: 1.25;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: #0f172a;
}
.fm-qt-desc {
  margin: 8px 0 0;
  font-size: 13.5px;
  line-height: 1.6;
  color: #475569;
}
.fm-qt-points {
  margin: 14px 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 8px;
}
.fm-qt-point {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 12.5px;
  line-height: 1.45;
  color: #334155;
  padding: 8px 10px;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}
.fm-qt-point-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #1d4ed8;
  margin-top: 6px;
  flex: none;
}
.fm-qt-mini-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.fm-qt-mini-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 10px;
}
.fm-qt-mini-label {
  font-family: 'Geist Mono', ui-monospace, monospace;
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #64748b;
}
.fm-qt-mini-val {
  margin-top: 3px;
  font-size: 12.5px;
  font-weight: 700;
  color: #0f172a;
}
.fm-qt-mini-sub {
  margin-top: 2px;
  font-size: 11px;
  color: #64748b;
}
.fm-qt-mini-accent {
  color: #059669;
}
.fm-qt-mini-blue {
  color: #1d4ed8;
}
.fm-qt-foot {
  margin-top: 20px;
  padding-top: 14px;
  border-top: 1px solid #f1f5f9;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.fm-qt-check {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 11.5px;
  color: #64748b;
  cursor: pointer;
  user-select: none;
}
.fm-qt-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.fm-qt-btn {
  appearance: none;
  border-radius: 10px;
  padding: 8px 14px;
  font-family: 'Geist', sans-serif;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 160ms ease;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #0f172a;
}
.fm-qt-btn:hover:not(:disabled) {
  border-color: #0f172a;
  background: #f8fafc;
}
.fm-qt-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.fm-qt-btn-primary {
  background: #0f172a;
  border-color: #0f172a;
  color: #ffffff;
}
.fm-qt-btn-primary:hover:not(:disabled) {
  background: #1d4ed8;
  border-color: #1d4ed8;
}
.fm-qt-btn-ghost-blue {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: #1d4ed8;
}
.fm-qt-btn-ghost-blue:hover:not(:disabled) {
  background: #dbeafe;
  border-color: #93c5fd;
  color: #1e40af;
}
.fm-qt-keyhint {
  font-family: 'Geist Mono', ui-monospace, monospace;
  font-size: 10.5px;
  color: #94a3b8;
}
@media (max-width: 560px) {
  .fm-qt-backdrop {
    padding: 12px;
    align-items: flex-end;
  }
  .fm-qt-dialog {
    padding: 18px;
    border-radius: 18px;
    max-height: calc(100dvh - 24px);
  }
  .fm-qt-steps {
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 4px;
  }
  .fm-qt-step-label {
    display: none;
  }
  .fm-qt-step-btn {
    align-items: center;
    padding: 7px 4px;
  }
  .fm-qt-mini-grid {
    grid-template-columns: 1fr;
  }
  .fm-qt-title {
    font-size: 18.5px;
  }
  .fm-qt-keyhint {
    display: none;
  }
}
`;

const TOUR_STEPS = [
  {
    num: '01',
    shortLabel: 'Start',
    route: '/',
    badge: 'Start Here · Zero-Key Ready',
    title: 'Train spoken clarity in 90 seconds a day.',
    description:
      'Fluency Mirror works right away with no signup or API key required. Start with a 1-click sample diagnostic, or speak live to measure your real filler habits and pause freezes.',
    points: [
      'No live captions while speaking—so you stop self-editing mid-sentence.',
      'Hear your tightened 30s script in your own voice via Sarvam Instant Voice Cloning.',
      'Verify real improvement with calibrated Attempt 1 → Attempt 2 Sarvam Prism scores.',
    ],
    ctaLabel: 'Try 1-Click Sample',
    ctaAction: 'sample',
    miniCards: [
      { label: 'Step 01', value: 'Blind Capture', sub: '45s hidden words', tone: '' },
      { label: 'Step 02', value: 'Crisp Self', sub: 'Cloned WAV mirror', tone: 'blue' },
      { label: 'Step 03', value: 'Prism Delta', sub: '46 → 91 example', tone: 'accent' },
    ],
  },
  {
    num: '02',
    shortLabel: 'Studio',
    route: '/app',
    badge: 'Workspace · /app',
    title: 'Pick a drill, speak blind, or spar live.',
    description:
      'The Studio is your core practice room. Choose any career or everyday prompt, turn on Hostel Whisper (3.2x gain) for quiet rooms, or launch a 3-round live Voice Agent.',
    points: [
      'The 60fps MirrorOrb reacts to your mic volume and shifts amber on >1.2s silence freezes.',
      'After Attempt 1, click any filler or freeze badge on the waveform to replay a 3s stumble window.',
      'Tap "Start Voice Agent" for a 3-round counterpart call with optional spoken interruptions.',
    ],
    ctaLabel: 'Open Studio',
    ctaAction: '/app',
    miniCards: [
      { label: 'Audio', value: '16 kHz PCM', sub: 'Hostel 3.2x boost', tone: '' },
      { label: 'Live Call', value: 'Voice Agent', sub: '3 spoken rounds', tone: 'blue' },
      { label: 'Replay', value: '3s Window', sub: 'Exact stumble clip', tone: 'accent' },
    ],
  },
  {
    num: '03',
    shortLabel: 'Scenarios',
    route: '/scenarios',
    badge: 'Directory · /scenarios',
    title: 'Filter real situations or upload any PDF.',
    description:
      'Practice salary negotiations, 60-second pitches, tough everyday talks, and technical standups—or drop a resume, job description, or note photo to build custom drills.',
    points: [
      'Document AI (Sarvam Vision) reads scanned PDFs and photos—not just clean text PDFs.',
      'Extracts up to 50 keyterms passed into Saaras v4 so domain terms transcribe accurately.',
      'Generates 3 tailored drills automatically and highlights every hit term in your mirror.',
    ],
    ctaLabel: 'Browse Scenarios',
    ctaAction: '/scenarios',
    miniCards: [
      { label: 'Everyday', value: '4 Tracks', sub: 'Salary, pitch, tough', tone: '' },
      { label: 'Career', value: '3 Tracks', sub: 'Placement, HR, US', tone: 'blue' },
      { label: 'Doc AI', value: '50 Keyterms', sub: 'PDF & photo notes', tone: 'accent' },
    ],
  },
  {
    num: '04',
    shortLabel: 'Settings',
    route: 'Top-right pill',
    badge: 'Controls · Engine Settings',
    title: 'Tune languages, streaming STT, and jargon.',
    description:
      'Click the Sarvam Live / Zero-Key Mode pill in the top-right header anytime to paste an Indus API key, switch Indian languages, or test custom pronunciations aloud.',
    points: [
      'Switch among 12 modes (Indian English, Hinglish Code-Mix, Hindi, Tamil, Telugu, and more).',
      'Toggle WebSocket streaming STT (saaras:v4-streaming) for lower Voice Agent turn latency.',
      'Use Pronunciation Dictionary "Compare A/B: Off → On" to hear custom jargon before sparring.',
    ],
    ctaLabel: 'Open Engine Settings',
    ctaAction: 'settings',
    miniCards: [
      { label: 'Languages', value: '12 Modes', sub: 'Code-mix + regional', tone: '' },
      { label: 'Streaming', value: 'WS Toggle', sub: 'saaras:v4-streaming', tone: 'blue' },
      { label: 'Jargon', value: 'A/B Preview', sub: 'Custom dict_id', tone: 'accent' },
    ],
  },
  {
    num: '05',
    shortLabel: 'Progress',
    route: '/dashboard · /share',
    badge: 'Proof · /dashboard & /share',
    title: 'Track your streak and export clean artifacts.',
    description:
      'Every completed run logs locally in IndexedDB + localStorage. Re-open any drill Share Card, track recurring crutch words, and copy structured Markdown notes in one click.',
    points: [
      'On /dashboard, click any session title or "Open Card" to revisit its certificate.',
      'Click "Copy .md" to export Sarvam Dictate bullet notes, scores, and your 3 Anchor Beats.',
      'On /share/:id, pick Wide (1200×630) or Story (1080×1350) in Noir, Ivory, or Clear PNG.',
    ],
    ctaLabel: 'Open Progress',
    ctaAction: '/dashboard',
    secondaryCtaLabel: 'View Sample Card',
    secondaryCtaAction: '/share/demo',
    miniCards: [
      { label: 'Local Log', value: 'IndexedDB', sub: 'Zero server lock-in', tone: '' },
      { label: 'Notes', value: 'Copy .md', sub: 'Dictate + 3 beats', tone: 'blue' },
      { label: 'Share Card', value: '2× PNG', sub: 'Noir · Ivory · Clear', tone: 'accent' },
    ],
  },
];

export function QuickTourModal({
  isOpen,
  onClose,
  onNavigate,
  onOpenSettings,
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState(() => loadSiteTourSeen());
  const dialogRef = useRef(null);
  const bodyRef = useRef(null);

  const activeStep = TOUR_STEPS[stepIdx] || TOUR_STEPS[0];

  useEffect(() => {
    if (!isOpen) return undefined;
    setStepIdx(0);
    setDontShowAgain(loadSiteTourSeen());

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (dialogRef.current) {
      animate(dialogRef.current, {
        opacity: [0, 1],
        translateY: [14, 0],
        scale: [0.985, 1],
        duration: 280,
        ease: 'outCubic',
      });
    }

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      } else if (e.key === 'ArrowRight') {
        setStepIdx((cur) => Math.min(TOUR_STEPS.length - 1, cur + 1));
      } else if (e.key === 'ArrowLeft') {
        setStepIdx((cur) => Math.max(0, cur - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !bodyRef.current) return;
    animate(bodyRef.current, {
      opacity: [0.35, 1],
      translateY: [6, 0],
      duration: 220,
      ease: 'outCubic',
    });
  }, [isOpen, stepIdx]);

  const handleClose = () => {
    saveSiteTourSeen(dontShowAgain);
    onClose?.();
  };

  const handleAction = (action) => {
    saveSiteTourSeen(true);
    onClose?.();
    if (action === 'sample') {
      onNavigate?.('/app?sample=1');
      return;
    }
    if (action === 'settings') {
      if (onOpenSettings) {
        onOpenSettings();
      } else {
        onNavigate?.('/app?settings=1');
      }
      return;
    }
    if (typeof action === 'string' && action.startsWith('/')) {
      onNavigate?.(action);
    }
  };

  const stepMeta = useMemo(
    () => `Step ${stepIdx + 1} of ${TOUR_STEPS.length}`,
    [stepIdx]
  );

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <>
      <style>{TOUR_STYLES}</style>
      <div
        className="fm-qt-backdrop"
        role="presentation"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) handleClose();
        }}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="fm-qt-heading"
          className="fm-qt-dialog"
        >
          <div className="fm-qt-head">
            <div className="fm-qt-kicker">
              <SarvamLogomark tone="dark" size={13} />
              <span>Fluency Mirror Guide · {stepMeta}</span>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close guide"
              className="fm-qt-close"
            >
              ×
            </button>
          </div>

          <div className="fm-qt-steps" role="tablist" aria-label="Tour steps">
            {TOUR_STEPS.map((st, idx) => {
              const isActive = idx === stepIdx;
              const isDone = idx < stepIdx;
              return (
                <button
                  key={st.num}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setStepIdx(idx)}
                  className={`fm-qt-step-btn ${isActive ? 'is-active' : isDone ? 'is-done' : ''}`}
                >
                  <span>{st.num}</span>
                  <span className="fm-qt-step-label">{st.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div ref={bodyRef} className="fm-qt-body">
            <div className="fm-qt-visual">
              <div className="fm-qt-route-row">
                <span>{activeStep.badge}</span>
              </div>
              <div className="fm-qt-mini-grid">
                {activeStep.miniCards.map((mc) => (
                  <div key={mc.label} className="fm-qt-mini-card">
                    <div className="fm-qt-mini-label">{mc.label}</div>
                    <div
                      className={`fm-qt-mini-val ${
                        mc.tone === 'accent'
                          ? 'fm-qt-mini-accent'
                          : mc.tone === 'blue'
                            ? 'fm-qt-mini-blue'
                            : ''
                      }`}
                    >
                      {mc.value}
                    </div>
                    <div className="fm-qt-mini-sub">{mc.sub}</div>
                  </div>
                ))}
              </div>
            </div>

            <h2 id="fm-qt-heading" className="fm-qt-title">
              {activeStep.title}
            </h2>
            <p className="fm-qt-desc">{activeStep.description}</p>

            <ul className="fm-qt-points">
              {activeStep.points.map((pt) => (
                <li key={pt} className="fm-qt-point">
                  <span className="fm-qt-point-dot" aria-hidden="true" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="fm-qt-foot">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label className="fm-qt-check">
                <input
                  type="checkbox"
                  checked={dontShowAgain}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setDontShowAgain(next);
                    saveSiteTourSeen(next);
                  }}
                />
                <span>Mark guide completed</span>
              </label>
              <span className="fm-qt-keyhint">Arrows navigate · Esc closes</span>
            </div>

            <div className="fm-qt-actions">
              {activeStep.secondaryCtaLabel && (
                <button
                  type="button"
                  onClick={() => handleAction(activeStep.secondaryCtaAction)}
                  className="fm-qt-btn"
                >
                  {activeStep.secondaryCtaLabel}
                </button>
              )}

              <button
                type="button"
                onClick={() => handleAction(activeStep.ctaAction)}
                className="fm-qt-btn fm-qt-btn-ghost-blue"
              >
                {activeStep.ctaLabel} →
              </button>

              {stepIdx > 0 && (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                  className="fm-qt-btn"
                >
                  Back
                </button>
              )}

              {stepIdx < TOUR_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
                  className="fm-qt-btn fm-qt-btn-primary"
                >
                  Next →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleClose}
                  className="fm-qt-btn fm-qt-btn-primary"
                >
                  Done
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}
