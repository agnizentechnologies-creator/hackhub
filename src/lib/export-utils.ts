/**
 * Shared types and filename/download helpers for Excel (.xlsx) and PDF (.pdf) exports.
 */

export type ExportFormat = "xlsx" | "pdf" | "both";

export type ExportCellValue = string | number | boolean | null | undefined;

export interface ExportTableSection {
  name: string;
  headers: readonly string[];
  rows: ReadonlyArray<ReadonlyArray<ExportCellValue>>;
}

/**
 * Normalizes a user-provided filename base to safe cross-platform characters
 * without extensions or path traversal characters.
 */
export function sanitizeDownloadBaseName(
  raw: string,
  fallback = "hackhub-export",
): string {
  const cleaned = raw
    .trim()
    .replace(/\.(xlsx|pdf)$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || fallback;
}

/**
 * Triggers a safe in-browser Blob file download with delayed object-URL cleanup.
 */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.style.display = "none";
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
