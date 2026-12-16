import {
  sanitizeDownloadBaseName,
  triggerBlobDownload,
  type ExportCellValue,
  type ExportTableSection,
} from "./export-utils";

/**
 * Zero-dependency, deterministic PDF 1.4 landscape ledger generator for HackHub Campus.
 * Formats tabular reports cleanly using built-in Standard 14 Type 1 fonts
 * (Times-Bold, Helvetica, Helvetica-Bold, Courier) with exact xref byte offsets.
 */

export interface PdfDocumentOptions {
  title: string;
  subtitle?: string;
  generatedBy?: string;
}

const PAGE_WIDTH = 841.89; // A4 landscape width (pt)
const PAGE_HEIGHT = 595.28; // A4 landscape height (pt)
const MARGIN_X = 28;
const MARGIN_TOP = 30;
const MARGIN_BOTTOM = 34;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;

const HEADER_FONT_SIZE = 7.5;
const BODY_FONT_SIZE = 7.2;
const LINE_HEIGHT = 10;
const CELL_PAD_X = 5;
const CELL_PAD_X_DENSE = 3.5;
const CELL_PAD_X_COMPACT = 2.5;
const CELL_PAD_Y = 4.5;

const FONT_CHAR_WIDTH_RATIO = 0.52;
const SHORT_DATE_LINE_RE = /^[A-Z][a-z]{2}\s+\d{1,2},\s+\d{4}$/;

function getCellPadX(colCount: number): number {
  if (colCount >= 16) return CELL_PAD_X_COMPACT;
  if (colCount >= 14) return CELL_PAD_X_DENSE;
  return CELL_PAD_X;
}

/**
 * Sanitizes a single line into printable WinAnsi / ASCII PDF text, replacing
 * common Unicode dashes/bullets/quotes and stripping control characters.
 */
function normalizeSingleLine(rawLine: string): string {
  const replaced = rawLine
    .replaceAll("\t", " ")
    .replaceAll("\u2014", "-")
    .replaceAll("\u2013", "-")
    .replaceAll("\u00B7", " - ")
    .replaceAll("\u2022", "*")
    .replaceAll("\u2018", "'")
    .replaceAll("\u2019", "'")
    .replaceAll("\u201C", '"')
    .replaceAll("\u201D", '"')
    .replaceAll("\u2026", "...");

  let out = "";
  for (let i = 0; i < replaced.length; i++) {
    const code = replaced.charCodeAt(i);
    if (code >= 0x20 && code <= 0x7e) {
      out += replaced[i];
    } else if (code > 0x7e) {
      const folded = replaced[i].normalize("NFKD").replace(/[^\x20-\x7e]/g, "");
      out += folded || " ";
    }
  }
  return out.replace(/\s+/g, " ").trim();
}

/**
 * Sanitizes strings into printable WinAnsi / ASCII PDF text.
 * Preserves explicit newline breaks when `preserveNewlines` is true.
 */
export function normalizePdfText(
  value: ExportCellValue,
  preserveNewlines = false,
): string {
  if (value === null || value === undefined) return "";
  const unified = String(value).replaceAll("\r\n", "\n").replaceAll("\r", "\n");
  if (!preserveNewlines) {
    return normalizeSingleLine(unified.replaceAll("\n", " "));
  }
  return unified
    .split("\n")
    .map((line) => normalizeSingleLine(line))
    .filter((line, idx, arr) => line.length > 0 || arr.length === 1 || idx === 0)
    .join("\n");
}

function escapePdfLiteral(input: string): string {
  return normalizePdfText(input, false)
    .replaceAll("\\", "\\\\")
    .replaceAll("(", "\\(")
    .replaceAll(")", "\\)");
}

function fmt(n: number): string {
  return n.toFixed(2);
}

function wrapSingleParagraph(
  paragraph: string,
  maxChars: number,
  remainingSlots: number,
): string[] {
  if (remainingSlots <= 0) return [];
  if (!paragraph) return [""];
  if (paragraph.length <= maxChars) return [paragraph];

  const words = paragraph.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if (!current) {
      if (word.length <= maxChars) {
        current = word;
      } else {
        let rest = word;
        while (rest.length > maxChars && lines.length < remainingSlots - 1) {
          lines.push(rest.slice(0, maxChars));
          rest = rest.slice(maxChars);
        }
        current = rest;
      }
    } else if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      if (lines.length >= remainingSlots) {
        break;
      }
      if (word.length <= maxChars) {
        current = word;
      } else {
        let rest = word;
        while (rest.length > maxChars && lines.length < remainingSlots - 1) {
          lines.push(rest.slice(0, maxChars));
          rest = rest.slice(maxChars);
        }
        current = rest;
      }
    }

    if (lines.length >= remainingSlots) {
      break;
    }
  }

  if (current && lines.length < remainingSlots) {
    lines.push(current);
  }

  return lines.length > 0 ? lines : [""];
}

