export function checkArtifacts(
  inputs: readonly string[],
  javascript: string,
  canaries: readonly string[],
): void {
  for (const input of inputs) {
    if (
      /(?:^|\/)node_modules\/react(?:-dom)?\//.test(input) ||
      (/(?:^|\/)node_modules\/preact\/compat\//.test(input) &&
        !/(?:^|\/)node_modules\/preact\/compat\/dist\/compat\.mjs$/.test(input)) ||
      /^(?:bun:|node:|packages\/tooling\/|native\/|apps\/server\/)/.test(input) ||
      /(?:^|\/)@t3-oss\/env-core\//.test(input)
    ) {
      throw new Error(`Forbidden browser input: ${input}`);
    }
  }
  for (const canary of canaries) {
    if (javascript.includes(canary)) throw new Error("Credential canary found in browser artifact");
  }
}

export function checkDependencies(packages: readonly string[]): void {
  for (const name of packages) {
    if (/^(?:react|react-dom|preact\/compat|@tanstack\/react-query)(?:@|$)/.test(name))
      throw new Error(`Forbidden renderer dependency: ${name}`);
  }
}
