import RESOURCES from "../data/resources.json";
import { enrich, courseLabel, sectionOf, SECTION_ORDER } from "./catalog";
import { all, get, run, ensureSection, db } from "./db";
import { currentUser, createSession, destroySession, hashPassword, verifyPassword, publicUser, safeJson } from "./auth";
import { presetTimetable, PRESET_SECTIONS } from "../data/timetables";
import { ACADEMIC_CALENDARS, HOLIDAYS } from "../data/calendar";
import { fetchReddit } from "./reddit";

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const need = (cond, status, msg) => {
  if (!cond) throw new HttpError(status, msg);
};
const str = (v, max = 4000) => (v == null ? "" : String(v).trim().slice(0, max));

async function auth(role) {
  const u = await currentUser();
  need(u, 401, "Please log in");
  if (role) need(u.role === role, 403, `Only ${role}s can do this`);
  return u;
}

// bundled at build time so it also works in standalone/serverless output
let ENRICHED = false;
const resources = () => {
  if (!ENRICHED) {
    enrich(RESOURCES.items);
    ENRICHED = true;
  }
  return RESOURCES;
};
const inSem = (i, sem) =>
  sem === "mtech" ? i.program === "MTech" : i.program !== "MTech" && (String(i.sem) === String(sem) || i.also?.includes(Number(sem)));
// CS-family branches share most courses; first-year material ("All") is common to everyone
const family = (b) => (/AIML/i.test(b || "") ? "AIML" : /^(CSE|ISE|CY|CD|CSE-.*|MTECH CSE)$/i.test(b || "") ? "CS" : /^(ECE|ETE|EIE|EC)$/i.test(b || "") ? "EC" : (b || "").toUpperCase());
// AIML students also study the common CS courses; CS students don't see AIML-branch core courses
const inBranch = (i, branch) => {
  if (!branch || branch === "all" || i.branch === "All") return true;
  const mine = family(branch);
  const its = family(i.branch);
  return its === mine || (mine === "AIML" && its === "CS");
};

// canonical subject tags so messy repo folder names map onto courses
const SUBJECT_TAGS = [
  ["DSA", /(data ?struct|\bdsa\b|\bds\b|linked ?list|stack|queue|tree)/i],
  ["ADLD", /(adld|ldco|logic design|digital|computer organi[sz]ation|\bcoa?\b|\bdld\b|addc)/i],
  ["OS", /(operating|\bos\b|xv6|scheduling|deadlock)/i],
  ["MATHS", /(math|linear algebra|probability|lapt|\bma\d)/i],
  ["QCE", /(quantum)/i],
  ["FOC", /(crypt)/i],
  ["DAA", /(\bdaa\b|algorithm)/i],
  ["CN", /(network|\bcn\b|\bnps\b)/i],
  ["DBMS", /(dbms|database)/i],
  ["C", /(\bc prog|programming in c|\bpoc\b|\bc\b)/i],
  ["PYTHON", /(python|\bplc\b)/i],
  ["JAVA", /(java|oops?)/i],
  ["AIML", /(\baiml?\b|machine learning|deep learning|\bml\b|neural)/i],
  ["BASKET", /(environment|sustainab|material|bio.?inspired|biosafety)/i],
];
function tagsFor(item) {
  const s = `${item.subject} ${item.folder} ${item.title}`;
  return SUBJECT_TAGS.filter(([, re]) => re.test(s)).map(([t]) => t);
}

function classOf(u) {
  return { branch: u.branch, sem: u.sem, section: u.section };
}

