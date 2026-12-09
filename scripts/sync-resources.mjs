#!/usr/bin/env node
// Crawls public RVCE study-material repositories on GitHub (and the Drive index
// published by RVCE-Utility) and writes data/resources.json.
// Usage:  GITHUB_TOKEN=... node scripts/sync-resources.mjs   (token optional, raises rate limit)
import fs from "node:fs";
import path from "node:path";

const OUT = path.join(process.cwd(), "data", "resources.json");
const TOKEN = process.env.GITHUB_TOKEN || "";

// repo -> defaults used when the path itself says nothing about semester/branch
export const REPOS = [
  ["shield44-project/RVCE_FIRST_YEAR_NOTES", { branch: "All", sem: null, firstYear: true }],
  ["AnanthMAthreya/1st-year-resources-2022-scheme-rvce", { branch: "All", sem: null, firstYear: true }],
  ["pvjambur/1st_year_notes_RVCE", { branch: "All", sem: null, firstYear: true }],
  ["izzarzn/RVCE-Manual", { branch: "All", sem: 2, firstYear: true }],
  ["AnanthMAthreya/2nd-year-resources-2022-scheme-rvce", { branch: "CSE", sem: null }],
  ["18praneeth/RVCE-3rd-Sem-CSE-lab-programs-OS-DSA", { branch: "CSE", sem: 3 }],
  ["RohithgowdaM/RVCE-3rdsem-OS-lab-programs", { branch: "CSE", sem: 3 }],
  ["RohithgowdaM/RVCE-3rd-sem-DSA-lab-programs", { branch: "CSE", sem: 3 }],
  ["KTS-o7/LAB_Programs_Rvce_2ndYear", { branch: "CSE", sem: 3 }],
  ["VivaanHooda/RVCE-ISE-Sem3", { branch: "ISE", sem: 3 }],
  ["18praneeth/RVCE-4th-Sem-CSE-lab-programs-DAA-OOPS", { branch: "CSE", sem: 4 }],
  ["RohithgowdaM/RVCE-4th-sem-DAA-LAB-progs", { branch: "CSE", sem: 4 }],
  ["RohithgowdaM/RVCE-Java_programs", { branch: "CSE", sem: 4 }],
  ["CodeSubz/RVCE4thSem", { branch: "CSE", sem: 4 }],
  ["knotescentral-rvce/RVCE-Notes-CSE", { branch: "CSE", sem: 4 }],
  ["AnanthMAthreya/3rd-year-resources-2022-scheme-rvce", { branch: "CSE", sem: null }],
  ["CodeSubz/RVCE5thSem", { branch: "CSE", sem: 5 }],
  ["AmulyaSKumar/5thSem_RVCE_2022Scheme", { branch: "CSE", sem: 5 }],
  ["NikhilParashuramBakale/5th_sem_RVCE_Notes", { branch: "CSE", sem: 5 }],
  ["18praneeth/RVCE-5th-Sem-CSE-lab-programs-NPS", { branch: "CSE", sem: 5 }],
  ["RohithgowdaM/RVCE-5th-sem-AIML-lab-progs", { branch: "CSE", sem: 5 }],
  ["naveensc052/AIML_LAB_PROGRAMS_RVCE", { branch: "CSE", sem: 5 }],
  ["CodeSubz/RVCE6thSem", { branch: "CSE", sem: 6 }],
  ["AmulyaSKumar/6th_Sem_RVCE_2022Scheme", { branch: "CSE", sem: 6 }],
  ["18praneeth/RVCE-6th-Sem-CSE-lab-programs-CD", { branch: "CSE", sem: 6 }],
  ["RohithgowdaM/RVCE-6th-sem-CD-lab-programs", { branch: "CSE", sem: 6 }],
  ["AnanthMAthreya/4th_year_resources_2022_scheme_RVCE", { branch: "CSE", sem: 7, also: [8] }],
  ["18praneeth/RVCE-7th-Sem-CSE-lab-programs-CGVR-PADP", { branch: "CSE", sem: 7 }],
  ["RohithgowdaM/RVCE-7th-sem-PADP-lab-programs", { branch: "CSE", sem: 7 }],
  ["NikhilParashuramBakale/7th_sem_RVCE_Notes", { branch: "CSE", sem: 7 }],
  ["ksj9605/RVCE-ECE", { branch: "ECE", sem: null }],
  ["sarthak1gupta/AC-Lab_RVCE", { branch: "ECE", sem: null }],
  ["Sushanth-S-Rao/RVCE-Mtech-CSE", { branch: "MTech CSE", sem: null, program: "MTech" }],
  ["RohithgowdaM/Placement-prep", { branch: "All", sem: null, kind: "Placement", also: [6, 7, 8] }],
  ["rvce-latex/Project-Report-Template", { branch: "All", sem: null, kind: "Project", also: [5, 6, 7, 8] }],
  ["nithya333/Major-Proj-Report-CS", { branch: "CSE", sem: 8, kind: "Project", also: [7] }],
  ["AmulyaSKumar/4thSem_RVCE-2022Scheme", { branch: "CSE", sem: 4 }],
  ["VivaanHooda/RVCE-ISE-Sem4", { branch: "ISE", sem: 4 }],
  ["Raged-Pineapple/3rd-Sem-QPs-RVCE-ISE", { branch: "ISE", sem: 3 }],
  ["joshalva23/RVCE-Lab-Programs-Year-1", { branch: "All", sem: null, firstYear: true }],
  ["joshalva23/RVCE-Lab-Programs-Sem3", { branch: "CSE", sem: 3 }],
  ["joshalva23/RVCE-Lab-Programs-Sem-4", { branch: "CSE", sem: 4 }],
  ["joshalva23/RVCE-Lab_Programs-Sem6", { branch: "CSE", sem: 6 }],
  ["Deeku-01/DAAprgs.c", { branch: "CSE", sem: 4 }],
  ["aditi-pai04/Compiler_design_progs", { branch: "CSE", sem: 6 }],
  ["SandeshDattatri/RVCE-LAB", { branch: "CSE", sem: null }],
  ["ArpitaChikkodi/RVCE", { branch: "CSE", sem: null }],
  ["Manjunath728/RVCE-lab", { branch: "CSE", sem: null }],
  ["codingclubrvce/RVCE-Coding-Bootkit", { branch: "All", sem: null, kind: "Coding" }],
];

