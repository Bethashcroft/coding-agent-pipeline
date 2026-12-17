export function millisecondsSince(started: number): number {
  return Math.round(performance.now() - started);
}
