import * as zod from "zod";

/**
 * Get the list of streaming providers we have for a movie.
 * @summary Watch Providers
 */
export const V3MovieWatchProvidersParams = zod.strictObject({
  movie_id: zod.int(),
});

export const V3MovieWatchProvidersResponse = zod.object({
  id: zod.int().optional(),
  results: zod
    .object({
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
      AL: zod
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
      AR: zod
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
      AT: zod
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
      BG: zod
        .object({
          link: zod.string().optional(),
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
      BH: zod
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
      CA: zod
        .object({
          link: zod.string().optional(),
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
      CH: zod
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
      CL: zod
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
      CO: zod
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
      CV: zod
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
      DK: zod
        .object({
          link: zod.string().optional(),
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
      EE: zod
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
      EG: zod
        .object({
          link: zod.string().optional(),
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
      ES: zod
        .object({
          link: zod.string().optional(),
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
          ads: zod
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
      FJ: zod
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
      FR: zod
        .object({
          link: zod.string().optional(),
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
      GF: zod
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
      GI: zod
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
      GR: zod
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
          ads: zod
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
      IL: zod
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
      IS: zod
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
      KR: zod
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
      KW: zod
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
      LI: zod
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
      LT: zod
        .object({
          link: zod.string().optional(),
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
      LV: zod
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
      MD: zod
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
      MT: zod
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
      MU: zod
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
      NZ: zod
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
      OM: zod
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
      PK: zod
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
      PS: zod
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
      RU: zod
        .object({
          link: zod.string().optional(),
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
      SK: zod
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
      SM: zod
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
      UG: zod
        .object({
          link: zod.string().optional(),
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
      US: zod
        .object({
          link: zod.string().optional(),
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
      YE: zod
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
    })
    .optional(),
});

// Generated by packages/tooling/src/media-api/generate.ts.
export const v3MovieWatchProviders = {
  "@get/3/movie/:movie_id/watch/providers": {
    output: V3MovieWatchProvidersResponse,
    params: V3MovieWatchProvidersParams,
  },
};
