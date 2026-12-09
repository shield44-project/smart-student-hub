"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api, useUser, iso, fmtDate } from "../../lib/client";
import { buildPlan, EXAM_SCOPE } from "../../lib/plan";
import { YOUTUBE } from "../../data/curated";

const CONF = ["Not started", "Lost", "Shaky", "Okay", "Good", "Mastered"];
const CONF_COLOR = ["", "rose", "peach", "sun", "sky", "mint"];
const TYPE = { learn: ["📖", "Learn"], review: ["🔁", "Review"], pyq: ["📝", "PYQ"], final: ["🧘", "Final"] };

export default function Revise() {
  const { user } = useUser();
  const [events, setEvents] = useState(null);
  const [rev, setRev] = useState([]);
  const [examKey, setExamKey] = useState("");
  const [units, setUnits] = useState(null);
  const [tab, setTab] = useState("plan");
  const [remind, setRemind] = useState("");

  useEffect(() => {
    api("events").then((d) => setEvents(d.events));
    api("revision").then((d) => setRev(d.topics));
    try {
      setRemind(localStorage.getItem("ssh_remind") || "");
    } catch {}
  }, []);

  const exams = useMemo(() => (events || []).filter((e) => e.kind === "exam" && (e.end || e.start) >= iso(new Date()) && e.exam !== "SEE_LAB").sort((a, b) => a.start.localeCompare(b.start)), [events]);
  const exam = exams.find((e) => String(e.id) === examKey) || exams[0];
  const plan = useMemo(() => (user && events ? buildPlan({ user, events, revision: rev, examOverride: exam, unitsOverride: units }) : null), [user, events, rev, exam, units]);

  // daily reminder while the app is open
  useEffect(() => {
    if (!remind || !plan?.days?.[0]) return;
    const t = setInterval(() => {
      const n = new Date();
      const key = `ssh_reminded_${iso(n)}`;
      if (`${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}` >= remind && !localStorage.getItem(key) && Notification.permission === "granted") {
        new Notification("Revision time 🎯", { body: `${plan.days[0].tasks.length} tasks today: ${plan.days[0].tasks.slice(0, 2).map((x) => x.course).join(", ")}…` });
        localStorage.setItem(key, "1");
      }
    }, 30000);
    return () => clearInterval(t);
  }, [remind, plan]);

  async function rate(t, confidence, reviewed = true) {
    await api("revision", { method: "POST", body: { topic_key: t.key, course: t.course, unit: t.unit, topic: t.title, confidence, reviewed } });
    setRev((await api("revision")).topics);
  }
  async function setupReminder(val) {
    if (val && "Notification" in window && Notification.permission !== "granted") await Notification.requestPermission();
    setRemind(val);
    try {
      localStorage.setItem("ssh_remind", val);
    } catch {}
  }
  function exportPlan() {
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Smart Student Hub//Revision//EN"];
    plan.days.forEach((d) => {
      if (!d.tasks.length) return;
      const ymd = d.date.replace(/-/g, "");
      lines.push("BEGIN:VEVENT", `UID:rev-${ymd}@ssh`, `DTSTART;TZID=Asia/Kolkata:${ymd}T${(remind || "18:00").replace(":", "")}00`, `DURATION:PT2H`, `SUMMARY:Revision: ${[...new Set(d.tasks.map((t) => t.course))].join(", ")}`, `DESCRIPTION:${d.tasks.map((t) => `${t.course} - ${t.title}`).join("\\n").slice(0, 900)}`, "END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
    a.download = "revision-plan.ics";
    a.click();
  }

  if (!user || !events) return <p className="muted">Loading…</p>;
  if (!exams.length)
    return (
      <div className="empty" style={{ marginTop: 40 }}>
        <h2>No upcoming exams found</h2>
        <p>Import your academic calendar first. The planner works backwards from CIE and SEE dates.</p>
        <Link className="btn primary" href="/calendar">Go to calendar</Link>
      </div>
    );
  if (!plan.courses?.length)
    return <div className="empty">We don't have the syllabus for {user.branch} semester {user.sem} yet. The planner currently covers 3rd and 4th semester CSE courses.</div>;

  const weak = plan.topics.filter((t) => t.confidence > 0 && t.confidence <= 2);
  const covered = plan.topics.filter((t) => t.confidence >= 3).length;
  const scope = units || EXAM_SCOPE[exam.exam]?.units || [];

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="kicker">{plan.daysLeft} days to go</span>
          <h1>Revision Planner</h1>
          <p>A day-by-day plan built from the academic calendar and your syllabus. Rate each topic after you study it. Weak topics come back sooner (spaced repetition).</p>
        </div>
        <div className="row">
          <select style={{ width: "auto" }} value={exam ? String(exam.id) : ""} onChange={(e) => { setExamKey(e.target.value); setUnits(null); }}>
            {exams.map((e) => <option key={e.id} value={String(e.id)}>{e.title} · {fmtDate(e.start)}</option>)}
          </select>
          <button className="btn" onClick={exportPlan}>⬇ Add to calendar</button>
        </div>
      </div>

      <div className="grid g4" style={{ marginBottom: 18 }}>
        <div className="card tint-rose"><div className="small">Exam</div><div className="stat" style={{ fontSize: "1.3rem" }}>{EXAM_SCOPE[exam.exam]?.label || exam.title}</div><div className="small">{fmtDate(exam.start, { weekday: "short", day: "numeric", month: "short" })}</div></div>
        <div className="card tint-sun"><div className="small">Days left</div><div className="stat">{plan.daysLeft}</div></div>
        <div className="card tint-mint"><div className="small">Topics confident</div><div className="stat">{covered}/{plan.topics.length}</div><div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${(covered / Math.max(1, plan.topics.length)) * 100}%` }} /></div></div>
        <div className="card tint-lilac">
          <div className="small">Daily reminder</div>
          <input type="time" value={remind} onChange={(e) => setupReminder(e.target.value)} style={{ marginTop: 6 }} />
          <div className="tiny muted" style={{ marginTop: 4 }}>{remind ? "Notifies you while the app is open" : "Off"}</div>
        </div>
      </div>

      <div className="card flat" style={{ marginBottom: 16 }}>
        <div className="row">
          <b className="small">Units in this exam:</b>
          {["I", "II", "III", "IV", "V"].map((u) => (
            <label key={u} className="check small">
              <input type="checkbox" checked={scope.includes(u)} onChange={() => setUnits(scope.includes(u) ? scope.filter((x) => x !== u) : [...scope, u].sort())} /> Unit {u}
            </label>
          ))}
          <span className="tiny muted">Default: CIE-I → I–II, CIE-II → III–IV, SEE → all. Adjust to what your faculty announces.</span>
        </div>
      </div>

      <div className="tabs">
        {[["plan", "🗓 Daily plan"], ["topics", "📋 All topics"], ["weak", `⚠️ Weak topics (${weak.length})`]].map(([k, l]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === "plan" && (
        <div className="grid g3">
          {plan.days.map((d, i) => (
            <div key={d.date} className={`card ${i === 0 ? "tint-sun" : ""}`}>
              <div className="row between">
                <h3 style={{ margin: 0 }}>{i === 0 ? "Today" : i === 1 ? "Tomorrow" : fmtDate(d.date, { weekday: "short", day: "numeric", month: "short" })}</h3>
                <span className="pill">{d.tasks.length} tasks</span>
              </div>
              <div className="list" style={{ marginTop: 10 }}>
                {d.tasks.length ? d.tasks.map((t, j) => (
                  <div key={j} className="small" style={{ display: "grid", gap: 4, paddingBottom: 6, borderBottom: "1.5px dashed color-mix(in srgb, var(--line) 15%, transparent)" }}>
                    <span><span className="pill ink">{t.course}</span> {t.unit && <span className="pill">U{t.unit}</span>} <span className="tiny">{TYPE[t.type][0]} {TYPE[t.type][1]}</span></span>
                    <span>{t.title}</span>
                    {t.unit && i === 0 && (
                      <span className="row" style={{ gap: 4 }}>
                        {[1, 2, 3, 4, 5].map((c) => (
                          <button key={c} className={`pill ${t.confidence === c ? CONF_COLOR[c] : ""}`} style={{ cursor: "pointer" }} title={CONF[c]} onClick={() => rate(t, c)}>{c}</button>
                        ))}
                        <span className="tiny muted">how confident?</span>
                      </span>
                    )}
                  </div>
                )) : <span className="small muted">Rest day 🌿</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {(tab === "topics" || tab === "weak") && (
        <div className="stack">
          {plan.courses.map((c) => {
            const list = plan.topics.filter((t) => t.code === c.code && (tab === "topics" || (t.confidence > 0 && t.confidence <= 2)));
            if (!list.length) return null;
            const vids = YOUTUBE.filter((y) => y.tags.includes(c.short)).slice(0, 3);
            return (
              <div key={c.code} className="card">
                <div className="row between">
                  <h3 style={{ margin: 0 }}>{c.code} · {c.title}</h3>
                  <div className="row">{vids.map((v) => <a key={v.url} className="pill" href={v.url} target="_blank" rel="noreferrer">▶ {v.name}</a>)}</div>
                </div>
                <div className="scroll-x">
                  <table className="t" style={{ marginTop: 10 }}>
                    <thead><tr><th>Unit</th><th>Topic</th><th>Confidence</th><th>Next review</th></tr></thead>
                    <tbody>
                      {list.map((t) => (
                        <tr key={t.key}>
                          <td>{t.unit}</td>
                          <td style={{ minWidth: 260 }}>{t.title}</td>
                          <td>
                            <select value={t.confidence} onChange={(e) => rate(t, Number(e.target.value))} style={{ width: "auto", padding: "4px 8px" }}>
                              {CONF.map((l, k) => <option key={k} value={k}>{k} · {l}</option>)}
                            </select>
                          </td>
                          <td className="mono tiny">{t.next_due || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
          {tab === "weak" && !weak.length && <div className="empty">No weak topics flagged yet. Rate topics 1–2 and they'll show up here with resources.</div>}
        </div>
      )}
    </div>
  );
}
