import { z } from "zod";
import { marketplace } from "@/lib/cms";
import { route } from "@/lib/server/route";

const Body = z.object({
  zip: z.string().regex(/^\d{5}$/),
  county: z.object({ fips: z.string().regex(/^\d{5}$/), name: z.string().max(80), state: z.string().max(4) }),
  income: z.number().min(0).max(10_000_000),
  householdSize: z.number().int().min(1).max(15),
  people: z.array(z.object({ age: z.number().int().min(0).max(120), tobacco: z.boolean() })).min(1).max(10),
});

export const maxDuration = 60;

export const POST = route("plans", Body, (household) => marketplace.plans(household), 20);
