export const CONDITION_MAX = 60;

/**
 * The condition goes to an outside AI service, so only a short name is accepted: nothing that could be an email,
 * phone number, date or ID, and no personal story. Returns what to fix, or null when it is fine to send.
 */
export function conditionProblem(text: string): string | null {
  const t = text.trim();
  if (t.length < 2) return "Type the name of a condition.";
  if (t.length > CONDITION_MAX || t.split(/\s+/).length > 7) return "Use just the name of the condition, like type 2 diabetes.";
  if (/\d{3}/.test(t) || !/^[\p{L}\p{M}\d\s'’().,/-]+$/u.test(t) || (t.match(/\d/g)?.length ?? 0) > 3)
    return "Use just the name of the condition. Leave out numbers, emails and other personal details.";
  return null;
}
