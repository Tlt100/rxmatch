import { z } from "zod";
import { marketplace } from "@/lib/cms";
import { route } from "@/lib/server/route";

export const POST = route("drugs", z.object({ q: z.string().trim().min(3).max(80) }), async ({ q }) => ({
  drugs: await marketplace.drugs(q),
}));
