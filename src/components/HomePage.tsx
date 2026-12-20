import { useMemo } from "react";
import {
  DIMENSION_METAS,
  createInitialState,
  type AppState
} from "../questions";
import {
  TIER_META,
  calculateDimension,
  evaluateAssessment
} from "../scoring";
import { isMiniProgramQrConfigured } from "../share";
import { ArrowIcon, CheckIcon, LockIcon } from "./Brand";

interface Props {
  hasProgress: boolean;
  completedCount: number;
  allComplete: boolean;
  onPrimary: () => void;
  onRestart: () => void;
}

const DEMO_STATE: AppState = {
  ...createInitialState(),
  answers: {
    salary: { city: "newTier1", salary: 10000, market: "equal", bonusMonths: 1, insured: "yes", overtimePaid: "no" },
    commute: { minutes: 40, transport: "public", flexible: "no", rentRatio: 25 },
    workload: { weeklyHours: 47, weekendOvertime: "none", holidayOvertime: "none", compensatoryLeave: "no", onCall: "no" },
    growth: { training: "sometimes", promotion: "1to3y", newBusiness: "sometimes", transferability: "medium" },
    leadership: { style: "average", team: "flat", cooperation: "average" },
    emotion: { resistance: "sometimes", anxiety: "sometimes", achievement: "sometimes", recovery: "1to2h" },
    stability: { industry: "flat", layoffRisk: "medium", arrears: "no", governance: "average" },
    location: { office: "flexible", travel: "sometimes", stability: "stable" },
    finance: { savings: "3to6", debt: "medium", sideIncome: "no", familySupport: "yes" }
  }
};

const MODEL_GROUPS = [
  { title: "收入与日常消耗", ids: ["salary", "commute", "workload", "emotion"] },
  { title: "成长与共事关系", ids: ["growth", "leadership"] },
  { title: "安全与退出空间", ids: ["stability", "location", "finance"] }
] as const;

