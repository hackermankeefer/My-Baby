// To change the embedded playlist, swap the ID below (the part after
// `open.spotify.com/embed/`).
// Current: spotify:playlist:6w3JpF4ZhHfVaASCRBOupL
const SPOTIFY_EMBED_URL =
  'https://open.spotify.com/embed/playlist/6w3JpF4ZhHfVaASCRBOupL?utm_source=generator&theme=0&autoplay=1';

export default function SpotifyNowPlaying() {
  return (
    <section id="nowplaying" className="nowplaying-section">
      <div className="section-inner">
        <div className="section-heading">
          <h2>right now, we&rsquo;re listening to&hellip;</h2>
          <p>Our little playlist &mdash; it&rsquo;ll start playing on its own. Use the speaker up top-left to change the volume or mute it.</p>
        </div>
        <div className="nowplaying-card">
          <div className="nowplaying-card-top">
            <span className="nowplaying-pulse" aria-hidden="true" />
            <span className="nowplaying-label">NOW PLAYING</span>
            <div className="wave-bars" aria-hidden="true">
              <i /><i /><i /><i /><i /><i />
            </div>
          </div>
          <iframe
            className="spotify-embed"
            src={SPOTIFY_EMBED_URL}
            width="100%"
            height="152"
            frameBorder="0"
            allow="autoplay; encrypted-media; fullscreen; clipboard-write"
            title="Our Spotify playlist"
          />
        </div>
      </div>
    </section>
  );
}
