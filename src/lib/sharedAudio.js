// ─────────────────────────────────────────────────────────────────────────
// A single audio "bus" that every page shares.
//
// The home page owns the real <audio> element + the playlist (IndexedDB).
// The gallery page is a full separate load, so it can't keep that element
// alive — instead it just controls this shared bus. Both pages talk to the
// same underlying player and stay in sync via BroadcastChannel, so the
// music keeps playing when you leave to the gallery and resumes on return.
//
// Usage:
//   const a = window.__sharedAudio;   // (created on first import on a page
//                                       that has LocalAudioPlayer mounted)
//   a.getState(); a.play(); a.pause(); a.toggle(); a.setVolume(v);
//   a.onState(cb); a.onStateChange(cb);   // both return an unsubscribe fn
//   a.resumeIfWasPlaying();               // call on a page regaining focus
// ─────────────────────────────────────────────────────────────────────────
const CHANNEL = 'np-shared';
const LAST_STATE_KEY = 'np-last-state';
// The index of the currently-selected track. Kept separately so that
// when the home page reloads (or the player remounts), it can jump
// straight back to the song that was playing before you left.
const LAST_INDEX_KEY = 'np-last-index';

let audio = null;
const listeners = new Set();
let lastState = null;

const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL) : null;

function readLast() {
  try {
    const raw = sessionStorage.getItem(LAST_STATE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeLast(state) {
  lastState = state;
  try {
    sessionStorage.setItem(LAST_STATE_KEY, JSON.stringify(state));
  } catch { /* storage unavailable */ }
}

function readLastIndex() {
  try {
    const raw = sessionStorage.getItem(LAST_INDEX_KEY);
    return raw == null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeLastIndex(index) {
  try {
    sessionStorage.setItem(LAST_INDEX_KEY, JSON.stringify(index));
  } catch { /* storage unavailable */ }
}

function computeState() {
  return {
    isPlaying: audio ? !audio.paused && !audio.ended : false,
    muted: audio ? audio.muted : false,
    volume: audio ? audio.volume : 0.8,
  };
}

function announceState() {
  lastState = computeState();
  listeners.forEach((fn) => {
    try {
      fn(lastState);
    } catch {
      /* listener threw — ignore */
    }
  });
  writeLast(lastState);
}

function wireAudioElement(el) {
  if (!el) return;
  audio = el;
  el.addEventListener('play', announceState);
  el.addEventListener('pause', announceState);
  el.addEventListener('volumechange', announceState);
}

function applyTo(el, state) {
  if (!el) return;
  try {
    if (typeof state.volume === 'number' && !Number.isNaN(state.volume)) {
      el.volume = Math.max(0, Math.min(1, state.volume));
    }
    el.muted = !!state.muted;
  } catch {
    /* element not ready yet */
  }
}

function play() {
  if (audio) audio.play().catch(() => {});
  if (bc) bc.postMessage({ type: 'command', cmd: 'play' });
}
function pause() {
  if (audio) audio.pause();
  if (bc) bc.postMessage({ type: 'command', cmd: 'pause' });
}
function toggle() {
  const st = lastState || readLast() || {};
  if (st.isPlaying) pause();
  else play();
}

function setVolume(v, alsoUnmute = true) {
  const nv = Math.max(0, Math.min(1, Number(v) || 0));
  if (audio) {
    audio.volume = nv;
    if (alsoUnmute) audio.muted = false;
  }
  if (bc) bc.postMessage({ type: 'command', cmd: 'volume', volume: nv });
}
function setMuted(m) {
  if (audio) audio.muted = !!m;
  if (bc) bc.postMessage({ type: 'command', cmd: 'mute', muted: !!m });
}

function resumeIfWasPlaying() {
  const prev = readLast();
  // Only resume if the page we're coming back from was actually playing.
  if (prev && prev.isPlaying) {
    play();
  }
}

function rememberIndex(index) {
  writeLastIndex(index);
}

// Expose a stable handle. Re-attaching a new <audio> element just re-binds.
const sharedAudio = {
  getState() {
    return lastState || readLast() || { isPlaying: false, muted: false, volume: 0.8 };
  },
  play,
  pause,
  toggle,
  setVolume,
  setMuted,
  attach(el) {
    wireAudioElement(el);
    announceState();
  },
  detach(el) {
    if (!el) return;
    el.removeEventListener('play', announceState);
    el.removeEventListener('pause', announceState);
    el.removeEventListener('volumechange', announceState);
  },
  onState(cb) {
    listeners.add(cb);
    if (lastState) cb(lastState);
    return () => listeners.delete(cb);
  },
  onStateChange(cb) {
    return sharedAudio.onState(cb);
  },
  resumeIfWasPlaying,
  rememberIndex,
  getLastIndex() {
    return readLastIndex();
  },
  _setLast(state) {
    lastState = state;
    try {
      sessionStorage.setItem(LAST_STATE_KEY, JSON.stringify(state));
    } catch {
      /* storage unavailable */
    }
  },
};

// Handle commands coming in from the *other* page.
if (bc) {
  bc.onmessage = (event) => {
    const msg = event.data;
    if (!msg || msg.type !== 'command') return;
    switch (msg.cmd) {
      case 'play':
        if (audio) audio.play().catch(() => {});
        break;
      case 'pause':
        if (audio) audio.pause();
        break;
      case 'volume':
        if (audio) {
          audio.volume = msg.volume;
          audio.muted = false;
        }
        break;
      case 'mute':
        if (audio) audio.muted = msg.muted;
        break;
      case 'restore': {
        const s = msg.state || {};
        if (audio) {
          applyTo(audio, s);
          if (s.isPlaying) audio.play().catch(() => {});
        }
        break;
      }
      default:
        break;
    }
    // Reflect the resulting state back out to the other page.
    announceState();
  };
}

// When a page loads (e.g. the gallery, where there is no <audio> element yet),
// apply any remembered state so the player behaves consistently.
if (typeof document !== 'undefined') {
  const boot = readLast();
  if (boot) {
    audio ? applyTo(audio, boot) : null;
    if (!audio && bc) {
      // Tell the owning page to restore the remembered state.
      bc.postMessage({ type: 'command', cmd: 'restore', state: boot });
    }
  }
}

export default sharedAudio;
