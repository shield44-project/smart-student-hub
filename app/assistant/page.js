"use client";
import { useEffect, useRef, useState } from "react";
import Markdown from "../../components/Markdown";
import { api, useUser } from "../../lib/client";
import { getRedditFeed } from "../../lib/redditClient";
import { answer, SUGGESTIONS } from "../../lib/tutor/engine";
import { MODELS, loadModel, streamAnswer, webgpuSupported, isLoaded } from "../../lib/tutor/llm";
import { SOLVER_EXAMPLES } from "../../lib/tutor/solvers";
import styles from "./assistant.module.css";

const STORE = "ssh_chat_v1";

export default function Assistant() {
  const { user } = useUser();
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [deep, setDeep] = useState(false);
  const [model, setModel] = useState(MODELS[0].id);
  const [loadState, setLoadState] = useState({ status: "idle", text: "" });
  const [ctx, setCtx] = useState({});
  const [ocrBusy, setOcrBusy] = useState("");
  const endRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || "[]");
      if (Array.isArray(saved)) setMsgs(saved.slice(-40));
    } catch {}
    Promise.all([api("timetable").catch(() => null), api("events").catch(() => null)]).then(([tt, ev]) =>
      setCtx({ timetable: tt?.timetable, events: ev?.events || [], holidays: ev?.holidays || [] })
    );
  }, []);
  const restored = useRef(false);
  useEffect(() => {
    if (!restored.current) {
      // skip the first run so the empty initial state doesn't overwrite saved history
      restored.current = msgs.length > 0 || restored.current;
      if (!msgs.length) return;
    }
    try {
      localStorage.setItem(STORE, JSON.stringify(msgs.slice(-40)));
    } catch {}
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs]);

  async function enableDeep() {
    if (!webgpuSupported()) {
      setLoadState({ status: "error", text: "This browser has no WebGPU. Use a recent Chrome or Edge on desktop or Android. The offline tutor still works without it." });
      return;
    }
    setLoadState({ status: "loading", text: "Starting…" });
    try {
      await loadModel(model, (p) => setLoadState({ status: "loading", text: p.text, progress: p.progress }));
      setLoadState({ status: "ready", text: "Model ready, running locally on your GPU." });
      setDeep(true);
    } catch (e) {
      setLoadState({ status: "error", text: `Could not load the model: ${e.message}` });
    }
  }

  async function send(textArg) {
    const text = (textArg ?? input).trim();
    if (!text || busy) return;
    setInput("");
    const history = msgs.filter((m) => m.role !== "system").slice(-6).map((m) => ({ role: m.role, content: m.text.slice(0, 1200) }));
    setMsgs((m) => [...m, { role: "user", text }]);
    setBusy(true);
    try {
      const res = await answer(text, { ...ctx, user, fetchJSON: (p) => api(p), fetchReddit: getRedditFeed });
      const useLLM = deep && isLoaded() && ["explain", "fallback", "solution"].includes(res.kind) && !/^(explain|define)?\s*$/.test(text);
      if (!useLLM) {
        setMsgs((m) => [...m, { role: "assistant", text: res.text, kind: res.kind }]);
      } else {
        const lead = res.kind === "solution" ? res.text + "\n\n---\n\n**Deep mode explanation**\n\n" : "";
        setMsgs((m) => [...m, { role: "assistant", text: lead + "…", kind: "deep" }]);
        let acc = "";
        for await (const d of streamAnswer({ question: text, context: res.context, history, profile: user })) {
          acc += d;
          setMsgs((m) => [...m.slice(0, -1), { role: "assistant", text: lead + acc, kind: "deep" }]);
        }
      }
    } catch (e) {
      setMsgs((m) => [...m, { role: "assistant", text: `⚠️ ${e.message}`, kind: "error" }]);
    } finally {
      setBusy(false);
    }
  }

  async function onImage(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setOcrBusy("Reading the question…");
    try {
      const { extractText } = await import("../../lib/ocr");
      const txt = (await extractText(f, setOcrBusy)).replace(/\n{2,}/g, "\n").trim();
      setInput(txt.slice(0, 1500));
      setOcrBusy("");
    } catch (err) {
      setOcrBusy(`OCR failed: ${err.message}`);
    }
  }

  return (
    <div className={styles.wrap}>
      <div className="page-head" style={{ marginBottom: 12 }}>
        <div>
          <span className="kicker">No API · runs in your browser</span>
          <h1>Study Assistant</h1>
          <p>Ask doubts, paste numericals, or snap a photo of a question. Solvers and notes work offline. Deep mode adds an AI model that runs on your own device.</p>
        </div>
        <div className="row">
          {msgs.length > 0 && <button className="btn sm" onClick={() => setMsgs([])}>Clear chat</button>}
        </div>
      </div>

      <div className={styles.layout}>
        <section className={`card ${styles.chat}`}>
          <div className={styles.thread}>
            {msgs.length === 0 && (
              <div className={styles.empty}>
                <div style={{ fontSize: 42 }}>🤖</div>
                <h2>Hi {user?.name?.split(" ")[0] || "there"}, what are we studying?</h2>
                <div className={styles.chips}>
                  {SUGGESTIONS.map((s) => (
                    <button key={s} className="pill" onClick={() => send(s)}>{s}</button>
                  ))}
                </div>
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={`${styles.msg} ${m.role === "user" ? styles.me : styles.bot} pop`}>
                {m.role === "user" ? <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{m.text}</p> : <Markdown text={m.text} />}
                {m.kind === "deep" && <span className="tiny muted">⚡ generated on-device</span>}
              </div>
            ))}
            {busy && msgs[msgs.length - 1]?.role === "user" && (
              <div className={`${styles.msg} ${styles.bot}`}><span className="spin" /> thinking…</div>
            )}
            <div ref={endRef} />
          </div>
          <form
            className={styles.composer}
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <button type="button" className="btn" title="Photo or PDF of a question" onClick={() => fileRef.current?.click()}>📷</button>
            <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden onChange={onImage} />
            <textarea
              rows={1}
              value={input}
              placeholder="Ask anything… e.g. “LRU reference string 7 0 1 2 0 3 0 4 frames 3”"
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <button className="btn primary" disabled={busy || !input.trim()}>Send</button>
          </form>
          {ocrBusy && <div className="tiny muted" style={{ padding: "0 14px 10px" }}>{ocrBusy}</div>}
        </section>

        <aside className="stack">
          <div className={`card ${deep ? "tint-mint" : "tint-lilac"}`}>
            <h3>⚡ Deep mode</h3>
            <p className="small">Runs a small open-source model <b>inside your browser</b> with WebGPU. It downloads once, then works offline. No API, no cost, and your questions stay on your device.</p>
            <select value={model} onChange={(e) => setModel(e.target.value)} disabled={loadState.status === "loading"}>
              {MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            <div className="row" style={{ marginTop: 10 }}>
              {!deep ? (
                <button className="btn primary sm" onClick={enableDeep} disabled={loadState.status === "loading"}>
                  {loadState.status === "loading" ? <><span className="spin" /> Loading</> : "Load model"}
                </button>
              ) : (
                <button className="btn sm" onClick={() => setDeep(false)}>Turn off</button>
              )}
              {deep && <span className="pill mint">ON</span>}
            </div>
            {loadState.text && <p className="tiny" style={{ marginTop: 8 }}>{loadState.text}</p>}
            {loadState.status === "loading" && loadState.progress != null && <div className="bar"><i style={{ width: `${Math.round(loadState.progress * 100)}%` }} /></div>}
          </div>
          <div className="card">
            <h3>🧮 Try a solver</h3>
            <div className="stack">
              {SOLVER_EXAMPLES.slice(0, 9).map((s) => (
                <button key={s} className={styles.example} onClick={() => send(s)}>{s}</button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
