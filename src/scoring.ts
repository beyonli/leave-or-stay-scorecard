import {
  DIMENSION_IDS,
  DIMENSION_METAS,
  type AnswerMap,
  type AppState,
  type DimensionId,
  type Importance,
  isDimensionComplete
} from "./questions";

export type TierKey = "retain" | "observe" | "plan" | "leave";
export type AssessmentStatus = "incomplete" | "no-weight" | "ready";
export type DiagnosisTag = "low-score" | "low-contribution";

export const SCORING_RULES = {
  salaryBase: {
    tier1: { name: "一线城市", steps: [[8000, 2, "8k 以下"], [12000, 4, "8–12k"], [18000, 6, "12–18k"], [25000, 8, "18–25k"]] },
    newTier1: { name: "新一线城市", steps: [[6000, 2, "6k 以下"], [9000, 4, "6–9k"], [13000, 6, "9–13k"], [18000, 8, "13–18k"]] },
    tier2: { name: "二线城市", steps: [[4500, 2, "4.5k 以下"], [7000, 4, "4.5–7k"], [10000, 6, "7–10k"], [14000, 8, "10–14k"]] },
    tier3: { name: "三线及以下", steps: [[3500, 2, "3.5k 以下"], [5000, 4, "3.5–5k"], [7000, 6, "5–7k"], [10000, 8, "7–10k"]] }
  },
  salary: { market: { below: -2, equal: 0, above: 2 }, bonusAtLeastMonths: 2, bonus: 1, insured: 1, overtimePaid: 1 },
  commute: { minutes: [[30, 10, "30 分钟以内"], [45, 8, "31–45 分钟"], [60, 6, "46–60 分钟"], [90, 4, "61–90 分钟"]], flexible: 1, defaultScore: 2, defaultLabel: "90 分钟以上", rentThreshold: 40, rentPenalty: -1 },
  workload: { hours: [[40, 10, "40 小时以内"], [45, 8, "41–45 小时"], [50, 6, "46–50 小时"], [60, 4, "51–60 小时"]], defaultScore: 2, defaultLabel: "60 小时以上", weekendFrequent: -2, holidayFrequent: -1, compensatoryLeave: 1, onCall: -1 },
  growth: {
    training: { none: 0, sometimes: 1, regular: 2 },
    promotion: { none: 0, over3y: 1, "1to3y": 2, within1y: 3 },
    newBusiness: { none: 0, sometimes: 1, continuous: 2 },
    transferability: { low: 0, medium: 1, high: 2 },
    rawMax: 9
  },
  leadership: { base: 5, style: { supportive: 3, average: 1, abusive: -3 }, team: { mutual: 3, flat: 1, conflict: -3 }, cooperation: { good: 2, average: 0, poor: -2 } },
  emotion: {
    resistance: { none: 2, sometimes: 0, daily: -3 },
    anxiety: { none: 2, sometimes: 0, frequent: -3 },
    achievement: { yes: 2, sometimes: 1, none: -2 },
    recovery: { lt1h: 1, "1to2h": 0, gt2h: -2 },
    rawMin: -10,
    rawMax: 7
  },
  stability: { base: 5, industry: { good: 2, flat: 0, poor: -2 }, layoffRisk: { low: 2, medium: 0, high: -3 }, arrears: { no: 2, yes: -5 }, governance: { good: 2, average: 0, chaotic: -2 } },
  location: { base: 5, office: { forced: -3, flexible: 1, remote: 3 }, travel: { frequent: -2, sometimes: 0, rare: 1 }, stability: { stable: 1, average: 0, frequent: -1 } },
  finance: { savings: { lt1: 1, "1to3": 3, "3to6": 5, "6to12": 7, gt12: 9 }, debt: { high: -2, medium: -1, low: 1 }, sideIncome: 1, familySupport: 1 }
} as const;

export const TIER_META: Record<
  TierKey,
  { label: string; range: string; summary: string; color: string; soft: string; ink: string }
