import { z } from "zod";

export const familyCorrectionSchema = z.object({
  operations: z.array(z.string()),
  expectedBody: z.unknown(),
  body: z.record(z.string(), z.unknown()),
  responseCorrections: z.array(
    z.object({
      operationId: z.string(),
      pointer: z.string(),
      expected: z.unknown(),
      replacement: z.unknown(),
      evidence: z.string().min(1),
    }),
  ),
  quarantines: z.record(z.string(), z.string()),
  responseModels: z
    .array(
      z.object({
        operationId: z.string(),
        expectedSha256: z.string(),
        evidence: z.string().min(1),
      }),
    )
    .default([]),
  parameterListCorrections: z
    .array(
      z.object({
        operationId: z.string(),
        expected: z.null(),
        replacement: z.array(z.record(z.string(), z.unknown())),
        evidence: z.string().min(1),
      }),
    )
    .default([]),
  parameterCorrections: z
    .array(
      z.object({
        operationId: z.string(),
        name: z.string(),
        expected: z.unknown(),
        replacement: z.record(z.string(), z.unknown()),
        evidence: z.string().min(1),
      }),
    )
    .default([]),
  bodyCorrections: z
    .array(
      z.object({
        operationId: z.string(),
        expected: z.unknown(),
        replacement: z.record(z.string(), z.unknown()),
        evidence: z.string().min(1),
        pointer: z.string().optional(),
      }),
    )
    .default([]),
});

function replaceExpected(
  document: Record<string, unknown>,
  parts: string[],
  expected: unknown,
  replacement: unknown,
): void {
  const [key, ...remaining] = parts;
  if (!key) throw new Error("Invalid family correction pointer");
  if (remaining.length === 0) {
    if (JSON.stringify(document[key]) !== JSON.stringify(expected))
      throw new Error(`Stale family response correction: ${key}`);
    document[key] = structuredClone(replacement);
    return;
  }
  const child = z.record(z.string(), z.unknown()).parse(document[key]);
  replaceExpected(child, remaining, expected, replacement);
  document[key] = child;
}

export function removeDefaults(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(removeDefaults);
  if (value === null || typeof value !== "object") return value;
  const object = z.record(z.string(), z.unknown()).parse(value);
  return Object.fromEntries(
    Object.entries(object)
      .filter(([key]) => key !== "default")
      .map(([key, child]) => [key, removeDefaults(child)]),
  );
}

export function validateResponseModelIdentities(
  corrections: readonly z.output<typeof familyCorrectionSchema>[],
  operationIds: ReadonlySet<string>,
) {
  for (const correction of corrections)
    for (const { operationId } of correction.responseModels)
      if (!operationIds.has(operationId))
        throw new Error(`Stale catalog response correction identity: ${operationId}`);
}

export function correctFamilyOperation(
  operation: Record<string, unknown>,
  original: string,
  corrections: z.output<typeof familyCorrectionSchema>,
) {
  for (const correction of corrections.responseModels) {
    if (correction.operationId !== original) continue;
    const hash = new Bun.CryptoHasher("sha256")
      .update(JSON.stringify(operation.responses))
      .digest("hex");
    if (hash !== correction.expectedSha256)
      throw new Error(`Stale catalog response correction: ${original}`);
    operation.responses = correctReadResponse(operation.responses);
  }
  for (const correction of corrections.parameterListCorrections) {
    if (correction.operationId !== original) continue;
    if (operation.parameters !== undefined)
      throw new Error(`Stale missing-path correction: ${original}`);
    operation.parameters = structuredClone(correction.replacement);
  }
  for (const correction of corrections.bodyCorrections) {
    if (correction.operationId !== original) continue;
    replaceExpected(
      operation,
      correction.pointer ? pointerParts(correction.pointer) : ["requestBody"],
      correction.expected,
      correction.replacement,
    );
  }
  correctParameters(operation, original, corrections);
  if (corrections.operations.includes(original)) {
    if (JSON.stringify(operation.requestBody) !== JSON.stringify(corrections.expectedBody))
      throw new Error(`Stale family body correction: ${original}`);
    operation.requestBody = structuredClone(corrections.body);
  }
  for (const correction of corrections.responseCorrections) {
    if (correction.operationId !== original) continue;
    replaceExpected(
      operation,
      pointerParts(correction.pointer),
      correction.expected,
      correction.replacement,
    );
  }
  operation.responses = removeDefaults(operation.responses);
  validateEmptySuccess(operation.responses, original, corrections.quarantines);
}

function correctParameters(
  operation: Record<string, unknown>,
  original: string,
  corrections: z.output<typeof familyCorrectionSchema>,
) {
  for (const correction of corrections.parameterCorrections) {
    if (correction.operationId !== original) continue;
    const parameters = z.array(z.record(z.string(), z.unknown())).parse(operation.parameters);
    const parameter = parameters.find((entry) => entry.name === correction.name);
    if (!parameter || JSON.stringify(parameter.schema) !== JSON.stringify(correction.expected))
      throw new Error(`Stale family parameter correction: ${original}/${correction.name}`);
    parameter.schema = structuredClone(correction.replacement);
    operation.parameters = parameters;
  }
}

