import { serve, type ServerType } from "@hono/node-server";
import type { Hono } from "hono";
import type { Server } from "node:http";

type Options = {
  app: Hono;
  port: number;
  hostname: string;
  onClose: () => Promise<void>;
};

export type RunningServer = {
  port: number;
  close: () => Promise<void>;
};

export function startServer({ app, port, hostname, onClose }: Options): Promise<RunningServer> {
  return new Promise((resolve, reject) => {
    const fail = (error: unknown) => {
      void Promise.resolve().then(onClose).catch(() => {}).finally(() => reject(error));
    };

    try {
      const server = serve({ fetch: app.fetch, port, hostname }, (info) => {
        server.off("error", fail);
        resolve({ port: info.port, close: makeCloser(server, onClose) });
      });
      server.once("error", fail);
    } catch (error) {
      fail(error);
    }
  });
}

function makeCloser(server: ServerType, onClose: () => Promise<void>): () => Promise<void> {
  let closing: Promise<void> | null = null;
  return () => {
    closing ??= closeServer(server).finally(onClose);
    return closing;
  };
}

function closeServer(server: ServerType): Promise<void> {
  return new Promise((resolve) => {
    server.close(() => resolve());
    if ("closeIdleConnections" in server) (server as Server).closeIdleConnections();
  });
}
