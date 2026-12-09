"use client";
import { useEffect, useRef, useState } from "react";
import { api, useUser, timeAgo } from "../../lib/client";
import styles from "./chat.module.css";
import { useConfirm } from "../../components/ConfirmBar";

export default function Chat() {
  const { user } = useUser();
  const [groups, setGroups] = useState(null);
  const [discover, setDiscover] = useState([]);
  const [active, setActive] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [newName, setNewName] = useState("");
  const [err, setErr] = useState("");
  const [showList, setShowList] = useState(true);
  const [confirmThen, confirmBar] = useConfirm();
  const lastId = useRef(0);
  const endRef = useRef(null);

  const loadGroups = async () => {
    const d = await api("groups");
    setGroups(d.groups);
    setDiscover(d.discover);
    setActive((a) => a ?? d.groups[0]?.id ?? null);
  };
  useEffect(() => {
    loadGroups();
  }, []);

  useEffect(() => {
    if (!active) return;
    let stop = false;
    lastId.current = 0;
    setMsgs([]);
    const poll = async () => {
      try {
        const d = await api(`messages?group=${active}&after=${lastId.current}`);
        if (stop || !d.messages.length) return;
        lastId.current = d.messages[d.messages.length - 1].id;
        setMsgs((m) => [...m, ...d.messages]);
      } catch (e) {
        setErr(e.message);
      }
    };
    poll();
    const t = setInterval(poll, 2500);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [active]);
  useEffect(() => {
    // scrollIntoView() returns a Promise in newer browsers, so never return it from the effect
    endRef.current?.scrollIntoView({ block: "end" });
  }, [msgs.length]);

  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    const body = text;
    setText("");
    await api("messages", { method: "POST", body: { group: active, body } });
    const d = await api(`messages?group=${active}&after=${lastId.current}`);
    if (d.messages.length) {
      lastId.current = d.messages[d.messages.length - 1].id;
      setMsgs((m) => [...m, ...d.messages]);
    }
  }
  async function create(e) {
    e.preventDefault();
    try {
      const { id } = await api("groups", { method: "POST", body: { name: newName } });
      setNewName("");
      await loadGroups();
      setActive(id);
    } catch (e2) {
      setErr(e2.message);
    }
  }
  async function join(id) {
    await api("groups/join", { method: "POST", body: { id } });
    await loadGroups();
    setActive(id);
  }
  async function leave() {
    confirmThen("Leave this group?", async () => {
      await api("groups/leave", { method: "POST", body: { id: active } });
      setActive(null);
      loadGroups();
    }, "Leave");
  }

  if (!user || !groups) return <p className="muted">Loading…</p>;
  const g = groups.find((x) => x.id === active);
  return (
    <div>
      <div className="page-head">
        <div>
          <span className="kicker">Auto-created for every section</span>
          <h1>Section Chat</h1>
          <p>You're automatically in your section's group. Make study groups for labs, EL projects or exam prep. Anyone in your semester can join them.</p>
        </div>
      </div>
      {confirmBar}
      {err && <div className="error" style={{ marginBottom: 10 }} onClick={() => setErr("")}>{err}</div>}
      <div className={styles.wrap}>
        <aside className={`card ${styles.side} ${showList ? "" : styles.hideMobile}`}>
          <h3>Your groups</h3>
          <div className="list">
            {groups.map((x) => (
              <button key={x.id} className={`${styles.g} ${x.id === active ? styles.on : ""}`} onClick={() => { setActive(x.id); setShowList(false); }}>
                <b>{x.kind === "section" ? "🏫 " : "👥 "}{x.name}</b>
                <span className="tiny muted">{x.members} members{x.last_at ? ` · ${timeAgo(x.last_at)}` : ""}</span>
                {x.last_body && <span className="tiny" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.last_body}</span>}
              </button>
            ))}
          </div>
          {discover.length > 0 && (
            <>
              <div className="divider" />
              <h3>Join a study group</h3>
              <div className="list">
                {discover.map((x) => (
                  <div key={x.id} className="row between small"><span>👥 {x.name} <span className="muted tiny">({x.members})</span></span><button className="btn sm" onClick={() => join(x.id)}>Join</button></div>
                ))}
              </div>
            </>
          )}
          <div className="divider" />
          <form onSubmit={create} className="row">
            <input placeholder="New group, e.g. DSA lab buddies" value={newName} onChange={(e) => setNewName(e.target.value)} style={{ flex: 1 }} />
            <button className="btn sm primary">Create</button>
          </form>
        </aside>
        <section className={`card ${styles.room} ${showList ? styles.hideMobile : ""}`}>
          {g ? (
            <>
              <header className={styles.head}>
                <button className={`btn sm ${styles.back}`} onClick={() => setShowList(true)}>←</button>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b>{g.name}</b>
                  <div className="tiny muted">{g.members} members · be kind, no spam</div>
                </div>
                {g.kind !== "section" && <button className="btn sm ghost" onClick={leave}>Leave</button>}
              </header>
              <div className={styles.msgs}>
                {msgs.map((m, i) => {
                  const showName = !m.mine && (i === 0 || msgs[i - 1].name !== m.name);
                  return (
                    <div key={m.id} className={`${styles.m} ${m.mine ? styles.mine : ""}`}>
                      {showName && <span className={styles.name}>{m.name}{m.role === "teacher" && " · 🧑‍🏫 Faculty"}</span>}
                      <div className={styles.bubble}>{m.body}</div>
                      <span className="tiny muted">{timeAgo(m.created_at)}</span>
                    </div>
                  );
                })}
                {!msgs.length && <div className="empty" style={{ margin: "auto" }}>No messages yet. Say hi to your section 👋</div>}
                <div ref={endRef} />
              </div>
              <form onSubmit={send} className={styles.composer}>
                <input placeholder="Message…" value={text} onChange={(e) => setText(e.target.value)} />
                <button className="btn primary">Send</button>
              </form>
            </>
          ) : (
            <div className="empty" style={{ margin: "auto" }}>Pick a group.</div>
          )}
        </section>
      </div>
    </div>
  );
}
