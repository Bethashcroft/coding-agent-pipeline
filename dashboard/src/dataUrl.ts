export function isStaticPreview(): boolean {
  return import.meta.env.VITE_STATIC_DEMO === "true";
}

export function dataUrl(path: string, staticPreview = isStaticPreview()): string {
  if (!staticPreview) return path;
  return `${path.replace(/^\//, "")}.json`;
}
