"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, useUser, BRANCHES } from "../../lib/client";

export default function Onboarding() {
  const { user, refresh, loading } = useUser();
  const router = useRouter();
  const [f, setF] = useState(null);
  const [sections, setSections] = useState([]);
  const [newSec, setNewSec] = useState("");
  const [resetTT, setResetTT] = useState(true);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    setF({
      name: user.name || "",
      usn: user.usn || "",
      age: user.age || "",
      branch: user.branch || "CSE",
      sem: user.sem || 3,
      section: user.section || "",
      department: user.department || "Computer Science & Engineering",
      subjects: (user.subjects || []).join(", "),
      teaches: user.teaches?.length ? user.teaches : [{ branch: "CSE", sem: 3, section: "A" }],
    });
  }, [user, loading, router]);

  useEffect(() => {
    if (!f?.branch || !f?.sem || user?.role === "teacher") return;
    api(`sections?branch=${encodeURIComponent(f.branch)}&sem=${f.sem}`).then((d) => setSections(d.sections.map((s) => s.name))).catch(() => {});
  }, [f?.branch, f?.sem, user?.role]);

  if (!f) return <div className="main muted">Loading…</div>;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const teacher = user.role === "teacher";
  const changedClass = user.onboarded && !teacher && (Number(f.sem) !== user.sem || f.branch !== user.branch || (f.section && f.section !== "__new" && f.section !== user.section) || (f.section === "__new" && newSec));

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const section = (f.section === "__new" ? newSec : f.section).trim().toUpperCase();
      await api("me", {
        method: "PATCH",
        body: {
          ...f,
          section: teacher ? null : section,
          subjects: f.subjects.split(",").map((s) => s.trim()).filter(Boolean),
          teaches: teacher ? f.teaches.filter((t) => t.branch && t.sem) : [],
          resetTimetable: changedClass && resetTT,
        },
      });
      const u = await refresh();
      router.replace(u.role === "teacher" ? "/teacher" : "/dashboard");
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: "40px 16px" }}>
      <span className="kicker">{user.onboarded ? "Your profile" : "Step 1 of 1"}</span>
      <h1>{teacher ? "Tell us what you teach" : "Set up your semester"}</h1>
      <p className="muted">
        {teacher
          ? "We use this to show you doubts, live confusion and feedback from the classes you teach. Students always stay anonymous to you."
          : "We use this to load your timetable, academic calendar, syllabus and section chat. If your section doesn't exist yet, we create it."}
      </p>
      <form onSubmit={save} className="card" style={{ display: "grid", gap: 14, marginTop: 18 }}>
        <div className="grid g2">
          <label className="field">Full name<input required value={f.name} onChange={set("name")} /></label>
          {teacher ? (
            <label className="field">Department<input value={f.department} onChange={set("department")} /></label>
          ) : (
            <label className="field">USN <span className="hint">e.g. 1RV24CS001</span><input value={f.usn} onChange={set("usn")} placeholder="1RV24CS…" /></label>
          )}
        </div>

        {!teacher && (
          <>
            <div className="grid g3">
              <label className="field">Age<input type="number" min={15} max={40} value={f.age} onChange={set("age")} /></label>
              <label className="field">
                Branch
                <select value={BRANCHES.includes(f.branch) ? f.branch : "__other"} onChange={(e) => setF({ ...f, branch: e.target.value === "__other" ? "" : e.target.value, section: "" })}>
                  {BRANCHES.map((b) => <option key={b}>{b}</option>)}
                  <option value="__other">Other…</option>
                </select>
              </label>
              <label className="field">
                Current semester
                <select value={f.sem} onChange={(e) => setF({ ...f, sem: Number(e.target.value), section: "" })}>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Semester {s}</option>)}
                </select>
              </label>
            </div>
            {!BRANCHES.includes(f.branch) && (
              <label className="field">Your branch code<input required value={f.branch} onChange={(e) => setF({ ...f, branch: e.target.value.toUpperCase() })} placeholder="e.g. AIML" /></label>
            )}
            <div>
              <div className="field" style={{ marginBottom: 6 }}>Section</div>
              <div className="row">
                {sections.map((s) => (
                  <button type="button" key={s} className={`btn sm ${f.section === s ? "primary" : ""}`} onClick={() => setF({ ...f, section: s })}>{s}</button>
                ))}
                <button type="button" className={`btn sm ${f.section === "__new" ? "primary" : ""}`} onClick={() => setF({ ...f, section: "__new" })}>+ Other</button>
              </div>
              {f.section === "__new" && (
                <input style={{ marginTop: 8 }} required maxLength={8} placeholder="Section name, e.g. G or CY" value={newSec} onChange={(e) => setNewSec(e.target.value)} />
              )}
              <p className="tiny muted" style={{ marginTop: 6 }}>Sections A–F exist for every branch and semester. A new name creates that section and its chat group.</p>
            </div>
            <label className="field">Electives / basket course <span className="hint">optional, comma-separated</span><input value={f.subjects} onChange={set("subjects")} placeholder="Environment & Sustainability" /></label>
          </>
        )}

        {teacher && (
          <>
            <label className="field">Subjects you teach <span className="hint">comma-separated, e.g. OS, DSA</span><input value={f.subjects} onChange={set("subjects")} /></label>
            <div className="stack">
              <div className="field">Classes you teach</div>
              {f.teaches.map((t, i) => (
                <div key={i} className="row">
                  <select style={{ flex: 2 }} value={t.branch} onChange={(e) => { const x = [...f.teaches]; x[i] = { ...t, branch: e.target.value }; setF({ ...f, teaches: x }); }}>
                    {BRANCHES.map((b) => <option key={b}>{b}</option>)}
                  </select>
                  <select style={{ flex: 1 }} value={t.sem} onChange={(e) => { const x = [...f.teaches]; x[i] = { ...t, sem: Number(e.target.value) }; setF({ ...f, teaches: x }); }}>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Sem {s}</option>)}
                  </select>
                  <input style={{ flex: 1 }} value={t.section} placeholder="A or ALL" onChange={(e) => { const x = [...f.teaches]; x[i] = { ...t, section: e.target.value.toUpperCase() }; setF({ ...f, teaches: x }); }} />
                  <button type="button" className="btn sm" onClick={() => setF({ ...f, teaches: f.teaches.filter((_, j) => j !== i) })}>✕</button>
                </div>
              ))}
              <button type="button" className="btn sm" style={{ justifySelf: "start" }} onClick={() => setF({ ...f, teaches: [...f.teaches, { branch: "CSE", sem: 3, section: "A" }] })}>+ Add class</button>
            </div>
          </>
        )}
        {changedClass && (
          <div className="card flat tint-sky" style={{ display: "grid", gap: 6 }}>
            <b className="small">You're changing your class</b>
            <label className="check small"><input type="checkbox" checked={resetTT} onChange={(e) => setResetTT(e.target.checked)} /> Replace my timetable with the new section's official timetable (where available)</label>
            {Number(f.sem) !== user.sem && <span className="tiny muted">Your old semester's imported academic calendar will be removed so you can import the new one.</span>}
          </div>
        )}
        {err && <div className="error">{err}</div>}
        <button className="btn primary" disabled={busy}>{busy ? <span className="spin" /> : "Save and continue →"}</button>
      </form>
    </div>
  );
}
