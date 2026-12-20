import { describe, expect, it } from "vitest";
import {
  createInitialState,
  type AnswerMap,
  type AppState,
  type Importance
} from "./questions";
import {
  calculateDimension,
  evaluateAssessment,
  getTier,
  normalizeWeights,
  roundOne
} from "./scoring";

const COMPLETE_ANSWERS: AnswerMap = {
  salary: { city: "tier1", salary: 8000, market: "equal", bonusMonths: 0, insured: "no", overtimePaid: "no" },
  commute: { minutes: 45, transport: "public", flexible: "no", rentRatio: 30 },
  workload: { weeklyHours: 45, weekendOvertime: "none", holidayOvertime: "none", compensatoryLeave: "no", onCall: "no" },
  growth: { training: "regular", promotion: "within1y", newBusiness: "continuous", transferability: "high" },
  leadership: { style: "supportive", team: "mutual", cooperation: "good" },
  emotion: { resistance: "none", anxiety: "none", achievement: "yes", recovery: "lt1h" },
  stability: { industry: "good", layoffRisk: "low", arrears: "no", governance: "good" },
  location: { office: "flexible", travel: "rare", stability: "stable" },
  finance: { savings: "gt12", debt: "low", sideIncome: "yes", familySupport: "yes" }
};

function completeState(): AppState {
  return { ...createInitialState(), answers: structuredClone(COMPLETE_ANSWERS) };
}

function weightsOf(value: Importance): AppState["weights"] {
  return {
    salary: value,
    commute: value,
    workload: value,
    growth: value,
    leadership: value,
    emotion: value,
    stability: value,
    location: value,
    finance: value
  };
}

describe("薪资回报规则", () => {
  const noExtras = {
    city: "tier1",
    salary: 8000,
    market: "equal",
    bonusMonths: 0,
    insured: "no",
    overtimePaid: "no"
  };
  const tables: Array<[AnswerMap["salary"]["city"], number[]]> = [
    ["tier1", [7999, 8000, 11999, 12000, 17999, 18000, 24999, 25000, 25001]],
    ["newTier1", [5999, 6000, 8999, 9000, 12999, 13000, 17999, 18000, 18001]],
    ["tier2", [4499, 4500, 6999, 7000, 9999, 10000, 13999, 14000, 14001]],
    ["tier3", [3499, 3500, 4999, 5000, 6999, 7000, 9999, 10000, 10001]]
  ];

  it.each(tables)("按城市档位严格执行边界：%s", (city, salaries) => {
    const expected = [2, 4, 4, 6, 6, 8, 8, 8, 10];
    salaries.forEach((salary, index) => {
      const result = calculateDimension("salary", {
        ...COMPLETE_ANSWERS,
        salary: { ...noExtras, city, salary }
      });
      expect(result.score, `${city} @ ${salary}`).toBe(expected[index]);
    });
  });

  it("叠加市场、年终奖、五险一金和加班补偿后封顶 10", () => {
    const result = calculateDimension("salary", {
      ...COMPLETE_ANSWERS,
      salary: {
        city: "tier1",
        salary: 8000,
        market: "above",
        bonusMonths: 2,
        insured: "yes",
        overtimePaid: "yes"
      }
    });
    expect(result.score).toBe(9);
    expect(result.reason).toContain("一线城市月薪 8,000 元");
    expect(result.reason).toContain("高于市场 +2 分");
    expect(result.reason).toContain("年终奖 2 个月 +1 分");
  });

  it("低薪叠加负向调整后不会低于 0", () => {
    const result = calculateDimension("salary", {
      ...COMPLETE_ANSWERS,
      salary: { ...noExtras, city: "tier1", salary: 7999, market: "below" }
    });
    expect(result.score).toBe(0);
  });
});

