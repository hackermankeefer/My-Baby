// ── Built-in gallery photos, scanned at build time ──────────────────────────
// Each glob returns a map of every matching file -> its bundled URL.
// Vite bundles all matched images into the output and gives us their URLs.
// Files live in src/assets/gallery/ so they're in the module graph.
const roblox = import.meta.glob('../assets/gallery/roblox/*.{png,jpg,jpeg,gif,webp}', { eager: true, query: '?url' });
const mlbb = import.meta.glob('../assets/gallery/mlbb/*.{png,jpg,jpeg,gif,webp}', { eager: true, query: '?url' });
const other = import.meta.glob('../assets/gallery/other/*.{png,jpg,jpeg,gif,webp}', { eager: true, query: '?url' });

function toPhotos(globResult, prefix) {
  return Object.entries(globResult)
    // Deduplicate by filename base (keep first occurrence)
    .reduce((acc, [key, mod]) => {
      const base = key.split('/').pop().replace(/\.[^.]+$/, '');
      if (!acc.has(base)) {
        const caption = base.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim() || 'A little memory';
        acc.set(base, { id: `${prefix}${base}`, src: mod.default, caption, builtIn: true });
      }
      return acc;
    }, new Map())
    .values();
}

export const BUILTIN_PHOTOS = {
  roblox: [...toPhotos(roblox, 'roblox-')],
  mlbb: [...toPhotos(mlbb, 'mlbb-')],
  other: [...toPhotos(other, 'other-')],
};

export const categories = [
  { id: 'mlbb', title: 'Mobile Legends', label: 'MLBB', description: 'Our matches, favorite plays, and game night memories.', color: 'mlbb-folder' },
  { id: 'roblox', title: 'Roblox', label: 'ROBLOX', description: 'Our co-op adventures, hangouts, and silly moments.', color: 'roblox-folder' },
  { id: 'other', title: 'Other moments', label: 'OTHERS', description: 'The rest of our favorite little memories.', color: 'other-folder' },
];