function wrapTextToWidth(
  text: string,
  maxWidthPt: number,
  fontSizePt: number,
  maxLines = 12,
): string[] {
  const normalized = normalizePdfText(text, true);
  if (!normalized) return [""];

  const usableWidth = Math.max(12, maxWidthPt);
  const maxChars = Math.max(
    4,
    Math.floor(usableWidth / (fontSizePt * FONT_CHAR_WIDTH_RATIO)),
  );

  const paragraphs = normalized.split("\n");
  const lines: string[] = [];

  for (const paragraph of paragraphs) {
    if (lines.length >= maxLines) break;
    const wrapped = wrapSingleParagraph(
      paragraph,
      maxChars,
      maxLines - lines.length,
    );
    lines.push(...wrapped);
  }

  if (lines.length === maxLines && paragraphs.join(" ").length > lines.join(" ").length) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] =
      last.length > 3 ? `${last.slice(0, Math.max(1, maxChars - 3))}...` : last;
  }

  return lines.length > 0 ? lines : [""];
}

function computeColumnWidths(section: ExportTableSection): number[] {
  const colCount = Math.max(section.headers.length, 1);
  const padPerCol = getCellPadX(colCount) * 2;
  const availableTextWidth = Math.max(
    colCount * 14,
    CONTENT_WIDTH - colCount * padPerCol,
  );
  const charPt = BODY_FONT_SIZE * FONT_CHAR_WIDTH_RATIO;

  const desiredChars = new Array<number>(colCount).fill(8);
  const minChars = new Array<number>(colCount).fill(4);

  for (let c = 0; c < colCount; c++) {
    const headerText = normalizePdfText(section.headers[c] ?? "");
    const headerLen = headerText.length;
    const headerLongestWord = headerText
      .split(/\s+/)
      .reduce((acc, word) => Math.max(acc, word.length), 0);

    let maxCellLen = headerLen;
    let longestShortToken = headerLongestWord;
    const sampleLimit = Math.min(section.rows.length, 50);

    for (let r = 0; r < sampleLimit; r++) {
      const cellText = normalizePdfText(section.rows[r]?.[c], true);
      for (const line of cellText.split("\n")) {
        if (line.length > maxCellLen) maxCellLen = line.length;
        // Keep short formatted dates ("Dec 20, 2026") on a single line.
        if (SHORT_DATE_LINE_RE.test(line) && line.length <= 13) {
          longestShortToken = Math.max(longestShortToken, line.length);
        }
        for (const token of line.split(/\s+/)) {
          // Reserve unbreakable floor for short tokens (statuses, modes, reg nos, IDs)
          // while letting emails/long URLs wrap naturally.
          if (token.length <= 13 && token.length > longestShortToken) {
            longestShortToken = token.length;
          }
        }
      }
    }

    desiredChars[c] = Math.max(4, Math.min(46, Math.max(headerLen + 1, maxCellLen)));
    minChars[c] = Math.max(4, Math.min(13, longestShortToken + 1));
  }

  const desiredWidths = desiredChars.map((chars) => chars * charPt);
  const minWidths = minChars.map((chars) => chars * charPt);
  const totalMinWidth = minWidths.reduce((acc, w) => acc + w, 0);

  if (totalMinWidth >= availableTextWidth) {
    const scale = availableTextWidth / (totalMinWidth || 1);
    return minWidths.map((w) => w * scale + padPerCol);
  }

  const extraBudget = availableTextWidth - totalMinWidth;
  const flexNeeds = desiredWidths.map((d, i) => Math.max(0, d - minWidths[i]));
  const totalFlexNeed = flexNeeds.reduce((acc, f) => acc + f, 0);

  return minWidths.map((minW, i) => {
    const flexShare =
      totalFlexNeed > 0
        ? (flexNeeds[i] / totalFlexNeed) * extraBudget
        : extraBudget / colCount;
    return minW + flexShare + padPerCol;
  });
}

