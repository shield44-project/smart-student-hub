"use client";
// Tiny, safe markdown renderer (no HTML injection): headings, bold/italic, code, links, lists, tables.
import { Fragment } from "react";

function inline(text, key = 0) {
  const out = [];
  const re = /(\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|_([^_]+)_|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\))/g;
  let last = 0;
  let m;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${i++}`;
    if (m[2]) out.push(<strong key={k}>{inline(m[2], k)}</strong>);
    else if (m[3]) out.push(<em key={k}>{m[3]}</em>);
    else if (m[4]) out.push(<em key={k}>{m[4]}</em>);
    else if (m[5]) out.push(<code key={k}>{m[5]}</code>);
    else if (m[6]) out.push(<a key={k} href={m[7]} target="_blank" rel="noreferrer">{m[6]}</a>);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export default function Markdown({ text }) {
  const lines = String(text || "").split("\n");
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.startsWith("```")) {
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) buf.push(lines[i++]);
      blocks.push(<pre key={i}>{buf.join("\n")}</pre>);
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] || "")) {
      const head = l.split("|").slice(1, -1).map((x) => x.trim());
      const rows = [];
      i += 2;
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(lines[i++].split("|").slice(1, -1).map((x) => x.trim()));
      i--;
      blocks.push(
        <div key={i} className="scroll-x" style={{ margin: "8px 0" }}>
          <table className="t md-table">
            <thead><tr>{head.map((h, j) => <th key={j}>{inline(h)}</th>)}</tr></thead>
            <tbody>{rows.map((r, a) => <tr key={a}>{r.map((c, b) => <td key={b} className="mono">{inline(c)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
      continue;
    }
    const h = l.match(/^(#{1,4})\s+(.*)/);
    if (h) {
      const Tag = `h${Math.min(4, h[1].length + 1)}`;
      blocks.push(<Tag key={i} style={{ marginTop: 10 }}>{inline(h[2])}</Tag>);
      continue;
    }
    if (/^\s*[-*]\s+/.test(l)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s+/, ""));
      i--;
      blocks.push(<ul key={i} style={{ margin: "4px 0 8px", paddingLeft: 20 }}>{items.map((x, j) => <li key={j}>{inline(x, j)}</li>)}</ul>);
      continue;
    }
    if (/^\s*\d+\.\s+/.test(l)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+\.\s+/, ""));
      i--;
      blocks.push(<ol key={i} style={{ margin: "4px 0 8px", paddingLeft: 22 }}>{items.map((x, j) => <li key={j}>{inline(x, j)}</li>)}</ol>);
      continue;
    }
    if (!l.trim()) continue;
    blocks.push(<p key={i} style={{ margin: "0 0 8px" }}>{inline(l, i)}</p>);
  }
  return <Fragment>{blocks}</Fragment>;
}
