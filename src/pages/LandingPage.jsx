import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { createTimeline, spring, stagger, svg as animeSvg } from 'animejs';
import { base64ToBlobUrl, buildSampleCadenceWav } from '../audio/wavUtils.js';
import { getSarvamHeaders, loadSettings } from '../lib/storage.js';
import { SarvamAttribution, SarvamLogomark, SarvamMotif, SarvamWordmark } from '../components/SarvamBrand.jsx';

const HERO_DIAGNOSTIC_EVENTS = [
  { id: 'h-1', sec: '1.5s', kind: 'filler', tag: 'Filler', label: 'actually', fix: 'lead cleanly' },
  { id: 'h-2', sec: '3.6s', kind: 'hinglish', tag: 'Hinglish', label: 'matlab', fix: 'cut bridge' },
  { id: 'h-3', sec: '7.2s', kind: 'freeze', tag: 'Freeze', label: '1.9s pause', fix: 'breathe 0.5s' },
];

const HERO_WAVE_BARS = [
  { h: '28%' }, { h: '52%' }, { h: '84%' }, { h: '68%' }, { h: '92%' }, { h: '60%' },
  { h: '44%' }, { h: '80%', kind: 'crutch', evId: 'h-1' }, { h: '54%' }, { h: '36%' }, { h: '76%' },
  { h: '62%' }, { h: '88%', kind: 'crutch', evId: 'h-2' }, { h: '46%' },
  { h: '12%', kind: 'freeze', evId: 'h-3' }, { h: '10%', kind: 'freeze', evId: 'h-3' }, { h: '11%', kind: 'freeze', evId: 'h-3' }, { h: '14%', kind: 'freeze', evId: 'h-3' },
  { h: '64%' }, { h: '94%' }, { h: '78%' }, { h: '56%' }, { h: '86%' }, { h: '48%' },
  { h: '72%' }, { h: '90%' }, { h: '66%' }, { h: '42%' }, { h: '74%' }, { h: '58%' },
  { h: '40%' }, { h: '62%' }, { h: '34%' }, { h: '24%' },
];

const HERO_CLEAN_BARS = [
  { h: '46%' }, { h: '72%' }, { h: '86%' }, { h: '64%' }, { h: '78%' }, { h: '90%' },
  { h: '66%' }, { h: '74%' }, { h: '58%' }, { h: '82%' }, { h: '68%' }, { h: '88%' },
  { h: '62%' }, { h: '76%' }, { h: '70%' }, { h: '84%' }, { h: '56%' }, { h: '72%' },
  { h: '88%' }, { h: '74%' }, { h: '64%' }, { h: '80%' }, { h: '68%' }, { h: '76%' },
  { h: '60%' }, { h: '52%' }, { h: '44%' }, { h: '36%' },
];

const HERO_ANCHOR_BEATS = [
  { key: 'LEAD', text: 'Targeting 24 LPA base based on distributed payments scale.' },
  { key: 'PROOF', text: 'Cut checkout API latency by 38% across peak traffic.' },
  { key: 'IMPACT', text: 'Ready to sign this week once base aligns.' },
];

const DIAGRAM_SPEC = JSON.stringify({
  layout: 'lanes',
  curve: 'curve',
  size: 'card',
  ground: 'glow dots',
  phoneLoop: true,
  motion: { cycle: 2.6, speed: 1.35, rest: 0.45 },
  alt: '16 kHz audio flows through Saaras v4 and Fluency Mirror into Sarvam 105B, Instant Voice Cloning, Bulbul v4, and Sarvam Prism Delta output.',
  input: { label: 'Saaras v4', icon: 'saaras', meta: 'Verbatim + Words', kindCompact: 'pill' },
  core: { label: 'Fluency Mirror', icon: 'react', kindCompact: 'core-pill' },
  lanes: [
    { label: 'Sarvam 105B', meta: '3 Anchor Beats', icon: 'sarvam', kindCompact: 'pill' },
    { label: 'Voice Clone', meta: 'Crisp Self 30s', icon: 'voice-clone', kindCompact: 'pill' },
    { label: 'Bulbul v4', meta: 'Live Probes', icon: 'bulbul', kindCompact: 'pill' },
  ],
  output: { label: 'Prism Delta', icon: 'prism', kindCompact: 'pill' },
});

function ArrowGlyph() {
  return (
    <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
      <path className="m-arrow__stem" d="M1 6h8" />
      <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
    </svg>
  );
}

