import { useEffect, useRef, useState } from 'react';
import { VolumeX } from 'lucide-react';

// A speaker built from an inline SVG + 3 wavy "sound wave" arcs.
// When muted, the waves are hidden and a small "x" is shown instead.
function SpeakerIcon({ muted }) {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
      {/* Speaker body */}
      <path
        d="M3 9.5H5.5L10 5.5V20.5L5.5 16.5H3Z"
        fill="currentColor"
      />
      {!muted ? (
        <>
          {/* Three wavy volume arcs, increasing in size */}
          <path
            className="wave wave-1"
            d="M14 9.5C15.4 10.7 16 12.3 16 13.5C16 14.7 15.4 16.3 14 17.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            className="wave wave-2"
            d="M17 7C19.5 9 20.7 11.2 20.7 13.5C20.7 15.8 19.5 18 17 20"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            className="wave wave-3"
            d="M20 4.5C23.5 7.4 25.2 10.4 25.2 13.5C25.2 16.6 23.5 19.6 20 22.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          {/* X mark over the speaker */}
          <path d="M15 9L22 16M22 9L15 16" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

// Global, always-visible Spotify controls pinned to the top-left corner.
//   * click the speaker button  -> mute / unmute (icon flips to a speaker-with-X)
//   * hover / focus             -> a small volume slider appears
// It talks to the Spotify embed iframe on the page via its "command"
// message protocol. Browsers only let the embed autoplay after the
// visitor first clicks/touches the page (Chrome autoplay policy).
export default function SoundControls() {
  const iframeRef = useRef(null);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [showSlider, setShowSlider] = useState(false);

  // The Spotify iframe only accepts messages from its own origin, so we
  // send the single documented "command" message type.
  const post = (action) => {
    const frame = iframeRef.current;
    if (!frame) return;
    frame.contentWindow?.postMessage(
      JSON.stringify({ type: 'command', action }),
      'https://open.spotify.com',
    );
  };

  // Find the Spotify iframe wherever it lives on the page.
  useEffect(() => {
    const findIframe = () => {
      const el = document.querySelector('iframe.spotify-embed');
      if (el && iframeRef.current !== el) {
        iframeRef.current = el;
      }
    };
    findIframe();
    const timer = setInterval(findIframe, 150);
    const stop = setTimeout(() => clearInterval(timer), 4000);
    return () => {
      clearInterval(timer);
      clearTimeout(stop);
    };
  }, []);

  // Slider move: set the level and un-mute.
  const handleVolume = (nextVolume) => {
    setVolume(nextVolume);
    setMuted(nextVolume === 0);
    post('setVolume');
  };

  const toggleMute = () => {
    setMuted((m) => {
      post('toggleMuted');
      return !m;
    });
  };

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
          aria-label="Music volume"
          onPointerDown={() => setMuted(false)}
          className="sound-slider"
        />
      )}
    </div>
  );
}
