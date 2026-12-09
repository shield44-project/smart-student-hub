// Organises the crawled resource index into Semester → Course → Unit, like a course folder.
// Course and unit are inferred from folder and file names, since senior repos are organised differently.

// order matters: more specific patterns first
export const COURSES = [
  ["ETC", "Emerging Technology Courses (1st year)", /\betc\b|emerging tech|22em2/],
  ["MLOPS", "Machine Learning Operations", /mlops|machine learning operations/],
  ["GENAI", "Generative & Agentic AI", /generative|genai|agentic/],
  ["NLP", "Natural Language Processing", /\bnlp\b|natural language/],
  ["DL", "Deep Learning", /deep learning|\banndl\b|neural network|\bdl\b/],
  ["AIML", "AI & Machine Learning", /\baiml?\b|\bai\b|artificial intelligence|machine learning|\bml\b|data mining/],
  ["BDT", "Big Data & Stream Processing", /big ?data|\bbdt\b|\bbds\b|stream processing|\bspa\b|hadoop|mapreduce/],
  ["DSE", "Data Science & Analytics", /\bdse\b|data science|\bdav\b|visuali[sz]ation|data analytics/],
  ["CLOUD", "Cloud Computing", /cloud/],
  ["DSA", "Data Structures", /data ?struct|\bdsa\b|\bds\b|linked ?list/],
  ["ADLD", "Digital Logic & Computer Organization", /adld|ldco|logic design|digital (electronics|logic|design|system)|computer organi[sz]ation|\bcoa\b|\bdld\b|addc|\bdsd\b/],
  ["OS", "Operating Systems", /operating system|\bos\b|xv6/],
  ["DAA", "Design & Analysis of Algorithms", /\bdaa\b|\bada\b|design and analysis|analysis of algorithm|advanced algorithm/],
  ["DMS", "Discrete Mathematics", /discrete|\bdms\b|\bdm\b|combinatorics/],
  ["CN", "Computer Networks", /computer network|\bcn\b|\bnps\b|network programming|cisco|ccna/],
  ["DBMS", "Database Management Systems", /dbms|database/],
  ["TOC", "Theory of Computation", /theory of computation|\btoc\b|automata/],
  ["CD", "Compiler Design", /compl?ier|\bcd ?lab|\bcd\b|lex|yacc/],
  ["SEC", "Cryptography & Security", /crypt|\bcns\b|infosec|cyber ?security|vapt|\bfoc\b|security/],
  ["IOT", "Embedded Systems & IoT", /\biot\b|internet of things|embedded|arduino|\besd\b/],
  ["CGVR", "Computer Graphics & VR", /cgvr|graphics/],
  ["PADP", "Parallel Computing", /padp|parallel/],
  ["SE", "Software Engineering & Testing", /software ?eng|agile|\baise\b|testing|selenium/],
  ["QCE", "Quantum Computing", /quantum/],
  ["JAVA", "OOP with Java", /\bjava\b|oops?\b|object oriented/],
  ["PYTHON", "Python Programming", /python|\bplc\b/],
  ["C", "C Programming", /programming in c|principles of c|\bpoc\b|\bc prog|\bpic\b|\bfoic\b|bridge course c|\bc\b(?= ?lab)/],
  ["MATHS", "Mathematics", /math|linear algebra|probability|lapt|calculus|grewal|\bma\d\d|statistics/],
  ["PHY", "Physics", /physics|\bphy\b|ph2\d/],
  ["CHEM", "Chemistry", /chemistry|\bchem|chy1/],
  ["BASKET", "Basket Courses (E&S, Materials, Bio)", /environment|sustainab|material|bio.?inspired|biosafety|\bevs\b/],
  ["ELECT", "Electives (Professional & Institutional)", /elective|information retri|web semantic|financial management|mathematical modelling|transport system/],
  ["ANALOG", "Analog Circuits (ECE)", /analog|\bamc\b/],
  ["NETAN", "Network Analysis (ECE)", /\bnacs\b|network analysis|^.*\/ network(\/|$)/],
  ["SIGNALS", "Signals & Systems (ECE)", /signals?/],
  ["EMFT", "Electromagnetics & Transmission Lines (ECE)", /\bemf|emft|tl & emw|transmission line|em waves/],
  ["MCP", "Microcontrollers & Processors (ECE)", /\bmcp\b|mpmc|microcontroller|microprocessor/],
  ["VLSI", "VLSI Design (ECE)", /vlsi/],
  ["DCS", "Digital Communication (ECE)", /\bdcs\b|digital communication|communication systems/],
  ["ESC", "Engineering Science (Electrical, Electronics, Mech, Civil)", /electrical|electronics|\besc\b|mechanical|civil|\bbee\b|\bbe\b/],
  ["CAED", "Engineering Graphics (CAED)", /caed|caeg|drawing/],
  ["IDEA", "Idea Lab", /idea ?lab/],
  ["HSS", "Humanities (Kannada, Constitution, UHV, POME, IKS…)", /kannada|constitution|yoga|english|uhv|human values|pome|management|economics|eipr|entrepreneur|indian knowledge|\biks\b|\bmom\b|music/],
  ["PROJECT", "Projects & Internship", /project|internship|report template/],
];
const LABEL = { ...Object.fromEntries(COURSES.map(([k, l]) => [k, l])), AIF: "AI Foundations (1st year)" };
const FIRST_YEAR_ONLY = new Set(["PHY", "CHEM", "CAED", "IDEA", "ETC"]);

