import * as zod from "zod";

/**
 * Get an up to date list of the officially supported movie certifications on TMDB.
 * @summary Movie Certifications
 */
export const V3CertificationMovieListResponse = zod.object({
  certifications: zod
    .object({
      AU: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      BG: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      BR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      CA: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      "CA-QC": zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      DE: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      DK: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      ES: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      FI: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      FR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      GB: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      HU: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      IN: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      IT: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      LT: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      MY: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      NL: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      NO: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      NZ: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      PH: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      PT: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      RU: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      SE: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      US: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      KR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      SK: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      TH: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      MX: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      ID: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      TR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      AR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      GR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      TW: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      ZA: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      SG: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      IE: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      PR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      JP: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      VI: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      CH: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      IL: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      HK: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      MO: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      LV: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      LU: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
    })
    .optional(),
});

// Generated by packages/tooling/src/media-api/generate.ts.
export const v3CertificationMovieList = {
  "@get/3/certification/movie/list": { output: V3CertificationMovieListResponse },
};
