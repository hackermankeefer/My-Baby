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

// Once you've clicked the heart, remember it for the rest of this browser
// session so leaving to the gallery and coming back doesn't replay the gate.
const GATE_KEY = 'entered-world';
const hasEntered = () => {
  try { return sessionStorage.getItem(GATE_KEY) === '1'; } catch { return false; }
};

export default function App() {
  const [activeNode, setActiveNode] = useState(null);
  const [entered, setEntered] = useState(hasEntered);
  const closeButton = useRef(null);
  const previousFocus = useRef(null);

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
    try { sessionStorage.setItem(GATE_KEY, '1'); } catch { /* storage unavailable */ }
    // Start the local audio player (exposed by LocalAudioPlayer via window.__localAudio)
    // The LocalAudioPlayer's useEffect will catch the `started` prop and call play().
  };

  return <><FallingPetals /><SoundControls />{!entered && <EnterGate onEnter={handleEnter} />}<Hero /><main><FavoriteMoments /><QuoteWall /><MeetCute /><Timeline onNodeClick={setActiveNode} /><ReunionStory /><OurLetter /><SpotifyBlend /><LocalAudioPlayer started={entered} /><ClosingNote /></main>{activeNode && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setActiveNode(null); }}><section className="modal-content" role="dialog" aria-modal="true" aria-labelledby="timeline-dialog-title"><button ref={closeButton} className="close-btn" type="button" onClick={() => setActiveNode(null)} aria-label="Close story detail">×</button><h3 id="timeline-dialog-title">{activeNode.title}</h3><p>{activeNode.description}</p></section></div>}</>;
}
