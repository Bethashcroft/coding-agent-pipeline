export function hideFolder(text: string, folder: string, replacement = "."): string {
  if (folder === "") return text;
  const spellings = [folder, folder.replaceAll("\\", "/")];
  return spellings.reduce((hidden, spelling) => hidden.replace(new RegExp(RegExp.escape(spelling), "gi"), replacement), text);
}
