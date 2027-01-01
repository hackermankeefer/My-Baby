import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Music2,
  SkipForward,
  SkipBack,
  Play,
  Pause,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import sharedAudio from '../lib/sharedAudio.js';

// ── Playlist ───────────────────────────────────────────────────────────────
// Built-in tracks from /audio/ (shipped with the site) + anything you add
// locally (saved in IndexedDB). Songs from /audio/ are public; your additions
// are private to this browser.
const ACCENTS = [
  '#fa2d48', '#ff6b35', '#f7c948', '#4ade80',
  '#22d3ee', '#a78bfa', '#f472b6', '#fb923c',
];

const PREFS_KEY = 'np-prefs';
const DB_NAME = 'np-library';
const DB_STORE = 'tracks';

// Built-in songs: filename, display title, artist, cover (same base + .jpg)
const BUILTIN_SONGS = [
  { file: 'Adrianne Lenker - anything.mp3', title: 'anything', artist: 'Adrianne Lenker', cover: 'Adrian Lenker.jpg' },
  { file: 'Amiel Sol - Sa Bawat Sandali.mp3', title: 'Sa Bawat Sandali', artist: 'Amiel Sol', cover: 'Amiel Sol - Sa Bawat Sandali.jpg' },
  { file: 'Khalid - Better.mp3', title: 'Better', artist: 'Khalid', cover: 'Khalid Better.jpg' },
  { file: 'Kyle Raphael - Libu Libong Buwan (Uuwian).mp3', title: 'Libu Libong Buwan (Uuwian)', artist: 'Kyle Raphael', cover: 'Kyle Raphael - Libu Libong Buwan (Uuwian).jpg' },
  { file: 'MATÉO - lalim.mp3', title: 'lalim', artist: 'MATÉO', cover: 'Mateo Lalim.jpg' },
];

function readPrefs() {
  try {
    return {
      volume: 0.8,
      muted: false,
      shuffle: false,
      repeat: 0, // 0 off, 1 all, 2 one
      ...(typeof window !== 'undefined'
        ? JSON.parse(window.localStorage.getItem(PREFS_KEY) || '{}')
        : {}),
    };
  } catch {
    return { volume: 0.8, muted: false, shuffle: false, repeat: 0 };
  }
}

