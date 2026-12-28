// Edit the quotes below — each one becomes a little sticky note on the wall.
const QUOTES = [
  { text: 'you’re my favorite plot twist', who: 'to her', tone: 'berry' },
  { text: 'gg, teammate. see you at the next match', who: 'after MLBB', tone: 'plum' },
  { text: 'wait… i know that profile picture.', who: 'the moment i saw her again', tone: 'rose' },
  { text: 'okay but the roblox waterfall?? we need to go back', who: 'last night', tone: 'plum' },
  { text: 'snoopydobedoo is NOT just a username, it’s a whole identity', who: 'to me, 2am', tone: 'rose' },
  { text: 'you can’t just leave a server and take my favorite person with you… or can you?', who: 'the break', tone: 'berry' },
  { text: 'my best support main, in-game and off it', who: 'always', tone: 'plum' },
  { text: 'maybe it was fate, maybe it was just good timing', who: 'jane 27, 2026', tone: 'rose' },
];

// A little set of rotations so the wall feels scattered, not gridded.
const ANGLES = [-3, 2, -1.5, 3, -2, 1.5, -3.5, 2.5];

export default function QuoteWall() {
  return (
    <section id="quotes" className="quote-wall">
      <div className="section-inner">
        <div className="section-heading">
          <h2>little things we say</h2>
          <p>Scattered around the wall — the words that actually live in our chats.</p>
        </div>
        <div className="quote-grid">
          {QUOTES.map(({ text, who, tone }, i) => (
            <figure key={i} className={`quote-note quote-note-${tone}`} style={{ transform: `rotate(${ANGLES[i % ANGLES.length]}deg)` }}>
              <span className="tape-corner" aria-hidden="true" />
              <blockquote>{text}</blockquote>
              <figcaption>{who}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
