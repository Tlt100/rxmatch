import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/condition/route";
import { conditionProblem } from "@/lib/condition-text";

const call = (body: unknown) => POST(new Request("http://localhost/api/condition", { method: "POST", body: JSON.stringify(body) }));
const reply = (value: unknown, status = "completed") =>
  Response.json({ status, steps: [{ type: "thought" }, { type: "model_output", content: [{ type: "text", text: JSON.stringify(value) }] }] });

describe("condition text", () => {
  it.each(["type 2 diabetes", "COVID-19", "Crohn's disease", "asthma", "Sjögren’s syndrome", "ADHD (adult)"])("accepts %s", (t) =>
    expect(conditionProblem(t)).toBeNull());
  it.each(["me@example.com", "lupus 555 123 4567", "diabetes 01/02/1990", "x", "my name is Pat and I was told I have lupus"])("rejects %s", (t) =>
    expect(conditionProblem(t)).not.toBeNull());
});

describe("/api/condition", () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.stubEnv("GEMINI_API_KEY", "test");
    vi.stubGlobal("fetch", fetchMock.mockReset());
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sends nothing without consent, or when the text looks personal", async () => {
    expect((await call({ condition: "asthma" })).status).toBe(400);
    expect((await call({ condition: "me@example.com", consent: true })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("sends only the condition, asks Google not to store it, and returns names", async () => {
    fetchMock.mockResolvedValue(reply({ recognized: true, drugs: [{ generic: "albuterol", brands: ["Ventolin"] }] }));
    const r = await call({ condition: "asthma", consent: true });
    expect(await r.json()).toEqual({ source: "ai", drugs: [{ generic: "albuterol", brands: ["Ventolin"] }] });
    const sent = JSON.parse(fetchMock.mock.calls[0][1]!.body as string);
    expect(sent).toMatchObject({ input: "asthma", store: false });
  });
  it("tries again once when Google is overloaded", async () => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 503 }));
    fetchMock.mockResolvedValueOnce(reply({ recognized: true, drugs: [{ generic: "sumatriptan", brands: [] }] }));
    expect((await call({ condition: "migraine", consent: true })).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("turns limits, bad replies and unknown conditions into friendly errors", async () => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 429 }));
    expect((await call({ condition: "gout", consent: true })).status).toBe(429);
    fetchMock.mockResolvedValueOnce(reply({ nonsense: true }));
    expect((await call({ condition: "gout", consent: true })).status).toBe(503);
    fetchMock.mockResolvedValueOnce(reply({ recognized: false, drugs: [] }));
    expect((await call({ condition: "banana", consent: true })).status).toBe(404);
  });
});
