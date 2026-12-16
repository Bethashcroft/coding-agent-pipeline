const longestOutput = 8000;

export function shorten(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= longestOutput) return trimmed;
  return `${trimmed.slice(0, longestOutput / 2)}\n[the middle was left out]\n${trimmed.slice(-longestOutput / 2)}`;
}
