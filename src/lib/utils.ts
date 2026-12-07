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

function isDisallowedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || !host.includes(".")) {
    return true;
  }
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }
  if (
    host === "::1" ||
    host === "::" ||
    host.startsWith("fe80:") ||
    host.startsWith("fc") ||
    host.startsWith("fd")
  ) {
    return true;
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }
  return false;
}

function hasUnsafeUrlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * Validates and normalizes an external HTTP/HTTPS URL.
 * Rejects empty values, malformed URLs, embedded credentials, loopback/private IPs,
 * and unsafe schemes (e.g. javascript:, data:, file:).
 */
export function sanitizeExternalUrl(value?: string | null): string | null {
  const trimmed = value?.trim();
  if (!trimmed || trimmed.length > 1024) return null;
  if (hasUnsafeUrlChars(trimmed)) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }
    if (!parsed.hostname || isDisallowedHostname(parsed.hostname)) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}
