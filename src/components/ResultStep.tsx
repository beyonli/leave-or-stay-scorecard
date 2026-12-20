import { useState, type CSSProperties } from "react";
import {
  VETO_ITEMS,
  getVetoText,
  type AppState,
  type VetoId
} from "../questions";
import { TIER_META, type Assessment } from "../scoring";
import { ShareDialog, type ShareMode } from "./ShareDialog";
import { ArrowIcon, LockIcon } from "./Brand";

interface Props {
  state: AppState;
  assessment: Assessment;
  onToggleVeto: (id: VetoId) => void;
  onPrevious: () => void;
  onRestart: () => void;
  onToast: (message: string, tone?: "success" | "error" | "info") => void;
}

const BAR_COLORS = ["#ff603d", "#f28d64", "#f4b08f", "#2f6b77", "#4f8992", "#7da5aa", "#d39a35", "#b07a24", "#586a72"];

export function ResultStep({ state, assessment, onToggleVeto, onPrevious, onRestart, onToast }: Props) {
  const [shareMode, setShareMode] = useState<ShareMode | null>(null);
  const ready = assessment.status === "ready" && assessment.total !== null && assessment.tier !== null;
  const tier = assessment.tier ? TIER_META[assessment.tier] : null;
  const missingItems = assessment.results.filter((item) => item.score === null);

  return (
    <section className={`result-page${tier ? ` tier-${assessment.tier}` : ""}`} aria-labelledby="result-title">
      {state.vetoes.length > 0 && (
        <div className="veto-alert" role="alert">
          <div className="veto-alert-icon" aria-hidden="true">!</div>
          <div>
            <strong>⚠ 一票否决风险</strong>
            <p>无论加权总分多少，请优先处理以下已勾选风险：</p>
            <ul>
              {state.vetoes.map((id) => <li key={id}>{getVetoText(id)}</li>)}
            </ul>
          </div>
        </div>
      )}

      {assessment.status === "incomplete" && (
        <div className="result-state-card">
          <span className="result-state-number">{assessment.completedCount}/9</span>
          <div>
            <h2>还差 {9 - assessment.completedCount} 项没有填写完整</h2>
            <p>已完成：{missingItems.length < 9 ? assessment.results.filter((item) => item.score !== null).map((item) => item.name).join("、") : "暂无"}。全部填写后才能计算总分和生成分享内容。</p>
          </div>
          <button className="signal-button" type="button" onClick={onPrevious}>继续填写 <ArrowIcon /></button>
        </div>
      )}

      {assessment.status === "no-weight" && (
        <div className="result-state-card warning-state" role="alert">
          <span className="result-state-number">0</span>
          <div>
            <h2>权重总和为 0，无法生成结论</h2>
            <p>回到上一步，至少给一个维度设置“一般”或更高的重要性。各维度得分仍会保留。</p>
          </div>
          <button className="signal-button" type="button" onClick={onPrevious}>返回调整权重 <ArrowIcon /></button>
        </div>
      )}

      {ready && tier && (
        <>
          <div className="result-hero" style={{ "--tier-color": tier.color, "--tier-ink": tier.ink } as CSSProperties}>
            <div className="result-hero-top">
              <div>
                <p>去留决策参考</p>
                <h2 id="result-title">这份工作，现在值得你继续投入吗？</h2>
              </div>
              <div className="result-hero-actions">
                <button type="button" onClick={onPrevious}>修改填写</button>
                <button type="button" onClick={onRestart}>重新开始</button>
              </div>
            </div>
            <div className="result-hero-main">
              <div className="result-score-block">
                <span>加权总分 / 100</span>
                <strong>{assessment.total!.toFixed(1)}</strong>
              </div>
              <div className="result-verdict-block">
                <span>判定结论</span>
                <h3 style={{ color: tier.color }}>{tier.label}</h3>
                <p>{tier.summary}</p>
              </div>
              <dl className="result-facts">
                <div><dt>总权重</dt><dd>{assessment.totalWeight}</dd></div>
                <div><dt>完成维度</dt><dd>9 / 9</dd></div>
                <div><dt>风险项</dt><dd>{state.vetoes.length}</dd></div>
              </dl>
            </div>
            <div className="result-spectrum">
              <div className="result-spectrum-track" aria-hidden="true">
                <span data-tier="leave" className={assessment.tier === "leave" ? "is-current" : ""} />
                <span data-tier="plan" className={assessment.tier === "plan" ? "is-current" : ""} />
                <span data-tier="observe" className={assessment.tier === "observe" ? "is-current" : ""} />
                <span data-tier="retain" className={assessment.tier === "retain" ? "is-current" : ""} />
                <i style={{ left: `${assessment.total}%` }} />
              </div>
              <div className="result-spectrum-labels" aria-hidden="true">
                <span>0–39.9 立刻离职</span>
                <span>40–59.9 计划离职</span>
                <span>60–79.9 观察留存</span>
                <span>80–100 坚决留存</span>
              </div>
            </div>
          </div>

          {/* 分享位于总分之后，进入结果页不用滚到底部 */}
          <section className="result-share-strip" aria-labelledby="quick-share-title">
            <div className="result-share-copy">
              <h3 id="quick-share-title">把这份结果保存下来，或发给信任的人</h3>
              <p>图片适合微信和朋友圈；链接可以打开完整报告并还原当前答案。</p>
            </div>
            <div className="result-share-buttons">
              <button className="signal-button" type="button" onClick={() => setShareMode("image")}>
                <span className="share-glyph image" aria-hidden="true">▧</span>
                生成分享图片
              </button>
              <button className="outline-button" type="button" onClick={() => setShareMode("link")}>
                <span className="share-glyph" aria-hidden="true">↗</span>
                复制分享链接
              </button>
            </div>
          </section>
        </>
      )}

      <div className="result-content">
        {assessment.status === "ready" && assessment.diagnosis.length > 0 && (
          <section className="result-block diagnosis-block" aria-labelledby="diagnosis-title">
            <div className="result-block-head">
              <div>
                <h3 id="diagnosis-title">最该先处理的几件事</h3>
                <p>得分 ≤ 4，或非零权重中加权贡献最低的 3 项；按你设定的重要性顺序排列。</p>
              </div>
            </div>
            <div className="diagnosis-list">
              {assessment.diagnosis.map((item, index) => (
                <article className="diagnosis-row" key={item.id}>
                  <span className="diagnosis-index">{index + 1}</span>
                  <div className="diagnosis-main">
                    <div>
                      <h4>{item.name}</h4>
                      <span className="diagnosis-tags">
                        {item.tags.includes("low-score") && <em className="low">得分偏低</em>}
                        {item.tags.includes("low-contribution") && <em>贡献靠后</em>}
                      </span>
                    </div>
                    <p>{item.reason}</p>
                    <small>重要性 {item.weight}/4 · 加权贡献 {item.contribution.toFixed(1)} 分</small>
                  </div>
                  <div className="diagnosis-score">
                    <strong>{item.score}</strong><span>/10</span>
                  </div>
                </article>
              ))}
            </div>
            <div className="advice-banner">
              <span>行动建议</span>
              <p>{assessment.advice}</p>
            </div>
          </section>
        )}

        {assessment.totalWeight > 0 && (
          <section className="result-block weight-block" aria-labelledby="weight-title">
            <div className="result-block-head">
              <div>
                <h3 id="weight-title">权重分布</h3>
                <p>归一化后合计 100.0%；总分计算使用原始权重，不依赖四舍五入后的显示值。</p>
              </div>
            </div>
            <div className="weight-stack" aria-hidden="true">
              {assessment.results.map((item, index) => item.normalizedWeight > 0 ? (
                <span key={item.id} style={{ width: `${item.normalizedWeight}%`, background: BAR_COLORS[index % BAR_COLORS.length] }} />
              ) : null)}
            </div>
            <div className="weight-table">
              {assessment.results.map((item, index) => (
                <div key={item.id}>
                  <i style={{ background: BAR_COLORS[index % BAR_COLORS.length] }} />
                  <strong>{item.name}</strong>
                  <span>重要性 {item.weight}/4</span>
                  <b>{item.normalizedWeight.toFixed(1)}%</b>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="result-block chart-block" aria-labelledby="chart-title">
          <div className="result-block-head">
            <div>
              <h3 id="chart-title">九个维度得分</h3>
              <p>每项满分 10 分；低分项使用红色标记，可以直接看到结构是否失衡。</p>
            </div>
          </div>
          <div className="score-chart">
            {assessment.results.map((item) => (
              <div className={`score-bar-row${item.score !== null && item.score <= 4 ? " is-low" : ""}`} key={item.id}>
                <span className="score-bar-name">{item.name}</span>
                <div className="score-bar-track" aria-hidden="true"><i style={{ width: `${(item.score ?? 0) * 10}%` }} /></div>
                <strong>{item.score === null ? "—" : item.score}<small>/10</small></strong>
              </div>
            ))}
          </div>
        </section>

        <section className="result-block reasons-block" aria-labelledby="reasons-title">
          <div className="result-block-head">
            <div>
              <h3 id="reasons-title">逐项得分与理由</h3>
              <p>每一条理由都来自你刚才填写的具体选项，不使用“感觉还行”这类模糊判断。</p>
            </div>
          </div>
          <div className="reason-list">
            {assessment.results.map((item) => (
              <article className="reason-row" key={item.id}>
                <div className="reason-row-head">
                  <div>
                    <h4>{item.name}</h4>
                    <span>重要性 {item.weight}/4 · 权重 {item.normalizedWeight.toFixed(1)}% · 加权贡献 {item.contribution === null ? "—" : item.contribution.toFixed(1)} 分</span>
                  </div>
                  <strong className={item.score !== null && item.score <= 4 ? "is-low" : ""}>{item.score === null ? "—" : item.score}<small>/10</small></strong>
                </div>
                <p>{item.reason}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="result-block veto-block" aria-labelledby="veto-title">
          <div className="result-block-head">
            <div>
              <h3 id="veto-title">一票否决风险核对</h3>
              <p>勾选后立即置顶警告，但不会修改加权总分。风险不能被高分平均掉。</p>
            </div>
          </div>
          <div className="veto-checks">
            {VETO_ITEMS.map((item) => {
              const checked = state.vetoes.includes(item.id);
              return (
                <label className={`veto-check${checked ? " is-checked" : ""}`} key={item.id}>
                  <input type="checkbox" checked={checked} onChange={() => onToggleVeto(item.id)} />
                  <span className="check-box" aria-hidden="true">✓</span>
                  <span>{item.text}</span>
                </label>
              );
            })}
          </div>
        </section>

        <p className="result-disclaimer"><LockIcon /> 数据只保存在当前浏览器与分享链接中。本工具不替代医疗、法律或职业咨询。</p>
      </div>

      <ShareDialog
        open={shareMode !== null}
        initialMode={shareMode ?? "image"}
        state={state}
        assessment={assessment}
        onClose={() => setShareMode(null)}
        onToast={onToast}
      />
    </section>
  );
}
