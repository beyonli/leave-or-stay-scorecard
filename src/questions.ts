export const DIMENSION_IDS = [
  "salary",
  "commute",
  "workload",
  "growth",
  "leadership",
  "emotion",
  "stability",
  "location",
  "finance"
] as const;

export type DimensionId = (typeof DIMENSION_IDS)[number];
export type Importance = 0 | 1 | 2 | 3 | 4;
export type OptionValue = string;
export type AnswerValue = string | number | null;

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
}

interface FieldBase {
  key: string;
  label: string;
  help?: string;
}

export interface SelectField extends FieldBase {
  type: "select";
  options: SelectOption[];
  placeholder: string;
}

export interface SegmentedField extends FieldBase {
  type: "segmented";
  options: SelectOption[];
}

export interface NumberField extends FieldBase {
  type: "number";
  min: number;
  max: number;
  step: number;
  unit: string;
  placeholder: string;
  inputMode?: "decimal" | "numeric";
}

export type FieldConfig = SelectField | SegmentedField | NumberField;

export interface SalaryAnswer {
  city: string | null;
  salary: number | null;
  market: string | null;
  bonusMonths: number | null;
  insured: string | null;
  overtimePaid: string | null;
}

export interface CommuteAnswer {
  minutes: number | null;
  transport: string | null;
  flexible: string | null;
  rentRatio: number | null;
}

export interface WorkloadAnswer {
  weeklyHours: number | null;
  weekendOvertime: string | null;
  holidayOvertime: string | null;
  compensatoryLeave: string | null;
  onCall: string | null;
}

export interface GrowthAnswer {
  training: string | null;
  promotion: string | null;
  newBusiness: string | null;
  transferability: string | null;
}

export interface LeadershipAnswer {
  style: string | null;
  team: string | null;
  cooperation: string | null;
}

export interface EmotionAnswer {
  resistance: string | null;
  anxiety: string | null;
  achievement: string | null;
  recovery: string | null;
}

export interface StabilityAnswer {
  industry: string | null;
  layoffRisk: string | null;
  arrears: string | null;
  governance: string | null;
}

export interface LocationAnswer {
  office: string | null;
  travel: string | null;
  stability: string | null;
}

export interface FinanceAnswer {
  savings: string | null;
  debt: string | null;
  sideIncome: string | null;
  familySupport: string | null;
}

export interface AnswerMap {
  salary: SalaryAnswer;
  commute: CommuteAnswer;
  workload: WorkloadAnswer;
  growth: GrowthAnswer;
  leadership: LeadershipAnswer;
  emotion: EmotionAnswer;
  stability: StabilityAnswer;
  location: LocationAnswer;
  finance: FinanceAnswer;
}

export type AnswerFor<K extends DimensionId> = AnswerMap[K];
export type WeightMap = Record<DimensionId, Importance>;

export interface DimensionMeta {
  id: DimensionId;
  name: string;
  question: string;
  fields: FieldConfig[];
}

export const VETO_ITEMS = [
  { id: "veto-1", text: "公司长期拖欠薪资、不交社保，存在违反劳动法情况；" },
  { id: "veto-2", text: "职场存在严重霸凌、PUA 或持续身心健康损害；" },
  { id: "veto-3", text: "岗位即将被彻底淘汰，完全无发展空间，且公司持续裁员；" },
  { id: "veto-4", text: "工作严重透支身体健康，已引发持续性疾病或重度焦虑抑郁。" }
] as const;

export type VetoId = (typeof VETO_ITEMS)[number]["id"];

export interface AppState {
  order: DimensionId[];
  weights: WeightMap;
  answers: AnswerMap;
  vetoes: VetoId[];
}

export const IMPORTANCE_OPTIONS: ReadonlyArray<{
  value: Importance;
  label: string;
  short: string;
}> = [
  { value: 0, label: "不考虑", short: "0" },
  { value: 1, label: "一般", short: "1" },
  { value: 2, label: "重要", short: "2" },
  { value: 3, label: "非常重要", short: "3" },
  { value: 4, label: "决定性", short: "4" }
];

export function getVetoText(id: VetoId): string {
  return VETO_ITEMS.find((item) => item.id === id)?.text ?? "";
}

