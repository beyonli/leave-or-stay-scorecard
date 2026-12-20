import {
  DIMENSION_IDS,
  createInitialState,
  isDimensionComplete,
  type AppState
} from "./questions";

export type AppRoute = "home" | "weights" | "questions" | "result";

const ROUTE_HASHES: Record<Exclude<AppRoute, "home">, string> = {
  weights: "#/weights",
  questions: "#/questions",
  result: "#/result"
};

export function routeToHash(route: AppRoute): string {
  return route === "home" ? "#/" : ROUTE_HASHES[route];
}

export function hashToRoute(hash: string): AppRoute {
  const normalized = hash.replace(/\/+$/, "");
  if (normalized === "#/weights") return "weights";
  if (normalized === "#/questions") return "questions";
  if (normalized === "#/result") return "result";
  return "home";
}

export function hasSavedProgress(state: AppState): boolean {
  const initial = createInitialState();
  return (
    state.vetoes.length > 0 ||
    state.order.some((id, index) => id !== initial.order[index]) ||
    DIMENSION_IDS.some((id) => state.weights[id] !== initial.weights[id]) ||
    DIMENSION_IDS.some((id) => {
      const current = state.answers[id] as unknown as Record<string, unknown>;
      return Object.values(current).some((value) => value !== null);
    })
  );
}

export function getResumeRoute(state: AppState): Exclude<AppRoute, "home"> {
  if (DIMENSION_IDS.every((id) => isDimensionComplete(id, state.answers))) return "result";
  const anyAnswer = DIMENSION_IDS.some((id) => {
    const current = state.answers[id] as unknown as Record<string, unknown>;
    return Object.values(current).some((value) => value !== null);
  });
  return anyAnswer ? "questions" : "weights";
}
