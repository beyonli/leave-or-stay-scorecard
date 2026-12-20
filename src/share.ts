import {
  DIMENSION_IDS,
  DIMENSION_METAS,
  VETO_ITEMS,
  createInitialState,
  isValidFieldValue,
  type AnswerMap,
  type AppState,
  type DimensionId,
  type Importance,
  type VetoId
} from "./questions";
import { TIER_META, type Assessment } from "./scoring";

export const SHARE_VERSION = 1 as const;
export const STORAGE_KEY = "leave-or-stay-scorecard:v1:state";

export interface SharePayload {
  v: typeof SHARE_VERSION;
  order: DimensionId[];
  weights: Record<DimensionId, Importance>;
  answers: AnswerMap;
  vetoes: VetoId[];
}

const VALID_DIMENSIONS = new Set<string>(DIMENSION_IDS);
const VALID_VETOES = new Set<string>(VETO_ITEMS.map((item) => item.id));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function toSharePayload(state: AppState): SharePayload {
  return {
    v: SHARE_VERSION,
    order: [...state.order],
    weights: { ...state.weights },
    answers: JSON.parse(JSON.stringify(state.answers)) as AnswerMap,
    vetoes: [...state.vetoes]
  };
}

export function validatePayload(input: unknown): AppState | null {
  if (!isRecord(input) || input.v !== SHARE_VERSION) return null;
  if (!Array.isArray(input.order) || input.order.length !== DIMENSION_IDS.length) return null;
  const seen = new Set<string>();
  for (const id of input.order) {
    if (typeof id !== "string" || !VALID_DIMENSIONS.has(id) || seen.has(id)) return null;
    seen.add(id);
  }
  if (!isRecord(input.weights)) return null;
  const weights = {} as Record<DimensionId, Importance>;
  for (const id of DIMENSION_IDS) {
    const value = input.weights[id];
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 4) return null;
    weights[id] = value as Importance;
  }
  if (!Array.isArray(input.vetoes)) return null;
  const vetoSet = new Set<string>();
  for (const id of input.vetoes) {
    if (typeof id !== "string" || !VALID_VETOES.has(id) || vetoSet.has(id)) return null;
    vetoSet.add(id);
  }
  if (!isRecord(input.answers)) return null;
  const blank = createInitialState().answers;
  for (const dimensionId of DIMENSION_IDS) {
    const rawDimension = input.answers[dimensionId];
    if (!isRecord(rawDimension)) return null;
    const meta = DIMENSION_METAS[dimensionId];
    const target = blank[dimensionId] as unknown as Record<string, unknown>;
    for (const field of meta.fields) {
      const value = rawDimension[field.key];
      if (value !== null && !isValidFieldValue(field, value)) return null;
      target[field.key] = value;
    }
  }
  return {
    order: [...input.order] as DimensionId[],
    weights,
    answers: blank,
    vetoes: [...vetoSet] as VetoId[]
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(value: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("invalid-base64url");
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export function encodeState(state: AppState): string {
  const json = JSON.stringify(toSharePayload(state));
  return bytesToBase64Url(new TextEncoder().encode(json));
}

export function decodeState(encoded: string): AppState | null {
  try {
    const bytes = base64UrlToBytes(encoded);
    const json = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return validatePayload(JSON.parse(json));
  } catch {
    return null;
  }
}

export function buildShareUrl(state: AppState, baseHref = window.location.href): string {
  const url = new URL(baseHref);
  url.searchParams.set("d", encodeState(state));
  url.hash = "";
  return url.toString();
}

export type ShareReadResult =
  | { kind: "none" }
  | { kind: "valid"; state: AppState }
  | { kind: "invalid" };

export function readShareFromSearch(search = window.location.search): ShareReadResult {
  const encoded = new URLSearchParams(search).get("d");
  if (!encoded) return { kind: "none" };
  const state = decodeState(encoded);
  return state ? { kind: "valid", state } : { kind: "invalid" };
}

export function loadStoredState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return validatePayload(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveStoredState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toSharePayload(state)));
  } catch {
    // 隐私模式或存储空间不可用时，应用仍可完整运行。
  }
}

export function clearStoredState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 忽略存储不可用。
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 继续尝试兼容旧浏览器和微信 WebView 的回退方案。
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand("copy");
    textarea.remove();
    return copied;
  } catch {
    return false;
  }
}

export function isWeChatBrowser(userAgent = navigator.userAgent): boolean {
  return /MicroMessenger/i.test(userAgent);
}

