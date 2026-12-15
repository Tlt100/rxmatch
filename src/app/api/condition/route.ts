import { z } from "zod";
import { suggestTreatments } from "@/lib/server/condition";
import { route } from "@/lib/server/route";

const Body = z.object({ condition: z.string().trim().min(2).max(120) });

export const maxDuration = 60;

export const POST = route("condition", Body, ({ condition }) => suggestTreatments(condition), 8);
