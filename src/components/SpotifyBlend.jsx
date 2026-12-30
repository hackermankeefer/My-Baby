import { AudioLines } from 'lucide-react';

const BLEND_IMAGE = '/images/spotify-match.jpg';

export default function SpotifyBlend() {
  return (
    <section id="spotify" className="spotify-section">
      <div className="spotify-layout">
        <div className="spotify-art spotify-real-art">
          <img
            className="spotify-placeholder-image"
            src={BLEND_IMAGE}
            alt="Spotify Blend screenshot showing Keefer and eeeya with a 98% taste match and Smells Like Teen Spirit – Remastered as their shared song."
            loading="lazy"
          />
        </div>
        <div className="spotify-copy">
          <h2>Our Blend is a 98% match.</h2>
          <p>Keefer + eeeya, united by &ldquo;Smells Like Teen Spirit &ndash; Remastered.&rdquo;</p>
          <div className="match-number">
            <strong>98%</strong>
            <span>Spotify Blend match</span>
          </div>
          <span className="replace-note">
            <AudioLines size={15} aria-hidden="true" /> &nbsp;Our little music twin moment
          </span>
        </div>
      </div>
    </section>
  );
}
