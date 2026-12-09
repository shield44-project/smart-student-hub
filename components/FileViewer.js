"use client";
// In-app viewer so students can read notes without leaving the site.
// PDFs render with pdf.js; code/text/markdown/notebooks are fetched and shown inline; Office files use
// Microsoft's embed viewer; Google Drive / YouTube use their official embeds.
import { useEffect, useRef, useState } from "react";
import Markdown from "./Markdown";

const TEXT = new Set(["c", "cpp", "h", "java", "py", "md", "txt", "l", "y", "sh", "sql", "js", "ino", "csv", "json", "html", "css"]);
const IMG = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg"]);
const OFFICE = new Set(["ppt", "pptx", "doc", "docx", "xls", "xlsx"]);
const RECENT = "ssh_recent_files";

export function rememberRecent(file) {
  try {
    const prev = JSON.parse(localStorage.getItem(RECENT) || "[]").filter((f) => f.url !== file.url);
    localStorage.setItem(RECENT, JSON.stringify([{ title: file.title, url: file.url, raw: file.raw, ext: file.ext, kind: file.kind, course: file.course, at: Date.now() }, ...prev].slice(0, 12)));
  } catch {}
}
export function recentFiles() {
  try {
    return JSON.parse(localStorage.getItem(RECENT) || "[]");
  } catch {
    return [];
  }
}