> = {
  retain: {
    label: "坚决留存",
    range: "80–100",
    summary: "当前工作整体优质，不建议轻易离职。继续经营优势，并定期复盘健康与成长状态。",
    color: "#287658",
    soft: "#e7f3ec",
    ink: "#18543d"
  },
  observe: {
    label: "观察留存",
    range: "60–79.9",
    summary: "没有压倒性的短板，可暂时留存；用一段时间验证改善，同时低频观察外部机会。",
    color: "#b17b10",
    soft: "#fbf2d9",
    ink: "#765000"
  },
  plan: {
    label: "计划离职",
    range: "40–59.9",
    summary: "工作性价比偏低，已经出现值得处理的失血点；建议设定期限并开始准备外部机会。",
    color: "#c75d1c",
    soft: "#faebdf",
    ink: "#913d0d"
  },
  leave: {
    label: "立刻离职",
    range: "0–39.9",
    summary: "当前工作可能正在持续消耗你。先守住身心与基本保障，尽快制定退出和求职计划。",
    color: "#bd3c36",
    soft: "#fae8e6",
    ink: "#8c2924"
  }
};

const LABELS = {
  market: { below: "低于市场", equal: "与市场持平", above: "高于市场" },
  transport: { active: "步行或骑行", public: "公共交通", car: "自驾", mixed: "混合通勤" },
  training: { none: "没有培训", sometimes: "偶尔培训", regular: "定期培训" },
  promotion: { none: "没有晋升通道", over3y: "晋升周期 3 年以上", "1to3y": "晋升周期 1–3 年", within1y: "1 年以内有望晋升" },
  newBusiness: { none: "接触不到新业务", sometimes: "偶尔接触新业务", continuous: "持续接触新业务" },
  transferability: { low: "技能可迁移性低", medium: "技能可迁移性中等", high: "技能可迁移性高" },
  style: { supportive: "领导支持赋能", average: "领导风格一般", abusive: "领导存在 PUA 或打压" },
  team: { mutual: "团队互助", flat: "团队氛围平淡", conflict: "团队内斗" },
  cooperation: { good: "同事配合好", average: "同事配合一般", poor: "同事配合差" },
  resistance: { none: "不抗拒上班", sometimes: "偶尔抗拒上班", daily: "每天抗拒上班" },
  anxiety: { none: "几乎没有焦虑", sometimes: "偶尔焦虑", frequent: "频繁焦虑" },
  achievement: { yes: "经常有成就感", sometimes: "偶尔有成就感", none: "没有成就感" },
  recovery: { lt1h: "下班 1 小时内能恢复", "1to2h": "下班需 1–2 小时恢复", gt2h: "下班需 2 小时以上恢复" },
  industry: { good: "行业前景好", flat: "行业前景平稳", poor: "行业前景差" },
  layoffRisk: { low: "裁员风险低", medium: "裁员风险中等", high: "裁员风险高" },
  arrears: { no: "没有拖欠薪资或社保", yes: "存在拖欠薪资或社保" },
  governance: { good: "制度完善", average: "制度一般", chaotic: "制度混乱" },
  office: { forced: "强制坐班", flexible: "支持弹性办公", remote: "支持远程办公" },
  travel: { frequent: "频繁出差", sometimes: "偶尔出差", rare: "极少出差" },
  locationStability: { stable: "工作地点稳定", average: "工作地点基本稳定", frequent: "工作地点频繁变动" },
  savings: { lt1: "存款不足 1 个月", "1to3": "存款可支撑 1–3 个月", "3to6": "存款可支撑 3–6 个月", "6to12": "存款可支撑 6–12 个月", gt12: "存款可支撑 12 个月以上" },
  debt: { high: "负债压力高", medium: "负债压力中等", low: "负债压力低" }
} as const;

type LabelKey = keyof typeof LABELS;
type Dict = Record<string, string>;

function labelOf(key: LabelKey, value: string): string {
  return (LABELS[key] as Dict)[value] ?? value;
}

