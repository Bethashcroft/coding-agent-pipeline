import { useEffect, useRef, useSyncExternalStore } from "react";
import { Page, titleOf } from "./pages.tsx";
import { links, parseRoute } from "./route.ts";

export function App() {
  const hash = useSyncExternalStore(onHashChange, () => window.location.hash);
  const main = useRef<HTMLElement>(null);
  const shown = useRef(hash);

  useEffect(() => {
    document.title = `${titleOf(parseRoute(hash))} · Coding agent pipeline`;
    if (shown.current === hash) return;
    shown.current = hash;
    window.scrollTo(0, 0);
    main.current?.focus();
  }, [hash]);

  return (
    <>
      <header>
        <a href={links.home}>Coding agent pipeline</a>
      </header>
      <main ref={main} tabIndex={-1}>
        <Page route={parseRoute(hash)} />
      </main>
    </>
  );
}

function onHashChange(update: () => void): () => void {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
}