export function LandingPage({ onNavigateApp, onOpenTour }) {
  const [activeHeroEvent, setActiveHeroEvent] = useState(null);
  const [teaserMode, setTeaserMode] = useState('before'); // before | crisp
  const [playingTeaser, setPlayingTeaser] = useState(false);
  const audioRef = useRef(null);

  useEffect(() => {
    let active = true;
    let disposeWorkflowAnime = null;
    let wfObserver = null;
    let ioObserver = null;
    const cleanups = [];

    function initWorkflowAnime() {
      if (disposeWorkflowAnime) {
        disposeWorkflowAnime();
        disposeWorkflowAnime = null;
      }

      const root = document.querySelector('#workflow .dg');
      const svgEl = root?.querySelector('svg');
      const paths = root ? Array.from(root.querySelectorAll('.dg-e path.dg-line')) : [];
      const nodes = root ? Array.from(root.querySelectorAll('.dg-node')) : [];
      if (!svgEl || paths.length === 0 || nodes.length === 0) return;

      const svgBox = svgEl.getBoundingClientRect();
      if (!svgBox.width || !svgBox.height) return;
      const isVertical = root.dataset.orient === 'v' || svgBox.height > svgBox.width;
      const vbW = svgEl.viewBox?.baseVal?.width || svgBox.width;
      const vbH = svgEl.viewBox?.baseVal?.height || svgBox.height;

      const stage1Paths = [];
      const stage2Paths = [];
      const stage3Paths = [];

      paths.forEach((p) => {
        try {
          const total = p.getTotalLength();
          if (!total) return;
          const mid = p.getPointAtLength(total * 0.5);
          const norm = isVertical ? mid.y / vbH : mid.x / vbW;
          if (norm < 0.34) stage1Paths.push(p);
          else if (norm < 0.66) stage2Paths.push(p);
          else stage3Paths.push(p);
        } catch {
          // ignore transient resize paths
        }
      });

      const orbsLayer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      orbsLayer.setAttribute('class', 'fm-flow-orbs');
      orbsLayer.setAttribute('aria-hidden', 'true');
      svgEl.appendChild(orbsLayer);

      const createOrb = () => {
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.setAttribute('class', 'fm-flow-orb');
        const halo = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        halo.setAttribute('cx', '0');
        halo.setAttribute('cy', '0');
        halo.setAttribute('r', '6.5');
        halo.setAttribute('fill', 'rgba(37, 99, 235, 0.22)');
        const core = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        core.setAttribute('cx', '0');
        core.setAttribute('cy', '0');
        core.setAttribute('r', '2.8');
        core.setAttribute('fill', '#2563eb');
        const spec = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        spec.setAttribute('cx', '-0.6');
        spec.setAttribute('cy', '-0.6');
        spec.setAttribute('r', '1');
        spec.setAttribute('fill', '#ffffff');
        g.append(halo, core, spec);
        orbsLayer.appendChild(g);
        return g;
      };

      const sortedNodes = [...nodes].sort((a, b) => {
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        return isVertical ? ra.top - rb.top : ra.left - rb.left;
      });
      const inputNode = sortedNodes[0] || null;
      const coreNode = sortedNodes.find((n) => n.classList.contains('dg-node--core-pill') || n.textContent.includes('Fluency Mirror')) || sortedNodes[1] || null;
      const outputNode = sortedNodes[sortedNodes.length - 1] || null;
      const laneNodes = sortedNodes.filter((n) => n !== inputNode && n !== coreNode && n !== outputNode);

      const tl = createTimeline({ loop: true, defaults: { ease: 'inOutSine' } });
      const nodeSpring = spring({ bounce: 0.32, duration: 520 });

      if (inputNode) tl.add(inputNode, { scale: [1, 1.045, 1], duration: 480, ease: nodeSpring }, 0);
      stage1Paths.forEach((p, idx) => {
        const orb = createOrb();
        const mp = animeSvg.createMotionPath(p);
        tl.add(orb, { ...mp, opacity: [0, 1, 1, 0], duration: 620, ease: 'inOutQuad' }, 80 + idx * 40);
      });
      if (coreNode) tl.add(coreNode, { scale: [1, 1.06, 1], duration: 540, ease: nodeSpring }, 620);
      stage2Paths.forEach((p, idx) => {
        const orb = createOrb();
        const mp = animeSvg.createMotionPath(p);
        tl.add(orb, { ...mp, opacity: [0, 1, 1, 0], duration: 700, ease: 'inOutQuad' }, 740 + idx * 90);
      });
      if (laneNodes.length > 0) {
        tl.add(laneNodes, { scale: [1, 1.04, 1], duration: 500, delay: stagger(85), ease: nodeSpring }, 1320);
      }
      stage3Paths.forEach((p, idx) => {
        const orb = createOrb();
        const mp = animeSvg.createMotionPath(p);
        tl.add(orb, { ...mp, opacity: [0, 1, 1, 0], duration: 680, ease: 'inOutQuad' }, 1440 + idx * 90);
      });
      if (outputNode) tl.add(outputNode, { scale: [1, 1.045, 1], duration: 520, ease: nodeSpring }, 2080);
      tl.add({ duration: 420 }, '+=0');

      const panelEl = root.closest('.panel');
      let sectionVisible = true;
      const isDiagramPaused = () => {
        const btn = panelEl?.querySelector('.dg-pause');
        return Boolean(btn && (btn.classList.contains('is-paused') || btn.getAttribute('aria-pressed') === 'true'));
      };
      const syncPauseState = () => {
        const paused = isDiagramPaused();
        if (paused) {
          root.setAttribute('data-paused', 'true');
          tl.pause();
        } else {
          root.removeAttribute('data-paused');
          if (sectionVisible) tl.play();
        }
      };

      const handlePanelClick = (ev) => {
        if (ev.target instanceof Element && ev.target.closest('.dg-pause')) requestAnimationFrame(syncPauseState);
      };
      if (panelEl) panelEl.addEventListener('click', handlePanelClick);

      const wfSection = document.getElementById('workflow');
      if (wfSection && 'IntersectionObserver' in window) {
        if (ioObserver) ioObserver.disconnect();
        const rect = wfSection.getBoundingClientRect();
        sectionVisible = rect.bottom > 0 && rect.top < window.innerHeight;
        ioObserver = new IntersectionObserver(
          (entries) => {
            sectionVisible = entries.some((entry) => entry.isIntersecting);
            if (sectionVisible && !isDiagramPaused()) tl.play();
            else tl.pause();
          },
          { threshold: 0.15 }
        );
        ioObserver.observe(wfSection);
      }

      syncPauseState();
      disposeWorkflowAnime = () => {
        if (panelEl) panelEl.removeEventListener('click', handlePanelClick);
        tl.revert();
        orbsLayer.remove();
      };
    }

    async function mountKit() {
      try {
        const firstImport = !window.__fmKitMounted;
        window.__fmKitMounted = true;
        const loadKit = (url) => import(/* @vite-ignore */ url);
        const [sysMod, motionMod, layoutMod, dgMod] = await Promise.all([
          loadKit('/assets/system.js'),
          loadKit('/assets/motion/motion.js'),
          loadKit('/assets/layout/layout.js'),
          loadKit('/assets/diagrams/diagram.js'),
        ]);
        if (!active) return;
        if (!firstImport) {
          sysMod.default?.init?.();
          motionMod.refresh?.();
          layoutMod.default?.init?.();
        }
        dgMod.default?.auto?.(document);

        initWorkflowAnime();
        const dgHost = document.querySelector('#workflow .dg');
        if (dgHost && 'MutationObserver' in window) {
          let debounceTimer = null;
          wfObserver = new MutationObserver((mutations) => {
            const touched = mutations.some(
              (m) => m.target === dgHost || (m.target instanceof Element && m.target.classList.contains('dg-svg'))
            );
            if (!touched) return;
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => { if (active) initWorkflowAnime(); }, 80);
          });
          wfObserver.observe(dgHost, { childList: true });
          cleanups.push(() => clearTimeout(debounceTimer));
        }
      } catch (err) {
        console.warn('Landing kit init warning:', err);
        document.documentElement.dataset.ready = '1';
      }
    }
    mountKit();
    return () => {
      active = false;
      cleanups.forEach((fn) => fn());
      if (wfObserver) wfObserver.disconnect();
      if (ioObserver) ioObserver.disconnect();
      if (disposeWorkflowAnime) disposeWorkflowAnime();
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    };
  }, []);

  const handleNav = (path) => (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigateApp(path);
  };

  const handlePlayHeroTeaser = async () => {
    if (playingTeaser && audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setPlayingTeaser(false);
      return;
    }

    setPlayingTeaser(true);
    const sampleText =
      teaserMode === 'before'
        ? 'Uh hi, actually thanks for the offer, matlab I checked bands and yaar given my work, basically could we move to 24 LPA?'
        : 'Thank you for extending the offer. Based on three years cutting checkout API latency by 38 percent, I am targeting 24 LPA base and ready to sign this week.';

    const staticUrl =
      teaserMode === 'before'
        ? '/assets/samples/salary-negotiation-raw.mp3'
        : '/assets/samples/salary-negotiation-crisp.mp3';

    try {
      const headRes = await fetch(staticUrl, { method: 'HEAD' });
      const ct = headRes.headers?.get('content-type') || '';
      if (headRes.ok && !/text\/html/i.test(ct) && audioRef.current) {
        audioRef.current.src = staticUrl;
        audioRef.current.onended = () => setPlayingTeaser(false);
        await audioRef.current.play();
        return;
      }
    } catch {
      // fall through cleanly to live Sarvam TTS
    }

    try {
      const settings = loadSettings();
      const res = await fetch('/api/sarvam/tts', {
        method: 'POST',
        headers: getSarvamHeaders(settings),
        body: JSON.stringify({
          text: sampleText,
          languageCode: 'en-IN',
          model: settings.ttsModel || 'bulbul:v4-pro',
          speaker: teaserMode === 'before' ? 'shubh_enhi_companion' : 'simran_en_customer',
          pace: teaserMode === 'before' ? 0.94 : 1.06,
        }),
      });
      const data = await res.json();
      if (data.audioBase64 && audioRef.current) {
        const url = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
        audioRef.current.src = url;
        audioRef.current.onended = () => setPlayingTeaser(false);
        await audioRef.current.play();
        return;
      }
    } catch {
      // fall through cleanly
    }

    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(sampleText);
      utter.lang = 'en-IN';
      utter.rate = teaserMode === 'before' ? 0.92 : 1.04;
      utter.onend = () => setPlayingTeaser(false);
      window.speechSynthesis.speak(utter);
      return;
    }

    const fallback = buildSampleCadenceWav({ pauses: teaserMode === 'before', durationSec: 4.5 });
    if (audioRef.current) {
      audioRef.current.src = fallback.audioUrl;
      audioRef.current.onended = () => setPlayingTeaser(false);
      audioRef.current.play().catch(() => setPlayingTeaser(false));
    }
  };

  return createPortal(
    <>
      <audio ref={audioRef} className="hidden" />

      <header className="nav">
        <div className="wrap nav__bar">
          <a className="skip-link" href="#top">Skip to content</a>
          <a className="nav__logo" href="#top">
            <span className="mark" data-mark="ring" aria-hidden="true" />
            Fluency Mirror
          </a>

          <nav className="nav__links" aria-label="Main">
            <div className="nav__item">
              <a className="nav__link" href="#workflow">
                Workflow
                <svg className="chev" viewBox="0 0 12 12" aria-hidden="true">
                  <path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </a>
              <div className="nav__menu">
                <div className="wrap grid">
                  <div className="menu-col span-3">
                    <p className="t-label">90-Second Loop</p>
                    <a href="#workflow">Document AI to Prism Delta<span>End-to-end Sarvam pipeline</span></a>
                    <a href="#statement">Blind Capture<span>Hide live text to expose pauses</span></a>
                  </div>
                  <div className="menu-col span-3">
                    <p className="t-label">Sarvam AI Engine</p>
                    <a href="#features">Saaras v4 &amp; Voice Cloning<span>Hear Your Crisp Self in 30s</span></a>
                    <a href="/dashboard" onClick={handleNav('/dashboard')}>Progress Tracker<span>Streaks &amp; Crutch Heatmap</span></a>
                  </div>
                  <a className="menu-card span-3 start-10" href="/app?sample=1" onClick={handleNav('/app?sample=1')}>
                    <div className="panel">
                      <img
                        className="frame__img"
                        src="/assets/img/photo-f100898012-500.webp"
                        alt="Practicing spoken clarity on laptops"
                        width="500"
                        height="334"
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                    <span className="t-card">Launch Practice Studio</span>
                    <span className="t-small muted">1-Click Zero-Key Sample Diagnostic</span>
                  </a>
                </div>
              </div>
            </div>
            <div className="nav__item"><a className="nav__link" href="#statement">Why Voice</a></div>
            <div className="nav__item"><a className="nav__link" href="#features">Sarvam Stack</a></div>
            <div className="nav__item"><a className="nav__link" href="/scenarios" onClick={handleNav('/scenarios')}>Scenarios</a></div>
            <div className="nav__item"><a className="nav__link" href="/share/demo" onClick={handleNav('/share/demo')}>Delta Card</a></div>
          </nav>

          <div className="nav__actions">
            <button
              type="button"
              className="nav__link"
              style={{ background: 'transparent', border: 0, cursor: 'pointer', font: 'inherit' }}
              onClick={() => {
                document.querySelector('.nav.is-open')?.classList.remove('is-open');
                document.body.classList.remove('nav-locked');
                onOpenTour?.();
              }}
            >
              Quick Tour
            </button>
            <a className="btn btn--primary" href="/app" onClick={handleNav('/app')}>
              Try Fluency Mirror
              <ArrowGlyph />
            </a>
          </div>

          <button className="nav__toggle" type="button" aria-expanded="false" aria-label="Menu">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </header>

      <main id="top">
        {/* SECTION 1: HERO SPLIT */}
        <section className="hero hero--split" data-enter aria-labelledby="hero-h">
          <div className="wrap">
            <div className="hero-text grid hero__grid">
              <div className="hero__text span-5">
                <p className="hero__kicker">
                  <span className="dot" aria-hidden="true" />
                  <span>Resolution 04 · Powered by</span>
                  <SarvamWordmark tone="dark" size={11} />
                </p>
                <h1 id="hero-h">Speak clearly under pressure.</h1>
                <p className="hero__lead">
                  People know their craft, then stall or slip into &ldquo;matlab&rdquo; and &ldquo;basically&rdquo; when asked live. Train spoken clarity in 90 seconds a day for salary negotiations, pitches, tough conversations, and interviews.
                </p>
                <div className="btn-row">
                  <a className="btn btn--primary" href="/app?sample=1" onClick={handleNav('/app?sample=1')}>
                    Try 1-Click Sample Mirror
                    <ArrowGlyph />
                  </a>
                  <a className="btn btn--secondary" href="#workflow">See how it works</a>
                </div>
                <dl className="hero-facts">
                  <div><dt>Sarvam Stack</dt><dd>9 Native Products</dd></div>
                  <div><dt>Voice Mirror</dt><dd>Cloned Crisp Self</dd></div>
                  <div><dt>Hostel Mode</dt><dd>3.2x mic boost</dd></div>
                </dl>
              </div>

              <div className="hero__media span-6 start-7">
                <div className="panel" data-fx="grain-gradient" data-fx-seed="7">
                  <div className="stage">
                    <div className="at-center" style={{ '--w': '520px', width: 'calc(100% - 48px)', maxWidth: '520px' }}>
                      <div className="ui ui-panel fm-mock-panel" role="region" aria-label="Fluency Mirror interactive Before and After preview">
                        <div className="ui-head">
                          <span className="fm-head-brand" aria-hidden="true">
                            <SarvamLogomark tone="dark" size={13} />
                          </span>
                          <div className="fm-teaser-tabs" role="tablist">
                            <button
                              type="button"
                              className="fm-teaser-tab"
                              data-active={teaserMode === 'before' ? 'true' : undefined}
                              onClick={() => {
                                audioRef.current?.pause();
                                window.speechSynthesis?.cancel();
                                setPlayingTeaser(false);
                                setTeaserMode('before');
                              }}
                            >
                              Attempt 1 (Raw)
                            </button>
                            <button
                              type="button"
                              className="fm-teaser-tab"
                              data-active={teaserMode === 'crisp' ? 'true' : undefined}
                              onClick={() => {
                                audioRef.current?.pause();
                                window.speechSynthesis?.cancel();
                                setPlayingTeaser(false);
                                setTeaserMode('crisp');
                              }}
                            >
                              Crisp Self (13s)
                            </button>
                          </div>
                          <span className="ui-spacer" />
                          <button
                            type="button"
                            onClick={handlePlayHeroTeaser}
                            className="fm-teaser-play"
                          >
                            {playingTeaser ? 'Pause' : 'Listen'}
                          </button>
                          <span className="fm-kpi">
                            <strong>{teaserMode === 'before' ? '17.3s' : '2.1s'}</strong>
                            <span>to point</span>
                          </span>
                        </div>

                        <div className="fm-mock-body">
                          <div className="fm-wave-box">
                            <div className="fm-wave-meta">
                              <span>0:00</span>
                              <span className="fm-wave-codec">
                                <SarvamLogomark tone="dark" size={11} />
                                {teaserMode === 'before' ? 'Saaras v4 · 16 kHz PCM' : 'Instant Voice Cloning'}
                              </span>
                              <span>{teaserMode === 'before' ? 'Prism 46/100' : 'Prism 91/100'}</span>
                            </div>
                            <div className="fm-wave-track" aria-hidden="true">
                              {teaserMode === 'before' && (
                                <span
                                  className="fm-freeze-band"
                                  data-active={activeHeroEvent === 'h-3' ? 'true' : undefined}
                                />
                              )}
                              <span className="fm-wave-scan" />
                              {(teaserMode === 'before' ? HERO_WAVE_BARS : HERO_CLEAN_BARS).map((bar, idx) => (
                                <i
                                  key={idx}
                                  className={`fm-wave-bar${
                                    teaserMode === 'crisp'
                                      ? ' fm-wave-bar--clean'
                                      : bar.kind
                                        ? ` fm-wave-bar--${bar.kind}`
                                        : ''
                                  }`}
                                  data-active={teaserMode === 'before' && activeHeroEvent && bar.evId === activeHeroEvent ? 'true' : undefined}
                                  data-dim={teaserMode === 'before' && activeHeroEvent && bar.evId !== activeHeroEvent ? 'true' : undefined}
                                  style={{ '--h': bar.h }}
                                />
                              ))}
                            </div>
                          </div>

                          <div className="fm-ev-list" onMouseLeave={() => setActiveHeroEvent(null)}>
                            {teaserMode === 'before' ? (
                              HERO_DIAGNOSTIC_EVENTS.map((ev) => (
                                <div
                                  key={ev.id}
                                  className="fm-ev-row"
                                  data-active={activeHeroEvent === ev.id ? 'true' : undefined}
                                  onMouseEnter={() => setActiveHeroEvent(ev.id)}
                                >
                                  <span className="fm-ev-time">{ev.sec}</span>
                                  <span className={`fm-ev-tag${ev.kind === 'freeze' ? ' fm-ev-tag--freeze' : ''}`}>
                                    {ev.tag}
                                  </span>
                                  <span className="fm-ev-copy">
                                    <strong>{ev.label}</strong> <span>-&gt; {ev.fix}</span>
                                  </span>
                                </div>
                              ))
                            ) : (
                              <div className="p-2.5 text-xs leading-relaxed text-[var(--u-ink)]">
                                &ldquo;Thank you for extending the offer. Based on three years cutting checkout API latency by 38%, I am targeting 24 LPA base and ready to sign this week.&rdquo;
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="fm-beats">
                          <div className="fm-beats-head">
                            <span>3 Anchor Beats (Sarvam 105B)</span>
                            <span style={{ fontFamily: 'var(--font-mono)' }}>Bulbul v4 Armed</span>
                          </div>
                          {HERO_ANCHOR_BEATS.map((beat) => (
                            <div key={beat.key} className="fm-beat-row">
                              <span className="fm-beat-key">{beat.key}</span>
                              <span>{beat.text}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: WORKFLOW */}
        <section className="section" id="workflow" aria-labelledby="workflow-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="workflow-h">
                How a 90-second session works.{' '}
                <span className="muted">Saaras v4 logs real pauses while Instant Voice Cloning reveals your crisp delivery.</span>
              </h2>
            </div>

            <div className="grid fm-step-grid">
              <div>
                <p className="fm-step-num">01 · Document AI Context</p>
                <p className="fm-step-copy">Upload any PDF, note photo, or brief to extract 50 Saaras v4 domain keyterms.</p>
              </div>
              <div>
                <p className="fm-step-num">02 · Blind Capture (45s)</p>
                <p className="fm-step-copy">Speak with live words hidden as the 60fps AudioWorklet orb tracks &gt;1.2s silence freezes.</p>
              </div>
              <div>
                <p className="fm-step-num">03 · Hear Your Crisp Self</p>
                <p className="fm-step-copy">Replay 3s stumble windows and hear your own cloned voice nail the tightened 30s script.</p>
              </div>
              <div>
                <p className="fm-step-num">04 · Re-Speak &amp; Voice Agent</p>
                <p className="fm-step-copy">Re-speak from 3 Anchor Beats or spar a 3-round live Voice Agent with spoken interruptions and Prism deltas.</p>
              </div>
            </div>

            <div className="panel fill" style={{ marginTop: '28px', borderRadius: 'var(--r-lg)' }}>
              <div className="dg" data-diagram={DIAGRAM_SPEC} data-icon-base="/assets/icons" data-dg-phone="loop" />
            </div>
          </div>
        </section>

        {/* SECTION 3: BLIND CAPTURE & WHY VOICE COMES FIRST */}
        <section className="section" id="statement" data-moment="letters-assemble" aria-labelledby="statement-h">
          <div className="wrap">
            <div className="section-head" style={{ maxWidth: 'none' }}>
              <h2 id="statement-h" className="mo-la__type">Why live captions hide the real habit</h2>
            </div>

            <div className="grid grid--top fill">
              <div className="span-6" style={{ display: 'grid', gap: '20px', alignContent: 'start' }}>
                <p style={{ fontSize: '20px', lineHeight: '30px', color: 'var(--ink)' }}>
                  Reading live text lets you course-correct mid-sentence. High-stakes conversations do not. Fluency Mirror hides captions while recording raw speech in 22 Indian languages and code-mixed Hinglish.
                </p>

                <div className="fm-guard-list">
                  <div className="fm-guard-row">
                    <div className="fm-guard-title">
                      <span className="fm-guard-num">01 ·</span>
                      <span>Blind 45-second recall</span>
                    </div>
                    <p className="fm-guard-desc">Words stay hidden until you click Stop &amp; Analyze so genuine cadence surfaces.</p>
                  </div>
                  <div className="fm-guard-row">
                    <div className="fm-guard-title">
                      <span className="fm-guard-num">02 ·</span>
                      <span>Saaras v4 + 16 kHz PCM Verification</span>
                      <span className="fm-card-pill fm-card-pill--accent">Word Timestamps</span>
                    </div>
                    <p className="fm-guard-desc">Maps verbatim &ldquo;matlab&rdquo;, &ldquo;basically&rdquo;, and acoustic freezes to 3-second replay windows.</p>
                  </div>
                  <div className="fm-guard-row">
                    <div className="fm-guard-title">
                      <span className="fm-guard-num">03 ·</span>
                      <span>Your own voice, tightened cleanly</span>
                    </div>
                    <p className="fm-guard-desc">Sarvam Instant Voice Cloning speaks back your exact ideas without corporate script stiffness.</p>
                  </div>
                </div>
              </div>

              <div className="panel span-6 start-7" data-fx="grain-gradient" data-fx-seed="11" style={{ borderRadius: 'var(--r-lg)' }}>
                <div className="stage">
                  <div className="at-center" style={{ '--w': '480px', width: 'calc(100% - 48px)', maxWidth: '480px' }}>
                    <div className="ui ui-panel fm-blind-panel" role="region" aria-label="Blind Capture live masking state">
                      <div className="ui-head">
                        <span className="fm-head-brand" aria-hidden="true">
                          <SarvamLogomark tone="dark" size={13} />
                        </span>
                        <span className="ui-title">Blind Capture</span>
                        <span className="ui-chip ui-chip--accent ui-chip--live">Recording</span>
                        <span className="ui-spacer" />
                        <span className="fm-kpi">
                          <strong>00:24</strong>
                          <span>/ 00:45</span>
                        </span>
                      </div>

                      <div className="fm-blind-body">
                        <div className="fm-blind-mask">
                          <div className="fm-eq" aria-hidden="true">
                            <i /><i /><i /><i /><i />
                          </div>
                          <strong>Transcript hidden while speaking</strong>
                          <span>Saaras v4 captures verbatim fillers on stop. Only mic energy and pauses display live.</span>
                        </div>

                        <div className="fm-blind-metrics">
                          <div className="fm-blind-stat">
                            <span>Signal Format</span>
                            <strong>16 kHz PCM</strong>
                          </div>
                          <div className="fm-blind-stat">
                            <span>Freezes &gt;1.2s</span>
                            <strong>1 detected</strong>
                          </div>
                          <div className="fm-blind-stat">
                            <span>Hostel Whisper</span>
                            <strong>3.2x gain</strong>
                          </div>
                        </div>
                      </div>

                      <div className="fm-blind-nudge">
                        <span><strong>Sarvam Latest TTS:</strong> &ldquo;Give me the exact number first.&rdquo;</span>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px' }}>Cut Me Off</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: 6 SARVAM AI CAPABILITIES */}
        <section
          className="section ground-surface"
          id="features"
          data-moment="line-carries-colour"
          data-moment-opts='{"from":"base"}'
          aria-labelledby="features-h"
        >
          <div className="wrap">
            <div className="section-head fm-features-top">
              <h2 id="features-h">
                Built end-to-end on Sarvam AI.{' '}
                <span className="muted">Zero-key deterministic local fallback works everywhere with one click.</span>
              </h2>
              <div className="fm-brand-pill">
                <SarvamAttribution tone="dark" prefix="Core Stack · Powered by" size={13} />
              </div>
            </div>

            <div className="fm-triptych" aria-label="Fluency Mirror 90-second visual walkthrough">
              <figure className="fm-pictorial-card">
                <div className="fm-pictorial-media">
                  <img
                    src="/assets/img/photo-mic.jpg"
                    alt="Studio condenser microphone for 16 kHz Blind Capture"
                    width="960"
                    height="638"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <figcaption className="fm-pictorial-caption">
                  <strong>01 · 16 kHz Blind Capture</strong>
                  <span>Live text stays hidden while Saaras v4 and AudioWorklet catch real pauses.</span>
                </figcaption>
              </figure>

              <figure className="fm-pictorial-card">
                <div className="fm-pictorial-media">
                  <img
                    src="/assets/img/photo-headphones.jpg"
                    alt="Studio monitor headphones on speaker to hear your tightened crisp voice"
                    width="960"
                    height="640"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <figcaption className="fm-pictorial-caption">
                  <strong>02 · Hear Your Crisp Self</strong>
                  <span>Instant Voice Cloning plays your tightened 30s answer in your own voice.</span>
                </figcaption>
              </figure>

              <figure className="fm-pictorial-card">
                <div className="fm-pictorial-media">
                  <img
                    src="/assets/img/photo-desk.jpg"
                    alt="Daylight laptop desk prepared for daily 90-second speaking practice"
                    width="960"
                    height="640"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <figcaption className="fm-pictorial-caption">
                  <strong>03 · Resolution 04 Habit Arc</strong>
                  <span>Measure Time-to-Point, crutch drops, and Sarvam Prism deltas daily.</span>
                </figcaption>
              </figure>
            </div>

            <div className="grid fill">
              <article className="card card--row fm-card--featured m-nolift span-6">
                <div>
                  <div className="fm-card-head">
                    <span className="fm-card-badge" aria-hidden="true">
                      <img className="ic ic-20" src="/assets/icons/saaras.svg" alt="" width="20" height="20" loading="lazy" />
                    </span>
                    <h3>Saaras v4 + Mayura Cross-Lingual</h3>
                  </div>
                  <p>Runs verbatim capture for filler exposure alongside Mayura translation across 11+ Indian languages with 50 keyterms.</p>
                </div>
                <div className="fm-card-meta">
                  <span className="fm-card-pill fm-card-pill--accent">saaras:v4</span>
                  <span className="fm-card-pill">mayura:v1</span>
                </div>
              </article>

              <article className="card card--row m-nolift span-6">
                <div>
                  <div className="fm-card-head">
                    <span className="fm-card-badge" aria-hidden="true">
                      <img className="ic ic-20" src="/assets/icons/voice-clone.svg" alt="" width="20" height="20" loading="lazy" />
                    </span>
                    <h3>Instant Voice Cloning (&ldquo;Hear Your Crisp Self&rdquo;)</h3>
                  </div>
                  <p>Clones the cleanest window of your 16 kHz WAV so you hear your tightened 30s answer in your own voice.</p>
                </div>
                <div className="fm-card-meta">
                  <span className="fm-card-pill fm-card-pill--accent">Voice Cloning Beta</span>
                  <span className="fm-card-pill">Bulbul Fallback</span>
                </div>
              </article>

              <article className="card card--row m-nolift span-6">
                <div>
                  <div className="fm-card-head">
                    <span className="fm-card-badge" aria-hidden="true">
                      <img className="ic ic-20" src="/assets/icons/bulbul.svg" alt="" width="20" height="20" loading="lazy" />
                    </span>
                    <h3>3-Round Voice Agents + &ldquo;Cut Me Off&rdquo;</h3>
                  </div>
                  <p>Spars live across 3 regional or English voice rounds, interrupts preambles at 15s, and matches regional speakers automatically.</p>
                </div>
                <div className="fm-card-meta">
                  <span className="fm-card-pill fm-card-pill--accent">Voice Agents</span>
                  <span className="fm-card-pill">Sarvam&apos;s Latest TTS (Beta)</span>
                  <span className="fm-card-pill">13 v4 Personas</span>
                </div>
              </article>

              <article className="card card--row m-nolift span-6">
                <div>
                  <div className="fm-card-head">
                    <span className="fm-card-badge" aria-hidden="true">
                      <img className="ic ic-20" src="/assets/icons/prism.svg" alt="" width="20" height="20" loading="lazy" />
                    </span>
                    <h3>Sarvam 105B, Token Factory &amp; Prism</h3>
                  </div>
                  <p>Generates 3 Anchor Beats, Gemma/Qwen second opinions via Token Factory, and calibrated Prism rubric scores.</p>
                </div>
                <div className="fm-card-meta">
                  <span className="fm-card-pill">sarvam-105b</span>
                  <span className="fm-card-pill">token-factory</span>
                  <span className="fm-card-pill">sarvam-prism</span>
                </div>
              </article>

              <article className="card card--row m-nolift span-6">
                <div>
                  <div className="fm-card-head">
                    <span className="fm-card-badge" aria-hidden="true">
                      <img className="ic ic-20" src="/assets/icons/ui-mic.svg" alt="" width="20" height="20" loading="lazy" />
                    </span>
                    <h3>60fps MirrorOrb &amp; Whisper 3.2x Capture</h3>
                  </div>
                  <p>Streams 16 kHz AudioWorklet PCM into a reactive WebGL aperture that pulses with voice energy and amber-alerts on &gt;1.2s freezes.</p>
                </div>
                <div className="fm-card-meta">
                  <span className="fm-card-pill">MirrorOrb WebGL</span>
                  <span className="fm-card-pill">AudioWorklet 16 kHz</span>
                  <span className="fm-card-pill">Whisper 3.2x</span>
                </div>
              </article>

              <article className="card card--row m-nolift span-6">
                <div>
                  <div className="fm-card-head">
                    <span className="fm-card-badge" aria-hidden="true">
                      <img className="ic ic-20" src="/assets/icons/doc-ai.svg" alt="" width="20" height="20" loading="lazy" />
                    </span>
                    <h3>Document AI, Dictate &amp; Jargon Dict</h3>
                  </div>
                  <p>Extracts 50 PDF/note keyterms via Sarvam Vision, runs Sarvam Dictate bullet cleanup, and enforces Pronunciation Dictionaries.</p>
                </div>
                <div className="fm-card-meta">
                  <span className="fm-card-pill">Sarvam Vision</span>
                  <span className="fm-card-pill">dictate-v1</span>
                  <span className="fm-card-pill">Pronunciation Dict</span>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* SECTION 5: EVERYDAY & CAREER SCENARIOS */}
        <section className="section" id="drills" aria-labelledby="drills-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="drills-h">
                Everyday clarity &amp; career drills.{' '}
                <span className="muted">
                  Upload any PDF, deck, or scanned note image to add custom keyterms.{' '}
                  <a href="/scenarios" onClick={handleNav('/scenarios')} style={{ color: 'var(--accent)', textDecoration: 'underline', textUnderlineOffset: '3px' }}>
                    Browse full scenario directory -&gt;
                  </a>
                </span>
              </h2>
            </div>

            <div className="grid fill">
              <div className="fm-drills-card span-6">
                <ul className="rows">
                  <li>
                    <a className="fm-drill-link" href="/app?scenario=salary-negotiation" onClick={handleNav('/app?scenario=salary-negotiation')}>
                      <span className="rows__name">Salary &amp; Rate Negotiation</span>
                      <span className="rows__value fm-drill-time">45s -&gt;</span>
                      <p>Anchor your researched compensation range clearly without apologetic hedging.</p>
                    </a>
                  </li>
                  <li>
                    <a className="fm-drill-link" href="/app?scenario=sixty-second-pitch" onClick={handleNav('/app?scenario=sixty-second-pitch')}>
                      <span className="rows__name">60-Second Pitch / Explain Your Idea</span>
                      <span className="rows__value fm-drill-time">45s -&gt;</span>
                      <p>State who hurts, your mechanism, and real traction in under 5 seconds.</p>
                    </a>
                  </li>
                  <li>
                    <a className="fm-drill-link" href="/app?scenario=tough-everyday-convo" onClick={handleNav('/app?scenario=tough-everyday-convo')}>
                      <span className="rows__name">Tough Everyday Conversation</span>
                      <span className="rows__value fm-drill-time">45s -&gt;</span>
                      <p>Set boundaries calmly with a manager, landlord, or stakeholder.</p>
                    </a>
                  </li>
                  <li>
                    <a className="fm-drill-link" href="/app?scenario=placement-project" onClick={handleNav('/app?scenario=placement-project')}>
                      <span className="rows__name">Campus Placement, Standup &amp; STAR</span>
                      <span className="rows__value fm-drill-time">45s -&gt;</span>
                      <p>Explain backend impact, blockers, and bug fixes without Hinglish crutches.</p>
                    </a>
                  </li>
                </ul>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 2px 6px', gap: '10px 12px', flexWrap: 'wrap' }}>
                  <SarvamAttribution tone="dark" prefix="Custom drills via Document AI ·" size={11} />
                  <SarvamMotif tone="dark" width={90} />
                </div>
              </div>

              <div className="frame frame--photo frame--fill span-6 start-7">
                <img
                  className="frame__img"
                  src="/assets/img/photo-d183-960.webp"
                  srcSet="/assets/img/photo-d183-960.webp 960w, /assets/img/photo-d183.webp 1280w"
                  sizes="(max-width: 1023px) 100vw, 50vw"
                  width="960"
                  height="640"
                  alt="Open notebook and pencil on wooden desk"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER.CLOSING */}
      <footer className="footer closing ground-surface" id="close" aria-labelledby="close-h">
        <div className="wrap">
          <div className="closing__cta fm-close-panel">
            <SarvamMotif tone="light" width={150} className="fm-close-motif" />
            <div className="fm-close-copy">
              <div className="fm-close-eyebrow">
                <SarvamAttribution tone="light" prefix="90-Second Daily Habit · Powered by" size={11} />
              </div>
              <h2 id="close-h">Hear your clearest self in 90 seconds</h2>
              <p className="fm-close-sub">
                Test zero-key deterministic diagnostics right away or connect your Indus API key for live Saaras v4, Instant Voice Cloning, Bulbul v4, Sarvam 105B, Prism, and Document AI.
              </p>
              <ul className="fm-close-pills" aria-label="Highlights">
                <li>1-Click Sample Diagnostics</li>
                <li>Zero-Key Fallback Ready</li>
                <li>Single Docker Container</li>
              </ul>
            </div>

            <div className="fm-close-actions">
              <a className="btn btn--primary fm-close-btn" href="/app?sample=1" onClick={handleNav('/app?sample=1')}>
                Launch Practice Studio
                <ArrowGlyph />
              </a>
              <span className="fm-close-note">Resolution 04 · Learn a New Skill</span>
            </div>
          </div>

          <div className="closing__links">
            <div className="grid">
              <div className="span-4 stack-4">
                <a className="nav__logo" href="#top">
                  <span className="mark" data-mark="ring" aria-hidden="true" />
                  Fluency Mirror
                </a>
                <p className="footer__lede">Voice-first spoken clarity coach trained on your own voice and pauses.</p>
                <div className="fm-footer-partner">
                  <SarvamAttribution tone="dark" prefix="Powered by" size={13} />
                </div>
              </div>
              <div className="span-2 footer__col">
                <h3>Product</h3>
                <ul>
                  <li><a href="#workflow">90s Loop</a></li>
                  <li><a href="#statement">Blind Capture</a></li>
                </ul>
              </div>
              <div className="span-2 footer__col">
                <h3>Sarvam Engine</h3>
                <ul>
                  <li><a href="#features">Saaras + Voice Clone</a></li>
                  <li><a href="#features">Bulbul v4 + Prism</a></li>
                </ul>
              </div>
              <div className="span-2 footer__col">
                <h3>Studio</h3>
                <ul>
                  <li><a href="/app" onClick={handleNav('/app')}>Practice Studio</a></li>
                  <li><a href="/dashboard" onClick={handleNav('/dashboard')}>Progress Tracker</a></li>
                </ul>
              </div>
              <div className="span-2 footer__col">
                <h3>Verify</h3>
                <ul>
                  <li><a href="/share/demo" onClick={handleNav('/share/demo')}>Sample Delta Card</a></li>
                  <li><a href="/credits.html">Photo credits</a></li>
                </ul>
              </div>
            </div>

            <div className="footer__legal">
              <span>2026 Fluency Mirror · Built for Sarvam AI Year-End Hackathon</span>
              <div className="socials" />
              <a className="credits" href="/credits.html">Photographs via Wikimedia Commons</a>
            </div>
          </div>
        </div>
      </footer>
    </>,
    document.body
  );
}
