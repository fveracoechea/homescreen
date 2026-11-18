import { createSecureContext } from "node:tls";
import { createServer } from "node:net";
import type { Socket } from "node:net";
import { mkdtemp, rmdir } from "node:fs/promises";
import { z } from "zod";
import type { HostSettings } from "../../host-config";
import { tunnel } from "./tunnel";
import type { RequestHandler } from "./tunnel";

export interface ListenInput {
  settings: HostSettings;
  dispatch: RequestHandler;
}

export async function listen(input: ListenInput) {
  const { settings, dispatch } = input;
  try {
    createSecureContext(settings.tls);
  } catch {
    throw new Error("Invalid app server host configuration");
  }
  const free = [0, 1, 2, 3, 4, 5, 6, 7];
  const sockets: Socket[] = [];
  // Stryker disable next-line ArrayDeclaration: A settled placeholder cannot delay Promise.all, and indexed connections overwrite it before reuse.
  const tasks: Promise<void>[] = [];
  const directory = await mkdtemp(`/tmp/opencode/app-server-${process.pid}-`);
  const gateway = createServer((socket) => {
    const index = free.pop();
    if (index === undefined) {
      socket.destroy();
      return;
    }
    socket.pause();
    sockets[index] = socket;
    tasks[index] = tunnel({ socket, settings, directory, dispatch })
      .catch(() => {})
      .finally(() => {
        socket.destroy();
        free.push(index);
      });
  });
  try {
    await new Promise<void>((resolve, reject) => {
      gateway.once("error", reject);
      gateway.listen(settings.port, settings.hostname, resolve);
    });
  } catch {
    await rmdir(directory);
    throw new Error("App server startup failed");
  }
  const address = z.object({ port: z.number() }).parse(gateway.address());
  let stopping: Promise<void> | undefined;
  async function close() {
    for (const socket of sockets) socket?.destroy();
    await new Promise<void>((resolve, reject) =>
      gateway.close((error) => (error ? reject(error) : resolve())),
    );
    return Promise.all(tasks).then(() => rmdir(directory));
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
