"use client";
import { useEffect, useMemo, useState } from "react";
import { api, useUser, iso, DAY_KEYS, timeAgo } from "../../lib/client";

const SCALE = { clarity: ["Very unclear", "Unclear", "Okay", "Clear", "Crystal clear"], pace: ["Way too slow", "Slow", "Just right", "Fast", "Way too fast"], engagement: ["Boring", "Meh", "Okay", "Engaging", "Loved it"] };

function Stars({ value, onChange, labels }) {
  return (
    <div className="row" style={{ gap: 6 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button type="button" key={n} onClick={() => onChange(n)} className={`btn sm ${value === n ? "primary" : ""}`} title={labels[n - 1]}>{n}</button>
      ))}
      <span className="small muted">{labels[value - 1]}</span>
    </div>
  );
}

function StudentFeedback() {
  const [tt, setTt] = useState(null);
  const [mine, setMine] = useState([]);
  const [f, setF] = useState({ subject: "", faculty: "", lecture_date: iso(new Date()), clarity: 4, pace: 3, engagement: 4, confusing_topic: "", comment: "" });
  const [msg, setMsg] = useState("");
  useEffect(() => {
    api("timetable").then((d) => setTt(d.timetable));
    api("feedback").then((d) => setMine(d.mine || []));
  }, []);
  const subjects = useMemo(() => {
    const m = new Map();
    Object.values(tt?.days || {}).flat().forEach((p) => p.subject !== "LUNCH" && !m.has(p.subject) && m.set(p.subject, p.faculty || ""));
    return [...m.entries()];
  }, [tt]);
  useEffect(() => {
    // default to the most recent lecture today
    if (!tt || f.subject) return;
    const today = tt.days?.[DAY_KEYS[new Date().getDay()]] || [];
    const nowT = new Date().toTimeString().slice(0, 5);
    const last = [...today].reverse().find((p) => p.start <= nowT && p.subject !== "LUNCH");
    if (last) setF((x) => ({ ...x, subject: last.subject, faculty: last.faculty || "" }));
  }, [tt, f.subject]);

  async function submit(e) {
    e.preventDefault();
    try {
      await api("feedback", { method: "POST", body: f });
      setMsg("Thanks! Your feedback is anonymous. Teachers only see class-level summaries.");
      setF({ ...f, confusing_topic: "", comment: "" });
      setMine((await api("feedback")).mine);
    } catch (err) {
      setMsg(err.message);
    }
  }
  return (
    <div className="grid split">
      <form className="card" onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        <h2>Rate a lecture</h2>
        <div className="grid g2">
          <label className="field">Subject
            <select required value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value, faculty: subjects.find(([s]) => s === e.target.value)?.[1] || "" })}>
              <option value="">Pick…</option>
              {subjects.map(([s]) => <option key={s}>{s}</option>)}
              <option>Other</option>
            </select>
          </label>
          <label className="field">Lecture date<input type="date" value={f.lecture_date} onChange={(e) => setF({ ...f, lecture_date: e.target.value })} /></label>
        </div>
        <label className="field">Faculty<input value={f.faculty} onChange={(e) => setF({ ...f, faculty: e.target.value })} /></label>
        {Object.keys(SCALE).map((k) => (
          <div key={k}>
            <div className="field" style={{ marginBottom: 6, textTransform: "capitalize" }}>{k}</div>
            <Stars value={f[k]} labels={SCALE[k]} onChange={(v) => setF({ ...f, [k]: v })} />
          </div>
        ))}
        <label className="field">What confused you? <span className="hint">One topic. Teachers see these grouped so they can re-explain.</span><input value={f.confusing_topic} onChange={(e) => setF({ ...f, confusing_topic: e.target.value })} placeholder="e.g. Booth's algorithm sign handling" /></label>
        <label className="field">Anything else? <span className="hint">Optional</span><textarea rows={3} value={f.comment} onChange={(e) => setF({ ...f, comment: e.target.value })} placeholder="More examples please! Slides were too fast…" /></label>
        <button className="btn primary">Submit anonymously</button>
        {msg && <div className="success">{msg}</div>}
      </form>
      <div className="card">
        <h3>Your recent feedback</h3>
        <div className="list small">
          {mine.map((m, i) => (
            <div key={i} className="item">
              <b>{m.subject} · {m.lecture_date}</b>
              <span>Clarity {m.clarity}/5 · Pace {m.pace}/5 · Engagement {m.engagement}/5</span>
              {m.confusing_topic && <span className="muted">Confused: {m.confusing_topic}</span>}
            </div>
          ))}
          {!mine.length && <p className="muted">Nothing yet. Feedback after a lecture takes about 20 seconds.</p>}
        </div>
      </div>
    </div>
  );
}

function bar(v) {
  return <div className="bar" style={{ width: 90, display: "inline-block", verticalAlign: "middle", marginRight: 6 }}><i style={{ width: `${(v / 5) * 100}%`, background: v < 2.5 ? "var(--rose)" : v < 3.5 ? "var(--sun)" : "var(--mint)" }} /></div>;
}

function TeacherFeedback() {
  const [d, setD] = useState(null);
  useEffect(() => {
    api("feedback").then(setD);
  }, []);
  if (!d) return <p className="muted">Loading…</p>;
  return (
    <div className="stack">
      <div className="card">
        <h3>Class averages</h3>
        <div className="scroll-x">
          <table className="t">
            <thead><tr><th>Subject</th><th>Class</th><th>Responses</th><th>Clarity</th><th>Pace (3 = ideal)</th><th>Engagement</th></tr></thead>
            <tbody>
              {d.summary.map((s, i) => (
                <tr key={i}><td><b>{s.subject}</b></td><td>{s.branch} {s.sem}{s.section}</td><td>{s.n}</td><td>{bar(s.clarity)}{s.clarity}</td><td>{s.pace}</td><td>{bar(s.engagement)}{s.engagement}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        {!d.summary.length && <p className="small muted">No feedback yet from your classes.</p>}
      </div>
      <div className="grid g2">
        <div className="card tint-rose">
          <h3>😵 Most confusing topics</h3>
          <div className="list small">{d.topics.map((t, i) => <div key={i} className="row between"><span><span className="pill ink">{t.subject}</span> {t.topic}</span><b>{t.n}</b></div>)}</div>
          {!d.topics.length && <p className="small muted">None reported.</p>}
        </div>
        <div className="card">
          <h3>💬 Recent comments</h3>
          <div className="list small">
            {d.recent.filter((r) => r.comment).slice(0, 12).map((r, i) => <div key={i} className="item"><span>“{r.comment}”</span><span className="tiny muted">{r.subject} · {r.branch} {r.sem}{r.section} · {timeAgo(r.created_at)}</span></div>)}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Feedback() {
  const { user } = useUser();
  if (!user) return null;
  return (
    <div>
      <div className="page-head">
        <div>
          <span className="kicker">Anonymous · 20 seconds</span>
          <h1>Lecture Feedback</h1>
          <p>{user.role === "student" ? "Tell your teachers what worked and what didn't. Only class-level numbers are shown, never names." : "Anonymous ratings and confusing topics from your students, grouped by class."}</p>
        </div>
      </div>
      {user.role === "student" ? <StudentFeedback /> : <TeacherFeedback />}
    </div>
  );
}
