/** PDF text extraction. Runs in the browser, so documents never leave the user's device. */

export type PdfText = {
  /** Text in the order the PDF stores it, which follows table cells. Best for benefit summaries. */
  flow: string;
  /** Text rebuilt into visual rows, with a tab between columns. Best for drug lists. */
  rows: string[];
};

type Item = { str: string; transform: number[]; width: number; height: number; hasEOL: boolean };

/** Groups one page's text into rows by vertical position, then left to right. */
export function toRows(items: Item[]): string[] {
  const rows: { y: number; items: Item[] }[] = [];
  for (const it of items) {
    if (!it.str.trim()) continue;
    const y = it.transform[5];
    const row = rows.find((r) => Math.abs(r.y - y) < 3);
    if (row) row.items.push(it);
    else rows.push({ y, items: [it] });
  }
  return rows
    .sort((a, b) => b.y - a.y)
    .map(({ items }) => {
      let text = "";
      let end = 0;
      for (const it of items.sort((a, b) => a.transform[4] - b.transform[4])) {
        const gap = it.transform[4] - end;
        if (text) text += gap > 8 ? "\t" : gap > 1 ? " " : "";
        text += it.str.trim();
        end = it.transform[4] + it.width;
      }
      return text;
    });
}

export class PdfError extends Error {}

export async function readPdf(data: ArrayBuffer): Promise<PdfText> {
  const { getDocumentProxy } = await import("unpdf");
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>>;
  try {
    pdf = await getDocumentProxy(new Uint8Array(data));
  } catch {
    throw new PdfError("We couldn't open that file. It needs to be a PDF without a password.");
  }
  const flow: string[] = [];
  const rows: string[] = [];
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const items = (await page.getTextContent()).items.filter((i) => "str" in i) as Item[];
      flow.push(items.map((i) => i.str + (i.hasEOL ? "\n" : " ")).join(""));
      rows.push(...toRows(items));
      page.cleanup();
    }
  } finally {
    await pdf.loadingTask.destroy();
  }
  if (rows.join("").length < 100)
    throw new PdfError("That PDF has no readable text, so it may be a scan. Enter the numbers by hand instead.");
  return { flow: flow.join("\n"), rows };
}
