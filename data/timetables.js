// 3rd semester CSE timetables, w.e.f. 07-09-2026 (2026-27 odd semester), transcribed from
// the official "3rd-CSE-ClassTimeTable 7-9-2026.pdf". Students can use these as a preset and edit freely.
// Slot keys: a=9:00-10:00 b=10:00-11:00 c=11:30-12:30 d=12:30-1:30 e=1:30-2:30 f=2:30-3:30 g=3:30-4:30
export const SLOT_TIMES = {
  a: ["09:00", "10:00"], b: ["10:00", "11:00"], c: ["11:30", "12:30"], d: ["12:30", "13:30"],
  e: ["13:30", "14:30"], f: ["14:30", "15:30"], g: ["15:30", "16:30"],
};

export const SUBJECTS = {
  MATHS: { code: "MA231TC", name: "Linear Algebra & Probability Theory" },
  DSA: { code: "CS233AI", name: "Data Structures & Applications" },
  "DSA LAB": { code: "CS233AI", name: "DSA Lab" },
  ADLD: { code: "CS234AI", name: "Applied Digital Logic Design & Computer Organization" },
  "ADLD LAB": { code: "CS234AI", name: "ADLD Lab" },
  OS: { code: "CS235AT", name: "Operating Systems" },
  QCE: { code: "CS236AT", name: "Quantum Computing Essentials" },
  FOC: { code: "CY236AT", name: "Foundations of Cryptography" },
  BASKET: { code: "CV232TA/ME232TB/BT232TD", name: "Basket Course (E&S / Materials / Bio-Inspired)" },
  "BRIDGE COURSE": { code: "MAT149AT", name: "Bridge Course Mathematics" },
  "DTL LAB": { code: "CY238DL", name: "Design Thinking Lab" },
  EL: { code: "EL", name: "Experiential Learning" },
  COUNSELLING: { code: "—", name: "Counselling" },
  LUNCH: { code: "—", name: "Lunch Break" },
};

