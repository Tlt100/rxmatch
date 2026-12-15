import { z } from "zod";
import { marketplace } from "@/lib/cms";
import { route } from "@/lib/server/route";

const Body = z.object({
  planIds: z.array(z.string().regex(/^[\w-]{1,20}$/)).min(1).max(200),
  npis: z.array(z.string().regex(/^\d{10}$/)).min(1).max(5),
});

export const maxDuration = 60;

export const POST = route(
  "provider-coverage",
  Body,
  async ({ planIds, npis }) => ({ network: await marketplace.providerCoverage(planIds, npis) }),
  30,
);