describe("其他维度规则", () => {
  it("通勤分钟边界与弹性、房租调整准确", () => {
    const expected: Array<[number, number]> = [[30, 10], [31, 8], [45, 8], [46, 6], [60, 6], [61, 4], [90, 4], [91, 2]];
    expected.forEach(([minutes, score]) => {
      const result = calculateDimension("commute", {
        ...COMPLETE_ANSWERS,
        commute: { minutes, transport: "public", flexible: "no", rentRatio: 40 }
      });
      expect(result.score, `${minutes} 分钟`).toBe(score);
    });
    const adjusted = calculateDimension("commute", {
      ...COMPLETE_ANSWERS,
      commute: { minutes: 91, transport: "car", flexible: "yes", rentRatio: 41 }
    });
    expect(adjusted.score).toBe(2);
    expect(adjusted.reason).toContain("自驾");
    expect(adjusted.reason).toContain("+1 分");
    expect(adjusted.reason).toContain("−1 分");
  });

  it("工作强度边界与四项调整准确", () => {
    const expected: Array<[number, number]> = [[40, 10], [41, 8], [45, 8], [46, 6], [50, 6], [51, 4], [60, 4], [61, 2]];
    expected.forEach(([weeklyHours, score]) => {
      expect(
        calculateDimension("workload", {
          ...COMPLETE_ANSWERS,
          workload: { weeklyHours, weekendOvertime: "none", holidayOvertime: "none", compensatoryLeave: "no", onCall: "no" }
        }).score,
        `${weeklyHours} 小时`
      ).toBe(score);
    });
    const floor = calculateDimension("workload", {
      ...COMPLETE_ANSWERS,
      workload: { weeklyHours: 61, weekendOvertime: "frequent", holidayOvertime: "frequent", compensatoryLeave: "yes", onCall: "yes" }
    });
    expect(floor.score).toBe(0);
    expect(floor.reason).toContain("−2 分");
    expect(floor.reason).toContain("−1 分");
  });

  it("成长四项按 0–9 原始分归一化，极端值触底/触顶且理由指出短板", () => {
    const worst = calculateDimension("growth", {
      ...COMPLETE_ANSWERS,
      growth: { training: "none", promotion: "none", newBusiness: "none", transferability: "low" }
    });
    const best = calculateDimension("growth", {
      ...COMPLETE_ANSWERS,
      growth: { training: "regular", promotion: "within1y", newBusiness: "continuous", transferability: "high" }
    });
    const middle = calculateDimension("growth", {
      ...COMPLETE_ANSWERS,
      growth: { training: "regular", promotion: "over3y", newBusiness: "continuous", transferability: "medium" }
    });
    expect(worst.score).toBe(0);
    expect(worst.reason).toContain("短板");
    expect(worst.reason).toContain("没有培训");
    expect(best.score).toBe(10);
    expect(middle.score).toBe(7);
  });

  it("领导、情绪与稳定性严格按加减分并 clamp", () => {
    expect(calculateDimension("leadership", { ...COMPLETE_ANSWERS, leadership: { style: "supportive", team: "mutual", cooperation: "good" } }).score).toBe(10);
    expect(calculateDimension("leadership", { ...COMPLETE_ANSWERS, leadership: { style: "abusive", team: "conflict", cooperation: "poor" } }).score).toBe(0);

    const worstEmotion = calculateDimension("emotion", {
      ...COMPLETE_ANSWERS,
      emotion: { resistance: "daily", anxiety: "frequent", achievement: "none", recovery: "gt2h" }
    });
    expect(worstEmotion.score).toBe(0);
    expect(worstEmotion.reason).toContain("每天抗拒上班且频繁焦虑");
    expect(worstEmotion.reason).toContain("频繁焦虑（−3）");
    expect(
      calculateDimension("emotion", {
        ...COMPLETE_ANSWERS,
        emotion: { resistance: "none", anxiety: "none", achievement: "yes", recovery: "lt1h" }
      }).score
    ).toBe(10);

    const unsafe = calculateDimension("stability", {
      ...COMPLETE_ANSWERS,
      stability: { industry: "poor", layoffRisk: "high", arrears: "yes", governance: "chaotic" }
    });
    expect(unsafe.score).toBe(0);
    expect(unsafe.reason).toContain("存在拖欠薪资或社保 −5 分");
  });

  it("地点自由度与家庭经济容错率按规则计算", () => {
    expect(calculateDimension("location", { ...COMPLETE_ANSWERS, location: { office: "forced", travel: "frequent", stability: "frequent" } }).score).toBe(0);
    expect(calculateDimension("location", { ...COMPLETE_ANSWERS, location: { office: "remote", travel: "rare", stability: "average" } }).score).toBe(9);

    const worstFinance = calculateDimension("finance", {
      ...COMPLETE_ANSWERS,
      finance: { savings: "lt1", debt: "high", sideIncome: "no", familySupport: "no" }
    });
    expect(worstFinance.score).toBe(0);
    expect(worstFinance.reason).toContain("存款不足 1 个月");
    const capped = calculateDimension("finance", {
      ...COMPLETE_ANSWERS,
      finance: { savings: "gt12", debt: "low", sideIncome: "yes", familySupport: "yes" }
    });
    expect(capped.score).toBe(10);
  });
});

