import { Stryker } from "@stryker-mutator/core";

const journal = process.env.MUTATION_JOURNAL;
if (!journal) throw new Error("Missing mutation journal");
const patterns = (process.env.MUTATION_PATTERNS ?? "").split(",").filter(Boolean);
const runner = process.env.MUTATION_RUNNER;
const testDeadline = Number(process.env.MUTATION_TEST_DEADLINE ?? "2000");
if (![2000, 10000].includes(testDeadline)) throw new Error("Invalid mutation test deadline");
if (!runner || !patterns.length) throw new Error("Missing mutation selection");
const quote = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;

try {
  const mutants = await new Stryker({
    configFile: ".mutation-config.json",
    mutate: patterns,
    testRunner: "command",
    commandRunner: { command: `${quote(process.execPath)} --no-install ${quote(runner)}` },
    coverageAnalysis: "off",
    concurrency: 1,
    // The CLI already owns a disposable snapshot; a second sandbox would escape its workspace links.
    inPlace: true,
    plugins: [],
    reporters: [],
    cleanTempDir: "always",
    incremental: false,
    disableTypeChecks: false,
    timeoutMS: testDeadline + 8000,
    timeoutFactor: 0,
    dryRunTimeoutMinutes: 0.25,
    allowConsoleColors: false,
  }).runMutationTest();
  const entries = (await Bun.file(journal).text()).trim().split("\n");
  const byId = new Map<string, string[]>();
  for (const entry of entries) {
    const id = entry.split(":")[0] ?? "";
    const runs = byId.get(id) ?? [];
    runs.push(entry);
    byId.set(id, runs);
  }
  const counts: Record<string, number> = {};
  for (const mutant of mutants) {
    const runs = byId.get(mutant.id) ?? [];
    const entry = runs[0] ?? "";
    let status = "Incomplete";
    if (mutant.status === "Ignored") status = "Ignored";
    else if (runs.length === 1) {
      if (mutant.status === "Killed" && entry.startsWith(`${mutant.id}:killed:`)) status = "Killed";
      if (mutant.status === "Survived" && entry.startsWith(`${mutant.id}:passed:`))
        status = "Survived";
    }
    counts[status] = (counts[status] ?? 0) + 1;
    if (status === "Killed" && testDeadline === 10000)
      console.log(
        JSON.stringify({
          fileName: mutant.fileName.slice(process.cwd().length + 1),
          id: mutant.id,
          location: mutant.location,
          mutatorName: mutant.mutatorName,
          replacement: mutant.replacement,
          status,
        }),
      );
    if (status !== "Killed")
      console.log(
        JSON.stringify({
          ...mutant,
          fileName: mutant.fileName.slice(process.cwd().length + 1),
          status,
          statusReason: status === "Incomplete" ? entry.slice(0, 1000) : mutant.statusReason,
        }),
      );
  }
  console.log(JSON.stringify(counts));
  const ran = mutants.filter((mutant) => mutant.status !== "Ignored");
  const complete =
    ran.length > 0 &&
    entries.length === ran.length + 1 &&
    entries[0]?.startsWith("dry:passed:") &&
    !counts.Incomplete;
  if (!complete) {
    console.error("Incomplete execution; this run is not mutation-verified");
    process.exitCode = 5;
  } else if (ran.some((mutant) => mutant.status === "Survived")) process.exitCode = 4;
} catch (error) {
  const entries = await Bun.file(journal)
    .text()
    .catch(() => "");
  process.exitCode = entries.startsWith("dry:") && !entries.startsWith("dry:passed:") ? 6 : 5;
  console.error(
    process.exitCode === 6 ? "Initial test run failed" : "Incomplete execution",
    String(error),
    entries.slice(-4000),
  );
}
