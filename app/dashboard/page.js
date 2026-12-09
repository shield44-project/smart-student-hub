"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Icon from "../../components/Icon";
import FileViewer, { recentFiles } from "../../components/FileViewer";
import { useClock, currentAndNext } from "../../components/NowNext";
import { api, useUser, iso, daysBetween, parseISO, fmtDate, timeAgo, toMin, fmtTime, SUBJECT_COLORS } from "../../lib/client";
import { buildPlan, coursesFor } from "../../lib/plan";
import styles from "./dashboard.module.css";

const KIND_PILL = { exam: "rose", holiday: "mint", deadline: "peach", academic: "sky", event: "lilac", personal: "sun" };

function TodaySchedule({ tt }) {
  const now = useClock();
  const [msg, setMsg] = useState("");
  const { list, cur, next, m } = currentAndNext(tt, now);
  const lunch = (tt?.days?.[["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][now.getDay()]] || []).find((p) => p.subject === "LUNCH");
  const rows = [...list, ...(lunch ? [lunch] : [])].sort((a, b) => a.start.localeCompare(b.start));

  async function flag() {
    try {
      await api("confusion", { method: "POST", body: { subject: cur.subject } });
      setMsg("Flagged anonymously. Your teacher sees only the class count.");
    } catch (e) {
      setMsg(e.message);
    }
  }

  return (
    <section className={`card ${styles.schedule}`}>
      <header className={styles.cardHead}>
        <div>
          <h2>Today's timetable</h2>
          <p className="small muted">{now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} · {now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</p>
        </div>
        <span className="row" style={{ gap: 6 }}>
          <Link href="/timetable?edit=1" className="btn sm ghost">Edit</Link>
          <Link href="/timetable" className="btn sm">Full week <Icon name="arrow" size={14} /></Link>
        </span>
      </header>
      {!tt ? (
        <div className="empty">No timetable set up yet. <Link href="/timetable">Choose your section's timetable</Link>.</div>
      ) : !rows.length ? (
        <div className="empty">No classes scheduled today.</div>
      ) : (
        <ol className={styles.periods}>
          {rows.map((p, i) => {
            const live = cur === p;
            const past = toMin(p.end) <= m;
            return (
              <li key={i} className={`${styles.period} ${live ? styles.live : ""} ${past ? styles.past : ""} ${p.subject === "LUNCH" ? styles.break : ""}`}>
                <span className={styles.time}>{fmtTime(p.start)}<br /><span className="muted">{fmtTime(p.end)}</span></span>
                <span className={styles.bar} style={{ background: p.subject === "LUNCH" ? "transparent" : `var(--${SUBJECT_COLORS[p.subject] || "muted"})` }} />
                <span className={styles.what}>
                  <b>{p.subject === "LUNCH" ? "Lunch break" : p.subject}</b>
                  {p.subject !== "LUNCH" && <span className="small muted">{[p.faculty, p.room].filter(Boolean).join(" · ") || " "}</span>}
                </span>
                {live && <span className="pill rose">In progress</span>}
                {!live && next === p && <span className="pill sky">Next · {toMin(p.start) - m} min</span>}
              </li>
            );
          })}
        </ol>
      )}
      {cur && (
        <div className={styles.flag}>
          <span className="small">Lost in <b>{cur.subject}</b> right now?</span>
          <span className="row" style={{ gap: 6 }}>
            <Link href="/live" className="btn sm primary">Join live chat</Link>
            <button className="btn sm" onClick={flag}>Flag confusion</button>
          </span>
          {msg && <span className="tiny muted" style={{ width: "100%" }}>{msg}</span>}
        </div>
      )}
    </section>
  );
}

function Resources({ user, notes, open }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [recent, setRecent] = useState([]);
  useEffect(() => {
    setRecent(recentFiles());
  }, []);
  const courses = coursesFor(user);
  const tags = courses.length ? [...new Set(courses.map((c) => (c.short === "BRIDGE COURSE" ? null : c.short)).filter(Boolean))] : ["DSA", "OS", "MATHS"];
  // Quantum Computing Essentials isn't in the CSE-CY syllabus book we parsed, but CSE/CD students take it
  if (user.sem === 3 && !/CY/.test(user.branch || "") && !tags.includes("QCE")) tags.splice(tags.length - 1, 0, "QCE");
  const classroom = (notes || []).slice(0, 5);
  return (
    <section className="card">
      <header className={styles.cardHead}>
        <div>
          <h2>Study resources</h2>
          <p className="small muted">Notes, question papers and lab programs for Semester {user.sem}</p>
        </div>
        <Link href="/notes" className="btn sm">Library <Icon name="arrow" size={14} /></Link>
      </header>
      <form
        className={styles.search}
        onSubmit={(e) => {
          e.preventDefault();
          router.push(`/notes?q=${encodeURIComponent(q)}`);
        }}
      >
        <Icon name="search" />
        <input placeholder="Search notes, PYQs, lab programs…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn sm primary">Search</button>
      </form>
      <div className={styles.courseGrid}>
        {tags.map((t) => {
          const c = courses.find((x) => x.short === t);
          return (
            <div key={t} className={styles.course}>
              <div className="row between" style={{ flexWrap: "nowrap" }}>
                <b>{t}</b>
                <span className={styles.dot} style={{ background: `var(--${SUBJECT_COLORS[t] || "muted"})` }} />
              </div>
              <span className="tiny muted" style={{ minHeight: 30 }}>{c ? `${c.code} · ${c.title}` : t === "QCE" ? "CS236AT · Quantum Computing Essentials" : "Course resources"}</span>
              <div className={styles.courseLinks}>
                <Link href={`/notes?tab=browse&sem=${user.sem}&course=${t}`}>Units</Link>
                <Link href={`/notes?tab=browse&sem=${user.sem}&course=${t}&section=Question%20Papers`}>PYQs</Link>
                <Link href={`/notes?tab=browse&sem=${user.sem}&course=${t}&section=Lab%20%26%20Code`}>Labs</Link>
              </div>
            </div>
          );
        })}
      </div>
      {recent.length > 0 && (
        <>
          <div className="divider" />
          <h3 style={{ margin: 0 }}>Continue reading</h3>
          <ul className={styles.plainList}>
            {recent.slice(0, 4).map((f) => (
              <li key={f.url}><a href={f.url} onClick={(e) => { e.preventDefault(); open(f); }}><Icon name="file" size={15} /> {f.title}</a></li>
            ))}
          </ul>
        </>
      )}
      <div className="divider" />
      <div className="row between">
        <h3 style={{ margin: 0 }}>From Google Classroom</h3>
        <Link className="small" href="/notes?tab=mine">{classroom.length ? "All materials" : "Connect Classroom"}</Link>
      </div>
      {classroom.length ? (
        <ul className={styles.plainList}>
          {classroom.map((n) => (
            <li key={n.id}>
              <a href={n.url} onClick={(e) => { e.preventDefault(); open({ title: n.title, url: n.url, kind: n.kind, courseLabel: n.course, source: "classroom" }); }}><Icon name="file" size={15} /> {n.title}</a>
              <span className="tiny muted">{n.course}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="small muted" style={{ margin: "6px 0 0" }}>Sync your Classroom courses to see the latest materials here.</p>
      )}
    </section>
  );
}

export default function Dashboard() {
  const { user } = useUser();
  const [d, setD] = useState({});
  const [file, setFile] = useState(null);
  const load = () =>
    Promise.all([
      api("timetable").catch(() => ({})),
      api("events").catch(() => ({})),
      api("revision").catch(() => ({})),
      api("announcements").catch(() => ({})),
      api("doubts?scope=class").catch(() => ({})),
      api("notes").catch(() => ({})),
    ]).then(([tt, ev, rv, an, db, nt]) => setD({ tt: tt.timetable, ev, rv: rv.topics || [], an: an.announcements || [], doubts: db.doubts || [], notes: nt.notes || [] }));
  useEffect(() => {
    load();
  }, []);

  const plan = useMemo(() => (user && d.ev ? buildPlan({ user, events: d.ev.events || [], revision: d.rv }) : null), [user, d.ev, d.rv]);
  const today = iso(new Date());
  const upcoming = [
    ...(d.ev?.events || []).filter((e) => (e.end || e.start) >= today),
    ...(d.ev?.holidays || []).filter((h) => h.date >= today).map((h) => ({ ...h, kind: "holiday", start: h.date })),
  ].sort((a, b) => a.start.localeCompare(b.start)).slice(0, 6);
  const due = d.rv?.filter((r) => r.next_due && r.next_due <= today && r.confidence < 5) || [];
  const tasks = [...(plan?.days?.[0]?.tasks || []), ...due.map((r) => ({ course: r.course, title: r.topic, type: "review" }))].slice(0, 4);

  if (!user) return null;
  const hour = new Date().getHours();
  return (
    <div>
      <div className="page-head">
        <div>
          <h1 style={{ fontSize: "1.9rem" }}>{hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"}, {user.name.split(" ")[0]}</h1>
          <p className="small">{user.branch} · Semester {user.sem} · Section {user.section}{user.usn ? ` · ${user.usn}` : ""}</p>
        </div>
        <Link href="/assistant" className="btn primary"><Icon name="spark" size={16} /> Study Assistant</Link>
      </div>

      {d.ev?.presetAvailable && (
        <div className={`card flat ${styles.banner}`}>
          <Icon name="calendar" />
          <span className="small" style={{ flex: 1 }}><b>Academic calendar not loaded.</b> {d.ev.presetTitle} is available. Import it to get exam countdowns and a revision plan.</span>
          <button className="btn sm primary" onClick={async () => { await api("events", { method: "POST", body: { preset: true } }); load(); }}>Import</button>
        </div>
      )}

      <div className={styles.top}>
        <Resources user={user} notes={d.notes} open={setFile} />
        <TodaySchedule tt={d.tt} />
      </div>

      <div className="grid g3" style={{ marginTop: 18 }}>
        <section className="card">
          <header className={styles.cardHead}><h3>Next exam</h3><Link className="small" href="/revise">Plan</Link></header>
          {plan?.exam ? (
            <>
              <div className="row" style={{ alignItems: "baseline", gap: 8 }}><span className="stat">{plan.daysLeft}</span><span className="small muted">days left</span></div>
              <p className="small" style={{ margin: "6px 0 10px" }}>{plan.exam.title}<br /><span className="muted">{fmtDate(plan.exam.start, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span></p>
              {tasks.length > 0 && (
                <>
                  <div className="tiny muted" style={{ textTransform: "uppercase", letterSpacing: ".08em", fontWeight: 700 }}>Today's revision</div>
                  <ul className={styles.plainList}>
                    {tasks.map((t, i) => <li key={i}><span className="small"><b>{t.course}</b> · {t.title.length > 60 ? t.title.slice(0, 60) + "…" : t.title}</span></li>)}
                  </ul>
                </>
              )}
            </>
          ) : <p className="small muted">No upcoming exams in your calendar.</p>}
        </section>

        <section className="card">
          <header className={styles.cardHead}><h3>Upcoming dates</h3><span className="row small" style={{ gap: 10 }}><Link href="/calendar">Edit</Link><Link href="/calendar">Calendar</Link></span></header>
          {upcoming.length ? (
            <ul className={styles.plainList}>
              {upcoming.map((e, i) => (
                <li key={i} className="row between" style={{ flexWrap: "nowrap" }}>
                  <span className="small" style={{ minWidth: 0 }}><span className={`pill ${KIND_PILL[e.kind] || ""}`}>{e.kind}</span> {e.title}</span>
                  <span className="tiny mono muted" style={{ whiteSpace: "nowrap" }}>{fmtDate(e.start)} · {daysBetween(new Date(), parseISO(e.start))}d</span>
                </li>
              ))}
            </ul>
          ) : <p className="small muted">Nothing upcoming.</p>}
        </section>

        <section className="card">
          <header className={styles.cardHead}><h3>Announcements</h3></header>
          {d.an?.length ? (
            <ul className={styles.plainList}>
              {d.an.slice(0, 3).map((a) => (
                <li key={a.id} style={{ display: "grid", gap: 2 }}>
                  <b className="small">{a.title}</b>
                  {a.body && <span className="small muted">{a.body}</span>}
                  {a.url && <a className="small" href={a.url} target="_blank" rel="noreferrer">Open link</a>}
                  <span className="tiny muted">{a.author} · {timeAgo(a.created_at)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="small muted">No announcements from your teachers.</p>}
          <div className="divider" />
          <header className={styles.cardHead}><h3>Open class doubts</h3><Link className="small" href="/doubts">View</Link></header>
          {(d.doubts || []).filter((x) => x.status === "open").length ? (
            <ul className={styles.plainList}>
              {d.doubts.filter((x) => x.status === "open").slice(0, 3).map((x) => <li key={x.id} className="small"><span className="pill">{x.subject || "General"}</span> {x.title}</li>)}
            </ul>
          ) : <p className="small muted">No open doubts in your class.</p>}
        </section>
      </div>
      <FileViewer file={file} onClose={() => setFile(null)} />
    </div>
  );
}
