"use client";
import { useEffect, useState } from "react";
import { api, useUser, timeAgo } from "../../lib/client";
import Markdown from "../../components/Markdown";

const SUBJECTS = ["MATHS", "DSA", "ADLD", "OS", "QCE", "FOC", "BASKET", "Other"];

function Answers({ doubt, user, onChange }) {
  const [list, setList] = useState(null);
  const [text, setText] = useState("");
  const [anon, setAnon] = useState(user.role === "student");
  const load = () => api(`doubts/answers?id=${doubt.id}`).then((d) => setList(d.answers));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doubt.id]);
  async function post(e) {
    e.preventDefault();
    await api("doubts/answers", { method: "POST", body: { doubt_id: doubt.id, body: text, anonymous: anon } });
    setText("");
    load();
    onChange();
  }
  async function vote(id) {
    await api("vote", { method: "POST", body: { kind: "answer", id } });
    load();
  }
  return (
    <div className="stack" style={{ marginTop: 10, paddingLeft: 12, borderLeft: "3px solid var(--sun)" }}>
      {list?.map((a) => (
        <div key={a.id} className="item" style={{ background: a.role === "teacher" ? "color-mix(in srgb, var(--mint) 30%, var(--card))" : undefined }}>
          <div className="row between">
            <span className="small"><b>{a.name}</b> {a.role === "teacher" && <span className="pill mint">✔ Faculty</span>} <span className="tiny muted">{timeAgo(a.created_at)}</span></span>
            <button className="pill" style={{ cursor: "pointer" }} onClick={() => vote(a.id)}>▲ {a.votes}</button>
          </div>
          <Markdown text={a.body} />
        </div>
      ))}
      {list && !list.length && <p className="small muted">No answers yet. Be the first to help.</p>}
      <form onSubmit={post} style={{ display: "grid", gap: 6 }}>
        <textarea required rows={3} placeholder={user.role === "teacher" ? "Write an explanation for the class…" : "Know the answer? Explain it simply…"} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="row between">
          {user.role === "student" ? <label className="check small"><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} /> Answer anonymously</label> : <span />}
          <button className="btn sm primary">Post answer</button>
        </div>
      </form>
    </div>
  );
}

export default function Doubts() {
  const { user } = useUser();
  const [scope, setScope] = useState("class");
  const [subject, setSubject] = useState("");
  const [doubts, setDoubts] = useState(null);
  const [open, setOpen] = useState(null);
  const [form, setForm] = useState({ title: "", body: "", subject: "DSA", topic: "", anonymous: true });
  const [msg, setMsg] = useState("");

  const load = () => api(`doubts?scope=${scope}${subject ? `&subject=${subject}` : ""}`).then((d) => setDoubts(d.doubts));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, subject]);

  async function ask(e) {
    e.preventDefault();
    try {
      await api("doubts", { method: "POST", body: form });
      setForm({ ...form, title: "", body: "", topic: "" });
      setMsg(form.anonymous ? "Posted anonymously ✓ Nobody, not even teachers, can see who asked." : "Posted ✓");
      load();
    } catch (err) {
      setMsg(err.message);
    }
  }
  async function vote(id) {
    await api("vote", { method: "POST", body: { kind: "doubt", id } });
    load();
  }
  async function setStatus(id, status) {
    await api("doubts/status", { method: "POST", body: { id, status } });
    load();
  }

  if (!user) return null;
  const student = user.role === "student";
  return (
    <div>
      <div className="page-head">
        <div>
          <span className="kicker">Silence, not ignorance</span>
          <h1>{student ? "Anonymous Doubts" : "Student Doubts"}</h1>
          <p>{student ? "Ask what you didn't get in class. Your name is hidden from everyone, teachers included. Upvote doubts you share so faculty see what to re-explain." : "Doubts from your classes. Students may be anonymous. Answers you post are marked as verified faculty answers."}</p>
        </div>
      </div>
      <div className="grid split">
        <div className="stack">
          <div className="row">
            <div className="tabs" style={{ margin: 0 }}>
              <button className={scope === "class" ? "on" : ""} onClick={() => setScope("class")}>{student ? `My class (${user.branch} sem ${user.sem})` : "My classes"}</button>
              {student && <button className={scope === "mine" ? "on" : ""} onClick={() => setScope("mine")}>Asked by me</button>}
              <button className={scope === "all" ? "on" : ""} onClick={() => setScope("all")}>All of RVCE</button>
            </div>
            <select style={{ width: "auto" }} value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="">All subjects</option>
              {SUBJECTS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          {doubts?.map((d) => (
            <div key={d.id} className="card" style={{ padding: 14 }}>
              <div className="row" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
                <button onClick={() => vote(d.id)} className="btn sm" style={{ flexDirection: "column", gap: 0, minWidth: 48, background: d.my_vote ? "var(--sun)" : undefined }} title="Me too">
                  ▲<b>{d.votes}</b>
                </button>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row" style={{ gap: 6 }}>
                    <span className="pill ink">{d.subject || "General"}</span>
                    {d.topic && <span className="pill">{d.topic}</span>}
                    <span className={`pill ${d.status === "resolved" ? "mint" : d.status === "answered" ? "sky" : "peach"}`}>{d.status}</span>
                    {d.mine && <span className="pill sun">you</span>}
                  </div>
                  <h3 style={{ margin: "8px 0 4px" }}>{d.title}</h3>
                  {d.body && <p className="small" style={{ whiteSpace: "pre-wrap" }}>{d.body}</p>}
                  <div className="row small muted">
                    <span>{d.author_name} · {d.branch} {d.sem && `sem ${d.sem}`} {d.section} · {timeAgo(d.created_at)}</span>
                    <button className="btn sm" onClick={() => setOpen(open === d.id ? null : d.id)}>💬 {d.answers} answer{d.answers === 1 ? "" : "s"}</button>
                    {(d.mine || !student) && d.status !== "resolved" && <button className="btn sm ghost" onClick={() => setStatus(d.id, "resolved")}>✓ Mark resolved</button>}
                  </div>
                  {open === d.id && <Answers doubt={d} user={user} onChange={load} />}
                </div>
              </div>
            </div>
          ))}
          {doubts && !doubts.length && <div className="empty">No doubts here yet. {student && "Go on, ask the first one. It's anonymous."}</div>}
        </div>
        {student && (
          <form className="card tint-sun" onSubmit={ask} style={{ display: "grid", gap: 10, position: "sticky", top: 20 }}>
            <h3>🙋 Ask a doubt</h3>
            <div className="row">
              <select value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} style={{ flex: 1 }}>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select>
              <input placeholder="Topic (e.g. paging)" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} style={{ flex: 1 }} />
            </div>
            <input required minLength={5} placeholder="What didn't make sense?" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <textarea rows={4} placeholder="Details, what you tried, the question from the slide…" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            <label className="check"><input type="checkbox" checked={form.anonymous} onChange={(e) => setForm({ ...form, anonymous: e.target.checked })} /> 🕶 Post anonymously</label>
            <button className="btn dark">Post doubt</button>
            {msg && <p className="small" style={{ margin: 0 }}>{msg}</p>}
            <p className="tiny muted" style={{ margin: 0 }}>Tip: the Study Assistant can solve numericals instantly. Try it first for problems.</p>
          </form>
        )}
      </div>
    </div>
  );
}
