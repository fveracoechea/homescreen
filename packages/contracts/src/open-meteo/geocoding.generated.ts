import * as zod from "zod";

/**
 * @summary Search for locations
 */
export const searchLocationsQueryCountDefault = 10;
export const searchLocationsQueryCountMax = 100;

export const searchLocationsQueryLanguageDefault = `en`;
export const searchLocationsQueryFormatDefault = `json`;

export const SearchLocationsQueryParams = zod.strictObject({
  name: zod
    .string()
    .describe(
      "Location name or postal code, optionally followed by a comma and a country or first-level administrative area. Zero or one character yields no matches, two require an exact match, and three or more use prefix matching. See the [matching rules](https://open-meteo.com/en/docs/geocoding-api#location-search).",
    ),
  count: zod
    .int()
    .min(1)
    .max(searchLocationsQueryCountMax)
    .default(searchLocationsQueryCountDefault)
    .describe("Maximum number of locations to return after filtering."),
  countryCode: zod
    .string()
    .optional()
    .describe(
      "Filter by ISO 3166-1 alpha-2 country code. Can be combined with a qualifier in name.",
    ),
  language: zod
    .string()
    .default(searchLocationsQueryLanguageDefault)
    .describe(
      "Lowercase language code for localized names. An unrecognized code uses English. If a translation is unavailable, the API returns the canonical GeoNames name.",
    ),
  format: zod
    .enum(["json", "protobuf"])
    .default(searchLocationsQueryFormatDefault)
    .describe(
      "Format of the successful response. Use the [protobuf definition](https://github.com/open-meteo/geocoding-api/blob/main/Sources/App/ProtoResources/api.proto) to decode protobuf responses.",
    ),
});

export const searchLocationsResponseResultsItemPopulationMin = 0;
export const searchLocationsResponseResultsItemPopulationMax = 4294967295;

export const SearchLocationsResponse = zod.object({
  results: zod
    .array(
      zod
        .object({
          id: zod.int().optional().describe("GeoNames ID for this location."),
          name: zod.string().optional(),
          latitude: zod.number().optional().describe("WGS 84 latitude in degrees."),
          longitude: zod.number().optional().describe("WGS 84 longitude in degrees."),
          elevation: zod.number().optional().describe("Elevation in metres above sea level."),
          feature_code: zod
            .string()
            .optional()
            .describe("GeoNames feature code for the location type."),
          country_code: zod.string().optional().describe("ISO 3166-1 alpha-2 country code."),
          country_id: zod.int().optional().describe("GeoNames ID for the country."),
          country: zod.string().optional(),
          admin1_id: zod
            .int()
            .optional()
            .describe("GeoNames ID for the first-level administrative area."),
          admin2_id: zod
            .int()
            .optional()
            .describe("GeoNames ID for the second-level administrative area."),
          admin3_id: zod
            .int()
            .optional()
            .describe("GeoNames ID for the third-level administrative area."),
          admin4_id: zod
            .int()
            .optional()
            .describe("GeoNames ID for the fourth-level administrative area."),
          admin1: zod.string().optional(),
          admin2: zod.string().optional(),
          admin3: zod.string().optional(),
          admin4: zod.string().optional(),
          timezone: zod.string().optional().describe("IANA time zone identifier."),
          population: zod
            .int()
            .min(searchLocationsResponseResultsItemPopulationMin)
            .max(searchLocationsResponseResultsItemPopulationMax)
            .optional()
            .describe("Number of inhabitants."),
          postcodes: zod
            .array(zod.string())
            .optional()
            .describe("Postal codes associated with the location."),
        })
        .describe(
          "A GeoNames location with localized location, country, and administrative area names where available. Fields with protobuf default values are omitted in JSON.",
        ),
    )
    .optional(),
  generationtime_ms: zod.number().optional().describe("Processing time in milliseconds."),
});

/**
 * @summary Look up a location by GeoNames ID
 */
export const getLocationQueryLanguageDefault = `en`;
export const getLocationQueryFormatDefault = `json`;

export const GetLocationQueryParams = zod.strictObject({
  id: zod.int().describe("GeoNames ID of the location to look up. An unknown ID returns HTTP 400."),
  language: zod
    .string()
    .default(getLocationQueryLanguageDefault)
    .describe(
      "Lowercase language code for localized names. An unrecognized code uses English. If a translation is unavailable, the API returns the canonical GeoNames name.",
    ),
  format: zod
    .enum(["json", "protobuf"])
    .default(getLocationQueryFormatDefault)
    .describe(
      "Format of the successful response. Use the [protobuf definition](https://github.com/open-meteo/geocoding-api/blob/main/Sources/App/ProtoResources/api.proto) to decode protobuf responses.",
    ),
});

export const getLocationResponsePopulationMin = 0;
export const getLocationResponsePopulationMax = 4294967295;

export const GetLocationResponse = zod
  .object({
    id: zod.int().optional().describe("GeoNames ID for this location."),
    name: zod.string().optional(),
    latitude: zod.number().optional().describe("WGS 84 latitude in degrees."),
    longitude: zod.number().optional().describe("WGS 84 longitude in degrees."),
    elevation: zod.number().optional().describe("Elevation in metres above sea level."),
    feature_code: zod.string().optional().describe("GeoNames feature code for the location type."),
    country_code: zod.string().optional().describe("ISO 3166-1 alpha-2 country code."),
    country_id: zod.int().optional().describe("GeoNames ID for the country."),
    country: zod.string().optional(),
    admin1_id: zod
      .int()
      .optional()
      .describe("GeoNames ID for the first-level administrative area."),
    admin2_id: zod
      .int()
      .optional()
      .describe("GeoNames ID for the second-level administrative area."),
    admin3_id: zod
      .int()
      .optional()
      .describe("GeoNames ID for the third-level administrative area."),
    admin4_id: zod
      .int()
      .optional()
      .describe("GeoNames ID for the fourth-level administrative area."),
    admin1: zod.string().optional(),
    admin2: zod.string().optional(),
    admin3: zod.string().optional(),
    admin4: zod.string().optional(),
    timezone: zod.string().optional().describe("IANA time zone identifier."),
    population: zod
      .int()
      .min(getLocationResponsePopulationMin)
      .max(getLocationResponsePopulationMax)
      .optional()
      .describe("Number of inhabitants."),
    postcodes: zod
      .array(zod.string())
      .optional()
      .describe("Postal codes associated with the location."),
  })
  .describe(
    "A GeoNames location with localized location, country, and administrative area names where available. Fields with protobuf default values are omitted in JSON.",
  );
