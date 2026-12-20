export const SITE_URL = "https://beyonli.github.io/leave-or-stay-scorecard/";

export type EvaluationRoute = "weights" | "questions" | "result";

export function buildEvaluationUrl(route: EvaluationRoute = "weights"): string {
  return `${SITE_URL}#/${route}`;
}
