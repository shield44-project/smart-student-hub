"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, UserCtx } from "../lib/client";
import Icon from "./Icon";

const PUBLIC = ["/", "/login", "/register"];

const STUDENT_NAV = [
  ["Overview", [
    ["/dashboard", "home", "Dashboard"],
    ["/timetable", "clock", "Timetable"],
    ["/notes", "book", "Notes & Resources"],
  ]],
  ["Study", [
    ["/assistant", "spark", "Study Assistant"],
    ["/revise", "target", "Revision Planner"],
    ["/calendar", "calendar", "Academic Calendar"],
  ]],
  ["Class", [
    ["/live", "live", "Live Lecture"],
    ["/doubts", "help", "Doubts"],
    ["/feedback", "star", "Lecture Feedback"],
    ["/chat", "chat", "Section Chat"],
  ]],
];
const TEACHER_NAV = [
  ["Teaching", [
    ["/teacher", "chart", "Overview"],
    ["/live", "live", "Live Lecture"],
    ["/doubts", "help", "Student Doubts"],
    ["/feedback", "star", "Lecture Feedback"],
    ["/calendar", "calendar", "Class Calendar"],
  ]],
  ["Tools", [
    ["/notes", "book", "Resources"],
    ["/assistant", "spark", "Study Assistant"],
    ["/chat", "chat", "Section Chat"],
  ]],
];

export default function Shell({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const router = useRouter();

  const refresh = useCallback(async () => {
    try {
      const { user } = await api("me");
      setUser(user);
      return user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    setOpen(false);
  }, [path]);

  useEffect(() => {
    if (loading) return;
    if (!user && !PUBLIC.includes(path)) router.replace(`/login?next=${encodeURIComponent(path)}`);
    else if (user && !user.onboarded && path !== "/onboarding") router.replace("/onboarding");
  }, [user, loading, path, router]);

  const bare = PUBLIC.includes(path) || path === "/onboarding" || !user;
  const nav = user?.role === "teacher" ? TEACHER_NAV : STUDENT_NAV;

  async function logout() {
    await api("auth/logout", { method: "POST" });
    setUser(null);
    router.replace("/");
  }

  return (
    <UserCtx.Provider value={{ user, loading, refresh, setUser }}>
      {bare ? (
        loading && !PUBLIC.includes(path) ? <div className="main muted">Loading…</div> : children
      ) : (
        <div className="shell">
          <header className="topbar">
            <button className="btn sm" onClick={() => setOpen(true)} aria-label="Open menu">☰</button>
            <b style={{ fontFamily: "var(--font-display)" }}>Smart Student Hub</b>
            <span style={{ width: 40 }} />
          </header>
          <aside className={`side ${open ? "open" : ""}`}>
            <Link href={user.role === "teacher" ? "/teacher" : "/dashboard"} className="brand">
              <span className="brand-mark">S</span>
              <span>
                <b>Smart Student Hub</b>
                <small>RVCE · {user.role === "teacher" ? "Faculty" : `${user.branch} · Sem ${user.sem} · ${user.section}`}</small>
              </span>
            </Link>
            <nav className="nav">
              {nav.map(([label, items]) => (
                <div key={label}>
                  <div className="nav-label">{label}</div>
                  {items.map(([href, ico, text]) => (
                    <Link key={href} href={href} className={path.startsWith(href) ? "active" : ""}>
                      <Icon name={ico} size={17} />
                      {text}
                    </Link>
                  ))}
                </div>
              ))}
            </nav>
            <div className="side-foot">
              <Link href="/community" className={`side-more ${path.startsWith("/community") ? "active" : ""}`}>
                <Icon name="users" size={15} /> Community & senior tips
              </Link>
              <div className="me-chip">
                <b>{user.name}</b>
                <span className="tiny">{user.role === "teacher" ? user.department || "Faculty" : user.usn || user.email}</span>
              </div>
              <div className="row">
                <Link href="/onboarding" className="btn sm">Profile</Link>
                <button className="btn sm" onClick={logout}>Log out</button>
              </div>
            </div>
          </aside>
          {open && <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 45, background: "rgba(0,0,0,.25)" }} />}
          <main className="main">{children}</main>
        </div>
      )}
    </UserCtx.Provider>
  );
}
