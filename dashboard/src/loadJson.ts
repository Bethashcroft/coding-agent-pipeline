export type Loaded<T> = { state: "loading" } | { state: "loaded"; data: T } | { state: "failed"; message: string };

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export async function loadJson<T>(url: string, signal: AbortSignal, fetcher: Fetch = fetch): Promise<Loaded<T>> {
  let response: Response;
  try {
    response = await fetcher(url, { signal, headers: { accept: "application/json" } });
  } catch {
    return failed("The dashboard server could not be reached. Is it running?");
  }

  const body: unknown = await response.json().catch(() => undefined);
  if (response.ok && body !== undefined) return { state: "loaded", data: body as T };
  return failed(errorIn(body) ?? `The dashboard server answered with an error (${response.status}).`);
}

function errorIn(body: unknown): string | null {
  const error = (body as { error?: unknown } | null | undefined)?.error;
  return typeof error === "string" ? error : null;
}

function failed(message: string): Loaded<never> {
  return { state: "failed", message };
}
