import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  DIMENSION_METAS,
  IMPORTANCE_OPTIONS,
  type DimensionId,
  type Importance,
  type WeightMap
} from "../questions";
import type { Assessment } from "../scoring";

interface Props {
  order: DimensionId[];
  weights: WeightMap;
  assessment: Assessment;
  onWeightChange: (id: DimensionId, value: Importance) => void;
  onMoveTo: (id: DimensionId, targetIndex: number) => void;
  onNext: () => void;
}

export function ImportanceStep({ order, weights, assessment, onWeightChange, onMoveTo, onNext }: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: DimensionId; pointerId: number; slots: number[] } | null>(null);
  const [dragId, setDragId] = useState<DimensionId | null>(null);

  const startDrag = (event: ReactPointerEvent<HTMLButtonElement>, id: DimensionId) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const rows = Array.from(listRef.current?.querySelectorAll<HTMLElement>(".sort-row") ?? []);
    const slots = rows.map((row) => {
      const rect = row.getBoundingClientRect();
      return rect.top + rect.height / 2;
    });
    dragRef.current = { id, pointerId: event.pointerId, slots };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragId(id);
  };

  const moveDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    let target = drag.slots.findIndex((midpoint) => event.clientY < midpoint);
    if (target === -1) target = drag.slots.length - 1;
    onMoveTo(drag.id, target);
  };

  const endDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragId(null);
  };

  const moveWithKeyboard = (id: DimensionId, direction: -1 | 1) => {
    const index = order.indexOf(id);
    const target = index + direction;
    if (target >= 0 && target < order.length) onMoveTo(id, target);
  };

  return (
    <section className="step-panel" aria-labelledby="importance-title">
      <div className="section-heading">
        <div>
          <span className="eyebrow">STEP 01 / 定权重</span>
          <h2 id="importance-title">先决定：什么对你最重要</h2>
          <p>拖动左侧手柄调整顺序；顺序决定结果展示和低分诊断的优先级。每个维度的重要性等级就是它的原始权重。</p>
        </div>
        <div className="weight-summary" aria-live="polite">
          <span>当前总权重</span>
          <strong>{assessment.totalWeight}</strong>
        </div>
      </div>

      {assessment.totalWeight === 0 && (
        <div className="inline-alert warning" role="alert">
          <strong>还没有有效权重</strong>
          <span>请至少给一个维度选择“一般”或更高的重要性，系统才能计算属于你的总分。</span>
        </div>
      )}

      <div className="sort-list" ref={listRef}>
        {order.map((id, index) => {
          const meta = DIMENSION_METAS[id];
          const weight = weights[id];
          const percent = assessment.normalizedWeights[id];
          return (
            <article
              className={`sort-row${dragId === id ? " is-dragging" : ""}`}
              data-dimension={id}
              key={id}
            >
              <button
                className="drag-handle"
                type="button"
                aria-label={`拖动调整${meta.name}的顺序。也可用上下方向键移动`}
                title="拖动排序"
                onPointerDown={(event) => startDrag(event, id)}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onKeyDown={(event) => {
                  if (event.key === "ArrowUp") {
                    event.preventDefault();
                    moveWithKeyboard(id, -1);
                  }
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    moveWithKeyboard(id, 1);
                  }
                }}
              >
                <span aria-hidden="true">⠿</span>
              </button>

              <span className="row-index" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>

              <div className="row-title">
                <h3>{meta.name}</h3>
                <span className={`weight-percent${weight === 0 ? " is-zero" : ""}`}>
                  权重 {percent.toFixed(1)}%
                </span>
              </div>

              <div className="row-actions">
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`上移${meta.name}`}
                  disabled={index === 0}
                  onClick={() => moveWithKeyboard(id, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`下移${meta.name}`}
                  disabled={index === order.length - 1}
                  onClick={() => moveWithKeyboard(id, 1)}
                >
                  ↓
                </button>
              </div>

              <div className="importance-control" role="group" aria-label={`${meta.name}的重要性`}>
                {IMPORTANCE_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={`importance-option${weight === option.value ? " is-active" : ""}`}
                    aria-pressed={weight === option.value}
                    onClick={() => onWeightChange(id, option.value)}
                    title={`${option.short} · ${option.label}`}
                  >
                    <b>{option.short}</b>
                    <span>{option.label}</span>
                  </button>
                ))}
              </div>
            </article>
          );
        })}
      </div>

      <div className="step-actions end">
        <button className="primary-button" type="button" onClick={onNext}>
          填写现状
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}
