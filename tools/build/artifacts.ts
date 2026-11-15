export function checkArtifacts(
  inputs: readonly string[],
  javascript: string,
  canaries: readonly string[],
): void {
  for (const input of inputs) {
    if (
      /(?:^|\/)node_modules\/(?:react(?:-dom)?\/|preact\/compat\/)/.test(input) ||
      /^(?:bun:|node:|tools\/|native\/)/.test(input) ||
      (input.startsWith("companion/") && !input.endsWith("/schemas.ts"))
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