// ── Tiny IndexedDB wrapper for USER additions ──────────────────────────────
function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('no indexedDB'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DB_STORE)) {
        db.createObjectStore(DB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbAll() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readonly');
    const req = tx.objectStore(DB_STORE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

const makeId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// Bump the DB version so existing libraries get a `cover` field.
const DB_VERSION = 2;

export default function LocalAudioPlayer({ started, onStarted, hidden = false }) {
  const audioRef = useRef(null);

  const [tracks, setTracks] = useState([]); // { id, title, artist, album, duration, src, cover, builtIn }
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loading, setLoading] = useState(true);

  const [prefs, setPrefs] = useState(readPrefs);
  const { volume, muted, shuffle, repeat } = prefs;

  const track = tracks[currentIndex] ?? tracks[0] ?? null;
  const accent = ACCENTS[(currentIndex || 0) % ACCENTS.length];

  // ── Persist user prefs ───────────────────────────────────────────────────
  const updatePrefs = useCallback((patch) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch { /* storage unavailable — ignore */ }
      return next;
    });
  }, []);

  // ── Restore the library: built-in /audio/ songs + any local additions ───
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const builtIn = BUILTIN_SONGS.map((s, i) => ({
        id: `builtin-${i}`,
        title: s.title,
        artist: s.artist,
        album: '',
        cover: `/audio/${encodeURIComponent(s.cover)}`,
        src: `/audio/${encodeURIComponent(s.file)}`,
        duration: '',
        builtIn: true,
      }));
      let local = [];
      try {
        const rows = await dbAll();
        rows.sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0));
        local = rows.map((r) => ({
          id: r.id,
          title: r.title,
          artist: r.artist,
          album: r.album || '',
          duration: r.duration || '',
          cover: r.cover || '',
          src: URL.createObjectURL(r.blob),
        }));
      } catch { /* no saved local additions — keep built-ins */ }
      if (cancelled) return;
      const all = [...builtIn, ...local];
      if (all.length) setTracks(all);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  // ── Expose the element so the global speaker + other pages control it ──
  useEffect(() => {
    const audio = audioRef.current;
    // Apply the saved prefs BEFORE attaching, so the shared bus announces
    // our real volume/mute (and the top-left slider starts in sync).
    if (audio) {
      audio.volume = volume;
      audio.muted = muted;
    }
    window.__localAudio = audio;
    window.__sharedAudio = sharedAudio;
    sharedAudio.attach(audio);
    // Persist the last play state so a different page (the gallery) can
    // resume it when we navigate away. Also mirror volume/mute from the
    // shared bus (the top-left speaker) into our own slider state.
    const off = sharedAudio.onState((st) => {
      if (!st) return;
      sharedAudio._setLast(st);
      setPrefs((prev) => {
        const nextVolume = typeof st.volume === 'number' ? st.volume : prev.volume;
        const nextMuted = !!st.muted;
        if (prev.volume === nextVolume && prev.muted === nextMuted) return prev;
        const next = { ...prev, volume: nextVolume, muted: nextMuted };
        try {
          window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
        } catch { /* storage unavailable — ignore */ }
        return next;
      });
    });
    return () => {
      off();
      sharedAudio.detach(audio);
      window.__localAudio = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When we come back from the gallery, resume the last song if it was
  // playing before we left.
  useEffect(() => {
    if (!hidden) sharedAudio.resumeIfWasPlaying();
  }, [hidden]);

  // ── Load the current track ──────────────────────────────────────────────
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!track) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      setCurrentTime(0);
      setDuration(0);
      return;
    }
    setCurrentTime(0);
    setDuration(0);
    audio.src = track.src;
    audio.load();
    // Keep playing whenever we switch to a different track — both manual
    // skips and auto-advance when a song ends. (The old autoAdvanceRef
    // flag left the element paused after a song finished, so playback
    // stopped after the first track.)
    audio.play().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track]);

  // ── The user gesture (enter gate) kicks off playback once ─────────────
  const enteredRef = useRef(false);
  useEffect(() => {
    if (!started || enteredRef.current) return;
    enteredRef.current = true;
    const audio = audioRef.current;
    if (audio && track) {
      audio.play().catch(() => {});
      onStarted?.();
    }
  }, [started, track, onStarted]);

  // ── Keep the element's volume/mute in sync with the prefs state ────────
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.muted = muted;
  }, [volume, muted]);

  // ── Media events ────────────────────────────────────────────────────────
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;

    const onMeta = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const onTime = () => setCurrentTime(audio.currentTime);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    return () => {
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
    };
  }, []);

  // ── Pick the next index (shuffle / repeat aware) ───────────────────────
  const nextIndex = useCallback((fromCurrent, wrap) => {
    const total = tracks.length;
    if (total === 0) return fromCurrent;
    if (shuffle && total > 1) {
      let n;
      do { n = Math.floor(Math.random() * total); } while (n === fromCurrent);
      return n;
    }
    const next = fromCurrent + 1;
    if (next >= total) return wrap ? 0 : null; // null = end of list
    return next;
  }, [tracks.length, shuffle]);

  const prevIndex = useCallback((fromCurrent) => {
    const total = tracks.length;
    if (total === 0) return fromCurrent;
    if (shuffle && total > 1) {
      let n;
      do { n = Math.floor(Math.random() * total); } while (n === fromCurrent);
      return n;
    }
    const prev = fromCurrent - 1;
    return prev < 0 ? total - 1 : prev;
  }, [tracks.length, shuffle]);

  // ── Auto-advance when a song ends ──────────────────────────────────────
  // Repeat-one replays the same track. Otherwise move to the next one
  // (shuffle picks a random different track); repeat-all wraps to the
  // start, and with repeat off we stop at the end of the list.
  const handleEnded = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || tracks.length === 0) return;

    if (repeat === 2) {
      audio.currentTime = 0;
      audio.play().catch(() => {});
      return;
    }

    const next = nextIndex(currentIndex, repeat === 1);
    if (next === null) {
      audio.pause();
      audio.currentTime = 0;
      setCurrentTime(0);
      setDuration(0);
      return;
    }
    setCurrentIndex(next);
  }, [tracks.length, currentIndex, repeat, nextIndex]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;
    audio.addEventListener('ended', handleEnded);
    return () => audio.removeEventListener('ended', handleEnded);
  }, [handleEnded]);

  // Manual next button: uses the same shuffle/repeat rules as auto-advance.
  const goNext = () => {
    const next = nextIndex(currentIndex, repeat !== 0);
    if (next !== null) setCurrentIndex(next);
  };

  // Manual previous button.
  const goPrev = () => {
    const audio = audioRef.current;
    // Restart the current song if we're more than 3 seconds in (like Spotify).
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    setCurrentIndex(prevIndex(currentIndex));
  };

  // ── Derived values ──────────────────────────────────────────────────────
  const progress =
    duration > 0 ? Math.max(0, Math.min(100, (currentTime / duration) * 100)) : 0;

  const formatTime = (t) => {
    if (!Number.isFinite(t) || t <= 0) return '0:00';
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // ── Handlers ────────────────────────────────────────────────────────────
  const playPause = () => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    if (isPlaying) audio.pause();
    else audio.play().catch(() => {});
  };

  const seekTo = (frac) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    audio.currentTime = Math.max(0, Math.min(1, frac)) * duration;
  };

  const onProgressClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    seekTo((e.clientX - rect.left) / rect.width);
  };

  const onProgressKey = (e) => {
    let frac = null;
    if (e.key === 'ArrowRight') frac = progress / 100 + 5 / 100;
    if (e.key === 'ArrowLeft') frac = progress / 100 - 5 / 100;
    if (e.key === 'Home') frac = 0;
    if (e.key === 'End') frac = 1;
    if (frac !== null) {
      e.preventDefault();
      seekTo(frac);
    }
  };

  const onVolumeChange = (e) => {
    const v = parseFloat(e.target.value);
    updatePrefs({ volume: v, muted: v === 0 });
    const audio = audioRef.current;
    if (audio) {
      audio.volume = v;
      audio.muted = v === 0;
    }
  };

  const toggleMute = () => {
    updatePrefs({ muted: !muted });
    const audio = audioRef.current;
    if (audio) audio.muted = !muted;
  };

  const cycleRepeat = () => {
    updatePrefs({ repeat: (repeat + 1) % 3 });
  };

  const toggleShuffle = () => {
    updatePrefs({ shuffle: !shuffle });
  };

  // ── Drag & drop ─────────────────────────────────────────────────────────
  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <>
    <section
      id="nowplaying"
      className="music"
      role="region"
      aria-label="Your playlist"
    >
      <div className="music-head">
        <h2 className="music-heading">our little playlist</h2>
        <p className="music-sub">a playlist we made together</p>
      </div>

      {!loading && tracks.length === 0 && (
        <div className="music-empty">
          <span className="music-empty-icon" aria-hidden="true">
            <Music2 size={34} strokeWidth={1.4} />
          </span>
          <h3>your playlist is empty</h3>
        </div>
      )}

      {tracks.length > 0 && track && (
        <div className="music-player" style={{ ['--accent']: accent }}>
          {/* ── Now-playing stage ─────────────────────────────────────── */}
          <div className="music-stage">
            <div key={`art-${track.id}`} className="music-art music-fade">
              {track.cover ? (
                <img className="music-art-img" src={track.cover} alt="" />
              ) : (
                <div className="music-art-fallback" aria-hidden="true">
                  <Music2 size={56} strokeWidth={1.4} />
                  <span>{track.artist.slice(0, 2)}</span>
                </div>
              )}
              {isPlaying && (
                <div className="music-eq" aria-hidden="true">
                  <i /><i /><i /><i />
                </div>
              )}
            </div>

            <div key={`info-${track.id}`} className="music-info music-fade">
              <span className="music-eyebrow">{track.album || 'your library'}</span>
              <h3 className="music-name">{track.title}</h3>
              <p className="music-artist">{track.artist}</p>
            </div>

            <div className="music-seek">
              <span className="music-time">{formatTime(currentTime)}</span>
              <div
                className="music-track"
                role="slider"
                aria-label="Seek"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration) || 0}
                aria-valuenow={Math.round(currentTime)}
                tabIndex={0}
                onClick={onProgressClick}
                onKeyDown={onProgressKey}
              >
                <div className="music-fill" style={{ width: `${progress}%` }} />
                <span className="music-thumb" style={{ left: `${progress}%` }} />
              </div>
              <span className="music-time">{formatTime(duration)}</span>
            </div>

            <div className="music-controls">
              <button
                type="button"
                className={`music-btn ${shuffle ? 'is-on' : ''}`}
                onClick={toggleShuffle}
                aria-pressed={shuffle}
                aria-label={shuffle ? 'Shuffle off' : 'Shuffle on'}
              >
                <Shuffle size={18} />
              </button>
              <button
                type="button"
                className="music-btn"
                onClick={goPrev}
                aria-label="Previous song"
              >
                <SkipBack size={22} fill="currentColor" />
              </button>
              <button
                type="button"
                className="music-btn music-btn-play"
                onClick={playPause}
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" />}
              </button>
              <button
                type="button"
                className="music-btn"
                onClick={goNext}
                aria-label="Next song"
              >
                <SkipForward size={22} fill="currentColor" />
              </button>
              <button
                type="button"
                className={`music-btn ${repeat !== 0 ? 'is-on' : ''}`}
                onClick={cycleRepeat}
                aria-label={repeat === 0 ? 'Repeat off' : repeat === 1 ? 'Repeat all' : 'Repeat one'}
              >
                {repeat === 2 ? <Repeat1 size={18} /> : <Repeat size={18} />}
              </button>
            </div>

            <div className="music-utility">
              <div className="music-volume">
                <button
                  type="button"
                  className="music-vol-btn"
                  onClick={toggleMute}
                  aria-pressed={muted}
                  aria-label={muted ? 'Unmute' : 'Mute'}
                >
                  {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
                </button>
                <input
                  type="range"
                  className="music-vol-range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={muted ? 0 : volume}
                  onChange={onVolumeChange}
                  aria-label="Volume"
                />
              </div>
            </div>
          </div>

          {/* ── Up next ───────────────────────────────────────────────── */}
          <div className="music-queue">
            <div className="music-queue-head">
              <span className="music-queue-title">Up Next</span>
              <span className="music-queue-count">{tracks.length} {tracks.length === 1 ? 'song' : 'songs'}</span>
            </div>

            <ul className="music-queue-list" role="listbox" aria-label="Up next">
              {tracks.map((t, i) => (
                <li
                  key={t.id}
                  className={`music-row ${i === currentIndex ? 'is-playing' : ''}`}
                >
                  <button
                    type="button"
                    className="music-row-btn"
                    onClick={() => setCurrentIndex(i)}
                    role="option"
                    aria-selected={i === currentIndex}
                  >
                    <span className="music-row-thumb" aria-hidden="true">
                      {t.cover ? (
                        <img src={t.cover} alt="" />
                      ) : (
                        <Music2 size={16} />
                      )}
                    </span>
                    <span className="music-row-info">
                      <strong>{t.title}</strong>
                      <em>{t.artist}{t.album ? ` — ${t.album}` : ''}</em>
                    </span>
                    <span className="music-row-end" aria-hidden="true">
                      {i === currentIndex && isPlaying ? (
                        <span className="music-bars"><i /><i /><i /></span>
                      ) : (
                        t.duration || ''
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <audio ref={audioRef} preload="metadata" />
    </section>

    </>
  );
}