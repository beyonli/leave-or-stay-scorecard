import { useEffect, useMemo, useState } from "react";
import { FlowHeader } from "./components/FlowHeader";
import { HomePage } from "./components/HomePage";
import { ImportanceStep } from "./components/ImportanceStep";
import { QuestionsStep } from "./components/QuestionsStep";
import { ResultStep } from "./components/ResultStep";
import { ArrowIcon, BrandMark, LockIcon } from "./components/Brand";
import {
  createInitialState,
  type AnswerValue,
  type AppState,
  type DimensionId,
  type Importance,
  type VetoId
} from "./questions";
import {
  getResumeRoute,
  hasSavedProgress,
  hashToRoute,
  routeToHash,
  type AppRoute
} from "./routing";
import { TIER_META, evaluateAssessment } from "./scoring";
import {
  clearStoredState,
  loadStoredState,
  readShareFromSearch,
  saveStoredState
} from "./share";

type ToolRoute = Exclude<AppRoute, "home">;
type ToastState = { message: string; tone: "success" | "error" | "info" } | null;
const BAR_COLORS = ["#ff603d", "#f28d64", "#f4b08f", "#2f6b77", "#4f8992", "#7da5aa", "#d39a35", "#b07a24", "#586a72"];

interface BootState {
  state: AppState;
  route: AppRoute;
  notice: ToastState;
  shared: boolean;
}

function bootstrap(): BootState {
  const shared = readShareFromSearch();
  const stored = loadStoredState() ?? createInitialState();
  if (shared.kind === "valid") {
    return {
      state: shared.state,
      route: "result",
      notice: { message: "已从分享链接还原完整评分结果。", tone: "success" },
      shared: true
    };
  }
  if (shared.kind === "invalid") {
    return {
      state: stored,
      route: hashToRoute(window.location.hash),
      notice: { message: "分享链接已损坏或版本不兼容，已保留当前浏览器中的数据。", tone: "error" },
      shared: false
    };
  }
  return { state: stored, route: hashToRoute(window.location.hash), notice: null, shared: false };
}

