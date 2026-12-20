import { useEffect, useRef, useState } from "react";
import {
  DIMENSION_IDS,
  VETO_ITEMS,
  getVetoText,
  type AppState,
  type VetoId
} from "../questions";
import {
  TIER_META,
  type Assessment
} from "../scoring";
import {
  buildShareUrl,
  canvasToPngBlob,
  copyText,
  drawShareCard,
  formatCardDate,
  isWeChatBrowser
} from "../share";

interface Props {
  state: AppState;
  assessment: Assessment;
  onToggleVeto: (id: VetoId) => void;
  onPrevious: () => void;
  onRestart: () => void;
  onToast: (message: string, tone?: "success" | "error" | "info") => void;
}

const BAR_COLORS = ["#24392e", "#3f6654", "#718f78", "#b4864c", "#d3ae70", "#73808a", "#9aa5ad", "#657168", "#b7aaa0"];

export function ResultStep({ state, assessment, onToggleVeto, onPrevious, onRestart, onToast }: Props) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewDate, setPreviewDate] = useState<string>("");
  const previewRef = useRef<string | null>(null);
  const signature = JSON.stringify([state.order, state.weights, state.answers, state.vetoes]);
  const inWeChat = isWeChatBrowser();
  const ready = assessment.status === "ready" && assessment.total !== null && assessment.tier !== null;
  const tier = assessment.tier ? TIER_META[assessment.tier] : null;

  const clearPreview = () => {
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
      previewRef.current = null;
    }
    setPreviewUrl(null);
    setPreviewDate("");
  };

  useEffect(() => {
    clearPreview();
    // 状态变化后旧图片不再对应当前答案。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    []
  );

  const handleCopy = async () => {
    if (!ready) return;
    const url = buildShareUrl(state);
    const copied = await copyText(url);
    onToast(
      copied ? "分享链接已复制，对方打开即可还原权重、答案与风险项。" : "复制失败，请手动复制地址栏中的链接。",
      copied ? "success" : "error"
    );
  };

  const handleGenerate = async () => {
    if (!ready) return;
    try {
      const canvas = document.createElement("canvas");
      const generatedAt = new Date();
      drawShareCard(canvas, { state, assessment, generatedAt });
      const blob = await canvasToPngBlob(canvas);
      const url = URL.createObjectURL(blob);
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      previewRef.current = url;
      setPreviewUrl(url);
      setPreviewDate(formatCardDate(generatedAt));
      onToast(inWeChat ? "分享卡片已生成，长按下方图片保存。" : "分享卡片已生成，可预览或下载 PNG。", "success");
    } catch {
      onToast("卡片生成失败，请更新浏览器后重试。", "error");
    }
  };

  const handleDownload = () => {
    if (!previewUrl) return;
    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = `要不要离职-${assessment.total?.toFixed(1) ?? "结果"}-${previewDate || formatCardDate()}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    onToast("PNG 已开始下载。", "success");
  };

  const missingItems = assessment.results.filter((item) => item.score === null);

  return (
    <section className={`step-panel result-step${tier ? ` tier-${assessment.tier}` : ""}`} aria-labelledby="result-title">
      {state.vetoes.length > 0 && (
        <div className="veto-alert" role="alert">
          <div className="veto-alert-icon" aria-hidden="true">!</div>
          <div>
            <strong>⚠ 一票否决风险</strong>
            <p>无论加权总分多少，请优先处理以下已勾选风险：</p>
            <ul>
              {state.vetoes.map((id) => (
                <li key={id}>{getVetoText(id)}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="result-heading">
        <div>
          <span className="eyebrow">STEP 03 / 看结果</span>
          <h2 id="result-title">你的去留决策参考</h2>
          <p>这不是替你作决定，而是把你在意的条件、现实处境和风险放在同一张图上。</p>
        </div>
        <div className="result-heading-actions">
          <button className="text-button" type="button" onClick={onPrevious}>← 修改填写</button>
          <button className="text-button muted" type="button" onClick={onRestart}>重新开始</button>
        </div>
      </div>

      {assessment.status === "incomplete" && (
        <div className="status-card incomplete-card">
          <span className="status-code">{assessment.completedCount}/9</span>
          <div>
            <strong>还差 {9 - assessment.completedCount} 项现状没有填写完整</strong>
            <p>已完成：{missingItems.length < 9 ? assessment.results.filter((item) => item.score !== null).map((item) => item.name).join("、") : "暂无"}。完成全部维度后才会计算加权总分与结论。</p>
            <div className="mini-progress wide" aria-hidden="true">
              <span style={{ width: `${(assessment.completedCount / 9) * 100}%` }} />
            </div>
          </div>
          <button className="secondary-button" type="button" onClick={onPrevious}>继续填写</button>
        </div>
      )}

      {assessment.status === "no-weight" && (
        <div className="status-card no-weight-card" role="alert">
          <span className="status-code">0</span>
          <div>
            <strong>权重总和为 0，暂时无法计算总分</strong>
            <p>各维度得分仍会根据填写情况计算，但需要至少一个非零重要性才能生成真正属于你的加权结论。</p>
          </div>
          <button className="secondary-button" type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>返回顶部</button>
        </div>
      )}

      {ready && tier && (
        <>
          <div className="score-hero">
            <div className="score-ring-wrap" aria-hidden="true">
              <svg className="score-ring" viewBox="0 0 120 120">
                <circle className="ring-track" cx="60" cy="60" r="50" />
                <circle
                  className="ring-progress"
                  cx="60"
                  cy="60"
                  r="50"
                  pathLength="100"
                  strokeDasharray="100"
                  strokeDashoffset={100 - assessment.total!}
                  transform="rotate(-90 60 60)"
                />
              </svg>
              <div className="score-center">
                <strong>{assessment.total!.toFixed(1)}</strong>
                <span>满分 100</span>
              </div>
            </div>
            <div className="score-copy">
              <span className="tier-kicker">加权总分 · 判定结论</span>
              <h3>{tier.label}</h3>
              <p>{tier.summary}</p>
            </div>
            <div className="score-meta">
              <span>总权重 <b>{assessment.totalWeight}</b></span>
              <span>完成度 <b>9 / 9</b></span>
            </div>
          </div>

          <div className="threshold-card" aria-label="四档判定标尺">
            <div className="threshold-head">
              <strong>判定标尺</strong>
              <span>分数越高，当前工作的留存价值越高</span>
            </div>
            <div className="threshold-marker-row">
              <span className="threshold-marker" style={{ left: `calc(${assessment.total}% - 5px)` }} aria-hidden="true" />
              <div className="threshold-track" aria-hidden="true">
                {(["leave", "plan", "observe", "retain"] as const).map((key) => (
                  <span key={key} data-tier={key} className={assessment.tier === key ? "is-current" : ""} />
                ))}
              </div>
              <div className="threshold-labels" aria-hidden="true">
                <span>0–39.9 立刻离职</span>
                <span>40–59.9 计划离职</span>
                <span>60–79.9 观察留存</span>
                <span>80–100 坚决留存</span>
              </div>
            </div>
          </div>
        </>
      )}

      {assessment.totalWeight > 0 && (
        <section className="result-section" aria-labelledby="weight-distribution-title">
          <div className="result-section-head">
            <h3 id="weight-distribution-title">权重分布</h3>
            <span>归一化后合计 100.0%</span>
          </div>
          <div className="weight-stack" aria-hidden="true">
            {state.order.map((id, index) => {
              const width = assessment.normalizedWeights[id];
              return width > 0 ? (
                <span
                  key={id}
                  style={{ width: `${width}%`, background: BAR_COLORS[index % BAR_COLORS.length] }}
                  title={`${DIMENSION_IDS.includes(id) ? assessment.results.find((item) => item.id === id)?.name : id} ${width.toFixed(1)}%`}
                />
              ) : null;
            })}
          </div>
          <div className="weight-grid">
            {assessment.results.map((item, index) => (
              <div className="weight-item" key={item.id}>
                <i style={{ background: BAR_COLORS[index % BAR_COLORS.length] }} aria-hidden="true" />
                <span>{item.name}</span>
                <small>等级 {item.weight}</small>
                <b>{item.normalizedWeight.toFixed(1)}%</b>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="result-section" aria-labelledby="score-chart-title">
        <div className="result-section-head">
          <h3 id="score-chart-title">9 个维度得分</h3>
          <span>每项满分 10 分</span>
        </div>
        <div className="score-chart">
          {assessment.results.map((item) => (
            <div className={`score-bar-row${item.score !== null && item.score <= 4 ? " is-low" : ""}`} key={item.id}>
              <div className="score-bar-meta">
                <span>{item.name}</span>
                <strong>{item.score === null ? "—" : item.score.toFixed(0)}<small>/10</small></strong>
              </div>
              <div className="score-bar-track" aria-hidden="true">
                <span style={{ width: `${(item.score ?? 0) * 10}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {ready && (
        <section className="result-section diagnosis-section" aria-labelledby="diagnosis-title">
          <div className="result-section-head">
            <h3 id="diagnosis-title">低分项与优先诊断</h3>
            <span>得分 ≤ 4，或加权贡献最低的 3 项</span>
          </div>
          <div className="diagnosis-grid">
            {assessment.diagnosis.map((item, index) => (
              <article className="diagnosis-item" key={item.id}>
                <span className="diagnosis-rank">{String(index + 1).padStart(2, "0")}</span>
                <div className="diagnosis-copy">
                  <div>
                    <strong>{item.name}</strong>
                    <span className="diagnosis-tags">
                      {item.tags.includes("low-score") && <em className="tag low">得分偏低</em>}
                      {item.tags.includes("low-contribution") && <em className="tag">贡献靠后</em>}
                    </span>
                  </div>
                  <p>{item.reason}</p>
                  <small>重要性 {item.weight}/4 · 加权贡献 {item.contribution.toFixed(1)} 分</small>
                </div>
                <b className="diagnosis-score">{item.score}<small>/10</small></b>
              </article>
            ))}
          </div>
          <div className="advice-card">
            <span aria-hidden="true">“</span>
            <div>
              <strong>一句行动建议</strong>
              <p>{assessment.advice}</p>
            </div>
          </div>
        </section>
      )}

      <section className="result-section" aria-labelledby="reasons-title">
        <div className="result-section-head">
          <h3 id="reasons-title">逐项得分与中文理由</h3>
          <span>理由完全由你的具体选择计算得出</span>
        </div>
        <div className="reason-list">
          {assessment.results.map((item) => (
            <article className="reason-item" key={item.id}>
              <div className="reason-item-top">
                <div>
                  <strong>{item.name}</strong>
                  <span>重要性 {item.weight}/4 · 权重 {item.normalizedWeight.toFixed(1)}% · 贡献 {item.contribution === null ? "—" : item.contribution.toFixed(1)} 分</span>
                </div>
                <b className={item.score !== null && item.score <= 4 ? "is-low" : ""}>
                  {item.score === null ? "—" : item.score}<small>/10</small>
                </b>
              </div>
              <p>{item.reason}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="result-section veto-check-section" aria-labelledby="veto-title">
        <div className="result-section-head">
          <h3 id="veto-title">一票否决风险核对</h3>
          <span>勾选后置顶警告，但不改变加权总分</span>
        </div>
        <div className="veto-checks">
          {VETO_ITEMS.map((item, index) => {
            const checked = state.vetoes.includes(item.id);
            return (
              <label className={`veto-check${checked ? " is-checked" : ""}`} key={item.id}>
                <input type="checkbox" checked={checked} onChange={() => onToggleVeto(item.id)} />
                <span className="check-box" aria-hidden="true">✓</span>
                <span className="veto-check-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <span>{item.text}</span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="result-section share-section" aria-labelledby="share-title">
        <div className="result-section-head">
          <h3 id="share-title">分享这份结果</h3>
          <span>数据只在本机与分享链接中流转</span>
        </div>
        <div className="share-actions">
          <button className="share-button" type="button" onClick={handleCopy} disabled={!ready}>
            <span className="share-icon" aria-hidden="true">↗</span>
            <span>
              <strong>复制分享链接</strong>
              <small>把权重、答案和风险项编码进链接，不上传服务器</small>
            </span>
          </button>
          <button className="share-button accent" type="button" onClick={handleGenerate} disabled={!ready}>
            <span className="share-icon" aria-hidden="true">▧</span>
            <span>
              <strong>生成分享卡片</strong>
              <small>1080 × 1440 PNG，适合发微信或朋友圈</small>
            </span>
          </button>
        </div>
        {!ready && <p className="share-disabled-note">完成全部 9 项并设置非零权重后，可复制链接或生成图片。</p>}

        {previewUrl && (
          <div className="card-preview">
            <div className="card-preview-head">
              <div>
                <strong>分享卡片已生成</strong>
                <span>1080 × 1440 · PNG · {previewDate}</span>
              </div>
              {inWeChat ? (
                <span className="wechat-tip">长按图片保存</span>
              ) : (
                <button className="primary-button compact" type="button" onClick={handleDownload}>下载 PNG</button>
              )}
            </div>
            <img src={previewUrl} alt={`加权总分 ${assessment.total?.toFixed(1)}，结论${tier?.label ?? ""}的分享卡片预览`} />
            {inWeChat && <p className="wechat-save-note">微信内请长按图片，选择“保存图片”后分享给好友或朋友圈。</p>}
          </div>
        )}
      </section>
    </section>
  );
}
