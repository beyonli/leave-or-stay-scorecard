import { afterEach, describe, expect, it, vi } from "vitest";
import { createInitialState, type AppState } from "./questions";
import {
  dataUrlToBlob,
  formatCardDate,
  getMiniProgramUrlLink,
  getShareQrTarget,
  getShareWebsiteUrl,
  isMiniProgramQrConfigured,
  toSharePayload,
  validatePayload
} from "./share";

function sampleState(): AppState {
  const state = createInitialState();
  state.order = ["finance", "salary", "commute", "workload", "growth", "leadership", "emotion", "stability", "location"];
  state.weights.salary = 3;
  state.weights.finance = 4;
  state.answers.salary = { city: "tier1", salary: 18000, market: "above", bonusMonths: 2, insured: "yes", overtimePaid: "yes" };
  state.answers.commute = { minutes: 40, transport: "public", flexible: "yes", rentRatio: 22 };
  state.vetoes = ["veto-1", "veto-4"];
  return state;
}

describe("本地存储载荷校验", () => {
  it("当前状态可序列化并完整还原", () => {
    const state = sampleState();
    expect(validatePayload(toSharePayload(state))).toEqual(state);
  });

  it("拒绝版本不匹配、维度缺失、非法权重、非法答案、重复项和未知复选框", () => {
    const state = sampleState();
    const payload = JSON.parse(JSON.stringify({ v: 1, ...state }));
    expect(validatePayload(payload)).toEqual(state);
    expect(validatePayload({ ...payload, v: 2 })).toBeNull();
    expect(validatePayload({ ...payload, order: payload.order.slice(0, 8) })).toBeNull();
    expect(validatePayload({ ...payload, order: [...payload.order.slice(0, 8), payload.order[0]] })).toBeNull();
    expect(validatePayload({ ...payload, weights: { ...payload.weights, salary: 5 } })).toBeNull();
    expect(validatePayload({ ...payload, weights: { ...payload.weights, salary: 1.5 } })).toBeNull();
    expect(validatePayload({ ...payload, answers: { ...payload.answers, salary: { ...payload.answers.salary, salary: -1 } } })).toBeNull();
    expect(validatePayload({ ...payload, answers: { ...payload.answers, salary: { ...payload.answers.salary, market: "unknown" } } })).toBeNull();
    expect(validatePayload({ ...payload, vetoes: ["veto-1", "veto-1"] })).toBeNull();
    expect(validatePayload({ ...payload, vetoes: ["veto-9"] })).toBeNull();
  });
});

describe("结果图片辅助", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("生成日期固定为本地年月日文本", () => {
    expect(formatCardDate(new Date(2026, 11, 20, 15, 30))).toBe("2026.12.20");
  });

  it("PNG data URL 可转回同内容 Blob，并在非法输入时报错", async () => {
    const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const base64 = btoa(String.fromCharCode(...bytes));
    const blob = dataUrlToBlob(`data:image/png;base64,${base64}`);
    expect(blob.type).toBe("image/png");
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(bytes);
    expect(() => dataUrlToBlob("data:text/plain;base64,SGk=")).toThrow("invalid-png-data");
  });

  it("离线构建默认使用已部署的官网地址", () => {
    expect(getShareWebsiteUrl()).toBe("https://beyonli.github.io/leave-or-stay-scorecard/");
    expect(getShareQrTarget()).toBe("https://beyonli.github.io/leave-or-stay-scorecard/");
    expect(isMiniProgramQrConfigured()).toBe(false);
  });

  it("配置小程序 URL Link 后二维码目标优先使用该链接", () => {
    vi.stubEnv("VITE_MINIPROGRAM_URL_LINK", "https://wxaurl.cn/demo-link");
    expect(getMiniProgramUrlLink()).toBe("https://wxaurl.cn/demo-link");
    expect(getShareQrTarget()).toBe("https://wxaurl.cn/demo-link");
    expect(isMiniProgramQrConfigured()).toBe(true);
  });
});