export default function App() {
  const [boot] = useState(bootstrap);
  const [state, setState] = useState<AppState>(boot.state);
  const [route, setRoute] = useState<AppRoute>(boot.route);
  const [toast, setToast] = useState<ToastState>(boot.notice);
  const [confirmReset, setConfirmReset] = useState(false);
  const assessment = useMemo(() => evaluateAssessment(state), [state]);
  const tier = assessment.tier ? TIER_META[assessment.tier] : null;
  const savedProgress = hasSavedProgress(state);

  useEffect(() => {
    saveStoredState(state);
  }, [state]);

  useEffect(() => {
    if (boot.shared && !window.location.hash) {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${routeToHash("result")}`);
    }
  }, [boot.shared]);

  useEffect(() => {
    const onHistory = () => {
      setRoute(hashToRoute(window.location.hash));
      window.scrollTo({ top: 0, behavior: "auto" });
    };
    window.addEventListener("popstate", onHistory);
    window.addEventListener("hashchange", onHistory);
    return () => {
      window.removeEventListener("popstate", onHistory);
      window.removeEventListener("hashchange", onHistory);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), toast.tone === "error" ? 6500 : 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string, tone: "success" | "error" | "info" = "info") => {
    setToast({ message, tone });
  };

  const navigate = (next: AppRoute, options: { replace?: boolean } = {}) => {
    const hash = routeToHash(next);
    if (window.location.hash !== hash) {
      if (options.replace) window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
      else window.history.pushState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
    }
    setRoute(next);
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "auto" }));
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
      return {
        ...current,
        answers: {
          ...current.answers,
          [id]: { ...previous, [key]: value }
        } as unknown as AppState["answers"]
      };
    });
  };

  const toggleVeto = (id: VetoId) => {
    setState((current) => ({
      ...current,
      vetoes: current.vetoes.includes(id) ? current.vetoes.filter((item) => item !== id) : [...current.vetoes, id]
    }));
  };

  const startFresh = () => {
    clearStoredState();
    setState(createInitialState());
    setConfirmReset(false);
    navigate("weights");
  };

  const handleHomePrimary = () => {
    if (savedProgress) navigate(getResumeRoute(state));
    else navigate("weights");
  };

  const answersForForm = state.answers as unknown as Record<DimensionId, Record<string, AnswerValue>>;
  const mobileScore = assessment.total === null ? "—" : assessment.total.toFixed(1);
  const mobileCaption =
    assessment.status === "no-weight"
      ? "请设置非零重要性"
      : assessment.status === "incomplete"
        ? `已完成 ${assessment.completedCount}/9 项`
        : tier?.label ?? "";

  return (
    <div className={`app-root route-${route}`}>
      {route === "home" ? (
        <>
          <header className="home-nav">
            <button type="button" className="home-brand" onClick={() => navigate("home")}>
              <BrandMark /><span>要不要离职</span>
            </button>
            <span className="home-nav-privacy"><LockIcon /> 本地计算 · 不上传数据</span>
          </header>
          <HomePage
            hasProgress={savedProgress}
            completedCount={assessment.completedCount}
            allComplete={assessment.status === "ready"}
            onPrimary={handleHomePrimary}
            onRestart={() => setConfirmReset(true)}
          />
          <footer className="home-footer">
            <span>要不要离职 · 工作量化打分器</span>
            <span>决策辅助，不替代医疗、法律或职业咨询</span>
          </footer>
        </>
      ) : (
        <>
          <FlowHeader
            route={route}
            assessment={assessment}
            onNavigate={(next) => navigate(next)}
            onHome={() => navigate("home")}
          />
          <main className={`tool-shell${route === "result" ? " is-result" : ""}`} id="main-content">
            <div className="tool-layout">
              <div className="tool-main">
                {route === "weights" && (
                  <ImportanceStep
                    order={state.order}
                    weights={state.weights}
                    assessment={assessment}
                    onWeightChange={setWeight}
                    onMoveTo={moveTo}
                    onNext={() => navigate("questions")}
                  />
                )}
                {route === "questions" && (
                  <QuestionsStep
                    assessment={assessment}
                    answers={answersForForm}
                    onAnswer={updateAnswer}
                    onPrevious={() => navigate("weights")}
                    onNext={() => navigate("result")}
                  />
                )}
                {route === "result" && (
                  <ResultStep
                    state={state}
                    assessment={assessment}
                    onToggleVeto={toggleVeto}
                    onPrevious={() => navigate("questions")}
                    onRestart={() => setConfirmReset(true)}
                    onToast={showToast}
                  />
                )}
              </div>

              {route !== "result" && (
                <aside className="tool-aside" aria-label="实时摘要">
                  {route === "weights" && (
                    <div className="aside-card weight-aside">
                      <span className="aside-label">实时权重构成</span>
                      <div className="aside-total"><strong>{assessment.totalWeight}</strong><span>总权重</span></div>
                      {assessment.totalWeight > 0 ? (
                        <>
                          <div className="aside-weight-stack" aria-hidden="true">
                            {assessment.results.map((item, index) => item.normalizedWeight > 0 ? (
                              <span key={item.id} style={{ width: `${item.normalizedWeight}%`, background: BAR_COLORS[index % BAR_COLORS.length] }} />
                            ) : null)}
                          </div>
                          <div className="aside-weight-list">
                            {assessment.results.slice(0, 5).map((item, index) => (
                              <div key={item.id}>
                                <i style={{ background: BAR_COLORS[index % BAR_COLORS.length] }} />
                                <span>{item.name}</span>
                                <b>{item.normalizedWeight.toFixed(1)}%</b>
                              </div>
                            ))}
                          </div>
                        </>
                      ) : (
                        <p className="aside-warning">至少需要一个非零重要性。</p>
                      )}
                      <button className="aside-next" type="button" onClick={() => navigate("questions")}>下一步：填写现状 <ArrowIcon /></button>
                      <p className="aside-note"><LockIcon /> 权重只影响计算，不会上传</p>
                    </div>
                  )}

                  {route === "questions" && (
                    <div className={`aside-card score-aside${tier ? ` tier-${assessment.tier}` : ""}`}>
                      <span className="aside-label">当前评估进度</span>
                      <div className="aside-progress-number"><strong>{assessment.completedCount}</strong><span>/ 9 项完成</span></div>
                      <div className="aside-progress-track"><span style={{ width: `${(assessment.completedCount / 9) * 100}%` }} /></div>
                      <div className="aside-score-list">
                        {assessment.results.map((item) => (
                          <div key={item.id}>
                            <span className={item.score !== null && item.score <= 4 ? "is-low" : ""}>{item.name}</span>
                            <b>{item.score === null ? "—" : `${item.score}/10`}</b>
                          </div>
                        ))}
                      </div>
                      <div className="aside-live-total">
                        <span>{tier ? "当前总分" : "完成全部后生成总分"}</span>
                        <strong>{mobileScore}</strong>
                        {tier && <em>{tier.label}</em>}
                      </div>
                      <button className="aside-next" type="button" onClick={() => navigate("result")}>查看结果 <ArrowIcon /></button>
                    </div>
                  )}
                </aside>
              )}
            </div>
          </main>

          <footer className="tool-footer">
            <span>要不要离职 · 工作量化打分器</span>
            <span>所有计算在当前浏览器完成</span>
          </footer>

          {route !== "result" && (
            <div className={`mobile-summary${tier ? ` tier-${assessment.tier}` : ""}`}>
              <div>
                <small>{mobileCaption}</small>
                <strong>{mobileScore}<em>/100</em></strong>
              </div>
              <button type="button" onClick={() => navigate(route === "weights" ? "questions" : "result")}>
                {route === "weights" ? "填写现状" : "查看结果"} <ArrowIcon />
              </button>
            </div>
          )}
        </>
      )}

      {toast && (
        <div className={`toast ${toast.tone}`} role={toast.tone === "error" ? "alert" : "status"}>
          <span>{toast.message}</span>
          <button type="button" aria-label="关闭提示" onClick={() => setToast(null)}>×</button>
        </div>
      )}

      {confirmReset && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmReset(false); }}>
          <div className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="reset-title">
            <span className="modal-mark" aria-hidden="true">!</span>
            <h2 id="reset-title">清空当前进度？</h2>
            <p>所有重要性、填写内容和一票否决选项都会被清空，无法恢复。</p>
            <div className="modal-actions">
              <button className="text-button" type="button" onClick={() => setConfirmReset(false)}>取消</button>
              <button className="danger-button" type="button" onClick={startFresh}>清空并重新开始</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