function modeOf(f) {
  const url = f.url || "";
  const drive = url.match(/drive\.google\.com\/file\/d\/([^/?#]+)/) || url.match(/[?&]id=([^&#]+)/);
  if (drive && /drive\.google|docs\.google/.test(url)) {
    // PDFs: stream through our proxy and render with pdf.js (works without Google cookies); others: Drive's embed
    if ((f.ext || "").toLowerCase() === "pdf" || /\.pdf$/i.test(f.title || "")) return { mode: "pdf", src: `/api/drive?id=${drive[1]}`, fallback: `https://drive.google.com/file/d/${drive[1]}/preview` };
    return { mode: "iframe", src: `https://drive.google.com/file/d/${drive[1]}/preview` };
  }
  const gdoc = url.match(/docs\.google\.com\/(document|presentation|spreadsheets|forms)\/d\/([^/?#]+)/);
  if (gdoc) return { mode: "iframe", src: gdoc[1] === "forms" ? `https://docs.google.com/forms/d/${gdoc[2]}/viewform?embedded=true` : `https://docs.google.com/${gdoc[1]}/d/${gdoc[2]}/preview` };
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{6,})/);
  if (yt) return { mode: "iframe", src: `https://www.youtube.com/embed/${yt[1]}` };
  const ext = (f.ext || url.split("?")[0].split(".").pop() || "").toLowerCase();
  const raw = f.raw || (url.includes("github.com") ? url.replace("github.com", "raw.githubusercontent.com").replace("/blob/", "/") : url);
  if (ext === "pdf") return { mode: "pdf", src: raw };
  if (IMG.has(ext)) return { mode: "img", src: raw };
  if (ext === "ipynb") return { mode: "notebook", src: raw };
  if (TEXT.has(ext)) return { mode: ext === "md" ? "markdown" : "text", src: raw, ext };
  if (OFFICE.has(ext)) return { mode: "iframe", src: `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(raw)}` };
  return { mode: "external" };
}

function PdfView({ src, fallback }) {
  const box = useRef(null);
  const doc = useRef(null);
  const [pages, setPages] = useState(0);
  const [shown, setShown] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [err, setErr] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const d = await pdfjs.getDocument({ url: src }).promise;
        if (cancelled) return;
        doc.current = d;
        setPages(d.numPages);
        setShown(Math.min(4, d.numPages));
      } catch (e) {
        if (!cancelled) setErr(e.message || "Could not load PDF");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [src]);

  useEffect(() => {
    const d = doc.current;
    const el = box.current;
    if (!d || !el) return;
    let cancelled = false;
    (async () => {
      el.innerHTML = "";
      const width = Math.min(el.clientWidth - 8, 1100);
      for (let p = 1; p <= shown && !cancelled; p++) {
        const page = await d.getPage(p);
        const base = page.getViewport({ scale: 1 });
        const scale = (width / base.width) * zoom;
        const vp = page.getViewport({ scale: scale * (window.devicePixelRatio || 1) });
        const canvas = document.createElement("canvas");
        canvas.width = vp.width;
        canvas.height = vp.height;
        canvas.style.width = `${vp.width / (window.devicePixelRatio || 1)}px`;
        canvas.style.maxWidth = "none";
        canvas.className = "pdf-page";
        el.appendChild(canvas);
        await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp, canvas }).promise;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [shown, zoom, pages]);

  if (err) return fallback ? <iframe src={fallback} title="Drive preview" className="viewer-frame" /> : <div className="empty">Couldn't render this PDF in the app ({err}). Use “Open original”.</div>;
  return (
    <div className="viewer-pdf">
      <div className="viewer-tools">
        <span className="small">{pages ? `${Math.min(shown, pages)} of ${pages} pages` : "Loading PDF…"}</span>
        <button className="btn sm" onClick={() => setZoom((z) => Math.max(0.5, z - 0.15))}>−</button>
        <span className="small mono">{Math.round(zoom * 100)}%</span>
        <button className="btn sm" onClick={() => setZoom((z) => Math.min(2.5, z + 0.15))}>+</button>
      </div>
      <div ref={box} className="viewer-pages" />
      {shown < pages && (
        <div style={{ textAlign: "center", padding: 12 }}>
          <button className="btn" onClick={() => setShown((s) => Math.min(pages, s + 6))}>Load more pages</button>{" "}
          <button className="btn ghost" onClick={() => setShown(pages)}>Load all</button>
        </div>
      )}
    </div>
  );
}

function TextView({ src, markdown, notebook }) {
  const [text, setText] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    fetch(src)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setText)
      .catch((e) => setErr(e.message));
  }, [src]);
  if (err) return <div className="empty">Couldn't load this file ({err}).</div>;
  if (text == null) return <p className="muted" style={{ padding: 20 }}>Loading…</p>;
  if (notebook) {
    try {
      const nb = JSON.parse(text);
      return (
        <div className="viewer-text">
          {nb.cells.map((c, i) => {
            const body = Array.isArray(c.source) ? c.source.join("") : c.source;
            return c.cell_type === "markdown" ? <div key={i} className="nb-md"><Markdown text={body} /></div> : <pre key={i}>{body}</pre>;
          })}
        </div>
      );
    } catch {
      /* fall through */
    }
  }
  return <div className="viewer-text">{markdown ? <Markdown text={text} /> : <pre>{text}</pre>}</div>;
}

export default function FileViewer({ file, onClose }) {
  const [max, setMax] = useState(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!file) return;
    rememberRecent(file);
    const onKey = (e) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [file]);
  if (!file) return null;
  const m = modeOf(file);
  return (
    <div className="viewer-bg" onClick={onClose}>
      <div className={`viewer ${max ? "viewer-max" : ""}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={file.title}>
        <header className="viewer-head">
          <div style={{ minWidth: 0, flex: 1 }}>
            <b className="viewer-title">{file.title}</b>
            <span className="tiny muted">{[file.course && file.courseLabel, file.unit && `Unit ${file.unit}`, file.type, (file.source || "").replace("github:", "")].filter(Boolean).join(" · ")}</span>
          </div>
          <a className="btn sm" href={file.url} target="_blank" rel="noreferrer">Open original</a>
          {file.raw && m.mode !== "iframe" && <a className="btn sm" href={file.raw} download>Download</a>}
          <button className="btn sm" onClick={() => setMax(!max)} aria-label="Toggle full screen">{max ? "Restore" : "Expand"}</button>
          <button className="btn sm dark" onClick={onClose} aria-label="Close">Close</button>
        </header>
        <div className="viewer-body">
          {m.mode === "pdf" && <PdfView src={m.src} fallback={m.fallback} />}
          {m.mode === "img" && <div style={{ textAlign: "center", padding: 12 }}><img src={m.src} alt={file.title} style={{ maxWidth: "100%" }} /></div>}
          {m.mode === "text" && <TextView src={m.src} />}
          {m.mode === "markdown" && <TextView src={m.src} markdown />}
          {m.mode === "notebook" && <TextView src={m.src} notebook />}
          {m.mode === "iframe" && <iframe src={m.src} title={file.title} className="viewer-frame" allow="autoplay; fullscreen" allowFullScreen />}
          {m.mode === "external" && (
            <div className="empty" style={{ margin: 20 }}>
              This file type can't be previewed here. <a href={file.url} target="_blank" rel="noreferrer">Open it in a new tab</a>.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
