import React, { useEffect, useMemo } from "react";

/**
 * Global MediaViewer
 * Props:
 *  - open (bool)
 *  - src (string) - required
 *  - type (optional) - 'image'|'video'|'pdf'|'doc'|'other' (inferred if omitted)
 *  - title (optional)
 *  - onClose() required
 *
 * Notes:
 *  - For doc/docx/ppt/xls, uses Microsoft Office embed viewer (public accessible URL required).
 *  - For PDF uses iframe embed (browser PDF viewer).
 *  - If documents are behind authentication you should provide an authenticated public URL or use a server proxy.
 */

export default function MediaViewer({
  open,
  src,
  type: forcedType,
  title,
  onClose,
}) {
  useEffect(() => {
    if (!open) return;
    function handleKey(e) {
      if (e.key === "Escape") onClose && onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  const inferType = (url) => {
    if (!url) return "other";
    const ext = (url.split(".").pop() || "").split(/\#|\?/)[0].toLowerCase();
    if (!ext) return "other";
    if (["png", "jpg", "jpeg", "gif", "webp", "bmp"].includes(ext))
      return "image";
    if (["mp4", "m4v", "webm", "ogv", "ogg"].includes(ext)) return "video";
    if (ext === "pdf") return "pdf";
    if (["doc", "docx", "ppt", "pptx", "xls", "xlsx"].includes(ext))
      return "doc";
    return "other";
  };

  const type = forcedType || inferType(src);

  const wrapperStyle = {
    zIndex: 22000,
    position: "fixed",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px",
  };

  const backdropStyle = {
    position: "fixed",
    inset: 0,
    background: "rgba(6,8,15,0.6)",
    backdropFilter: "blur(2px)",
  };

  const boxStyle = {
    width: "92%",
    maxWidth: 1100,
    maxHeight: "90vh",
    background: "#fff",
    borderRadius: 12,
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
    boxShadow: "0 30px 60px rgba(2,6,23,0.35)",
    border: "1px solid rgba(15,23,42,0.04)",
  };

  const headerStyle = {
    padding: "12px 16px",
    borderBottom: "1px solid rgba(15,23,42,0.06)",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  };

  const contentStyle = {
    padding: 12,
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    overflow: "auto",
    flex: 1,
    background: "#f8fafc",
  };

  const footerStyle = {
    padding: "10px 14px",
    borderTop: "1px solid rgba(15,23,42,0.03)",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  };

  if (!open || !src) return null;

  // prefer Microsoft Office viewer for Office docs (public URL required)
  const officeViewer = (url) =>
    `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`;

  const niceTypeLabel = (t) => {
    switch (t) {
      case "image":
        return "Image";
      case "video":
        return "Video";
      case "pdf":
        return "PDF";
      case "doc":
        return "Document";
      default:
        return "File";
    }
  };

  return (
    <>
      <div style={backdropStyle} onClick={() => onClose && onClose()} />
      <div style={wrapperStyle} role="dialog" aria-modal="true">
        <div style={boxStyle} onClick={(e) => e.stopPropagation()}>
          <div style={headerStyle}>
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <div style={{ fontWeight: 700, fontSize: 16 }}>
                {title || "Preview"}
              </div>
              <div
                style={{
                  color: "#6b7280",
                  fontSize: 12,
                  textTransform: "uppercase",
                  letterSpacing: 0.6,
                }}
              >
                {niceTypeLabel(type)}
              </div>
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <a
                href={src}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm btn-outline-secondary"
                style={{ textDecoration: "none" }}
              >
                Open
              </a>

              <a
                href={src}
                download
                className="btn btn-sm btn-outline-primary"
                style={{ textDecoration: "none" }}
              >
                Download
              </a>

              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => onClose && onClose()}
              >
                Close
              </button>
            </div>
          </div>

          <div style={contentStyle}>
            {/* IMAGE */}
            {type === "image" && (
              <img
                src={src}
                alt={title || "image"}
                style={{
                  maxWidth: "100%",
                  maxHeight: "80vh",
                  borderRadius: 8,
                  objectFit: "contain",
                }}
              />
            )}

            {/* VIDEO */}
            {type === "video" && (
              <video
                src={src}
                controls
                style={{ width: "100%", maxHeight: "80vh", borderRadius: 6 }}
              />
            )}

            {/* PDF */}
            {type === "pdf" && (
              <iframe
                title={title || "pdf"}
                src={src}
                style={{ width: "100%", height: "80vh", border: 0 }}
              />
            )}

            {/* Office docs (doc, docx, ppt, xls) */}
            {type === "doc" && (
              <iframe
                title={title || "doc"}
                src={officeViewer(src)}
                style={{ width: "100%", height: "80vh", border: 0 }}
              />
            )}

            {/* other */}
            {type === "other" && (
              <div style={{ textAlign: "center" }}>
                <div style={{ marginBottom: 12, color: "#374151" }}>
                  Preview not available for this file type.
                </div>
                <a className="btn btn-primary" href={src} download>
                  Download
                </a>
              </div>
            )}
          </div>

          <div style={footerStyle}>
            <div
              className="small text-muted"
              style={{
                fontSize: 12,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                maxWidth: "80%",
              }}
            >
              {src}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <a
                href={src}
                target="_blank"
                rel="noreferrer"
                className="btn btn-sm btn-outline-primary"
              >
                Open raw
              </a>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
