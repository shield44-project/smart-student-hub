"use client";
import { createContext, useContext, useEffect, useState, useCallback } from "react";

export async function api(path, { method = "GET", body } = {}) {
  const r = await fetch(`/api/${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || `Request failed (${r.status})`);
  return data;
}

export const UserCtx = createContext({ user: null, loading: true, refresh: async () => {} });
export const useUser = () => useContext(UserCtx);

export function useApi(path, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    try {
      setData(await api(path));
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, error, loading, reload: load, setData };
}

// ---- date helpers (local time, ISO yyyy-mm-dd) ----
export const iso = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};
export const parseISO = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const daysBetween = (a, b) => Math.round((parseISO(iso(b)) - parseISO(iso(a))) / 864e5);
export const fmtDate = (s, opts = { day: "numeric", month: "short" }) => parseISO(s).toLocaleDateString("en-IN", opts);
export const DAY_KEYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
export const toMin = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
export const fmtTime = (t) => {
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};
export const timeAgo = (s) => {
  const d = new Date(s.includes("T") ? s : s.replace(" ", "T") + "Z");
  const sec = Math.round((Date.now() - d) / 1000);
  if (sec < 60) return "just now";
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  return `${Math.floor(sec / 86400)}d ago`;
};

export const SUBJECT_COLORS = {
  MATHS: "sky", DSA: "mint", "DSA LAB": "mint", ADLD: "peach", "ADLD LAB": "peach", OS: "lilac", QCE: "rose", FOC: "rose",
  BASKET: "sun", "BRIDGE COURSE": "sky", "DTL LAB": "sun", EL: "sun", COUNSELLING: "ink", LUNCH: "",
};

export const BRANCHES = ["CSE", "CSE-CY", "CSE-CD", "CSE-AIML", "ISE", "ECE", "EEE", "ETE", "EIE", "ME", "CV", "CH", "BT", "IEM", "AS"];
