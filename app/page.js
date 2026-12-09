"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useUser } from "../lib/client";
import styles from "./landing.module.css";

// rotating pain points in the headline
const STRUGGLES = ["find the right notes", "revise before CIE", "keep up in class", "ask doubts in class", "plan for SEE"];

const FEATURES = [
  ["🤖", "Study assistant, no API", "Solves K-maps, scheduling, page replacement, matrices and more right in your browser. Optional on-device AI model for open questions."],
  ["📚", "9,100+ notes, unit-wise", "Notes, question papers and lab programs for semesters 1–8, organised unit by unit and readable right in the site. Google Classroom materials too."],
  ["🙋", "Anonymous doubts", "Ask without fear of judgement. Peers and teachers answer, and the best answers get upvoted."],
  ["🕘", "Timetable that knows 'now'", "Presets for every 3rd-sem CSE section. See your current and next class at a glance."],
  ["📅", "Academic calendar sync", "Upload the official calendar PDF or photo and the dates land on your calendar. Holidays are included."],
  ["🎯", "Revision planner", "Plans each day around CIE-I, CIE-II and SEE, with spaced repetition for your weak topics."],
  ["⭐", "Lecture feedback", "Quick, anonymous ratings after each lecture. Teachers see where the class is confused."],
  ["💬", "Section chat", "A group for every section (A–F and more), created automatically, plus your own study groups."],
];

export default function Landing() {
  const { user, loading } = useUser();
  const router = useRouter();
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % STRUGGLES.length), 2600);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!loading && user) router.replace(user.role === "teacher" ? "/teacher" : "/dashboard");
  }, [user, loading, router]);

  return (
    <div className={styles.wrap}>
      <header className={styles.nav}>
        <div className="row">
          <span className="brand-mark" style={{ width: 38, height: 38, border: "2px solid var(--line)", borderRadius: 12, display: "grid", placeItems: "center", background: "var(--sun)", boxShadow: "var(--shadow-sm)" }}>✦</span>
          <b style={{ fontFamily: "var(--font-display)", fontSize: "1.15rem" }}>Smart Student Hub</b>
        </div>
        <div className="row">
          <Link className="btn ghost" href="/login">Log in</Link>
          <Link className="btn primary" href="/register">Get started</Link>
        </div>
      </header>

      <section className={styles.hero}>
        <div>
          <span className="kicker">Built for RVCE · Design Thinking Lab</span>
          <h1 className={styles.h1}>
            Struggling to
            <br />
            <span key={i} className={styles.hl} aria-live="polite">{STRUGGLES[i]}</span>?
          </h1>
          <p className={styles.lead}>
            Everything an RVCE student needs in one place: unit-wise notes and question papers, your timetable, exam dates,
            a revision plan that works back from CIE and SEE, and a place to ask doubts without putting your hand up.
          </p>
          <div className="row" style={{ marginTop: 18 }}>
            <Link className="btn primary" href="/register">I'm a student →</Link>
            <Link className="btn" href="/register?role=teacher">I'm a teacher</Link>
          </div>
        </div>
        <div className={styles.board}>
          <div className={`${styles.sticky} ${styles.s1}`}>
            <b>Now · 10:00</b>
            <span>DSA — Linked lists</span>
            <button className="btn sm danger">😵 I'm lost</button>
          </div>
          <div className={`${styles.sticky} ${styles.s2}`}>
            <b>CIE-II in 6 days</b>
            <span>Today: Paging + 2 PYQs</span>
            <div className="bar" style={{ marginTop: 6 }}><i style={{ width: "62%" }} /></div>
          </div>
          <div className={`${styles.sticky} ${styles.s3}`}>
            <b>🤖 minimize Σm(0,2,5,7,8,10,13,15)</b>
            <span className="mono">F = BD + B′D′</span>
          </div>
          <div className={`${styles.sticky} ${styles.s4}`}>
            <b>Anonymous · OS</b>
            <span>Why does LRU not suffer Belady's anomaly?</span>
            <span className="pill mint">✔ Answered by faculty</span>
          </div>
        </div>
      </section>

      <section className={styles.features}>
        {FEATURES.map(([ico, t, d]) => (
          <div key={t} className="card">
            <div style={{ fontSize: 28 }}>{ico}</div>
            <h3 style={{ marginTop: 8 }}>{t}</h3>
            <p className="muted small" style={{ margin: 0 }}>{d}</p>
          </div>
        ))}
      </section>
      <footer className={styles.foot}>
        Made by students, for students. Resources come from public senior repositories on GitHub. Credit to their authors.
      </footer>
    </div>
  );
}
