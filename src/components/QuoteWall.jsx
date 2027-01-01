// Edit the notes below — each one is a little message to her, pinned to the wall.
const QUOTES = [
  { text: 'I love you, and I don’t think I say it enough', who: 'always', tone: 'berry' },
  { text: 'I’m not letting you go — not this time, not ever', who: 'to me, quietly', tone: 'plum' },
  { text: 'You’re my favorite person, plain and simple', who: 'the truth', tone: 'rose' },
  { text: 'You came back when I almost gave up on you, and I’m never letting go', who: 'the break', tone: 'berry' },
  { text: 'You’re the best teammate i could ever ask for, in-game and off it', who: 'my support main', tone: 'plum' },
  { text: 'Whatever’s next, I want to take it with you', who: 'the next chapter', tone: 'rose' },
  { text: 'I would choose you in any lifetime — no matter where we end up', who: 'always', tone: 'berry' },
  { text: 'Never giving up on us — not even for a second', who: 'my promise', tone: 'plum' },
];

// A little set of rotations so the wall feels scattered, not gridded.
const ANGLES = [-3, 2, -1.5, 3, -2, 1.5, -3.5, 2.5];

export default function QuoteWall() {
  return (
    <section id="quotes" className="quote-wall">
      <div className="section-inner">
        <div className="section-heading">
          <h2>quiet reminders</h2>
          <p>For the days you forget how much you mean to me.</p>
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