describe("加权模型、结论与诊断", () => {
  it("归一化权重以 0.1% 最大余数分配且合计 100%", () => {
    const state = createInitialState();
    const normalized = normalizeWeights(state.order, state.weights);
    const tenths = Object.values(normalized).reduce((sum, value) => sum + Math.round(value * 10), 0);
    expect(tenths).toBe(1000);
    expect(normalized.salary).toBe(14.9);
  });

  it("总分严格按加权公式计算并保留 1 位小数", () => {
    const assessment = evaluateAssessment(completeState());
    expect(assessment.status).toBe("ready");
    expect(assessment.total).toBe(85.9);
    expect(assessment.tier).toBe("retain");
    expect(assessment.diagnosis.map((item) => item.id)).toEqual(["salary", "commute", "location"]);
  });

  it("改变重要性等级会改变同一组答案的总分", () => {
    const first = completeState();
    const second = { ...completeState(), weights: weightsOf(1) };
    const firstTotal = evaluateAssessment(first).total;
    const secondTotal = evaluateAssessment(second).total;
    expect(firstTotal).toBe(85.9);
    expect(secondTotal).toBe(86.7);
    expect(firstTotal).not.toBe(secondTotal);
  });

  it("权重全部为 0 时不生成总分并给出专门状态", () => {
    const assessment = evaluateAssessment({ ...completeState(), weights: weightsOf(0) });
    expect(assessment.status).toBe("no-weight");
    expect(assessment.total).toBeNull();
    expect(assessment.tier).toBeNull();
    expect(assessment.advice).toContain("至少给一个维度设置非零重要性");
  });

  it("四档阈值与一位小数取整边界准确", () => {
    expect(getTier(0)).toBe("leave");
    expect(getTier(39.9)).toBe("leave");
    expect(getTier(40)).toBe("plan");
    expect(getTier(59.9)).toBe("plan");
    expect(getTier(60)).toBe("observe");
    expect(getTier(79.9)).toBe("observe");
    expect(getTier(80)).toBe("retain");
    expect(getTier(100)).toBe("retain");
    expect(roundOne(79.96)).toBe(80);
    expect(roundOne(79.94)).toBe(79.9);
  });

  it("低分诊断取 score≤4 与最低贡献 3 项的并集，并遵循拖拽顺序", () => {
    const state = completeState();
    state.order = ["location", "salary", "commute", "workload", "growth", "leadership", "emotion", "stability", "finance"];
    const assessment = evaluateAssessment(state);
    expect(assessment.diagnosis.map((item) => item.id)).toEqual(["location", "salary", "commute"]);
    expect(assessment.diagnosis[1].tags).toEqual(["low-score", "low-contribution"]);
    expect(assessment.advice).toContain("【工作地点自由度】");
  });

  it("零权重维度不参与最低贡献三项，但低分时仍进入诊断", () => {
    const state = completeState();
    state.weights.finance = 0;
    state.answers.finance = { savings: "lt1", debt: "high", sideIncome: "no", familySupport: "no" };
    const assessment = evaluateAssessment(state);
    expect(assessment.results.find((item) => item.id === "finance")?.contribution).toBe(0);
    expect(assessment.diagnosis.some((item) => item.id === "finance" && item.tags.includes("low-score"))).toBe(true);
    expect(assessment.diagnosis.filter((item) => item.tags.includes("low-contribution"))).toHaveLength(3);
  });

  it("一票否决不改变总分，但让行动建议优先处理风险", () => {
    const state = completeState();
    const before = evaluateAssessment(state);
    state.vetoes = ["veto-2"];
    const after = evaluateAssessment(state);
    expect(after.total).toBe(before.total);
    expect(after.tier).toBe(before.tier);
    expect(after.advice).toContain("一票否决风险");
  });

  it("未填写完整时不提前计算总分", () => {
    const assessment = evaluateAssessment(createInitialState());
    expect(assessment.status).toBe("incomplete");
    expect(assessment.total).toBeNull();
    expect(assessment.completedCount).toBe(0);
  });
});
