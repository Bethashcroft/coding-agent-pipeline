export function ScriptedBadge({ scripted }: { scripted: boolean }) {
  return scripted ? <span className="badge">Scripted</span> : null;
}

export function ScriptedNotice({ scripted }: { scripted: boolean }) {
  if (!scripted) return null;
  return (
    <p className="notice">
      This run used scripted replies, not Claude. It shows the pipeline working, not how well Claude does.
    </p>
  );
}
