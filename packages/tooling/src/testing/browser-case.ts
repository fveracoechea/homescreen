import { Schema, SchemaTransformation } from "effect";
import { loadScenarios } from "./scenario";
import { desktopAssertions } from "./desktop.scenarios";
import { runBrowserSession, type BrowserSessionContext } from "./browser-session";

const CaseUrl = Schema.Trim.check(
  Schema.makeFilter((value: string) => URL.canParse(value), { expected: "a valid browser URL" }),
).pipe(
  Schema.decodeTo(
    Schema.String,
    SchemaTransformation.transform({
      decode: (value) => value.replace(/[\t\n\r]/g, ""),
      encode: (value) => value,
    }),
  ),
);
const decodeString = Schema.decodeUnknownSync(Schema.String);
const kind = Schema.decodeUnknownSync(Schema.Literals(["product", "button", "scenario"]))(
  process.argv[2],
);
const url = Schema.decodeUnknownSync(CaseUrl)(process.argv[3]);
const directory = Schema.decodeUnknownSync(Schema.String.check(Schema.isNonEmpty()))(
  process.argv[4],
);

async function prepareScenario() {
  if (kind === "scenario") {
    const module = decodeString(process.argv[5]);
    const name = decodeString(process.argv[6]);
    const selected = (await loadScenarios([module])).find(({ scenario }) => scenario.name === name);
    if (!selected) throw new Error("Unknown registered browser scenario");
    return await selected.scenario.setup({
      fileUrl: url,
      directory: `${directory}/fixture`,
      artifacts: directory,
      home: decodeString(process.env.HOME),
    });
  }
}

async function exerciseCase(context: BrowserSessionContext) {
  const assertions = desktopAssertions(context);
  if (kind === "product") await assertions.product();
  else if (kind === "button") await assertions.button();
}

async function exerciseSession(
  context: BrowserSessionContext,
  prepared: Awaited<ReturnType<typeof prepareScenario>>,
) {
  await context.view.navigate(context.url);
  await context.recordStage("navigated");
  await context.waitFor("document.readyState==='complete'");
  if (prepared) await prepared.run(context.view);
  else await exerciseCase(context);
}

await runBrowserSession({
  kind,
  url,
  directory,
  source: import.meta.path,
  prepare: prepareScenario,
  run: exerciseSession,
});
