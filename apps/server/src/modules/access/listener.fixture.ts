import { expect } from "bun:test";
import type { IncomingMessage, ServerResponse } from "node:http";
import { Access } from "./main";
import { Config } from "../config/main";
import { certificate, configuration } from "./security.fixture";

export async function listenerFixture(
  handler?: (request: IncomingMessage, response: ServerResponse) => Promise<void>,
) {
  const tls = await certificate();
  expect(typeof Access.listen).toBe("function");
  const pending = Access.listen({
    settings: Config.parse({ host: configuration("http://127.0.0.1:1", tls) }).host,
    dispatch:
      handler ??
      (async (_request, response) => {
        response.writeHead(200, { connection: "close" });
        response.end("synthetic-response");
      }),
  }).catch(() => null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), 350);
  });
  const server = await Promise.race([pending, deadline]);
  clearTimeout(timer);
  expect(typeof server?.stop).toBe("function");
  if (!server) throw new Error("Listener did not start");
  return { server, tls };
}

export async function socketRead(port: number, cert: string, message: string, encrypted = true) {
  const completion = Promise.withResolvers<string>();
  let result = "";
  const socket = await Bun.connect({
    hostname: "127.0.0.1",
    port,
    ...(encrypted ? { tls: { ca: cert } } : {}),
    socket: {
      open(socket) {
        if (!encrypted) socket.write(message);
      },
      handshake(socket, success, error) {
        if (!success) completion.reject(error);
        else socket.write(message);
      },
      data(_socket, data) {
        result += new TextDecoder().decode(data);
      },
      end(socket) {
        socket.terminate();
        completion.resolve(result);
      },
      close() {
        completion.resolve(result);
      },
      error(_socket, error) {
        completion.reject(error);
      },
    },
  });
  const timer = setTimeout(() => completion.reject(new Error("Socket deadline exceeded")), 350);
  try {
    return await completion.promise;
  } finally {
    clearTimeout(timer);
    socket.terminate();
  }
}

export async function stopFixture(server: { stop(): Promise<void> }) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), 350);
  });
  try {
    let pending: Promise<void> | undefined;
    expect(() => {
      pending = server.stop();
    }).not.toThrow();
    expect(pending instanceof Promise).toBe(true);
    if (!pending) throw new Error("Shutdown did not return a promise");
    expect(await Promise.race([pending.then(() => true).catch(() => false), deadline])).toBe(true);
  } finally {
    clearTimeout(timer);
  }
}
