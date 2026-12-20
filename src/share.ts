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
  let legacyCopied = false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    textarea.style.top = "0";
    textarea.style.fontSize = "16px";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    legacyCopied = document.execCommand("copy");
    textarea.remove();
  } catch {
    legacyCopied = false;
  }

  if (legacyCopied) return true;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 页面会同时展示可选中的完整链接，允许用户手动复制。
  }
  return false;
}

export function isWeChatBrowser(userAgent = navigator.userAgent): boolean {
  return /MicroMessenger/i.test(userAgent);
}

export function getShareShortLabel(): string {
  const configured = import.meta.env.VITE_SHARE_SHORT_URL?.trim();
  if (configured) return configured.replace(/^https?:\/\//i, "").replace(/\/$/, "");
  if (typeof window !== "undefined" && /^https?:$/.test(window.location.protocol)) {
    const pathname = window.location.pathname
      .replace(/\/index\.html$/i, "")
      .replace(/\/+$/, "");
    return `${window.location.host}${pathname === "/" ? "" : pathname}`;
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

function drawLegacyShareCard(canvas: HTMLCanvasElement, input: ShareCardInput): void {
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

export interface ShareImageResult {
  dataUrl: string;
  blob: Blob;
  file: File;
  width: number;
  height: number;
  fileName: string;
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, payload] = dataUrl.split(",");
  if (!header?.includes("image/png") || !payload) throw new Error("invalid-png-data");
  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: "image/png" });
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
  const number = '"Bahnschrift", "DIN Alternate", "Arial Narrow", sans-serif';

  context.fillStyle = "#e5ecef";
  context.fillRect(0, 0, W, H);

  // 深墨色结论区
  context.fillStyle = "#10242b";
  context.fillRect(0, 0, W, 640);
  context.fillStyle = "#ff603d";
  roundRectPath(context, 72, 62, 15, 54, 7);
  context.fill();
  context.fillStyle = "#f7faf9";
  context.font = `800 24px ${sans}`;
  context.fillText("要不要离职 · 工作量化打分器", 108, 86);
  context.textAlign = "right";
  context.fillStyle = "rgba(239,246,245,0.58)";
  context.font = `600 19px ${sans}`;
  context.fillText("去留决策参考", 1008, 84);
  context.textAlign = "left";

  context.fillStyle = "#f5f8f7";
  context.font = `800 68px ${sans}`;
  context.fillText("这份工作，还值得继续吗？", 72, 178);

  context.fillStyle = "#ff603d";
  context.font = `700 21px ${sans}`;
  context.fillText("加权总分 / 100", 76, 250);
  context.fillStyle = "#ffffff";
  context.font = `850 142px ${number}`;
  context.fillText(assessment.total.toFixed(1), 70, 390);

  context.fillStyle = "rgba(239,246,245,0.13)";
  roundRectPath(context, 494, 226, 2, 194, 1);
  context.fill();
  context.fillStyle = "rgba(239,246,245,0.62)";
  context.font = `700 21px ${sans}`;
  context.fillText("判定结论", 534, 258);
  context.fillStyle = tier.color;
  context.font = `850 72px ${sans}`;
  context.fillText(tier.label, 530, 344);
  context.fillStyle = "rgba(239,246,245,0.82)";
  context.font = `500 25px ${sans}`;
  drawWrappedText(context, tier.summary, 534, 394, 462, 38, 3);

  // 四档标尺
  const scaleX = 72;
  const scaleY = 548;
  const scaleW = 936;
  const segments = [
    { ratio: 0.4, color: "#c24b44" },
    { ratio: 0.2, color: "#d67a3f" },
    { ratio: 0.2, color: "#d4a93f" },
    { ratio: 0.2, color: "#4b9876" }
  ];
  let segmentX = scaleX;
  segments.forEach((segment) => {
    const width = scaleW * segment.ratio - 5;
    context.fillStyle = segment.color;
    context.globalAlpha = 0.42;
    roundRectPath(context, segmentX, scaleY, width, 10, 5);
    context.fill();
    segmentX += scaleW * segment.ratio;
  });
  context.globalAlpha = 1;
  const markerX = scaleX + Math.max(0, Math.min(100, assessment.total)) * (scaleW / 100);
  context.fillStyle = "#ffffff";
  context.beginPath();
  context.arc(markerX, scaleY + 5, 11, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#ff603d";
  context.beginPath();
  context.arc(markerX, scaleY + 5, 6, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "rgba(239,246,245,0.56)";
  context.font = `600 17px ${sans}`;
  context.fillText("0 立刻离职", 72, 592);
  context.textAlign = "center";
  context.fillText("40 计划离职", 418, 592);
  context.fillText("60 观察留存", 626, 592);
  context.textAlign = "right";
  context.fillText("80–100 坚决留存", 1008, 592);
  context.textAlign = "left";

  // 三项重点
  context.fillStyle = "#10242b";
  context.font = `850 34px ${sans}`;
  context.fillText("最该先处理的 3 件事", 72, 704);
  context.fillStyle = "#6c7c82";
  context.font = `600 19px ${sans}`;
  context.textAlign = "right";
  context.fillText("按你设定的重要性顺序", 1008, 701);
  context.textAlign = "left";

  const topThree = assessment.diagnosis.slice(0, 3);
  for (let index = 0; index < 3; index += 1) {
    const y = 742 + index * 110;
    const item = topThree[index];
    context.fillStyle = "#fbfdfd";
    roundRectPath(context, 72, y, 936, 92, 22);
    context.fill();
    context.strokeStyle = "#cbd7db";
    context.lineWidth = 1.5;
    context.stroke();

    if (!item) {
      context.fillStyle = "#728188";
      context.font = `600 24px ${sans}`;
      context.fillText("暂无更多重点维度", 104, y + 56);
      continue;
    }

    context.fillStyle = index === 0 ? "#ff603d" : "#10242b";
    roundRectPath(context, 94, y + 18, 54, 54, 16);
    context.fill();
    context.fillStyle = "#ffffff";
    context.font = `800 22px ${number}`;
    context.textAlign = "center";
    context.fillText(String(index + 1), 121, y + 54);
    context.textAlign = "left";

    context.fillStyle = "#10242b";
    context.font = `800 28px ${sans}`;
    context.fillText(item.name, 172, y + 42);
    const tagText = item.tags.includes("low-score") ? "得分偏低" : "加权贡献靠后";
    context.fillStyle = "#6c7c82";
    context.font = `600 19px ${sans}`;
    context.fillText(`${tagText} · 重要性 ${item.weight}/4`, 172, y + 70);

    const barX = 606;
    const barY = y + 65;
    context.fillStyle = "#dfe7e9";
    roundRectPath(context, barX, barY, 196, 9, 5);
    context.fill();
    context.fillStyle = item.score <= 4 ? "#bd3c36" : "#ff603d";
    roundRectPath(context, barX, barY, Math.max(8, (196 * item.score) / 10), 9, 5);
    context.fill();

    context.textAlign = "right";
    context.fillStyle = item.score <= 4 ? "#b3322c" : "#10242b";
    context.font = `850 39px ${number}`;
    context.fillText(`${item.score} / 10`, 976, y + 53);
    context.fillStyle = "#6c7c82";
    context.font = `650 17px ${sans}`;
    context.fillText(`加权贡献 ${item.contribution.toFixed(1)} 分`, 976, y + 77);
    context.textAlign = "left";
  }

  // 风险与收尾
  const riskY = 1094;
  const riskH = state.vetoes.length === 0 ? 176 : state.vetoes.length <= 2 ? 220 : 248;
  if (state.vetoes.length > 0) {
    context.fillStyle = "#fff0ee";
    roundRectPath(context, 72, riskY, 936, riskH, 26);
    context.fill();
    context.strokeStyle = "#e2aaa5";
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = "#b5322c";
    context.fillRect(72, riskY, 13, riskH);
    context.fillStyle = "#a42520";
    context.font = `850 29px ${sans}`;
    context.fillText("⚠ 一票否决风险", 108, riskY + 48);
    context.fillStyle = "#7e4641";
    context.font = `600 20px ${sans}`;
    context.fillText("无论总分多少，这些风险都应优先处理", 108, riskY + 79);
    let cursorY = riskY + 111;
    for (const vetoId of state.vetoes.slice(0, 4)) {
      const item = VETO_ITEMS.find((candidate) => candidate.id === vetoId);
      if (!item) continue;
      const linesBefore = cursorY;
      context.fillStyle = "#b5322c";
      context.beginPath();
      context.arc(119, cursorY - 7, 4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#682f2b";
      context.font = `650 20px ${sans}`;
      cursorY = drawWrappedText(context, item.text, 138, cursorY, 820, 27, 1) + 10;
      if (cursorY - linesBefore > 45) cursorY = linesBefore + 37;
    }
  } else {
    context.fillStyle = "#dcece5";
    roundRectPath(context, 72, riskY, 936, riskH, 26);
    context.fill();
    context.fillStyle = "#1f6a50";
    context.font = `850 29px ${sans}`;
    context.fillText("未触发一票否决风险", 108, riskY + 50);
    context.fillStyle = "#405d54";
    context.font = `550 23px ${sans}`;
    drawWrappedText(
      context,
      "这是一份决策参考，不代表完美工作。请继续观察身心状态、劳动权益与真实获得感。",
      108,
      riskY + 96,
      806,
      35,
      2
    );
  }

  context.strokeStyle = "#bccbd0";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(72, 1352);
  context.lineTo(1008, 1352);
  context.stroke();
  context.fillStyle = "#66777d";
  context.font = `650 18px ${sans}`;
  context.fillText(`生成日期 ${formatCardDate(generatedAt)}`, 72, 1388);
  context.textAlign = "right";
  context.fillText(shortLabel, 1008, 1388);
  context.fillStyle = "#839196";
  context.font = `550 16px ${sans}`;
  context.textAlign = "left";
  context.fillText("所有计算仅在浏览器本地完成 · 不上传个人数据", 72, 1420);
  context.textAlign = "right";
  context.fillText("不替代医疗、法律或职业咨询", 1008, 1420);
  context.textAlign = "left";
}

export async function createShareCardImage(input: ShareCardInput): Promise<ShareImageResult> {
  const canvas = document.createElement("canvas");
  drawShareCard(canvas, input);
  let dataUrl = "";
  try {
    dataUrl = canvas.toDataURL("image/png");
  } catch {
    throw new Error("png-data-export-failed");
  }
  if (!dataUrl.startsWith("data:image/png;base64,") || dataUrl.length < 5000) {
    throw new Error("png-data-empty");
  }
  const blob = dataUrlToBlob(dataUrl);
  const date = formatCardDate(input.generatedAt);
  const fileName = `要不要离职-${input.assessment.total?.toFixed(1) ?? "结果"}-${date}.png`;
  const file = new File([blob], fileName, { type: "image/png" });
  return { dataUrl, blob, file, width: canvas.width, height: canvas.height, fileName };
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function canShareFiles(file: File): boolean {
  return Boolean(
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  );
}

export async function shareImageFile(file: File, title: string, text: string): Promise<boolean> {
  if (!canShareFiles(file)) return false;
  try {
    await navigator.share({ files: [file], title, text });
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return false;
    throw error;
  }
}

export async function shareLinkNative(url: string, title: string, text: string): Promise<boolean> {
  if (typeof navigator.share !== "function") return false;
  try {
    await navigator.share({ url, title, text });
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return false;
    throw error;
  }
}
