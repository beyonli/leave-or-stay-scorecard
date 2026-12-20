import { useEffect, useMemo, useRef, useState } from "react";
import type { AppState } from "../questions";
import type { Assessment } from "../scoring";
import {
  buildShareUrl,
  canShareFiles,
  copyText,
  createShareCardImage,
  downloadBlob,
  isWeChatBrowser,
  shareImageFile,
  shareLinkNative,
  type ShareImageResult
} from "../share";

export type ShareMode = "image" | "link";

interface Props {
  open: boolean;
  initialMode: ShareMode;
  state: AppState;
  assessment: Assessment;
  onClose: () => void;
  onToast: (message: string, tone?: "success" | "error" | "info") => void;
}

export function ShareDialog({ open, initialMode, state, assessment, onClose, onToast }: Props) {
  const [mode, setMode] = useState<ShareMode>(initialMode);
  const [image, setImage] = useState<ShareImageResult | null>(null);
  const [imageError, setImageError] = useState<string>("");
  const [generating, setGenerating] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "manual">("idle");
  const [sharing, setSharing] = useState(false);
  const linkInputRef = useRef<HTMLInputElement>(null);
  const generationRef = useRef(0);
  const signature = JSON.stringify([state.order, state.weights, state.answers, state.vetoes, state]);
  const shareUrl = useMemo(() => buildShareUrl(state), [state]);
  const inWeChat = isWeChatBrowser();
  const fileShareSupported = image ? canShareFiles(image.file) : false;
  const linkShareSupported = typeof navigator.share === "function";

  const generateImage = async () => {
    const requestId = generationRef.current + 1;
    generationRef.current = requestId;
    setGenerating(true);
    setImageError("");
    try {
      // 让加载状态先完成一次绘制，再执行 Canvas 导出。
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
          : "长图生成失败。请点击重试；若仍失败，可改用分享链接。"
      );
    } finally {
      if (generationRef.current === requestId) setGenerating(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setCopyState("idle");
  }, [open, initialMode]);

  useEffect(() => {
    if (!open || mode !== "image") return;
    setImage(null);
    void generateImage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, signature]);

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
        `要不要离职 · 工作量化打分器：${assessment.total?.toFixed(1)} 分`
      );
      if (shared) onToast("已打开系统分享面板。", "success");
    } catch {
      onToast("系统分享不可用，请改用下载或长按图片保存。", "error");
    } finally {
      setSharing(false);
    }
  };

  const handleCopy = async () => {
    const input = linkInputRef.current;
    input?.focus();
    input?.select();
    const copied = await copyText(shareUrl);
    if (copied) {
      setCopyState("copied");
      onToast("分享链接已复制。", "success");
    } else {
      input?.focus();
      input?.select();
      setCopyState("manual");
      onToast("浏览器阻止了自动复制，链接已全选，请按 Ctrl/Cmd+C 复制。", "info");
    }
  };

  const handleNativeLink = async () => {
    try {
      const shared = await shareLinkNative(
        shareUrl,
        "我的工作去留参考",
        "打开要不要离职·工作量化打分器，查看完整评分、理由与风险项。"
      );
      if (shared) onToast("已打开系统分享面板。", "success");
    } catch {
      onToast("系统分享不可用，请使用复制链接。", "error");
    }
  };

  return (
    <div className="share-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="share-dialog" role="dialog" aria-modal="true" aria-labelledby="share-dialog-title">
        <header className="share-dialog-head">
          <div>
            <h2 id="share-dialog-title">分享这份结果</h2>
            <p>两种方式都只在本机生成，不会上传你的答案。</p>
          </div>
          <button className="dialog-close" type="button" onClick={onClose} aria-label="关闭分享窗口">×</button>
        </header>

        <div className="share-tabs" role="tablist" aria-label="分享方式">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "image"}
            className={mode === "image" ? "is-active" : ""}
            onClick={() => setMode("image")}
          >
            分享图片
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "link"}
            className={mode === "link" ? "is-active" : ""}
            onClick={() => setMode("link")}
          >
            复制链接
          </button>
        </div>

        {mode === "image" && (
          <div className="share-pane image-pane" role="tabpanel">
            {generating && (
              <div className="share-loading" aria-live="polite">
                <span className="loading-ring" aria-hidden="true" />
                <strong>正在生成长图…</strong>
                <p>排版 1080 × 1440 PNG，只在本机完成。</p>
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
                  <span>1080 × 1440 · PNG · 本地生成</span>
                  {inWeChat && <strong>长按图片保存</strong>}
                </div>
                <div className="share-image-stage">
                  <img src={image.dataUrl} width={image.width} height={image.height} alt={`加权总分 ${assessment.total?.toFixed(1)} 的分享卡片`} />
                </div>
                {inWeChat ? (
                  <p className="wechat-save-copy">微信内请长按上方图片，选择“保存图片”后发送给好友或朋友圈。</p>
                ) : (
                  <p className="share-image-copy">图片已生成。发微信或朋友圈时，图片比网页预览更稳定。</p>
                )}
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
        )}

        {mode === "link" && (
          <div className="share-pane link-pane" role="tabpanel">
            <div className="link-pane-copy">
              <strong>完整结果已写进这条链接</strong>
              <p>对方打开后会直接看到你的权重、得分、理由和一票否决状态。链接不会上传到任何服务器。</p>
            </div>
            <label htmlFor="share-link-field">分享链接</label>
            <div className="share-link-field">
              <input
                ref={linkInputRef}
                id="share-link-field"
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(event) => event.currentTarget.select()}
                aria-describedby="share-link-help"
              />
            </div>
            <p id="share-link-help" className={`share-copy-state${copyState === "manual" ? " is-manual" : ""}`}>
              {copyState === "copied" && "已复制，可以直接粘贴到微信。"}
              {copyState === "manual" && "自动复制被浏览器拦截：链接已全选，请按 Ctrl/Cmd+C，手机请长按输入框复制。"}
              {copyState === "idle" && "点击复制；若浏览器拦截，可长按或全选输入框手动复制。"}
            </p>
            <div className="share-dialog-actions">
              <button className="signal-button" type="button" onClick={() => void handleCopy()}>
                {copyState === "copied" ? "已复制，再复制一次" : "复制分享链接"}
              </button>
              {linkShareSupported && (
                <button className="outline-button" type="button" onClick={() => void handleNativeLink()}>系统分享链接</button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
