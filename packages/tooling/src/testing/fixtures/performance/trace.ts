interface TraceEvent {
  name: string;
  ts: number;
  pid: number;
  tid: number;
  ph: string;
  dur?: number;
  id2?: unknown;
  args?: { id?: number; begin_frame_id?: { sequence_number: number } };
}

export async function startTrace(profile: string) {
  const [port, endpoint] = (await Bun.file(`${profile}/DevToolsActivePort`).text()).split("\n");
  const socket = new WebSocket(`ws://127.0.0.1:${port}${endpoint}`);
  const ready = Promise.withResolvers<void>();
  const stream = Promise.withResolvers<string>();
  const awaiting = new Map<number, ReturnType<typeof Promise.withResolvers<any>>>();
  let sequence = 0;
  socket.onopen = () => ready.resolve();
  socket.onerror = () => ready.reject(new Error("Chromium trace socket failed"));
  socket.onmessage = (message) => {
    const result = JSON.parse(message.data);
    if (result.method === "Tracing.tracingComplete") stream.resolve(result.params.stream);
    const pending = awaiting.get(result.id);
    if (!pending) return;
    awaiting.delete(result.id);
    if (result.error) pending.reject(new Error(result.error.message));
    else pending.resolve(result.result);
  };
  await ready.promise;

  function cdp(method: string, params = {}) {
    const id = ++sequence;
    const pending = Promise.withResolvers<any>();
    awaiting.set(id, pending);
    socket.send(JSON.stringify({ id, method, params }));
    return pending.promise;
  }

  await cdp("Tracing.start", {
    transferMode: "ReturnAsStream",
    streamFormat: "json",
    traceConfig: {
      includedCategories: [
        "devtools.timeline",
        "blink.user_timing",
        "cc",
        "benchmark",
        "latencyInfo",
        "disabled-by-default-devtools.timeline.frame",
      ],
    },
  });
  return {
    async stop() {
      try {
        await cdp("Tracing.end");
        const handle = await stream.promise;
        const parts = [];
        while (true) {
          const result = await cdp("IO.read", { handle });
          parts.push(
            result.base64Encoded ? Buffer.from(result.data, "base64").toString() : result.data,
          );
          if (result.eof) break;
        }
        await cdp("IO.close", { handle });
        const { traceEvents }: { traceEvents: TraceEvent[] } = JSON.parse(parts.join(""));
        return summarize(traceEvents);
      } finally {
        socket.close();
      }
    },
    close() {
      socket.close();
    },
  };
}

function summarize(events: TraceEvent[]) {
  events.sort((a, b) => a.ts - b.ts);
  const starts = new Map<string, TraceEvent>();
  const markers = new Map<string, TraceEvent>();
  const presentation = new Map<number, number>();
  const spans: { start: TraceEvent; end: number; id: number }[] = [];
  for (const event of events) {
    if (event.name.startsWith("move-")) markers.set(event.name, event);
    if (event.name === "AnimationFrame") {
      const key = `${event.pid}:${event.tid}:${JSON.stringify(event.id2)}`;
      if (event.ph === "b") starts.set(key, event);
      const start = starts.get(key);
      if (event.ph === "e" && start && start.args?.id !== undefined) {
        spans.push({ start, end: event.ts, id: start.args.id });
        starts.delete(key);
      }
    }
    const id = event.args?.id;
    if (
      event.name === "AnimationFrame::Presentation" &&
      id !== undefined &&
      event.args?.begin_frame_id?.sequence_number
    )
      presentation.set(id, event.ts);
  }
  return [...markers.entries()]
    .filter(([name]) => name.endsWith(":input"))
    .map(([name, input]) => {
      const key = name.slice(0, -":input".length);
      const focus = markers.get(`${key}:focus`);
      const end = markers.get(`${key}:end`);
      const sameThread = (event: TraceEvent) => event.pid === input.pid && event.tid === input.tid;
      const frame =
        focus &&
        spans.find(
          ({ start, end }) => sameThread(start) && start.ts <= focus.ts && focus.ts <= end,
        );
      const shown = frame && presentation.get(frame.id);
      const work = {
        RunTask: 0,
        FunctionCall: 0,
        UpdateLayoutTree: 0,
        Layout: 0,
        Paint: 0,
        DroppedFrame: 0,
      };
      for (const event of events) {
        if (event.ts < input.ts || event.ts > (end?.ts ?? input.ts)) continue;
        if (event.name === "DroppedFrame") work.DroppedFrame++;
        if (
          sameThread(event) &&
          event.ph === "X" &&
          event.name !== "DroppedFrame" &&
          event.name in work
        )
          work[event.name] += (event.dur ?? 0) / 1000;
      }
      return {
        titleCount: Number(key.split("-")[1]),
        presented:
          shown !== undefined && focus && shown >= focus.ts ? (shown - input.ts) / 1000 : null,
        ...work,
      };
    });
}
