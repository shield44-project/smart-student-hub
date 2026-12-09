"use client";
// Imports Google Classroom materials (Drive files, links, YouTube videos, forms) from every active
// course into the student's Notes. OAuth runs entirely in the browser with Google Identity Services;
// the access token never touches our server — only the resulting links are saved.
import { useState } from "react";
import { api } from "../lib/client";

const SCOPES = [
  "https://www.googleapis.com/auth/classroom.courses.readonly",
  "https://www.googleapis.com/auth/classroom.courseworkmaterials.readonly",
  "https://www.googleapis.com/auth/classroom.coursework.me.readonly",
  "https://www.googleapis.com/auth/classroom.announcements.readonly",
].join(" ");

function loadGis() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve();
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = resolve;
    s.onerror = () => reject(new Error("Could not load Google sign-in"));
    document.head.appendChild(s);
  });
}

async function gget(token, path) {
  const r = await fetch(`https://classroom.googleapis.com/v1/${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new Error(e.error?.message || `Classroom API ${r.status}`);
  }
  return r.json();
}

function materialsOf(item, course, kind) {
  return (item.materials || []).map((m, i) => {
    const base = { course: course.name, source: "classroom", external_id: `${item.id}:${i}`, posted_at: item.creationTime, meta: { post: item.title || item.text?.slice(0, 120) || "", from: kind, courseLink: course.alternateLink } };
    if (m.driveFile) return { ...base, title: m.driveFile.driveFile.title, url: m.driveFile.driveFile.alternateLink, kind: "drive" };
    if (m.youtubeVideo) return { ...base, title: m.youtubeVideo.title, url: m.youtubeVideo.alternateLink, kind: "youtube" };
    if (m.link) return { ...base, title: m.link.title || m.link.url, url: m.link.url, kind: "link" };
    if (m.form) return { ...base, title: m.form.title, url: m.form.formUrl, kind: "form" };
    return null;
  }).filter(Boolean);
}

export default function ClassroomImport({ onDone }) {
  const envId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
  const [clientId, setClientId] = useState(() => {
    try {
      return envId || localStorage.getItem("ssh_gclient") || "";
    } catch {
      return envId;
    }
  });
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function run() {
    if (!clientId) return setStatus("Add a Google OAuth client ID first (see setup below).");
    try {
      localStorage.setItem("ssh_gclient", clientId);
    } catch {}
    setBusy(true);
    setStatus("Opening Google sign-in…");
    try {
      await loadGis();
      const token = await new Promise((resolve, reject) => {
        const tc = window.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: SCOPES,
          callback: (r) => (r.error ? reject(new Error(r.error_description || r.error)) : resolve(r.access_token)),
          error_callback: (e) => reject(new Error(e.message || e.type || "Sign-in cancelled")),
        });
        tc.requestAccessToken();
      });
      setStatus("Fetching your courses…");
      const { courses = [] } = await gget(token, "courses?courseStates=ACTIVE&pageSize=50");
      let notes = [];
      for (const [i, c] of courses.entries()) {
        setStatus(`Reading ${c.name} (${i + 1}/${courses.length})…`);
        const [mat, work, ann] = await Promise.all([
          gget(token, `courses/${c.id}/courseWorkMaterials?pageSize=100`).catch(() => ({})),
          gget(token, `courses/${c.id}/courseWork?pageSize=100`).catch(() => ({})),
          gget(token, `courses/${c.id}/announcements?pageSize=50`).catch(() => ({})),
        ]);
        notes = notes.concat(
          ...(mat.courseWorkMaterial || []).map((x) => materialsOf(x, c, "material")),
          ...(work.courseWork || []).map((x) => materialsOf(x, c, "assignment")),
          ...(ann.announcements || []).map((x) => materialsOf(x, c, "announcement"))
        );
      }
      const r = await api("notes", { method: "POST", body: { notes } });
      setStatus(`Imported ${r.saved} materials from ${courses.length} courses ✓`);
      window.google.accounts.oauth2.revoke?.(token, () => {});
      onDone?.();
    } catch (e) {
      setStatus(`⚠️ ${e.message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card tint-mint">
      <h3>🎓 Import from Google Classroom</h3>
      <p className="small">Pulls every file, link, video and form your teachers posted in your active Classroom courses into <b>My Notes</b>. Re-run it any time to sync new posts.</p>
      {!envId && (
        <details className="small" style={{ marginBottom: 8 }}>
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>Setup (one time)</summary>
          <ol style={{ paddingLeft: 18 }}>
            <li>Open Google Cloud Console → APIs & Services, and enable the <b>Google Classroom API</b>.</li>
            <li>Create an OAuth client ID of type <b>Web application</b> and add this site's URL as an authorized JavaScript origin.</li>
            <li>Paste the client ID below, or set <code>NEXT_PUBLIC_GOOGLE_CLIENT_ID</code> for everyone.</li>
          </ol>
          <input placeholder="xxxxxxxx.apps.googleusercontent.com" value={clientId} onChange={(e) => setClientId(e.target.value.trim())} />
        </details>
      )}
      <button className="btn primary" onClick={run} disabled={busy}>{busy ? <><span className="spin" /> Syncing</> : "Connect & sync Classroom"}</button>
      {status && <p className="small" style={{ marginTop: 8, marginBottom: 0 }}>{status}</p>}
    </div>
  );
}