function signed(value: number): string {
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${Math.abs(value)}`;
  return "0";
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(10, Math.round(value)));
}

function formatMoney(value: number): string {
  return new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 }).format(value);
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, "");
}

function salaryBase(city: string, salary: number): { score: number; label: string; cityName: string } {
  const config = SCORING_RULES.salaryBase[city as keyof typeof SCORING_RULES.salaryBase];
  for (let index = 0; index < 3; index += 1) {
    const [upper, score, label] = config.steps[index];
    if (salary < upper) return { score, label, cityName: config.name };
  }
  const [finalUpper, finalScore, finalStepLabel] = config.steps[3];
  if (salary <= finalUpper) return { score: finalScore, label: finalStepLabel, cityName: config.name };
  const finalLabel = city === "tier1" ? "25k 以上" : city === "newTier1" ? "18k 以上" : city === "tier2" ? "14k 以上" : "10k 以上";
  return { score: 10, label: finalLabel, cityName: config.name };
}

function scoreSalary(answer: AppState["answers"]["salary"]): { score: number; reason: string } {
  const city = answer.city!;
  const salary = answer.salary!;
  const base = salaryBase(city, salary);
  const market = SCORING_RULES.salary.market[answer.market as keyof typeof SCORING_RULES.salary.market];
  const bonus = (answer.bonusMonths ?? 0) >= SCORING_RULES.salary.bonusAtLeastMonths ? SCORING_RULES.salary.bonus : 0;
  const insured = answer.insured === "yes" ? SCORING_RULES.salary.insured : 0;
  const overtime = answer.overtimePaid === "yes" ? SCORING_RULES.salary.overtimePaid : 0;
  const score = clampScore(base.score + market + bonus + insured + overtime);
  const reason =
    `${base.cityName}月薪 ${formatMoney(salary)} 元，处于“${base.label}”档，基础 ${base.score} 分；` +
    `同岗${labelOf("market", answer.market!)} ${signed(market)} 分，年终奖 ${formatNumber(answer.bonusMonths!)} 个月 ${signed(bonus)} 分，` +
    `五险一金${answer.insured === "yes" ? "足额" : "未足额"} ${signed(insured)} 分，加班${answer.overtimePaid === "yes" ? "有" : "无"}补偿 ${signed(overtime)} 分；` +
    `最终 ${score}/10 分。`;
  return { score, reason };
}

function scoreCommute(answer: AppState["answers"]["commute"]): { score: number; reason: string } {
  const minutes = answer.minutes!;
  const steps = SCORING_RULES.commute.minutes;
  let base: number = SCORING_RULES.commute.defaultScore;
  let band: string = SCORING_RULES.commute.defaultLabel;
  for (const [upper, value, label] of steps) {
    if (minutes <= upper) {
      base = value;
      band = label;
      break;
    }
  }
  const flexible = answer.flexible === "yes" ? SCORING_RULES.commute.flexible : 0;
  const rent = (answer.rentRatio ?? 0) > SCORING_RULES.commute.rentThreshold ? SCORING_RULES.commute.rentPenalty : 0;
  const score = clampScore(base + flexible + rent);
  const reason =
    `单程通勤 ${formatNumber(minutes)} 分钟，${labelOf("transport", answer.transport!)}，属于“${band}”档，基础 ${base} 分；` +
    `${answer.flexible === "yes" ? "支持弹性或远程办公" : "不支持弹性或远程办公"} ${signed(flexible)} 分，` +
    `房租占收入 ${formatNumber(answer.rentRatio!)}% ${signed(rent)} 分；最终 ${score}/10 分。`;
  return { score, reason };
}

function scoreWorkload(answer: AppState["answers"]["workload"]): { score: number; reason: string } {
  const hours = answer.weeklyHours!;
  const steps = SCORING_RULES.workload.hours;
  let base: number = SCORING_RULES.workload.defaultScore;
  let band: string = SCORING_RULES.workload.defaultLabel;
  for (const [upper, value, label] of steps) {
    if (hours <= upper) {
      base = value;
      band = label;
      break;
    }
  }
  const weekend = answer.weekendOvertime === "frequent" ? SCORING_RULES.workload.weekendFrequent : 0;
  const holiday = answer.holidayOvertime === "frequent" ? SCORING_RULES.workload.holidayFrequent : 0;
  const leave = answer.compensatoryLeave === "yes" ? SCORING_RULES.workload.compensatoryLeave : 0;
  const onCall = answer.onCall === "yes" ? SCORING_RULES.workload.onCall : 0;
  const score = clampScore(base + weekend + holiday + leave + onCall);
  const reason =
    `平均每周工作 ${formatNumber(hours)} 小时，属于“${band}”档，基础 ${base} 分；` +
    `周末${answer.weekendOvertime === "frequent" ? "频繁加班" : "加班频率未达频繁"} ${signed(weekend)} 分，` +
    `节假日${answer.holidayOvertime === "frequent" ? "频繁加班" : "加班频率未达频繁"} ${signed(holiday)} 分，` +
    `${answer.compensatoryLeave === "yes" ? "有调休" : "无调休"} ${signed(leave)} 分，${answer.onCall === "yes" ? "需要随时待命" : "不需要随时待命"} ${signed(onCall)} 分；最终 ${score}/10 分。`;
  return { score, reason };
}

function scoreGrowth(answer: AppState["answers"]["growth"]): { score: number; reason: string } {
  const rules = SCORING_RULES.growth;
  const training = rules.training[answer.training as keyof typeof rules.training];
  const promotion = rules.promotion[answer.promotion as keyof typeof rules.promotion];
  const newBusiness = rules.newBusiness[answer.newBusiness as keyof typeof rules.newBusiness];
  const transfer = rules.transferability[answer.transferability as keyof typeof rules.transferability];
  const raw = training + promotion + newBusiness + transfer;
  const score = clampScore((raw / rules.rawMax) * 10);
  const strengths: string[] = [];
  const gaps: string[] = [];
  const push = (value: number, positive: string, negative: string) => (value > 0 ? strengths : gaps).push(value > 0 ? positive : negative);
  push(training, labelOf("training", answer.training!), labelOf("training", answer.training!));
  push(promotion, labelOf("promotion", answer.promotion!), labelOf("promotion", answer.promotion!));
  push(newBusiness, labelOf("newBusiness", answer.newBusiness!), labelOf("newBusiness", answer.newBusiness!));
  push(transfer, labelOf("transferability", answer.transferability!), labelOf("transferability", answer.transferability!));
  const detail = [
    gaps.length ? `短板是${gaps.join("、")}` : "四项均非短板",
    strengths.length ? `优势是${strengths.join("、")}` : "暂无明显优势项"
  ].join("；");
  return {
    score,
    reason: `${detail}。原始累计 ${raw}/${rules.rawMax} 分，按成长规则归一化后为 ${score}/10 分。`
  };
}

function scoreLeadership(answer: AppState["answers"]["leadership"]): { score: number; reason: string } {
  const rules = SCORING_RULES.leadership;
  const style = rules.style[answer.style as keyof typeof rules.style];
  const team = rules.team[answer.team as keyof typeof rules.team];
  const cooperation = rules.cooperation[answer.cooperation as keyof typeof rules.cooperation];
  const score = clampScore(rules.base + style + team + cooperation);
  return {
    score,
    reason:
      `基准 ${rules.base} 分；${labelOf("style", answer.style!)} ${signed(style)} 分，` +
      `${labelOf("team", answer.team!)} ${signed(team)} 分，${labelOf("cooperation", answer.cooperation!)} ${signed(cooperation)} 分；最终 ${score}/10 分。`
  };
}

function scoreEmotion(answer: AppState["answers"]["emotion"]): { score: number; reason: string } {
  const rules = SCORING_RULES.emotion;
  const resistance = rules.resistance[answer.resistance as keyof typeof rules.resistance];
  const anxiety = rules.anxiety[answer.anxiety as keyof typeof rules.anxiety];
  const achievement = rules.achievement[answer.achievement as keyof typeof rules.achievement];
  const recovery = rules.recovery[answer.recovery as keyof typeof rules.recovery];
  const raw = resistance + anxiety + achievement + recovery;
  const score = clampScore(((raw - rules.rawMin) / (rules.rawMax - rules.rawMin)) * 10);
  const positives: string[] = [];
  const negatives: string[] = [];
  const neutrals: string[] = [];
  const parts: Array<[number, string]> = [
    [resistance, labelOf("resistance", answer.resistance!)],
    [anxiety, labelOf("anxiety", answer.anxiety!)],
    [achievement, labelOf("achievement", answer.achievement!)],
    [recovery, labelOf("recovery", answer.recovery!)]
  ];
  parts.forEach(([value, text]) => {
    const item = `${text}（${signed(value)}）`;
    if (value > 0) positives.push(item);
    else if (value < 0) negatives.push(item);
    else neutrals.push(text);
  });
  const prefix = [
    resistance === -3 ? "每天抗拒上班" : "",
    anxiety === -3 ? "频繁焦虑" : ""
  ].filter(Boolean);
  return {
    score,
    reason:
      `${prefix.length ? `${prefix.join("且")}；` : ""}` +
      `${negatives.length ? `明显消耗：${negatives.join("、")}` : "没有达到扣分线的情绪消耗"}；` +
      `${positives.length ? `积极支持：${positives.join("、")}` : "缺少积极体验加分"}；` +
      `${neutrals.length ? `中性项：${neutrals.join("、")}。` : ""}原始分 ${raw}，归一化后 ${score}/10 分。`
  };
}

function scoreStability(answer: AppState["answers"]["stability"]): { score: number; reason: string } {
  const r = SCORING_RULES.stability;
  const industry = r.industry[answer.industry as keyof typeof r.industry];
  const layoff = r.layoffRisk[answer.layoffRisk as keyof typeof r.layoffRisk];
  const arrears = r.arrears[answer.arrears as keyof typeof r.arrears];
  const governance = r.governance[answer.governance as keyof typeof r.governance];
  const score = clampScore(r.base + industry + layoff + arrears + governance);
  return {
    score,
    reason:
      `基准 ${r.base} 分；${labelOf("industry", answer.industry!)} ${signed(industry)} 分，${labelOf("layoffRisk", answer.layoffRisk!)} ${signed(layoff)} 分，` +
      `${labelOf("arrears", answer.arrears!)} ${signed(arrears)} 分，${labelOf("governance", answer.governance!)} ${signed(governance)} 分；最终 ${score}/10 分。`
  };
}

function scoreLocation(answer: AppState["answers"]["location"]): { score: number; reason: string } {
  const r = SCORING_RULES.location;
  const office = r.office[answer.office as keyof typeof r.office];
  const travel = r.travel[answer.travel as keyof typeof r.travel];
  const stability = r.stability[answer.stability as keyof typeof r.stability];
  const score = clampScore(r.base + office + travel + stability);
  return {
    score,
    reason:
      `基准 ${r.base} 分；${labelOf("office", answer.office!)} ${signed(office)} 分，${labelOf("travel", answer.travel!)} ${signed(travel)} 分，` +
      `${labelOf("locationStability", answer.stability!)} ${signed(stability)} 分；最终 ${score}/10 分。`
  };
}

function scoreFinance(answer: AppState["answers"]["finance"]): { score: number; reason: string } {
  const r = SCORING_RULES.finance;
  const savings = r.savings[answer.savings as keyof typeof r.savings];
  const debt = r.debt[answer.debt as keyof typeof r.debt];
  const side = answer.sideIncome === "yes" ? r.sideIncome : 0;
  const family = answer.familySupport === "yes" ? r.familySupport : 0;
  const score = clampScore(savings + debt + side + family);
  return {
    score,
    reason:
      `${labelOf("savings", answer.savings!)}，基础 ${savings} 分；${labelOf("debt", answer.debt!)} ${signed(debt)} 分，` +
      `${answer.sideIncome === "yes" ? "有副业收入" : "没有副业收入"} ${signed(side)} 分，家庭${answer.familySupport === "yes" ? "支持" : "不支持"} ${signed(family)} 分；最终 ${score}/10 分。`
  };
}

export function calculateDimension(id: DimensionId, answers: AnswerMap): { score: number | null; reason: string } {
  if (!isDimensionComplete(id, answers)) {
    return { score: null, reason: "完成本维度全部输入后，系统会自动给出分数与理由。" };
  }
  switch (id) {
    case "salary":
      return scoreSalary(answers.salary);
    case "commute":
      return scoreCommute(answers.commute);
    case "workload":
      return scoreWorkload(answers.workload);
    case "growth":
      return scoreGrowth(answers.growth);
    case "leadership":
      return scoreLeadership(answers.leadership);
    case "emotion":
      return scoreEmotion(answers.emotion);
    case "stability":
      return scoreStability(answers.stability);
    case "location":
      return scoreLocation(answers.location);
    case "finance":
      return scoreFinance(answers.finance);
  }
}

export function normalizeWeights(order: DimensionId[], weights: Record<DimensionId, Importance>): Record<DimensionId, number> {
  const total = order.reduce((sum, id) => sum + weights[id], 0);
  const result = Object.fromEntries(DIMENSION_IDS.map((id) => [id, 0])) as Record<DimensionId, number>;
  if (total <= 0) return result;

  const entries = order.map((id, index) => {
    const exact = (weights[id] / total) * 1000;
    const base = Math.floor(exact);
    return { id, index, base, remainder: exact - base };
  });
  let remaining = 1000 - entries.reduce((sum, entry) => sum + entry.base, 0);
  [...entries]
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index)
    .forEach((entry) => {
      if (remaining > 0) {
        entry.base += 1;
        remaining -= 1;
      }
    });
  entries.forEach((entry) => {
    result[entry.id] = entry.base / 10;
  });
  return result;
}

export function roundOne(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

export function getTier(total: number): TierKey {
  if (total >= 80) return "retain";
  if (total >= 60) return "observe";
  if (total >= 40) return "plan";
  return "leave";
}

export interface DimensionResult {
  id: DimensionId;
  name: string;
  score: number | null;
  maxScore: 10;
  reason: string;
  weight: Importance;
  normalizedWeight: number;
  contribution: number | null;
  isLowScore: boolean;
}

export interface DiagnosisItem {
  id: DimensionId;
  name: string;
  score: number;
  weight: Importance;
  contribution: number;
  tags: DiagnosisTag[];
  reason: string;
}

export interface Assessment {
  status: AssessmentStatus;
  results: DimensionResult[];
  totalWeight: number;
  normalizedWeights: Record<DimensionId, number>;
  completedCount: number;
  allComplete: boolean;
  total: number | null;
  tier: TierKey | null;
  diagnosis: DiagnosisItem[];
  advice: string;
}

function buildAdvice(status: AssessmentStatus, tier: TierKey | null, diagnosis: DiagnosisItem[], vetoes: string[]): string {
  if (status === "incomplete") return "完成全部 9 个维度后，会结合你的重要性排序生成行动建议。";
  if (status === "no-weight") return "至少给一个维度设置非零重要性，系统才能计算真正属于你的加权结果。";
  const first = diagnosis[0]?.name;
  if (vetoes.length > 0) {
    return first
      ? `先处理已勾选的一票否决风险，再围绕【${first}】设定止损边界与退出时间表，不必等待总分改善。`
      : "先处理已勾选的一票否决风险，优先保障身心健康与合法权益，再决定离开的节奏。";
  }
  if (tier === "leave") {
    return first
      ? `建议把【${first}】列为第一止损项，立即做好财务安全垫、求职与交接计划；若风险持续，尽快离开。`
      : "建议立即制定离职时间表，先守住身心健康与基本保障，再启动求职和交接。";
  }
  if (tier === "plan") {
    return first
      ? `建议优先尝试在当前岗位内改善【${first}】；若 3–6 个月内无实质变化，再启动外部机会搜寻。`
      : "建议先用 1–2 个月验证关键问题能否改善，并同步更新简历与市场定位。";
  }
  if (tier === "observe") {
    return first
      ? `建议围绕【${first}】设定一个 3 个月内可验证的改善目标，同时每季度观察外部机会；目标落空再考虑跳槽。`
      : "建议暂时留存，用 3 个月记录关键维度的变化，同时保持对市场机会的低频观察。";
  }
  return first
    ? `整体值得留存；建议主动为【${first}】争取可量化的改善，并在下一次复盘时检查是否持续向好。`
    : "建议继续留存，把当前优势转化为长期筹码，并每半年复盘一次去留条件是否变化。";
}

export function evaluateAssessment(state: AppState): Assessment {
  const normalizedWeights = normalizeWeights(state.order, state.weights);
  const totalWeight = state.order.reduce((sum, id) => sum + state.weights[id], 0);
  const allComplete = state.order.every((id) => isDimensionComplete(id, state.answers));
  const completedCount = state.order.filter((id) => isDimensionComplete(id, state.answers)).length;
  const status: AssessmentStatus = totalWeight <= 0 ? "no-weight" : allComplete ? "ready" : "incomplete";

  const rawResults = state.order.map((id) => {
    const calculated = calculateDimension(id, state.answers);
    const weight = state.weights[id];
    const contribution =
      calculated.score !== null && totalWeight > 0 ? (calculated.score / 10) * (weight / totalWeight) * 100 : null;
    return {
      id,
      name: DIMENSION_METAS[id].name,
      score: calculated.score,
      maxScore: 10 as const,
      reason: calculated.reason,
      weight,
      normalizedWeight: normalizedWeights[id],
      contribution,
      isLowScore: calculated.score !== null && calculated.score <= 4
    };
  });

  const results = rawResults.map((item) => ({
    ...item,
    contribution: item.contribution === null ? null : roundOne(item.contribution)
  }));

  const rawTotal =
    status === "ready" ? rawResults.reduce((sum, item) => sum + (item.contribution ?? 0), 0) : null;
  const total = rawTotal === null ? null : roundOne(rawTotal);
  const tier = total === null ? null : getTier(total);

  let diagnosis: DiagnosisItem[] = [];
  if (status === "ready") {
    const lowestContribution = [...rawResults]
      .filter((item) => item.weight > 0 && item.contribution !== null)
      .sort((a, b) => (a.contribution ?? 0) - (b.contribution ?? 0) || state.order.indexOf(a.id) - state.order.indexOf(b.id))
      .slice(0, 3)
      .map((item) => item.id);
    const contributionSet = new Set(lowestContribution);
    diagnosis = rawResults
      .filter((item) => (item.score !== null && item.score <= 4) || contributionSet.has(item.id))
      .map((item) => {
        const tags: DiagnosisTag[] = [];
        if (item.score !== null && item.score <= 4) tags.push("low-score");
        if (contributionSet.has(item.id)) tags.push("low-contribution");
        return {
          id: item.id,
          name: item.name,
          score: item.score ?? 0,
          weight: item.weight,
          contribution: roundOne(item.contribution ?? 0),
          tags,
          reason: item.reason
        };
      });
  }

  return {
    status,
    results,
    totalWeight,
    normalizedWeights,
    completedCount,
    allComplete,
    total,
    tier,
    diagnosis,
    advice: buildAdvice(status, tier, diagnosis, state.vetoes)
  };
}
