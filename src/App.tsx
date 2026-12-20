import { useEffect, useMemo, useState } from "react";
import { ImportanceStep } from "./components/ImportanceStep";
import { QuestionsStep } from "./components/QuestionsStep";
import { ResultStep } from "./components/ResultStep";
import {
  DIMENSION_METAS,
  createInitialState,
  type AnswerValue,
  type AppState,
  type DimensionId,
  type Importance,
  type VetoId
} from "./questions";
import { TIER_META, evaluateAssessment } from "./scoring";
import {
  clearStoredState,
  loadStoredState,
  readShareFromSearch,
  saveStoredState
} from "./share";

type Step = "weights" | "questions" | "result";
type ToastState = { message: string; tone: "success" | "error" | "info" } | null;

const STEPS: Array<{ id: Step; number: string; label: string; short: string }> = [
  { id: "weights", number: "01", label: "设定重要性", short: "定权重" },
  { id: "questions", number: "02", label: "填写现实情况", short: "填现状" },
  { id: "result", number: "03", label: "查看结果与分享", short: "看结果" }
];

function bootstrap(): { state: AppState; step: Step; notice: ToastState } {
  const shared = readShareFromSearch();
  const stored = loadStoredState();
  if (shared.kind === "valid") {
    return { state: shared.state, step: "result", notice: { message: "已从分享链接还原完整评分结果。", tone: "success" } };
  }
  if (shared.kind === "invalid") {
    return {
      state: stored ?? createInitialState(),
      step: "weights",
      notice: { message: "分享链接已损坏或版本不兼容，已保留当前浏览器中的数据。", tone: "error" }
    };
  }
  return { state: stored ?? createInitialState(), step: "weights", notice: null };
}

function Icon({ name }: { name: "lock" | "arrow" | "spark" | "check" }) {
  if (name === "lock") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="4" y="10" width="16" height="11" rx="2.5" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </svg>
    );
  }
  if (name === "arrow") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 12h14" />
        <path d="m14 7 5 5-5 5" />
      </svg>
    );
  }
  if (name === "check") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m5 12.5 4.2 4.2L19 7" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m12 3 1.5 5.2L19 10l-5.5 1.8L12 17l-1.5-5.2L5 10l5.5-1.8L12 3Z" />
      <path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z" />
    </svg>
  );
}