function validateEmptySuccess(raw: unknown, original: string, quarantines: Record<string, string>) {
  const responses = z
    .record(
      z.string(),
      z
        .object({
          content: z.record(z.string(), z.unknown()).optional(),
        })
        .passthrough(),
    )
    .parse(raw);
  const empty = Object.entries(responses).some(
    ([status, response]) => /^2\d\d$/.test(status) && !response.content?.["application/json"],
  );
  if (empty && !quarantines[original])
    throw new Error(`Untracked empty success contract: ${original}`);
}

function pointerParts(pointer: string) {
  return pointer
    .slice(1)
    .split("/")
    .map((part) => part.replaceAll("~1", "/").replaceAll("~0", "~"));
}

export async function correctedV3() {
  const raw = await Bun.file("packages/tooling/src/media-api/pinned/v3.openapi").text();
  const provenance = z
    .object({
      documents: z.array(z.object({ version: z.string(), sha256: z.string() })),
    })
    .parse(await Bun.file("packages/tooling/src/media-api/pinned/raw-provenance.json").json());
  if (
    new Bun.CryptoHasher("sha256").update(raw).digest("hex") !==
    provenance.documents.find((entry) => entry.version === "v3")?.sha256
  )
    throw new Error("Pinned TMDB document changed");
  const document = z
    .object({
      paths: z.record(z.string(), z.record(z.string(), z.unknown())),
    })
    .passthrough()
    .parse(JSON.parse(raw));
  const corrections = [];
  for (const family of ["movie", "tv", "account"]) {
    corrections.push(
      familyCorrectionSchema.parse(
        await Bun.file(`packages/tooling/src/media-api/pinned/${family}-corrections.json`).json(),
      ),
    );
  }
  const operationIds = new Set<string>();
  for (const methods of Object.values(document.paths)) {
    for (const [method, rawOperation] of Object.entries(methods)) {
      if (!/^(get|post|put|patch|delete)$/.test(method)) continue;
      const operation = z.record(z.string(), z.unknown()).parse(rawOperation);
      const original = z.string().parse(operation.operationId);
      operationIds.add(original);
      for (const correction of corrections) {
        // Empty-success accounting belongs to the allocating family.
        const applicable =
          correction.responseCorrections.some((entry) => entry.operationId === original) ||
          correction.parameterCorrections.some((entry) => entry.operationId === original) ||
          correction.parameterListCorrections.some((entry) => entry.operationId === original) ||
          correction.bodyCorrections.some((entry) => entry.operationId === original) ||
          correction.responseModels.some((entry) => entry.operationId === original) ||
          correction.operations.includes(original);
        if (applicable) correctFamilyOperation(operation, original, correction);
      }
      operation.responses = removeDefaults(operation.responses);
      methods[method] = operation;
    }
  }
  validateResponseModelIdentities(corrections, operationIds);
  return document;
}

function correctReadResponse(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(correctReadResponse);
  if (value === null || typeof value !== "object") return value;
  const source = z.record(z.string(), z.unknown()).parse(value);
  const result: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(source)) {
    if (key !== "example" && key !== "examples") result[key] = correctReadResponse(child);
  }
  if (!result.properties) return result;
  return correctProperties(result);
}

function correctProperties(result: Record<string, unknown>) {
  const properties = z.record(z.string(), z.unknown()).parse(result.properties);
  if (properties.vote_average) properties.vote_average = { type: "number" };
  if (properties.first_air_date) properties.adult = { type: "boolean" };
  if (properties.media_type && properties.title) {
    properties.name = { type: "string" };
    properties.first_air_date = { type: "string" };
  }
  if (
    Object.keys(properties).length > 0 &&
    Object.keys(properties).every((key) => /^[A-Z]{2}$/.test(key))
  ) {
    result.additionalProperties = providerDictionary(properties);
    delete result.properties;
    return result;
  }
  for (const key of [
    "backdrop_path",
    "poster_path",
    "profile_path",
    "logo_path",
    "belongs_to_collection",
    "imdb_id",
    "homepage",
  ]) {
    if (properties[key]) properties[key] = { anyOf: [properties[key], { type: "null" }] };
  }
  result.properties = properties;
  return result;
}

function providerDictionary(properties: Record<string, unknown>) {
  const countryProperties: Record<string, unknown> = {};
  for (const country of Object.values(properties)) {
    Object.assign(
      countryProperties,
      z
        .object({
          properties: z.record(z.string(), z.unknown()),
        })
        .parse(country).properties,
    );
  }
  countryProperties.free = structuredClone(countryProperties.ads);
  return { type: "object", properties: countryProperties };
}
