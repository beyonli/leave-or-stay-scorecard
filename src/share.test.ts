import { describe, expect, it } from "vitest";
import { createInitialState, type AppState } from "./questions";
import {
  buildShareUrl,
  dataUrlToBlob,
  decodeState,
  encodeState,
  formatCardDate,
  readShareFromSearch,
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

describe("分享载荷与 URL", () => {
  it("完整状态可编码为 base64url 并无损还原", () => {
    const state = sampleState();
    const encoded = encodeState(state);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(encoded).not.toMatch(/[+/=]/);
    expect(decodeState(encoded)).toEqual(state);
  });

  it("buildShareUrl 使用 ?d= 且清除旧 hash", () => {
    const url = new URL(buildShareUrl(sampleState(), "https://example.com/leave/?foo=1#old"));
    expect(url.origin).toBe("https://example.com");
    expect(url.pathname).toBe("/leave/");
    expect(url.searchParams.get("foo")).toBe("1");
    expect(url.searchParams.get("d")).toBeTruthy();
    expect(url.hash).toBe("");
    expect(decodeState(url.searchParams.get("d")!)).toEqual(sampleState());
  });

  it("readShareFromSearch 区分无参数、合法参数和损坏参数", () => {
    expect(readShareFromSearch("")).toEqual({ kind: "none" });
    const valid = readShareFromSearch(`?d=${encodeState(sampleState())}`);
    expect(valid.kind).toBe("valid");
    expect(readShareFromSearch("?d=not-valid!!")).toEqual({ kind: "invalid" });
    expect(readShareFromSearch("?d=YWJj")).toEqual({ kind: "invalid" });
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
});
