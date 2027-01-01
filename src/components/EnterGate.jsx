import { useEffect, useRef, useState } from 'react';
import FallingPetals from './FallingPetals.jsx';

// A full-screen "majestic" entry overlay. Pressing the ring button is the
// user gesture that lets the browser start the Spotify playlist, so the
// music begins the instant the visitor enters.
//   * dim plum background with a soft radial glow
//   * falling sakura petals drifting over it
//   * one hand-drawn ring button: "enter our world"
// Fades + scales out on entry, then App unmounts it and starts the music.
export default function EnterGate({ onEnter }) {
  const [leaving, setLeaving] = useState(false);
  const btnRef = useRef(null);
  const timerRef = useRef(null);

  // Land focus on the button on mount (a11y).
  useEffect(() => {
    btnRef.current?.focus();
  }, []);

  // Clean up the fade-out timer on unmount.
  useEffect(() => () => clearTimeout(timerRef.current), []);

  const enter = () => {
    setLeaving(true);
    // Let the heart-blob snap-open reveal play (~1.2s), then tell the
    // parent to unmount + start the music.
    timerRef.current = setTimeout(onEnter, 1250);
  };

  return (
    <div
      className={`enter-gate ${leaving ? 'enter-gate-leaving' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Enter our world — the music will start"
    >
      {/* Cartoon "heart-blob snap open": on click this cream heart grows
          outward from the heart's center until it covers the whole
          screen, then the page is revealed behind it. */}
      <svg
        className="enter-blob"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
      </svg>

      <FallingPetals count={30} />

      <div className="enter-gate-inner">
        <button
          ref={btnRef}
          type="button"
          className="enter-gate-ring"
          onClick={enter}
          aria-label="Enter our world and start the music"
        >
          <svg className="enter-heart" viewBox="0 0 24 24" aria-hidden="true">
            {/* 3 heart-shaped outlines pulsing outward from the filled heart */}
            <path className="enter-heart-outline enter-heart-outline-1" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            <path className="enter-heart-outline enter-heart-outline-2" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            <path className="enter-heart-outline enter-heart-outline-3" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            {/* the filled heart in the middle */}
            <path className="enter-heart-fill" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
        </button>

        <p className="enter-gate-title">enter our world</p>
      </div>
    </div>
  );
}
