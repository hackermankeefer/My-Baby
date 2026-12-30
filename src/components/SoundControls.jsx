import { useEffect, useRef, useState } from 'react';

// A speaker built from an inline SVG. Shows 3 wavy "sound wave" arcs
// when there's volume; swaps to an X when muted.
function SpeakerIcon({ muted }) {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
      {/* Speaker body */}
      <path d="M3 9.5H5.5L10 5.5V20.5L5.5 16.5H3Z" fill="currentColor" />
      {!muted ? (
        <>
          <path
            className="wave wave-1"
            d="M14 9.5C15.4 10.7 16 12.3 16 13.5C16 14.7 15.4 16.3 14 17.5"
            stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"
          />
          <path
            className="wave wave-2"
            d="M17 7C19.5 9 20.7 11.2 20.7 13.5C20.7 15.8 19.5 18 17 20"
            stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"
          />
          <path
            className="wave wave-3"
            d="M20 4.5C23.5 7.4 25.2 10.4 25.2 13.5C25.2 16.6 23.5 19.6 20 22.5"
            stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"
          />
        </>
      ) : (
        <path d="M15 9L22 16M22 9L15 16" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      )}
    </svg>
  );
}

// Global, always-visible audio controls pinned to the corner.
//   * click the speaker button  -> mute / unmute
//   * hover / focus             -> a small volume slider appears
//
// Controls the LOCAL <audio> element (window.__localAudio) that
// LocalAudioPlayer exposes. This gives us real volume/mute/play
// that works in every browser — no cross-origin iframe problems.
export default function SoundControls() {
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [showSlider, setShowSlider] = useState(false);
  const audioRef = useRef(null);

  // Grab the local audio element reference (created by LocalAudioPlayer).
  useEffect(() => {
    const find = () => {
      const el = typeof window !== 'undefined' && window.__localAudio;
      if (el) audioRef.current = el;
    };
    find();
    const timer = setInterval(find, 200);
    const stop = setTimeout(() => clearInterval(timer), 8000);
    return () => {
      clearInterval(timer);
      clearTimeout(stop);
    };
  }, []);

  const applyMute = (mute) => {
    const audio = audioRef.current;
    if (audio) audio.muted = mute;
  };

  const applyVolume = (vol) => {
    const audio = audioRef.current;
    if (audio) audio.volume = vol;
  };

  const toggleMute = () => {
    setMuted((m) => {
      const next = !m;
      applyMute(next);
      return next;
    });
  };

  const handleVolume = (nextVolume) => {
    const isMuted = nextVolume === 0;
    setVolume(nextVolume);
    setMuted(isMuted);
    applyVolume(nextVolume);
    if (isMuted) applyMute(true);
  };

  // Sync local state with the audio element on mount/visibility changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const sync = () => {
      setMuted(audio.muted);
      setVolume(audio.volume);
    };
    sync();
    audio.addEventListener('volumechange', sync);
    return () => audio.removeEventListener('volumechange', sync);
  }, []);

  return (
    <div
      className="sound-controls"
      onPointerEnter={() => setShowSlider(true)}
      onPointerLeave={() => setShowSlider(false)}
      onFocusCapture={() => setShowSlider(true)}
      onBlurCapture={() => setShowSlider(false)}
    >
      <button
        type="button"
        className={`sound-toggle ${muted ? 'sound-toggle-muted' : ''}`}
        onClick={toggleMute}
        aria-label={muted ? 'Unmute music' : 'Mute music'}
        aria-pressed={muted}
      >
        <SpeakerIcon muted={muted} />
      </button>

      {showSlider && (
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={muted ? 0 : volume}
          onChange={(e) => handleVolume(parseFloat(e.target.value))}
          onPointerDown={() => setMuted(false)}
          aria-label="Music volume"
          className="sound-slider"
        />
      )}
    </div>
  );
}