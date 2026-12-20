import { describe, expect, it } from "vitest";
import { createInitialState } from "./questions";
import {
  getResumeRoute,
  hasSavedProgress,
  hashToRoute,
  routeToHash
} from "./routing";

describe("Hash 路由与续评判断", () => {
  it("四个视图可双向转换，未知 hash 回退首页", () => {
    expect(routeToHash("home")).toBe("#/");
    expect(routeToHash("weights")).toBe("#/weights");
    expect(routeToHash("questions")).toBe("#/questions");
    expect(routeToHash("result")).toBe("#/result");
    expect(hashToRoute("#/weights")).toBe("weights");
    expect(hashToRoute("#/questions/")).toBe("questions");
    expect(hashToRoute("#/result")).toBe("result");
    expect(hashToRoute("#/unknown")).toBe("home");
  });

  it("初始空状态没有保存进度", () => {
    const state = createInitialState();
    expect(hasSavedProgress(state)).toBe(false);
    expect(getResumeRoute(state)).toBe("weights");
  });

  it("修改权重后从权重页继续，填写过答案后从填写页继续", () => {
    const weighted = createInitialState();
    weighted.weights.salary = 3;
    expect(hasSavedProgress(weighted)).toBe(true);
    expect(getResumeRoute(weighted)).toBe("weights");

    const answered = createInitialState();
    answered.answers.commute.minutes = 40;
    expect(getResumeRoute(answered)).toBe("questions");
  });
});
