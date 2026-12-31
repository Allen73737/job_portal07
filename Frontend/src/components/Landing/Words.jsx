/** Heading text whose words rise into place one after another. Needs a data-reveal="words" parent. */
export default function Words({ children }) {
  return children.split(' ').map((word, i) => (
    <span key={i}><span className="word" style={{ '--w': i }}><span>{word}</span></span>{' '}</span>
  ));
}
