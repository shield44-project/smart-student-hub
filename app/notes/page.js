"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import ClassroomImport from "../../components/ClassroomImport";
import FileViewer, { recentFiles } from "../../components/FileViewer";
import { api, useUser } from "../../lib/client";
import { YOUTUBE, WEBSITES, RVCE_LINKS } from "../../data/curated";
import syllabus from "../../data/syllabus.json";

const TYPES = ["all", "Notes", "Question Papers", "Lab & Code", "Textbooks", "Slides", "Projects & Internship", "Coding Guides", "Placement"];
const TAGS = ["all", "DSA", "ADLD", "OS", "MATHS", "QCE", "FOC", "DAA", "CN", "DBMS", "C", "PYTHON", "JAVA", "AIML", "BASKET"];
// small file-type badge instead of emoji icons
function Ext({ ext }) {
  const e = (ext || "file").toLowerCase().slice(0, 4);
  const tone = e === "pdf" ? "rose" : /ppt/.test(e) ? "peach" : /doc/.test(e) ? "sky" : /^(c|cpp|java|py|js|l|y|ipyn|sh|sql|ino)$/.test(e) ? "mint" : /drive|yout/.test(e) ? "lilac" : "";
  return <span className={`pill ${tone}`} style={{ fontFamily: "var(--font-mono)", textTransform: "uppercase", fontSize: ".62rem", minWidth: 40, justifyContent: "center" }}>{e}</span>;
}

// syllabus course for a catalog course key (for unit headings)
const SYL = { DSA: "DSA", ADLD: "ADLD", OS: "OS", MATHS: "MATHS", DAA: "DAA", DMS: "DMS", CN: "CN", IOT: "IOT", SEC: "FOC", BASKET: "BASKET" };

// ---------- alternate layouts for a course ----------
const SRC = (i) => (i.source || "").replace("github:", "").replace("drive:RVCE-Utility", "RVCE Utility (Drive)");

function FolderView({ items, open, label }) {
  const [path, setPath] = useState([]); // [source, ...folder segments]
  const tree = useMemo(() => {
    const root = { folders: {}, files: [], count: 0 };
    for (const i of items) {
      const segs = [SRC(i), ...(i.folder ? i.folder.split(" / ").filter(Boolean) : [])];
      let n = root;
      n.count++;
      for (const seg of segs) {
        n = n.folders[seg] ||= { folders: {}, files: [], count: 0 };
        n.count++;
      }
      n.files.push(i);
    }
    return root;
  }, [items]);
  let node = tree;
  for (const seg of path) node = node.folders[seg] || node;
  // skip through single-child chains so users don't click through empty wrapper folders
  const enter = (name) => {
    const next = [...path, name];
    let n = node.folders[name];
    while (n && !n.files.length && Object.keys(n.folders).length === 1) {
      const only = Object.keys(n.folders)[0];
      next.push(only);
      n = n.folders[only];
    }
    setPath(next);
  };
  const folders = Object.entries(node.folders).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
  return (
    <div className="card">
      <nav className="small" style={{ marginBottom: 12, display: "flex", flexWrap: "wrap", gap: 4 }} aria-label="Folder path">
        <a href="#" onClick={(e) => { e.preventDefault(); setPath([]); }}>{label}</a>
        {path.map((seg, i) => (
          <span key={i}> / <a href="#" onClick={(e) => { e.preventDefault(); setPath(path.slice(0, i + 1)); }}>{seg}</a></span>
        ))}
      </nav>
      {path.length > 0 && <button className="btn sm" style={{ marginBottom: 10 }} onClick={() => setPath([])}>← All sources</button>}
      <div className="folder-grid">
        {folders.map(([name, f]) => (
          <button key={name} className="folder-tile" onClick={() => enter(name)}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="var(--sun)" stroke="var(--line)" strokeWidth="1.4" aria-hidden="true"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" /></svg>
            <span className="file-name" style={{ whiteSpace: "normal" }}>{name}</span>
            <span className="tiny muted">{f.count} files</span>
          </button>
        ))}
      </div>
      {node.files.length > 0 && (
        <div className="list" style={{ marginTop: folders.length ? 14 : 0 }}>
          {node.files.sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true })).map((i) => (
            <button key={i.id} className="file-row" onClick={() => open({ ...i, courseLabel: label })}>
              <Ext ext={i.ext} />
              <span className="file-name">{i.title}</span>
              {i.unit && <span className="pill">Unit {i.unit}</span>}
            </button>
          ))}
        </div>
      )}
      {!folders.length && !node.files.length && <div className="empty">This folder is empty.</div>}
    </div>
  );
}

