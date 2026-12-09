"use client";
import { useEffect, useState } from "react";
import { api, timeAgo } from "../../lib/client";
import { getRedditFeed } from "../../lib/redditClient";
import { SENIOR_ADVICE, RVCE_LINKS, EXAM_PATTERN } from "../../data/curated";

export default function Community() {
  const [sort, setSort] = useState("hot");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [feed, setFeed] = useState(null);
  const [advice, setAdvice] = useState([]);
  const [form, setForm] = useState({ topic: "CIE strategy", text: "" });

  useEffect(() => {
    setFeed(null);
    getRedditFeed({ sort, query }).then(setFeed);
  }, [sort, query]);
  const loadAdvice = () => api("advice").then((d) => setAdvice(d.advice));
  useEffect(() => {
    loadAdvice();
  }, []);

  async function share(e) {
    e.preventDefault();
    await api("advice", { method: "POST", body: form });
    setForm({ ...form, text: "" });
    loadAdvice();
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="kicker">Fetched live on every visit</span>
          <h1>Community & Seniors</h1>
          <p>The latest from r/rvce, advice from seniors, and tips shared by students here.</p>
        </div>
      </div>
      <div className="grid split">
        <div className="stack">
          <div className="card flat">
            <div className="row between">
              <div className="tabs" style={{ margin: 0 }}>
                {["hot", "new", "top"].map((s) => <button key={s} className={sort === s && !query ? "on" : ""} onClick={() => { setQuery(""); setSort(s); }}>{s === "hot" ? "🔥 Hot" : s === "new" ? "🆕 New" : "🏆 Top (year)"}</button>)}
              </div>
              <form className="row" onSubmit={(e) => { e.preventDefault(); setQuery(q); }}>
                <input placeholder="Search r/rvce, e.g. placements" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 220 }} />
                <button className="btn sm">Search</button>
              </form>
            </div>
          </div>
          {!feed && <p className="muted">Fetching r/rvce…</p>}
          {feed && !feed.ok && (
            <div className="card tint-rose">
              <b>Couldn't reach Reddit right now.</b>
              <p className="small">{feed.error}. Reddit sometimes blocks server requests. You can open <a href="https://www.reddit.com/r/rvce/" target="_blank" rel="noreferrer">r/rvce</a> directly. Senior advice is below.</p>
            </div>
          )}
          {feed?.stale && <p className="tiny muted">Showing cached posts. Reddit didn't respond just now.</p>}
          <div className="list">
            {feed?.posts?.map((p) => (
              <a key={p.url} href={p.url} target="_blank" rel="noreferrer" className="item" style={{ textDecoration: "none" }}>
                <b>{p.title}</b>
                {p.excerpt && <span className="small muted">{p.excerpt.slice(0, 260)}{p.excerpt.length > 260 ? "…" : ""}</span>}
                <span className="tiny muted">{p.author} · {p.updated ? timeAgo(p.updated) : ""}{p.score != null ? ` · ▲ ${p.score} · 💬 ${p.comments}` : ""}</span>
              </a>
            ))}
          </div>
        </div>
        <div className="stack">
          <div className="card tint-sun">
            <h3>🎓 Senior advice</h3>
            <div className="list small">
              {SENIOR_ADVICE.map((a, i) => <div key={i}><span className="pill ink">{a.topic}</span> {a.text}</div>)}
            </div>
          </div>
          <form className="card" onSubmit={share} style={{ display: "grid", gap: 8 }}>
            <h3>💡 Share a tip</h3>
            <select value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })}>
              {["CIE strategy", "SEE strategy", "Labs", "DSA", "ADLD", "OS", "Maths", "Placements", "Clubs & EL", "Wellbeing", "General"].map((t) => <option key={t}>{t}</option>)}
            </select>
            <textarea required minLength={10} rows={3} placeholder="Something you wish you knew earlier…" value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} />
            <button className="btn primary">Share</button>
          </form>
          {advice.length > 0 && (
            <div className="card">
              <h3>From students here</h3>
              <div className="list small">
                {advice.map((a) => <div key={a.id} className="item"><span><span className="pill">{a.topic}</span> {a.text}</span><span className="tiny muted">{a.name || "Student"}{a.role === "teacher" ? " (faculty)" : ""} · {timeAgo(a.created_at)}</span></div>)}
              </div>
            </div>
          )}
          <div className="card">
            <h3>📐 How marks work</h3>
            <p className="small"><b>CIE (100):</b> {EXAM_PATTERN.cie.map((c) => `${c.part} ${c.marks}`).join(" · ")}</p>
            <p className="small" style={{ margin: 0 }}><b>SEE (100):</b> {EXAM_PATTERN.see.map((c) => `${c.part} ${c.marks}`).join(" · ")}</p>
          </div>
          <div className="card">
            <h3>🔗 Useful links</h3>
            <div className="list small">{RVCE_LINKS.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer">{l.name} ↗</a>)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
