// Edit the letter text below — it shows as a single framed "paper" card.
const LETTER = [
  'I want to write this down, because I’ve never said it clearly before. I didn’t expect to find my favorite person in the most unlikely places, but somehow I did, and everything made more sense from that moment on.',
  'Thank you for coming back. Thank you for still being exactly who you are: the funniest person I know, the most supportive, and the best teammate I could ask for. I still remember when we used to talk all day and night played til sunrise, and I think about it more than I’d admit.',
  'Here’s to the next chapter. I’m already excited to see what it holds, and I’m glad I get to take it with you.',
  'To Eina, forever my favorite person.',
];

const SIGNOFF = '— Keefer';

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
