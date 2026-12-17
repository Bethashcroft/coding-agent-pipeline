import type { ReactNode } from "react";
import type { Loaded as LoadedState } from "./loadJson.ts";
import { links } from "./route.ts";
import { useJson } from "./useJson.ts";

type Props<T> = { heading?: string; render: (data: T) => ReactNode };

export function Loaded<T>({ url, ...props }: Props<T> & { url: string }) {
  return <LoadState loaded={useJson<T>(url)} {...props} />;
}

export function LoadState<T>({ loaded, heading, render }: Props<T> & { loaded: LoadedState<T> }) {
  if (loaded.state === "loaded") return <>{render(loaded.data)}</>;

  return (
    <>
      {heading ? <h1>{heading}</h1> : null}
      {loaded.state === "loading" ? <p role="status">Loading…</p> : <p role="alert" className="error">{loaded.message}</p>}
      {heading && loaded.state === "failed" ? (
        <p>
          <a href={links.home}>See all runs</a>
        </p>
      ) : null}
    </>
  );
}
