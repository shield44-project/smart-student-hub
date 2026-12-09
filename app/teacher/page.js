"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, useUser, timeAgo, BRANCHES } from "../../lib/client";

export default function TeacherHome() {
  const { user } = useUser();
  const [o, setO] = useState(null);
  const [live, setLive] = useState(null);
  const [fb, setFb] = useState(null);
  const [ann, setAnn] = useState([]);
  const [form, setForm] = useState({ title: "", body: "", url: "", target: { branch: "CSE", sem: 3, section: "ALL" } });
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!user || user.role !== "teacher") return;
    api("teacher/overview").then(setO);
    api("feedback").then(setFb);
    api("announcements").then((d) => setAnn(d.announcements));
    const loadLive = () => api("confusion").then(setLive).catch(() => {});
    loadLive();
    const t = setInterval(loadLive, 10000);
    if (user.teaches?.[0]) setForm((f) => ({ ...f, target: { ...user.teaches[0], section: user.teaches[0].section || "ALL" } }));
    return () => clearInterval(t);
  }, [user]);

  async function post(e) {
    e.preventDefault();
    try {
      await api("announcements", { method: "POST", body: form });
      setMsg("Posted to the class ✓");
      setForm({ ...form, title: "", body: "", url: "" });
      setAnn((await api("announcements")).announcements);
    } catch (err) {
      setMsg(err.message);
    }
  }

  if (!user) return null;
  if (user.role !== "teacher") return <div className="empty">This page is for faculty accounts.</div>;
  const maxLive = Math.max(1, ...(live?.live || []).map((x) => x.n));
  return (
    <div>
      <div className="page-head">
        <div>
          <span className="kicker">{user.department || "Faculty"}</span>
          <h1>Welcome, {user.name.split(" ")[0]}</h1>
          <p>See where your classes are confused right now, answer doubts, and share resources and dates.</p>
        </div>
        <div className="row">
          {(user.teaches || []).map((t, i) => <span key={i} className="pill sun">{t.branch} · Sem {t.sem} · {t.section || "ALL"}</span>)}
          <Link href="/onboarding" className="btn sm">Edit classes</Link>
        </div>
      </div>

      <div className="grid g4" style={{ marginBottom: 18 }}>
        <div className="card tint-sun"><div className="small">Open doubts</div><div className="stat">{o?.openDoubts ?? "–"}</div><Link className="small" href="/doubts">Answer →</Link></div>
        <div className="card tint-sky"><div className="small">Students in your classes</div><div className="stat">{o?.students ?? "–"}</div></div>
        <div className="card tint-rose"><div className="small">"I'm lost" taps (last hour)</div><div className="stat">{(live?.live || []).reduce((s, x) => s + x.n, 0)}</div></div>
        <div className="card tint-mint"><div className="small">Feedback responses</div><div className="stat">{(fb?.summary || []).reduce((s, x) => s + x.n, 0)}</div><Link className="small" href="/feedback">Details →</Link></div>
      </div>

      <div className="grid g2">
        <div className="card">
          <h3>📡 Live confusion meter <span className="tiny muted">(refreshes every 10 s)</span></h3>
          {(live?.live || []).length ? (
            <div className="stack">
              {live.live.map((x, i) => (
                <div key={i}>
                  <div className="row between small"><b>{x.subject} · {x.branch} {x.sem}{x.section}</b><span>{x.n} student{x.n > 1 ? "s" : ""} · {timeAgo(x.last)}</span></div>
                  <div className="bar" style={{ height: 14 }}><i style={{ width: `${(x.n / maxLive) * 100}%`, background: x.n >= 5 ? "var(--rose)" : "var(--sun)" }} /></div>
                </div>
              ))}
            </div>
          ) : <p className="small muted">Nobody has tapped "I'm lost" in the last hour. 🙌</p>}
          {(live?.week || []).length > 0 && (
            <>
              <div className="divider" />
              <p className="small"><b>This week:</b> {live.week.map((w) => `${w.subject} (${w.n})`).join(" · ")}</p>
            </>
          )}
        </div>
        <div className="card">
          <h3>🔥 Doubt hotspots</h3>
          <div className="scroll-x">
            <table className="t">
              <thead><tr><th>Subject</th><th>Topic</th><th>Doubts</th><th>Open</th></tr></thead>
              <tbody>{(o?.doubtTopics || []).map((d, i) => <tr key={i}><td><span className="pill ink">{d.subject || "—"}</span></td><td>{d.topic}</td><td>{d.n}</td><td>{d.open}</td></tr>)}</tbody>
            </table>
          </div>
          {!o?.doubtTopics?.length && <p className="small muted">No doubts yet.</p>}
          {fb?.topics?.length > 0 && (
            <>
              <div className="divider" />
              <h3>From lecture feedback</h3>
              <div className="list small">{fb.topics.slice(0, 6).map((t, i) => <div key={i} className="row between"><span><span className="pill">{t.subject}</span> {t.topic}</span><b>{t.n}</b></div>)}</div>
            </>
          )}
        </div>
      </div>

      <div className="grid g2" style={{ marginTop: 18 }}>
        <form className="card tint-lilac" onSubmit={post} style={{ display: "grid", gap: 8 }}>
          <h3>📣 Post to a class</h3>
          <div className="row">
            <select style={{ flex: 2 }} value={form.target.branch} onChange={(e) => setForm({ ...form, target: { ...form.target, branch: e.target.value } })}>{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select>
            <select style={{ flex: 1 }} value={form.target.sem} onChange={(e) => setForm({ ...form, target: { ...form.target, sem: Number(e.target.value) } })}>{[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Sem {s}</option>)}</select>
            <input style={{ flex: 1 }} value={form.target.section} onChange={(e) => setForm({ ...form, target: { ...form.target, section: e.target.value.toUpperCase() } })} placeholder="ALL" />
          </div>
          <input required placeholder="Title, e.g. Unit 3 notes uploaded" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <textarea rows={3} placeholder="Message (optional)" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          <input type="url" placeholder="Link to notes / Drive / video (optional)" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
          <button className="btn dark">Post</button>
          {msg && <p className="small" style={{ margin: 0 }}>{msg}</p>}
          <Link href="/calendar" className="small">Publish test dates to the class calendar →</Link>
        </form>
        <div className="card">
          <h3>Your recent posts</h3>
          <div className="list small">
            {ann.map((a) => <div key={a.id} className="item"><b>{a.title}</b><span className="tiny muted">{a.branch} {a.sem}{a.section} · {timeAgo(a.created_at)}</span></div>)}
            {!ann.length && <p className="muted">Nothing posted yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
