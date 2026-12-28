// Edit the letter text below — it shows as a single framed "paper" card.
const LETTER = [
  'to the person who turned a random Discord server into the best part of my day —',
  'i never expected to find my favorite person in the most random place online. a random server, a username i somehow still remembered, and suddenly the whole thing made sense again.',
  'thank you for coming back. thank you for still being you — the funniest, most supportive, best teammate i could ever ask for.',
  'here’s to the next chapter. i’m already excited.',
];

const SIGNOFF = '— forever my favorite person';

export default function OurLetter() {
  return (
    <section id="letter" className="letter-section">
      <div className="section-inner">
        <div className="letter-card">
          <span className="tape-corner tape-corner-tl" aria-hidden="true" />
          <span className="tape-corner tape-corner-tr" aria-hidden="true" />
          <h2>a letter, finally written down</h2>
          {LETTER.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
          <p className="signoff">{SIGNOFF}</p>
        </div>
      </div>
    </section>
  );
}
