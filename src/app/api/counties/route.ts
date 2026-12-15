import { z } from "zod";
import { marketplace } from "@/lib/cms";
import { AppError } from "@/lib/server/errors";
import { route } from "@/lib/server/route";

export const POST = route("counties", z.object({ zip: z.string().regex(/^\d{5}$/) }), async ({ zip }) => {
  const counties = await marketplace.counties(zip);
  if (!counties.length) throw new AppError(404, "zip_not_found", "We couldn't find that ZIP code. Check it and try again.");
  return { counties, exchange: await marketplace.exchange(counties[0].state) };
});
