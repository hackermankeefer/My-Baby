import { useEffect, useRef, useState } from 'react';
import Hero from './components/Hero.jsx';
import MeetCute from './components/MeetCute.jsx';
import Timeline from './components/Timeline.jsx';
import FavoriteMoments from './components/FavoriteMoments.jsx';
import QuoteWall from './components/QuoteWall.jsx';
import ReunionStory from './components/ReunionStory.jsx';
import OurLetter from './components/OurLetter.jsx';
import SpotifyBlend from './components/SpotifyBlend.jsx';
import LocalAudioPlayer from './components/LocalAudioPlayer.jsx';
import ClosingNote from './components/ClosingNote.jsx';
import FallingPetals from './components/FallingPetals.jsx';
import SoundControls from './components/SoundControls.jsx';
import EnterGate from './components/EnterGate.jsx';
import GalleryPage from './components/GalleryPage.jsx';
import { useRoute } from './lib/useRoute.js';


export default function App() {
  const { route, navigate } = useRoute();

  const [activeNode, setActiveNode] = useState(null);
  // Starts false on every fresh page load so the gate is always shown first
  // time. Switching to the gallery and back happens in the same document, so
  // `entered` stays true and the gate doesn't replay.
  const [entered, setEntered] = useState(false);
  const closeButton = useRef(null);
  const previousFocus = useRef(null);

  // While the user is on the gallery view, the gate (a home-page overlay)
  // should be treated as already entered so it never flashes.
  useEffect(() => {
    if (route === 'gallery' && !entered) setEntered(true);
  }, [route, entered]);

  useEffect(() => {
    if (!activeNode) return undefined;
    previousFocus.current = document.activeElement;
    closeButton.current?.focus();
    const onKeyDown = (e) => { if (e.key === 'Escape') setActiveNode(null); };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previousFocus.current?.focus?.();
    };
  }, [activeNode]);

  // Lock scrolling while the entry gate is up.
  useEffect(() => {
    document.body.style.overflow = entered ? '' : 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [entered]);

  // The entry-gesture that lets the browser start the local audio player.
  const handleEnter = () => {
    setEntered(true);
    // Start the local audio player (exposed by LocalAudioPlayer via window.__localAudio)
    // The LocalAudioPlayer's useEffect will catch the `started` prop and call play().
  };

  return <div className={route === 'gallery' ? 'gallery-route' : ''}>
    <FallingPetals />
    {entered && <SoundControls />}
    {route === 'gallery' ? (
      <GalleryPage onNavigate={navigate} />
    ) : (
      <>
        {!entered && <EnterGate onEnter={handleEnter} />}
        <Hero onNavigate={navigate} />
        <main>
          <FavoriteMoments />
          <QuoteWall />
          <MeetCute />
          <Timeline onNodeClick={setActiveNode} />
          <ReunionStory />
          <OurLetter />
          <SpotifyBlend />
        </main>
      </>
    )}
    {/* The player stays mounted on every view so the music never dies, and
        on the home view it sits right where it always did: after "Our match"
        and before the closing note. */}
    <LocalAudioPlayer started={entered} hidden={route === 'gallery'} />
    {route === 'home' && <ClosingNote />}
    {activeNode && route === 'home' && (
      <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setActiveNode(null); }}>
        <section className="modal-content" role="dialog" aria-modal="true" aria-labelledby="timeline-dialog-title">
          <button ref={closeButton} className="close-btn" type="button" onClick={() => setActiveNode(null)} aria-label="Close story detail">×</button>
          <h3 id="timeline-dialog-title">{activeNode.title}</h3>
          <p>{activeNode.description}</p>
        </section>
      </div>
    )}
  </div>;
}
