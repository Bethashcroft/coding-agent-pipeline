import { useEffect, useState } from "react";
import { loadJson, type Loaded } from "./loadJson.ts";

export function useJson<T>(url: string): Loaded<T> {
  const [latest, setLatest] = useState<{ url: string; loaded: Loaded<T> } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    loadJson<T>(url, controller.signal).then((loaded) => {
      if (!controller.signal.aborted) setLatest({ url, loaded });
    });
    return () => controller.abort();
  }, [url]);

  return latest?.url === url ? latest.loaded : { state: "loading" };
}