const yesNo = (yes: string, no: string): SelectOption[] => [
  { value: "yes", label: yes },
  { value: "no", label: no }
];

export const DIMENSION_METAS: Record<DimensionId, DimensionMeta> = {
  salary: {
    id: "salary",
    name: "薪资回报",
    question: "这份收入，放在你所在的城市和岗位里处于什么水平？",
    fields: [
      {
        key: "city",
        type: "select",
        label: "城市等级",
        placeholder: "请选择城市等级",
        options: [
          { value: "tier1", label: "一线城市" },
          { value: "newTier1", label: "新一线城市" },
          { value: "tier2", label: "二线城市" },
          { value: "tier3", label: "三线及以下" }
        ]
      },
      {
        key: "salary",
        type: "number",
        label: "税前月薪",
        min: 0,
        max: 1_000_000,
        step: 500,
        unit: "元 / 月",
        placeholder: "例如 12000",
        inputMode: "decimal"
      },
      {
        key: "market",
        type: "segmented",
        label: "同岗市场分位",
        options: [
          { value: "below", label: "低于市场" },
          { value: "equal", label: "基本持平" },
          { value: "above", label: "高于市场" }
        ]
      },
      {
        key: "bonusMonths",
        type: "number",
        label: "年终奖月数",
        min: 0,
        max: 24,
        step: 0.5,
        unit: "个月",
        placeholder: "没有填 0",
        inputMode: "decimal"
      },
      {
        key: "insured",
        type: "segmented",
        label: "五险一金",
        options: yesNo("足额缴纳", "未足额缴纳")
      },
      {
        key: "overtimePaid",
        type: "segmented",
        label: "加班补偿",
        options: yesNo("有补偿", "无补偿")
      }
    ]
  },
  commute: {
    id: "commute",
    name: "通勤与生活成本",
    question: "每天花在路上的时间和居住成本，是否在持续挤压生活？",
    fields: [
      {
        key: "minutes",
        type: "number",
        label: "单程通勤时间",
        min: 0,
        max: 300,
        step: 5,
        unit: "分钟",
        placeholder: "例如 40",
        inputMode: "numeric"
      },
      {
        key: "transport",
        type: "select",
        label: "主要交通方式",
        help: "交通方式用于补充说明，不额外改变分数。",
        placeholder: "请选择交通方式",
        options: [
          { value: "active", label: "步行 / 骑行" },
          { value: "public", label: "公共交通" },
          { value: "car", label: "自驾" },
          { value: "mixed", label: "混合通勤" }
        ]
      },
      {
        key: "flexible",
        type: "segmented",
        label: "弹性或远程办公",
        options: yesNo("支持弹性 / 远程", "不支持")
      },
      {
        key: "rentRatio",
        type: "number",
        label: "房租占月收入比例",
        min: 0,
        max: 100,
        step: 1,
        unit: "%",
        placeholder: "例如 25",
        inputMode: "numeric"
      }
    ]
  },
  workload: {
    id: "workload",
    name: "工作强度与作业量",
    question: "这份工作的工时、加班和待命状态，身体能否长期承受？",
    fields: [
      {
        key: "weeklyHours",
        type: "number",
        label: "平均每周工作小时",
        min: 0,
        max: 168,
        step: 0.5,
        unit: "小时 / 周",
        placeholder: "例如 47.5",
        inputMode: "decimal"
      },
      {
        key: "weekendOvertime",
        type: "segmented",
        label: "周末加班频率",
        options: [
          { value: "none", label: "没有" },
          { value: "sometimes", label: "偶尔" },
          { value: "frequent", label: "频繁" }
        ]
      },
      {
        key: "holidayOvertime",
        type: "segmented",
        label: "节假日加班频率",
        options: [
          { value: "none", label: "没有" },
          { value: "sometimes", label: "偶尔" },
          { value: "frequent", label: "频繁" }
        ]
      },
      {
        key: "compensatoryLeave",
        type: "segmented",
        label: "加班后是否可调休",
        options: yesNo("有调休", "无调休")
      },
      {
        key: "onCall",
        type: "segmented",
        label: "是否需要随时待命",
        options: yesNo("需要", "不需要")
      }
    ]
  },
  growth: {
    id: "growth",
    name: "个人成长与前景",
    question: "再工作一两年，你会积累更值钱的能力，还是只是重复消耗？",
    fields: [
      {
        key: "training",
        type: "segmented",
        label: "培训频率",
        options: [
          { value: "none", label: "没有" },
          { value: "sometimes", label: "偶尔" },
          { value: "regular", label: "定期" }
        ]
      },
      {
        key: "promotion",
        type: "select",
        label: "预期晋升周期",
        placeholder: "请选择晋升周期",
        options: [
          { value: "none", label: "没有晋升通道" },
          { value: "over3y", label: "3 年以上" },
          { value: "1to3y", label: "1–3 年" },
          { value: "within1y", label: "1 年以内" }
        ]
      },
      {
        key: "newBusiness",
        type: "segmented",
        label: "接触新业务的机会",
        options: [
          { value: "none", label: "没有" },
          { value: "sometimes", label: "偶尔" },
          { value: "continuous", label: "持续" }
        ]
      },
      {
        key: "transferability",
        type: "segmented",
        label: "技能可迁移性",
        options: [
          { value: "low", label: "低" },
          { value: "medium", label: "中" },
          { value: "high", label: "高" }
        ]
      }
    ]
  },
  leadership: {
    id: "leadership",
    name: "直属领导与团队氛围",
    question: "每天与你共事的人，是在成就你，还是让你持续防御和消耗？",
    fields: [
      {
        key: "style",
        type: "segmented",
        label: "直属领导风格",
        options: [
          { value: "supportive", label: "支持赋能" },
          { value: "average", label: "一般" },
          { value: "abusive", label: "PUA / 打压" }
        ]
      },
      {
        key: "team",
        type: "segmented",
        label: "团队氛围",
        options: [
          { value: "mutual", label: "互助" },
          { value: "flat", label: "平淡" },
          { value: "conflict", label: "内斗" }
        ]
      },
      {
        key: "cooperation",
        type: "segmented",
        label: "同事配合度",
        options: [
          { value: "good", label: "好" },
          { value: "average", label: "一般" },
          { value: "poor", label: "差" }
        ]
      }
    ]
  },
  emotion: {
    id: "emotion",
    name: "情绪价值与工作体验",
    question: "不考虑薪水，这份工作让你每天醒来时是什么感受？",
    fields: [
      {
        key: "resistance",
        type: "segmented",
        label: "上班抗拒程度",
        options: [
          { value: "none", label: "不抗拒" },
          { value: "sometimes", label: "偶尔抗拒" },
          { value: "daily", label: "每天抗拒" }
        ]
      },
      {
        key: "anxiety",
        type: "segmented",
        label: "工作焦虑频率",
        options: [
          { value: "none", label: "几乎没有" },
          { value: "sometimes", label: "偶尔" },
          { value: "frequent", label: "频繁" }
        ]
      },
      {
        key: "achievement",
        type: "segmented",
        label: "成就感",
        options: [
          { value: "yes", label: "经常有" },
          { value: "sometimes", label: "偶尔有" },
          { value: "none", label: "没有" }
        ]
      },
      {
        key: "recovery",
        type: "segmented",
        label: "下班后恢复精力所需时间",
        options: [
          { value: "lt1h", label: "1 小时内" },
          { value: "1to2h", label: "1–2 小时" },
          { value: "gt2h", label: "2 小时以上" }
        ]
      }
    ]
  },
  stability: {
    id: "stability",
    name: "公司稳定性与保障",
    question: "这份工作本身，以及它背后的公司，能不能给你基本的安全感？",
    fields: [
      {
        key: "industry",
        type: "segmented",
        label: "行业前景",
        options: [
          { value: "good", label: "好" },
          { value: "flat", label: "平" },
          { value: "poor", label: "差" }
        ]
      },
      {
        key: "layoffRisk",
        type: "segmented",
        label: "裁员风险",
        options: [
          { value: "low", label: "低" },
          { value: "medium", label: "中" },
          { value: "high", label: "高" }
        ]
      },
      {
        key: "arrears",
        type: "segmented",
        label: "是否拖欠薪资或社保",
        options: [
          { value: "no", label: "没有拖欠" },
          { value: "yes", label: "存在拖欠" }
        ]
      },
      {
        key: "governance",
        type: "segmented",
        label: "制度规范程度",
        options: [
          { value: "good", label: "完善" },
          { value: "average", label: "一般" },
          { value: "chaotic", label: "混乱" }
        ]
      }
    ]
  },
  location: {
    id: "location",
    name: "工作地点自由度",
    question: "工作的地点和差旅安排，是为你服务，还是你必须被动适应？",
    fields: [
      {
        key: "office",
        type: "segmented",
        label: "坐班要求",
        options: [
          { value: "forced", label: "强制坐班" },
          { value: "flexible", label: "弹性办公" },
          { value: "remote", label: "远程办公" }
        ]
      },
      {
        key: "travel",
        type: "segmented",
        label: "出差频率",
        options: [
          { value: "frequent", label: "频繁" },
          { value: "sometimes", label: "偶尔" },
          { value: "rare", label: "极少" }
        ]
      },
      {
        key: "stability",
        type: "segmented",
        label: "地点稳定性",
        options: [
          { value: "stable", label: "稳定" },
          { value: "average", label: "一般" },
          { value: "frequent", label: "频繁变动" }
        ]
      }
    ]
  },
  finance: {
    id: "finance",
    name: "家庭经济压力与离职容错率",
    question: "如果明天失去这份收入，你的生活能平稳支撑多久？",
    fields: [
      {
        key: "savings",
        type: "segmented",
        label: "存款可支撑月数",
        options: [
          { value: "lt1", label: "不足 1 个月" },
          { value: "1to3", label: "1–3 个月" },
          { value: "3to6", label: "3–6 个月" },
          { value: "6to12", label: "6–12 个月" },
          { value: "gt12", label: "12 个月以上" }
        ]
      },
      {
        key: "debt",
        type: "segmented",
        label: "负债压力",
        options: [
          { value: "high", label: "高" },
          { value: "medium", label: "中" },
          { value: "low", label: "低" }
        ]
      },
      {
        key: "sideIncome",
        type: "segmented",
        label: "是否有副业收入",
        options: yesNo("有副业", "没有副业")
      },
      {
        key: "familySupport",
        type: "segmented",
        label: "家庭是否支持你的职业选择",
        options: yesNo("支持", "不支持")
      }
    ]
  }
};

