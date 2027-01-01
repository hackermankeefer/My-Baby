import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Heart, Images, Image as ImageIcon, X, Plus, Upload, Trash2 } from 'lucide-react';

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

const makeId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export default function GalleryPage() {
  const [activeFolder, setActiveFolder] = useState(null);
  const [selectedAvatar, setSelectedAvatar] = useState(null);
  const [selectedPhoto, setSelectedPhoto] = useState(null);

  // User-added photos per folder id, e.g. { roblox: [...], mlbb: [...] }
  const [added, setAdded] = useState({});
  const [dragging, setDragging] = useState(false);
  const [toast, setToast] = useState(null);
  const fileInputRef = useRef(null);
  const toastTimer = useRef(null);

  const showToast = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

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

  // Add image files to the currently open folder.
  const addFiles = useCallback((folderId, files) => {
    const list = [...files].filter((f) => f.type.startsWith('image/'));
    if (!list.length) {
      showToast('those don’t look like images — try PNG, JPG or GIF');
      return;
    }
    const readers = list.map((file) => new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ file, src: reader.result });
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    }));
    Promise.all(readers).then(async (results) => {
      const newPhotos = [];
      for (const res of results) {
        if (!res) continue;
        const id = makeId();
        const record = {
          id,
          folder: folderId,
          src: res.src,
          caption: res.file.name.replace(/\.[^.]+$/, '') || 'A little memory',
          addedAt: Date.now(),
        };
        try { await dbPut(record); } catch { /* still shown this session */ }
        newPhotos.push({ id, src: res.src, caption: record.caption });
      }
      if (!newPhotos.length) return;
      setAdded((cur) => ({
        ...cur,
        [folderId]: [...(cur[folderId] || []), ...newPhotos],
      }));
    });
  }, [showToast]);

  const removePhoto = useCallback((folderId, id) => {
    setAdded((cur) => ({
      ...cur,
      [folderId]: (cur[folderId] || []).filter((p) => p.id !== id),
    }));
    dbDelete(id).catch(() => {});
  }, []);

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

  const onDrop = (e) => {
    if (!folder) return;
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer?.files?.length) addFiles(folder.id, e.dataTransfer.files);
  };
  const onDragOver = (e) => {
    if (!folder) return;
    if (![...(e.dataTransfer?.types || [])].includes('Files')) return;
    e.preventDefault();
    if (!dragging) setDragging(true);
  };
  const onDragLeave = (e) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setDragging(false);
  };

  const folderPhotos = folder ? photosFor(folder.id) : [];

  return <><header className="site-header"><a className="wordmark" href="/#top" aria-label="Meet Eina, back to home"><Heart className="wordmark-heart" size={19} fill="currentColor"/> Eina &amp; me</a><nav className="site-nav" aria-label="Main navigation"><a href="/#moments">About Eina</a><a href="/#story">Our story</a><a href="/#spotify">Our match</a><a className="gallery-nav gallery-nav-active" href="/gallery.html" aria-current="page"><Images size={16} aria-hidden="true"/> Gallery</a></nav></header><main className="gallery-page"><section className="gallery-intro"><div className="gallery-icon"><Images size={25} aria-hidden="true"/></div><h1>{folder ? folder.title : 'Our in-game moments'}</h1><p>{folder ? folder.description : 'Pick a folder to browse our memories together.'}</p></section>{toast && <p className="gallery-toast" role="status">{toast}</p>}{!folder && <section className="avatar-gallery" aria-label="Our Discord profile GIFs"><div className="avatar-gallery-heading"><h2>Our Discord avatars</h2><p>Two little profile GIFs, together in one place.</p></div><div className="avatar-gallery-grid"><figure className="avatar-gallery-card"><button type="button" className="avatar-open" onClick={() => setSelectedAvatar({ src: '/images/gallery/avatars/me.gif', alt: 'My animated Discord profile picture' })} aria-label="Enlarge my animated Discord profile picture"><img src="/images/gallery/avatars/me.gif" alt=""/></button><figcaption>Me</figcaption></figure><figure className="avatar-gallery-card"><button type="button" className="avatar-open" onClick={() => setSelectedAvatar({ src: '/images/gallery/avatars/eina.gif', alt: 'Eina’s animated Discord profile picture' })} aria-label="Enlarge Eina’s animated Discord profile picture"><img src="/images/gallery/avatars/eina.gif" alt=""/></button><figcaption>Eina</figcaption></figure></div></section>}{folder ? <section className={`folder-view ${dragging ? 'is-dragging' : ''}`} aria-label={`${folder.title} photo folder`} onDrop={onDrop} onDragOver={onDragOver} onDragLeave={onDragLeave}><div className="folder-view-head"><button type="button" className="back-to-folders" onClick={() => setActiveFolder(null)}><ArrowLeft size={17}/> All folders</button><button type="button" className="gallery-add" onClick={() => fileInputRef.current?.click()}><Plus size={17}/> Add photos</button></div>{folderPhotos.length ? <div className="gallery-grid roblox-gallery">{folderPhotos.map((photo) => <figure className="gallery-photo gallery-photo-upload" key={photo.id}><button type="button" className="gallery-photo-btn" onClick={() => setSelectedPhoto({ src: photo.src, alt: photo.caption, caption: photo.caption })} aria-label={`Enlarge photo: ${photo.caption}`}><img src={photo.src} alt={photo.caption} loading="eager"/></button>{!photo.builtIn && <button type="button" className="gallery-photo-delete" onClick={() => removePhoto(folder.id, photo.id)} aria-label={`Remove ${photo.caption}`}><Trash2 size={14}/></button>}</figure>)}<button type="button" className="gallery-photo-add" onClick={() => fileInputRef.current?.click()} aria-label="Add more photos"><Upload size={22}/><span>Add photos</span></button></div> : <div className="empty-folder"><ImageIcon size={28}/><h2>This folder is ready for photos</h2><p>Add pictures to {folder.title} to fill it with memories — or drag &amp; drop them here.</p><button type="button" className="gallery-add gallery-add-center" onClick={() => fileInputRef.current?.click()}><Plus size={17}/> Add photos</button></div>}{dragging && <div className="gallery-drop" aria-hidden="true"><Upload size={30}/><span>drop your photos here</span></div>}</section> : <section className="folder-grid" aria-label="Photo folders">{categories.map((item) => <button className={`folder-card ${item.color}`} type="button" key={item.id} onClick={() => setActiveFolder(item.id)}><span className="folder-cover">{item.cover ? <img src={`/images/gallery/roblox/${encodeURIComponent(item.cover)}`} alt=""/> : <Images size={35} aria-hidden="true"/>}<span className="folder-cover-label">{item.label}</span></span><span className="folder-card-copy"><strong>{item.title}</strong><span>{item.description}</span><small>{item.count}</small></span></button>)}</section>}{selectedAvatar && <div className="avatar-lightbox" role="presentation" onClick={() => setSelectedAvatar(null)}><div className="avatar-lightbox-content" role="dialog" aria-modal="true" aria-label={selectedAvatar.alt} onClick={(event) => event.stopPropagation()}><button type="button" className="avatar-lightbox-close" onClick={() => setSelectedAvatar(null)} aria-label="Close image viewer"><X size={25}/></button><img src={selectedAvatar.src} alt={selectedAvatar.alt}/></div></div>}{selectedPhoto && <div className="avatar-lightbox" role="presentation" onClick={() => setSelectedPhoto(null)}><div className="avatar-lightbox-content" role="dialog" aria-modal="true" aria-label={selectedPhoto.alt} onClick={(event) => event.stopPropagation()}><button type="button" className="avatar-lightbox-close" onClick={() => setSelectedPhoto(null)} aria-label="Close photo viewer"><X size={25}/></button><figure className="photo-lightbox-fig"><img src={selectedPhoto.src} alt={selectedPhoto.alt}/><figcaption>{selectedPhoto.caption}</figcaption></figure></div></div>}</main><input ref={fileInputRef} type="file" accept="image/*" multiple className="gallery-file" onChange={(e) => { if (folder) addFiles(folder.id, e.target.files); e.target.value = ''; }} aria-label="Choose photos to add"/></>;
}