export function getShareShortLabel(): string {
  const configured = import.meta.env.VITE_SHARE_SHORT_URL?.trim();
  if (configured) return configured.replace(/^https?:\/\//i, "").replace(/\/$/, "");
  if (typeof window !== "undefined" && /^https?:$/.test(window.location.protocol)) {
    return window.location.host;
  }
  return "要不要离职 · 工作量化打分器";
}

export function formatCardDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}.${month}.${day}`;
}

function roundRectPath(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

function drawWrappedText(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const characters = Array.from(text);
  const lines: string[] = [];
  let current = "";
  for (const char of characters) {
    if (context.measureText(current + char).width > maxWidth && current) {
      lines.push(current);
      current = char;
    } else {
      current += char;
    }
  }
  if (current) lines.push(current);
  const visible = lines.slice(0, maxLines);
  if (lines.length > maxLines) {
    let last = visible[maxLines - 1];
    while (last && context.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    visible[maxLines - 1] = `${last}…`;
  }
  visible.forEach((line, index) => context.fillText(line, x, y + index * lineHeight));
  return y + visible.length * lineHeight;
}

export interface ShareCardInput {
  state: AppState;
  assessment: Assessment;
  generatedAt?: Date;
  shortLabel?: string;
}

export function drawShareCard(canvas: HTMLCanvasElement, input: ShareCardInput): void {
  const { state, assessment, generatedAt = new Date(), shortLabel = getShareShortLabel() } = input;
  if (assessment.status !== "ready" || assessment.total === null || assessment.tier === null) {
    throw new Error("result-not-ready");
  }
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas-unavailable");
  const W = 1080;
  const H = 1440;
  canvas.width = W;
  canvas.height = H;
  const tier = TIER_META[assessment.tier];
  const sans = '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';
  const serif = '"Songti SC", "STSong", "SimSun", serif';

  context.fillStyle = "#f3f0e8";
  context.fillRect(0, 0, W, H);
  context.strokeStyle = "rgba(34, 43, 37, 0.045)";
  context.lineWidth = 1;
  for (let x = 0; x <= W; x += 60) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, H);
    context.stroke();
  }
  for (let y = 0; y <= H; y += 60) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(W, y);
    context.stroke();
  }
  context.fillStyle = "#202a24";
  context.fillRect(0, 0, W, 14);

  context.fillStyle = "#27322b";
  roundRectPath(context, 76, 64, 42, 42, 12);
  context.fill();
  context.fillStyle = "#fffdf9";
  context.fillRect(88, 84, 18, 2);
  context.fillRect(96, 76, 2, 18);
  context.fillStyle = "#4f5b53";
  context.font = `700 22px ${sans}`;
  context.fillText("去留决策工具 / 09", 136, 93);
  context.textAlign = "right";
  context.fillStyle = "#747e77";
  context.font = `600 20px ${sans}`;
  context.fillText("WORK SCORECARD", 1004, 93);
  context.textAlign = "left";
  context.fillStyle = "#1f2722";
  context.font = `800 64px ${serif}`;
  context.fillText("要不要离职", 76, 184);
  context.fillStyle = "#5e6962";
  context.font = `600 24px ${sans}`;
  context.fillText("基于真实感受与个人重要性生成的去留参考", 410, 178);

  context.save();
  context.shadowColor = "rgba(32, 42, 36, 0.10)";
  context.shadowBlur = 36;
  context.shadowOffsetY = 12;
  context.fillStyle = "#fffdf9";
  roundRectPath(context, 72, 222, 936, 316, 36);
  context.fill();
  context.restore();
  context.fillStyle = tier.color;
  roundRectPath(context, 72, 222, 936, 12, 6);
  context.fill();

  const cx = 218;
  const cy = 382;
  const radius = 92;
  context.lineWidth = 16;
  context.strokeStyle = "#e9e7e0";
  context.beginPath();
  context.arc(cx, cy, radius, 0, Math.PI * 2);
  context.stroke();
  context.strokeStyle = tier.color;
  context.lineCap = "round";
  context.beginPath();
  context.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * assessment.total) / 100);
  context.stroke();
  context.fillStyle = "#1f2722";
  context.textAlign = "center";
  context.font = `800 66px ${sans}`;
  context.fillText(assessment.total.toFixed(1), cx, cy + 8);
  context.fillStyle = "#7a837d";
  context.font = `600 18px ${sans}`;
  context.fillText("加权总分 / 100", cx, cy + 42);
  context.textAlign = "left";

  context.fillStyle = "#7b847e";
  context.font = `700 20px ${sans}`;
  context.fillText("你的判定结论", 372, 302);
  context.fillStyle = tier.ink;
  context.font = `800 66px ${serif}`;
  context.fillText(tier.label, 368, 384);
  context.fillStyle = "#4f5a53";
  context.font = `500 25px ${sans}`;
  drawWrappedText(context, tier.summary, 370, 430, 570, 38, 2);

  context.fillStyle = "#232c27";
  context.font = `800 30px ${sans}`;
  context.fillText("优先关注的 3 个维度", 76, 608);
  context.fillStyle = "#7b847e";
  context.font = `500 20px ${sans}`;
  context.textAlign = "right";
  context.fillText("按你的重要性排序展示", 1004, 608);
  context.textAlign = "left";

  const topThree = assessment.diagnosis.slice(0, 3);
  for (let index = 0; index < 3; index += 1) {
    const y = 636 + index * 96;
    const item = topThree[index];
    context.fillStyle = index % 2 === 0 ? "rgba(255,253,249,0.94)" : "rgba(250,248,242,0.94)";
    roundRectPath(context, 72, y, 936, 78, 22);
    context.fill();
    context.strokeStyle = "#deddd6";
    context.lineWidth = 1.5;
    context.stroke();
    if (!item) {
      context.fillStyle = "#7c857f";
      context.font = `600 24px ${sans}`;
      context.fillText("暂无更多重点维度", 104, y + 48);
      continue;
    }
    context.fillStyle = tier.soft;
    roundRectPath(context, 96, y + 17, 44, 44, 14);
    context.fill();
    context.fillStyle = tier.ink;
    context.font = `800 22px ${sans}`;
    context.textAlign = "center";
    context.fillText(String(index + 1).padStart(2, "0"), 118, y + 47);
    context.textAlign = "left";
    context.fillStyle = "#202923";
    context.font = `700 26px ${sans}`;
    context.fillText(item.name, 164, y + 37);
    context.fillStyle = "#7e8781";
    context.font = `500 19px ${sans}`;
    const tagText = item.tags.includes("low-score") ? "得分偏低" : "加权贡献靠后";
    context.fillText(`${tagText} · 重要性 ${item.weight}/4`, 164, y + 63);
    context.fillStyle = "#27322b";
    context.font = `800 32px ${sans}`;
    context.textAlign = "right";
    context.fillText(`${item.score.toFixed(0)} / 10`, 970, y + 56);
    context.fillStyle = "#c15a39";
    context.font = `700 17px ${sans}`;
    context.fillText(`贡献 ${item.contribution.toFixed(1)} 分`, 970, y + 24);
    context.textAlign = "left";
    context.fillStyle = "#e6e4dd";
    roundRectPath(context, 520, y + 60, 260, 7, 4);
    context.fill();
    context.fillStyle = item.score <= 4 ? "#bd3c36" : "#3a4a40";
    roundRectPath(context, 520, y + 60, Math.max(5, (260 * item.score) / 10), 7, 4);
    context.fill();
  }

  const vetoPanelY = 940;
  if (state.vetoes.length > 0) {
    const vetoPanelHeight = state.vetoes.length <= 2 ? 270 : 350;
    context.fillStyle = "#fff1ef";
    roundRectPath(context, 72, vetoPanelY, 936, vetoPanelHeight, 28);
    context.fill();
    context.strokeStyle = "#e5aaa4";
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = "#b52f29";
    roundRectPath(context, 72, vetoPanelY, 14, vetoPanelHeight, 7);
    context.fill();
    context.fillStyle = "#a3241e";
    context.font = `800 29px ${sans}`;
    context.fillText("⚠ 一票否决风险", 108, vetoPanelY + 52);
    context.fillStyle = "#7b4540";
    context.font = `500 20px ${sans}`;
    context.fillText("无论总分多少，以下风险都应优先处理", 108, vetoPanelY + 84);
    context.font = `600 21px ${sans}`;
    context.fillStyle = "#662e2a";
    let cursorY = vetoPanelY + 120;
    for (const vetoId of state.vetoes.slice(0, 4)) {
      const item = VETO_ITEMS.find((candidate) => candidate.id === vetoId);
      if (!item) continue;
      context.fillStyle = "#bd3c36";
      context.beginPath();
      context.arc(119, cursorY - 7, 4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#662e2a";
      cursorY = drawWrappedText(context, item.text, 138, cursorY, 824, 29, 2) + 7;
    }
  } else {
    context.fillStyle = "#eaf3ee";
    roundRectPath(context, 72, vetoPanelY, 936, 300, 28);
    context.fill();
    context.strokeStyle = "#bfd8ca";
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = "#24694e";
    context.font = `800 29px ${sans}`;
    context.fillText("未触发一票否决风险", 108, vetoPanelY + 58);
    context.fillStyle = "#4f5a53";
    context.font = `500 24px ${sans}`;
    drawWrappedText(
      context,
      "这只是体检结果，不代表完美工作。请继续关注身心状态、劳动权益与真实获得感。",
      108,
      vetoPanelY + 112,
      800,
      38,
      3
    );
  }

  context.fillStyle = "#8d948f";
  context.font = `500 20px ${sans}`;
  context.fillText(`生成日期 ${formatCardDate(generatedAt)}`, 76, 1362);
  context.textAlign = "right";
  context.fillText(shortLabel, 1004, 1362);
  context.textAlign = "left";
  context.strokeStyle = "#d6d4cd";
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(76, 1328);
  context.lineTo(1004, 1328);
  context.stroke();
  context.fillStyle = "#9aa09c";
  context.font = `500 17px ${sans}`;
  context.fillText("所有计算仅在浏览器本地完成 · 不上传个人数据", 76, 1405);
  context.textAlign = "right";
  context.fillText("决策参考，不替代医疗、法律或职业咨询", 1004, 1405);
  context.textAlign = "left";
}

export async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("png-export-failed"));
      }, "image/png");
    } catch (error) {
      reject(error);
    }
  });
}
