const rootOnly = /^([A-Za-z]:)?[\\/]*$/;

export function hideFolder(text: string, folder: string, replacement = "."): string {
  if (rootOnly.test(folder)) return text;
  const spellings = new Set([folder, folder.replaceAll("\\", "/"), folder.replaceAll("/", "\\")]);
  return [...spellings].reduce((hidden, spelling) => hidden.replace(new RegExp(RegExp.escape(spelling), "gi"), replacement), text);
}
