import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { onTestFinished, vi } from "vitest";

type Received = { authorization: string | undefined };

export async function fakeApi(replies: object[] | "dropped", { busyTimes = 0 } = {}) {
  const received: Received[] = [];

  const server = createServer((request, response) => {
    const reply = replies[received.length - busyTimes];
    received.push({ authorization: request.headers.authorization });
    request.resume();
    if (received.length <= busyTimes) return response.writeHead(529, { "retry-after": "0.01" }).end("{}");
    response.writeHead(200, { "content-type": "application/json" });
    if (replies !== "dropped") return response.end(JSON.stringify(reply));
    response.write("{");
    setTimeout(() => response.destroy(), 20);
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  vi.stubEnv("ANTHROPIC_BASE_URL", `http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  onTestFinished(() => {
    vi.unstubAllEnvs();
    server.close();
  });

  return received;
}
