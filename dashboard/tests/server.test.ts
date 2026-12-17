import { Hono } from "hono";
import { expect, test, vi } from "vitest";
import { startServer } from "../server/startServer.ts";

function tinyApp() {
  const app = new Hono();
  app.get("/", (c) => c.text("ok"));
  return app;
}

test("stops the server and closes resources cleanly", async () => {
  const onClose = vi.fn(async () => {});
  const running = await startServer({ app: tinyApp(), port: 0, hostname: "127.0.0.1", onClose });

  const response = await fetch(`http://127.0.0.1:${running.port}/`);
  expect(await response.text()).toBe("ok");

  await running.close();
  await running.close();
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("closes resources when the port is already in use, even if cleanup fails", async () => {
  const first = await startServer({ app: tinyApp(), port: 0, hostname: "127.0.0.1", onClose: async () => {} });
  const onClose = vi.fn(async () => {
    throw new Error("pool already closed");
  });

  try {
    await expect(startServer({ app: tinyApp(), port: first.port, hostname: "127.0.0.1", onClose })).rejects.toThrow();
    expect(onClose).toHaveBeenCalledTimes(1);
  } finally {
    await first.close();
  }
});
