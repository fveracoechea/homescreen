import { expect } from "bun:test";

export async function assertWire(
  view: Bun.WebView,
  fixture: {
    config: (overrides?: object) => object;
    mode(value: string): void;
    cancelled(): number;
    authorizations(): boolean[];
    untrustedOrigin: string;
    stopUntrusted(): Promise<void>;
  },
  artifacts: string,
) {
  const { config, untrustedOrigin } = fixture;
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(typeof window.homeControlFixture==='object')resolve(true);else if(Date.now()>end)reject(new Error('Status fixture timed out'));else setTimeout(check,25)}check()})`,
  );
  expect(
    await view.evaluate(`window.homeControlFixture.read(${JSON.stringify(config())})`),
  ).toEqual({ availability: "available", state: "synthetic wire" });
  fixture.mode("limit");
  expect(
    await view.evaluate(`window.homeControlFixture.read(${JSON.stringify(config())})`),
  ).toEqual({ availability: "available", state: "synthetic wire" });
  for (const mode of [
    "invalid",
    "non-json",
    "http-error",
    "error-overflow",
    "gzip-overflow",
    "body",
    "headers",
  ]) {
    fixture.mode(mode);
    expect(await view.evaluate(`window.homeControlFixture.read(${JSON.stringify(config())})`)).toBe(
      "Status request failed",
    );
  }
  fixture.mode("body");
  expect(await view.evaluate(`window.homeControlFixture.read(${JSON.stringify(config())},5)`)).toBe(
    "Status request failed",
  );
  expect(
    await view.evaluate(
      `Promise.all([window.homeControlFixture.read(${JSON.stringify(config())}),window.homeControlFixture.read(${JSON.stringify(config({ bodyMs: 80 }))})])`,
    ),
  ).toEqual(["Status request failed", "Status request failed"]);
  expect(fixture.cancelled() >= 4).toBe(true);
  expect(
    await view.evaluate(
      `window.homeControlFixture.read(${JSON.stringify(config({ origin: untrustedOrigin }))})`,
    ),
  ).toBe("Status request failed");
  await fixture.stopUntrusted();
  expect(
    await view.evaluate(
      `window.homeControlFixture.read(${JSON.stringify(config({ origin: untrustedOrigin }))})`,
    ),
  ).toBe("Status request failed");
  fixture.mode("invalid");
  await view.evaluate(`window.homeControlFixture.configure(${JSON.stringify(config())})`);
  await view.click("nav a:nth-child(2)");
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(document.body.textContent.includes('Status read failed'))resolve(true);else if(Date.now()>end)reject(new Error('Status error timed out'));else setTimeout(check,25)}check()})`,
  );
  expect(await view.evaluate("document.body.textContent.includes('never shown')")).toBe(false);
  await Bun.write(`${artifacts}/invalid-output.png`, await view.screenshot());
  await view.evaluate("window.homeControlFixture.configure(undefined)");
  expect(fixture.authorizations()).not.toContain(false);
}
