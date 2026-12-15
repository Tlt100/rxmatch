import { describe, expect, it } from "vitest";
import { cmsDrugName, matchRank, toDrug } from "@/lib/drugs";

const opt = (name: string, rxcui = name) => ({ name, rxcui, label: name });

describe("drug matching", () => {
  it("prefers the plain drug over combinations CMS lists first", () => {
    const d = toDrug("metformin", "metformin", ["metFORMIN/sAXagliptin XR", "ACTOPLUS MET", "metFORMIN"].map((n) => opt(n)));
    expect(d.rxcui).toBe("metFORMIN");
  });
  it("makes the user choose when several strengths match, because plans may cover only some", () => {
    const d = toDrug("metformin", "metformin", [opt("metFORMIN", "625mg"), opt("metFORMIN", "500mg"), opt("JANUMET")]);
    expect(d.rxcui).toBeNull();
    expect(d.options.map((o) => o.rxcui)).toEqual(["625mg", "500mg", "JANUMET"]);
  });
  it("does not preselect when only combinations or other brands come back", () => {
    const d = toDrug("metformin", "metformin", [opt("JANUMET"), opt("Linagliptin/metFORMIN")]);
    expect(d.rxcui).toBeNull();
    expect(d.options).toHaveLength(2);
  });
  it("writes combinations the way CMS does", () => {
    expect(cmsDrugName("budesonide and formoterol")).toBe("budesonide/formoterol");
    expect(cmsDrugName("fluticasone / salmeterol")).toBe("fluticasone/salmeterol");
    expect(cmsDrugName("dandruff shampoo")).toBe("dandruff shampoo");
    expect(matchRank("budesonide/formoterol", "Budesonide/Formoterol")).toBe(0);
  });
  it("handles reordered names and real combinations", () => {
    expect(matchRank("insulin glargine", "Insulin analog, glargine")).toBe(1);
    expect(matchRank("insulin glargine", "Insulin analog, glargine/Lixisenatide")).toBe(2);
    expect(matchRank("fluticasone / salmeterol", "Fluticasone/Salmeterol")).toBe(0);
    expect(matchRank("ozempic", "OZEMPIC")).toBe(0);
  });
});