export function HomePage({ hasProgress, completedCount, allComplete, onPrimary, onRestart }: Props) {
  const demo = useMemo(() => evaluateAssessment(DEMO_STATE), []);
  const demoSalary = useMemo(() => calculateDimension("salary", DEMO_STATE.answers), []);
  const demoTier = demo.tier ? TIER_META[demo.tier] : null;
  const miniProgramReady = isMiniProgramQrConfigured();
  const primaryLabel = hasProgress ? (allComplete ? "查看上次结果" : "继续上次评估") : "开始评估";

  return (
    <main className="home-page" id="main-content">
      {/* 01 开场：产品是什么、能得到什么 */}
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-hero-inner">
          <div className="home-hero-copy">
            <h1 id="home-title">
              留下，<br />还是离开？
            </h1>
            <p className="hero-lead">
              把薪资、强度、成长、关系和风险放进同一套评分模型。先定什么对你重要，再按最近半年的真实情况作答，得到一份可以反复检查的去留参考。
            </p>
            <p className="hero-instruction">按最近半年的真实感受填写，系统会自动换算分数。</p>
            <div className="hero-actions">
              <button className="signal-button large" type="button" onClick={onPrimary}>
                {primaryLabel} <ArrowIcon />
              </button>
              {hasProgress && (
                <button className="hero-reset" type="button" onClick={onRestart}>重新开始</button>
              )}
            </div>
            <p className="hero-privacy"><LockIcon /> 全部计算在当前浏览器完成，不上传个人数据</p>
          </div>

          <div className="hero-report" aria-label="结果示意">
            <div className="specimen-tag">结果示意 · 非真实用户数据</div>
            <div className="hero-report-top">
              <div>
                <span>加权总分 / 100</span>
                <strong>{demo.total?.toFixed(1)}</strong>
              </div>
              <div className="hero-verdict">
                <span>判定结论</span>
                <b style={{ color: demoTier?.color }}>{demoTier?.label}</b>
              </div>
            </div>
            <div className="hero-spectrum" aria-hidden="true">
              <span className="spectrum-red" />
              <span className="spectrum-orange" />
              <span className="spectrum-yellow" />
              <span className="spectrum-green" />
              <i style={{ left: `${demo.total}%` }} />
            </div>
            <div className="hero-report-grid">
              <div className="hero-report-diagnosis">
                <span>优先关注</span>
                {demo.diagnosis.slice(0, 3).map((item) => (
                  <div key={item.id}>
                    <strong>{item.name}</strong>
                    <em>{item.score}/10</em>
                  </div>
                ))}
              </div>
              <div className="hero-report-bars" aria-hidden="true">
                {demo.results.map((item) => (
                  <i key={item.id} style={{ height: `${(item.score ?? 0) * 10}%` }} className={(item.score ?? 10) <= 4 ? "is-low" : ""} />
                ))}
              </div>
            </div>
            <p className="hero-report-note">示意：结果由重要性排序、实际答案与一票否决共同构成。</p>
          </div>
        </div>
      </section>

      {/* 02 为什么不能凭感觉 */}
      <section className="home-section home-tension" aria-labelledby="tension-title">
        <div className="home-section-inner tension-grid">
          <h2 id="tension-title">不是不敢走，<br />是这笔账还没算清。</h2>
          <div className="tension-copy">
            <p>同一份工作，对背着房贷的人、刚入行的年轻人和准备转行的人，价值并不相同。所以这里不替所有人套同一套权重。</p>
            <ul>
              <li><b>你先决定什么重要</b><span>薪资、成长、强度或退路，权重不同，结论就不同。</span></li>
              <li><b>事实自动换算成分数</b><span>不是凭感觉打总分，每次选择都会生成具体理由。</span></li>
              <li><b>一票否决不能被平均掉</b><span>即使总分不低，欠薪、霸凌或健康损害也会单独置顶。</span></li>
            </ul>
          </div>
        </div>
      </section>

      {/* 03 四步流程 */}
      <section className="home-section home-flow" aria-labelledby="flow-title">
        <div className="home-section-inner">
          <div className="home-section-heading">
            <h2 id="flow-title">四步，把模糊的“想走”变成可检查的决定。</h2>
            <p>不需要注册，不会上传。中途离开，当前进度会保存在这台设备上。</p>
          </div>
          <ol className="flow-rail">
            <li><strong>读一读</strong><span>确认它评估什么，以及不会替你决定什么。</span></li>
            <li><strong>排重要性</strong><span>拖拽排序，并给 9 个维度设置 0–4 级权重。</span></li>
            <li><strong>填现状</strong><span>按最近半年的真实情况填写，分数与理由即时出现。</span></li>
            <li><strong>看结果</strong><span>汇总分数、优先诊断、一票否决，并生成带官网二维码的结果图片。</span></li>
          </ol>
        </div>
      </section>

      {/* 04 九维模型 */}
      <section className="home-section home-model" aria-labelledby="model-title">
        <div className="home-section-inner model-layout">
          <div className="model-intro">
            <h2 id="model-title">九个维度，不只问“钱多不多”。</h2>
            <p>它覆盖一份工作最常持续消耗你的部分，也保留家庭支持、地点自由和情绪体验这些容易被“再忍忍”掩盖的事实。</p>
          </div>
          <div className="model-groups">
            {MODEL_GROUPS.map((group) => (
              <div className="model-group" key={group.title}>
                <h3>{group.title}</h3>
                <ul>
                  {group.ids.map((id) => (
                    <li key={id}>{DIMENSION_METAS[id].name}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 05 输入如何变分数 */}
      <section className="home-section home-scoring" aria-labelledby="scoring-title">
        <div className="home-section-inner scoring-layout">
          <div className="scoring-copy">
            <h2 id="scoring-title">你填事实，规则算分。</h2>
            <p>规则集中写在评分模型中，每个维度都产出 0–10 分，并说明哪些条件加分、哪些条件扣分。下面是一段真实规则示例。</p>
            <div className="scoring-rule">
              <span>薪资规则示例</span>
              <code>总分 = Σ(维度得分 ÷ 10 × 重要性) ÷ Σ重要性 × 100</code>
            </div>
          </div>
          <div className="scoring-demo" aria-label="薪资自动评分示例">
            <div className="demo-input">
              <span>示例输入</span>
              <dl>
                <div><dt>城市等级</dt><dd>新一线城市</dd></div>
                <div><dt>税前月薪</dt><dd>10,000 元</dd></div>
                <div><dt>同岗市场</dt><dd>基本持平</dd></div>
                <div><dt>年终奖</dt><dd>1 个月</dd></div>
                <div><dt>五险一金</dt><dd>足额</dd></div>
                <div><dt>加班补偿</dt><dd>无</dd></div>
              </dl>
            </div>
            <div className="demo-output">
              <div className="demo-score"><strong>{demoSalary.score}</strong><span>/ 10</span></div>
              <div>
                <b>系统自动生成</b>
                <p>{demoSalary.reason}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 06 结果报告示意 */}
      <section className="home-section home-report-section" aria-labelledby="report-title">
        <div className="home-section-inner">
          <div className="home-section-heading">
            <h2 id="report-title">结果不是一句去或留，<br />而是结构、顺序和行动。</h2>
            <p>报告示意同样由真实评分模型生成，答案使用一套普通职场情境。</p>
          </div>
          <div className="sample-report">
            <div className="sample-report-score" style={{ background: demo.tier ? TIER_META[demo.tier].soft : undefined }}>
              <span>结果示意</span>
              <strong>{demo.total?.toFixed(1)}</strong>
              <b style={{ color: demoTier?.color }}>{demoTier?.label}</b>
              <p>{demoTier?.summary}</p>
            </div>
            <div className="sample-report-body">
              <div className="sample-report-diagnosis">
                <h3>低分项与优先诊断</h3>
                {demo.diagnosis.map((item, index) => (
                  <div key={item.id}>
                    <span>{index + 1}</span>
                    <strong>{item.name}</strong>
                    <em>{item.score}/10</em>
                  </div>
                ))}
              </div>
              <div className="sample-report-advice">
                <h3>一句行动建议</h3>
                <p>{demo.advice}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 07 分享方式 */}
      <section className="home-section home-share" aria-labelledby="share-home-title">
        <div className="home-section-inner share-preview-layout">
          <div className="share-preview-copy">
            <h2 id="share-home-title">分享的是一张结果图，<br />不是你的填写页面。</h2>
            <p>图片适合发微信和朋友圈，也只展示你愿意分享的结果摘要。对方不会看到你的作答页面，更不能直接打开你的完整结果。</p>
            <ul>
              <li><CheckIcon /><span><b>只分享图片</b>自动生成 1080×1440 长图，包含你的总分、结论、重点维度与风险。</span></li>
              <li><CheckIcon /><span><b>小程序入口</b>{miniProgramReady ? "图片加入官网地址和微信小程序 URL Link 二维码，微信扫码直接打开同名小程序。" : "图片加入官网地址和二维码；小程序发布并配置 URL Link 后，扫码会直接打开同名小程序。"}</span></li>
            </ul>
          </div>
          <div className="share-poster-mock" aria-label="分享图片示意">
            <div className="poster-kicker">结果示意</div>
            <span>加权总分 / 100</span>
            <strong>{demo.total?.toFixed(1)}</strong>
            <b style={{ color: demoTier?.color }}>{demoTier?.label}</b>
            <div className="poster-lines">
              {demo.diagnosis.slice(0, 3).map((item) => (
                <div key={item.id}><span>{item.name}</span><i><em style={{ width: `${item.score * 10}%` }} /></i><b>{item.score}/10</b></div>
              ))}
            </div>
            <div className="poster-qr" aria-label="官网二维码示意"><i /><i /><i /><i /><span /></div>
            <p>要不要离职 · 工作量化打分器</p>
          </div>
        </div>
      </section>

      {/* 08 隐私边界与最终开始 */}
      <section className="home-final" aria-labelledby="final-title">
        <div className="home-final-inner">
          <div>
            <h2 id="final-title">先把事实摆齐，再决定要不要走。</h2>
            <p>所有计算只在当前浏览器完成。进度保存在本机，分享图片也在本地生成；只有你主动保存或发送图片时，结果摘要才会离开设备。</p>
          </div>
          <div className="final-action">
            <button className="signal-button large light" type="button" onClick={onPrimary}>
              {primaryLabel} <ArrowIcon />
            </button>
            {hasProgress && <span>当前已完成 {completedCount}/9 个维度</span>}
          </div>
        </div>
        <div className="home-boundary">
          <LockIcon />
          <span>这是一份决策辅助，不替代医疗、法律或职业咨询。遇到身心健康或劳动权益风险，请优先寻求专业支持。</span>
        </div>
      </section>
    </main>
  );
}
