"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api, useUser } from "../lib/client";

export default function AuthForm({ mode }) {
  const params = useSearchParams();
  const [role, setRole] = useState(params.get("role") === "teacher" ? "teacher" : "student");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const { setUser } = useUser();
  const router = useRouter();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const { user } = await api(mode === "login" ? "auth/login" : "auth/register", { method: "POST", body: { ...form, role } });
      setUser(user);
      const next = params.get("next");
      router.replace(!user.onboarded ? "/onboarding" : next || (user.role === "teacher" ? "/teacher" : "/dashboard"));
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 16 }}>
      <form onSubmit={submit} className="card pop" style={{ width: "100%", maxWidth: 420, display: "grid", gap: 14 }}>
        <Link href="/" className="row" style={{ textDecoration: "none" }}>
          <span style={{ width: 34, height: 34, border: "2px solid var(--line)", borderRadius: 10, display: "grid", placeItems: "center", background: "var(--sun)" }}>✦</span>
          <b style={{ fontFamily: "var(--font-display)" }}>Smart Student Hub</b>
        </Link>
        <h1 style={{ fontSize: "1.8rem", margin: 0 }}>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <div className="tabs" style={{ margin: 0 }} role="tablist">
          <button type="button" className={role === "student" ? "on" : ""} onClick={() => setRole("student")}>🎒 Student</button>
          <button type="button" className={role === "teacher" ? "on" : ""} onClick={() => setRole("teacher")}>🧑‍🏫 Teacher</button>
        </div>
        {mode === "register" && (
          <label className="field">Full name<input required value={form.name} onChange={set("name")} autoComplete="name" /></label>
        )}
        <label className="field">
          Email
          <input required type="email" value={form.email} onChange={set("email")} autoComplete="email" placeholder={role === "teacher" ? "name@rvce.edu.in" : "you@rvce.edu.in"} />
        </label>
        <label className="field">
          Password
          <input required type="password" minLength={6} value={form.password} onChange={set("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} />
        </label>
        {err && <div className="error">{err}</div>}
        <button className="btn primary" disabled={busy}>{busy ? <span className="spin" /> : mode === "login" ? `Log in as ${role}` : `Sign up as ${role}`}</button>
        <p className="small muted" style={{ margin: 0 }}>
          {mode === "login" ? (
            <>New here? <Link href={`/register?role=${role}`}>Create an account</Link></>
          ) : (
            <>Already have an account? <Link href={`/login?role=${role}`}>Log in</Link></>
          )}
        </p>
      </form>
    </div>
  );
}
