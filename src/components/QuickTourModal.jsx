import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { animate } from 'animejs';
import { loadSiteTourSeen, saveSiteTourSeen } from '../lib/storage.js';

const TOUR_STYLES = `
.fm-qt-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.38);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  font-family: 'Geist', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  box-sizing: border-box;
}
.fm-qt-backdrop *, .fm-qt-backdrop *::before, .fm-qt-backdrop *::after {
  box-sizing: border-box;
}
.fm-qt-dialog {
  width: 100%;
  max-width: 480px;
  max-height: calc(100dvh - 40px);
  overflow-y: auto;
  background: #ffffff;
  color: #0f172a;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  box-shadow: 0 24px 64px -24px rgba(15, 23, 42, 0.28);
  position: relative;
}
.fm-qt-progress {
  height: 2px;
  width: 100%;
  background: #f1f5f9;
  overflow: hidden;
}
.fm-qt-progress-fill {
  height: 100%;
  background: #0f172a;
  transition: width 260ms cubic-bezier(0.2, 0.7, 0.2, 1);
}
.fm-qt-inner {
  padding: 24px 26px 22px;
}
.fm-qt-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.fm-qt-meta {
  font-size: 12px;
  color: #5c6b7e;
  font-variant-numeric: tabular-nums;
}
.fm-qt-close {
  appearance: none;
  border: 0;
  background: transparent;
  color: #5c6b7e;
  font-size: 18px;
  line-height: 1;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: color 140ms ease, background 140ms ease;
}
.fm-qt-close:hover {
  color: #0f172a;
  background: #f1f5f9;
}
.fm-qt-body {
  margin-top: 22px;
}
.fm-qt-title {
  margin: 0;
  font-size: 20px;
  line-height: 1.28;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: #020617;
}
.fm-qt-desc {
  margin: 10px 0 0;
  font-size: 14px;
  line-height: 1.6;
  color: #475569;
}
.fm-qt-ledger {
  margin: 22px 0 0;
  padding: 0;
  border-top: 1px solid #f1f5f9;
}
.fm-qt-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 0;
  border-bottom: 1px solid #f1f5f9;
  font-size: 12.5px;
}
.fm-qt-row-label {
  color: #5c6b7e;
  flex: none;
}
.fm-qt-row-val {
  color: #0f172a;
  font-weight: 500;
  text-align: right;
}
.fm-qt-jump {
  margin-top: 16px;
  appearance: none;
  border: 0;
  background: transparent;
  padding: 0;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  color: #1d4ed8;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.fm-qt-jump:hover {
  color: #1e3a8a;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.fm-qt-foot {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.fm-qt-dots {
  display: flex;
  align-items: center;
  gap: 6px;
}
.fm-qt-dot {
  appearance: none;
  border: 0;
  padding: 0;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #cbd5e1;
  cursor: pointer;
  transition: width 200ms ease, background 200ms ease;
}
.fm-qt-dot.is-active {
  width: 18px;
  background: #020617;
}
.fm-qt-nav {
  display: flex;
  align-items: center;
  gap: 8px;
}
.fm-qt-btn {
  appearance: none;
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  border-radius: 8px;
  padding: 7px 14px;
  cursor: pointer;
  border: 1px solid transparent;
  background: transparent;
  color: #475569;
  transition: background 140ms ease, color 140ms ease;
}
.fm-qt-btn:hover {
  color: #020617;
  background: #f1f5f9;
}
.fm-qt-btn-primary {
  background: #020617;
  color: #ffffff;
}
.fm-qt-btn-primary:hover {
  background: #1e293b;
  color: #ffffff;
}
@media (max-width: 520px) {
  .fm-qt-backdrop {
    padding: 12px;
    align-items: flex-end;
  }
  .fm-qt-inner {
    padding: 20px 20px 18px;
  }
  .fm-qt-row {
    flex-direction: column;
    gap: 2px;
  }
  .fm-qt-row-val {
    text-align: left;
  }
}
`;

