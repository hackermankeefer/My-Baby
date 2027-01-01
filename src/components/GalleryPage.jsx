import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Heart, Image as ImageIcon, X } from 'lucide-react';
import sharedAudio from '../lib/sharedAudio.js';

const robloxPhotos = [
  ['pro.png', 'Our avatars together in a Roblox game'],
  ['day1.png', 'Our Roblox avatars standing together on a wooden deck'],
  ['123123132.png', 'Our avatars meeting across a table in a classroom'],
  ['13123.png', 'Our avatars sitting together at a classroom desk'],
  ['IMG_4101.png', 'Our avatars together in a dimly lit Roblox game'],
  ['zxczxc.png', 'Our avatars standing together beside a waterfall'],
  ['mt kambuno.png', 'Our avatars at the Mt. Kambuno summit'],
  ['RobloxScreenShot20260920_141401786.png', 'Our avatars surviving together in Roblox'],
  ['23435245.png', 'Our avatars standing together on a dock'],
  ['Screenshot_2026-07-20_234107.png', 'Our avatars at a scenic Roblox location'],
  ['5848914191_122802147482832_1783438149731.png', 'Our avatars together in a Roblox game'],
  ['Screenshot_2026-07-20_234113.png', 'Our avatars sitting together on a park bench'],
  ['3452256.png', 'Our avatars together under an orange sunset'],
  ['13445453.png', 'Our avatars together under the moonlight'],
  ['5848914191_108645230905176_1783432462375.png', 'Our avatars spending time together by a campfire'],
  ['5848914191_92416817362629_1781157495854.png', 'Our avatars standing side by side in a game arena'],
  ['Screenshot_2026-07-20_233749.png', 'Our avatars and cat together in a grassy field'],
  ['Screenshot_2026-07-20_234018.png', 'Our avatars together in a Japanese garden'],
  ['5848914191_118579556148220_1780465456730.png', 'Our avatars exploring an island together'],
];

const categories = [
  { id: 'mlbb', title: 'Mobile Legends', label: 'MLBB', description: 'Our matches, favorite plays, and game night memories.', count: 'Photos coming soon', color: 'mlbb-folder' },
  { id: 'roblox', title: 'Roblox', label: 'ROBLOX', description: 'Our co-op adventures, hangouts, and silly moments.', count: `${robloxPhotos.length} photos`, color: 'roblox-folder', cover: robloxPhotos[5][0] },
  { id: 'other', title: 'Other moments', label: 'OTHERS', description: 'The rest of our favorite little memories.', count: 'Photos coming soon', color: 'other-folder' },
];

