import { WorkspaceFixture } from "../testing/workspace";
import { afterAll, expect, test } from "bun:test";
// Bun has no temporary-directory, symlink or recursive-removal API.
import { mkdir, mkdtemp, rm, readdir } from "node:fs/promises";

await mkdir("/tmp/opencode", { recursive: true });
const directory = await mkdtemp("/tmp/opencode/mutation-cli-");
await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
await Bun.write(
  `${directory}/package.json`,
  JSON.stringify({ scripts: { mutate: `bun --no-install ${import.meta.dir}/cli.ts` } }),
);
Bun.spawnSync(["git", "init", "-q"], { cwd: directory });
afterAll(async () => {
  await rm(directory, { recursive: true, force: true });
});

async function commandAt(cwd: string, args: string[]) {
  const child = Bun.spawn([process.execPath, "run", "mutate", ...args], {
    cwd,
    env: { ...process.env, TMPDIR: directory },
    stdout: "pipe",
    stderr: "pipe",
    timeout: 30000,
    killSignal: "SIGKILL",
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { code, output: stdout + stderr };
}

const command = (...args: string[]) => commandAt(directory, args);

test("contract mutants resolve workspace exports inside their copied snapshot", async () => {
  const unit = "packages/contracts/src/home-status/schemas.ts";
  const original = await Bun.file(`${directory}/${unit}`).text();
  const beside = `${directory}/packages/contracts/src/home-status/schemas.test.ts`;
  try {
    await Bun.write(`${directory}/${unit}`, "export const value = true;\n");
    await Bun.write(
      `${directory}/apps/tv/src/contract-consumer.ts`,
      'import { value } from "@homescreen/contracts/home-status/schemas"; export function read() { return value; }',
    );
    await Bun.write(
      beside,
      'import { test, expect } from "bun:test"; import { read } from "../../../../apps/tv/src/contract-consumer"; test("local contract", () => expect(read()).toBe(true));',
    );
    const result = await command(unit);
    expect(result.code, result.output).toBe(0);
    expect(result.output).toContain('"Killed":1');
    expect(await Bun.file(`${directory}/${unit}`).text()).toBe("export const value = true;\n");
  } finally {
    await Bun.write(`${directory}/${unit}`, original);
    await rm(beside, { force: true });
    await rm(`${directory}/apps/tv/src/contract-consumer.ts`, { force: true });
  }
}, 30000);

test("native browser session budgets accept only the exact owned unit through the CLI", async () => {
  const unit = "packages/tooling/src/testing/browser-session.ts";
  await Bun.write(`${directory}/${unit}`, "export const value=true;");
  await Bun.write(
    `${directory}/packages/tooling/src/testing/browser-session.test.ts`,
    'import {test,expect} from "bun:test";import {value} from "./browser-session";test("session",()=>{expect(value).toBe(true);});',
  );
  const accepted = await command("--browser-tools", unit);
  expect(accepted.code, accepted.output).toBe(0);
  expect(accepted.output).toContain('"Killed":1');
  for (const invalid of [
    "packages/tooling/src/testing/browser-session.test.ts",
    "packages/tooling/src/testing/browser-session.helper.ts",
    "packages/tooling/src/testing/../testing/browser-session.ts",
    "packages/tooling/src/testing/browser-session*.ts",
    "packages/tooling/src/testing/browser-sessions.ts",
    "packages/tooling/src/testing/",
    "apps/tv/src/main.tsx",
  ]) {
    const denied = await command("--browser-tools", invalid);
    expect(denied.code, denied.output).toBe(2);
    expect(denied.output).toContain("one literal browser-tool");
  }
});

test("runtime browser fixtures execute mutations and missing beside-tests fail explicitly", async () => {
  const unit = "packages/tooling/src/testing/fixtures/host.ts";
  const beside = "packages/tooling/src/testing/fixtures/host.test.ts";
  await Bun.write(`${directory}/${unit}`, "export const value=true;");
  await Bun.write(
    `${directory}/${beside}`,
    'import {test,expect} from "bun:test";import {value} from "./host";test("fixture",()=>{expect(value).toBe(true);});',
  );
  const result = await command(unit);
  expect(result.code, result.output).toBe(0);
  expect(result.output).toContain('"Killed":1');
  const extended = await command("--browser-tools", unit);
  expect(extended.code, extended.output).toBe(0);
  expect(extended.output).toContain('"Killed":1');
  expect(extended.output).toContain('"status":"Killed"');
  await rm(`${directory}/${beside}`);
  const missing = await command("--browser-tools", unit);
  expect(missing.code).toBe(3);
  expect(missing.output).toContain("Missing beside-tests");
  const excluded = await command("packages/tooling/src/testing/fixtures/invalid.data.ts");
  expect(excluded.code).toBe(2);
  expect(excluded.output).toContain("Unsupported");
  for (const invalid of [
    "packages/tooling/src/testing/fixtures/host.test.ts",
    "packages/tooling/src/testing/fixtures/invalid.data.ts",
    "packages/tooling/src/testing/fixtures/data/host.ts",
    "packages/tooling/src/testing/fixtures/bad--name.ts",
    "packages/tooling/src/testing/fixtures/bad_name.ts",
    "apps/tv/src/main.tsx",
    "packages/tooling/src/testing/fixtures/../host.ts",
  ]) {
    const denied = await command("--browser-tools", invalid);
    expect(denied.code, denied.output).toBe(2);
    expect(denied.output).toContain("one literal browser-tool");
  }
  await rm(`${directory}/${unit}`);
}, 30000);

test("browser-tool mutation budgets are explicit and refuse unrelated selections", async () => {
  for (const args of [
    ["--browser-tools"],
    ["--browser-tools", "apps/tv/src/value.ts"],
    ["--browser-tools", "packages/tooling/src/testing/*.ts"],
  ]) {
    const result = await command(...args);
    expect(result.code).toBe(2);
    expect(result.output).toContain("one literal browser-tool");
  }
  await Bun.write(
    `${directory}/packages/tooling/src/testing/browser.ts`,
    "export const value=true;",
  );
  await Bun.write(
    `${directory}/packages/tooling/src/testing/browser.test.ts`,
    'import {test,expect} from "bun:test";import {value} from "./browser";test("browser budget",async()=>{await Bun.sleep(2100);expect(value).toBe(true);});',
  );
  const ordinary = await command("packages/tooling/src/testing/browser.ts");
  expect(ordinary.code).toBe(6);
  expect(ordinary.output).toContain("timeout");
  const longer = await command("--browser-tools", "packages/tooling/src/testing/browser.ts");
  expect(longer.code, longer.output).toBe(0);
  expect(longer.output).toContain('"Killed":1');
  expect(longer.output).toContain('"fileName":"packages/tooling/src/testing/browser.ts","id":"0"');
  expect(longer.output).toContain('"status":"Killed"');
}, 30000);

test("actual CLI kills a TS mutant in a sandbox without touching its original", async () => {
  const source = "export const value = true;\n";
  await Bun.write(`${directory}/apps/tv/src/value.ts`, source);
  await Bun.write(
    `${directory}/apps/tv/src/value.test.ts`,
    'import {test,expect} from "bun:test"; import {value} from "./value"; test("value",()=>{expect(value).toBe(true)});',
  );
  const result = await command("apps/tv/src/value.ts");
  expect(result.code, result.output).toBe(0);
  expect(result.output).toContain('"Killed":1');
  expect(await Bun.file(`${directory}/apps/tv/src/value.ts`).text()).toBe(source);
  expect(
    (await readdir(directory)).filter((file) => file.startsWith("homescreen-mutation-")),
  ).toEqual([]);
}, 30000);

test("actual CLI reports survivors separately from missing direct tests", async () => {
  await Bun.write(`${directory}/apps/tv/src/weak.ts`, "export const value = true;\n");
  await Bun.write(
    `${directory}/apps/tv/src/weak.test.ts`,
    'import {test,expect} from "bun:test"; import {value} from "./weak"; test("weak",()=>{expect(typeof value).toBe("boolean")});',
  );
  const survivor = await command("apps/tv/src/weak.test.ts");
  expect(survivor.code, survivor.output).toBe(4);
  expect(survivor.output).toContain('"Survived":1');
  await Bun.write(`${directory}/apps/tv/src/missing.ts`, "export const value = true;\n");
  const missing = await command("apps/tv/src/missing.ts");
  expect(missing.code, missing.output).toBe(3);
  expect(missing.output).toContain("Missing beside-tests");
}, 30000);

test("actual CLI distinguishes initial failure, timeout, crash, runtime error and empty execution", async () => {
  const probes = [
    [
      "initial",
      "export const value = true;",
      "expect(value).toBe(false)",
      6,
      "Initial test run failed",
    ],
    [
      "timeout",
      "export const value = true;",
      "if (!value) { while (true) {} } expect(value).toBe(true)",
      5,
      "timeout",
    ],
    [
      "crash",
      "export const value = true;",
      'if (!value) process.kill(process.pid, "SIGKILL"); expect(value).toBe(true)',
      5,
      "incomplete",
    ],
    [
      "runtime",
      "export const value = true;",
      'if (!value) throw new Error("runtime crash"); expect(value).toBe(true)',
      5,
      "incomplete",
    ],
    [
      "overflow",
      "export const value = true;",
      'if (!value) console.error("x".repeat(1000000)); expect(value).toBe(true)',
      5,
      "Incomplete",
    ],
    ["empty", "export type Value = boolean;", "expect(true).toBe(true)", 5, "Incomplete execution"],
    ["syntax", "export const value = ;", "expect(value).toBe(true)", 5, "Incomplete execution"],
    [
      "skip",
      "export const value = true;",
      "expect(value).toBe(true)",
      6,
      "Initial test run failed",
    ],
  ] as const;
  for (const [name, source, assertion, code, diagnostic] of probes) {
    await Bun.write(`${directory}/apps/tv/src/${name}.ts`, source);
    await Bun.write(
      `${directory}/apps/tv/src/${name}.test.ts`,
      `import {test,expect} from "bun:test"; ${name === "empty" ? "" : `import {value} from "./${name}";`} test${name === "skip" ? ".skip" : ""}("${name}",()=>{${assertion}});`,
    );
    const result = await command(`apps/tv/src/${name}.ts`);
    expect(result.code, result.output).toBe(code);
    expect(result.output).toContain(diagnostic);
    if (code === 5) expect(result.output).not.toContain('"Killed":1');
  }
  expect(
    (await readdir(directory)).filter((file) => file.startsWith("homescreen-mutation-")),
  ).toEqual([]);
}, 30000);

test("actual CLI exercises native Preact TSX and scenario beside-test ownership", async () => {
  await Bun.write(
    `${directory}/tsconfig.json`,
    '{"compilerOptions":{"jsx":"react-jsx","jsxImportSource":"preact"}}',
  );
  await Bun.write(
    `${directory}/apps/tv/src/panel.tsx`,
    'export function Panel() { return <button type="button">Ready</button>; }',
  );
  await Bun.write(
    `${directory}/apps/tv/src/panel.scenario.tsx`,
    'import {test,expect} from "bun:test"; import {Panel} from "./panel"; test("panel",()=>{const panel=Panel(); expect(panel).toBeDefined(); expect(panel).toMatchObject({type:"button",props:{type:"button",children:"Ready"}});});',
  );
  const result = await command("apps/tv/src/panel.scenario.tsx");
  expect(result.code, result.output).toBe(0);
  expect(result.output).toContain('"Killed":');
}, 30000);

test("actual CLI rejects broad and unexplained suppressions but discloses narrow reasons", async () => {
  await Bun.write(
    `${directory}/apps/tv/src/suppression.test.ts`,
    'import {test,expect} from "bun:test"; import {value} from "./suppression"; test("value",()=>expect(value).toBe(true));',
  );
  for (const comment of [
    "// Stryker disable all",
    "// Stryker disable next-line all: equivalent thing",
    "// Stryker disable next-line BooleanLiteral",
  ]) {
    await Bun.write(
      `${directory}/apps/tv/src/suppression.ts`,
      `${comment}\nexport const value = true;`,
    );
    const result = await command("apps/tv/src/suppression.ts");
    expect(result.code, result.output).toBe(2);
    expect(result.output).toContain("suppression");
  }
  await Bun.write(
    `${directory}/apps/tv/src/suppression.ts`,
    '// Stryker disable next-line StringLiteral: Unspecified label text is intentionally not asserted.\nexport const label = "Label";\nexport const value = true;',
  );
  const narrow = await command("apps/tv/src/suppression.ts");
  expect(narrow.code, narrow.output).toBe(0);
  expect(narrow.output).toContain('"Ignored":1');
  expect(narrow.output).toContain("Unspecified label text");
}, 30000);

test("CLI rejects implicit scope and unsafe input through the package command", async () => {
  for (const args of [
    [],
    ["--since"],
    ["--since", "not-a-ref"],
    ["../src/value.ts"],
    ["apps/tv/src/*.ts"],
    ["native/relay.c"],
  ]) {
    const result = await command(...args);
    expect(result.code, result.output).toBe(2);
    expect(result.output).not.toContain('"Killed":');
  }
});

test("fresh selected processes isolate scenarios and clean descendant processes", async () => {
  await Bun.write(`${directory}/apps/tv/src/isolation.ts`, "export const value = true;");
  const setup = `import {test,expect} from "bun:test"; import {value} from "./isolation"; globalThis.leak = (globalThis.leak ?? 0) + 1;`;
  await Bun.write(
    `${directory}/apps/tv/src/isolation.test.ts`,
    `${setup} test("first", async()=>{const previous=await Bun.file(${JSON.stringify(`${directory}/descendant.txt`)}).text().catch(()=>""); if(previous) {const stat=await Bun.file("/proc/"+previous+"/stat").text().catch(()=>""); expect(stat === "" || stat.split(" ")[2] === "Z").toBe(true);} const child=Bun.spawn([process.execPath,"-e","setInterval(()=>{},1000)"],{stdout:"ignore",stderr:"ignore",stdin:"ignore"}); child.unref(); await Bun.write(${JSON.stringify(`${directory}/descendant.txt`)}, String(child.pid)); await Bun.write(${JSON.stringify(`${directory}/process-`)}+process.env.__STRYKER_ACTIVE_MUTANT__+".txt",String(process.pid)); expect(globalThis.leak).toBe(1); expect(value).toBe(true);});`,
  );
  await Bun.write(
    `${directory}/apps/tv/src/isolation.second.test.ts`,
    `${setup} test("second",()=>{expect(globalThis.leak).toBe(1);});`,
  );
  const result = await command("apps/tv/src/isolation.ts");
  expect(result.code, result.output).toBe(0);
  const dryPid = await Bun.file(`${directory}/process-undefined.txt`).text();
  const mutantPid = await Bun.file(`${directory}/process-0.txt`).text();
  expect(dryPid).not.toBe(mutantPid);
  const pid = Number(await Bun.file(`${directory}/descendant.txt`).text());
  const stat = await Bun.file(`/proc/${pid}/stat`)
    .text()
    .catch(() => "");
  expect(stat === "" || stat.split(" ")[2] === "Z").toBe(true);
}, 30000);

test("actual explicit-ref CLI mutates changed lines and refuses an empty source diff", async () => {
  const checkout = `${directory}/ref-checkout`;
  await Bun.write(`${checkout}/package.json`, await Bun.file(`${directory}/package.json`).text());
  await WorkspaceFixture.prepare({ root: process.cwd(), destination: checkout });
  await Bun.write(`${checkout}/.gitignore`, "node_modules/\n");
  await Bun.write(
    `${checkout}/apps/tv/src/line.ts`,
    "export const changed = true;\nexport const untouched = true;\n",
  );
  await Bun.write(
    `${checkout}/apps/tv/src/line.test.ts`,
    'import {test,expect} from "bun:test"; import {changed} from "./line"; test("changed",()=>expect(changed).toBe(false));',
  );
  for (const args of [
    ["init", "-q"],
    ["add", "."],
    ["-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "base"],
  ]) {
    expect(Bun.spawnSync(["git", ...args], { cwd: checkout }).exitCode).toBe(0);
  }
  await Bun.write(
    `${checkout}/apps/tv/src/line.ts`,
    "export const changed = false;\nexport const untouched = true;\n",
  );
  expect(Bun.spawnSync(["git", "add", "apps/tv/src/line.ts"], { cwd: checkout }).exitCode).toBe(0);
  const result = await commandAt(checkout, ["--since", "HEAD"]);
  expect(result.code, result.output).toBe(0);
  expect(result.output).toContain("apps/tv/src/line.ts:1-1");
  expect(result.output).toContain('"Killed":1');
  expect(
    Bun.spawnSync(
      [
        "git",
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.invalid",
        "commit",
        "-qm",
        "change",
      ],
      { cwd: checkout },
    ).exitCode,
  ).toBe(0);
  const empty = await commandAt(checkout, ["--since", "HEAD", "apps/tv/src/line.ts"]);
  expect(empty.code, empty.output).toBe(2);
  expect(empty.output).toContain("No changed production lines");
}, 30000);
