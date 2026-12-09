"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, useUser, toMin, fmtTime, timeAgo, BRANCHES } from "../../lib/client";
import { useClock, currentAndNext } from "../../components/NowNext";
import styles from "./live.module.css";

const DAY = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

// For students: the lecture happening now, or one that just ended (15 min) / starts soon (10 min)
function lectureFor(tt, now) {
  const { list, cur, m } = currentAndNext(tt, now);
  if (cur) return { ...cur, status: "live" };
  const soon = list.find((p) => toMin(p.start) - m > 0 && toMin(p.start) - m <= 10);
  if (soon) return { ...soon, status: "soon" };
  const just = [...list].reverse().find((p) => m - toMin(p.end) >= 0 && m - toMin(p.end) <= 15);
  if (just) return { ...just, status: "ended" };
  return null;
}
const baseSubject = (s) => s.replace(/ LAB$/, "");

function Room({ room, user }) {
  const [msgs, setMsgs] = useState([]);
  const [qs, setQs] = useState([]);
  const [meta, setMeta] = useState({ lost: 0, people: 0 });
  const [tab, setTab] = useState("chat");
  const [text, setText] = useState("");
  const [anon, setAnon] = useState(true);
  const [asQ, setAsQ] = useState(false);
  const [err, setErr] = useState("");
  const last = useRef(0);
  const end = useRef(null);
  const qsParams = useMemo(() => new URLSearchParams(room).toString(), [room]);

  useEffect(() => {
    let stop = false;
    last.current = 0;
    setMsgs([]);
    const poll = async () => {
      try {
        const d = await api(`live?${qsParams}&after=${last.current}`);
        if (stop) return;
        if (d.messages.length) {
          last.current = d.messages[d.messages.length - 1].id;
          setMsgs((m) => [...m, ...d.messages].slice(-400));
        }
        setQs(d.questions);
        setMeta({ lost: d.lost, people: d.people });
      } catch (e) {
        if (!stop) setErr(e.message);
      }
    };
    poll();
    const t = setInterval(poll, 2000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [qsParams]);
  useEffect(() => {
    if (tab === "chat") end.current?.scrollIntoView({ block: "end" });
  }, [msgs.length, tab]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      await api("live", { method: "POST", body: { room, body: text, kind: asQ ? "question" : "chat", anonymous: anon } });
      setText("");
      setAsQ(false);
      setErr("");
    } catch (e2) {
      setErr(e2.message);
    }
  }
  async function vote(id) {
    await api("vote", { method: "POST", body: { kind: "live", id } });
  }
  async function mark(id, body) {
    await api("live/mark", { method: "POST", body: { id, ...body } });
  }
  async function lost() {
    try {
      await api("confusion", { method: "POST", body: { subject: room.subject } });
      setErr("");
    } catch (e) {
      setErr(e.message);
    }
  }
  const teacher = user.role === "teacher";
  const pinned = qs.find((q) => q.pinned);

  return (
    <div className={`card ${styles.room}`}>
      <header className={styles.head}>
        <div className="row" style={{ gap: 8, minWidth: 0 }}>
          <span className={styles.liveDot} /> <b>{room.subject}</b>
          <span className="small muted">{room.section ? `${room.branch || user.branch} · Sem ${room.sem || user.sem} · ${room.section || user.section}` : `${user.branch} · Sem ${user.sem} · ${user.section}`}</span>
        </div>
        <div className="row small" style={{ gap: 12 }}>
          <span title="Students who flagged confusion in the last 30 minutes"><b>{meta.lost}</b> lost</span>
          <span><b>{meta.people}</b> active</span>
        </div>
      </header>
      {pinned && <div className={styles.pinned}><span className="tiny muted">PINNED QUESTION</span><div>{pinned.body}</div></div>}
      <div className="tabs" style={{ margin: "10px 12px 0" }}>
        <button className={tab === "chat" ? "on" : ""} onClick={() => setTab("chat")}>Live chat</button>
        <button className={tab === "qa" ? "on" : ""} onClick={() => setTab("qa")}>Questions ({qs.filter((q) => !q.answered).length})</button>
      </div>
      <div className={styles.stream}>
        {tab === "chat" &&
          (msgs.length ? (
            msgs.map((m) => (
              <div key={m.id} className={`${styles.msg} ${m.kind === "question" ? styles.q : ""}`}>
                <span className={`${styles.who} ${m.role === "teacher" ? styles.teacher : ""}`}>{m.role === "teacher" ? `${m.name} · Faculty` : m.name}{m.mine ? " (you)" : ""}</span>
                {m.kind === "question" && <span className="pill sky" style={{ marginRight: 6 }}>Q</span>}
                <span className={styles.body}>{m.body}</span>
              </div>
            ))
          ) : (
            <div className="empty" style={{ margin: "auto" }}>Nobody has said anything yet. Ask what's unclear: it's anonymous.</div>
          ))}
        {tab === "qa" &&
          (qs.length ? (
            qs.map((q) => (
              <div key={q.id} className={`${styles.qa} ${q.answered ? styles.done : ""}`}>
                <button className={`btn sm ${q.my_vote ? "primary" : ""}`} onClick={() => vote(q.id)} title="Same question">▲ {q.votes}</button>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div>{q.body}</div>
                  <span className="tiny muted">{q.name} · {timeAgo(q.created_at)}{q.answered ? " · answered" : ""}{q.pinned ? " · pinned" : ""}</span>
                </div>
                {teacher && (
                  <span className="row" style={{ gap: 4 }}>
                    <button className="btn sm" onClick={() => mark(q.id, { pinned: !q.pinned })}>{q.pinned ? "Unpin" : "Pin"}</button>
                    <button className="btn sm" onClick={() => mark(q.id, { answered: !q.answered })}>{q.answered ? "Reopen" : "Answered"}</button>
                  </span>
                )}
              </div>
            ))
          ) : (
            <div className="empty" style={{ margin: "auto" }}>No questions yet. Tick “Ask as question” to add one.</div>
          ))}
        <div ref={end} />
      </div>
      {err && <div className="error" style={{ margin: "0 12px 8px" }}>{err}</div>}
      <form className={styles.composer} onSubmit={send}>
        <input maxLength={500} placeholder={teacher ? "Message the class…" : "Say something or ask a question…"} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn primary">Send</button>
        <div className="row small" style={{ width: "100%", gap: 14 }}>
          {!teacher && <label className="check"><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} /> Anonymous</label>}
          <label className="check"><input type="checkbox" checked={asQ} onChange={(e) => setAsQ(e.target.checked)} /> Ask as question</label>
          {!teacher && <button type="button" className="btn sm" onClick={lost} style={{ marginLeft: "auto" }}>I'm lost</button>}
        </div>
      </form>
    </div>
  );
}

export default function Live() {
  const { user } = useUser();
  const now = useClock(20000);
  const [tt, setTt] = useState(undefined);
  const [pick, setPick] = useState(null); // student's manual choice of today's lecture
  const [tsel, setTsel] = useState(null); // teacher's class+subject
  useEffect(() => {
    api("timetable").then((d) => setTt(d.timetable || null)).catch(() => setTt(null));
  }, []);
  useEffect(() => {
    if (user?.role === "teacher" && !tsel) {
      const t = user.teaches?.[0] || { branch: "CSE", sem: 3, section: "A" };
      setTsel({ branch: t.branch, sem: t.sem, section: t.section && t.section !== "ALL" ? t.section : "A", subject: (user.subjects?.[0] || "").toUpperCase() });
    }
  }, [user, tsel]);

  if (!user || tt === undefined) return <p className="muted">Loading…</p>;
  const teacher = user.role === "teacher";
  const today = (tt?.days?.[DAY[now.getDay()]] || []).filter((p) => p.subject !== "LUNCH");
  const auto = !teacher && lectureFor(tt, now);
  const chosen = pick || auto;
  const room = teacher
    ? tsel?.subject ? { subject: tsel.subject, branch: tsel.branch, sem: String(tsel.sem), section: tsel.section } : null
    : chosen ? { subject: baseSubject(chosen.subject) } : null;

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="kicker">Offline or online class · follows your timetable</span>
          <h1>Live Lecture</h1>
          <p>A live chat for the lecture that's on right now. Ask questions anonymously, upvote ones you share, and let your teacher see where the class is stuck.</p>
        </div>
      </div>
      <div className="grid split">
        <div>
          {room ? (
            <Room key={JSON.stringify(room)} room={room} user={user} />
          ) : (
            <div className="card">
              <h2>No lecture right now</h2>
              <p className="small muted">The live chat opens automatically during each class on your timetable, from 10 minutes before until 15 minutes after. You can also open any of today's lectures on the right.</p>
              {!tt && <Link className="btn primary" href="/timetable">Set up your timetable</Link>}
            </div>
          )}
        </div>
        <aside className="stack">
          {teacher ? (
            <div className="card">
              <h3>Go live with a class</h3>
              {tsel && (
                <div className="stack">
                  <div className="row">
                    <select value={tsel.branch} onChange={(e) => setTsel({ ...tsel, branch: e.target.value })} style={{ flex: 2 }}>{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select>
                    <select value={tsel.sem} onChange={(e) => setTsel({ ...tsel, sem: Number(e.target.value) })} style={{ flex: 1 }}>{[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Sem {s}</option>)}</select>
                    <input value={tsel.section} onChange={(e) => setTsel({ ...tsel, section: e.target.value.toUpperCase() })} style={{ flex: 1 }} aria-label="Section" />
                  </div>
                  <input placeholder="Subject as in the timetable, e.g. OS" value={tsel.subject} onChange={(e) => setTsel({ ...tsel, subject: e.target.value.toUpperCase() })} />
                  <p className="tiny muted" style={{ margin: 0 }}>Students in this section join the same room automatically when the subject is on their timetable.</p>
                </div>
              )}
            </div>
          ) : (
            <div className="card">
              <h3>Today's lectures</h3>
              {today.length ? (
                <div className="list">
                  {today.map((p, i) => {
                    const isAuto = auto && auto.start === p.start;
                    const on = chosen && chosen.start === p.start;
                    return (
                      <button key={i} className={`file-row ${on ? "active-row" : ""}`} onClick={() => setPick(p)}>
                        <span className="mono tiny" style={{ width: 70 }}>{fmtTime(p.start)}</span>
                        <span className="file-name"><b>{p.subject}</b></span>
                        {isAuto && auto.status === "live" && <span className="pill rose">LIVE</span>}
                        {isAuto && auto.status === "soon" && <span className="pill sky">Soon</span>}
                      </button>
                    );
                  })}
                </div>
              ) : <p className="small muted">No classes today.</p>}
              {pick && <button className="btn sm ghost" onClick={() => setPick(null)} style={{ marginTop: 8 }}>Back to current lecture</button>}
            </div>
          )}
          <div className="card flat small">
            <b>How anonymity works</b>
            <p className="muted" style={{ margin: "6px 0 0" }}>Anonymous messages show as “Anonymous” to everyone, including the teacher. Teachers' messages always show their name.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
