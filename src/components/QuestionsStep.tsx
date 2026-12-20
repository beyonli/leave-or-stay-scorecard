import { useState } from "react";
import {
  DIMENSION_METAS,
  isValidFieldValue,
  type AnswerValue,
  type DimensionId,
  type FieldConfig
} from "../questions";
import type { Assessment } from "../scoring";

interface Props {
  assessment: Assessment;
  answers: Record<DimensionId, Record<string, AnswerValue>>;
  onAnswer: (id: DimensionId, key: string, value: AnswerValue) => void;
  onPrevious: () => void;
  onNext: () => void;
}

function FieldControl({
  field,
  value,
  onChange
}: {
  field: FieldConfig;
  value: AnswerValue | undefined;
  onChange: (value: AnswerValue) => void;
}) {
  const invalid =
    value !== null && value !== undefined && !isValidFieldValue(field, value);

  if (field.type === "number") {
    return (
      <div className={`field field-number${invalid ? " is-invalid" : ""}`}>
        <label htmlFor={`answer-${field.key}`}>{field.label}</label>
        <div className="number-input-wrap">
          <input
            id={`answer-${field.key}`}
            type="number"
            inputMode={field.inputMode ?? "decimal"}
            min={field.min}
            max={field.max}
            step={field.step}
            placeholder={field.placeholder}
            value={value === null || value === undefined ? "" : value}
            aria-invalid={invalid}
            onChange={(event) => {
              const raw = event.target.value;
              onChange(raw === "" ? null : Number(raw));
            }}
          />
          <span>{field.unit}</span>
        </div>
        <small className={invalid ? "error-text" : ""}>
          {invalid ? `请输入 ${field.min}–${field.max} ${field.unit}之间的数值` : field.help ?? `范围 ${field.min}–${field.max} ${field.unit}`}
        </small>
      </div>
    );
  }

  if (field.type === "select") {
    return (
      <div className="field field-select">
        <label htmlFor={`answer-${field.key}`}>{field.label}</label>
        <div className="select-wrap">
          <select
            id={`answer-${field.key}`}
            value={typeof value === "string" ? value : ""}
            onChange={(event) => onChange(event.target.value || null)}
          >
            <option value="">{field.placeholder}</option>
            {field.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <span aria-hidden="true">⌄</span>
        </div>
        {field.help && <small>{field.help}</small>}
      </div>
    );
  }

  return (
    <fieldset className={`field field-segmented${invalid ? " is-invalid" : ""}`}>
      <legend>{field.label}</legend>
      <div className="segmented-options" style={{ "--option-count": field.options.length } as React.CSSProperties}>
        {field.options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={value === option.value ? "is-active" : ""}
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      {field.help && <small>{field.help}</small>}
    </fieldset>
  );
}

export function QuestionsStep({ assessment, answers, onAnswer, onPrevious, onNext }: Props) {
  const [openIds, setOpenIds] = useState<Set<DimensionId>>(() => new Set([assessment.results[0]?.id ?? "salary"]));

  const toggle = (id: DimensionId) => {
    setOpenIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <section className="step-panel question-panel" aria-labelledby="questions-title">
      <div className="tool-section-heading">
        <div>
          <h2 id="questions-title">按最近半年填写</h2>
          <p>展开一个维度，按事实选择或填写。每项完整后立即得到 0–10 分和中文理由，不能手工修改分数。</p>
        </div>
        <div className="question-progress-lockup" aria-live="polite">
          <span>已完成</span>
          <strong>{assessment.completedCount}<small>/9</small></strong>
        </div>
      </div>

      <div className="question-list">
        {assessment.results.map((result) => {
          const meta = DIMENSION_METAS[result.id];
          const open = openIds.has(result.id);
          const answerRecord = answers[result.id];
          return (
            <article className={`question-card${open ? " is-open" : ""}${result.score !== null ? " is-complete" : ""}`} key={result.id}>
              <button
                className="question-summary"
                type="button"
                aria-expanded={open}
                aria-controls={`question-body-${result.id}`}
                onClick={() => toggle(result.id)}
              >
                <span className="question-title">
                  <strong>{meta.name}</strong>
                  <small>{meta.question}</small>
                </span>
                <span className={`question-score${result.score !== null && result.score <= 4 ? " is-low" : ""}`}>
                  {result.score === null ? (
                    "待填写"
                  ) : (
                    <>
                      <b>{result.score}</b>
                      <small>/ 10</small>
                    </>
                  )}
                </span>
                <span className="chevron" aria-hidden="true">⌄</span>
              </button>

              <div className="question-body" id={`question-body-${result.id}`} hidden={!open}>
                <div className="question-meta">
                  <span>重要性 {result.weight}/4</span>
                  <span>权重 {result.normalizedWeight.toFixed(1)}%</span>
                  <span>加权贡献 {result.contribution === null ? "待计算" : `${result.contribution.toFixed(1)} 分`}</span>
                </div>
                <div className="field-grid">
                  {meta.fields.map((field) => (
                    <FieldControl
                      key={field.key}
                      field={field}
                      value={answerRecord[field.key]}
                      onChange={(value) => onAnswer(result.id, field.key, value)}
                    />
                  ))}
                </div>
                <div className={`reason-box${result.score !== null ? " is-ready" : ""}`} aria-live="polite">
                  <span className="reason-label">自动评分说明</span>
                  <p>{result.reason}</p>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <div className="step-actions between">
        <button className="text-button" type="button" onClick={onPrevious}>
          <span aria-hidden="true">←</span> 返回修改权重
        </button>
        <button className="signal-button" type="button" onClick={onNext}>
          {assessment.status === "ready" ? "生成结果" : "查看缺项与进度"}
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}
