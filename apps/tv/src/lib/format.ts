export function formatDate(value: string | null | undefined, locale?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Not listed";
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value)
    return "Not listed";
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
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
  if (!value || !/^[a-z]{2,3}$/.test(value)) return "Not listed";
  return (
    new Intl.DisplayNames(locale ? [locale] : [], {
      type: "language",
      fallback: "none",
    }).of(value) ?? "Not listed"
  );
}
