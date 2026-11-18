import * as zod from "zod";

/**
 * Get the list of streaming providers we have for a TV season.
 * @summary Watch Providers
 */
export const V3TvSeasonWatchProvidersParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
});

export const v3TvSeasonWatchProvidersQueryLanguageDefault = `en-US`;

export const V3TvSeasonWatchProvidersQueryParams = zod.strictObject({
  language: zod.string().default(v3TvSeasonWatchProvidersQueryLanguageDefault),
});

export const V3TvSeasonWatchProvidersResponse = zod.object({
  id: zod.int().optional(),
  results: zod
    .object({
      AD: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      AE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      AG: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      AR: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      AT: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      AU: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BA: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BB: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BE: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BG: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BH: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BO: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BR: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BS: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BZ: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CA: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CH: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CI: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CL: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CM: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CO: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CR: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CZ: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      DE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      DK: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      DO: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      EC: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      EG: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ES: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      FI: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      FR: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      GB: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      GG: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      GQ: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      GT: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      GY: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      HK: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      HN: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      HR: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      HU: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ID: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      IE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      IN: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      IQ: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      IT: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      JM: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      JO: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      JP: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          rent: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      KE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      LB: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      LC: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MC: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MD: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ME: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MG: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MK: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ML: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MU: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MX: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MY: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MZ: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      NE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      NG: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      NI: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      NL: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      NO: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      NZ: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      OM: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PA: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PH: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PL: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PT: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PY: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      QA: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      RO: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      RS: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      RU: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SA: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SC: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SE: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SG: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SI: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SK: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SN: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SV: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      TC: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      TD: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      TH: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      TR: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      TT: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      TW: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      US: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      UY: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      VE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ZA: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ZM: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ZW: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.string().optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
    })
    .optional(),
});

// Generated by packages/tooling/src/media-api/generate.ts.
export const v3TvSeasonWatchProviders = {
  "@get/3/tv/:series_id/season/:season_number/watch/providers": {
    output: V3TvSeasonWatchProvidersResponse,
    params: V3TvSeasonWatchProvidersParams,
    query: V3TvSeasonWatchProvidersQueryParams,
  },
};
