import { createSecureContext } from "node:tls";
import { createServer } from "node:net";
import type { Socket } from "node:net";
import { mkdtemp, rmdir } from "node:fs/promises";
import { z } from "zod";
import type { CompanionConfig } from "../config";
import { tunnel } from "./tunnel";
import type { RequestHandler } from "./tunnel";

export async function listen(settings: CompanionConfig, dispatch: RequestHandler) {
  try {
    createSecureContext(settings.tls);
  } catch {
    throw new Error("Invalid companion configuration");
  }
  const sockets = new Set<Socket>();
  let idle = Promise.resolve();
  let resolveIdle = () => {};
  const directory = await mkdtemp(`/tmp/opencode/companion-${process.pid}-`);
  const gateway = createServer((socket) => {
    if (sockets.size >= 8) {
      socket.destroy();
      return;
    }
    if (sockets.size === 0)
      idle = new Promise<void>((resolve) => {
        resolveIdle = resolve;
      });
    socket.pause();
    sockets.add(socket);
    tunnel(socket, settings, directory, dispatch)
      .catch(() => {})
      .finally(() => {
        socket.destroy();
        sockets.delete(socket);
        if (sockets.size === 0) resolveIdle();
      })
      .catch(() => {});
  });
  try {
    await new Promise<void>((resolve, reject) => {
      gateway.once("error", reject);
      gateway.listen(settings.port, settings.hostname, resolve);
    });
  } catch {
    await rmdir(directory);
    throw new Error("Companion startup failed");
  }
  const address = z.object({ port: z.number() }).parse(gateway.address());
  let stopping: Promise<void> | undefined;
  async function close() {
    for (const socket of sockets) socket.destroy();
    await new Promise<void>((resolve, reject) =>
      gateway.close((error) => (error ? reject(error) : resolve())),
    );
    await idle;
    await rmdir(directory);
  }
  return {
    url: new URL(`https://127.0.0.1:${address.port}`),
    port: address.port,
    stop(_force?: boolean) {
      stopping ??= close();
      return stopping;
    },
  };
}