export const DIMENSION_ORDER: DimensionId[] = [...DIMENSION_IDS];

export const INITIAL_WEIGHTS: WeightMap = {
  salary: 4,
  commute: 2,
  workload: 3,
  growth: 4,
  leadership: 3,
  emotion: 3,
  stability: 3,
  location: 2,
  finance: 3
};

export function createEmptyAnswers(): AnswerMap {
  return {
    salary: { city: null, salary: null, market: null, bonusMonths: null, insured: null, overtimePaid: null },
    commute: { minutes: null, transport: null, flexible: null, rentRatio: null },
    workload: {
      weeklyHours: null,
      weekendOvertime: null,
      holidayOvertime: null,
      compensatoryLeave: null,
      onCall: null
    },
    growth: { training: null, promotion: null, newBusiness: null, transferability: null },
    leadership: { style: null, team: null, cooperation: null },
    emotion: { resistance: null, anxiety: null, achievement: null, recovery: null },
    stability: { industry: null, layoffRisk: null, arrears: null, governance: null },
    location: { office: null, travel: null, stability: null },
    finance: { savings: null, debt: null, sideIncome: null, familySupport: null }
  };
}

export function createInitialState(): AppState {
  return {
    order: [...DIMENSION_ORDER],
    weights: { ...INITIAL_WEIGHTS },
    answers: createEmptyAnswers(),
    vetoes: []
  };
}

export function isValidFieldValue(field: FieldConfig, value: unknown): value is string | number {
  if (field.type === "number") {
    return typeof value === "number" && Number.isFinite(value) && value >= field.min && value <= field.max;
  }
  return typeof value === "string" && field.options.some((option) => option.value === value);
}

export function isDimensionComplete(id: DimensionId, answers: AnswerMap): boolean {
  const meta = DIMENSION_METAS[id];
  const record = answers[id] as unknown as Record<string, AnswerValue>;
  return meta.fields.every((field) => isValidFieldValue(field, record[field.key]));
}