const routes = {
  // ---------- auth ----------
  "POST auth/register": async ({ body }) => {
    const role = body.role === "teacher" ? "teacher" : "student";
    const email = str(body.email, 200).toLowerCase();
    const name = str(body.name, 120);
    const pw = String(body.password || "");
    need(name && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), 400, "Enter your name and a valid email");
    need(pw.length >= 6, 400, "Password must be at least 6 characters");
    need(!get("SELECT id FROM users WHERE email=?", email), 409, "An account with this email already exists");
    const r = run("INSERT INTO users (role, name, email, pass_hash) VALUES (?, ?, ?, ?)", role, name, email, hashPassword(pw));
    await createSession(Number(r.lastInsertRowid));
    return { user: publicUser(get("SELECT * FROM users WHERE id=?", r.lastInsertRowid)) };
  },
  "POST auth/login": async ({ body }) => {
    const u = get("SELECT * FROM users WHERE email=?", str(body.email, 200).toLowerCase());
    need(u && verifyPassword(String(body.password || ""), u.pass_hash), 401, "Wrong email or password");
    if (body.role && body.role !== u.role) throw new HttpError(403, `This account is a ${u.role} account — switch the toggle to "${u.role}"`);
    await createSession(u.id);
    return { user: publicUser(u) };
  },
  "POST auth/logout": async () => {
    await destroySession();
    return { ok: true };
  },
  "GET me": async () => ({ user: await currentUser() }),
  "PATCH me": async ({ body }) => {
    const u = await auth();
    const f = {
      name: str(body.name ?? u.name, 120),
      usn: str(body.usn ?? u.usn, 20).toUpperCase(),
      age: body.age != null && body.age !== "" ? Math.max(14, Math.min(80, Number(body.age) || 0)) : u.age,
      branch: str(body.branch ?? u.branch, 30).toUpperCase(),
      sem: body.sem != null ? Math.max(1, Math.min(8, Number(body.sem) || 1)) : u.sem,
      section: str(body.section ?? u.section, 8).toUpperCase(),
      department: str(body.department ?? u.department, 60),
      subjects: JSON.stringify(Array.isArray(body.subjects) ? body.subjects.slice(0, 20) : u.subjects || []),
      teaches: JSON.stringify(Array.isArray(body.teaches) ? body.teaches.slice(0, 30) : u.teaches || []),
    };
    if (u.role === "student") need(f.branch && f.sem && f.section, 400, "Branch, semester and section are required");
    run(
      "UPDATE users SET name=?, usn=?, age=?, branch=?, sem=?, section=?, department=?, subjects=?, teaches=?, onboarded=1 WHERE id=?",
      f.name, f.usn, f.age, f.branch, f.sem, f.section, f.department, f.subjects, f.teaches, u.id
    );
    if (u.role === "student") {
      const sec = ensureSection(f.branch, f.sem, f.section);
      const grp = get("SELECT id FROM chat_groups WHERE section_id=? AND kind='section'", sec.id);
      if (grp) run("INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)", grp.id, u.id);
      // seed timetable from preset if we have one and the student has none
      const pre = f.sem === 3 && PRESET_SECTIONS.includes(f.branch.includes("CY") ? "CY" : f.branch.includes("CD") ? "CD" : f.section)
        ? presetTimetable(f.branch.includes("CY") ? "CY" : f.branch.includes("CD") ? "CD" : f.section)
        : null;
      if (pre && (body.resetTimetable || !get("SELECT 1 FROM timetables WHERE user_id=?", u.id))) {
        run("INSERT INTO timetables (user_id, data) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data, updated_at=datetime('now')", u.id, JSON.stringify(pre));
      }
      // semester changed: drop the old semester's imported official calendar so the new one can be imported
      if (u.sem && f.sem !== u.sem) run("DELETE FROM events WHERE user_id=? AND source='preset'", u.id);
    } else {
      for (const t of safeJson(f.teaches, [])) {
        if (t?.branch && t?.sem && t?.section) ensureSection(t.branch, t.sem, t.section);
      }
    }
    return { user: await currentUser() };
  },

  // ---------- sections ----------
  "GET sections": async ({ q }) => {
    const branch = str(q.get("branch"), 30).toUpperCase();
    const sem = Number(q.get("sem"));
    if (branch && sem) ensureSection(branch, sem, "A");
    return { sections: branch && sem ? all("SELECT * FROM sections WHERE branch=? AND sem=? ORDER BY name", branch, sem) : all("SELECT * FROM sections ORDER BY branch, sem, name") };
  },

  // ---------- resources ----------
  "GET resources": async ({ q }) => {
    const data = resources();
    const term = str(q.get("q"), 100).toLowerCase();
    const sem = q.get("sem");
    const type = q.get("type");
    const tag = q.get("tag");
    const branch = q.get("branch");
    const page = Math.max(1, Number(q.get("page")) || 1);
    const words = term.split(/\s+/).filter(Boolean);
    let items = data.items;
    if (sem && sem !== "all") items = items.filter((i) => (sem === "0" ? i.sem == null && !i.also : inSem(i, sem)));
    if (type && type !== "all") items = items.filter((i) => i.type === type);
    if (branch && branch !== "all") items = items.filter((i) => i.branch === branch || i.branch === "All");
    if (tag && tag !== "all") items = items.filter((i) => tagsFor(i).includes(tag));
    if (words.length) {
      items = items
        .map((i) => {
          const hay = `${i.title} ${i.subject} ${i.folder} ${i.source}`.toLowerCase();
          const score = words.reduce((s, w) => s + (hay.includes(w) ? (i.title.toLowerCase().includes(w) ? 3 : 1) : -100), 0);
          return [score, i];
        })
        .filter(([s]) => s > 0)
        .sort((a, b) => b[0] - a[0])
        .map(([, i]) => i);
    }
    const total = items.length;
    const slice = items.slice((page - 1) * 40, page * 40).map((i) => ({ ...i, tags: tagsFor(i) }));
    return { total, page, items: slice, repos: page === 1 ? data.repos : undefined, generatedAt: data.generatedAt };
  },

  // Semester → course → unit browser (like a course folder)
  "GET resources/browse": async ({ q }) => {
    const { items } = resources();
    const sem = q.get("sem") || "3";
    const course = q.get("course");
    const branch = q.get("branch") || "all";
    const inS = items.filter((i) => inSem(i, sem) && inBranch(i, branch));
    if (!course) {
      const by = {};
      for (const i of inS) {
        const c = (by[i.course] ||= { key: i.course, label: courseLabel(i.course), count: 0, units: 0, papers: 0, labs: 0 });
        c.count++;
        if (i.unit) c.units++;
        if (i.type === "Question Papers") c.papers++;
        if (i.type === "Lab & Code") c.labs++;
      }
      const courses = Object.values(by).sort((a, b) => (a.key === "OTHER") - (b.key === "OTHER") || b.count - a.count);
      return { sem, branch, total: inS.length, courses };
    }
    const sections = {};
    for (const i of inS) {
      if (i.course !== course) continue;
      (sections[sectionOf(i)] ||= []).push(i);
    }
    const ordered = Object.keys(sections)
      .sort((a, b) => (SECTION_ORDER.indexOf(a) + 1 || 99) - (SECTION_ORDER.indexOf(b) + 1 || 99))
      .map((name) => ({ name, count: sections[name].length, items: sections[name].sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true })).slice(0, 800) }));
    return { sem, course, label: courseLabel(course), sections: ordered };
  },

  // ---------- timetable ----------
  "GET timetable": async () => {
    const u = await auth();
    const row = get("SELECT data FROM timetables WHERE user_id=?", u.id);
    return { timetable: row ? JSON.parse(row.data) : null, presets: PRESET_SECTIONS };
  },
  "GET timetable/preset": async ({ q }) => ({ timetable: presetTimetable(str(q.get("section"), 4).toUpperCase()) }),
  "PUT timetable": async ({ body }) => {
    const u = await auth();
    need(body.timetable && typeof body.timetable === "object", 400, "Missing timetable");
    const data = JSON.stringify(body.timetable).slice(0, 100000);
    run("INSERT INTO timetables (user_id, data) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data, updated_at=datetime('now')", u.id, data);
    return { ok: true };
  },

  // ---------- calendar ----------
  "GET events": async () => {
    const u = await auth();
    const mine = all("SELECT * FROM events WHERE scope='personal' AND user_id=?", u.id);
    const cls =
      u.role === "student"
        ? all("SELECT * FROM events WHERE scope='section' AND branch=? AND sem=? AND (section=? OR section='ALL')", u.branch, u.sem, u.section)
        : all("SELECT * FROM events WHERE scope='section' AND user_id=?", u.id);
    const preset = ACADEMIC_CALENDARS[String(u.sem)];
    const hasImported = mine.some((e) => e.source === "preset") || !preset;
    return {
      events: [...mine, ...cls],
      holidays: HOLIDAYS,
      presetAvailable: Boolean(preset) && !hasImported,
      presetNotes: preset?.notes || [],
      presetTitle: preset?.title || null,
    };
  },
  "POST events": async ({ body }) => {
    const u = await auth();
    const list = Array.isArray(body.events) ? body.events : [body];
    const scope = body.scope === "section" && u.role === "teacher" ? "section" : "personal";
    const target = scope === "section" ? body.target || {} : classOf(u);
    if (scope === "section") need(target.branch && target.sem, 400, "Pick the class to publish to");
    if (body.preset) {
      const p = ACADEMIC_CALENDARS[String(u.sem)];
      need(p, 404, "No preset calendar for your semester yet");
      list.splice(0, list.length, ...p.events.map((e) => ({ ...e, source: "preset" })));
    }
    const ins = db.prepare(
      "INSERT INTO events (user_id, scope, branch, sem, section, title, start, end, kind, exam, source) VALUES (?,?,?,?,?,?,?,?,?,?,?)"
    );
    let n = 0;
    for (const e of list.slice(0, 300)) {
      const title = str(e.title, 200);
      const start = str(e.start, 10);
      if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(start)) continue;
      const end = /^\d{4}-\d{2}-\d{2}$/.test(str(e.end, 10)) ? str(e.end, 10) : null;
      const kind = ["exam", "academic", "deadline", "holiday", "event", "personal"].includes(e.kind) ? e.kind : "event";
      ins.run(u.id, scope, target.branch?.toUpperCase?.() || null, target.sem ? Number(target.sem) : null, scope === "section" ? (target.section || "ALL").toUpperCase() : null, title, start, end, kind, e.exam || null, str(e.source, 30) || "manual");
      n++;
    }
    return { inserted: n };
  },
  "PATCH events": async ({ body }) => {
    const u = await auth();
    const e = get("SELECT * FROM events WHERE id=? AND user_id=?", Number(body.id), u.id);
    need(e, 404, "You can only edit events you added or imported");
    const start = /^\d{4}-\d{2}-\d{2}$/.test(str(body.start, 10)) ? str(body.start, 10) : e.start;
    const end = /^\d{4}-\d{2}-\d{2}$/.test(str(body.end, 10)) ? str(body.end, 10) : null;
    const kind = ["exam", "academic", "deadline", "holiday", "event", "personal"].includes(body.kind) ? body.kind : e.kind;
    run("UPDATE events SET title=?, start=?, end=?, kind=? WHERE id=?", str(body.title, 200) || e.title, start, end && end >= start ? end : null, kind, e.id);
    return { ok: true };
  },
  "DELETE events": async ({ q }) => {
    const u = await auth();
    const id = Number(q.get("id"));
    if (q.get("source")) run("DELETE FROM events WHERE user_id=? AND source=?", u.id, str(q.get("source"), 30));
    else run("DELETE FROM events WHERE id=? AND user_id=?", id, u.id);
    return { ok: true };
  },

  // ---------- doubts ----------
  "GET doubts": async ({ q }) => {
    const u = await auth();
    const scope = q.get("scope") || "class";
    const params = [];
    let where = "1=1";
    if (scope === "class" && u.role === "student") {
      where = "d.branch=? AND d.sem=?";
      params.push(u.branch, u.sem);
    } else if (scope === "mine") {
      where = "d.user_id=?";
      params.push(u.id);
    } else if (u.role === "teacher" && scope === "class") {
      const t = u.teaches || [];
      if (t.length) {
        where = "(" + t.map(() => "(d.branch=? AND d.sem=?)").join(" OR ") + ")";
        t.forEach((x) => params.push(String(x.branch).toUpperCase(), Number(x.sem)));
      }
    }
    if (q.get("subject")) {
      where += " AND d.subject=?";
      params.push(q.get("subject"));
    }
    const rows = all(
      `SELECT d.*, u.name AS author_name, u.role AS author_role,
        (SELECT COUNT(*) FROM votes v WHERE v.kind='doubt' AND v.item_id=d.id) AS votes,
        (SELECT COUNT(*) FROM votes v WHERE v.kind='doubt' AND v.item_id=d.id AND v.user_id=?) AS my_vote,
        (SELECT COUNT(*) FROM doubt_answers a WHERE a.doubt_id=d.id) AS answers
       FROM doubts d JOIN users u ON u.id=d.user_id WHERE ${where} ORDER BY d.status='resolved', votes DESC, d.id DESC LIMIT 200`,
      u.id,
      ...params
    );
    return {
      doubts: rows.map((d) => ({ ...d, author_name: d.anonymous ? "Anonymous" : d.author_name, user_id: d.user_id === u.id ? u.id : undefined, mine: d.user_id === u.id })),
    };
  },
  "POST doubts": async ({ body }) => {
    const u = await auth();
    const title = str(body.title, 300);
    need(title.length >= 5, 400, "Write your doubt in a sentence or two");
    const r = run(
      "INSERT INTO doubts (user_id, anonymous, subject, topic, title, body, branch, sem, section) VALUES (?,?,?,?,?,?,?,?,?)",
      u.id, body.anonymous === false ? 0 : 1, str(body.subject, 40), str(body.topic, 120), title, str(body.body, 5000), u.branch, u.sem, u.section
    );
    return { id: Number(r.lastInsertRowid) };
  },
  "GET doubts/answers": async ({ q }) => {
    const u = await auth();
    const id = Number(q.get("id"));
    const rows = all(
      `SELECT a.*, u.name, u.role,
        (SELECT COUNT(*) FROM votes v WHERE v.kind='answer' AND v.item_id=a.id) AS votes
       FROM doubt_answers a JOIN users u ON u.id=a.user_id WHERE a.doubt_id=? ORDER BY u.role='teacher' DESC, votes DESC, a.id`,
      id
    );
    return { answers: rows.map((a) => ({ ...a, name: a.anonymous ? "Anonymous peer" : a.name, mine: a.user_id === u.id, user_id: undefined })) };
  },
  "POST doubts/answers": async ({ body }) => {
    const u = await auth();
    const text = str(body.body, 8000);
    need(text.length >= 2, 400, "Answer is empty");
    need(get("SELECT id FROM doubts WHERE id=?", Number(body.doubt_id)), 404, "Doubt not found");
    run("INSERT INTO doubt_answers (doubt_id, user_id, body, anonymous) VALUES (?,?,?,?)", Number(body.doubt_id), u.id, text, body.anonymous ? 1 : 0);
    if (u.role === "teacher") run("UPDATE doubts SET status='answered' WHERE id=? AND status='open'", Number(body.doubt_id));
    return { ok: true };
  },
  "POST vote": async ({ body }) => {
    const u = await auth();
    const kind = ["answer", "live"].includes(body.kind) ? body.kind : "doubt";
    const id = Number(body.id);
    const had = get("SELECT 1 FROM votes WHERE kind=? AND item_id=? AND user_id=?", kind, id, u.id);
    if (had) run("DELETE FROM votes WHERE kind=? AND item_id=? AND user_id=?", kind, id, u.id);
    else run("INSERT INTO votes (kind, item_id, user_id) VALUES (?,?,?)", kind, id, u.id);
    return { voted: !had };
  },
  "POST doubts/status": async ({ body }) => {
    const u = await auth();
    const d = get("SELECT * FROM doubts WHERE id=?", Number(body.id));
    need(d && (d.user_id === u.id || u.role === "teacher"), 403, "Not allowed");
    run("UPDATE doubts SET status=? WHERE id=?", body.status === "open" ? "open" : "resolved", d.id);
    return { ok: true };
  },

  // ---------- lecture feedback & confusion meter ----------
  "POST feedback": async ({ body }) => {
    const u = await auth("student");
    const n = (v) => Math.max(1, Math.min(5, Number(v) || 3));
    need(str(body.subject), 400, "Choose the lecture's subject");
    run(
      "INSERT INTO feedback (user_id, subject, faculty, lecture_date, clarity, pace, engagement, confusing_topic, comment, branch, sem, section) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
      u.id, str(body.subject, 40), str(body.faculty, 80), str(body.lecture_date, 10), n(body.clarity), n(body.pace), n(body.engagement), str(body.confusing_topic, 200), str(body.comment, 2000), u.branch, u.sem, u.section
    );
    return { ok: true };
  },
  "GET feedback": async () => {
    const u = await auth();
    if (u.role === "student") {
      return { mine: all("SELECT subject, faculty, lecture_date, clarity, pace, engagement, confusing_topic, comment, created_at FROM feedback WHERE user_id=? ORDER BY id DESC LIMIT 50", u.id) };
    }
    const where = teacherWhere(u, "f");
    const summary = all(
      `SELECT f.subject, f.branch, f.sem, f.section, COUNT(*) n, ROUND(AVG(clarity),2) clarity, ROUND(AVG(pace),2) pace, ROUND(AVG(engagement),2) engagement
       FROM feedback f WHERE ${where.sql} GROUP BY f.subject, f.branch, f.sem, f.section ORDER BY n DESC`,
      ...where.params
    );
    const recent = all(
      `SELECT f.subject, f.faculty, f.lecture_date, f.clarity, f.pace, f.engagement, f.confusing_topic, f.comment, f.branch, f.sem, f.section, f.created_at
       FROM feedback f WHERE ${where.sql} ORDER BY f.id DESC LIMIT 60`,
      ...where.params
    );
    const topics = all(
      `SELECT f.subject, f.confusing_topic topic, COUNT(*) n FROM feedback f WHERE ${where.sql} AND f.confusing_topic <> '' GROUP BY f.subject, lower(f.confusing_topic) ORDER BY n DESC LIMIT 20`,
      ...where.params
    );
    return { summary, recent, topics };
  },
  "POST confusion": async ({ body }) => {
    const u = await auth("student");
    const recent = get("SELECT id FROM confusion WHERE user_id=? AND created_at > datetime('now','-3 minutes')", u.id);
    need(!recent, 429, "Already noted — the teacher can see it. You can tap again in a few minutes.");
    run("INSERT INTO confusion (user_id, subject, topic, branch, sem, section) VALUES (?,?,?,?,?,?)", u.id, str(body.subject, 40), str(body.topic, 120), u.branch, u.sem, u.section);
    return { ok: true };
  },
  "GET confusion": async () => {
    const u = await auth();
    const where = u.role === "teacher" ? teacherWhere(u, "c") : { sql: "c.branch=? AND c.sem=? AND c.section=?", params: [u.branch, u.sem, u.section] };
    return {
      live: all(
        `SELECT c.subject, c.branch, c.sem, c.section, COUNT(*) n, MAX(c.created_at) last FROM confusion c
         WHERE ${where.sql} AND c.created_at > datetime('now','-60 minutes') GROUP BY c.subject, c.branch, c.sem, c.section ORDER BY n DESC`,
        ...where.params
      ),
      week: all(
        `SELECT c.subject, COUNT(*) n FROM confusion c WHERE ${where.sql} AND c.created_at > datetime('now','-7 days') GROUP BY c.subject ORDER BY n DESC`,
        ...where.params
      ),
    };
  },

  // ---------- live lecture chat (one room per class + date + subject) ----------
  "GET live": async ({ q }) => {
    const u = await auth();
    const room = liveRoom(u, q);
    const after = Number(q.get("after")) || 0;
    const rows = all(
      `SELECT m.id, m.kind, m.body, m.anonymous, m.answered, m.pinned, m.created_at, m.user_id, u.name, u.role,
        (SELECT COUNT(*) FROM votes v WHERE v.kind='live' AND v.item_id=m.id) votes,
        (SELECT COUNT(*) FROM votes v WHERE v.kind='live' AND v.item_id=m.id AND v.user_id=?) my_vote
       FROM live_messages m JOIN users u ON u.id=m.user_id WHERE m.room=? AND m.id>? ORDER BY m.id LIMIT 300`,
      u.id, room.key, after
    );
    const questions = all(
      `SELECT m.id, m.body, m.anonymous, m.answered, m.pinned, m.created_at, m.user_id, u.name, u.role,
        (SELECT COUNT(*) FROM votes v WHERE v.kind='live' AND v.item_id=m.id) votes,
        (SELECT COUNT(*) FROM votes v WHERE v.kind='live' AND v.item_id=m.id AND v.user_id=?) my_vote
       FROM live_messages m JOIN users u ON u.id=m.user_id WHERE m.room=? AND m.kind='question'
       ORDER BY m.pinned DESC, m.answered, votes DESC, m.id LIMIT 100`,
      u.id, room.key
    );
    const lost = get(
      "SELECT COUNT(DISTINCT user_id) n FROM confusion WHERE branch=? AND sem=? AND section=? AND subject=? AND created_at > datetime('now','-30 minutes')",
      room.branch, room.sem, room.section, room.subject
    ).n;
    const people = get("SELECT COUNT(DISTINCT user_id) n FROM live_messages WHERE room=?", room.key).n;
    const hide = (m) => ({ ...m, name: m.anonymous ? "Anonymous" : m.name, mine: m.user_id === u.id, user_id: undefined });
    return { room, messages: rows.map(hide), questions: questions.map(hide), lost, people };
  },
  "POST live": async ({ q, body }) => {
    const u = await auth();
    const room = liveRoom(u, new URLSearchParams(body.room || {}));
    const text = str(body.body, 500);
    need(text, 400, "Type a message");
    const last = get("SELECT created_at FROM live_messages WHERE user_id=? ORDER BY id DESC LIMIT 1", u.id);
    need(!last || Date.now() - new Date(last.created_at.replace(" ", "T") + "Z").getTime() > 1500, 429, "Slow down a little");
    const kind = body.kind === "question" ? "question" : "chat";
    const anon = u.role === "teacher" ? 0 : body.anonymous === false ? 0 : 1;
    const r = run("INSERT INTO live_messages (room, user_id, anonymous, kind, body) VALUES (?,?,?,?,?)", room.key, u.id, anon, kind, text);
    return { id: Number(r.lastInsertRowid) };
  },
  "POST live/mark": async ({ body }) => {
    const u = await auth("teacher");
    const m = get("SELECT * FROM live_messages WHERE id=?", Number(body.id));
    need(m, 404, "Message not found");
    if (body.answered != null) run("UPDATE live_messages SET answered=? WHERE id=?", body.answered ? 1 : 0, m.id);
    if (body.pinned != null) run("UPDATE live_messages SET pinned=? WHERE id=?", body.pinned ? 1 : 0, m.id);
    if (body.remove) run("DELETE FROM live_messages WHERE id=?", m.id);
    return { ok: true };
  },

  // ---------- chat ----------
  "GET groups": async () => {
    const u = await auth();
    if (u.role === "student" && u.section) {
      const sec = ensureSection(u.branch, u.sem, u.section);
      const grp = get("SELECT id FROM chat_groups WHERE section_id=? AND kind='section'", sec.id);
      if (grp) run("INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)", grp.id, u.id);
    }
    if (u.role === "teacher") {
      for (const t of u.teaches || []) {
        if (!t?.branch) continue;
        const sec = ensureSection(t.branch, t.sem, t.section);
        const grp = sec && get("SELECT id FROM chat_groups WHERE section_id=? AND kind='section'", sec.id);
        if (grp) run("INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)", grp.id, u.id);
      }
    }
    const mine = all(
      `SELECT g.*, (SELECT COUNT(*) FROM group_members m2 WHERE m2.group_id=g.id) members,
        (SELECT body FROM messages WHERE group_id=g.id ORDER BY id DESC LIMIT 1) last_body,
        (SELECT created_at FROM messages WHERE group_id=g.id ORDER BY id DESC LIMIT 1) last_at
       FROM chat_groups g JOIN group_members m ON m.group_id=g.id WHERE m.user_id=? ORDER BY g.kind='section' DESC, last_at DESC`,
      u.id
    );
    const discover =
      u.role === "student"
        ? all(
            `SELECT g.*, (SELECT COUNT(*) FROM group_members m2 WHERE m2.group_id=g.id) members FROM chat_groups g
             JOIN sections s ON s.id=g.section_id
             WHERE s.branch=? AND s.sem=? AND g.kind='custom' AND g.id NOT IN (SELECT group_id FROM group_members WHERE user_id=?)`,
            u.branch, u.sem, u.id
          )
        : [];
    return { groups: mine, discover };
  },
  "POST groups": async ({ body }) => {
    const u = await auth();
    const name = str(body.name, 60);
    need(name.length >= 3, 400, "Give the group a name");
    const sec = u.role === "student" ? ensureSection(u.branch, u.sem, u.section) : null;
    const r = run("INSERT INTO chat_groups (section_id, name, kind, created_by) VALUES (?, ?, 'custom', ?)", sec?.id ?? null, name, u.id);
    run("INSERT INTO group_members (group_id, user_id) VALUES (?, ?)", Number(r.lastInsertRowid), u.id);
    return { id: Number(r.lastInsertRowid) };
  },
  "POST groups/join": async ({ body }) => {
    const u = await auth();
    const g = get("SELECT g.* FROM chat_groups g LEFT JOIN sections s ON s.id=g.section_id WHERE g.id=?", Number(body.id));
    need(g, 404, "Group not found");
    run("INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)", g.id, u.id);
    return { ok: true };
  },
  "POST groups/leave": async ({ body }) => {
    const u = await auth();
    const g = get("SELECT * FROM chat_groups WHERE id=?", Number(body.id));
    need(g && g.kind !== "section", 400, "You can't leave your section group");
    run("DELETE FROM group_members WHERE group_id=? AND user_id=?", g.id, u.id);
    return { ok: true };
  },
  "GET messages": async ({ q }) => {
    const u = await auth();
    const gid = Number(q.get("group"));
    need(get("SELECT 1 FROM group_members WHERE group_id=? AND user_id=?", gid, u.id), 403, "Join the group first");
    const after = Number(q.get("after")) || 0;
    const rows = all(
      `SELECT m.id, m.body, m.created_at, m.user_id, u.name, u.role FROM messages m JOIN users u ON u.id=m.user_id
       WHERE m.group_id=? AND m.id>? ORDER BY m.id DESC LIMIT 200`,
      gid,
      after
    ).reverse();
    return { messages: rows.map((m) => ({ ...m, mine: m.user_id === u.id, user_id: undefined })) };
  },
  "POST messages": async ({ body }) => {
    const u = await auth();
    const gid = Number(body.group);
    need(get("SELECT 1 FROM group_members WHERE group_id=? AND user_id=?", gid, u.id), 403, "Join the group first");
    const text = str(body.body, 4000);
    need(text, 400, "Empty message");
    const r = run("INSERT INTO messages (group_id, user_id, body) VALUES (?,?,?)", gid, u.id, text);
    return { id: Number(r.lastInsertRowid) };
  },

  // ---------- notes (manual + Google Classroom) ----------
  "GET notes": async () => {
    const u = await auth();
    return { notes: all("SELECT * FROM notes WHERE user_id=? ORDER BY COALESCE(posted_at, created_at) DESC", u.id).map((n) => ({ ...n, meta: safeJson(n.meta, {}) })) };
  },
  "POST notes": async ({ body }) => {
    const u = await auth();
    const list = Array.isArray(body.notes) ? body.notes : [body];
    const ins = db.prepare(
      `INSERT INTO notes (user_id, title, url, kind, course, source, external_id, posted_at, meta) VALUES (?,?,?,?,?,?,?,?,?)
       ON CONFLICT(user_id, source, external_id) DO UPDATE SET title=excluded.title, url=excluded.url, course=excluded.course, meta=excluded.meta`
    );
    let n = 0;
    for (const x of list.slice(0, 2000)) {
      const title = str(x.title, 300);
      const url = str(x.url, 2000);
      if (!title || (url && !/^https?:\/\//.test(url))) continue;
      const source = x.source === "classroom" ? "classroom" : "manual";
      ins.run(u.id, title, url, str(x.kind, 30) || "link", str(x.course, 120), source, str(x.external_id, 200) || `${source}:${Date.now()}:${n}`, str(x.posted_at, 30) || null, JSON.stringify(x.meta || {}).slice(0, 4000));
      n++;
    }
    return { saved: n };
  },
  "DELETE notes": async ({ q }) => {
    const u = await auth();
    if (q.get("source") === "classroom") run("DELETE FROM notes WHERE user_id=? AND source='classroom'", u.id);
    else run("DELETE FROM notes WHERE id=? AND user_id=?", Number(q.get("id")), u.id);
    return { ok: true };
  },

  // ---------- revision tracker ----------
  "GET revision": async () => {
    const u = await auth();
    return { topics: all("SELECT * FROM revision WHERE user_id=?", u.id) };
  },
  "POST revision": async ({ body }) => {
    const u = await auth();
    const conf = Math.max(0, Math.min(5, Number(body.confidence) || 0));
    const prev = get("SELECT * FROM revision WHERE user_id=? AND topic_key=?", u.id, str(body.topic_key, 200));
    const reviews = (prev?.reviews || 0) + (body.reviewed ? 1 : 0);
    // spaced repetition: low confidence → review tomorrow, high → wait longer
    const gap = [1, 1, 2, 4, 7, 14][conf] * Math.max(1, Math.min(3, reviews || 1));
    const today = new Date();
    const next = new Date(today.getTime() + gap * 864e5).toISOString().slice(0, 10);
    run(
      `INSERT INTO revision (user_id, topic_key, course, unit, topic, confidence, reviews, last_reviewed, next_due) VALUES (?,?,?,?,?,?,?,?,?)
       ON CONFLICT(user_id, topic_key) DO UPDATE SET confidence=excluded.confidence, reviews=excluded.reviews, last_reviewed=excluded.last_reviewed, next_due=excluded.next_due`,
      u.id, str(body.topic_key, 200), str(body.course, 20), str(body.unit, 5), str(body.topic, 200), conf, reviews, today.toISOString().slice(0, 10), next
    );
    return { next_due: next };
  },

  // ---------- announcements ----------
  "GET announcements": async () => {
    const u = await auth();
    if (u.role === "teacher") return { announcements: all("SELECT * FROM announcements WHERE user_id=? ORDER BY id DESC LIMIT 50", u.id) };
    return {
      announcements: all(
        `SELECT a.*, u.name author FROM announcements a JOIN users u ON u.id=a.user_id
         WHERE a.branch=? AND a.sem=? AND (a.section=? OR a.section='ALL') ORDER BY a.id DESC LIMIT 30`,
        u.branch, u.sem, u.section
      ),
    };
  },
  "POST announcements": async ({ body }) => {
    const u = await auth("teacher");
    const t = body.target || {};
    need(t.branch && t.sem, 400, "Pick a class");
    need(str(body.title), 400, "Title required");
    const url = str(body.url, 2000);
    run("INSERT INTO announcements (user_id, branch, sem, section, title, body, url) VALUES (?,?,?,?,?,?,?)", u.id, String(t.branch).toUpperCase(), Number(t.sem), (t.section || "ALL").toUpperCase(), str(body.title, 200), str(body.body, 4000), /^https?:\/\//.test(url) ? url : null);
    return { ok: true };
  },

  // ---------- community ----------
  "GET reddit": async ({ q }) => fetchReddit({ sort: q.get("sort") || "hot", query: str(q.get("q"), 100) }),
  "GET advice": async () => ({ advice: all("SELECT a.id, a.topic, a.text, a.created_at, u.name, u.role FROM advice a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 100") }),
  "POST advice": async ({ body }) => {
    const u = await auth();
    const text = str(body.text, 1500);
    need(text.length >= 10, 400, "Share a little more detail");
    run("INSERT INTO advice (user_id, topic, text) VALUES (?,?,?)", u.id, str(body.topic, 40) || "General", text);
    return { ok: true };
  },

  // ---------- teacher overview ----------
  "GET teacher/overview": async () => {
    const u = await auth("teacher");
    const w = teacherWhere(u, "d");
    return {
      doubtTopics: all(
        `SELECT d.subject, COALESCE(NULLIF(d.topic,''),'(general)') topic, COUNT(*) n,
          SUM(d.status='open') open FROM doubts d WHERE ${w.sql} GROUP BY d.subject, lower(d.topic) ORDER BY n DESC LIMIT 25`,
        ...w.params
      ),
      openDoubts: get(`SELECT COUNT(*) n FROM doubts d WHERE ${w.sql} AND d.status='open'`, ...w.params).n,
      students: get(`SELECT COUNT(*) n FROM users d WHERE d.role='student' AND ${w.sql}`, ...w.params).n,
    };
  },
};

// Room = branch|sem|section|date|subject. Students may only join their own class; teachers any class.
function liveRoom(u, q) {
  const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10); // IST date
  const subject = str(q.get("subject"), 40).toUpperCase();
  need(subject, 400, "No lecture selected");
  let branch, sem, section;
  if (u.role === "student") {
    [branch, sem, section] = [u.branch, u.sem, u.section];
  } else {
    branch = str(q.get("branch"), 30).toUpperCase();
    sem = Number(q.get("sem"));
    section = str(q.get("section"), 8).toUpperCase();
    need(branch && sem && section, 400, "Pick a class");
  }
  const date = /^\d{4}-\d{2}-\d{2}$/.test(q.get("date") || "") ? q.get("date") : today;
  return { key: `${branch}|${sem}|${section}|${date}|${subject}`, branch, sem: Number(sem), section, date, subject };
}

function teacherWhere(u, a) {
  const t = (u.teaches || []).filter((x) => x?.branch && x?.sem);
  if (!t.length) return { sql: "1=1", params: [] };
  const parts = [];
  const params = [];
  for (const x of t) {
    if (x.section && x.section !== "ALL") {
      parts.push(`(${a}.branch=? AND ${a}.sem=? AND ${a}.section=?)`);
      params.push(String(x.branch).toUpperCase(), Number(x.sem), String(x.section).toUpperCase());
    } else {
      parts.push(`(${a}.branch=? AND ${a}.sem=?)`);
      params.push(String(x.branch).toUpperCase(), Number(x.sem));
    }
  }
  return { sql: `(${parts.join(" OR ")})`, params };
}

export async function dispatch(method, segs, req) {
  const key = `${method} ${segs.join("/")}`;
  const h = routes[key];
  if (!h) throw new HttpError(404, `No route ${key}`);
  const q = new URL(req.url).searchParams;
  let body = {};
  if (method !== "GET" && method !== "DELETE") {
    try {
      body = await req.json();
    } catch {
      body = {};
    }
  }
  return h({ q, body, req });
}
