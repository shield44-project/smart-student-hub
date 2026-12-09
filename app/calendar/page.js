"use client";
import { useEffect, useMemo, useState } from "react";
import { api, useUser, iso, parseISO, fmtDate, daysBetween, BRANCHES } from "../../lib/client";
import styles from "./calendar.module.css";
import { useConfirm } from "../../components/ConfirmBar";

const KINDS = { exam: "rose", deadline: "peach", holiday: "mint", academic: "sky", event: "lilac", personal: "sun" };
const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function toIcs(events) {
  const d = (s) => s.replace(/-/g, "");
  const next = (s) => {
    const x = parseISO(s);
    x.setDate(x.getDate() + 1);
    return iso(x).replace(/-/g, "");
  };
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Smart Student Hub//Calendar//EN",
    ...events.flatMap((e, i) => ["BEGIN:VEVENT", `UID:${i}-${d(e.start)}@ssh`, `DTSTART;VALUE=DATE:${d(e.start)}`, `DTEND;VALUE=DATE:${next(e.end || e.start)}`, `SUMMARY:${e.title}`, `CATEGORIES:${e.kind}`, "END:VEVENT"]),
    "END:VCALENDAR"].join("\r\n");
}

export default function CalendarPage() {
  const { user } = useUser();
  const [data, setData] = useState(null);
  const [month, setMonth] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const [sel, setSel] = useState(iso(new Date()));
  const [preview, setPreview] = useState(null);
  const [status, setStatus] = useState("");
  const [paste, setPaste] = useState("");
  const [single, setSingle] = useState({ title: "", start: iso(new Date()), end: "", kind: "personal" });
  const [target, setTarget] = useState({ branch: "CSE", sem: 3, section: "ALL" });
  const teacher = user?.role === "teacher";
  const [editEv, setEditEv] = useState(null);
  const [confirmThen, confirmBar] = useConfirm();
  async function saveEdit(e) {
    e.preventDefault();
    try {
      await api("events", { method: "PATCH", body: editEv });
      setEditEv(null);
      setStatus("Event updated ✓");
      load();
    } catch (err) {
      setStatus(err.message);
    }
  }

  const load = () => api("events").then(setData);
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    if (teacher && user.teaches?.[0]) setTarget({ ...user.teaches[0], section: user.teaches[0].section || "ALL" });
  }, [teacher, user]);

  const all = useMemo(() => {
    if (!data) return [];
    return [...data.events, ...data.holidays.map((h) => ({ title: h.title, start: h.date, kind: "holiday", holiday: h.type }))];
  }, [data]);
  const onDay = (ds) => all.filter((e) => e.start <= ds && ds <= (e.end || e.start));

  async function importPreset() {
    await api("events", { method: "POST", body: { preset: true } });
    setStatus("Imported the official academic calendar ✓");
    load();
  }
  async function onFile(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setStatus("Reading file…");
    try {
      const { extractText, parseCalendarText } = await import("../../lib/ocr");
      const text = await extractText(f, setStatus);
      const evs = parseCalendarText(text);
      setPreview(evs);
      setStatus(evs.length ? `Found ${evs.length} dated entries. Check them, then save.` : "Couldn't find any dates. Try a clearer photo or paste the text.");
    } catch (err) {
      setStatus(`Failed: ${err.message}`);
    }
  }
  async function parsePaste() {
    const { parseCalendarText } = await import("../../lib/ocr");
    const evs = parseCalendarText(paste);
    setPreview(evs);
    setStatus(`Found ${evs.length} dated entries.`);
  }
  async function savePreview(list) {
    const body = { events: list, scope: teacher ? "section" : "personal", target };
    const r = await api("events", { method: "POST", body });
    setStatus(`Saved ${r.inserted} events to ${teacher ? `${target.branch} sem ${target.sem} ${target.section}` : "your calendar"} ✓`);
    setPreview(null);
    load();
  }
  async function addSingle(e) {
    e.preventDefault();
    await api("events", { method: "POST", body: { events: [single], scope: teacher ? "section" : "personal", target } });
    setSingle({ ...single, title: "" });
    load();
  }
  async function del(id) {
    await api(`events?id=${id}`, { method: "DELETE" });
    load();
  }
  async function clearImported() {
    confirmThen("Remove all events you imported from the official calendar?", async () => {
      await api(`events?source=preset`, { method: "DELETE" });
      load();
    }, "Remove");
  }
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([toIcs(all)], { type: "text/calendar" }));
    a.download = "academic-calendar.ics";
    a.click();
  }

  if (!data) return <p className="muted">Loading…</p>;
  const first = (month.getDay() + 6) % 7;
  const dim = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: dim }, (_, i) => iso(new Date(month.getFullYear(), month.getMonth(), i + 1)))];
  const today = iso(new Date());
  const upcoming = all.filter((e) => (e.end || e.start) >= today).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 10);

  return (
    <div>
      <div className="page-head">
        <div>
          <span className="kicker">{data.presetTitle || "Academic calendar"}</span>
          <h1>Academic Calendar</h1>
          <p>Upload the calendar PDF or a photo of it and every date gets added. Karnataka holidays are included. Export to Google Calendar with the .ics button.</p>
        </div>
        <div className="row">
          {data.presetAvailable && <button className="btn primary" onClick={importPreset}>⚡ Import RVCE {data.presetTitle?.split("—")[0]}</button>}
          <button className="btn" onClick={download}>⬇ .ics</button>
        </div>
      </div>
      {confirmBar}
      {status && <div className="success" style={{ marginBottom: 14 }}>{status}</div>}

      <div className="grid split">
        <div className="card">
          <div className="row between" style={{ marginBottom: 12 }}>
            <button className="btn sm" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>←</button>
            <h2 style={{ margin: 0 }}>{month.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</h2>
            <button className="btn sm" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>→</button>
          </div>
          <div className={styles.month}>
            {WD.map((w) => <div key={w} className={styles.wd}>{w}</div>)}
            {cells.map((ds, i) =>
              ds ? (
                <button key={ds} className={`${styles.cell} ${ds === today ? styles.today : ""} ${ds === sel ? styles.sel : ""} ${parseISO(ds).getDay() === 0 ? styles.sun : ""}`} onClick={() => setSel(ds)}>
                  <span className={styles.num}>{Number(ds.slice(8))}</span>
                  <span className={styles.dots}>
                    {onDay(ds).slice(0, 3).map((e, j) => (
                      <i key={j} className={`pill ${KINDS[e.kind] || ""}`} title={e.title}>{e.title.slice(0, 14)}</i>
                    ))}
                    {onDay(ds).length > 3 && <i className="tiny">+{onDay(ds).length - 3}</i>}
                  </span>
                </button>
              ) : <div key={`b${i}`} />
            )}
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            {Object.entries(KINDS).map(([k, c]) => <span key={k} className={`pill ${c}`}>{k}</span>)}
          </div>
          <div className="divider" />
          <h3>{fmtDate(sel, { weekday: "long", day: "numeric", month: "long" })}</h3>
          <div className="list">
            {onDay(sel).length ? onDay(sel).map((e, i) => (
              <div key={i} className="item">
                {editEv?.id === e.id ? (
                  <form className="stack" onSubmit={saveEdit}>
                    <input value={editEv.title} onChange={(x) => setEditEv({ ...editEv, title: x.target.value })} />
                    <div className="row">
                      <input type="date" value={editEv.start} onChange={(x) => setEditEv({ ...editEv, start: x.target.value })} style={{ flex: 1 }} />
                      <input type="date" value={editEv.end || ""} onChange={(x) => setEditEv({ ...editEv, end: x.target.value })} style={{ flex: 1 }} />
                      <select value={editEv.kind} onChange={(x) => setEditEv({ ...editEv, kind: x.target.value })} style={{ width: "auto" }}>{Object.keys(KINDS).map((k) => <option key={k}>{k}</option>)}</select>
                    </div>
                    <div className="row"><button className="btn sm primary">Save</button><button type="button" className="btn sm" onClick={() => setEditEv(null)}>Cancel</button></div>
                  </form>
                ) : (
                  <>
                    <div className="row between">
                      <b>{e.title}</b>
                      {e.id && (e.scope === "personal" || teacher) && (
                        <span className="row" style={{ gap: 4 }}>
                          <button className="btn sm" onClick={() => setEditEv({ id: e.id, title: e.title, start: e.start, end: e.end || "", kind: e.kind })}>Edit</button>
                          <button className="btn sm ghost" onClick={() => del(e.id)}>Delete</button>
                        </span>
                      )}
                    </div>
                    <span className="small"><span className={`pill ${KINDS[e.kind]}`}>{e.kind}</span> {e.start}{e.end ? ` → ${e.end}` : ""} {e.scope === "section" && <span className="pill ink">class</span>} {e.holiday === "restricted" && <span className="pill">restricted</span>}</span>
                  </>
                )}
              </div>
            )) : <p className="small muted">Nothing on this day.</p>}
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <h3>⏳ Upcoming</h3>
            <div className="list small">
              {upcoming.map((e, i) => (
                <div key={i} className="row between">
                  <span><span className={`pill ${KINDS[e.kind]}`}>{e.kind}</span> {e.title}</span>
                  <span className="mono tiny">{daysBetween(new Date(), parseISO(e.start))}d</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card tint-sky">
            <h3>📄 Import from a file</h3>
            <p className="small">PDF (typed or scanned) or a photo. Text is read in your browser, and scanned pages go through OCR.</p>
            <input type="file" accept="application/pdf,image/*" onChange={onFile} />
            <details style={{ marginTop: 10 }}>
              <summary className="small" style={{ cursor: "pointer", fontWeight: 700 }}>…or paste the text</summary>
              <textarea rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"5. Test – I and Quiz-I  09 Oct 2026  13 Oct 2026\n12. Test-II and Quiz–II 16 Nov 2026 18 Nov 2026"} style={{ marginTop: 8 }} />
              <button className="btn sm" style={{ marginTop: 6 }} onClick={parsePaste}>Find dates</button>
            </details>
            {teacher && (
              <div className="row" style={{ marginTop: 10 }}>
                <span className="small"><b>Publish to:</b></span>
                <select style={{ width: "auto" }} value={target.branch} onChange={(e) => setTarget({ ...target, branch: e.target.value })}>{BRANCHES.map((b) => <option key={b}>{b}</option>)}</select>
                <select style={{ width: "auto" }} value={target.sem} onChange={(e) => setTarget({ ...target, sem: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Sem {s}</option>)}</select>
                <input style={{ width: 70 }} value={target.section} onChange={(e) => setTarget({ ...target, section: e.target.value.toUpperCase() })} />
              </div>
            )}
          </div>

          <form className="card" onSubmit={addSingle} style={{ display: "grid", gap: 8 }}>
            <h3>➕ Add an event</h3>
            <input required placeholder={teacher ? "e.g. Lab internal for 3A" : "e.g. EL review / assignment due"} value={single.title} onChange={(e) => setSingle({ ...single, title: e.target.value })} />
            <div className="row">
              <input type="date" required value={single.start} onChange={(e) => setSingle({ ...single, start: e.target.value })} style={{ flex: 1 }} />
              <input type="date" value={single.end} onChange={(e) => setSingle({ ...single, end: e.target.value })} style={{ flex: 1 }} />
            </div>
            <select value={single.kind} onChange={(e) => setSingle({ ...single, kind: e.target.value })}>{Object.keys(KINDS).map((k) => <option key={k}>{k}</option>)}</select>
            <button className="btn primary">Add{teacher ? " for class" : ""}</button>
          </form>
          {data.events.some((e) => e.source === "preset") && (
            <div className="row">
              <button className="btn sm" onClick={async () => { await api("events?source=preset", { method: "DELETE" }); await importPreset(); }}>Re-import official calendar</button>
              <button className="btn sm ghost" onClick={clearImported}>Remove imported calendar</button>
            </div>
          )}
          {data.presetNotes?.length > 0 && (
            <div className="card flat small">
              <b>Notes from the calendar</b>
              <ul style={{ paddingLeft: 18, margin: "6px 0 0" }}>{data.presetNotes.map((n) => <li key={n}>{n}</li>)}</ul>
            </div>
          )}
        </div>
      </div>

      {preview && (
        <div className={styles.modalBg} onClick={() => setPreview(null)}>
          <div className="card pop" style={{ maxWidth: 820, width: "100%", maxHeight: "85vh", overflow: "auto" }} onClick={(e) => e.stopPropagation()}>
            <div className="row between"><h2>Review imported dates</h2><button className="btn sm" onClick={() => setPreview(null)}>✕</button></div>
            <p className="small muted">Fix anything OCR got wrong, untick rows you don't want, then save.</p>
            <div className="scroll-x">
              <table className="t">
                <thead><tr><th></th><th>Title</th><th>From</th><th>To</th><th>Type</th></tr></thead>
                <tbody>
                  {preview.map((e, i) => (
                    <tr key={i}>
                      <td><input type="checkbox" checked={!e.skip} onChange={() => setPreview(preview.map((x, j) => (j === i ? { ...x, skip: !x.skip } : x)))} style={{ width: "auto" }} /></td>
                      <td><input value={e.title} onChange={(ev) => setPreview(preview.map((x, j) => (j === i ? { ...x, title: ev.target.value } : x)))} /></td>
                      <td><input type="date" value={e.start} onChange={(ev) => setPreview(preview.map((x, j) => (j === i ? { ...x, start: ev.target.value } : x)))} /></td>
                      <td><input type="date" value={e.end || ""} onChange={(ev) => setPreview(preview.map((x, j) => (j === i ? { ...x, end: ev.target.value } : x)))} /></td>
                      <td>
                        <select value={e.kind} onChange={(ev) => setPreview(preview.map((x, j) => (j === i ? { ...x, kind: ev.target.value } : x)))}>{Object.keys(KINDS).map((k) => <option key={k}>{k}</option>)}</select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn primary" onClick={() => savePreview(preview.filter((x) => !x.skip))}>Save {preview.filter((x) => !x.skip).length} events</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
