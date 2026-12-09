// Revision planner: turns the academic calendar + syllabus + the student's confidence ratings into
// a day-by-day plan up to the next exam, with spaced-repetition review of weak topics.
import syllabus from "../data/syllabus.json";
import { iso, parseISO, daysBetween } from "./client";

export const EXAM_SCOPE = {
  CIE1: { label: "CIE-I", units: ["I", "II"] },
  CIE2: { label: "CIE-II", units: ["III", "IV"] },
  IMPROVEMENT: { label: "Improvement test", units: ["I", "II", "III", "IV"] },
  SEE: { label: "SEE (Theory)", units: ["I", "II", "III", "IV", "V"] },
  SEE_LAB: { label: "SEE (Practicals)", units: [] },
};

export function coursesFor(user) {
  if (!user?.sem) return [];
  const branch = (user.branch || "").toUpperCase();
  const picks = (user.subjects || []).join(" ").toLowerCase();
  return syllabus.filter((c) => {
    if (c.sem !== user.sem) return false;
    if (c.code === "CY236AT") return branch.includes("CY");
    if (["CV232TA", "ME232TB", "BT232TD"].includes(c.code)) {
      if (!picks) return c.code === "CV232TA";
      return picks.includes(c.title.toLowerCase().split(" ")[0]) || picks.includes(c.code.toLowerCase());
    }
    if (c.code.startsWith("CY248") || c.code.startsWith("CS248") || c.code.includes("355")) return picks.includes(c.code.toLowerCase());
    return true;
  });
}

// split a unit into study-sized chunks of 2–4 related topics
export function unitChunks(course, unit) {
  const parts = unit.core
    .split(/(?<=[.;])\s+(?=[A-Z])|:\s*(?=[A-Z])/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length > 6);
  const chunks = [];
  let buf = "";
  for (const p of parts) {
    if ((buf + " " + p).length > 170 && buf) {
      chunks.push(buf.trim());
      buf = p;
    } else buf += " " + p;
  }
  if (buf.trim()) chunks.push(buf.trim());
  return chunks.map((text, i) => ({
    key: `${course.code}:${unit.unit}:${i}`,
    course: course.short,
    code: course.code,
    unit: unit.unit,
    title: text.replace(/[.;,]\s*$/, "").slice(0, 160),
  }));
}

export function nextExam(events, today = new Date()) {
  const t = iso(today);
  return events
    .filter((e) => e.kind === "exam" && (e.end || e.start) >= t && e.exam !== "SEE_LAB")
    .sort((a, b) => a.start.localeCompare(b.start))[0] || null;
}

export function buildPlan({ user, events, revision = [], examOverride, unitsOverride, today = new Date() }) {
  const exam = examOverride || nextExam(events, today);
  if (!exam) return { exam: null, days: [], topics: [] };
  const scope = unitsOverride || EXAM_SCOPE[exam.exam]?.units || ["I", "II", "III", "IV", "V"];
  const conf = Object.fromEntries(revision.map((r) => [r.topic_key, r]));
  const courses = coursesFor(user);
  const topics = courses.flatMap((c) => c.units.filter((u) => scope.includes(u.unit)).flatMap((u) => unitChunks(c, u)));
  const daysLeft = Math.max(0, daysBetween(today, parseISO(exam.start)));
  const days = [];
  const studyDays = Math.max(1, daysLeft - 2); // last two days: full revision + PYQs
  // weakest first, interleaved across courses
  const byCourse = {};
  for (const t of topics) {
    const c = conf[t.key]?.confidence ?? 0;
    if (c >= 5) continue;
    (byCourse[t.course] ||= []).push({ ...t, confidence: c });
  }
  Object.values(byCourse).forEach((l) => l.sort((a, b) => a.confidence - b.confidence));
  const queue = [];
  const lists = Object.values(byCourse);
  for (let i = 0; lists.some((l) => l[i]); i++) for (const l of lists) if (l[i]) queue.push(l[i]);
  // never more than 8 topics a day; when time is short the weakest topics win and the rest are skipped
  const perDay = Math.min(8, Math.max(1, Math.ceil(queue.length / studyDays)));
  for (let d = 0; d < Math.max(daysLeft, 1); d++) {
    const date = iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() + d));
    const tasks = [];
    if (d < studyDays) {
      for (const t of queue.splice(0, perDay)) tasks.push({ ...t, type: t.confidence >= 3 ? "review" : "learn" });
      // spaced repetition reviews due that day
      for (const r of revision) if (r.next_due === date && r.confidence < 5) tasks.push({ key: r.topic_key, course: r.course, unit: r.unit, title: r.topic, type: "review", confidence: r.confidence });
    } else if (d === daysLeft - 2) {
      courses.forEach((c) => tasks.push({ key: `pyq:${c.code}`, course: c.short, title: `Solve one previous-year ${EXAM_SCOPE[exam.exam]?.label || "exam"} paper under time`, type: "pyq" }));
    } else {
      courses.forEach((c) => tasks.push({ key: `rev:${c.code}`, course: c.short, title: "Formula sheet + weak topics only. Sleep by 11 PM.", type: "final" }));
    }
    days.push({ date, tasks });
  }
  return { exam, daysLeft, scope, topics: topics.map((t) => ({ ...t, confidence: conf[t.key]?.confidence ?? 0, next_due: conf[t.key]?.next_due })), days, courses };
}
