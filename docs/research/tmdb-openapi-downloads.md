# TMDB OpenAPI downloads

**The official full v4 JSON is https://developer.themoviedb.org/v4/openapi/tmdb-api.json.**
TMDB's [v4 OpenAPI directory][v4-index] links this file, and its [v4 API catalog][v4-catalog] declares the same URL as `service-desc`.

Verified with anonymous HTTPS GET requests on 2026-11-16 UTC.
Both downloads returned HTTP 200, without redirects, with `Content-Type: application/json; charset=utf-8`, and parsed as JSON.

| Download | `openapi` | `info.title` | `info.version` | Paths | Operations |
| --- | --- | --- | --- | --- | --- |
| [Full TMDB v4 JSON][v4-json] | `3.1.0` | `tmdb-api` | `4` | 18 | 22 |
| [Full TMDB v3 JSON][v3-json] | `3.1.0` | `tmdb-api` | `3` | 148 | 152 |

Counts use the number of `paths` entries and their HTTP-method operations, not documentation pages.
The v4 totals include a placeholder `POST /` operation named `getting-started`; excluding it leaves 17 paths and 21 operations under `/4/`.
Both documents set `servers[0].url` to `https://api.themoviedb.org`.
Their operation paths carry the API version prefix, `/4/` or `/3/`.
OpenAPI `3.1.0` describes the specification format, not TMDB's API version. [v4 JSON][v4-json] [v3 JSON][v3-json]

The unversioned [OpenAPI directory][v3-index] says "All OpenAPI Files for v3" and links the v3 document.
The v4 getting-started HTML's top navigation also links this unversioned directory, so that navigation alone leads to v3.
Its embedded `ssr-props` instead identifies `baseUrl: "/v4"` and the API definition `/branches/4/apis/tmdb-api.json`. [Starting page][start]

The [getting-started Markdown][start-md] contains only servers, authentication, and metadata, with no `paths`.
It explicitly says each endpoint page contains its own operation.
Use the full JSON download, not that partial snippet.
The checked directories and catalogs advertise JSON; no official YAML download was established.

Reproduce without credentials:

```sh
curl --fail --location 'https://developer.themoviedb.org/v4/openapi/tmdb-api.json' --output tmdb-v4.openapi.json
```

Repository preparation ran `bunx --no-install --package @tanstack/intent intent list`.
Intent reported no intent-enabled packages, so no local research skill was available to load.
No credentials were read, and nothing was committed or pushed.

[v4-index]: https://developer.themoviedb.org/v4/openapi
[v4-catalog]: https://developer.themoviedb.org/v4/.well-known/api-catalog
[v4-json]: https://developer.themoviedb.org/v4/openapi/tmdb-api.json
[v3-index]: https://developer.themoviedb.org/openapi
[v3-json]: https://developer.themoviedb.org/openapi/tmdb-api.json
[start]: https://developer.themoviedb.org/v4/reference/getting-started
[start-md]: https://developer.themoviedb.org/v4/reference/getting-started.md