const TOUR_STEPS = [
  {
    title: 'Practice Studio',
    where: '/app',
    description:
      'Choose a prompt and press Start Speaking. Live text stays hidden while you talk so you catch real filler habits and pauses, then play back a tightened version in your own voice.',
    rows: [
      { label: 'Stumble replay', value: 'Click any marker for a 3-second clip' },
      { label: 'Live sparring', value: 'Three-round counterpart voice call' },
      { label: 'Quiet rooms', value: '3.2x Hostel Whisper gain' },
    ],
    ctaLabel: 'Open Studio',
    ctaAction: '/app',
  },
  {
    title: 'Scenarios & Documents',
    where: '/scenarios',
    description:
      'Browse everyday and career situations, or upload a resume, job post, or photo of notes. Document AI reads the file and generates three drills tailored to your exact terms.',
    rows: [
      { label: 'File types', value: 'PDFs, scanned pages, and photos' },
      { label: 'Vocabulary', value: 'Up to 50 keyterms tracked live' },
      { label: 'Tracks', value: 'Negotiation, pitch, placement, HR' },
    ],
    ctaLabel: 'Browse Scenarios',
    ctaAction: '/scenarios',
  },
  {
    title: 'Settings & Languages',
    where: 'Top-right header',
    description:
      'Switch between English, Hinglish, and regional Indian languages, toggle WebSocket streaming for live calls, and test how custom jargon sounds before you practice.',
    rows: [
      { label: 'Languages', value: '12 speech and code-mix modes' },
      { label: 'Streaming', value: 'saaras:v4 WebSocket toggle' },
      { label: 'Jargon rules', value: 'Side-by-side A/B audio preview' },
    ],
    ctaLabel: 'Open Settings',
    ctaAction: 'settings',
  },
  {
    title: 'Progress & Share Cards',
    where: '/dashboard',
    description:
      'Every finished run saves locally in your browser. Click any session to reopen its share card, export a high-resolution PNG, or copy Markdown notes with your Anchor Beats.',
    rows: [
      { label: 'Trends', value: 'Time to Point, fillers, and Prism score' },
      { label: 'Notes export', value: 'Copy .md with Sarvam Dictate bullets' },
      { label: 'Card formats', value: 'Wide (1200×630) and Story (1080×1350)' },
    ],
    ctaLabel: 'View Progress',
    ctaAction: '/dashboard',
  },
];

export function QuickTourModal({
  isOpen,
  onClose,
  onNavigate,
  onOpenSettings,
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const dialogRef = useRef(null);
  const bodyRef = useRef(null);

  const step = TOUR_STEPS[stepIdx] || TOUR_STEPS[0];
  const progressPct = Math.round(((stepIdx + 1) / TOUR_STEPS.length) * 100);

  useEffect(() => {
    if (!isOpen) return undefined;
    setStepIdx(0);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (dialogRef.current) {
      animate(dialogRef.current, {
        opacity: [0, 1],
        translateY: [10, 0],
        duration: 240,
        ease: 'outCubic',
      });
    }

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        saveSiteTourSeen(true);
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
      opacity: [0.4, 1],
      translateY: [5, 0],
      duration: 180,
      ease: 'outCubic',
    });
  }, [isOpen, stepIdx]);

  const handleClose = () => {
    saveSiteTourSeen(true || loadSiteTourSeen());
    onClose?.();
  };

  const handleJump = (action) => {
    saveSiteTourSeen(true);
    onClose?.();
    if (action === 'settings') {
      if (onOpenSettings) onOpenSettings();
      else onNavigate?.('/app?settings=1');
      return;
    }
    onNavigate?.(action);
  };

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
          <div className="fm-qt-progress" aria-hidden="true">
            <div className="fm-qt-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>

          <div className="fm-qt-inner">
            <div className="fm-qt-top">
              <span className="fm-qt-meta">
                {stepIdx + 1} / {TOUR_STEPS.length} · {step.where}
              </span>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close guide"
                className="fm-qt-close"
              >
                ×
              </button>
            </div>

            <div ref={bodyRef} className="fm-qt-body">
              <h2 id="fm-qt-heading" className="fm-qt-title">
                {step.title}
              </h2>
              <p className="fm-qt-desc">{step.description}</p>

              <div className="fm-qt-ledger">
                {step.rows.map((row) => (
                  <div key={row.label} className="fm-qt-row">
                    <span className="fm-qt-row-label">{row.label}</span>
                    <span className="fm-qt-row-val">{row.value}</span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => handleJump(step.ctaAction)}
                className="fm-qt-jump"
              >
                <span>{step.ctaLabel}</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>

            <div className="fm-qt-foot">
              <div className="fm-qt-dots" role="tablist" aria-label="Guide pages">
                {TOUR_STEPS.map((st, idx) => (
                  <button
                    key={st.title}
                    type="button"
                    role="tab"
                    aria-selected={idx === stepIdx}
                    aria-label={`Step ${idx + 1}: ${st.title}`}
                    onClick={() => setStepIdx(idx)}
                    className={`fm-qt-dot ${idx === stepIdx ? 'is-active' : ''}`}
                  />
                ))}
              </div>

              <div className="fm-qt-nav">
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
                    Next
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
      </div>
    </>,
    document.body
  );
}
