import { z } from "zod";
import { marketplace } from "@/lib/cms";
import { route } from "@/lib/server/route";

const Body = z.object({
  planIds: z.array(z.string().regex(/^[\w-]{1,20}$/)).min(1).max(200),
  rxcuis: z.array(z.string().regex(/^[\w-]{1,40}$/)).min(1).max(20),
});

export const maxDuration = 60;

export const POST = route(
  "coverage",
  Body,
  async ({ planIds, rxcuis }) => ({ coverage: await marketplace.coverage(planIds, rxcuis) }),
  30,
);
