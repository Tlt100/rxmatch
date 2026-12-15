import { describe, expect, it } from "vitest";
import { matchRank, toDrug } from "@/lib/drugs";

const opt = (name: string, rxcui = name) => ({ name, rxcui, label: name });

describe("drug matching", () => {
  it("prefers the plain drug over combinations CMS lists first", () => {
    const d = toDrug("metformin", "metformin", ["metFORMIN/sAXagliptin XR", "ACTOPLUS MET", "metFORMIN XR", "metFORMIN"].map((n) => opt(n)));
    expect(d.rxcui).toBe("metFORMIN");
  });
  it("does not preselect when only combinations or other brands come back", () => {
    const d = toDrug("metformin", "metformin", [opt("JANUMET"), opt("Linagliptin/metFORMIN")]);
    expect(d.rxcui).toBeNull();
    expect(d.options).toHaveLength(2);
  });
  it("handles reordered names and real combinations", () => {
    expect(matchRank("insulin glargine", "Insulin analog, glargine")).toBe(1);
    expect(matchRank("insulin glargine", "Insulin analog, glargine/Lixisenatide")).toBe(2);
    expect(matchRank("fluticasone / salmeterol", "Fluticasone/Salmeterol")).toBe(0);
    expect(matchRank("ozempic", "OZEMPIC")).toBe(0);
  });
});