const DOC_EXT = new Set(["pdf", "pptx", "ppt", "docx", "doc", "md", "txt", "ipynb", "c", "cpp", "java", "py", "l", "y", "ino", "xlsx", "jpg", "jpeg", "png", "sh", "sql", "js"]);
const SKIP = /(^|\/)(\.github|node_modules|\.vscode|gitAssets|assets)(\/|$)|\.ds_store$|readme\.md$|license/i;

export function detectSem(p) {
  const s = p.toLowerCase();
  let m = s.match(/(\d)\s*(?:st|nd|rd|th)[\s_-]*sem/) || s.match(/sem(?:ester)?[\s_-]*(\d)/);
  if (m) return Number(m[1]);
  const words = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8 };
  m = s.match(/(first|second|third|fourth|fifth|sixth|seventh|eighth)[\s_-]*sem/);
  if (m) return words[m[1]];
  if (/\bp[\s_-]*cycle|physics cycle/.test(s)) return 2;
  if (/\bc[\s_-]*cycle|chemistry cycle/.test(s)) return 1;
  return null;
}

// RVCE CSE scheme: where a course usually sits, used only when the path names no semester
const SUBJECT_SEM = [
  [/\b(dsa|data ?structures?|\bos\b|operating systems?|adld|ldco|logic design)\b/i, 3],
  [/\b(daa|design and analysis|algorithms?|java|oops?|\bcn\b|computer networks?|\bdm\b|discrete)\b/i, 4],
  [/\b(dbms|database|aiml|machine learning|toc|theory of computation|big data|\bcc\b|cloud)\b/i, 5],
  [/\b(cd ?lab|compiler|cns|cryptography|\bdht\b)\b/i, 6],
  [/\b(cgvr|graphics|padp|parallel)\b/i, 7],
];
export function semFromSubject(p) {
  for (const [re, sem] of SUBJECT_SEM) if (re.test(p)) return sem;
  return null;
}

