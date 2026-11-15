export function mutationBudget(args: readonly string[]) {
  if (args[0] !== "--browser-tools")
    return { args: [...args], testDeadline: 2000, runDeadline: 120000 };
  const units = new Set(
    ["browser", "browser-case", "browser-session", "scenario", "tls", "process"].map(
      (name) => `tools/testing/${name}.ts`,
    ),
  );
  const fixture = /^tools\/testing\/fixtures\/[a-z]+(?:-[a-z]+)*\.ts$/.test(args[1] ?? "");
  if (args.length !== 2 || (!units.has(args[1] ?? "") && !fixture))
    throw new Error("--browser-tools requires one literal browser-tool unit");
  return { args: args.slice(1), testDeadline: 10000, runDeadline: 1200000 };
}