function GridView({ sections, open, label }) {
  return (
    <div className="stack">
      {sections.map((s) => (
        <section key={s.name}>
          <h3 style={{ margin: "6px 0 10px" }}>{s.name} <span className="tiny muted">{s.count}</span></h3>
          <div className="file-grid">
            {s.items.map((i) => (
              <button key={i.id} className="file-card" onClick={() => open({ ...i, courseLabel: label })}>
                <Ext ext={i.ext} />
                <span className="file-card-title">{i.title}</span>
                <span className="tiny muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", width: "100%" }}>{SRC(i)}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function Browse({ user, open }) {
  const [sem, setSem] = useState(String(user?.sem || 3));
  const [branch, setBranch] = useState(() => {
    const b = (user?.branch || "").toUpperCase();
    return /AIML/.test(b) ? "AIML" : /CSE|ISE|CY|CD/.test(b) ? "CSE" : /EC|ETE|EIE/.test(b) ? "ECE" : /BT/.test(b) ? "BT" : "all";
  });
  const [course, setCourse] = useState(null);
  const [data, setData] = useState(null);
  const [focus, setFocus] = useState(null);
  const [recent, setRecent] = useState([]);
  const [view, setViewState] = useState("units");
  const [hydrated, setHydrated] = useState(false); // URL params read; only then may we write the URL
  const setView = (v) => {
    setViewState(v);
    try {
      localStorage.setItem("ssh_notes_view", v);
    } catch {}
  };

  useEffect(() => {
    const u = new URLSearchParams(window.location.search);
    if (u.get("sem")) setSem(u.get("sem"));
    if (u.get("branch")) setBranch(u.get("branch"));
    if (u.get("course")) setCourse(u.get("course"));
    if (u.get("section")) setFocus(u.get("section"));
    setRecent(recentFiles());
    try {
      const v = localStorage.getItem("ssh_notes_view");
      if (["units", "folders", "grid"].includes(v)) setViewState(v);
    } catch {}
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    let stale = false;
    setData(null);
    api(`resources/browse?sem=${sem}&branch=${encodeURIComponent(branch)}${course ? `&course=${course}` : ""}`).then((d) => {
      if (!stale) setData(d);
    });
    const u = new URLSearchParams(window.location.search);
    u.set("tab", "browse");
    u.set("sem", sem);
    u.set("branch", branch);
    course ? u.set("course", course) : u.delete("course");
    window.history.replaceState(null, "", `?${u}`);
    return () => {
      stale = true;
    };
  }, [sem, course, branch, hydrated]);
  useEffect(() => {
    if (!focus || !data?.sections) return;
    document.getElementById(`sec-${focus}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [focus, data]);

  const sylCourse = course && syllabus.find((c) => c.short === SYL[course] && c.sem === Number(sem));
  const sylUnit = (name) => {
    const n = Number(name.replace("Unit ", ""));
    const r = ["I", "II", "III", "IV", "V", "VI"][n - 1];
    return sylCourse?.units.find((u) => u.unit === r)?.core;
  };

  return (
    <div className="stack">
      <div className="row" style={{ gap: 6 }}>
        {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
          <button key={s} className={`btn sm ${sem === String(s) ? "dark" : ""}`} onClick={() => { setSem(String(s)); setCourse(null); setFocus(null); }}>Sem {s}</button>
        ))}
        <button className={`btn sm ${sem === "mtech" ? "dark" : ""}`} onClick={() => { setSem("mtech"); setCourse(null); setFocus(null); }}>M.Tech</button>
        <select value={branch} onChange={(e) => { setBranch(e.target.value); setCourse(null); }} style={{ width: "auto", marginLeft: "auto" }} aria-label="Branch">
          <option value="all">All branches</option>
          <option value="CSE">CSE / ISE / CY / CD</option>
          <option value="AIML">AIML</option>
          <option value="ECE">ECE</option>
          <option value="BT">Biotechnology</option>
        </select>
      </div>
      <nav className="small" aria-label="Breadcrumb">
        <a href="#" onClick={(e) => { e.preventDefault(); setCourse(null); }}>{sem === "mtech" ? "M.Tech" : `Semester ${sem}`}</a>
        {course && <> / <b>{data?.label || course}</b></>}
      </nav>

      {!course && recent.length > 0 && (
        <div className="card flat">
          <h3>Recently viewed</h3>
          <div className="row" style={{ gap: 6 }}>
            {recent.slice(0, 8).map((f) => (
              <button key={f.url} className="pill" style={{ cursor: "pointer", maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis" }} onClick={() => open(f)}>{f.title}</button>
            ))}
          </div>
        </div>
      )}

      {!data && <p className="muted">Loading…</p>}

      {data?.courses && !course && (
        <>
          <p className="small muted" style={{ margin: 0 }}>{data.total.toLocaleString()} files for {sem === "mtech" ? "M.Tech" : `semester ${sem}`}{branch !== "all" ? ` (${branch} + common first-year material)` : ""}. Pick a course to see it unit by unit.{Number(sem) <= 2 ? " Sem 1 = Chemistry cycle, Sem 2 = Physics cycle." : ""}</p>
          <div className="grid g3">
            {data.courses.map((c) => (
              <button key={c.key} className="card" style={{ textAlign: "left", cursor: "pointer", color: "var(--ink)", font: "inherit" }} onClick={() => setCourse(c.key)}>
                <div className="row between" style={{ flexWrap: "nowrap" }}><b>{c.label}</b><span className="pill">{c.count}</span></div>
                <span className="tiny muted">{c.units} unit-wise · {c.papers} question papers · {c.labs} lab files</span>
              </button>
            ))}
          </div>
          {!data.courses.length && <div className="empty">No material indexed for this semester yet.</div>}
        </>
      )}

      {data?.sections && course && (
        <div className="row between" style={{ gap: 8 }}>
          <span className="small muted">{data.sections.reduce((n, x) => n + x.count, 0)} files in {data.label}</span>
          <div className="seg" role="tablist" aria-label="Layout">
            {[["units", "Units"], ["folders", "Folders"], ["grid", "Grid"]].map(([k, l]) => (
              <button key={k} role="tab" aria-selected={view === k} className={view === k ? "on" : ""} onClick={() => setView(k)}>{l}</button>
            ))}
          </div>
        </div>
      )}
      {data?.sections && course && view === "folders" && <FolderView items={data.sections.flatMap((x) => x.items)} open={open} label={data.label} />}
      {data?.sections && course && view === "grid" && <GridView sections={data.sections} open={open} label={data.label} />}
      {data?.sections && course && view === "units" && (
        <div className="stack">
          <div className="row" style={{ gap: 6 }}>
            {data.sections.map((s) => (
              <a key={s.name} href={`#sec-${s.name}`} className="pill" onClick={(e) => { e.preventDefault(); setFocus(s.name); document.getElementById(`sec-${s.name}`)?.scrollIntoView({ behavior: "smooth" }); }}>{s.name} · {s.count}</a>
            ))}
          </div>
          {data.sections.map((s) => (
            <section key={s.name} id={`sec-${s.name}`} className="card" style={{ scrollMarginTop: 16 }}>
              <div className="row between"><h3 style={{ margin: 0 }}>{s.name}</h3><span className="tiny muted">{s.count} files</span></div>
              {s.name.startsWith("Unit") && sylUnit(s.name) && <p className="tiny muted" style={{ margin: "6px 0 0" }}><b>Syllabus:</b> {sylUnit(s.name).slice(0, 260)}{sylUnit(s.name).length > 260 ? "…" : ""}</p>}
              <div className="list" style={{ marginTop: 10 }}>
                {s.items.map((i) => (
                  <button key={i.id} className="file-row" onClick={() => open({ ...i, courseLabel: data.label })}>
                    <Ext ext={i.ext} />
                    <span className="file-name">{i.title}</span>
                    <span className="tiny muted file-src">{i.source.replace("github:", "").replace("drive:", "Drive · ")}</span>
                  </button>
                ))}
                {s.count > s.items.length && <p className="tiny muted">Showing {s.items.length} of {s.count}. Use Search to narrow down.</p>}
              </div>
            </section>
          ))}
          {!data.sections.length && <div className="empty">Nothing here yet.</div>}
        </div>
      )}
    </div>
  );
}

function Library({ user, open }) {
  const [f, setF] = useState({ q: "", sem: String(user?.sem || "all"), type: "all", tag: "all" });
  const [page, setPage] = useState(1);
  const [res, setRes] = useState(null);
  const [repos, setRepos] = useState([]);
  useEffect(() => {
    // allow deep links from the dashboard, e.g. /notes?tag=OS&type=Question%20Papers&q=paging
    const u = new URLSearchParams(window.location.search);
    const pick = Object.fromEntries(["q", "tag", "type", "sem"].filter((k) => u.get(k)).map((k) => [k, u.get(k)]));
    if (Object.keys(pick).length) setF((x) => ({ ...x, ...pick }));
  }, []);
  useEffect(() => {
    const p = new URLSearchParams({ ...f, page });
    const t = setTimeout(() => api(`resources?${p}`).then((d) => {
      setRes(d);
      if (d.repos) setRepos(d.repos);
    }), 200);
    return () => clearTimeout(t);
  }, [f, page]);
  const set = (k) => (e) => {
    setPage(1);
    setF({ ...f, [k]: e.target.value });
  };
  return (
    <div className="grid split">
      <div className="stack">
        <div className="card flat" style={{ display: "grid", gap: 10 }}>
          <input placeholder="Search notes, papers, lab programs… e.g. “paging”, “K-map”, “2023 SEE”" value={f.q} onChange={set("q")} />
          <div className="row">
            <select style={{ width: "auto" }} value={f.sem} onChange={set("sem")}>
              <option value="all">All semesters</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Sem {s}</option>)}
              <option value="0">Unsorted</option>
            </select>
            <select style={{ width: "auto" }} value={f.type} onChange={set("type")}>{TYPES.map((t) => <option key={t} value={t}>{t === "all" ? "All types" : t}</option>)}</select>
            <select style={{ width: "auto" }} value={f.tag} onChange={set("tag")}>{TAGS.map((t) => <option key={t} value={t}>{t === "all" ? "All subjects" : t}</option>)}</select>
          </div>
        </div>
        {res && <p className="small muted" style={{ margin: 0 }}>{res.total.toLocaleString()} resources</p>}
        <div className="list">
          {res?.items.map((i) => (
            <div key={i.id} className="item">
              <button className="file-row" style={{ border: 0, padding: 0 }} onClick={() => open(i)}><Ext ext={i.ext} /><span className="file-name" style={{ fontWeight: 700 }}>{i.title}</span></button>
              <div className="row small" style={{ gap: 6 }}>
                <span className="pill">{i.type}</span>
                {i.sem && <span className="pill sun">Sem {i.sem}</span>}
                {i.tags.slice(0, 2).map((t) => <span key={t} className="pill sky">{t}</span>)}
                <span className="tiny muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "100%" }}>{i.folder}</span>
              </div>
              <span className="tiny muted">from {i.source.replace("github:", "github.com/").replace("drive:", "Google Drive via ")}</span>
            </div>
          ))}
          {res && !res.items.length && <div className="empty">Nothing found. Try fewer words or a different semester.</div>}
        </div>
        {res && res.total > 40 && (
          <div className="row">
            <button className="btn sm" disabled={page === 1} onClick={() => setPage(page - 1)}>← Prev</button>
            <span className="small">Page {page} of {Math.ceil(res.total / 40)}</span>
            <button className="btn sm" disabled={page * 40 >= res.total} onClick={() => setPage(page + 1)}>Next →</button>
          </div>
        )}
      </div>
      <div className="card">
        <h3>Sources</h3>
        <p className="tiny muted">Indexed from public RVCE senior repositories. Run <code>npm run sync:resources</code> to refresh.</p>
        <div className="list small">
          {repos.map((r) => (
            <a key={r.name} href={r.url} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }} className="row between">
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 200 }}>{r.name.split("/").pop()}</span>
              <span className="pill">{r.files}</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

function MyNotes({ open }) {
  const [notes, setNotes] = useState(null);
  const [q, setQ] = useState("");
  const [form, setForm] = useState({ title: "", url: "", course: "" });
  const load = () => api("notes").then((d) => setNotes(d.notes));
  useEffect(() => {
    load();
  }, []);
  const groups = useMemo(() => {
    const g = {};
    for (const n of notes || []) {
      if (q && !`${n.title} ${n.course} ${n.meta?.post}`.toLowerCase().includes(q.toLowerCase())) continue;
      (g[n.course || "Unsorted"] ||= []).push(n);
    }
    return g;
  }, [notes, q]);
  async function add(e) {
    e.preventDefault();
    await api("notes", { method: "POST", body: { ...form, kind: /youtu/.test(form.url) ? "youtube" : /drive\.google/.test(form.url) ? "drive" : "link" } });
    setForm({ title: "", url: "", course: form.course });
    load();
  }
  async function del(id) {
    await api(`notes?id=${id}`, { method: "DELETE" });
    load();
  }
  return (
    <div className="grid split">
      <div className="stack">
        <input placeholder="Search your notes" value={q} onChange={(e) => setQ(e.target.value)} />
        {notes && !notes.length && <div className="empty">No notes yet. Sync Google Classroom or add links on the right.</div>}
        {Object.entries(groups).map(([course, list]) => (
          <div key={course} className="card">
            <h3>{course} <span className="pill">{list.length}</span></h3>
            <div className="list">
              {list.map((n) => (
                <div key={n.id} className="item">
                  <div className="row between" style={{ flexWrap: "nowrap" }}>
                    <button className="file-row" style={{ border: 0, padding: 0 }} onClick={() => open({ title: n.title, url: n.url, kind: n.kind, ext: n.kind === "drive" ? "drive" : n.kind === "youtube" ? "youtube" : undefined, courseLabel: n.course, source: n.source })}><Ext ext={n.kind} /><span className="file-name" style={{ fontWeight: 700 }}>{n.title}</span></button>
                    <button className="btn sm ghost" onClick={() => del(n.id)} aria-label="Delete">🗑</button>
                  </div>
                  <span className="tiny muted">{n.source === "classroom" ? `Classroom ${n.meta?.from || ""}${n.meta?.post ? ` · “${n.meta.post.slice(0, 80)}”` : ""}` : "Added by you"}{n.posted_at ? ` · ${n.posted_at.slice(0, 10)}` : ""}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="stack">
        <ClassroomImport onDone={load} />
        <form className="card" onSubmit={add} style={{ display: "grid", gap: 8 }}>
          <h3>Save a link</h3>
          <input required placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input required type="url" placeholder="https://…" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
          <input placeholder="Course, e.g. OS" value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })} />
          <button className="btn primary">Save</button>
        </form>
      </div>
    </div>
  );
}

function Videos() {
  return (
    <div className="grid g2">
      <div className="card">
        <h3>YouTube channels</h3>
        <div className="list">
          {YOUTUBE.map((y) => (
            <div key={y.url} className="item">
              <a className="title" href={y.url} target="_blank" rel="noreferrer">{y.name} ↗</a>
              <span className="small">{y.why}</span>
              <div className="row" style={{ gap: 4 }}>{y.tags.map((t) => <span key={t} className="pill">{t}</span>)}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="stack">
        <div className="card">
          <h3>Websites</h3>
          <div className="list">
            {WEBSITES.map((w) => (
              <div key={w.url} className="row between small"><a href={w.url} target="_blank" rel="noreferrer">{w.name} ↗</a><span className="row" style={{ gap: 4 }}>{w.tags.slice(0, 3).map((t) => <span key={t} className="pill">{t}</span>)}</span></div>
            ))}
          </div>
        </div>
        <div className="card tint-sun">
          <h3>RVCE links & tools</h3>
          <div className="list">
            {RVCE_LINKS.map((l) => (
              <div key={l.url} className="small"><a href={l.url} target="_blank" rel="noreferrer"><b>{l.name}</b> ↗</a><br /><span className="muted tiny">{l.note}</span></div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Syllabus({ user }) {
  const [sem, setSem] = useState(user?.sem === 4 ? 4 : 3);
  return (
    <div className="stack">
      <div className="tabs">{[3, 4].map((s) => <button key={s} className={sem === s ? "on" : ""} onClick={() => setSem(s)}>Semester {s}</button>)}</div>
      <p className="small muted">From the official 2025-scheme syllabus book. Other semesters can be added to <code>data/syllabus.json</code>.</p>
      {syllabus.filter((c) => c.sem === sem).map((c) => (
        <details key={c.code} className="card">
          <summary style={{ cursor: "pointer" }}><b>{c.code}</b> · {c.title}</summary>
          <div className="stack" style={{ marginTop: 10 }}>
            {c.units.map((u) => (
              <div key={u.unit}>
                <span className="pill sun">Unit {u.unit}</span>
                <p className="small" style={{ marginTop: 6 }}>{u.core}</p>
                {u.extended && <p className="tiny muted"><b>Self-learning:</b> {u.extended}</p>}
              </div>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}

export default function Notes() {
  const { user } = useUser();
  const [tab, setTab] = useState("browse");
  const [file, setFile] = useState(null);
  const open = useCallback((f) => setFile(f), []);
  const close = useCallback(() => setFile(null), []);
  useEffect(() => {
    const u = new URLSearchParams(window.location.search);
    const t = u.get("tab");
    if (["browse", "library", "mine", "videos", "syllabus"].includes(t)) setTab(t);
    else if (u.get("q") || u.get("tag") || u.get("type")) setTab("library");
  }, []);
  return (
    <div>
      <div className="page-head">
        <div>
          <span className="kicker">9,100+ files · 50 sources · semesters 1–8 + M.Tech</span>
          <h1>Notes & Resources</h1>
          <p>Browse each course unit by unit and read notes, papers and lab programs right here. Your Google Classroom materials open in the same viewer.</p>
        </div>
      </div>
      <div className="tabs">
        {[["browse", "Browse by unit"], ["library", "Search all"], ["mine", "My Notes & Classroom"], ["videos", "Videos & Links"], ["syllabus", "Syllabus"]].map(([k, l]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === "browse" && <Browse user={user} open={open} />}
      {tab === "library" && <Library user={user} open={open} />}
      {tab === "mine" && <MyNotes open={open} />}
      {tab === "videos" && <Videos />}
      {tab === "syllabus" && <Syllabus user={user} />}
      <FileViewer file={file} onClose={close} />
    </div>
  );
}