// First year follows the shield44-project/RVCE_FIRST_YEAR_NOTES layout:
// Sem 1 = Chemistry cycle, Sem 2 = Physics cycle. Used when a first-year path names no semester.
const FIRST_YEAR = [
  [/physics|\bphy\b|programming in c|principles of c|c programming|\bpoc\b|kannada|idea ?lab|\bai\b|artificial intelligence|22ma21|maths?\s*\(?22ma2|\betc\b|emerging tech|electrical/i, 2],
  [/chemistry|\bchem|caed|caeg|drawing|python|\bplc\b|yoga|english|constitution|\bic\b|22ma11|\besc\b|engineering science|civil|electronics|mechanical|foic/i, 1],
];
export function firstYearSem(p) {
  for (const [re, sem] of FIRST_YEAR) if (re.test(p)) return sem;
  return null;
}

// branch hints inside paths
export function detectBranch(p, fallback) {
  const s = p.toLowerCase();
  if (/aiml core|-sem-aiml|\baiml\b(?! ?lab)/.test(s) && !/only for cs/.test(s)) return "AIML";
  if (/-sem-ece|\bece\b|ec stream|\(ec\b/.test(s)) return "ECE";
  if (/-sem-bt\b/.test(s)) return "BT";
  if (/-sem-cse|only for cs|cs stream/.test(s)) return "CSE";
  return fallback;
}

export function detectType(p) {
  const s = p.toLowerCase();
  if (/(question|\bqp\b|\/qp|paper|cie|see|pyq|prev|quiz|assignment)/.test(s)) return "Question Papers";
  if (/(lab|prog|program|experiment|\.c$|\.cpp$|\.java$|\.py$|\.ipynb$|\.l$|\.y$|\.ino$)/.test(s)) return "Lab & Code";
  if (/(text ?book|reference|books?\/|grewal)/.test(s)) return "Textbooks";
  if (/(\.pptx?$|ppt|slides)/.test(s)) return "Slides";
  return "Notes";
}

const GENERIC = /^(\d(st|nd|rd|th)[\s_-]*sem.*|sem(ester)?[\s_-]*\d.*|notes|resources|unit[\s_-]*\d.*|module[\s_-]*\d.*|qp|question papers?|books?|textbooks?|lab.*|ppts?|slides|cie|see|docs?|reference books|prev.*|\d{4}.*|only for cs and is|common for.*|core|prog(ram)?[\s_-]*\d+|program\d+|year[\s_-]*\d|.*-main|2021 cies.*|[\d]+ - .*)$/i;

export function detectSubject(parts) {
  for (const seg of parts.slice(0, -1)) {
    if (!GENERIC.test(seg.trim())) return seg.replace(/[_]+/g, " ").trim();
  }
  return parts.length > 1 ? parts[parts.length - 2] : "General";
}

async function gh(url) {
  const headers = { "User-Agent": "smart-student-hub-sync", Accept: "application/vnd.github+json" };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  const r = await fetch(url, { headers });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

function enc(p) {
  return p.split("/").map(encodeURIComponent).join("/");
}

async function crawlRepo(full, def) {
  const meta = await gh(`https://api.github.com/repos/${full}`);
  const br = meta.default_branch;
  const tree = await gh(`https://api.github.com/repos/${full}/git/trees/${br}?recursive=1`);
  const items = [];
  for (const t of tree.tree) {
    if (t.type !== "blob" || SKIP.test(t.path)) continue;
    const ext = t.path.split(".").pop().toLowerCase();
    if (!DOC_EXT.has(ext)) continue;
    const parts = t.path.split("/");
    // general guides (coding/placement/project) aren't tied to a course semester
    const sem = def.kind ? def.sem ?? null : detectSem(t.path) ?? def.sem ?? (def.firstYear ? firstYearSem(t.path) : semFromSubject(t.path)) ?? null;
    items.push({
      title: parts[parts.length - 1].replace(/\.[^.]+$/, "").replace(/[_]+/g, " "),
      ext,
      sem,
      branch: detectBranch(t.path, def.branch),
      program: def.program || "BE",
      also: def.firstYear && sem == null ? [1, 2] : def.also || undefined,
      subject: def.kind || detectSubject(parts),
      type: def.kind === "Placement" ? "Placement" : def.kind === "Coding" ? "Coding Guides" : def.kind === "Project" ? "Projects & Internship" : detectType(t.path),
      folder: parts.slice(0, -1).join(" / "),
      source: `github:${full}`,
      url: `https://github.com/${full}/blob/${br}/${enc(t.path)}`,
      raw: `https://raw.githubusercontent.com/${full}/${br}/${enc(t.path)}`,
      size: t.size || 0,
    });
  }
  return { repo: { name: full, url: meta.html_url, description: meta.description, stars: meta.stargazers_count, branch: def.branch, sem: def.sem, files: items.length }, items };
}

// RVCE Utility's live notes index (Google Drive folder tree published on GitHub). Layout:
//   1 Year / C - Cycle | P - Cycle / <Course> / ...   and   N Year / <sem>-Sem-<BRANCH> / <Course> / ...
const UTILITY_INDEX = "https://raw.githubusercontent.com/RVCE-Utility/rvce-utility-file/refs/heads/main/folderHierarchy.json";
async function crawlUtilityDrive() {
  const r = await fetch(UTILITY_INDEX);
  if (!r.ok) throw new Error(`${r.status} ${UTILITY_INDEX}`);
  const root = await r.json();
  const out = [];
  const walk = (n, trail) => {
    if (n.mimeType === "application/vnd.google-apps.folder") {
      for (const c of n.children || []) walk(c, [...trail, n.name.trim()]);
      return;
    }
    const full = [...trail, n.name].join("/");
    let sem = null;
    let branch = "All";
    let course = trail[2] || trail[1] || "General";
    if (/^1 year/i.test(trail[0] || "")) {
      sem = /p\s*-?\s*cycle/i.test(trail[1] || "") ? 2 : /c\s*-?\s*cycle/i.test(trail[1] || "") ? 1 : null;
    } else {
      const m = (trail[1] || "").match(/^(\d)-sem-(.+)$/i);
      if (m) {
        sem = Number(m[1]);
        branch = m[2].toUpperCase().includes("ECE") ? "ECE" : m[2].toUpperCase().includes("BT") ? "BT" : m[2].toUpperCase().includes("AIML") ? "AIML" : "CSE";
      }
    }
    const ext = (n.name.includes(".") ? n.name.split(".").pop() : n.mimeType.split("/").pop().replace("vnd.google-apps.", "")).toLowerCase();
    out.push({
      title: n.name.replace(/\.[^.]+$/, ""),
      ext: ext.length <= 5 ? ext : "file",
      sem,
      branch,
      program: "BE",
      subject: course,
      type: detectType(full),
      folder: trail.join(" / "),
      source: "drive:RVCE-Utility",
      url: (n.webViewLink || "").replace("/preview", "/view"),
      raw: n.webContentLink || "",
      size: 0,
    });
  };
  for (const n of root) walk(n, []);
  return out;
}

async function main() {
  const repos = [];
  let items = [];
  for (const [full, def] of REPOS) {
    try {
      const { repo, items: it } = await crawlRepo(full, def);
      repos.push(repo);
      items = items.concat(it);
      console.log(`✓ ${full}: ${it.length}`);
    } catch (e) {
      console.warn(`✗ ${full}: ${e.message}`);
    }
  }
  try {
    const d = await crawlUtilityDrive();
    items = d.concat(items);
    repos.unshift({ name: "RVCE Utility (Google Drive notes)", url: "https://rvce-utility.vercel.app/", description: "Year/cycle/branch-wise Drive notes behind rvce-utility.vercel.app", stars: null, branch: "All", sem: null, files: d.length });
    console.log(`✓ RVCE-Utility drive: ${d.length}`);
  } catch (e) {
    console.warn(`✗ drive index: ${e.message}`);
  }
  // drop exact duplicates (same file name + size) that seniors copied between repos; first source wins
  const seen = new Set();
  const before = items.length;
  items = items.filter((x) => {
    if (!x.size) return true;
    const k = `${x.title.toLowerCase()}|${x.ext}|${x.size}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  console.log(`Removed ${before - items.length} duplicate files`);
  items.forEach((x, i) => (x.id = i + 1));
  fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), repos, items }));
  console.log(`Wrote ${items.length} resources from ${repos.length} sources -> ${OUT}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
