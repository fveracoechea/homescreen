import { afterAll, expect, test } from "bun:test";
// Bun has no temporary-directory, recursive removal or symlink API.
import { mkdtemp, realpath, rm, symlink } from "node:fs/promises";

const root = `${import.meta.dir}/../..`;
const directory = await mkdtemp("/tmp/opencode/component-style-");
let parent = import.meta.dir;
let dependencies: string | undefined;
while (parent && !dependencies) {
  dependencies = await realpath(`${parent}/node_modules`).catch((error: unknown) => {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return undefined;
    throw error;
  });
  parent = parent.slice(0, parent.lastIndexOf("/"));
}
if (!dependencies) throw new Error("Installed dependencies were not found");
await symlink(dependencies, `${directory}/node_modules`, "dir");
for (const file of [
  "package.json",
  ".oxlintrc.json",
  "tsconfig.base.json",
  "tsconfig.json",
  "tsconfig.tools.json",
]) {
  await Bun.write(`${directory}/${file}`, Bun.file(`${root}/${file}`));
}
for await (const file of new Bun.Glob("*.ts").scan(`${root}/tools/lint`)) {
  if (!file.endsWith(".test.ts")) {
    await Bun.write(`${directory}/tools/lint/${file}`, Bun.file(`${root}/tools/lint/${file}`));
  }
}
afterAll(async () => {
  await rm(directory, { recursive: true, force: true });
});

async function lint(code: string, diagnostic?: string) {
  await Bun.write(`${directory}/tools/probe.tsx`, code);
  const child = Bun.spawn([process.execPath, "run", "lint"], {
    cwd: directory,
    env: { ...process.env, CI: "true" },
    stdout: "pipe",
    stderr: "pipe",
    timeout: 10000,
  });
  const [stdout, stderr, exit] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  const output = stdout + stderr;
  expect(child.signalCode, output).toBeNull();
  if (diagnostic) {
    expect(exit, output).not.toBe(0);
    expect(output).toContain(diagnostic);
  } else {
    expect(exit, output).toBe(0);
  }
  return output;
}

test("lint requires component props to be destructured inside a named function declaration", async () => {
  await lint(
    `interface ComponentProps { label: string }
     export function Component({ label }: ComponentProps) { return <p>{label}</p>; }`,
    "homescreen/component-props",
  );
  await lint(`interface ComponentProps { label: string }
    export function Component(props: ComponentProps) {
      const { label, ...otherProps } = props;
      return <p {...otherProps}>{label}</p>;
    }`);
});

test("lint rejects alternate component signatures without rejecting callbacks or prop-free components", async () => {
  for (const body of [
    "export const Component = (props: ComponentProps) => <p>{props.label}</p>;",
    "export const Component = function(props: ComponentProps) { return <p>{props.label}</p>; };",
    "export const Component = function render(props: ComponentProps) { return <p>{props.label}</p>; };",
    "export const UI = { Component: (props: ComponentProps) => <p>{props.label}</p> };",
    "export default () => <p>Anonymous</p>;",
    "export function Component(input: ComponentProps) { const { label } = input; return <p>{label}</p>; }",
    "export function Component(props) { void props; return null; }",
    "export function Component(props: { label: string }) { const { label } = props; return <p>{label}</p>; }",
    "export function Component(props: ComponentProps) { return <p>{props.label}</p>; }",
  ]) {
    await lint(
      `export interface ComponentProps { label: string }\n${body}`,
      "homescreen/component-props",
    );
  }
  await lint(`export function Component() { return <p>Ready</p>; }
    export function helper(value: string) { return value; }
    export const callback = () => 1;
    export const loader = Promise.resolve().then(() => ({ default: Component }));`);
}, 120000);

test("lint prefers interfaces while retaining unions, mapped types and utility aliases", async () => {
  await lint("export type State = { ready: boolean };", "consistent-type-definitions");
  await lint(`export interface State { ready: boolean }
    export type Status = 'ready' | 'waiting';
    export type Flags = { [K in Status]: boolean };
    export type Selected = Pick<State, 'ready'>;`);
});

test("lint requires object members inside intersections to use interfaces too", async () => {
  await lint(
    `interface Base { label: string }
     export type Props = Base & { ready: boolean };`,
    "homescreen/object-interface",
  );
  await lint(`interface Base { label: string }
    export interface Props extends Base { ready: boolean }
    interface Details { ready: boolean }
    type Choice = { kind: 'a' } | { kind: 'b' };
    export type Combined = Choice & Details;`);
});

test("lint directs long class strings to Tailwind Variants recipes with short groups", async () => {
  const classes =
    "inline-flex min-h-11 items-center justify-center rounded border px-4 py-2 font-medium";
  for (const code of [
    `export function Component() { return <p class="${classes}">Ready</p>; }`,
    `export function Component() { return <p className={'${classes}'}>Ready</p>; }`,
    `export function Component() { return <p class={\`${classes}\`}>Ready</p>; }`,
    `import { tv as recipe } from 'tailwind-variants'; export const styles = recipe({ base: '${classes}' });`,
    `import { tv } from 'tailwind-variants'; export const styles = tv({ variants: { size: { large: '${classes}' } } });`,
  ]) {
    const output = await lint(code, "homescreen/class-length");
    expect(output).toContain("tv({ base: [");
    expect(output).toContain("https://www.tailwind-variants.org/llms.txt");
  }
  await lint(`import { tv } from 'tailwind-variants';
    const styles = tv({
      base: ['inline-flex min-h-11 items-center justify-center', 'rounded border px-4 py-2 font-medium'],
      variants: { variant: { primary: 'bg-blue-800 text-white' } },
      defaultVariants: { variant: 'primary' },
    });
    export function Component() { return <p class={styles({ class: 'mt-4' })}>Ready</p>; }
    export const description = '${classes}';`);
}, 120000);

test("lint enforces the 80-character boundary and follows local class bindings", async () => {
  await lint(`export function Component() { return <p class="${"x".repeat(80)}">Ready</p>; }`);
  await lint(
    `export function Component() { return <p class="${"x".repeat(81)}">Ready</p>; }`,
    "homescreen/class-length",
  );
  await lint(
    `const classes = '${"x".repeat(81)}';
     const alias = classes;
     export function Component() { return <p class={alias}>Ready</p>; }`,
    "homescreen/class-length",
  );
}, 60000);

test("lint counts a complete interpolated template line, not its individual fragments", async () => {
  await lint(
    `const extra = 'rounded';
     export function Component() { return <p class={\`${"x".repeat(60)} \${extra} ${"y".repeat(30)}\`}>Ready</p>; }`,
    "homescreen/class-length",
  );
  await lint(`const extra = 'rounded';
    export function Component() { return <p class={\`inline-flex items-center
      justify-center \${extra}\`}>Ready</p>; }`);
});

test("lint does not mistake long conditional inputs for class values", async () => {
  await lint(`interface ComponentProps { status: string }
    export function Component(props: ComponentProps) {
      const { status } = props;
      return <p class={status === '${"x".repeat(81)}' ? 'block' : 'hidden'}>Ready</p>;
    }`);
});

test("component-style diagnostics link to instructions with the supported fixes", async () => {
  const docs = await Bun.file(`${root}/docs/agents/preact.md`).text();
  expect(docs).toContain("## Component style");
  expect(docs).toContain("function Button(props: ButtonProps)");
  expect(docs).toContain("const { variant, ref, class: className, ...otherProps } = props;");
  expect(docs).toContain("base: [");
  expect(docs).toContain("class={button({ variant, class: className })}");
  expect(docs).toContain("https://www.tailwind-variants.org/llms.txt");
});
