import { WorkspaceFixture } from "../testing/workspace";
import { expect, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";
import { z } from "zod";

test("the public generation command checks a reproducible movie operation", () => {
  const result = Bun.spawnSync([process.execPath, "--no-env-file", "run", "media-api:check"], {
    stdout: "pipe",
    stderr: "pipe",
    timeout: 30000,
  });
  expect(result.exitCode, result.stdout.toString() + result.stderr.toString()).toBe(0);
  expect(result.stdout.toString()).toContain("v3/movie-details: verified");
  expect(result.stdout.toString()).toContain("v4/account-favorite-movies: verified");
  expect(result.stdout.toString()).toContain("v4/list-details + list-add-items: verified");
  expect(result.stdout.toString()).toContain("v3/tv: 48 emitted");
  expect(result.stdout.toString()).toContain("5 runnable; 15 quarantined; 28 deferred-runtime");
  expect(result.stdout.toString()).toContain("v3/movie: 32 emitted");
  expect(result.stdout.toString()).toContain("3 runnable; 9 quarantined; 20 deferred-runtime");
  expect(result.stdout.toString()).toContain("catalog: 173 emitted;");
  expect(result.stdout.toString()).toContain("v4/v4: 18 emitted; 3 runnable;");
  expect(result.stdout.toString()).toContain("v3/account: 71 emitted;");
  expect(result.stdout.toString()).toContain(
    "v3: 152 emitted; 0 ungenerated; v4: 21 emitted; 0 ungenerated",
  );
}, 35000);

test("the real command rejects generated drift, stale corrections and silently added operations", async () => {
  const directory = await mkdtemp("/tmp/opencode/movie-generation-probes-");
  try {
    await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
    for (const path of [
      "package.json",
      ".oxfmtrc.json",
      "packages/tooling/src/media-api/generate.ts",
      "packages/tooling/src/media-api/operation-model.ts",
      "packages/tooling/src/media-api/live-contracts.ts",
      "packages/contracts/src/media-catalog/generated/schemas.ts",
      "packages/contracts/src/media-recommendations/schemas.ts",
      "apps/tv/src/modules/media-api/schemas.ts",
      ...Array.from(new Bun.Glob("packages/tooling/src/media-api/pinned/*.json").scanSync()),
      ...Array.from(new Bun.Glob("packages/tooling/src/media-api/pinned/*.openapi").scanSync()),
      ...Array.from(new Bun.Glob("apps/tv/src/modules/media-api/generated/*.{ts,json}").scanSync()),
    ])
      await Bun.write(`${directory}/${path}`, Bun.file(path));
    function check(diagnostic?: string, args: string[] = [], command = "media-api:check") {
      const child = Bun.spawnSync([process.execPath, "--no-env-file", "run", command, ...args], {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 30000,
      });
      const output = child.stdout.toString() + child.stderr.toString();
      expect(child.exitCode, output).toBe(diagnostic ? 1 : 0);
      if (diagnostic) expect(output).toContain(diagnostic);
    }
    check();
    const sourcePath = "packages/tooling/src/media-api/pinned/v3.openapi";
    const source = z
      .object({
        paths: z.record(z.string(), z.record(z.string(), z.unknown())),
      })
      .passthrough()
      .parse(await Bun.file(sourcePath).json());
    const discovery = z
      .object({
        parameters: z.array(
          z
            .object({
              name: z.string(),
              schema: z.record(z.string(), z.unknown()),
            })
            .passthrough(),
        ),
      })
      .passthrough()
      .parse(source.paths["/3/discover/movie"]?.get);
    const sort = discovery.parameters.find((parameter) => parameter.name === "sort_by");
    if (!sort) throw new Error("Missing sort parameter");
    sort.schema = { type: "number" };
    const methods = source.paths["/3/discover/movie"];
    if (!methods) throw new Error("Missing discovery route");
    methods.get = discovery;
    await Bun.write(`${directory}/disagreement.openapi`, JSON.stringify(source));
    check("Overlapping TMDB contract disagreement", ["--movie-contract", "disagreement.openapi"]);
    const movieCorrectionsPath = "packages/tooling/src/media-api/pinned/movie-corrections.json";
    const movieCorrections = z
      .object({
        parameterCorrections: z.array(z.object({ expected: z.unknown() }).passthrough()),
        responseModels: z.array(
          z.object({ operationId: z.string(), expectedSha256: z.string() }).passthrough(),
        ),
      })
      .passthrough()
      .parse(await Bun.file(movieCorrectionsPath).json());
    const firstParameter = movieCorrections.parameterCorrections[0];
    if (!firstParameter) throw new Error("Missing movie parameter correction");
    firstParameter.expected = { type: "stale" };
    await Bun.write(`${directory}/${movieCorrectionsPath}`, JSON.stringify(movieCorrections));
    check("Stale family parameter correction");
    await Bun.write(`${directory}/${movieCorrectionsPath}`, Bun.file(movieCorrectionsPath));
    const firstModel = movieCorrections.responseModels[0];
    if (!firstModel) throw new Error("Missing catalog response correction");
    firstParameter.expected = { type: "integer", format: "int32" };
    const originalModelHash = firstModel.expectedSha256;
    firstModel.expectedSha256 = "stale-original";
    await Bun.write(`${directory}/${movieCorrectionsPath}`, JSON.stringify(movieCorrections));
    check("Stale catalog response correction");
    await Bun.write(`${directory}/${movieCorrectionsPath}`, Bun.file(movieCorrectionsPath));
    const unknownModel = z
      .object({ responseModels: z.array(z.record(z.string(), z.unknown())) })
      .passthrough()
      .parse(await Bun.file(movieCorrectionsPath).json());
    unknownModel.responseModels.push({
      operationId: "unknown-movie-response",
      expectedSha256: "stale-original",
      evidence: "Synthetic stale correction identity probe",
    });
    await Bun.write(`${directory}/${movieCorrectionsPath}`, JSON.stringify(unknownModel));
    check("Stale catalog response correction identity: unknown-movie-response");
    check(
      "Stale catalog response correction identity: unknown-movie-response",
      ["--check"],
      "media-api:live-contracts",
    );
    await Bun.write(`${directory}/${movieCorrectionsPath}`, Bun.file(movieCorrectionsPath));
    const detailsModel = movieCorrections.responseModels.find(
      (correction) => correction.operationId === "movie-details",
    );
    if (!detailsModel) throw new Error("Missing separately emitted movie response correction");
    firstModel.expectedSha256 = originalModelHash;
    detailsModel.expectedSha256 = "stale-details";
    await Bun.write(`${directory}/${movieCorrectionsPath}`, JSON.stringify(movieCorrections));
    check("Stale catalog response correction: movie-details");
    await Bun.write(`${directory}/${movieCorrectionsPath}`, Bun.file(movieCorrectionsPath));
    const v4CorrectionsPath = "packages/tooling/src/media-api/pinned/v4-corrections.json";
    const v4Corrections = z
      .record(z.string(), z.unknown())
      .parse(await Bun.file(v4CorrectionsPath).json());
    v4Corrections.responseModels = [
      {
        operationId: "unknown-v4-response",
        expectedSha256: "stale-original",
        evidence: "Synthetic stale correction identity probe outside the v3 projection",
      },
    ];
    await Bun.write(`${directory}/${v4CorrectionsPath}`, JSON.stringify(v4Corrections));
    check("Stale catalog response correction identity: unknown-v4-response");
    await Bun.write(`${directory}/${v4CorrectionsPath}`, Bun.file(v4CorrectionsPath));
    const movieLedgerPath = "packages/tooling/src/media-api/pinned/movie-ledger.json";
    const movieLedger = z
      .object({ runnable: z.array(z.string()) })
      .passthrough()
      .parse(await Bun.file(movieLedgerPath).json());
    movieLedger.runnable.push("search-multi");
    await Bun.write(`${directory}/${movieLedgerPath}`, JSON.stringify(movieLedger));
    check("Quarantined runtime operation");
    await Bun.write(`${directory}/${movieLedgerPath}`, Bun.file(movieLedgerPath));
    const tvCorrectionsPath = "packages/tooling/src/media-api/pinned/tv-corrections.json";
    const tvCorrections = z
      .object({ expectedBody: z.unknown() })
      .passthrough()
      .parse(await Bun.file(tvCorrectionsPath).json());
    tvCorrections.expectedBody = { stale: true };
    await Bun.write(`${directory}/${tvCorrectionsPath}`, JSON.stringify(tvCorrections));
    check("Stale family body correction");
    await Bun.write(`${directory}/${tvCorrectionsPath}`, Bun.file(tvCorrectionsPath));
    const tvLedgerPath = "packages/tooling/src/media-api/pinned/tv-ledger.json";
    const tvLedger = z
      .object({ runnable: z.array(z.string()) })
      .passthrough()
      .parse(await Bun.file(tvLedgerPath).json());
    tvLedger.runnable.push("tv-season-account-states");
    await Bun.write(`${directory}/${tvLedgerPath}`, JSON.stringify(tvLedger));
    check("Quarantined runtime operation");
    await Bun.write(`${directory}/${tvLedgerPath}`, Bun.file(tvLedgerPath));
    const correctionsPath = "packages/tooling/src/media-api/pinned/lists-corrections.json";
    const corrections = z
      .object({ expectedBody: z.unknown() })
      .passthrough()
      .parse(await Bun.file(correctionsPath).json());
    corrections.expectedBody = { stale: true };
    await Bun.write(`${directory}/${correctionsPath}`, JSON.stringify(corrections));
    check("Stale list body correction");
    await Bun.write(`${directory}/${correctionsPath}`, Bun.file(correctionsPath));
    const generated = Bun.spawnSync(
      [process.execPath, "--no-env-file", "run", "media-api:generate"],
      { cwd: directory, stdout: "pipe", stderr: "pipe" },
    );
    expect(generated.exitCode, generated.stderr.toString()).toBe(0);
    check();
    const schemaPath = "apps/tv/src/modules/media-api/generated/v3-movie-details.generated.ts";
    const favoritesPath =
      "apps/tv/src/modules/media-api/generated/v4-account-favorite-movies.generated.ts";
    await Bun.write(`${directory}/${favoritesPath}`, "// generated favorites drift\n");
    check("Generated drift");
    await Bun.write(`${directory}/${favoritesPath}`, Bun.file(favoritesPath));
    const rawProvenancePath = "packages/tooling/src/media-api/pinned/raw-provenance.json";
    const rawProvenance = z
      .object({
        responseDefaults: z.object({ expected: z.record(z.string(), z.unknown()) }).passthrough(),
      })
      .passthrough()
      .parse(await Bun.file(rawProvenancePath).json());
    rawProvenance.responseDefaults.expected["/page"] = "stale";
    await Bun.write(`${directory}/${rawProvenancePath}`, JSON.stringify(rawProvenance));
    check("Stale response-default projection");
    await Bun.write(`${directory}/${rawProvenancePath}`, Bun.file(rawProvenancePath));
    await Bun.write(`${directory}/${schemaPath}`, "// uncommitted generated drift\n");
    check("Generated drift");
    await Bun.write(`${directory}/${schemaPath}`, Bun.file(schemaPath));
    const provenancePath = "packages/tooling/src/media-api/pinned/provenance.json";
    const original: unknown = await Bun.file(provenancePath).json();
    const provenance = z
      .object({
        sliceSha256: z.string(),
        projection: z.object({
          removeResponseDefaults: z.array(z.object({ pointer: z.string(), expected: z.unknown() })),
        }),
      })
      .parse(original);
    const first = provenance.projection.removeResponseDefaults[0];
    if (!first) throw new Error("Missing pinned response-default projection");
    first.expected = "stale-original";
    await Bun.write(`${directory}/${provenancePath}`, JSON.stringify(provenance));
    check("Stale response-default projection");
    const pinnedPath = "packages/tooling/src/media-api/pinned/movie-details.json";
    const pinned = z
      .object({ paths: z.record(z.string(), z.unknown()) })
      .passthrough()
      .parse(await Bun.file(pinnedPath).json());
    pinned.paths["/3/unreported"] = pinned.paths["/3/movie/{movie_id}"];
    const text = JSON.stringify(pinned);
    const restored = z.object({ sliceSha256: z.string() }).passthrough().parse(original);
    restored.sliceSha256 = new Bun.CryptoHasher("sha256").update(text).digest("hex");
    await Bun.write(`${directory}/${pinnedPath}`, text);
    await Bun.write(`${directory}/${provenancePath}`, JSON.stringify(restored));
    check("Unreported movie operation inventory");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 180000);
