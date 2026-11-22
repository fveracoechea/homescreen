function calendarDate(value: string | null | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return;
  return date;
}

export function formatDate(value: string | null | undefined, locale?: string) {
  const date = calendarDate(value);
  if (!date) return "Not listed";
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatReleaseDate(value: string | null | undefined, status: string) {
  const date = calendarDate(value);
  const month = date
    ? new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "long",
        timeZone: "UTC",
      }).format(date)
    : "Not listed";
  return status && status !== "Not listed" ? `${month}, ${status}` : month;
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
