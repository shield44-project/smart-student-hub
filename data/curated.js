// Hand-picked links. YouTube entries are channel handles / playlists of well-known educators.
// Two channels requested by students (Dr. K Badarinath and "Girish Solanke") could not be located
// on YouTube during research, so they are intentionally not listed.
export const YOUTUBE = [
  { name: "Neso Academy", url: "https://www.youtube.com/@nesoacademy", tags: ["ADLD", "OS", "DSA", "CN", "TOC", "C"], why: "Crisp, exam-oriented lectures — Digital Electronics, Computer Organization, OS, Networks." },
  { name: "Engineering Funda", url: "https://www.youtube.com/@EngineeringFunda", tags: ["ADLD", "OS", "CN", "MATHS"], why: "Short numerical-solving videos; great the night before a CIE." },
  { name: "takeUforward (Striver)", url: "https://www.youtube.com/@takeUforward", tags: ["DSA", "DAA", "PLACEMENT"], why: "A2Z DSA course that pairs with Striver's sheet." },
  { name: "Gate Smashers", url: "https://www.youtube.com/@GateSmashers", tags: ["OS", "ADLD", "DBMS", "CN", "TOC"], why: "Concept + numericals (scheduling, paging, deadlocks, COA)." },
  { name: "Abdul Bari", url: "https://www.youtube.com/@abdul_bari", tags: ["DSA", "DAA"], why: "Whiteboard explanations of algorithms and data structures." },
  { name: "Jenny's Lectures CS IT", url: "https://www.youtube.com/@JennyslecturesCSIT", tags: ["DSA", "OS", "C"], why: "Step-by-step DS: linked lists, trees, heaps, hashing." },
  { name: "3Blue1Brown — Essence of Linear Algebra", url: "https://www.youtube.com/playlist?list=PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab", tags: ["MATHS"], why: "Visual intuition for vector spaces, eigenvalues and transformations." },
  { name: "CodeHelp by Babbar", url: "https://www.youtube.com/@CodeHelp", tags: ["DSA", "PLACEMENT"], why: "C++ DSA series with lots of practice problems." },
  { name: "Apna College", url: "https://www.youtube.com/@ApnaCollegeOfficial", tags: ["DSA", "C", "PLACEMENT"], why: "Beginner-friendly programming & DSA." },
  { name: "Qiskit (IBM Quantum)", url: "https://www.youtube.com/@qiskit", tags: ["QCE"], why: "Official quantum computing lectures — qubits, gates, circuits." },
  { name: "NPTEL", url: "https://www.youtube.com/@iit", tags: ["MATHS", "OS", "DSA", "ADLD", "QCE", "FOC"], why: "IIT faculty courses for every core subject." },
];

export const WEBSITES = [
  { name: "Striver's A2Z DSA Sheet", url: "https://takeuforward.org/dsa/strivers-a2z-sheet-learn-dsa-a-to-z", tags: ["DSA", "PLACEMENT"] },
  { name: "OSTEP — free OS textbook", url: "https://pages.cs.wisc.edu/~remzi/OSTEP/", tags: ["OS"] },
  { name: "VisuAlgo — animate data structures", url: "https://visualgo.net/", tags: ["DSA"] },
  { name: "CircuitVerse — digital logic simulator", url: "https://circuitverse.org/", tags: ["ADLD"] },
  { name: "MIT 18.06 Linear Algebra (Gilbert Strang)", url: "https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/", tags: ["MATHS"] },
  { name: "Khan Academy — Statistics & Probability", url: "https://www.khanacademy.org/math/statistics-probability", tags: ["MATHS"] },
  { name: "IBM Quantum Learning", url: "https://learning.quantum.ibm.com/", tags: ["QCE"] },
  { name: "GeeksforGeeks", url: "https://www.geeksforgeeks.org/", tags: ["DSA", "OS", "ADLD", "CN", "DBMS"] },
  { name: "LeetCode", url: "https://leetcode.com/", tags: ["DSA", "PLACEMENT"] },
  { name: "NPTEL courses", url: "https://nptel.ac.in/courses", tags: ["ALL"] },
  { name: "Cryptopals challenges", url: "https://cryptopals.com/", tags: ["FOC"] },
];

