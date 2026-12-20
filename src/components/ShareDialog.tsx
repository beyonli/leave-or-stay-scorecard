import { useEffect, useRef, useState } from "react";
import type { AppState } from "../questions";
import type { Assessment } from "../scoring";
import {
  canShareFiles,
  createShareCardImage,
  downloadBlob,
  getShareQrTarget,
  isWeChatBrowser,
  isMiniProgramQrConfigured,
  shareImageFile,
  type ShareImageResult
} from "../share";

interface Props {
  open: boolean;
  state: AppState;
  assessment: Assessment;
  onClose: () => void;
  onToast: (message: string, tone?: "success" | "error" | "info") => void;
}

export function ShareDialog({ open, state, assessment, onClose, onToast }: Props) {
  const [image, setImage] = useState<ShareImageResult | null>(null);
  const [imageError, setImageError] = useState("");
  const [generating, setGenerating] = useState(false);
  const [sharing, setSharing] = useState(false);
  const generationRef = useRef(0);
  const signature = JSON.stringify([state.order, state.weights, state.answers, state.vetoes]);
  const inWeChat = isWeChatBrowser();
  const fileShareSupported = image ? canShareFiles(image.file) : false;
  const miniProgramReady = isMiniProgramQrConfigured();
  const qrTarget = getShareQrTarget();

  const generateImage = async () => {
    const requestId = generationRef.current + 1;
    generationRef.current = requestId;
    setGenerating(true);
    setImageError("");
    try {
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
      const result = await createShareCardImage({ state, assessment, generatedAt: new Date() });
      if (generationRef.current !== requestId) return;
      setImage(result);
    } catch (error) {
      if (generationRef.current !== requestId) return;
      setImage(null);
      setImageError(
        error instanceof Error && error.message === "canvas-unavailable"
          ? "当前浏览器无法创建 Canvas，请更换浏览器后重试。"
          : "结果长图生成失败，请重试。图片只会使用你当前填写的结果。"
      );
    } finally {
      if (generationRef.current === requestId) setGenerating(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setImage(null);
    void generateImage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, signature]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleDownload = () => {
    if (!image) return;
    try {
      downloadBlob(image.blob, image.fileName);
      onToast("PNG 已开始下载。", "success");
    } catch {
      onToast("下载未成功，请长按图片保存或重试。", "error");
    }
  };

  const handleShareImage = async () => {
    if (!image) return;
    setSharing(true);
    try {
      const shared = await shareImageFile(
        image.file,
        `我的工作去留参考：${assessment.total?.toFixed(1)} 分`,
        `要不要离职 · 工作量化打分器：${assessment.total?.toFixed(1)} 分。扫码查看网站。`
      );
      if (shared) onToast("已打开系统分享面板。", "success");
    } catch {
      onToast("系统分享不可用，请改用下载或长按图片保存。", "error");
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="share-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="share-dialog" role="dialog" aria-modal="true" aria-labelledby="share-dialog-title">
        <header className="share-dialog-head">
          <div>
            <h2 id="share-dialog-title">分享我的结果图片</h2>
            <p>图片根据你当前填写的权重、答案、总分、诊断与风险实时生成，只在本机完成。</p>
          </div>
          <button className="dialog-close" type="button" onClick={onClose} aria-label="关闭分享窗口">×</button>
        </header>

        <div className="share-pane image-pane">
          {generating && (
            <div className="share-loading" aria-live="polite">
              <span className="loading-ring" aria-hidden="true" />
              <strong>正在生成你的结果长图…</strong>
              <p>排版 1080 × 1440 PNG，并加入小程序入口二维码。</p>
            </div>
          )}

          {!generating && imageError && (
            <div className="share-error" role="alert">
              <strong>这次没有生成成功</strong>
              <p>{imageError}</p>
              <button className="signal-button" type="button" onClick={() => void generateImage()}>重新生成</button>
            </div>
          )}

          {!generating && image && (
            <>
              <div className="share-image-meta">
                <span>你的结果 · 1080 × 1440 · PNG</span>
                {inWeChat && <strong>长按图片保存</strong>}
              </div>
              <div className="share-image-stage">
                <img
                  src={image.dataUrl}
                  width={image.width}
                  height={image.height}
                  alt={`我的工作去留结果：加权总分 ${assessment.total?.toFixed(1)}，结论 ${assessment.tier ? ({ retain: "坚决留存", observe: "观察留存", plan: "计划离职", leave: "立刻离职" } as const)[assessment.tier] : ""}${state.vetoes.length > 0 ? "，含一票否决风险提示" : ""}，图片含小程序入口二维码`}
                />
              </div>
              {inWeChat ? (
                <p className="wechat-save-copy">微信内请长按上方图片，选择“保存图片”后发送给好友或朋友圈。</p>
              ) : (
                <p className="share-image-copy">图片已包含你的完整结果摘要。保存后发送到微信或朋友圈，对方看到的是图片，不会打开你的填写数据。</p>
              )}
              <p className="share-qr-note">
                {miniProgramReady
                  ? <>微信扫码后将直接打开小程序 <strong>「要不要离职」</strong>，对方可在小程序里做自己的评估。</>
                  : <>当前尚未配置小程序 URL Link，二维码暂指向 <strong>{qrTarget.replace(/^https?:\/\//, "")}</strong>；配置后会直接打开小程序「要不要离职」。</>}
              </p>
              <div className="share-dialog-actions">
                <button className="signal-button" type="button" onClick={handleDownload}>下载 PNG</button>
                {fileShareSupported && !inWeChat && (
                  <button className="outline-button" type="button" onClick={() => void handleShareImage()} disabled={sharing}>
                    {sharing ? "正在唤起…" : "系统分享图片"}
                  </button>
                )}
                <button className="text-button" type="button" onClick={() => void generateImage()}>重新生成</button>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
