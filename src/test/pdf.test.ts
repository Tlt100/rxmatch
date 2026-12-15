import { PDFDocument, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { findInFormulary } from "@/lib/formulary";
import { readPdf } from "@/lib/pdf";
import { looksLikeSbc, parseSbc } from "@/lib/sbc";
import { SBC_CELLS } from "./sbc-fixture";

/** Each cell is [x, y, text], drawn in table-cell order like a form exported from Word. */
export async function makePdf(pages: [number, number, string][][]): Promise<ArrayBuffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const cells of pages) {
    const page = doc.addPage([792, 612]);
    for (const [x, y, text] of cells) page.drawText(text, { x, y, size: 9, font, lineHeight: 11 });
  }
  return (await doc.save()).buffer as ArrayBuffer;
}

describe("SBC reading", () => {
  it("reads a synthetic SBC PDF laid out like the federal form", async () => {
    const { flow } = await readPdf(await makePdf(SBC_CELLS));
    const facts = parseSbc(flow);
    expect(looksLikeSbc(facts)).toBe(true);
    expect(facts).toEqual({
      name: "Sample Employer: Choice PPO",
      monthlyPremium: null,
      deductible: 500,
      oopMax: 3500,
      specialistCopay: "$40 copay/visit",
      rxGeneric: "$10 copay/prescription",
      rxPreferred: "$35 copay/prescription",
      rxNonPreferred: "$70 copay/prescription",
      rxSpecialty: "20% coinsurance",
      exclusions: "Cosmetic surgery; Long-term care; Weight loss programs",
    });
  });
  it("leaves fields blank when they are not there", () => {
    const facts = parseSbc("This is a letter about something else entirely, with a $25 gift card.");
    expect(looksLikeSbc(facts)).toBe(false);
    expect(facts).toMatchObject({ name: "", deductible: null, oopMax: null, rxGeneric: "", exclusions: "" });
  });
  it("rejects files that are not readable PDFs", async () => {
    await expect(readPdf(new TextEncoder().encode("hello").buffer as ArrayBuffer)).rejects.toThrow(/couldn't open/);
    await expect(readPdf(await makePdf([[[50, 500, "x"]]]))).rejects.toThrow(/may be a scan/);
  });
});

describe("drug list reading", () => {
  const list: [number, number, string][] = [
    [50, 560, "Drug name"], [400, 560, "Tier"], [480, 560, "Requirements"],
    [50, 540, "alogliptin-metformin 12.5-500 mg tablet"], [400, 540, "2"], [480, 540, "ST"],
    [50, 520, "metformin 500 mg tablet"], [400, 520, "1"],
    [50, 500, "OZEMPIC 2 mg/3 ml pen"], [400, 500, "3"], [480, 500, "PA, QL (3 ml per 28 days)"],
    [50, 480, "pasta supplement (example)"], [400, 480, "Not covered"],
  ];
  it("finds the plain drug, its tier and its codes, by generic or brand name", async () => {
    const { rows } = await readPdf(await makePdf([list]));
    expect(findInFormulary(rows, { name: "metformin", label: "metformin (Glucophage)" })).toEqual({
      covered: "yes", priorAuth: "unknown", stepTherapy: "unknown", note: "Tier 1. Found: metformin 500 mg tablet  1",
    });
    expect(findInFormulary(rows, { name: "semaglutide", label: "semaglutide (Ozempic, Rybelsus)" })).toMatchObject({
      covered: "yes", priorAuth: "yes", stepTherapy: "unknown",
    });
  });
  it("never turns 'not found' or 'combination only' into 'not covered'", () => {
    expect(findInFormulary(["insulin lispro\t2"], { name: "lisinopril", label: "lisinopril" }).covered).toBe("unknown");
    expect(findInFormulary(["sitagliptin-metformin 50-500 mg\t3"], { name: "metformin", label: "metformin" })).toMatchObject({
      covered: "unknown", note: expect.stringContaining("combination"),
    });
  });
  it("reads an explicit exclusion", () => {
    expect(findInFormulary(["Wegovy pen\tNot covered"], { name: "wegovy", label: "Wegovy" }).covered).toBe("no");
  });
});