interface PdfPageBuilder {
  commands: string[];
  y: number;
}

function createPage(): PdfPageBuilder {
  return {
    commands: [],
    y: PAGE_HEIGHT - MARGIN_TOP,
  };
}

function drawDocumentBanner(
  page: PdfPageBuilder,
  options: PdfDocumentOptions,
  generatedLabel: string,
): void {
  const bannerHeight = options.subtitle ? 48 : 34;
  const bottomY = page.y - bannerHeight;

  // Ivory archival card stock background with espresso rule & oxblood top bar
  page.commands.push(
    `0.984 0.973 0.945 rg ${fmt(MARGIN_X)} ${fmt(bottomY)} ${fmt(CONTENT_WIDTH)} ${fmt(bannerHeight)} re f`,
    `0.545 0.227 0.169 rg ${fmt(MARGIN_X)} ${fmt(page.y - 3)} ${fmt(CONTENT_WIDTH)} 3 re f`,
    `0.137 0.122 0.125 RG 0.8 w ${fmt(MARGIN_X)} ${fmt(bottomY)} ${fmt(CONTENT_WIDTH)} ${fmt(bannerHeight)} re S`,
  );

  // Institutional stamp + title
  page.commands.push(
    `BT /F4 7.5 Tf 0.545 0.227 0.169 rg ${fmt(MARGIN_X + 10)} ${fmt(page.y - 14)} Td (HACKHUB CAMPUS - ARCHIVAL LEDGER EXPORT) Tj ET`,
    `BT /F1 7.5 Tf 0.369 0.333 0.294 rg ${fmt(PAGE_WIDTH - MARGIN_X - 180)} ${fmt(page.y - 14)} Td (${escapePdfLiteral(`Generated: ${generatedLabel}`)}) Tj ET`,
    `BT /F3 14 Tf 0.137 0.122 0.125 rg ${fmt(MARGIN_X + 10)} ${fmt(page.y - 30)} Td (${escapePdfLiteral(options.title)}) Tj ET`,
  );

  if (options.subtitle) {
    page.commands.push(
      `BT /F1 8.5 Tf 0.369 0.333 0.294 rg ${fmt(MARGIN_X + 10)} ${fmt(page.y - 42)} Td (${escapePdfLiteral(options.subtitle)}) Tj ET`,
    );
  }

  page.y = bottomY - 14;
}

function drawSectionHeading(
  page: PdfPageBuilder,
  title: string,
  rowCount: number,
): void {
  const headingText = `${title} (${rowCount} ${rowCount === 1 ? "entry" : "entries"})`;
  page.commands.push(
    `BT /F2 10 Tf 0.545 0.227 0.169 rg ${fmt(MARGIN_X)} ${fmt(page.y - 10)} Td (${escapePdfLiteral(headingText)}) Tj ET`,
  );
  page.y -= 16;
}

