/*
  HackHub Campus — Shared UI formatting and class utilities.
*/

export function cn(...classes: Array<string | undefined | null | boolean | object>): string {
  return classes
    .map((cls) => {
      if (cls === undefined || cls === null || cls === false) return "";
      if (typeof cls === "object") {
        return Object.entries(cls)
          .map(([key, value]) => (value ? key : ""))
          .join(" ");
      }
      return String(cls);
    })
    .filter(Boolean)
    .join(" ");
}

export function getInitials(name?: string | null, fallback?: string | null): string {
  const source = name?.trim() || fallback?.trim() || "";
  if (!source) return "HC";
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

/**
 * Formats ISO date strings (`YYYY-MM-DD` or ISO timestamps) safely without UTC day-shift.
 */
export function formatShortDate(value: string): string {
  if (!value) return value;
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]) - 1;
    const day = Number(dateOnlyMatch[3]);
    const utcDate = new Date(Date.UTC(year, month, day));
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }).format(utcDate);
  }

  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(timestamp);
}

/**
 * Validates and normalizes an external HTTP/HTTPS URL.
 * Rejects empty values, malformed URLs, and unsafe schemes (e.g. javascript:, data:, file:).
 */
export function sanitizeExternalUrl(value?: string | null): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (!parsed.hostname) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}