export const RVCE_LINKS = [
  { name: "RVCE official site", url: "http://rvce.edu.in/", note: "Circulars, department pages, exam notices" },
  { name: "RVCE Utility (resources, CGPA tools)", url: "https://rvce-utility.vercel.app/", note: "Community-built Drive resource browser" },
  { name: "RVCE DSpace (library repository)", url: "http://172.16.44.10:8080/jspui/handle/123456789/321?offset=0", note: "Works only on the campus network" },
  { name: "Grade / SGPA calculator", url: "https://github.com/shield44-project/grade-calculator", note: "Predict SGPA from CIE + expected SEE" },
  { name: "RVCE timetable generator", url: "https://github.com/AbhishekKrishna123/timetable_generator", note: "Colourful printable timetables" },
  { name: "AICTE activity points form tool", url: "https://github.com/CubeStar1/aicte-activity-points", note: "Generate activity-point forms" },
  { name: "RVCE LaTeX project report template", url: "https://github.com/rvce-latex/Project-Report-Template", note: "For EL / mini / major project reports" },
  { name: "RVCE Coding Bootkit", url: "https://github.com/codingclubrvce/RVCE-Coding-Bootkit", note: "Coding Club's roadmap for juniors" },
  { name: "RVCE Events platform", url: "https://github.com/overclocked-2124/RVCE-events", note: "Campus events project" },
  { name: "r/rvce", url: "https://www.reddit.com/r/rvce/", note: "Student community — live feed on the Community page" },
];

// Exam pattern from the official 2025-scheme syllabus book (CIE / SEE rubrics).
export const EXAM_PATTERN = {
  cie: [
    { part: "Quizzes", marks: 20, detail: "Two quizzes × 10 marks, summed." },
    { part: "Tests", marks: 40, detail: "Two regular tests + one optional improvement test, each for 50; total of 100 reduced to 40." },
    { part: "Experiential Learning (EL)", marks: 40, detail: "Part I (20) course-specific activity + Part II (20) e.g. MATLAB evaluation for Maths." },
  ],
  see: [
    { part: "Part A", marks: 10, detail: "Objective questions over the full syllabus." },
    { part: "Part B — Units I & II", marks: 36, detail: "Compulsory, 18 marks each (max three sub-divisions)." },
    { part: "Part B — Units III, IV, V", marks: 54, detail: "Internal choice (Q4/5, Q6/7, Q8/9), 18 marks each." },
  ],
};

// Advice compiled for the assistant and the "Senior Advice" wall. Written as practical guidance;
// students can add their own on the Community page.
export const SENIOR_ADVICE = [
  { topic: "CIE strategy", text: "CIE is 100 marks split as quizzes 20 + tests 40 + EL 40. EL marks are the easiest to secure — start your EL project early and document it well; don't let it become a last-week scramble." },
  { topic: "CIE strategy", text: "The improvement test is optional but it can replace a weak test. If CIE-I went badly, plan to write the improvement test instead of panicking." },
  { topic: "SEE strategy", text: "In SEE, Units I and II are compulsory (no choice) — never skip them. Units III–V have internal choice, so you can go deep on two sub-topics per unit if you're short on time." },
  { topic: "SEE strategy", text: "Previous-year question papers repeat patterns. Solve at least 3 years of SEE papers for each subject under timed conditions in the last two weeks." },
  { topic: "Attendance", text: "Track attendance subject-wise from week one. Shortage can bar you from SEE, and condonation is painful — use the timetable page to see which classes you're missing most." },
  { topic: "Labs", text: "Lab records and viva matter. Understand every lab program line by line — the SEE practical examiner often changes the input or asks for a small modification." },
  { topic: "DSA", text: "Do the 3rd-sem DSA lab programs in C first, then start Striver's A2Z sheet alongside. Linked lists, stacks/queues and trees from the syllabus are exactly the sheet's early sections." },
  { topic: "ADLD", text: "ADLD rewards practice: K-maps, Quine–McCluskey, flip-flop excitation tables, counters and Booth's multiplication. Do numericals daily instead of reading theory." },
  { topic: "OS", text: "OS numericals (CPU scheduling Gantt charts, Banker's algorithm, page replacement, disk scheduling) are guaranteed marks. Practise each type until you can finish one in under 8 minutes." },
  { topic: "Maths", text: "LAPT: Gram–Schmidt, QR, eigenvalues/diagonalization, SVD and probability distributions are high-weightage. Keep a formula sheet and revise it every Sunday." },
  { topic: "Placements", text: "CGPA is a cut-off filter for many companies — keep it above 8.5 if you can, then let projects and DSA do the talking. Start LeetCode by 4th sem, not 6th." },
  { topic: "Clubs & EL", text: "Join one technical club seriously rather than five casually. The projects you build there double as EL and resume material." },
  { topic: "Wellbeing", text: "Remedial classes after each CIE exist for a reason — attend them if a subject is slipping. Asking early is cheaper than recovering late." },
  { topic: "Wellbeing", text: "Sleep before exams beats an all-nighter. Use spaced revision (1-3-7 day gaps) through the semester so the last week is revision, not first reading." },
];