function drawTableRow(
  page: PdfPageBuilder,
  cells: ReadonlyArray<string>,
  colWidths: readonly number[],
  options: { isHeader?: boolean; isZebra?: boolean },
): number {
  const fontName = options.isHeader ? "/F2" : "/F1";
  const fontSize = options.isHeader ? HEADER_FONT_SIZE : BODY_FONT_SIZE;
  const maxLines = options.isHeader ? 3 : 12;
  const cellPadX = getCellPadX(colWidths.length);

  const wrappedPerCol = colWidths.map((w, idx) =>
    wrapTextToWidth(cells[idx] ?? "", w - cellPadX * 2, fontSize, maxLines),
  );
  const lineCount = Math.max(1, ...wrappedPerCol.map((lines) => lines.length));
  const rowHeight = lineCount * LINE_HEIGHT + CELL_PAD_Y * 2;
  const rowBottomY = page.y - rowHeight;

  if (options.isHeader) {
    page.commands.push(
      `0.918 0.882 0.808 rg ${fmt(MARGIN_X)} ${fmt(rowBottomY)} ${fmt(CONTENT_WIDTH)} ${fmt(rowHeight)} re f`,
    );
  } else if (options.isZebra) {
    page.commands.push(
      `0.973 0.953 0.910 rg ${fmt(MARGIN_X)} ${fmt(rowBottomY)} ${fmt(CONTENT_WIDTH)} ${fmt(rowHeight)} re f`,
    );
  } else {
    page.commands.push(
      `0.984 0.973 0.945 rg ${fmt(MARGIN_X)} ${fmt(rowBottomY)} ${fmt(CONTENT_WIDTH)} ${fmt(rowHeight)} re f`,
    );
  }

  // Row outline & column vertical dividers
  page.commands.push(
    `0.851 0.808 0.729 RG 0.5 w ${fmt(MARGIN_X)} ${fmt(rowBottomY)} ${fmt(CONTENT_WIDTH)} ${fmt(rowHeight)} re S`,
  );
  if (options.isHeader) {
    page.commands.push(
      `0.137 0.122 0.125 RG 0.9 w ${fmt(MARGIN_X)} ${fmt(rowBottomY)} m ${fmt(MARGIN_X + CONTENT_WIDTH)} ${fmt(rowBottomY)} l S`,
    );
  }

  let cursorX = MARGIN_X;
  for (let c = 0; c < colWidths.length; c++) {
    const colW = colWidths[c];
    if (c > 0) {
      page.commands.push(
        `0.851 0.808 0.729 RG 0.45 w ${fmt(cursorX)} ${fmt(rowBottomY)} m ${fmt(cursorX)} ${fmt(page.y)} l S`,
      );
    }

    const lines = wrappedPerCol[c];
    const colorCmd = options.isHeader
      ? "0.137 0.122 0.125 rg"
      : "0.212 0.184 0.169 rg";

    for (let l = 0; l < lines.length; l++) {
      const textY = page.y - CELL_PAD_Y - fontSize - l * LINE_HEIGHT + 1;
      page.commands.push(
        `BT ${fontName} ${fmt(fontSize)} Tf ${colorCmd} ${fmt(cursorX + cellPadX)} ${fmt(textY)} Td (${escapePdfLiteral(lines[l])}) Tj ET`,
      );
    }
    cursorX += colW;
  }

  page.y = rowBottomY;
  return rowHeight;
}

function estimateRowHeight(
  cells: ReadonlyArray<string>,
  colWidths: readonly number[],
  isHeader = false,
): number {
  const fontSize = isHeader ? HEADER_FONT_SIZE : BODY_FONT_SIZE;
  const maxLines = isHeader ? 3 : 12;
  const cellPadX = getCellPadX(colWidths.length);
  let maxRowLines = 1;
  for (let c = 0; c < colWidths.length; c++) {
    const lines = wrapTextToWidth(
      cells[c] ?? "",
      colWidths[c] - cellPadX * 2,
      fontSize,
      maxLines,
    );
    if (lines.length > maxRowLines) maxRowLines = lines.length;
  }
  return maxRowLines * LINE_HEIGHT + CELL_PAD_Y * 2;
}

function appendPageFooter(
  page: PdfPageBuilder,
  pageNumber: number,
  totalPages: number,
  generatedBy?: string,
): void {
  const footerLineY = MARGIN_BOTTOM - 8;
  const leftLabel = generatedBy
    ? `HackHub Campus · ${generatedBy}`
    : "HackHub Campus Official Record";
  const rightLabel = `Page ${pageNumber} of ${totalPages}`;

  page.commands.push(
    `0.851 0.808 0.729 RG 0.6 w ${fmt(MARGIN_X)} ${fmt(footerLineY + 10)} m ${fmt(MARGIN_X + CONTENT_WIDTH)} ${fmt(footerLineY + 10)} l S`,
    `BT /F1 7.5 Tf 0.369 0.333 0.294 rg ${fmt(MARGIN_X)} ${fmt(footerLineY)} Td (${escapePdfLiteral(leftLabel)}) Tj ET`,
    `BT /F4 7.5 Tf 0.369 0.333 0.294 rg ${fmt(PAGE_WIDTH - MARGIN_X - 72)} ${fmt(footerLineY)} Td (${escapePdfLiteral(rightLabel)}) Tj ET`,
  );
}

/**
 * Generates deterministic PDF 1.4 bytes for tabular HackHub exports.
 */