export default function App() {
  const [boot] = useState(bootstrap);
  const [state, setState] = useState<AppState>(boot.state);
  const [activeStep, setActiveStep] = useState<Step>(boot.step);
  const [toast, setToast] = useState<ToastState>(boot.notice);
  const [confirmReset, setConfirmReset] = useState(false);
  const assessment = useMemo(() => evaluateAssessment(state), [state]);
  const tier = assessment.tier ? TIER_META[assessment.tier] : null;

  useEffect(() => {
    saveStoredState(state);
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), toast.tone === "error" ? 6000 : 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string, tone: "success" | "error" | "info" = "info") => {
    setToast({ message, tone });
  };

  const goTo = (step: Step, shouldScroll = true) => {
    setActiveStep(step);
    if (shouldScroll) {
      window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
    }
  };

  const setWeight = (id: DimensionId, value: Importance) => {
    setState((current) => ({ ...current, weights: { ...current.weights, [id]: value } }));
  };

  const moveTo = (id: DimensionId, targetIndex: number) => {
    setState((current) => {
      const from = current.order.indexOf(id);
      const target = Math.max(0, Math.min(current.order.length - 1, targetIndex));
      if (from === -1 || from === target) return current;
      const order = [...current.order];
      order.splice(from, 1);
      order.splice(target, 0, id);
      return { ...current, order };
    });
  };

  const updateAnswer = (id: DimensionId, key: string, value: AnswerValue) => {
    setState((current) => {
      const previous = current.answers[id] as unknown as Record<string, AnswerValue>;
      const nextAnswer = { ...previous, [key]: value };
      return {
        ...current,
        answers: { ...current.answers, [id]: nextAnswer } as unknown as AppState["answers"]
      };
    });
  };

  const toggleVeto = (id: VetoId) => {
    setState((current) => ({
      ...current,
      vetoes: current.vetoes.includes(id) ? current.vetoes.filter((item) => item !== id) : [...current.vetoes, id]
    }));
  };

  const resetAll = () => {
    clearStoredState();
    setState(createInitialState());
    setConfirmReset(false);
    goTo("weights");
    showToast("已清空评分与风险选项，恢复到初始状态。", "success");
  };

  const answersForForm = state.answers as unknown as Record<DimensionId, Record<string, AnswerValue>>;
  const scoreDisplay = assessment.total === null ? "—" : assessment.total.toFixed(1);
  const scoreCaption =
    assessment.status === "no-weight"
      ? "请先设置非零重要性"
      : assessment.status === "incomplete"
        ? `已完成 ${assessment.completedCount}/9 项`
        : tier?.label ?? "";

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">跳到主要内容</a>

      <header className="site-header">
        <div className="topbar">
          <a className="brand" href="#" aria-label="要不要离职工作量化打分器首页" onClick={(event) => { event.preventDefault(); goTo("weights"); }}>
            <span className="brand-mark" aria-hidden="true">＋</span>
            <span>去留决策工具 / 09</span>
          </a>
          <div className="privacy-pill">
            <Icon name="lock" />
            数据仅保存在本机与分享链接
          </div>
        </div>

        <div className="hero-grid">
          <div className="hero-main">
            <p className="hero-kicker">一份基于现实、而不是情绪的决策参考</p>
            <h1>
              <span>要不要离职</span>
              <em>工作量化打分器</em>
            </h1>
            <p className="hero-guide">
              <span className="guide-mark" aria-hidden="true"><Icon name="spark" /></span>
              按最近半年的真实感受填写，系统会自动换算分数。
            </p>
          </div>
          <div className="hero-card">
            <span className="hero-card-label">HOW IT WORKS</span>
            <strong>先定什么重要，再看现实给了多少分。</strong>
            <ol>
              <li><b>01</b><span>拖拽排序并设置重要性</span></li>
              <li><b>02</b><span>按事实填写 9 个维度</span></li>
              <li><b>03</b><span>自动计分、诊断并生成分享卡片</span></li>
            </ol>
            <p><Icon name="lock" /> 全部计算在浏览器内完成，不上传任何数据。</p>
          </div>
        </div>
      </header>

      <main id="main-content" className="main-container">
        <nav className="stepper" aria-label="评估步骤">
          {STEPS.map((step, index) => {
            const isActive = activeStep === step.id;
            const isDone =
              (step.id === "questions" && assessment.completedCount > 0) ||
              (step.id === "result" && assessment.status === "ready");
            return (
              <div className="stepper-item" key={step.id}>
                <button
                  type="button"
                  className={`${isActive ? "is-active" : ""}${isDone ? " is-done" : ""}`}
                  aria-current={isActive ? "step" : undefined}
                  onClick={() => goTo(step.id)}
                >
                  <span className="step-number">{isDone && !isActive ? <Icon name="check" /> : step.number}</span>
                  <span className="step-copy">
                    <strong>{step.label}</strong>
                    <small>{step.id === "weights" ? `总权重 ${assessment.totalWeight}` : step.id === "questions" ? `完成 ${assessment.completedCount}/9` : assessment.status === "ready" ? `${scoreDisplay} 分 · ${tier?.label}` : "完成评分后生成"}</small>
                  </span>
                </button>
                {index < STEPS.length - 1 && <span className="step-connector" aria-hidden="true" />}
              </div>
            );
          })}
        </nav>

        {toast && (
          <div className={`toast ${toast.tone}`} role={toast.tone === "error" ? "alert" : "status"}>
            <span>{toast.message}</span>
            <button type="button" aria-label="关闭提示" onClick={() => setToast(null)}>×</button>
          </div>
        )}

        <div className={`workspace${activeStep === "result" ? " is-result" : ""}`}>
          <div className="workbench">
            {activeStep === "weights" && (
              <ImportanceStep
                order={state.order}
                weights={state.weights}
                assessment={assessment}
                onWeightChange={setWeight}
                onMoveTo={moveTo}
                onNext={() => goTo("questions")}
              />
            )}
            {activeStep === "questions" && (
              <QuestionsStep
                assessment={assessment}
                answers={answersForForm}
                onAnswer={updateAnswer}
                onPrevious={() => goTo("weights")}
                onNext={() => goTo("result")}
              />
            )}
            {activeStep === "result" && (
              <ResultStep
                state={state}
                assessment={assessment}
                onToggleVeto={toggleVeto}
                onPrevious={() => goTo("questions")}
                onRestart={() => setConfirmReset(true)}
                onToast={showToast}
              />
            )}
          </div>

          {activeStep !== "result" && (
            <aside className="live-aside" aria-label="实时结果摘要">
              <div className={`live-card${tier ? ` tier-${assessment.tier}` : ""}`}>
                <div className="live-card-top">
                  <span>实时结果</span>
                  <span className="live-status-dot" />
                </div>
                <div className="live-score-row">
                  <strong>{scoreDisplay}</strong>
                  <div>
                    <span>加权总分 / 100</span>
                    <b>{assessment.status === "ready" && tier ? tier.label : scoreCaption}</b>
                  </div>
                </div>
                <div className="live-progress">
                  <div>
                    <span>填写进度</span>
                    <b>{assessment.completedCount} / 9</b>
                  </div>
                  <div className="progress-track"><span style={{ width: `${(assessment.completedCount / 9) * 100}%` }} /></div>
                </div>
                {assessment.status === "ready" && assessment.diagnosis.length > 0 && (
                  <div className="live-diagnosis">
                    <span>当前优先关注</span>
                    {assessment.diagnosis.slice(0, 3).map((item) => (
                      <div key={item.id}>
                        <strong>{item.name}</strong>
                        <b>{item.score}/10</b>
                      </div>
                    ))}
                  </div>
                )}
                {state.vetoes.length > 0 && (
                  <div className="live-veto">⚠ 已勾选 {state.vetoes.length} 项一票否决风险</div>
                )}
                <button className="secondary-button full" type="button" onClick={() => goTo("result")}>
                  查看结果与分享 <Icon name="arrow" />
                </button>
                <p className="live-privacy"><Icon name="lock" /> 实时计算，不上传、不联网保存</p>
              </div>
            </aside>
          )}
        </div>
      </main>

      <footer className="site-footer">
        <span>要不要离职 · 工作量化打分器</span>
        <span>无后端 · 无追踪 · 不替代医疗、法律或职业咨询</span>
      </footer>

      {activeStep !== "result" && (
        <div className={`mobile-dock${tier ? ` tier-${assessment.tier}` : ""}`}>
          <div className="mobile-dock-score">
            <span className="mobile-dot" />
            <div>
              <small>{scoreCaption}</small>
              <strong>{scoreDisplay} <em>/ 100</em></strong>
            </div>
          </div>
          <button type="button" onClick={() => goTo("result")}>查看结果 <Icon name="arrow" /></button>
        </div>
      )}

      {confirmReset && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmReset(false); }}>
          <div className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="reset-title">
            <span className="modal-symbol" aria-hidden="true">!</span>
            <h2 id="reset-title">确定重新开始？</h2>
            <p>当前所有重要性设置、填写内容和一票否决选项都会被清空，且无法恢复。</p>
            <div className="modal-actions">
              <button className="text-button" type="button" onClick={() => setConfirmReset(false)}>取消</button>
              <button className="danger-button" type="button" onClick={resetAll}>清空并重新开始</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
