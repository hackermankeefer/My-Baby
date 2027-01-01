import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Music2,
  SkipForward,
  SkipBack,
  Play,
  Pause,
  Heart,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  Plus,
  X,
  Upload,
  ImagePlus,
} from 'lucide-react';

// ── Playlist ───────────────────────────────────────────────────────────────
// No hard-coded songs: the player starts empty and you add your own audio
// files with the "Add songs" button or by dropping them onto the player.
// Added songs are saved in the browser (IndexedDB) so your playlist is still
// there next time you visit.
const ACCENTS = [
  '#fa2d48', '#ff6b35', '#f7c948', '#4ade80',
  '#22d3ee', '#a78bfa', '#f472b6', '#fb923c',
];

const PREFS_KEY = 'np-prefs';
const DB_NAME = 'np-library';
const DB_STORE = 'tracks';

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

// ── Tiny IndexedDB wrapper for the saved library ───────────────────────────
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

async function dbPut(record) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function dbDelete(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Read a track's duration from an object URL (resolves 0 if unreadable).
function readDuration(url) {
  return new Promise((resolve) => {
    const probe = new Audio();
    probe.preload = 'metadata';
    const done = () => resolve(Number.isFinite(probe.duration) ? probe.duration : 0);
    probe.onloadedmetadata = done;
    probe.onerror = () => resolve(0);
    probe.src = url;
  });
}

function formatSeconds(t) {
  if (!Number.isFinite(t) || t <= 0) return '';
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

// "Artist - Title.mp3" -> { artist, title }; otherwise use the file name.
function parseName(fileName) {
  const base = fileName.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
  const m = base.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (m) return { artist: m[1].trim(), title: m[2].trim() };
  return { artist: 'unknown artist', title: base || 'untitled' };
}

const makeId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// Read an image File into a base64 data URL (so it can live in IndexedDB).
function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// Bump the DB version so existing libraries get a `cover` field.
const DB_VERSION = 2;

export default function LocalAudioPlayer({ started, onStarted }) {
  const audioRef = useRef(null);
  const fileInputRef = useRef(null);
  const coverInputRef = useRef(null);
  const coverTargetRef = useRef(null); // id of the song a cover is being set for
  const autoAdvanceRef = useRef(false);
  const toastTimer = useRef(null);

  const [tracks, setTracks] = useState([]); // { id, title, artist, album, duration, src }
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [liked, setLiked] = useState(false);
  const [toast, setToast] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(true);

  const showToast = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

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

  // ── Restore any saved library from IndexedDB on load ───────────────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rows = await dbAll();
        if (cancelled) return;
        rows.sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0));
        const restored = rows.map((r) => ({
          id: r.id,
          title: r.title,
          artist: r.artist,
          album: r.album || '',
          duration: r.duration || '',
          cover: r.cover || '',
          src: URL.createObjectURL(r.blob),
        }));
        if (restored.length) setTracks(restored);
      } catch { /* no persisted library — start empty */ }
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  // ── Expose the element so the global speaker controls it ───────────────
  useEffect(() => {
    window.__localAudio = audioRef.current;
    return () => { window.__localAudio = null; };
  }, []);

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
    // Keep playing after a MANUAL track jump (prev / next / queue click).
    // An auto-advance (song ended) leaves the element paused so the music
    // actually stops at the end of the list.
    const auto = autoAdvanceRef.current;
    autoAdvanceRef.current = false;
    if (!auto && isPlaying) audio.play().catch(() => {});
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

  // ── Advance to the next song (shuffle / repeat aware) ─────────────────
  const advance = useCallback(
    (fromEnded) => {
      const audio = audioRef.current;
      if (!audio || tracks.length === 0) return;

      // Repeat one
      if (fromEnded && repeat === 2) {
        audio.currentTime = 0;
        audio.play().catch(() => {});
        return;
      }

      // Shuffle picks a different song
      if (shuffle && tracks.length > 1) {
        let n;
        do { n = Math.floor(Math.random() * tracks.length); } while (n === currentIndex);
        autoAdvanceRef.current = true;
        setCurrentIndex(n);
        return;
      }

      const next = currentIndex + 1;
      if (next >= tracks.length) {
        if (repeat === 1) {
          autoAdvanceRef.current = true;
          setCurrentIndex(0);
        } else {
          audio.pause();
          audio.currentTime = 0;
          setCurrentTime(0);
          setDuration(0);
        }
        return;
      }
      autoAdvanceRef.current = true;
      setCurrentIndex(next);
    },
    [tracks.length, currentIndex, repeat, shuffle],
  );

  const handleEnded = useCallback(() => advance(true), [advance]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;
    audio.addEventListener('ended', handleEnded);
    return () => audio.removeEventListener('ended', handleEnded);
  }, [handleEnded]);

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

  // ── Add / remove your own songs ─────────────────────────────────────────
  const addFiles = async (files) => {
    const list = [...files].filter((f) => f.type.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|flac|aac)$/i.test(f.name));
    if (!list.length) {
      showToast('those don’t look like audio files — try MP3, M4A or WAV');
      return;
    }
    const added = [];
    for (const file of list) {
      const src = URL.createObjectURL(file);
      const secs = await readDuration(src);
      const { artist, title } = parseName(file.name);
      const id = makeId();
      const record = {
        id,
        title,
        artist,
        album: '',
        cover: '',
        duration: formatSeconds(secs),
        blob: file,
        addedAt: Date.now(),
      };
      try { await dbPut(record); } catch { /* save failed — still playable this session */ }
      added.push({
        id,
        title,
        artist,
        album: '',
        cover: '',
        duration: formatSeconds(secs),
        src,
      });
    }
    setTracks((cur) => {
      const next = [...cur, ...added];
      if (cur.length === 0 && added.length) setCurrentIndex(0);
      return next;
    });
  };

  // Let the user add their own cover art to a song. Stored in IndexedDB
  // (base64) so it sticks around with the track.
  const setCover = async (id, file) => {
    if (!file || !file.type.startsWith('image/')) {
      showToast('pick an image for the cover');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setTracks((cur) => cur.map((t) => (t.id === id ? { ...t, cover: dataUrl } : t)));
      try {
        const rows = await dbAll();
        const row = rows.find((r) => r.id === id);
        if (row) await dbPut({ ...row, cover: dataUrl });
      } catch { /* still shown this session even if the save failed */ }
    } catch {
      showToast('couldn’t read that image — try a PNG or JPG');
    }
  };

  const removeTrack = (id) => {
    setTracks((cur) => {
      const target = cur.find((t) => t.id === id);
      if (target) URL.revokeObjectURL(target.src);
      const idx = cur.findIndex((t) => t.id === id);
      const next = cur.filter((t) => t.id !== id);
      setCurrentIndex((ci) => {
        if (next.length === 0) return 0;
        if (idx < ci) return ci - 1;
        if (ci >= next.length) return next.length - 1;
        return ci;
      });
      return next;
    });
    dbDelete(id).catch(() => {});
  };

  // Revoke object URLs on unmount (blobs stay in IndexedDB for next visit).
  useEffect(() => () => {
    setTracks((cur) => {
      cur.forEach((t) => URL.revokeObjectURL(t.src));
      return cur;
    });
  }, []);

  // ── Accent variable (drives highlights of the player) ──────────────────
  useEffect(() => {
    document.documentElement.style.setProperty('--album-accent', accent);
  }, [accent]);

  // ── Drag & drop ─────────────────────────────────────────────────────────
  const onDragOver = (e) => {
    if (![...(e.dataTransfer?.types || [])].includes('Files')) return;
    e.preventDefault();
    if (!dragging) setDragging(true);
  };
  const onDragLeave = (e) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setDragging(false);
  };
  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
  };

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <section
      id="nowplaying"
      className={`music ${dragging ? 'is-dragging' : ''}`}
      role="region"
      aria-label="Your playlist"
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div className="music-head">
        <h2 className="music-heading">our little playlist</h2>
        <p className="music-sub">songs we keep on repeat.</p>
      </div>

      {toast && <p className="music-toast" role="status">{toast}</p>}

      {dragging && (
        <div className="music-drop" aria-hidden="true">
          <Upload size={30} />
          <span>drop your songs to add them</span>
        </div>
      )}

      {!loading && tracks.length === 0 && (
        <div className="music-empty">
          <span className="music-empty-icon" aria-hidden="true">
            <Music2 size={34} strokeWidth={1.4} />
          </span>
          <h3>your playlist is empty</h3>
          <p>
            Add your own MP3s and they&rsquo;ll show up here — saved in this
            browser, ready whenever you come back.
          </p>
          <button
            type="button"
            className="music-empty-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <Plus size={18} /> Add songs
          </button>
          <span className="music-empty-hint">or drag &amp; drop MP3 files here</span>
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
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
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
                onClick={() => {
                  const n = currentIndex + 1;
                  if (n < tracks.length) setCurrentIndex(n);
                  else if (repeat === 1) setCurrentIndex(0);
                }}
                aria-label="Next song"
              >
                <SkipForward size={22} fill="currentColor" />
              </button>
              <button
                type="button"
                className={`music-btn ${repeat !== 0 ? 'is-on' : ''}`}
                onClick={cycleRepeat}
                aria-label={repeat === 0 ? 'Repeat off' : repeat === 1 ? 'Repeat one' : 'Repeat all'}
              >
                {repeat === 2 ? <Repeat1 size={18} /> : <Repeat size={18} />}
              </button>
            </div>

            <div className="music-utility">
              <button
                type="button"
                className={`music-btn music-btn-like ${liked ? 'is-on' : ''}`}
                onClick={() => setLiked((l) => !l)}
                aria-pressed={liked}
                aria-label={liked ? 'Unlike this song' : 'Like this song'}
              >
                <Heart size={18} fill={liked ? 'currentColor' : 'none'} />
              </button>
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
              <button
                type="button"
                className="music-add"
                onClick={() => fileInputRef.current?.click()}
              >
                <Plus size={15} /> Add songs
              </button>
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
                  <button
                    type="button"
                    className="music-row-cover"
                    onClick={() => {
                      coverTargetRef.current = t.id;
                      coverInputRef.current?.click();
                    }}
                    aria-label={`Add cover art for ${t.title}`}
                  >
                    <ImagePlus size={14} />
                  </button>
                  <button
                    type="button"
                    className="music-row-remove"
                    onClick={() => removeTrack(t.id)}
                    aria-label={`Remove ${t.title} from the playlist`}
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        multiple
        className="music-file"
        onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }}
        aria-label="Choose audio files to add to the playlist"
      />

      <input
        ref={coverInputRef}
        type="file"
        accept="image/*"
        className="music-file"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && coverTargetRef.current) setCover(coverTargetRef.current, f);
          e.target.value = '';
        }}
        aria-label="Choose a cover image"
      />

      <audio ref={audioRef} preload="metadata" />
    </section>
  );
}