export function buildPdfDocumentBytes(
  sections: readonly ExportTableSection[],
  options: PdfDocumentOptions,
): Uint8Array {
  const safeSections =
    sections.length > 0
      ? sections
      : [{ name: "Records", headers: ["Notice"], rows: [["No matching records"]] }];

  const generatedLabel = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";
  const pages: PdfPageBuilder[] = [];
  let currentPage = createPage();
  drawDocumentBanner(currentPage, options, generatedLabel);
  pages.push(currentPage);

  for (let sIdx = 0; sIdx < safeSections.length; sIdx++) {
    const section = safeSections[sIdx];
    const colWidths = computeColumnWidths(section);
    const headerCells = section.headers.map((h) => normalizePdfText(h));
    const headerHeight = estimateRowHeight(headerCells, colWidths, true);

    if (sIdx > 0) {
      currentPage.y -= 14;
    }

    if (currentPage.y - 24 - headerHeight < MARGIN_BOTTOM + 20) {
      currentPage = createPage();
      pages.push(currentPage);
    }

    drawSectionHeading(currentPage, section.name, section.rows.length);
    drawTableRow(currentPage, headerCells, colWidths, { isHeader: true });

    if (section.rows.length === 0) {
      const emptyCells = colWidths.map((_w, i) =>
        i === 0 ? "No records matched the selected filters." : "",
      );
      drawTableRow(currentPage, emptyCells, colWidths, { isZebra: false });
      continue;
    }

    for (let rIdx = 0; rIdx < section.rows.length; rIdx++) {
      const rowCells = colWidths.map((_w, c) =>
        normalizePdfText(section.rows[rIdx]?.[c], true),
      );
      const neededHeight = estimateRowHeight(rowCells, colWidths, false);

      if (currentPage.y - neededHeight < MARGIN_BOTTOM + 12) {
        currentPage = createPage();
        pages.push(currentPage);
        drawSectionHeading(
          currentPage,
          `${section.name} (continued)`,
          section.rows.length,
        );
        drawTableRow(currentPage, headerCells, colWidths, { isHeader: true });
      }

      drawTableRow(currentPage, rowCells, colWidths, {
        isZebra: rIdx % 2 === 1,
      });
    }
  }

  for (let p = 0; p < pages.length; p++) {
    appendPageFooter(pages[p], p + 1, pages.length, options.generatedBy);
  }

  // Build PDF object table:
  // 1: Catalog
  // 2: Pages
  // 3..6: Fonts (/F1 Helvetica, /F2 Helvetica-Bold, /F3 Times-Bold, /F4 Courier)
  // 7..: Page objects & Content streams (2 objects per page)
  const objects: string[] = [];
  const fontHelvId = 3;
  const fontHelvBoldId = 4;
  const fontTimesBoldId = 5;
  const fontCourierId = 6;

  const pageIds: number[] = [];
  const firstPageObjId = 7;

  for (let p = 0; p < pages.length; p++) {
    pageIds.push(firstPageObjId + p * 2);
  }

  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  objects.push(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`,
  );
  objects.push(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  );
  objects.push(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  );
  objects.push(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>",
  );
  objects.push(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>",
  );

  for (let p = 0; p < pages.length; p++) {
    const contentId = firstPageObjId + p * 2 + 1;
    const streamBody = pages[p].commands.join("\n");
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${fmt(PAGE_WIDTH)} ${fmt(PAGE_HEIGHT)}] /Resources << /Font << /F1 ${fontHelvId} 0 R /F2 ${fontHelvBoldId} 0 R /F3 ${fontTimesBoldId} 0 R /F4 ${fontCourierId} 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    objects.push(
      `<< /Length ${streamBody.length} >>\nstream\n${streamBody}\nendstream`,
    );
  }

  const parts: string[] = ["%PDF-1.4\n"];
  const offsets: number[] = [0];
  let byteCursor = parts[0].length;

  for (let i = 0; i < objects.length; i++) {
    offsets.push(byteCursor);
    const chunk = `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
    parts.push(chunk);
    byteCursor += chunk.length;
  }

  const xrefStart = byteCursor;
  const xrefLines = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`];
  for (let i = 1; i < offsets.length; i++) {
    xrefLines.push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  const fullPdf = `${parts.join("")}${xrefLines.join("")}${trailer}`;
  const out = new Uint8Array(fullPdf.length);
  for (let i = 0; i < fullPdf.length; i++) {
    out[i] = fullPdf.charCodeAt(i) & 0xff;
  }
  return out;
}

/**
 * Generates and downloads a formatted `.pdf` document in the browser.
 */
export function downloadPdfDocument(
  filenameBase: string,
  sections: readonly ExportTableSection[],
  options: PdfDocumentOptions,
): void {
  const bytes = buildPdfDocumentBytes(sections, options);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: "application/pdf" });
  const finalName = `${sanitizeDownloadBaseName(filenameBase, "hackhub-export")}.pdf`;
  triggerBlobDownload(blob, finalName);
}
