import { SITE_URL, type EvaluationRoute } from "../../config";

const VALID_ROUTES: EvaluationRoute[] = ["weights", "questions", "result"];

Page({
  data: {
    url: `${SITE_URL}#/weights`
  },

  onLoad(options: Record<string, string | undefined>) {
    const route = VALID_ROUTES.includes(options.route as EvaluationRoute)
      ? (options.route as EvaluationRoute)
      : "weights";
    const requested = options.url ? decodeURIComponent(options.url) : "";
    const url = requested.startsWith(SITE_URL) ? requested : `${SITE_URL}#/${route}`;
    this.setData({ url });
  },

  onShareAppMessage() {
    return {
      title: "要不要离职 · 工作量化打分器",
      path: "/pages/home/home"
    };
  }
});
