# Smart Student Hub

An academic support platform for RVCE students, built from the Design Thinking Lab "Smart Student Hub" concept. It covers anonymous doubts, verified resources, timetable, academic calendar, revision planning and lecture feedback, plus a study assistant that uses **no paid or LLM API**.

## Features

| Area | What it does |
|---|---|
| **Accounts** | Student and teacher sign-up/login (scrypt-hashed passwords, HTTP-only session cookie). Onboarding asks for name, USN, age, branch, semester and section. Sections A–F are created automatically for every branch and semester, and any other name creates that section on the fly. |
| **Study Assistant** (`/assistant`) | Runs offline in the browser. Step-by-step solvers for K-maps / Quine–McCluskey, boolean simplification, number bases, 1's/2's complement, Booth's multiplication, CPU scheduling (FCFS/SJF/SRTF/RR/Priority), page replacement (FIFO/LRU/OPT), disk scheduling, Banker's algorithm, infix→postfix/prefix, postfix evaluation, BST/heap/hashing/sorting traces, matrices (det, RREF, rank, null space, inverse, eigen, Gram–Schmidt, QR), probability (binomial, Poisson, normal, nCr), number theory (gcd, mod inverse, CRT, RSA) and derivatives. Explains syllabus concepts and answers "what's my next class?", "when is CIE-II?" and "how is CIE calculated?". It also finds notes and PYQs, pulls live r/rvce posts, and reads a **photo of a question** with OCR. **Deep mode** loads a small open model (Qwen 2.5 / Llama 3.2 / Phi 3.5) that runs *inside the browser* on WebGPU via WebLLM. It downloads once, then works offline, with no API key and no per-message cost. |
| **Notes & Resources** (`/notes`) | **Browse by unit:** Semester (1–8) → Course → Unit 1–5 / Question Papers / Labs / Textbooks, with the syllabus line for each unit. Files open in an **in-app viewer**: PDFs render in the page with pdf.js; code, Markdown and notebooks display inline; Office files use Microsoft's embed; Drive and YouTube use their embeds. Switch between **Units**, **Folders** (each source's original folder tree, like a file explorer) and **Grid** layouts. A branch filter (CSE family, AIML, ECE, BT) and an M.Tech section are included. 9,100+ unique files: RVCE Utility's live Google Drive index (`RVCE-Utility/rvce-utility-file`) plus 49 public RVCE GitHub repositories. First year follows the `shield44-project/RVCE_FIRST_YEAR_NOTES` layout (Sem 1 = Chemistry cycle, Sem 2 = Physics cycle). Public Drive PDFs are streamed through `/api/drive` so they render in-app. Search and filter by semester, type and subject. **Google Classroom sync** imports every Drive file, link, video and form from your active courses into *My Notes*. Also includes curated YouTube channels, websites, RVCE links and the official 3rd/4th-sem syllabus. |
| **Timetable** (`/timetable`) | Official 3rd-sem CSE timetables (sections A–F, CY, CD, w.e.f. 07-09-2026). Switch section in one click, and click any period to edit it, or add or remove periods. Shows a live "now" line and the current and next class, and exports to `.ics` for Google Calendar. |
| **Academic Calendar** (`/calendar`) | One-click import of the RVCE III-sem 2026-27 calendar. You can also upload **any calendar PDF or photo**: text PDFs are read with pdf.js and scanned ones with Tesseract OCR in the browser, then every date is extracted for you to review. Karnataka holidays are included. Teachers can publish dates to a whole class. Exports to `.ics`. |
| **Revision Planner** (`/revise`) | Works backwards from the next CIE-I / CIE-II / improvement test / SEE date using the syllabus units. It interleaves subjects, puts weakest topics first, reserves the last two days for PYQs and a final review, and uses spaced repetition (rate topics 1–5 → next review date). Includes daily browser reminders and `.ics` export. |
| **Live Lecture** (`/live`) | A YouTube-live-style chat for the class happening now. It opens from the timetable from 10 minutes before to 15 minutes after each period. Students post anonymously and mark posts as questions; questions are ranked by upvotes, and teachers can pin them or mark them answered. Shows the live "I'm lost" count. |
| **Anonymous Doubts** (`/doubts`) | Ask anonymously (hidden from teachers too), upvote "me too", peer answers, faculty-verified answers, and resolve. |
| **Lecture Feedback** (`/feedback`) | 20-second anonymous ratings (clarity, pace, engagement, confusing topic). Teachers see class-level averages and confusion hotspots. |
| **Live confusion meter** | An "😵 I'm lost" button on the current class. Teachers watch a live, anonymous count per class. |
| **Section Chat** (`/chat`) | A group per section, joined automatically, plus custom study groups anyone in the semester can join. |
| **Community** (`/community`) | Live r/rvce feed (hot/new/top/search, fetched on every visit), senior advice, student-shared tips, and the CIE/SEE marks breakdown. |
| **Teacher dashboard** (`/teacher`) | Open doubts, doubt hotspots by topic, the live confusion meter, feedback summary, and announcements to any class. |

## Run it

Requires **Node.js 22.13+** (uses the built-in `node:sqlite`; tested on Node 24).

```bash
npm install
npm run dev        # http://localhost:3000
```

Production: `npm run build && npm start`. Data lives in `data/app.db` (SQLite), which is created automatically. Delete it to start fresh.

**Deploying online:** see **[DEPLOY.md](DEPLOY.md)** for Fly.io/Railway (recommended, data persists), Firebase App Hosting (demo only, data resets) or a Linux VM.

### Optional configuration (`.env.local`, see `.env.example`)

- `NEXT_PUBLIC_GOOGLE_CLIENT_ID`: an OAuth **Web** client ID with the Google Classroom API enabled and your site added as an authorized JavaScript origin. Without it, each student can paste a client ID on the Notes page.
- `REDDIT_SUBREDDIT`: defaults to `rvce`.
- `DB_PATH`: alternative SQLite location.

### Refresh the resource index

```bash
GITHUB_TOKEN=<optional token> npm run sync:resources
```

This re-crawls every repository listed in `scripts/sync-resources.mjs` and rewrites `data/resources.json`. Add new senior repos to that list.

## Data sources

- Timetables: *3rd-CSE-ClassTimeTable 7-9-2026.pdf*. Academic calendar: RVCE/DA/2065/2025-26. Syllabus and CIE/SEE rubrics: the 2025-scheme syllabus book.
- Holidays: greytHR's Karnataka 2026 list (tentative; confirm with the college circular).
- Study material: public GitHub repos by RVCE students (credited on the Notes page), and the RVCE-Utility Drive index.
- YouTube: Neso Academy, Engineering Funda, takeUforward (Striver), Gate Smashers, Abdul Bari, Jenny's Lectures, 3Blue1Brown, CodeHelp, Apna College, Qiskit and NPTEL. Channels for Dr. K Badarinath and "Girish Solanke" could not be found on YouTube, so they are not listed.

## Notes and limits

- **Reddit** sometimes blocks server requests (429/403). The app then retries from the student's browser and otherwise falls back to the senior-advice wall.
- **Deep mode** needs a WebGPU browser (recent Chrome/Edge) and downloads 0.9–3.7 GB on first use.
- Chat uses 2.5-second polling, which is fine for class-sized groups. Swap in WebSockets for large deployments.
- SQLite on serverless hosts (e.g. Vercel) is not persistent, so deploy on a VM/container or point `DB_PATH` to a persistent volume.

### Local demo accounts

The local dev database used during development had two throwaway test accounts. Delete `data/app.db` to remove them, or create your own.