// ── Your own photos, saved in the browser (IndexedDB) ─────────────────────
// Same idea as the MP3 player: photos you add live in this browser and are
// still here next time you visit. Keyed by folder id.
const DB_NAME = 'gallery-photos';
const DB_STORE = 'photos';

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('no indexedDB'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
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

export default function GalleryPage({ onNavigate }) {
  const [activeFolder, setActiveFolder] = useState(null);
  const [selectedAvatar, setSelectedAvatar] = useState(null);
  const [selectedPhoto, setSelectedPhoto] = useState(null);

  const goHome = (anchor) => {
    onNavigate?.('home');
    if (anchor) {
      requestAnimationFrame(() => {
        document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  // The home page owns the <audio>; the gallery just controls it through the
  // shared bus so the music keeps playing while you browse photos.
  const [audioOn, setAudioOn] = useState(false);
  useEffect(() => {
    const off = sharedAudio.onState((st) => setAudioOn(!!st?.isPlaying));
    return off;
  }, []);

  // Photos you added, per folder id, e.g. { roblox: [...], mlbb: [...] }.
  // Loaded from the browser so anything already added still shows.
  const [added, setAdded] = useState({});

  // Restore the saved photos on load.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rows = await dbAll();
        if (cancelled) return;
        const byFolder = {};
        rows
          .sort((a, b) => (a.addedAt || 0) - (b.addedAt || 0))
          .forEach((r) => {
            (byFolder[r.folder] = byFolder[r.folder] || []).push({
              id: r.id,
              src: r.src,
              caption: r.caption || '',
            });
          });
        setAdded(byFolder);
      } catch { /* no saved photos — show the built-in gallery */ }
    })();
    return () => { cancelled = true; };
  }, []);

  // The folder card's cover: use the first photo you added to that
  // folder if there is one, otherwise fall back to the built-in art.
  const coverFor = useCallback((folderId) => {
    const list = added[folderId] || [];
    return list.length ? list[0].src : null;
  }, [added]);

  // Per-folder list: built-in Roblox photos + anything you added.
  const photosFor = useCallback((folderId) => {
    const builtIn = folderId === 'roblox'
      ? robloxPhotos.map(([file, description], index) => ({
          id: `builtin-${file}`,
          src: `/images/gallery/roblox/${encodeURIComponent(file)}`,
          caption: `Roblox moment ${String(index + 1).padStart(2, '0')} — ${description}`,
          builtIn: true,
        }))
      : [];
    return [...builtIn, ...(added[folderId] || [])];
  }, [added]);

  useEffect(() => {
    if (!selectedAvatar) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setSelectedAvatar(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [selectedAvatar]);

  useEffect(() => {
    if (!selectedPhoto) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setSelectedPhoto(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [selectedPhoto]);

  const folder = categories.find(({ id }) => id === activeFolder);

  const folderPhotos = folder ? photosFor(folder.id) : [];

  return <><header className="site-header"><a className="wordmark" href="/#top" onClick={(e) => { e.preventDefault(); goHome('top'); }} aria-label="Meet Eina, back to home"><Heart className="wordmark-heart" size={19} fill="currentColor"/> Eina &amp; me</a><nav className="site-nav" aria-label="Main navigation"><a className="gallery-nav gallery-back-nav" href="/" onClick={(e) => { e.preventDefault(); goHome('top'); }}><ArrowLeft size={16} aria-hidden="true"/> Go back</a></nav></header><main className="gallery-page"><section className="gallery-intro"><div className="gallery-icon"><ImageIcon size={25} aria-hidden="true"/></div><h1>{folder ? folder.title : 'Our in-game moments'}</h1><p>{folder ? folder.description : 'Pick a folder to browse our memories together.'}</p></section>{!folder && <section className="avatar-gallery" aria-label="Our Discord profile GIFs"><div className="avatar-gallery-heading"><h2>Our Discord avatars</h2><p>Two little profile GIFs, together in one place.</p></div><div className="avatar-gallery-grid"><figure className="avatar-gallery-card"><button type="button" className="avatar-open" onClick={() => setSelectedAvatar({ src: '/images/gallery/avatars/me.gif', alt: 'My animated Discord profile picture' })} aria-label="Enlarge my animated Discord profile picture"><img src="/images/gallery/avatars/me.gif" alt=""/></button><figcaption>Me</figcaption></figure><figure className="avatar-gallery-card"><button type="button" className="avatar-open" onClick={() => setSelectedAvatar({ src: '/images/gallery/avatars/eina.gif', alt: 'Eina’s animated Discord profile picture' })} aria-label="Enlarge Eina’s animated Discord profile picture"><img src="/images/gallery/avatars/eina.gif" alt=""/></button><figcaption>Eina</figcaption></figure></div></section>}{folder ? <section className="folder-view" aria-label={`${folder.title} photo folder`}><div className="folder-view-head"><button type="button" className="back-to-folders" onClick={() => setActiveFolder(null)}><ArrowLeft size={17}/> All folders</button></div>{folderPhotos.length ? <div className="gallery-grid roblox-gallery">{folderPhotos.map((photo) => <figure className="gallery-photo" key={photo.id}><button type="button" className="gallery-photo-btn" onClick={() => setSelectedPhoto({ src: photo.src, alt: photo.caption, caption: photo.caption })} aria-label={`Enlarge photo: ${photo.caption}`}><img src={photo.src} alt={photo.caption} loading="eager"/></button></figure>)}</div> : <div className="empty-folder"><ImageIcon size={28}/><h2>This folder is ready for photos</h2><p>Add pictures to {folder.title} to fill it with memories.</p></div>}</section> : <section className="folder-grid" aria-label="Photo folders">{categories.map((item) => {
  const userCover = coverFor(item.id);
  const coverSrc = userCover || (item.cover ? `/images/gallery/roblox/${encodeURIComponent(item.cover)}` : null);
  const artClass = item.id === 'mlbb' ? 'mlbb-art' : item.id === 'roblox' ? 'roblox-art' : 'memory-art';
  return <button className={`folder-card ${item.color}`} type="button" key={item.id} onClick={() => setActiveFolder(item.id)}><span className="folder-cover"><span className={`folder-cover-art ${coverSrc ? '' : artClass}`} aria-hidden="true">{coverSrc && <img src={coverSrc} alt=""/>}</span><span className="folder-cover-label">{item.label}</span></span><span className="folder-card-copy"><strong>{item.title}</strong><span>{item.description}</span><small>{item.count}</small></span></button>;
})}</section>}{selectedAvatar && <div className="avatar-lightbox" role="presentation" onClick={() => setSelectedAvatar(null)}><div className="avatar-lightbox-content" role="dialog" aria-modal="true" aria-label={selectedAvatar.alt} onClick={(event) => event.stopPropagation()}><button type="button" className="avatar-lightbox-close" onClick={() => setSelectedAvatar(null)} aria-label="Close image viewer"><X size={25}/></button><img src={selectedAvatar.src} alt={selectedAvatar.alt}/></div></div>}{selectedPhoto && <div className="avatar-lightbox" role="presentation" onClick={() => setSelectedPhoto(null)}><div className="avatar-lightbox-content" role="dialog" aria-modal="true" aria-label={selectedPhoto.alt} onClick={(event) => event.stopPropagation()}><button type="button" className="avatar-lightbox-close" onClick={() => setSelectedPhoto(null)} aria-label="Close photo viewer"><X size={25}/></button><figure className="photo-lightbox-fig"><img src={selectedPhoto.src} alt={selectedPhoto.alt}/><figcaption>{selectedPhoto.caption}</figcaption></figure></div></div>}</main></>;
}
