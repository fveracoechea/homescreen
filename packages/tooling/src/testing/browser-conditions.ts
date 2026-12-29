interface WaitForInput {
  view: Bun.WebView;
  expression: string;
}

export async function waitFor(input: WaitForInput) {
  const { view, expression } = input;
  const deadline = performance.now() + 3000;
  while (performance.now() < deadline) {
    if (await view.evaluate(`Boolean(${expression})`)) return;
    await Bun.sleep(10);
  }
  throw new Error(`Timed out waiting for ${expression}`);
}

interface AdvanceClockInput {
  view: Bun.WebView;
  milliseconds: number;
  clock?: "resume" | "pause";
}

export async function advanceClock(input: AdvanceClockInput) {
  const { view, milliseconds, clock = "resume" } = input;
  const expired = Promise.withResolvers<void>();
  const onExpiry = () => expired.resolve();
  const timer = setTimeout(
    () => expired.reject(new Error(`Virtual time did not advance ${milliseconds} ms`)),
    3000,
  );
  view.addEventListener("Emulation.virtualTimeBudgetExpired", onExpiry);
  try {
    await Promise.all([
      view.cdp("Emulation.setVirtualTimePolicy", {
        policy: "pauseIfNetworkFetchesPending",
        budget: milliseconds,
      }),
      expired.promise,
    ]);
  } finally {
    clearTimeout(timer);
    view.removeEventListener("Emulation.virtualTimeBudgetExpired", onExpiry);
    if (clock === "resume") await view.cdp("Emulation.setVirtualTimePolicy", { policy: "advance" });
  }
}
