interface Move {
  ringSample: number;
  scrollSettle: number | null;
  frameGapsOver25ms: number;
}

interface Profile {
  attempts: Record<string, number>;
  posters: { existing: number; new: number };
  commitDurations: number[];
  commits: { actualDuration: number }[];
}

interface Append {
  page: number;
  wall: number;
  fixture: number;
  responseToSample: number;
  whilePending?: Profile;
  arrived?: Profile;
}

interface Sample {
  startup: Record<string, number | null>;
  frameTrace?: {
    titleCount: number;
    presented: number | null;
    RunTask: number;
    FunctionCall: number;
    UpdateLayoutTree: number;
    Layout: number;
    Paint: number;
    DroppedFrame: number;
  }[];
  timings?: {
    category: number;
    search: number;
    appends: Append[];
    moves: Record<number, Move[]>;
    categoryProfile?: Profile;
    searchProfile?: Profile;
    moveProfiles: Record<number, Profile>;
  };
}

function statistics(values: (number | null | undefined)[]) {
  const sorted = values.filter((value) => typeof value === "number").sort((a, b) => a - b);
  const count = sorted.length;
  if (!count) return "—";
  const median = (sorted[Math.floor((count - 1) / 2)] + sorted[Math.floor(count / 2)]) / 2;
  const p95 = sorted[Math.ceil(count * 0.95) - 1];
  return `${median.toFixed(1)} / ${p95.toFixed(1)} (${count})`;
}

for (const file of Bun.argv.slice(2)) {
  const variants: Sample[][] = await Bun.file(file).json();
  const metric = (label: string, extract: (sample: Sample) => (number | null | undefined)[]) => {
    console.log(
      `| ${label} | ${variants.map((rows) => statistics(rows.flatMap(extract))).join(" | ")} |`,
    );
  };
  console.log(file.split("/").at(-1));
  for (const key of ["fcp", "launcherFocus", "launcher", "discovery", "firstFullDecode"])
    if (variants.some((rows) => rows.some((sample) => sample.startup[key] != null)))
      metric(key, (sample) => [sample.startup[key]]);

  if (variants.some((rows) => rows.some((sample) => sample.timings))) {
    metric("Category click to updated rail", (sample) => [sample.timings?.category]);
    metric("First search press to latest results", (sample) => [sample.timings?.search]);
    for (const page of [2, 3]) {
      metric(`Append ${page}: trigger to posters`, (sample) =>
        (sample.timings?.appends ?? [])
          .filter((append) => append.page === page)
          .map((append) => append.wall),
      );
      metric(`Append ${page}: response to posters`, (sample) =>
        (sample.timings?.appends ?? [])
          .filter((append) => append.page === page)
          .map((append) => append.responseToSample),
      );
    }
    for (const count of [24, 48, 72]) {
      metric(`${count} titles: keydown to sampled ring`, (sample) =>
        (sample.timings?.moves[count] ?? []).map((move) => move.ringSample),
      );
      metric(`${count} titles: keydown to last scroll event`, (sample) =>
        (sample.timings?.moves[count] ?? []).map((move) => move.scrollSettle),
      );
      metric(`${count} titles: frame gaps over 25 ms per press`, (sample) =>
        (sample.timings?.moves[count] ?? []).map((move) => move.frameGapsOver25ms),
      );
    }
  }
  if (variants.some((rows) => rows.some((sample) => sample.timings?.categoryProfile))) {
    function profile(label: string, getProfiles: (row: Sample) => (Profile | undefined)[]) {
      metric(`${label}: PosterCard attempts`, (row) =>
        getProfiles(row).map((profile) => profile?.attempts.PosterCard ?? 0),
      );
      metric(`${label}: React commit`, (row) =>
        getProfiles(row).flatMap((profile) => profile?.commitDurations ?? []),
      );
      metric(`${label}: React Profiler render`, (row) =>
        getProfiles(row).flatMap(
          (profile) => profile?.commits.map((commit) => commit.actualDuration) ?? [],
        ),
      );
    }
    profile("Category", (row) => [row.timings?.categoryProfile]);
    profile("Search", (row) => [row.timings?.searchProfile]);
    for (const page of [2, 3]) {
      const appends = (row: Sample) =>
        (row.timings?.appends ?? []).filter((append) => append.page === page);
      profile(`Append ${page} pending`, (row) => appends(row).map((append) => append.whilePending));
      profile(`Append ${page} arrival`, (row) => appends(row).map((append) => append.arrived));
      metric(`Append ${page} arrival: existing posters`, (row) =>
        appends(row).map((append) => append.arrived?.posters.existing),
      );
      metric(`Append ${page} arrival: new posters`, (row) =>
        appends(row).map((append) => append.arrived?.posters.new),
      );
    }
    for (const count of [24, 48, 72])
      profile(`${count} titles: directional batch`, (row) => [row.timings?.moveProfiles[count]]);
  }
  if (variants.some((rows) => rows.some((sample) => sample.frameTrace))) {
    for (const count of [24, 48, 72]) {
      for (const kind of [
        "presented",
        "FunctionCall",
        "UpdateLayoutTree",
        "Layout",
        "Paint",
        "DroppedFrame",
      ] as const)
        metric(`${count} titles: trace ${kind}`, (row) =>
          (row.frameTrace ?? [])
            .filter((sample) => sample.titleCount === count)
            .map((sample) => sample[kind]),
        );
    }
  }
}
