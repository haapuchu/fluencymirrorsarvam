import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, spring } from 'animejs';

/**
 * Lightweight native rolling number counter powered by animejs.
 */
export function RollingCounter({
  value,
  decimals = 0,
  startFromZero = true,
  duration = 620,
  prefix = '',
  suffix = '',
  className = '',
}) {
  const numericTarget = Number(value);
  const isValid = value !== null && value !== undefined && Number.isFinite(numericTarget);
  const [displayVal, setDisplayVal] = useState(() =>
    !isValid ? 0 : startFromZero ? 0 : numericTarget
  );
  const prevValRef = useRef(startFromZero ? 0 : numericTarget);

  useEffect(() => {
    if (!isValid) return undefined;
    const fromVal = Number.isFinite(prevValRef.current) ? prevValRef.current : 0;
    if (Math.abs(fromVal - numericTarget) < 1e-4) {
      setDisplayVal(numericTarget);
      return undefined;
    }

    const proxy = { val: fromVal };
    const anim = animate(proxy, {
      val: numericTarget,
      duration,
      ease: 'outExpo',
      onUpdate: () => {
        setDisplayVal(proxy.val);
      },
      onComplete: () => {
        prevValRef.current = numericTarget;
        setDisplayVal(numericTarget);
      },
    });

    return () => {
      prevValRef.current = proxy.val;
      anim?.pause?.();
      anim?.revert?.();
    };
  }, [duration, isValid, numericTarget]);

  if (!isValid) {
    return <span className={`tabular-nums ${className}`}>{String(value ?? '-')}</span>;
  }

  const formatted =
    decimals > 0
      ? displayVal.toFixed(decimals)
      : String(Math.round(displayVal));

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

/**
 * Minimalist Swiss tabs with an animejs spring-driven Obsidian dot indicator.
 * Tracks both X and Y coordinates so wrapped mobile rows stay accurately aligned.
 */
export function BouncingDotTabs({
  tabs = [],
  activeKey,
  onChange,
  ariaLabel = 'Filter options',
  className = '',
}) {
  const wrapRef = useRef(null);
  const btnRefs = useRef(new Map());
  const dotRef = useRef(null);
  const hasPositionedRef = useRef(false);

  const tabsKey = tabs.map((t) => `${t.key}:${t.count ?? ''}`).join('|');

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const dot = dotRef.current;
    const activeBtn = btnRefs.current.get(activeKey);
    if (!wrap || !dot || !activeBtn) {
      if (dot) dot.style.opacity = '0';
      return;
    }

    const wrapRect = wrap.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    const targetX = Math.round(btnRect.left - wrapRect.left + btnRect.width / 2 - 3);
    const targetY = Math.round(btnRect.bottom - wrapRect.top + 2);

    if (!hasPositionedRef.current) {
      dot.style.left = `${targetX}px`;
      dot.style.top = `${targetY}px`;
      dot.style.opacity = '1';
      hasPositionedRef.current = true;
      return;
    }

    const anim = animate(dot, {
      left: `${targetX}px`,
      top: `${targetY}px`,
      scaleX: [1, 1.85, 1],
      opacity: 1,
      ease: spring({ bounce: 0.38, duration: 420 }),
    });

    return () => {
      anim?.pause?.();
    };
  }, [activeKey, tabsKey]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || typeof ResizeObserver === 'undefined') return undefined;

    const ro = new ResizeObserver(() => {
      const dot = dotRef.current;
      const activeBtn = btnRefs.current.get(activeKey);
      if (!dot || !activeBtn) return;
      const wrapRect = wrap.getBoundingClientRect();
      const btnRect = activeBtn.getBoundingClientRect();
      dot.style.left = `${Math.round(btnRect.left - wrapRect.left + btnRect.width / 2 - 3)}px`;
      dot.style.top = `${Math.round(btnRect.bottom - wrapRect.top + 2)}px`;
    });
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [activeKey]);

  return (
    <div className={`max-w-full overflow-x-auto fm-no-scrollbar -mx-0.5 px-0.5 ${className}`}>
      <div
        ref={wrapRef}
        role="tablist"
        aria-label={ariaLabel}
        className="relative inline-flex flex-nowrap sm:flex-wrap items-center gap-x-1.5 gap-y-3 pb-3"
      >
        {tabs.map((tab) => {
          const isActive = activeKey === tab.key;
          return (
            <button
              key={tab.key}
              ref={(el) => {
                if (el) btnRefs.current.set(tab.key, el);
                else btnRefs.current.delete(tab.key);
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange?.(tab.key)}
              className={`shrink-0 whitespace-nowrap min-h-[36px] sm:min-h-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors inline-flex items-center gap-1.5 border ${
                isActive
                  ? 'bg-slate-950 text-white border-slate-950 shadow-sm'
                  : 'bg-white/90 text-slate-600 border-slate-200 hover:border-slate-400 hover:text-slate-950'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count ? (
                <span
                  className={`text-[11px] font-semibold px-1.5 rounded-full tabular-nums ${
                    isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {tab.count}
                </span>
              ) : null}
            </button>
          );
        })}
        <span
          ref={dotRef}
          aria-hidden="true"
          className="pointer-events-none absolute w-1.5 h-1.5 rounded-full bg-slate-950"
          style={{ opacity: 0, left: 0, top: 0 }}
        />
      </div>
    </div>
  );
}

