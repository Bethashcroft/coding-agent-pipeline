export function writeBrief(sections: Record<string, string>): string {
  return Object.entries(sections)
    .filter(([, text]) => text !== "")
    .map(([title, text]) => `${title}:\n\n${text.trim()}`)
    .join("\n\n");
}