// Each day: "slot:SUBJECT" entries; "c-d:DSA LAB" spans two slots.
const RAW = {
  A: {
    room: "CRB 001",
    MON: "a:ADLD b:DSA c:BASKET d:MATHS e:LUNCH f:OS g:QCE",
    TUE: "a:DSA b:OS c:MATHS d:LUNCH e:ADLD f-g:DTL LAB",
    WED: "a:OS b:MATHS c-d:DSA LAB e:LUNCH f:DSA g:BASKET",
    THU: "a:MATHS b:ADLD c:QCE d:LUNCH e:EL f:COUNSELLING",
    FRI: "a:QCE b:BASKET c-d:ADLD LAB e:LUNCH f-g:BRIDGE COURSE",
    faculty: { MATHS: "Dr. G. Jayalatha", DSA: "Prof. Ganashree K C", ADLD: "Dr. Badarinath K B", OS: "Dr. Jyothi Shetty", QCE: "Dr. Venugopal K" },
  },
  B: {
    room: "CRB 101",
    MON: "a:ADLD b:MATHS c:BASKET d:LUNCH e:QCE f:OS g:COUNSELLING",
    TUE: "a:MATHS b:DSA c:OS d:ADLD e:LUNCH f-g:DTL LAB",
    WED: "a:OS b:ADLD c:MATHS d:QCE e:LUNCH f:DSA g:BASKET",
    THU: "a:DSA b:MATHS c-d:ADLD LAB e:LUNCH f:EL",
    FRI: "a:QCE b:BASKET c-d:DSA LAB e:LUNCH f-g:BRIDGE COURSE",
    faculty: { MATHS: "Dr. Kiran Kumar D L", DSA: "Dr. Suma B", ADLD: "Prof. Deepika Dash", OS: "Dr. Azra Nasreen", QCE: "Dr. Mohana" },
  },
  C: {
    room: "CRB 103",
    MON: "a:ADLD b:DSA c:BASKET d:MATHS e:LUNCH f:OS g:QCE",
    TUE: "a:DSA b:MATHS c:OS d:ADLD e:LUNCH f-g:DTL LAB",
    WED: "a-b:ADLD LAB c:OS d:MATHS e:LUNCH f:DSA g:BASKET",
    THU: "a-b:DSA LAB c:MATHS d:QCE e:LUNCH f:COUNSELLING",
    FRI: "a:QCE b:BASKET c:ADLD d:LUNCH e:EL f-g:BRIDGE COURSE",
    faculty: { MATHS: "Dr. Kiran Kumar D L", DSA: "Dr. Pratiba D", ADLD: "Dr. Ramesh K B", OS: "Dr. Pavithra H", QCE: "Prof. Shraddha H D" },
  },
  D: {
    room: "CRB 104",
    MON: "a:ADLD b:MATHS c:BASKET d:OS e:LUNCH f:QCE g:DSA",
    TUE: "a:OS b:MATHS c:DSA d:ADLD e:LUNCH f-g:DTL LAB",
    WED: "a-b:DSA LAB c:QCE d:LUNCH e:COUNSELLING f:OS g:BASKET",
    THU: "a-b:ADLD LAB c:MATHS d:LUNCH e:ADLD f:EL",
    FRI: "a:QCE b:BASKET c:DSA d:MATHS e:LUNCH f-g:BRIDGE COURSE",
    faculty: { MATHS: "Dr. Suma N Manjunath", DSA: "Dr. Anitha Sandeep", ADLD: "Dr. Prapulla S B", OS: "Dr. Neethu S", QCE: "Prof. Sahana D Shejwadkar" },
  },
  E: {
    room: "CRB 201",
    MON: "a-b:DSA LAB c:BASKET d:MATHS e:LUNCH f:QCE g:OS",
    TUE: "a-b:ADLD LAB c:MATHS d:ADLD e:LUNCH f-g:DTL LAB",
    WED: "a:ADLD b:COUNSELLING c:MATHS d:DSA e:LUNCH f:OS g:BASKET",
    THU: "a:OS b:DSA c:QCE d:ADLD e:LUNCH f:EL",
    FRI: "a:QCE b:BASKET c:MATHS d:DSA e:LUNCH f-g:BRIDGE COURSE",
    faculty: { MATHS: "Dr. Suma N Manjunath", DSA: "Dr. Shwetha S", ADLD: "Prof. Damini N", OS: "Prof. Savitri Kulkarni", QCE: "Prof. Sanjana Ravindra Otihal" },
  },
  F: {
    room: "CRB 202",
    MON: "a-b:ADLD LAB c:BASKET d:DSA e:LUNCH f:OS g:ADLD",
    TUE: "a-b:DSA LAB c:MATHS d:LUNCH e:QCE f:COUNSELLING",
    WED: "a:QCE b:ADLD c:OS d:ADLD e:LUNCH f:MATHS g:BASKET",
    THU: "a:DSA b:QCE c:MATHS d:LUNCH e:EL f-g:DTL LAB",
    FRI: "a:OS b:BASKET c:MATHS d:DSA e:LUNCH f-g:BRIDGE COURSE",
    faculty: { MATHS: "Dr. Nivya Muchikel", DSA: "Dr. Praveena T", ADLD: "Prof. Nagendra N N", OS: "Prof. L Kala Chandrashekhar", QCE: "Dr. Mohana" },
  },
  CY: {
    room: "CRB 302", branch: "CSE-CY",
    MON: "a:FOC b:FOC c:BASKET d:OS e:LUNCH f:MATHS g:ADLD",
    TUE: "a-b:DSA LAB c:MATHS d:DSA e:LUNCH f-g:ADLD LAB",
    WED: "a:FOC b:OS c:MATHS d:ADLD e:LUNCH f:EL g:BASKET",
    THU: "a:OS b:MATHS c:ADLD d:DSA e:LUNCH f-g:DTL LAB",
    FRI: "a:DSA b:BASKET c:COUNSELLING d:LUNCH f-g:BRIDGE COURSE",
    faculty: { MATHS: "Dr. C. Nandeesh Kumar", DSA: "Dr. Karanam Sunil Kumar", ADLD: "Dr. Neethu S", OS: "Prof. Rajatha", FOC: "Dr. Minal Moharir" },
  },
  CD: {
    room: "CRB 002", branch: "CSE-CD",
    MON: "a:OS b:DSA c:BASKET d:LUNCH e:QCE f:ADLD g:EL",
    TUE: "a:MATHS b:DSA c-d:ADLD LAB e:LUNCH f-g:DTL LAB",
    WED: "a:ADLD b:MATHS c-d:DSA LAB e:LUNCH f:QCE g:BASKET",
    THU: "a:QCE b:OS c:MATHS d:DSA e:LUNCH f:COUNSELLING",
    FRI: "a:MATHS b:BASKET c:ADLD d:OS e:LUNCH f-g:BRIDGE COURSE",
    faculty: { MATHS: "Dr. Niranjan P K", DSA: "Dr. Sindhu D V", ADLD: "Dr. Badarinath K B", OS: "Prof. Nithyashree G D", QCE: "Prof. Shreya B T" },
  },
};

export const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT"];

function parseDay(s) {
  if (!s) return [];
  const out = [];
  const re = /([a-g])(?:-([a-g]))?:([A-Z ]+?)(?=\s+[a-g](?:-[a-g])?:|$)/g;
  let m;
  while ((m = re.exec(s))) {
    const start = SLOT_TIMES[m[1]][0];
    const end = SLOT_TIMES[m[2] || m[1]][1];
    out.push({ start, end, subject: m[3].trim() });
  }
  return out;
}

export function presetTimetable(section) {
  const r = RAW[section];
  if (!r) return null;
  const days = {};
  for (const d of DAYS) days[d] = parseDay(r[d]).map((x) => ({ ...x, faculty: r.faculty?.[x.subject.replace(" LAB", "")] || "", room: r.room }));
  return { section, branch: r.branch || "CSE", sem: 3, wef: "2026-09-07", room: r.room, days };
}

export const PRESET_SECTIONS = Object.keys(RAW);