const ROMAN = { i: 1, ii: 2, iii: 3, iv: 4, v: 5 };
export function detectUnit(text) {
  const s = text.toLowerCase().replace(/_/g, " ");
  const m =
    s.match(/\b(?:unit|module|mod|chapter|ch)\s*[-–.:#]?\s*(\d|iv|v|i{1,3})\b/) ||
    s.match(/\bu\s?(\d)\b/) ||
    s.match(/\bm(\d)\b/);
  if (!m) return null;
  const n = ROMAN[m[1]] || Number(m[1]);
  return n >= 1 && n <= 6 ? n : null;
}

function rawCourse(item) {
  const where = `${item.folder} ${item.subject}`.toLowerCase().replace(/[_-]+/g, " ");
  for (const [k, , re] of COURSES) if (re.test(where)) return k;
  const t = item.title.toLowerCase().replace(/[_-]+/g, " ");
  for (const [k, , re] of COURSES) if (re.test(t)) return k;
  const repo = (item.source || "").split("/").pop().toLowerCase().replace(/[_-]+/g, " ");
  for (const [k, , re] of COURSES) if (re.test(repo)) return k;
  if (item.type === "Placement") return "PLACEMENT";
  if (item.type === "Coding Guides") return "CODING";
  if (item.type === "Projects & Internship") return "PROJECT";
  return "OTHER";
}

export function courseOf(item) {
  const k = rawCourse(item);
  const first = item.program !== "MTech" && (item.sem === 1 || item.sem === 2 || (!item.sem && item.also?.some((x) => x <= 2)));
  if (first) {
    if (k === "AIML") return "AIF"; // first-year "AI Foundations", not the 5th-sem AI/ML course
    if (k === "SEC" || k === "IOT") return /\betc\b|emerging|22em|124|114/i.test(`${item.folder}`) ? "ETC" : k;
    return k;
  }
  // a first-year-only subject can't be a later-semester course: civil/env electives are basket courses
  if (item.sem >= 3 && (k === "ESC" || FIRST_YEAR_ONLY.has(k))) return /civil|environment|material|bio/i.test(`${item.folder} ${item.title}`) ? "BASKET" : "OTHER";
  return k;
}

export function courseLabel(k) {
  return LABEL[k] || { PLACEMENT: "Placement Preparation", CODING: "Coding Guides", OTHER: "Other material" }[k] || k;
}

export function enrich(items) {
  for (const i of items) {
    i.course = courseOf(i);
    i.unit = detectUnit(`${i.folder} ${i.title}`);
  }
  return items;
}

export const SECTION_ORDER = ["Unit 1", "Unit 2", "Unit 3", "Unit 4", "Unit 5", "Unit 6", "Notes", "Question Papers", "Lab & Code", "Textbooks", "Slides", "Projects & Internship", "Placement", "Coding Guides"];
export function sectionOf(i) {
  if (i.unit && ["Notes", "Slides", "Textbooks"].includes(i.type)) return `Unit ${i.unit}`;
  return i.type;
}
