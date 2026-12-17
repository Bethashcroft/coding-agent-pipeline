export function DiffView({ diff }: { diff: string | null }) {
  if (!diff) return <p>No diff was saved for this run.</p>;

  return (
    <pre className="diff">
      {diff.split("\n").map((line, index) => (
        <span key={index} className={lineKind(line)}>
          {line}
          {"\n"}
        </span>
      ))}
    </pre>
  );
}

function lineKind(line: string): string | undefined {
  if (line.startsWith("+++") || line.startsWith("---")) return "file";
  if (line.startsWith("+")) return "added";
  if (line.startsWith("-")) return "removed";
  return undefined;
}
