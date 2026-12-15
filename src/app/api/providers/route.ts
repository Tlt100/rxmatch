import { z } from "zod";
import { marketplace } from "@/lib/cms";
import { route } from "@/lib/server/route";

const Body = z.object({
  q: z.string().trim().min(3).max(80),
  zip: z.string().regex(/^\d{5}$/),
  type: z.enum(["Individual", "Facility"]),
});

export const POST = route(
  "providers",
  Body,
  async ({ q, zip, type }) => ({ providers: await marketplace.providers(q, zip, type) }),
  40,
);
