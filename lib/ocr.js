"use client";
// Browser-side text extraction: PDFs via pdf.js (text layer), scanned PDFs and photos via
// Tesseract OCR (WASM). Nothing is uploaded to a server.

async function pdfDoc(file) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
}

// rebuild visual lines from pdf.js text items (group by y)
function itemsToLines(items) {
  const rows = new Map();
  for (const it of items) {
    if (!it.str?.trim()) continue;
    const y = Math.round(it.transform[5] / 3) * 3;
    if (!rows.has(y)) rows.set(y, []);
    rows.get(y).push({ x: it.transform[4], s: it.str });
  }
  return [...rows.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([, r]) => r.sort((a, b) => a.x - b.x).map((x) => x.s).join("  "))
    .join("\n");
}

async function ocrCanvasOrImage(src, onProgress) {
  const Tesseract = (await import("tesseract.js")).default;
  const { data } = await Tesseract.recognize(src, "eng", {
    logger: (m) => m.status === "recognizing text" && onProgress?.(`Reading text… ${Math.round(m.progress * 100)}%`),
  });
  return data.text;
}

export async function extractText(file, onProgress = () => {}) {
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!isPdf) {
    onProgress("Running OCR on image…");
    return ocrCanvasOrImage(file, onProgress);
  }
  onProgress("Reading PDF…");
  const doc = await pdfDoc(file);
  let text = "";
  for (let p = 1; p <= Math.min(doc.numPages, 12); p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    text += itemsToLines(tc.items) + "\n";
  }
  if (text.replace(/\s/g, "").length > 80) return text;
  // scanned PDF → render each page and OCR it
  let ocr = "";
  for (let p = 1; p <= Math.min(doc.numPages, 6); p++) {
    onProgress(`Scanned PDF, OCR page ${p}/${Math.min(doc.numPages, 6)}…`);
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale: 2.2 });
    const canvas = document.createElement("canvas");
    canvas.width = vp.width;
    canvas.height = vp.height;
    await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp, canvas }).promise;
    ocr += (await ocrCanvasOrImage(canvas, onProgress)) + "\n";
  }
  return ocr;
}

// ---------- calendar parsing ----------
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
const DATE_RE = /(\d{1,2})(?:st|nd|rd|th)?[\s\-./]*(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*[\s\-.,/]*(\d{2,4})?|(\d{1,2})[\-./](\d{1,2})[\-./](\d{2,4})|(\d{4})-(\d{2})-(\d{2})/gi;

function toIso(m, fallbackYear) {
  let d;
  let mo;
  let y;
  if (m[2]) [d, mo, y] = [Number(m[1]), MONTHS[m[2].toLowerCase().slice(0, 4)] || MONTHS[m[2].toLowerCase().slice(0, 3)], m[3]];
  else if (m[4]) [d, mo, y] = [Number(m[4]), Number(m[5]), m[6]];
  else [y, mo, d] = [m[7], Number(m[8]), Number(m[9])];
  y = y ? Number(String(y).length === 2 ? `20${y}` : y) : fallbackYear;
  if (!mo || mo > 12 || !d || d > 31 || !y) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function guessKind(title) {
  if (/holiday|jayanthi|jayanti|festival|deepavali|diwali|christmas|ganesha|vinayaka|dasara|vijayadashami|rajyotsava|republic|independence|gandhi|eid|bakrid|ugadi|sankranti|pongal|holi\b|good friday|muharram|ramzan|navami|pooja/i.test(title)) return "holiday";
  if (/remedial|review of|progress|finali[sz]ation|submission of|appraisal|commencement|end of|working day|results?|parent teacher|ptm/i.test(title)) return /submission|last date/i.test(title) ? "deadline" : "academic";
  if (/last date|registration|deadline|withdraw|drop|hall ticket|pvp/i.test(title)) return "deadline";
  if (/test|quiz|cie|\bsee\b|exam|examination|practical|viva/i.test(title)) return "exam";
  return "event";
}
function guessExam(title) {
  if (/improvement/i.test(title)) return "IMPROVEMENT";
  if (/semester end|\bsee\b/i.test(title)) return /practical/i.test(title) ? "SEE_LAB" : "SEE";
  const m = title.match(/(?:test|quiz|cie)\s*[-–—_]*\s*([il1|]{1,2}|2)\b/i);
  if (!m) return null;
  const roman = m[1].toLowerCase();
  return roman === "2" || roman.length === 2 ? "CIE2" : "CIE1";
}
export function parseCalendarText(text) {
  const year = Number((text.match(/20\d{2}/) || [])[0]) || new Date().getFullYear();
  const out = [];
  const seen = new Set();
  for (const raw of text.split(/\n+/)) {
    const line = raw.replace(/\s+/g, " ").trim();
    const ds = [...line.matchAll(DATE_RE)];
    if (!ds.length) continue;
    const dates = ds.map((m) => toIso(m, year)).filter(Boolean);
    if (!dates.length) continue;
    let title = line;
    for (const m of ds) title = title.replace(m[0], " ");
    title = title.replace(/[|•]+/g, " ").replace(/\*{2,}/g, " ").replace(/^\s*\d{1,2}[.)]?\s+(?=[A-Za-z])/, "").replace(/\b(mon|tues?|wed(nes)?|thu(rs)?|fri|sat(ur)?|sun)(day)?\b/gi, " ").replace(/[|•]+/g, " ").replace(/\s{2,}/g, " ").trim();
    if (title.length < 3 || /^(from|to|dates?|activity|remarks|sl\.? no\.?)$/i.test(title)) continue;
    const ev = { title: title.slice(0, 120), start: dates[0], end: dates[1] && dates[1] > dates[0] ? dates[1] : null };
    ev.kind = guessKind(ev.title);
    ev.exam = ev.kind === "exam" ? guessExam(ev.title) : null;
    const k = `${ev.title}|${ev.start}`;
    if (!seen.has(k)) {
      seen.add(k);
      out.push(ev);
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}
