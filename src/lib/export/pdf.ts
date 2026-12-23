import type { jsPDF } from "jspdf";
import { formatDate } from "../dates";
import { sumCents } from "../expenses";
import { formatCents } from "../money";
import { CATEGORIES } from "../types";
import type { ExportReport } from "./types";

// The fonts built into PDF readers only cover the Windows-1252 characters.
const UNSUPPORTED = /[^\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/gu;
// Joiners and variation selectors are invisible, so drop them instead of printing "?".
const normalize = (text: string) => text.normalize("NFC").replace(/[\u200d\ufe0f]/g, "");

export const toPdfText = (text: string) => normalize(text).replace(UNSUPPORTED, "?");
export const hasUnsupportedPdfText = (text: string) => normalize(text).search(UNSUPPORTED) !== -1;

// Points, on US Letter paper (612 x 792).
const LEFT = 48;
const RIGHT = 564;
const TOP = 56;
const BOTTOM = 736;
const LINE = 12;
const COLUMN = { date: LEFT, description: 136, category: 384, amount: RIGHT };
const DESCRIPTION_WIDTH = COLUMN.category - COLUMN.description - 16;

const INK = "#17201d";
const MUTED = "#5c6663";
const BRAND = "#0f5c4a";
const RULE = "#e1e5e4";

export async function renderPdf(report: ExportReport): Promise<ArrayBuffer> {
  // Loaded on demand so the library costs nothing until someone exports a PDF.
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "letter", compress: true });
  doc.setProperties({ title: "Expense report" });

  let y = drawHeading(doc, report);
  y = drawCategoryTotals(doc, report, y);
  y = drawTableHeader(doc, y + 20);

  const newPage = () => {
    doc.addPage();
    y = drawTableHeader(doc, TOP);
  };

  for (const e of report.rows) {
    const lines: string[] = doc.splitTextToSize(toPdfText(e.description), DESCRIPTION_WIDTH);
    const height = lines.length * LINE + 8;
    if (y + height > BOTTOM) newPage();
    const baseline = y + 13;
    doc.text(formatDate(e.date), COLUMN.date, baseline);
    doc.text(lines, COLUMN.description, baseline, { lineHeightFactor: LINE / 9 });
    doc.text(e.category, COLUMN.category, baseline);
    doc.text(formatCents(e.amountCents), COLUMN.amount, baseline, { align: "right" });
    y += height;
    rule(doc, y);
  }

  if (y + 24 > BOTTOM) newPage();
  style(doc, 10, INK, "bold");
  doc.text("Total", COLUMN.date, y + 17);
  doc.text(formatCents(report.totalCents), COLUMN.amount, y + 17, { align: "right" });

  drawFooters(doc, report.today);
  return doc.output("arraybuffer");
}

function style(doc: jsPDF, size: number, color: string, weight: "normal" | "bold" = "normal") {
  doc.setFont("helvetica", weight).setFontSize(size).setTextColor(color);
}

function rule(doc: jsPDF, y: number) {
  doc.setDrawColor(RULE).setLineWidth(0.5).line(LEFT, y, RIGHT, y);
}

function drawHeading(doc: jsPDF, { rows, totalCents, options }: ExportReport): number {
  const { from, to, categories, search } = options;
  style(doc, 20, BRAND, "bold");
  doc.text("Expense report", LEFT, TOP + 8);
  style(doc, 20, INK, "bold");
  doc.text(formatCents(totalCents), RIGHT, TOP + 8, { align: "right" });

  const period =
    from && to
      ? `${formatDate(from)} to ${formatDate(to)}`
      : from
        ? `From ${formatDate(from)}`
        : to
          ? `Up to ${formatDate(to)}`
          : "All dates";
  const details = [
    period,
    categories.length === CATEGORIES.length ? "All categories" : categories.join(", "),
    ...(search.trim() ? [`Matching "${toPdfText(search.trim())}"`] : []),
  ];
  let y = TOP + 28;
  style(doc, 10, MUTED);
  doc.text(`${rows.length} ${rows.length === 1 ? "expense" : "expenses"}`, RIGHT, y, { align: "right" });
  for (const detail of details) {
    const lines: string[] = doc.splitTextToSize(detail, 380);
    doc.text(lines, LEFT, y, { lineHeightFactor: 1.4 });
    y += lines.length * 14;
  }
  return y;
}

function drawCategoryTotals(doc: jsPDF, { rows }: ExportReport, top: number): number {
  const totals = CATEGORIES.map((category) => ({
    category,
    cents: sumCents(rows.filter((e) => e.category === category)),
  }))
    .filter((t) => t.cents > 0)
    .sort((a, b) => b.cents - a.cents);

  // Three to a row.
  const width = (RIGHT - LEFT) / 3;
  totals.forEach(({ category, cents }, i) => {
    const x = LEFT + (i % 3) * width;
    const y = top + 18 + Math.floor(i / 3) * 36;
    style(doc, 9, MUTED);
    doc.text(category, x, y);
    style(doc, 11, INK, "bold");
    doc.text(formatCents(cents), x, y + 14);
  });
  return top + Math.ceil(totals.length / 3) * 36;
}

function drawTableHeader(doc: jsPDF, y: number): number {
  style(doc, 9, MUTED, "bold");
  doc.text("Date", COLUMN.date, y);
  doc.text("Description", COLUMN.description, y);
  doc.text("Category", COLUMN.category, y);
  doc.text("Amount", COLUMN.amount, y, { align: "right" });
  rule(doc, y + 6);
  style(doc, 9, INK);
  return y + 6;
}

function drawFooters(doc: jsPDF, today: string) {
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    style(doc, 8, MUTED);
    doc.text(`Exported ${formatDate(today)}`, LEFT, 764);
    doc.text(`Page ${page} of ${pages}`, RIGHT, 764, { align: "right" });
  }
}
