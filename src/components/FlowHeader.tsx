import type { AppRoute } from "../routing";
import { TIER_META, type Assessment } from "../scoring";
import { ArrowIcon, BrandMark, LockIcon } from "./Brand";

interface Props {
  route: Exclude<AppRoute, "home">;
  assessment: Assessment;
  onNavigate: (route: Exclude<AppRoute, "home">) => void;
  onHome: () => void;
}

export function FlowHeader({ route, assessment, onNavigate, onHome }: Props) {
  const tier = assessment.tier ? TIER_META[assessment.tier] : null;
  const steps: Array<{ route: Exclude<AppRoute, "home">; label: string; hint: string }> = [
    { route: "weights", label: "定重要性", hint: `总权重 ${assessment.totalWeight}` },
    { route: "questions", label: "填现状", hint: `已完成 ${assessment.completedCount}/9` },
    { route: "result", label: "看结果", hint: assessment.status === "ready" && tier ? `${assessment.total?.toFixed(1)} 分 · ${tier.label}` : "生成去留参考" }
  ];
  const routeIndex = steps.findIndex((step) => step.route === route);

  return (
    <header className="flow-header">
      <div className="flow-topbar">
        <button className="flow-brand" type="button" onClick={onHome} aria-label="返回产品介绍首页">
          <BrandMark />
          <span>要不要离职</span>
        </button>
        <div className="flow-top-actions">
          <span className="flow-privacy"><LockIcon /> 仅在本机计算</span>
          <button className="flow-home-link" type="button" onClick={onHome}>返回介绍</button>
        </div>
      </div>

      <div className="flow-heading-row">
        <div>
          <p className="flow-kicker">工作量化打分器</p>
          <h1>
            {route === "weights" && "先决定，什么对你真正重要。"}
            {route === "questions" && "只填事实，分数交给规则。"}
            {route === "result" && "把事实放在一起，再看去留。"}
          </h1>
        </div>
        <button
          className="flow-next-shortcut"
          type="button"
          onClick={() => {
            if (route === "weights") onNavigate("questions");
            else if (route === "questions") onNavigate("result");
            else onNavigate("questions");
          }}
        >
          {route === "weights" ? "下一步：填现状" : route === "questions" ? "生成结果" : "返回修改"}
          <ArrowIcon />
        </button>
      </div>

      <nav className="flow-steps" aria-label="评估步骤">
        {steps.map((step, index) => {
          const active = step.route === route;
          const passed = index < routeIndex;
          return (
            <button
              key={step.route}
              type="button"
              className={`${active ? "is-active" : ""}${passed ? " is-passed" : ""}`}
              aria-current={active ? "step" : undefined}
              onClick={() => onNavigate(step.route)}
            >
              <span>{step.label}</span>
              <small>{step.hint}</small>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
