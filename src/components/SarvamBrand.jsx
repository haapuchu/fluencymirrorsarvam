import React from 'react';

const WORDMARK_HEIGHTS = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 18,
};

/**
 * Official Sarvam AI wordmark (black on light surfaces, white on dark surfaces).
 * Always rendered independently of the mandala logomark with clear breathing room.
 */
export function SarvamWordmark({
  tone = 'dark',
  size = 'sm',
  className = '',
  style,
  alt = 'Sarvam AI',
}) {
  const height = typeof size === 'number' ? size : (WORDMARK_HEIGHTS[size] || 13);
  const src =
    tone === 'light'
      ? '/assets/icons/sarvam-wordmark-white.svg'
      : '/assets/icons/sarvam-wordmark-black.svg';

  return (
    <img
      src={src}
      alt={alt}
      height={height}
      decoding="async"
      className={`inline-block shrink-0 select-none ${className}`}
      style={{
        height: `${height}px`,
        width: 'auto',
        display: 'inline-block',
        verticalAlign: 'middle',
        ...style,
      }}
    />
  );
}

/**
 * Official Sarvam AI mandala logomark (standalone badge mark).
 * Black on light grounds, white on dark grounds; never combined in one lockup with wordmark.
 */
export function SarvamLogomark({
  tone = 'dark',
  size = 16,
  className = '',
  style,
  alt = '',
  decorative = true,
}) {
  const src =
    tone === 'light'
      ? '/assets/icons/sarvam-logo-white.svg'
      : '/assets/icons/sarvam-logo-black.svg';

  return (
    <img
      src={src}
      alt={decorative ? '' : alt}
      aria-hidden={decorative ? 'true' : undefined}
      width={size}
      height={size}
      decoding="async"
      className={`inline-block shrink-0 select-none ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        objectFit: 'contain',
        display: 'inline-block',
        verticalAlign: 'middle',
        ...style,
      }}
    />
  );
}

/**
 * Official decorative Sarvam UI motif divider (ornamental scrollwork, not the logo).
 */
export function SarvamMotif({
  tone = 'dark',
  width = 124,
  className = '',
  style,
}) {
  const src =
    tone === 'light'
      ? '/assets/icons/sarvam-motif.svg'
      : '/assets/icons/sarvam-motif-ink.svg';

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={width}
      height={Math.round((width * 35) / 228)}
      decoding="async"
      className={`select-none pointer-events-none ${className}`}
      style={{
        display: 'inline-block',
        flexShrink: 0,
        width: `${width}px`,
        height: 'auto',
        opacity: tone === 'light' ? 0.38 : 0.28,
        ...style,
      }}
    />
  );
}

/**
 * Co-branding attribution lockup ("Powered by [Sarvam Wordmark]") obeying Sarvam partnership rules.
 * Layout is provided by low-specificity :where(.fm-sarvam-attr) in index.html + src/index.css so
 * responsive Tailwind classes like `hidden md:inline-flex` are never overridden by inline styles.
 */
export function SarvamAttribution({
  tone = 'dark',
  prefix = 'Powered by',
  size = 'xs',
  className = '',
  prefixClassName = '',
  style,
}) {
  const defaultColor = tone === 'light' ? '#e2e8f0' : '#475569';

  return (
    <span
      className={`fm-sarvam-attr ${className}`}
      style={style}
    >
      {prefix ? (
        <span
          className={`fm-sarvam-attr__prefix ${prefixClassName}`}
          style={{
            color: defaultColor,
            fontWeight: 500,
            letterSpacing: '-0.01em',
            lineHeight: 1.25,
          }}
        >
          {prefix}
        </span>
      ) : null}
      <SarvamWordmark tone={tone} size={size} />
    </span>
  );
}
