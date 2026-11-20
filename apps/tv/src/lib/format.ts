import { z } from "zod";

const calendarDate = z.iso.date();
const languageCode = z.string().regex(/^[a-z]{2,3}$/);

export function formatDate(value: string | null | undefined, locale?: string) {
  const parsed = calendarDate.safeParse(value);
  if (!parsed.success) return "Not listed";
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${parsed.data}T00:00:00Z`));
}

export function formatUsd(value: number | null | undefined, locale?: string) {
  if (!value || !Number.isFinite(value) || value < 0) return "Not listed";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatLanguage(value: string | null | undefined, locale?: string) {
  const parsed = languageCode.safeParse(value);
  if (!parsed.success) return "Not listed";
  return (
    new Intl.DisplayNames(locale ? [locale] : [], {
      type: "language",
      fallback: "none",
    }).of(parsed.data) ?? "Not listed"
  );
}
