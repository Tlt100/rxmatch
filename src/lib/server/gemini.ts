import "server-only";
import { z } from "zod";

const URL = "https://generativelanguage.googleapis.com/v1beta/interactions";
// Chosen for speed: on the free tier, larger Gemini 4 models took up to 25 seconds for a short list of names.
const MODEL = "gemini-3.5-flash-lite";

const Interaction = z.object({
  status: z.string(),
  steps: z
    .array(z.object({ type: z.string(), content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional() }))
    .default([]),
});

export type GeminiFailure = "quota" | "overloaded" | "key_rejected" | "failed" | "bad_reply";
export class GeminiError extends Error {
  constructor(readonly reason: GeminiFailure) {
    super(reason);
  }
}

/** Retries once when Google is briefly overloaded, which is common on the free tier. Quota errors are not retried. */
export async function askGemini<T>(schema: z.ZodType<T>, system: string, input: string, retryAfterMs = 1500): Promise<T> {
  try {
    return await request(schema, system, input);
  } catch (e) {
    if (!(e instanceof GeminiError) || e.reason !== "overloaded") throw e;
    await new Promise((done) => setTimeout(done, retryAfterMs));
    return request(schema, system, input);
  }
}

/** One stateless request for JSON. Errors carry a fixed reason only, never the prompt or the reply. */
async function request<T>(schema: z.ZodType<T>, system: string, input: string): Promise<T> {
  let response: Response;
  let body: unknown;
  try {
    response = await fetch(URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "", "Api-Revision": "2026-05-20" },
      body: JSON.stringify({
        model: MODEL,
        // Google keeps requests by default so they can be continued later. Nothing here needs that.
        store: false,
        system_instruction: system,
        input,
        generation_config: { thinking_level: "minimal", max_output_tokens: 4000 },
        response_format: { type: "text", mime_type: "application/json", schema: z.toJSONSchema(schema) },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(25_000),
    });
    body = await response.json().catch(() => null);
  } catch {
    throw new GeminiError("failed");
  }
  if (response.status === 429) throw new GeminiError("quota");
  if (response.status === 503) throw new GeminiError("overloaded");
  if (response.status === 401 || response.status === 403) throw new GeminiError("key_rejected");
  if (!response.ok) throw new GeminiError("failed");

  const interaction = Interaction.safeParse(body).data;
  if (interaction?.status !== "completed") throw new GeminiError("bad_reply");
  const text = interaction.steps
    .filter((s) => s.type === "model_output")
    .flatMap((s) => s.content ?? [])
    .map((c) => (c.type === "text" ? (c.text ?? "") : ""))
    .join("");
  try {
    return schema.parse(JSON.parse(text));
  } catch {
    throw new GeminiError("bad_reply");
  }
}
