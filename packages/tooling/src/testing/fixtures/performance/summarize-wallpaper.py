import collections
import json
import math
import statistics
import sys


def stats(values):
    count = len(values)
    if not count:
        return None
    return {
        "n": count,
        "median": round(statistics.median(values), 1),
        "p95": round(sorted(values)[math.ceil(0.95 * count) - 1], 1),
    }


with open(sys.argv[1]) as source:
    rows = json.load(source)

results = {}
for variant in ("baseline", "compiler", "candidate"):
    runs = [row for row in rows if row["variant"] == variant]
    durations = {
        name: stats([row[name] for row in runs if name in row])
        for name in ("fcp", "focus", "launcherFrame", "rail", "preview", "photoDecoded")
    }
    transfer = collections.Counter(
        sum(request["bytes"] for request in row["sampleRequests"]) for row in runs
    )
    tls = [
        (row["rail"], hit["tls"])
        for row in runs
        for hit in row["network"]
        if hit["path"] == "/media/rpc" and hit["tls"] > 0
    ]
    results[variant] = {
        "timingMs": durations,
        "favoriteLaunches": sum(row["focusRing"] and row["launch"] == 1 for row in runs),
        "wallpaperBytesPerColdRun": dict(transfer),
        "rpcTlsMs": stats([handshake for _, handshake in tls]),
        "railWithTlsUnder30Ms": stats([rail for rail, handshake in tls if handshake < 30]),
        "railWithTlsAtLeast30Ms": stats([rail for rail, handshake in tls if handshake >= 30]),
    }
print(json.dumps(results, indent=2))
