import { useEffect, useRef, useState } from "react";

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;

// Renders Claude-generated infographic HTML in a sandboxed iframe (no scripts)
// and exports it as a multi-page A4 PDF.
export function InfographicModal({ title, onGenerate, onClose }) {
  const iframeRef = useRef(null);
  const [html, setHtml] = useState(null);
  const [error, setError] = useState(null);
  const [frameHeight, setFrameHeight] = useState(600);
  const [downloading, setDownloading] = useState(false);

  async function generate() {
    setHtml(null);
    setError(null);
    try {
      const res = await onGenerate();
      setHtml(res.html);
    } catch (err) {
      setError(err.message || "Failed to generate infographic");
    }
  }

  // Guard so React StrictMode's double-mount doesn't fire two Claude calls
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    generate();
  }, []);

  useEffect(() => {
    function onKey(e) { if (e.key === "Escape") onClose(); }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function handleFrameLoad() {
    const doc = iframeRef.current?.contentDocument;
    if (doc?.documentElement) setFrameHeight(doc.documentElement.scrollHeight + 16);
  }

  async function downloadPdf() {
    const doc = iframeRef.current?.contentDocument;
    if (!doc?.body) return;
    setDownloading(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas"),
        import("jspdf"),
      ]);
      const target = doc.documentElement;
      const canvas = await html2canvas(target, {
        scale: 2,
        backgroundColor: "#ffffff",
        width: target.scrollWidth,
        height: target.scrollHeight,
        windowWidth: target.scrollWidth,
        windowHeight: target.scrollHeight,
      });
      const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
      const imgData = canvas.toDataURL("image/jpeg", 0.92);
      const imgHeight = (canvas.height * A4_WIDTH_MM) / canvas.width;
      let offset = 0;
      while (offset < imgHeight) {
        if (offset > 0) pdf.addPage();
        pdf.addImage(imgData, "JPEG", 0, -offset, A4_WIDTH_MM, imgHeight);
        offset += A4_HEIGHT_MM;
      }
      const slug = (title || "proposal").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
      pdf.save(`${slug || "proposal"}-Infographic.pdf`);
    } catch (err) {
      alert("PDF export failed: " + err.message);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4" onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-full flex flex-col"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b">
          <h3 className="font-semibold text-sm truncate">Infographic — {title}</h3>
          <div className="flex gap-2 shrink-0">
            {html && (
              <>
                <button onClick={generate} className="btn-sm bg-gray-500">Regenerate</button>
                <button onClick={downloadPdf} disabled={downloading} className="btn-sm bg-primary-600 disabled:opacity-50">
                  {downloading ? "Preparing…" : "Download PDF"}
                </button>
              </>
            )}
            <button onClick={onClose} className="btn-sm bg-gray-700">Close</button>
          </div>
        </div>
        <div className="overflow-auto flex-1 bg-gray-100 p-2 sm:p-4">
          {!html && !error && (
            <p className="text-sm text-gray-500 text-center py-16">Generating infographic with Claude… this can take a minute.</p>
          )}
          {error && (
            <div className="text-center py-16 space-y-3">
              <p className="text-sm text-red-600">{error}</p>
              <button onClick={generate} className="btn-sm bg-gray-700">Try again</button>
            </div>
          )}
          {html && (
            <iframe
              ref={iframeRef}
              title="Proposal infographic"
              sandbox="allow-same-origin"
              srcDoc={html}
              onLoad={handleFrameLoad}
              style={{ height: frameHeight }}
              className="w-[816px] max-w-none mx-auto block bg-white border-0 shadow"
            />
          )}
        </div>
      </div>
    </div>
  );
}
