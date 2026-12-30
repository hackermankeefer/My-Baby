import { useEffect, useMemo, useRef, useState } from 'react';

// A single gently-drifting sakura petal.
// The parent (.petal-field) positions it absolutely; the petal handles
// its own slow fall + sway + spin via CSS keyframes driven by inline
// CSS custom properties (--sway, --spin) and per-petal size / duration.
function Petal({ seed }) {
  // Deterministic pseudo-random values from the seed so the field is
  // stable across re-renders but varied per petal.
  const r = (n) => {
    const x = Math.sin((seed + 1) * 91.7 + n * 13.3) * 10000;
    return x - Math.floor(x); // 0..1
  };
  const size = 10 + r(1) * 14; // 10–24px
  const fallTime = 9 + r(2) * 9; // 9–18s
  const delay = -r(3) * fallTime; // start mid-fall so the screen is already alive
  const sway = 18 + r(4) * 26; // 18–44px horizontal drift
  const spin = 360 + r(5) * 360; // 360–720deg over the fall
  const startLeft = r(6) * 100; // 0–100%
  const startTop = -10 - r(7) * 20; // start above the viewport

  const styles = {
    left: `${startLeft}%`,
    top: `${startTop}%`,
    width: `${size}px`,
    height: `${size * 1.35}px`,
    animationDuration: `${fallTime}s`,
    animationDelay: `${delay}s`,
    ['--sway']: `${sway}px`,
    ['--spin']: `${spin}deg`,
    opacity: 0.5 + r(8) * 0.45,
  };

  return (
    <span className="petal" style={styles} aria-hidden="true">
      <svg viewBox="0 0 20 27" width="100%" height="100%">
        <path
          d="M10 0 C 4 6, 0 14, 1.5 20 C 3 25, 7 27, 10 24 C 13 27, 17 25, 18.5 20 C 20 14, 16 6, 10 0 Z"
          fill="currentColor"
        />
      </svg>
    </span>
  );
}

// Renders N sakura petals absolutely positioned over the whole page.
// Fixed layer, behind content (z-index 0), pointer-events none so it
// never blocks clicks on the photos / lightbox / buttons.
// On phones we render fewer petals so the page doesn't get too busy.
export default function FallingPetals({ count }) {
  const ref = useRef(null);
  const [enabled, setEnabled] = useState(true);
  const [mobile, setMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 600,
  );

  // Respect reduced motion: render nothing at all.
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    setEnabled(!m.matches);
    const handler = (e) => setEnabled(!e.matches);
    m.addEventListener('change', handler);
    return () => m.removeEventListener('change', handler);
  }, []);

  // Track viewport size to scale the petal count down on phones.
  useEffect(() => {
    const onResize = () => setMobile(window.innerWidth <= 600);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const effectiveCount = count ?? (mobile ? 12 : 26);
  const seeds = useMemo(
    () => Array.from({ length: effectiveCount }, (_, i) => i + 1),
    [effectiveCount],
  );

  if (!enabled) return null;

  return (
    <div className="petal-field" ref={ref} aria-hidden="true">
      {seeds.map((seed) => (
        <Petal key={seed} seed={seed} />
      ))}
    </div>
  );
}
