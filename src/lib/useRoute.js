import { useCallback, useEffect, useState } from 'react';

// A tiny in-page router so the home and gallery views live in ONE document.
// That keeps the <audio> element (and the playlist) alive while you switch
// views — the music keeps playing.
//
//   route: 'home' | 'gallery'
//   navigate('gallery') -> history.pushState + 'popstate'-driven state
//
// The URL is a hash/query on the same page so deep links work:
//   /            -> home
//   /?view=gallery (or /#gallery) -> gallery
function getRoute() {
  if (typeof window === 'undefined') return 'home';
  const fromQuery = new URLSearchParams(window.location.search).get('view');
  if (fromQuery === 'gallery') return 'gallery';
  if (window.location.hash === '#gallery') return 'gallery';
  return 'home';
}

function useRoute() {
  const [route, setRoute] = useState(getRoute);

  useEffect(() => {
    const onPop = () => setRoute(getRoute());
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, []);

  const navigate = useCallback((next) => {
    const url = next === 'gallery'
      ? `${window.location.pathname}?view=gallery`
      : window.location.pathname;
    try {
      window.history.pushState({}, '', url);
    } catch {
      window.location.hash = next === 'gallery' ? '#gallery' : '';
    }
    setRoute(next);
  }, []);

  return { route, navigate };
}

export { useRoute };
export default useRoute;
