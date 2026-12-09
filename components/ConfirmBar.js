"use client";
// In-page confirmation (browser confirm() dialogs are blocked in some embedded browsers and look unprofessional).
import { useCallback, useState } from "react";

export function useConfirm() {
  const [ask, setAsk] = useState(null); // { text, action, label }
  const confirmThen = useCallback((text, action, label = "Confirm") => setAsk({ text, action, label }), []);
  const bar = ask ? (
    <div className="confirm-bar pop" role="alertdialog">
      <span className="small" style={{ flex: 1 }}>{ask.text}</span>
      <button
        className="btn sm primary"
        onClick={async () => {
          const a = ask.action;
          setAsk(null);
          await a();
        }}
      >
        {ask.label}
      </button>
      <button className="btn sm" onClick={() => setAsk(null)}>Cancel</button>
    </div>
  ) : null;
  return [confirmThen, bar];
}