const VARIANT_CLASSES = {
  primary: 'btn btn-primary',
  accent: 'btn btn-accent',
  dark: 'bg-slate-950 text-white hover:bg-slate-900',
  ghost: 'btn btn-ghost bg-white border border-slate-200 hover:border-slate-900',
  white:
    'inline-flex items-center justify-center rounded-lg bg-white text-slate-950 font-semibold hover:bg-blue-50 hover:text-blue-700 active:scale-[0.98] transition-all px-5 py-2.5 text-xs sm:text-sm',
  custom: '',
};

const SIZE_CLASSES = {
  sm: 'btn-sm',
  md: '',
  lg: 'btn-lg',
  none: '',
};

/**
 * Editorial CTA button featuring smooth two-layer vertical label slide micro-interaction.
 */
export function LabelSlideButton({
  children,
  prefixIcon = null,
  arrow = '',
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  className = '',
  onClick,
  ...rest
}) {
  const baseCls = VARIANT_CLASSES[variant] ?? VARIANT_CLASSES.primary;
  const sizeCls = variant === 'white' || variant === 'custom' ? '' : (SIZE_CLASSES[size] || '');
  const arrowDir = arrow === '<-' ? 'group-hover:-translate-x-0.5' : 'group-hover:translate-x-0.5';

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`${baseCls} ${sizeCls} ${disabled ? 'opacity-50 cursor-not-allowed' : 'group'} inline-flex items-center justify-center gap-2 ${className}`.trim()}
      {...rest}
    >
      {prefixIcon}
      <span className="relative inline-flex overflow-hidden leading-tight">
        <span
          className={`inline-block transition-transform duration-200 ease-out ${
            disabled ? '' : 'group-hover:-translate-y-full'
          }`}
        >
          {children}
        </span>
        {!disabled && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 inline-block translate-y-full transition-transform duration-200 ease-out group-hover:translate-y-0"
          >
            {children}
          </span>
        )}
      </span>
      {arrow && (
        <span
          aria-hidden="true"
          className={`inline-block transition-transform duration-200 ${disabled ? '' : arrowDir}`}
        >
          {arrow === '->' ? '→' : arrow === '<-' ? '←' : arrow}
        </span>
      )}
    </button>
  );
}

const PERSONA_GRADIENTS = [
  ['#090D16', '#1D4ED8', '#38BDF8'],
  ['#09090B', '#0F766E', '#2DD4BF'],
  ['#1E1B4B', '#4338CA', '#818CF8'],
  ['#0F172A', '#0369A1', '#7DD3FC'],
];

/**
 * Deterministic lightweight SVG aura orb for counterpart personas (0 extra bundle bloat).
 */
export function PersonaAuraBadge({ name = 'Agent', size = 20 }) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  const [c0, c1, c2] = PERSONA_GRADIENTS[hash % PERSONA_GRADIENTS.length];
  const gradId = `fm-aura-${hash}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="rounded-full ring-1 ring-slate-200/90 shrink-0 block"
    >
      <defs>
        <radialGradient id={gradId} cx="32%" cy="30%" r="75%">
          <stop offset="0%" stopColor={c2} />
          <stop offset="55%" stopColor={c1} />
          <stop offset="100%" stopColor={c0} />
        </radialGradient>
      </defs>
      <circle cx="12" cy="12" r="12" fill={`url(#${gradId})`} />
      <circle cx="9" cy="8.5" r="3" fill="#ffffff" fillOpacity="0.22" />
    </svg>
  );
}
