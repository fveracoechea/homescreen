import { Schema } from "effect";
import { defineTransformer } from "orval";

const Fields = Schema.Record(Schema.String, Schema.mutableKey(Schema.Unknown));
const decodeFields = Schema.decodeUnknownSync(Fields);
const decodeParameters = Schema.decodeUnknownSync(Schema.Array(Fields));
const decodeString = Schema.decodeUnknownSync(Schema.String);
const decodeDocument = Schema.decodeUnknownSync(
  Schema.StructWithRest(Schema.Struct({ paths: Schema.Record(Schema.String, Fields) }), [Fields]),
);

export const transformDocument = defineTransformer((spec) => {
  const document = decodeDocument(spec);
  for (const methods of Object.values(document.paths)) {
    for (const [method, raw] of Object.entries(methods)) {
      if (!["get", "post", "put", "patch", "delete"].includes(method)) continue;
      const operation = decodeFields(raw);
      if (typeof operation.operationId === "string") methods[method] = correctOperation(operation);
    }
  }
  return Object.assign(spec, document);
});

export const transformEffectDocument = defineTransformer((spec) => {
  const corrected = transformDocument(spec);
  return Object.assign(corrected, numericBounds(corrected));
});

/** Orval's Effect output emits Schema.Number for both OpenAPI numeric types. */
function numericBounds(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(numericBounds);
  if (value === null || typeof value !== "object") return value;
  const result = Object.fromEntries(
    Object.entries(decodeFields(value)).map(([key, child]) => [key, numericBounds(child)]),
  );
  if (result.type === "integer") {
    result.multipleOf ??= 1;
    result.minimum ??= Number.MIN_SAFE_INTEGER;
    result.maximum ??= Number.MAX_SAFE_INTEGER;
  }
  return result;
}

const catalogReads = new Set([
  "movie-details",
  "trending-movies",
  "movie-popular-list",
  "movie-credits",
  "movie-videos",
  "movie-watch-providers",
  "trending-all",
  "discover-movie",
  "movie-now-playing-list",
  "tv-series-on-the-air-list",
  "tv-series-videos",
  "tv-series-details",
  "tv-series-aggregate-credits",
  "tv-series-watch-providers",
]);
const nullable = new Set([
  "backdrop_path",
  "poster_path",
  "profile_path",
  "logo_path",
  "belongs_to_collection",
  "imdb_id",
  "homepage",
]);

function responseModel(value: unknown, catalog: boolean): unknown {
  if (Array.isArray(value)) return value.map((child) => responseModel(child, catalog));
  if (value === null || typeof value !== "object") return value;
  const result: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(decodeFields(value))) {
    if (!["default", "example", "examples"].includes(key))
      result[key] = responseModel(child, catalog);
  }
  if (!result.properties) return result;
  return correctProperties(result, catalog);
}

/** TMDB read examples allow fractional ratings and null artwork. */
function correctProperties(result: Record<string, unknown>, catalog: boolean) {
  const properties = decodeFields(result.properties);
  for (const [key, child] of Object.entries(properties)) {
    if (key === "vote_average") properties[key] = { type: "number" };
    else if (nullable.has(key)) properties[key] = { anyOf: [child, { type: "null" }] };
  }
  if (catalog && properties.first_air_date) properties.adult = { type: "boolean" };
  if (catalog && properties.media_type && properties.title) {
    properties.name = { type: "string" };
    properties.first_air_date = { type: "string" };
  }
  if (
    catalog &&
    Object.keys(properties).length &&
    Object.keys(properties).every((key) => /^[A-Z]{2}$/.test(key))
  ) {
    result.additionalProperties = { type: "object", properties: providerCountry(properties) };
    delete result.properties;
  } else result.properties = properties;
  return result;
}

function providerCountry(properties: Record<string, unknown>) {
  const country: Record<string, unknown> = {};
  for (const value of Object.values(properties))
    Object.assign(country, decodeFields(decodeFields(value).properties));
  for (const category of ["rent", "buy", "free", "ads"]) country[category] ??= country.flatrate;
  return country;
}

function body(properties: Record<string, unknown>) {
  return { content: { "application/json": { schema: { type: "object", properties } } } };
}

/**
 * @see https://developer.themoviedb.org/reference/movie-add-rating
 * @see https://developer.themoviedb.org/v4/reference/list-add-items
 */
export function correctOperation(operation: Record<string, unknown>) {
  const id = decodeString(operation.operationId);
  const parameters = decodeParameters(operation.parameters ?? []);
  for (const parameter of parameters) {
    if (parameter.in === "header") parameter.name = decodeString(parameter.name).toLowerCase();
    if (parameter.in === "path") {
      const schema = decodeFields(parameter.schema);
      delete schema.default;
      parameter.schema = schema;
    }
    if (id === "discover-movie" && parameter.name === "with_release_type")
      parameter.schema = { type: "string" };
  }
  operation.parameters = parameters;
  if (["movie-add-rating", "tv-series-add-rating", "tv-episode-add-rating"].includes(id))
    operation.requestBody = body({ value: { type: "number" } });
  if (id === "account-add-favorite")
    operation.requestBody = body({
      media_type: { type: "string" },
      media_id: { type: "integer" },
      favorite: { type: "boolean" },
    });
  if (id === "list-add-items" || id === "list-update-items") {
    const properties: Record<string, unknown> = {
      media_type: { type: "string" },
      media_id: { type: "integer" },
    };
    if (id === "list-update-items") {
      properties.comment = { type: "string" };
      operation.parameters = [
        {
          name: "list_id",
          in: "path",
          required: true,
          schema: { type: "integer", format: "int32" },
        },
      ];
    }
    operation.requestBody = body({
      items: { type: "array", items: { type: "object", properties } },
    });
  }
  operation.responses = responseModel(operation.responses, catalogReads.has(id));
  if (id === "tv-series-details") operation.responses = nullableSeriesFields(operation.responses);
  return operation;
}

const nullableSeries = new Set([
  "first_air_date",
  "last_air_date",
  "air_date",
  "last_episode_to_air",
  "production_code",
]);

function nullableSeriesFields(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(nullableSeriesFields);
  if (value === null || typeof value !== "object") return value;
  const result: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(decodeFields(value))) {
    const corrected = nullableSeriesFields(child);
    result[key] = nullableSeries.has(key) ? { anyOf: [corrected, { type: "null" }] } : corrected;
  }
  return result;
}
