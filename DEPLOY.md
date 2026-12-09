# Deploying Smart Student Hub

The app is a single Next.js server that stores its data (accounts, doubts, chat, timetables, calendar) in a **SQLite file**. Where you host it depends on one question: **will the hosting keep that file between restarts?**

| Option | Cost | Data kept? | Best for |
|---|---|---|---|
| **A. Fly.io / Railway with a volume** (recommended) | Free tier or about $5/month | ✅ Yes | Real use by your class |
| **B. Firebase App Hosting** | Blaze (pay-as-you-go) plan, card required; light use usually stays in the free allowance | ❌ **No**, it resets on every deploy or idle restart | Demos and DTL presentations |
| **C. Any Linux VM** (college server, Google Compute Engine e2-micro, etc.) | Free–low | ✅ Yes | If you already have a server |

After **any** deployment, do the [Google Classroom step](#after-deploying-google-classroom-origin) at the end.

---

## Option A: Fly.io (recommended)

Fly runs the included `Dockerfile` and mounts a persistent volume at `/data`, where the database lives (`DB_PATH=/data/app.db`).

1. Install the CLI and log in:
   ```bash
   curl -L https://fly.io/install.sh | sh
   fly auth login
   ```
2. From the project folder, create the app without deploying yet:
   ```bash
   fly launch --no-deploy --name smart-student-hub --region sin
   ```
   (`sin` = Singapore, closest to Bengaluru. Accept the detected Dockerfile.)
3. Create a 1 GB volume and mount it. Add this to the generated `fly.toml`:
   ```bash
   fly volumes create data --size 1 --region sin
   ```
   ```toml
   [mounts]
     source = "data"
     destination = "/data"

   [build.args]
     NEXT_PUBLIC_GOOGLE_CLIENT_ID = "493061764890-cdbc9u0b0d47p6mu7p1kbmher88ge6g5.apps.googleusercontent.com"

   [http_service]
     internal_port = 3000
   ```
   Keep the app on **one machine** (`fly scale count 1`). SQLite must not be shared between machines.
4. Deploy:
   ```bash
   fly deploy
   ```
   Your site is at `https://smart-student-hub.fly.dev`.

**Railway alternative:** push the project to GitHub, create a Railway project from the repo (it detects the Dockerfile), add a **Volume** mounted at `/data`, and set the variables `DB_PATH=/data/app.db` and `NEXT_PUBLIC_GOOGLE_CLIENT_ID=<client id>`.

---

## Option B: Firebase App Hosting

> ⚠️ Firebase App Hosting runs on Cloud Run, whose disk is temporary. **Accounts, doubts, chat and calendars are wiped** whenever you redeploy or the server sleeps after being idle. Use it for demos only, unless the app is later moved to Firestore.

Requirements: a GitHub repository containing this project, and a Firebase project on the **Blaze** plan (App Hosting doesn't work on the free Spark plan).

1. Push the project to GitHub (the `.gitignore` already excludes `node_modules`, `.env*` and the database):
   ```bash
   git add -A && git commit -m "Smart Student Hub"
   git remote add origin https://github.com/<you>/smart-student-hub.git
   git push -u origin main
   ```
2. Go to **console.firebase.google.com → Add project**. You can select the existing Google Cloud project `smart-student-hub-517217` so everything stays together, then upgrade it to **Blaze**.
3. Open **Build → App Hosting → Get started**:
   - Connect GitHub and pick the repository and the `main` branch.
   - Root directory: `/`.
   - Turn on automatic rollouts if you want every push to redeploy.
4. Firebase reads the included **`apphosting.yaml`**, which:
   - limits the app to a single instance (`maxInstances: 1`),
   - stores the database at `/tmp/app.db`,
   - provides `NEXT_PUBLIC_GOOGLE_CLIENT_ID` at build time.
5. Click **Finish and deploy**. The first build takes a few minutes. Your URL looks like `https://<backend>--<project>.<region>.hosted.app`.

CLI alternative:
```bash
npm install -g firebase-tools
firebase login
firebase apphosting:backends:create --project smart-student-hub-517217
```

---

## Option C: A Linux VM

```bash
# Node 22.13+ is required (built-in node:sqlite)
git clone https://github.com/<you>/smart-student-hub.git && cd smart-student-hub
npm ci
echo 'NEXT_PUBLIC_GOOGLE_CLIENT_ID=493061764890-cdbc9u0b0d47p6mu7p1kbmher88ge6g5.apps.googleusercontent.com' > .env.local
npm run build
npm install -g pm2
DB_PATH=/var/lib/smart-student-hub/app.db pm2 start npm --name hub -- start
pm2 save && pm2 startup
```
Put Nginx or Caddy in front for HTTPS (Caddy: `your.domain { reverse_proxy localhost:3000 }`). Back up the `app.db` file regularly.

---

## After deploying: Google Classroom origin

Google only lets Classroom sign-in run from websites it knows.

1. Open the Google Cloud console → **Google Auth Platform → Clients → Web client 1** (project `smart-student-hub-517217`).
2. Under **Authorized JavaScript origins**, click **Add URI** and enter your live address exactly, with no trailing slash, e.g. `https://smart-student-hub.fly.dev`.
3. Save. Changes can take from 5 minutes to a few hours.

The consent screen is set to **Internal**, so only `@rvce.edu.in` Google accounts can connect Classroom.

## Other production notes

- Change nothing else for HTTPS: session cookies are automatically marked `Secure` in production.
- Refresh the resource library before deploying with `GITHUB_TOKEN=<token> npm run sync:resources`.
- To reset all data, delete the database file (`/data/app.db` on Fly/Railway).
