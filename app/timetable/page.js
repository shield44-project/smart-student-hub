"use client";
import { useEffect, useState } from "react";
import NowNext, { useClock } from "../../components/NowNext";
import { api, useUser, toMin, fmtTime, SUBJECT_COLORS, DAY_KEYS } from "../../lib/client";
import styles from "./timetable.module.css";
import { useConfirm } from "../../components/ConfirmBar";

const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT"];
const blank = { day: "MON", start: "09:00", end: "10:00", subject: "", faculty: "", room: "" };

function icsFor(tt, until = "20261224") {
  const map = { MON: "MO", TUE: "TU", WED: "WE", THU: "TH", FRI: "FR", SAT: "SA" };
  const first = new Date();
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Smart Student Hub//Timetable//EN"];
  for (const d of DAYS) {
    for (const p of tt.days[d] || []) {
      if (p.subject === "LUNCH") continue;
      const date = new Date(first);
      date.setDate(first.getDate() + ((DAY_KEYS.indexOf(d) - first.getDay() + 7) % 7));
      const ymd = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
      lines.push("BEGIN:VEVENT", `UID:${d}-${p.start}-${p.subject.replace(/\W/g, "")}@ssh`, `DTSTART;TZID=Asia/Kolkata:${ymd}T${p.start.replace(":", "")}00`, `DTEND;TZID=Asia/Kolkata:${ymd}T${p.end.replace(":", "")}00`, `RRULE:FREQ=WEEKLY;BYDAY=${map[d]};UNTIL=${until}T235959Z`, `SUMMARY:${p.subject}`, `LOCATION:${p.room || ""}`, `DESCRIPTION:${p.faculty || ""}`, "END:VEVENT");
    }
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export default function Timetable() {
  const { user } = useUser();
  const [tt, setTt] = useState(null);
  const [presets, setPresets] = useState([]);
  const [edit, setEdit] = useState(false);
  const [form, setForm] = useState(blank);
  const [confirmThen, confirmBar] = useConfirm();
  const [editing, setEditing] = useState(null); // { day, i } of the period being changed
  const [msg, setMsg] = useState("");
  const now = useClock();

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("edit")) setEdit(true);
    api("timetable").then((d) => {
      setTt(d.timetable || { days: Object.fromEntries(DAYS.map((x) => [x, []])) });
      setPresets(d.presets || []);
    });
  }, []);

  async function save(next) {
    setTt(next);
    await api("timetable", { method: "PUT", body: { timetable: next } });
    setMsg("Saved ✓");
    setTimeout(() => setMsg(""), 2500);
  }
  function loadPreset(sec) {
    if (!sec) return;
    confirmThen(`Replace your timetable with the official 3rd-semester Section ${sec} timetable? Your current periods will be overwritten.`, async () => {
      const { timetable } = await api(`timetable/preset?section=${sec}`);
      if (!timetable) return setMsg(`No official timetable for section ${sec}`);
      await save(timetable);
      setMsg(`Switched to Section ${sec} ✓`);
    }, `Switch to ${sec}`);
  }
  function addPeriod(e) {
    e.preventDefault();
    if (!form.subject.trim() || form.end <= form.start) return setMsg("Enter a subject and a valid time range");
    const days = { ...tt.days };
    if (editing) days[editing.day] = days[editing.day].filter((_, j) => j !== editing.i);
    days[form.day] = [...(days[form.day] || []), { start: form.start, end: form.end, subject: form.subject.trim().toUpperCase(), faculty: form.faculty, room: form.room }].sort((a, b) => a.start.localeCompare(b.start));
    save({ ...tt, days });
    setEditing(null);
    setForm({ ...blank, day: form.day, start: form.end, end: `${String(Number(form.end.slice(0, 2)) + 1).padStart(2, "0")}:${form.end.slice(3)}` });
  }
  function startEdit(day, i) {
    const p = tt.days[day][i];
    setEditing({ day, i });
    setForm({ day, start: p.start, end: p.end, subject: p.subject, faculty: p.faculty || "", room: p.room || "" });
  }
  function clearAll() {
    confirmThen("Remove every period from your timetable?", () => save({ ...tt, section: null, days: Object.fromEntries(DAYS.map((x) => [x, []])) }), "Clear all");
  }
  function remove(day, i) {
    const days = { ...tt.days, [day]: tt.days[day].filter((_, j) => j !== i) };
    save({ ...tt, days });
  }
  function exportIcs() {
    const blob = new Blob([icsFor(tt)], { type: "text/calendar" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "timetable.ics";
    a.click();
  }

  if (!tt) return <p className="muted">Loading…</p>;
  const all = DAYS.flatMap((d) => tt.days[d] || []);
  const minStart = Math.min(9 * 60, ...all.map((p) => toMin(p.start)));
  const maxEnd = Math.max(16 * 60 + 30, ...all.map((p) => toMin(p.end)));
  const span = maxEnd - minStart;
  const today = DAY_KEYS[now.getDay()];
  const m = now.getHours() * 60 + now.getMinutes();
  const hours = [];
  for (let h = Math.ceil(minStart / 60); h * 60 <= maxEnd; h++) hours.push(h);
  const subjects = [...new Set(all.map((p) => p.subject))].filter((s) => s !== "LUNCH");

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="kicker">{tt.section ? `Preset · ${tt.branch || "CSE"} ${tt.section} · w.e.f ${tt.wef}` : "Your timetable"}</span>
          <h1>Timetable</h1>
          <p>Your week at a glance. Pick your section's official 3rd-sem timetable or build your own, then export it to Google Calendar.</p>
        </div>
        <div className="row">
          <select value="" onChange={(e) => loadPreset(e.target.value)} style={{ width: "auto" }} aria-label="Switch to a section's official timetable">
            <option value="" disabled>Switch section…</option>
            {presets.map((p) => <option key={p} value={p}>3rd sem · Section {p}{tt.section === p ? " (current)" : ""}</option>)}
          </select>
          <button className={`btn ${edit ? "dark" : "primary"}`} onClick={() => { setEdit(!edit); setEditing(null); }}>{edit ? "Done editing" : "Edit timetable"}</button>
          <button className="btn" onClick={exportIcs}>⬇ .ics</button>
        </div>
      </div>
      {confirmBar}
      {msg && <div className="success" style={{ marginBottom: 12 }}>{msg}</div>}

      <div className="grid split">
        <div className="card scroll-x" style={{ padding: 12 }}>
          <div className={styles.grid} style={{ "--rows": DAYS.length }}>
            <div className={styles.corner} />
            <div className={styles.axis}>
              {hours.map((h) => (
                <span key={h} style={{ left: `${((h * 60 - minStart) / span) * 100}%` }}>{((h + 11) % 12) + 1}{h >= 12 ? "pm" : "am"}</span>
              ))}
            </div>
            {DAYS.map((d) => (
              <div key={d} className={styles.rowWrap}>
                <div className={`${styles.day} ${d === today ? styles.today : ""}`}>{d}</div>
                <div className={styles.lane}>
                  {d === today && m >= minStart && m <= maxEnd && <i className={styles.nowLine} style={{ left: `${((m - minStart) / span) * 100}%` }} />}
                  {(tt.days[d] || []).map((p, i) => (
                    <div
                      key={i}
                      title={edit ? "Click to edit" : `${p.subject} ${fmtTime(p.start)}–${fmtTime(p.end)} ${p.faculty || ""}`}
                      onClick={edit ? () => startEdit(d, i) : undefined}
                      className={`${styles.block} ${p.subject === "LUNCH" ? styles.lunch : ""} ${d === today && toMin(p.start) <= m && m < toMin(p.end) ? styles.live : ""}`}
                      style={{ left: `${((toMin(p.start) - minStart) / span) * 100}%`, width: `${((toMin(p.end) - toMin(p.start)) / span) * 100}%`, background: p.subject === "LUNCH" ? undefined : `var(--${SUBJECT_COLORS[p.subject] === "ink" ? "ink" : SUBJECT_COLORS[p.subject] || "paper-2"})`, color: SUBJECT_COLORS[p.subject] === "sun" ? "#17151f" : SUBJECT_COLORS[p.subject] === "ink" ? "var(--paper)" : undefined }}
                    >
                      <b>{p.subject === "LUNCH" ? "🍱" : p.subject}</b>
                      {p.subject !== "LUNCH" && <span>{p.start}</span>}
                      {edit && <button className={styles.x} onClick={(e) => { e.stopPropagation(); remove(d, i); }} aria-label="Remove">×</button>}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="stack">
          <NowNext timetable={tt} />
          {edit && (
            <form className="card" onSubmit={addPeriod} style={{ display: "grid", gap: 10 }}>
              <h3>{editing ? `Edit ${editing.day} period` : "Add a period"}</h3>
              <p className="tiny muted" style={{ margin: 0 }}>Click any period in the grid to change it, or × to remove it.</p>
              <div className="row">
                <select value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} style={{ flex: 1 }}>{DAYS.map((d) => <option key={d}>{d}</option>)}</select>
                <input type="time" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} style={{ flex: 1 }} />
                <input type="time" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} style={{ flex: 1 }} />
              </div>
              <input list="subj" placeholder="Subject, e.g. DSA" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
              <datalist id="subj">{[...subjects, "MATHS", "DSA", "ADLD", "OS", "QCE", "LUNCH"].map((s) => <option key={s} value={s} />)}</datalist>
              <input placeholder="Faculty (optional)" value={form.faculty} onChange={(e) => setForm({ ...form, faculty: e.target.value })} />
              <input placeholder="Room (optional)" value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} />
              <div className="row">
                <button className="btn primary">{editing ? "Save changes" : "Add"}</button>
                {editing && <button type="button" className="btn" onClick={() => { setEditing(null); setForm(blank); }}>Cancel</button>}
                {!editing && <button type="button" className="btn ghost" onClick={clearAll}>Clear all</button>}
              </div>
            </form>
          )}
          {tt.section && (
            <div className="card">
              <h3>👩‍🏫 Faculty</h3>
              <div className="list small">
                {[...new Map(all.filter((p) => p.faculty).map((p) => [p.subject.replace(" LAB", ""), p.faculty])).entries()].map(([s, f]) => (
                  <div key={s} className="row between"><span className={`pill ${SUBJECT_COLORS[s] || ""}`}>{s}</span><span>{f}</span></div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      {user && !tt.section && !all.length && <p className="muted small" style={{ marginTop: 10 }}>Tip: presets are available for 3rd-semester CSE sections A–F, CY and CD.</p>}
    </div>
  );
}
