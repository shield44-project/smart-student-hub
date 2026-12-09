"use client";
import { useEffect, useState } from "react";
import { api, DAY_KEYS, toMin, fmtTime, SUBJECT_COLORS } from "../lib/client";

export function useClock(ms = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export function currentAndNext(tt, now) {
  const day = DAY_KEYS[now.getDay()];
  const list = (tt?.days?.[day] || []).filter((p) => p.subject !== "LUNCH").sort((a, b) => a.start.localeCompare(b.start));
  const m = now.getHours() * 60 + now.getMinutes();
  return { list, cur: list.find((p) => toMin(p.start) <= m && m < toMin(p.end)), next: list.find((p) => toMin(p.start) > m), m, day };
}

export default function NowNext({ timetable }) {
  const now = useClock();
  const [msg, setMsg] = useState("");
  const { cur, next, list, m } = currentAndNext(timetable, now);

  async function lost() {
    try {
      await api("confusion", { method: "POST", body: { subject: cur.subject } });
      setMsg("Sent anonymously. Your teacher sees the class confusion count, not your name. 👍");
    } catch (e) {
      setMsg(e.message);
    }
  }

  if (!timetable) return <div className="card"><h3>🕘 No timetable yet</h3><p className="small muted">Set it up on the Timetable page. Presets are ready for 3rd-sem CSE sections.</p></div>;
  return (
    <div className="card tint-sun">
      <div className="row between">
        <span className="kicker" style={{ margin: 0 }}>{now.toLocaleDateString("en-IN", { weekday: "long" })}</span>
        <span className="mono small">{now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span>
      </div>
      {cur ? (
        <>
          <h2 style={{ marginTop: 12 }}>Now: {cur.subject}</h2>
          <p className="small">{fmtTime(cur.start)}–{fmtTime(cur.end)} {cur.faculty && `· ${cur.faculty}`} {cur.room && `· ${cur.room}`}</p>
          <div className="bar" style={{ margin: "6px 0 12px" }}><i style={{ width: `${Math.min(100, ((m - toMin(cur.start)) / (toMin(cur.end) - toMin(cur.start))) * 100)}%` }} /></div>
          <button className="btn danger sm" onClick={lost}>😵 I'm lost in this lecture</button>
        </>
      ) : (
        <h2 style={{ marginTop: 12 }}>{list.length ? (next ? "Free right now" : "Done for today ✅") : "No classes today 🎉"}</h2>
      )}
      {next && (
        <p className="small" style={{ marginTop: 10, marginBottom: 0 }}>
          <b>Next:</b> <span className={`pill ${SUBJECT_COLORS[next.subject] || ""}`}>{next.subject}</span> at {fmtTime(next.start)} · in {toMin(next.start) - m} min
        </p>
      )}
      {msg && <p className="tiny" style={{ marginTop: 8 }}>{msg}</p>}
    </div>
  );
}
