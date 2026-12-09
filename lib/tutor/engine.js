// The offline brain of the Study Assistant: intent routing + solvers + retrieval over
// concept notes, the syllabus, exam rules, senior advice, the student's own timetable and calendar,
// the RVCE resource index and (live) r/rvce. No paid/LLM API is called.
import { CONCEPTS } from "./concepts";
import { trySolve } from "./solvers";
import syllabus from "../../data/syllabus.json";
import { YOUTUBE, WEBSITES, EXAM_PATTERN, SENIOR_ADVICE } from "../../data/curated";

const STOP = new Set("a an the is are was were be to of in on for and or what why how when which who explain define describe difference between give me tell about with do does can i you my it this that please short note notes write".split(" "));
const tok = (s) => s.toLowerCase().replace(/[^a-z0-9+#' ]/g, " ").split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w));

export const SUBJECT_WORDS = {
  DSA: /\b(dsa|data structures?|linked ?lists?|stacks?|queues?|trees?|bst|heaps?|hash(ing)?|graphs?|tries?|avl|sorting)\b/i,
  ADLD: /\b(adld|digital|logic|k-?map|flip ?flop|counter|mux|multiplexer|decoder|adder|booth|cache|pipelin|computer organi[sz]ation|coa?)\b/i,
  OS: /\b(os|operating systems?|process(es)?|threads?|scheduling|deadlocks?|semaphores?|paging|page faults?|virtual memory|disk|file systems?|mutex|banker'?s?)\b/i,
  MATHS: /\b(maths?|linear algebra|vector space|eigen|matrix|matrices|rank|gram|svd|probability|random variable|distribution|binomial|poisson|lapt)\b/i,
  QCE: /\b(quantum|qubit|hadamard|entangle|superposition)\b/i,
  FOC: /\b(crypto|cryptography|rsa|modular|gcd|cipher|diffie)\b/i,
};
export function detectSubject(text) {
  for (const [k, re] of Object.entries(SUBJECT_WORDS)) if (re.test(text)) return k;
  return null;
}

// ---------- retrieval index ----------
const DOCS = [
  ...CONCEPTS.map(([subject, title, kw, body]) => ({ kind: "concept", subject, title, body, text: `${title} ${kw} ${title} ${kw}` })),
  ...syllabus.flatMap((c) =>
    c.units.map((u) => ({
      kind: "syllabus",
      subject: c.short,
      title: `${c.code} ${c.title} — Unit ${u.unit}`,
      body: u.core + (u.extended ? `\n\n*Self-learning:* ${u.extended}` : ""),
      text: `${c.title} ${c.short} unit ${u.unit} ${u.core}`,
      course: c,
      unit: u.unit,
    }))
  ),
  ...SENIOR_ADVICE.map((a) => ({ kind: "advice", subject: a.topic, title: `Senior advice — ${a.topic}`, body: a.text, text: `${a.topic} ${a.text}` })),
];
const DF = new Map();
const DOC_TOKS = DOCS.map((d) => {
  const t = tok(d.text);
  new Set(t).forEach((w) => DF.set(w, (DF.get(w) || 0) + 1));
  return t;
});
const AVG = DOC_TOKS.reduce((s, t) => s + t.length, 0) / DOC_TOKS.length;
export function search(query, { kinds, subject, k = 4 } = {}) {
  const q = tok(query);
  if (!q.length) return [];
  const N = DOCS.length;
  const scored = DOCS.map((d, i) => {
    if (kinds && !kinds.includes(d.kind)) return [0, d];
    const t = DOC_TOKS[i];
    let s = 0;
    for (const w of q) {
      const tf = t.filter((x) => x === w || (w.length > 4 && x.startsWith(w.slice(0, -1)))).length;
      if (!tf) continue;
      const idf = Math.log(1 + (N - (DF.get(w) || 0) + 0.5) / ((DF.get(w) || 0) + 0.5));
      s += (idf * tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * (t.length / AVG)));
    }
    if (subject && d.subject === subject) s *= 1.3;
    if (d.kind === "concept") s *= 1.15;
    return [s, d];
  });
  return scored.filter(([s]) => s > 1.2).sort((a, b) => b[0] - a[0]).slice(0, k).map(([s, d]) => ({ ...d, score: s }));
}

// ---------- helpers for schedule / calendar ----------
const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const fmtT = (t) => {
  const h = Number(t.slice(0, 2));
  return `${((h + 11) % 12) + 1}:${t.slice(3, 5)} ${h >= 12 ? "PM" : "AM"}`;
};
const isoD = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dateOf = (s) => new Date(`${s}T00:00:00`);
const daysTo = (s) => Math.round((dateOf(s) - dateOf(isoD(new Date()))) / 864e5);

function scheduleAnswer(text, tt) {
  if (!tt?.days) return "You haven't set up a timetable yet. Open **Timetable** and pick your section's preset (3rd-sem CSE sections A–F, CY and CD are built in) or add your own periods.";
  const now = new Date();
  let day = now.getDay();
  let label = "Today";
  if (/tomorrow/i.test(text)) {
    day = (day + 1) % 7;
    label = "Tomorrow";
  }
  const named = text.match(/\b(mon|tue|wed|thu|fri|sat)[a-z]*\b/i);
  if (named) {
    day = DAYS.indexOf(named[1].toUpperCase());
    label = named[0][0].toUpperCase() + named[0].slice(1);
  }
  const list = (tt.days[DAYS[day]] || []).filter((p) => p.subject !== "LUNCH");
  if (!list.length) return `${label} (${DAYS[day]}) has no classes on your timetable. 🎉 Good day for a revision block.`;
  if (/next|now|current|right now/i.test(text) && label === "Today") {
    const m = now.getHours() * 60 + now.getMinutes();
    const cur = list.find((p) => toMin(p.start) <= m && m < toMin(p.end));
    const nxt = list.find((p) => toMin(p.start) > m);
    let s = cur ? `**Right now:** ${cur.subject} (${fmtT(cur.start)}–${fmtT(cur.end)})${cur.room ? ` · ${cur.room}` : ""}\n\n` : "No class is running right now.\n\n";
    s += nxt ? `**Next:** ${nxt.subject} at ${fmtT(nxt.start)}${nxt.faculty ? ` with ${nxt.faculty}` : ""} — in ${toMin(nxt.start) - m} min.` : "That's the last class for today. ✅";
    return s;
  }
  return `**${label}'s classes (${DAYS[day]})**\n\n` + list.map((p) => `- ${fmtT(p.start)}–${fmtT(p.end)} · **${p.subject}**${p.faculty ? ` · ${p.faculty}` : ""}`).join("\n");
}

function calendarAnswer(text, events = [], holidays = []) {
  const today = isoD(new Date());
  const up = events.filter((e) => (e.end || e.start) >= today).sort((a, b) => a.start.localeCompare(b.start));
  if (/holiday|leave|off/i.test(text)) {
    const h = holidays.filter((x) => x.date >= today).slice(0, 6);
    return h.length ? `**Upcoming holidays**\n\n${h.map((x) => `- ${x.date} · ${x.title}${x.type === "restricted" ? " (restricted)" : ""} — in ${daysTo(x.date)} days`).join("\n")}\n\nAlways confirm with the college circular.` : "No more holidays in the loaded list.";
  }
  let filt = up;
  if (/cie\s*-?\s*(1|i)\b|test\s*-?\s*(1|i)\b/i.test(text)) filt = up.filter((e) => e.exam === "CIE1");
  else if (/cie\s*-?\s*(2|ii)\b|test\s*-?\s*(2|ii)\b/i.test(text)) filt = up.filter((e) => e.exam === "CIE2");
  else if (/improvement/i.test(text)) filt = up.filter((e) => e.exam === "IMPROVEMENT");
  else if (/\bsee\b|semester end|final exam|practical/i.test(text)) filt = up.filter((e) => /^SEE/.test(e.exam || ""));
  else if (/exam|test|cie|quiz/i.test(text)) filt = up.filter((e) => e.kind === "exam");
  else if (/deadline|last date|registration|withdraw/i.test(text)) filt = up.filter((e) => e.kind === "deadline");
  if (!events.length) return "Your calendar is empty. Open **Academic Calendar** and import the official calendar (upload the PDF or photo, or use the built-in 3rd-sem 2026-27 preset).";
  if (!filt.length) return "Nothing matching that is coming up in your calendar.";
  return filt.slice(0, 6).map((e) => `- **${e.title}** — ${e.start}${e.end && e.end !== e.start ? ` → ${e.end}` : ""} (${daysTo(e.start) >= 0 ? `in ${daysTo(e.start)} days` : "ongoing"})`).join("\n");
}

function examPatternAnswer() {
  return `**CIE (100 marks)**\n\n${EXAM_PATTERN.cie.map((c) => `- **${c.part} — ${c.marks}:** ${c.detail}`).join("\n")}\n\n**SEE (100 marks, 3 hours)**\n\n${EXAM_PATTERN.see.map((c) => `- **${c.part} — ${c.marks}:** ${c.detail}`).join("\n")}\n\n*Source: RVCE 2025-scheme syllabus book (CIE/SEE rubrics). Integrated theory+lab courses add a separate 50-mark lab CIE/SEE.*`;
}

function videosFor(subject) {
  const v = YOUTUBE.filter((y) => !subject || y.tags.includes(subject));
  const w = WEBSITES.filter((x) => !subject || x.tags.includes(subject) || x.tags.includes("ALL"));
  return `**YouTube${subject ? ` for ${subject}` : ""}**\n\n${v.map((y) => `- [${y.name}](${y.url}) — ${y.why}`).join("\n")}${w.length ? `\n\n**Websites**\n\n${w.map((x) => `- [${x.name}](${x.url})`).join("\n")}` : ""}`;
}

function syllabusAnswer(text, subject) {
  const c = syllabus.find((x) => x.short === subject) || syllabus.find((x) => text.toLowerCase().includes(x.title.toLowerCase().split(" ")[0]));
  if (!c) return null;
  const u = text.match(/unit\s*-?\s*(\d|i{1,3}|iv|v)\b/i);
  const roman = { 1: "I", 2: "II", 3: "III", 4: "IV", 5: "V" };
  const want = u ? (roman[u[1]] || u[1].toUpperCase()) : null;
  const units = c.units.filter((x) => !want || x.unit === want);
  return `**${c.code} — ${c.title}**\n\n${units.map((x) => `**Unit ${x.unit}:** ${x.core}`).join("\n\n")}`;
}

const WELLBEING = /\b(stress|stressed|anxious|anxiety|depress|sad|overwhelm|burn ?out|scared|panic|can'?t focus|give up|hopeless|lonely|fail(ed|ing)?)\b/i;

export const SUGGESTIONS = [
  "What's my next class?",
  "When is CIE-II?",
  "How is CIE calculated?",
  "Explain Belady's anomaly",
  "Minimize F(A,B,C,D) = Σm(0,2,5,7,8,10,13,15)",
  "SRTF arrival 0 1 2 3 burst 8 4 9 5",
  "Eigen values of [[2,0,0],[0,3,4],[0,4,9]]",
  "Notes for operating systems",
  "Best YouTube channels for ADLD",
  "Syllabus of OS unit 3",
];

/**
 * @param {string} text user message
 * @param {object} ctx { user, timetable, events, holidays, fetchJSON }
 * @returns {Promise<{text:string, kind:string, context:string, related?:object[]}>}
 */
export async function answer(text, ctx = {}) {
  const t = text.trim();
  const subject = detectSubject(t);
  const name = ctx.user?.name?.split(" ")[0] || "there";

  if (/^(hi|hello|hey|yo|hola|namaste|good (morning|evening|afternoon))\b/i.test(t) && t.length < 30)
    return { kind: "chat", text: `Hey ${name}! 👋 I'm your offline study assistant. I can **solve** numericals step by step (K-maps, scheduling, paging, Banker's, matrices, probability, number theory…), **explain** syllabus topics, find **notes and PYQs**, and tell you your **next class** or **exam dates**. What are we working on?` };
  if (/what can you do|help me|^help$|how to use/i.test(t))
    return { kind: "chat", text: `Here's what I can do without any internet AI:\n\n- 🧮 **Solve:** K-map/Quine–McCluskey, boolean simplification, base conversions, 2's complement, Booth's, CPU scheduling (FCFS/SJF/SRTF/RR/Priority), page replacement, disk scheduling, Banker's, infix/postfix, BST/heap/hashing/sorting traces, matrices (det, rank, RREF, eigen, Gram–Schmidt, QR), probability distributions, GCD/mod inverse/CRT/RSA, derivatives.\n- 📖 **Explain** concepts from your syllabus.\n- 📚 **Find** notes, question papers and lab programs from 36 RVCE repositories.\n- 🗓️ Answer **schedule questions** about your timetable and calendar.\n- 🔥 Pull **live r/rvce** posts and senior advice.\n- 📷 Read a **photo of a question** (OCR) and solve it.\n\nFor open-ended questions, switch on **Deep mode** to run a small AI model entirely in your browser.` };

  if (WELLBEING.test(t) && !/process|thread|starv/i.test(t))
    return {
      kind: "chat",
      text: `That sounds heavy, ${name}, and it's really common mid-semester, so you're not alone. 💛\n\nA few things that help:\n- **Shrink the task:** pick one topic and do 25 minutes on it. Only that.\n- **Use the safety nets:** the improvement test can replace a weak CIE test, and remedial classes run after each CIE.\n- **Ask anonymously:** post the exact thing you're stuck on in **Doubts**. Peers and faculty answer there.\n- **Talk to someone:** your class counsellor (there's a counselling slot in your timetable) or a friend. If it ever feels like too much, please reach out to the college counselling cell, or call the Tele-MANAS helpline at **14416** (free, 24×7).\n\nWant me to build a small, realistic plan for the next 3 days?`,
    };

  // live schedule
  if (/(next|current|today'?s?|tomorrow'?s?|now).{0,20}(class|lecture|period|timetable|schedule)|(class|lecture|period)s?.{0,10}(today|tomorrow|now|next)|timetable for (mon|tue|wed|thu|fri|sat)/i.test(t))
    return { kind: "schedule", text: scheduleAnswer(t, ctx.timetable) };
  if (/(when|date|how many days|countdown|schedule).{0,30}(cie|test|quiz|see|exam|holiday|improvement|semester end|last date|deadline|registration)|(upcoming|next) (exam|test|holiday|deadline)|holidays?\b.{0,15}(list|upcoming|this month|next)/i.test(t))
    return { kind: "calendar", text: calendarAnswer(t, ctx.events, ctx.holidays) };
  if (/(cie|see|exam|marks?|internals?).{0,25}(pattern|calculated|split|breakdown|scheme|structure|rubric|how many marks)|how (is|are) (cie|see|marks)/i.test(t))
    return { kind: "info", text: examPatternAnswer() };

  // solvers first for anything numeric
  const solved = await trySolve(t);
  if (solved) return { kind: "solution", text: `*Solved with: ${solved.solver}*\n\n${solved.answer}`, context: solved.answer };

  // community / reddit
  if (/reddit|r\/rvce|senior|placement|intern|club|hostel|canteen|campus|attendance|elective|basket|rvce life|professors?|faculty review/i.test(t) && ctx.fetchJSON) {
    const q = t.replace(/what do|seniors?|say|on|about|r\/rvce|reddit|tell me|\?/gi, " ").replace(/\s+/g, " ").trim();
    const [reddit, advice] = await Promise.all([
      (ctx.fetchReddit ? ctx.fetchReddit({ query: q || "advice" }) : ctx.fetchJSON(`reddit?q=${encodeURIComponent(q || "advice")}`)).catch(() => null),
      Promise.resolve(search(t, { kinds: ["advice"], k: 3 })),
    ]);
    let s = "";
    if (advice.length) s += `**Senior advice**\n\n${advice.map((a) => `- ${a.body}`).join("\n")}\n\n`;
    if (reddit?.ok && reddit.posts.length) s += `**Live from r/rvce** (searched “${q || "advice"}”)\n\n${reddit.posts.slice(0, 6).map((p) => `- [${p.title}](${p.url})${p.excerpt ? ` — ${p.excerpt.slice(0, 140)}…` : ""}`).join("\n")}`;
    else s += `_Couldn't reach Reddit right now${reddit?.error ? ` (${reddit.error})` : ""}. Open the **Community** page to retry._`;
    return { kind: "community", text: s, context: s };
  }

  // resources & videos
  if (/(youtube|video|channel|playlist|lecture series|watch)/i.test(t)) return { kind: "videos", text: videosFor(subject) };
  if (/(notes?|pdf|material|resources?|question papers?|pyqs?|previous year|lab programs?|textbook|slides|ppt)\b/i.test(t) && ctx.fetchJSON) {
    const type = /question|pyq|previous|paper/i.test(t) ? "Question Papers" : /lab|program/i.test(t) ? "Lab & Code" : /textbook|book/i.test(t) ? "Textbooks" : "all";
    const q = t.replace(/\b(give|me|find|show|get|notes?|pdf|materials?|resources?|for|of|the|question papers?|pyqs?|previous year|lab programs?|textbooks?|slides|ppt|please|some|any|sem(ester)?\s*\d)\b/gi, " ").replace(/\s+/g, " ").trim();
    // the subject tag already filters, so drop the subject words from the free-text query
    const q2 = subject ? q.replace(SUBJECT_WORDS[subject], " ").replace(/\b(operating|systems?|data|structures?|digital|logic|design|linear|algebra|probability)\b/gi, " ").replace(/\s+/g, " ").trim() : q;
    const params = new URLSearchParams({ q: q2, type });
    if (subject) params.set("tag", subject);
    let r = await ctx.fetchJSON(`resources?${params}`).catch(() => null);
    if (!r?.items?.length && q2) {
      params.set("q", "");
      r = await ctx.fetchJSON(`resources?${params}`).catch(() => null);
    }
    if (r?.items?.length)
      return {
        kind: "resources",
        text: `**${r.total} resources found**${subject ? ` for ${subject}` : ""} — top picks:\n\n${r.items.slice(0, 8).map((i) => `- [${i.title}](${i.url}) · ${i.type}${i.sem ? ` · Sem ${i.sem}` : ""} · _${i.source.replace("github:", "")}_`).join("\n")}\n\nSee everything in **Notes & Resources**.\n\n${subject ? videosFor(subject).split("\n").slice(0, 5).join("\n") : ""}`,
      };
  }
  if (/syllabus|unit\s*-?\s*\d|units? of|portions?/i.test(t)) {
    const s = syllabusAnswer(t, subject);
    if (s) return { kind: "syllabus", text: s };
  }

  // explanations via retrieval
  const hits = search(t, { subject, k: 4 });
  const concepts = hits.filter((h) => h.kind === "concept");
  if (concepts.length) {
    const top = concepts[0];
    const more = hits.filter((h) => h !== top && h.kind === "concept").slice(0, 3);
    const userSem = ctx.user?.sem;
    const syl =
      search(`${top.title} ${t}`, { kinds: ["syllabus"], subject: top.subject, k: 6 }).find((h) => h.subject === top.subject && (!userSem || h.course?.sem === userSem)) ||
      hits.find((h) => h.kind === "syllabus" && h.subject === top.subject);
    return {
      kind: "explain",
      text: `### ${top.title}\n\n${top.body}${syl ? `\n\n📘 In your syllabus: **${syl.title}**` : ""}${more.length ? `\n\n**Related:** ${more.map((m) => m.title).join(" · ")}` : ""}`,
      context: hits.map((h) => `${h.title}: ${h.body}`).join("\n\n"),
      confident: top.score > 4,
    };
  }
  if (hits.length) {
    const h = hits[0];
    return {
      kind: "explain",
      text: `I don't have a ready-made note on that, but here's the closest syllabus/advice match:\n\n**${h.title}**\n\n${h.body.slice(0, 900)}\n\nSwitch on **Deep mode** for a fuller explanation, or ask in **Doubts**.`,
      context: hits.map((x) => `${x.title}: ${x.body}`).join("\n\n"),
      confident: false,
    };
  }
  return {
    kind: "fallback",
    text: `I'm not sure about that one yet. 🤔 Try:\n\n- giving me numbers to solve (e.g. *"FCFS arrival 0 2 4 burst 3 6 4"*),\n- asking about a syllabus topic (e.g. *"explain paging"*),\n- switching on **Deep mode** (an on-device AI model) for open questions, or\n- posting it anonymously in **Doubts** so classmates and faculty can help.`,
    confident: false,
  };
}
