import { downloadExcelWorkbook } from "./excel-export";
import {
  sanitizeDownloadBaseName,
  type ExportFormat,
  type ExportTableSection,
} from "./export-utils";
import { downloadPdfDocument, type PdfDocumentOptions } from "./pdf-export";

export interface TabularExportRequest {
  filenameBase: string;
  fallbackBaseName: string;
  format: ExportFormat;
  sections: readonly ExportTableSection[];
  pdfOptions: PdfDocumentOptions;
}

export interface TabularExportResult {
  format: ExportFormat;
  filenames: string[];
  filesLabel: string;
}

/**
 * Exports structured report tables to Excel (.xlsx), PDF (.pdf), or both formats
 * using shared filename normalization.
 */
export function exportTabularReport({
  filenameBase,
  fallbackBaseName,
  format,
  sections,
  pdfOptions,
}: TabularExportRequest): TabularExportResult {
  const safeBase = sanitizeDownloadBaseName(filenameBase, fallbackBaseName);
  const filenames: string[] = [];

  if (format === "xlsx" || format === "both") {
    downloadExcelWorkbook(safeBase, sections);
    filenames.push(`${safeBase}.xlsx`);
  }

  if (format === "pdf" || format === "both") {
    downloadPdfDocument(safeBase, sections, pdfOptions);
    filenames.push(`${safeBase}.pdf`);
  }

  return {
    format,
    filenames,
    filesLabel: filenames.join(" & "),
  };
}

export function getExportSubmitLabel(format: ExportFormat): string {
  if (format === "both") return "Download Excel & PDF";
  if (format === "pdf") return "Download PDF (.pdf)";
  return "Download Excel (.xlsx)";
}

export function getFilenameHelperText(format: ExportFormat): string {
  if (format === "both") {
    return "Saved as .xlsx and .pdf files automatically.";
  }
  return format === "pdf"
    ? "Saved automatically with .pdf extension."
    : "Saved automatically with .xlsx extension.";
}
