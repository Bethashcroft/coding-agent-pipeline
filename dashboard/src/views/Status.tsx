export function Status({ text, good }: { text: string; good: boolean | null }) {
  const tone = good === null ? "neutral" : good ? "good" : "bad";
  return <span className={`status ${tone}`}>{text}</span>;
}
