import { z } from "zod";
import { conditionProblem } from "@/lib/condition-text";
import { suggestTreatments } from "@/lib/server/condition";
import { AppError } from "@/lib/server/errors";
import { route } from "@/lib/server/route";

/** consent: the person ticked the box saying their condition will be sent to Google. */
const Body = z.object({ condition: z.string().trim().min(2).max(120), consent: z.literal(true) });

export const maxDuration = 60;

export const POST = route(
  "condition",
  Body,
  ({ condition }) => {
    const problem = conditionProblem(condition);
    if (problem) throw new AppError(400, "condition_text", problem);
    return suggestTreatments(condition);
  },
  8,
);
