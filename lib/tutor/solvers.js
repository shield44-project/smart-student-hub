// Deterministic step-by-step solvers for the problem types that show up in RVCE 3rd/4th sem
// CIE & SEE papers. Everything runs in the browser — no external API.
// Each solver: { id, title, test(text) -> boolean, solve(text) -> markdown string | null }

const nums = (s) => (String(s).match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
const ints = (s) => (String(s).match(/-?\d+/g) || []).map(Number);
const lower = (s) => s.toLowerCase();
const table = (head, rows) =>
  `| ${head.join(" | ")} |\n| ${head.map(() => "---").join(" | ")} |\n` + rows.map((r) => `| ${r.join(" | ")} |`).join("\n");
const avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const r2 = (x) => Math.round(x * 100) / 100;

// grab "label: 1 2 3" / "label = [1,2,3]" / "label (1,2,3)" lists
function listAfter(text, labels) {
  for (const l of labels) {
    const re = new RegExp(`${l}(?:\\s*(?:times?|values?|list|string|sequence|queue))?\\s*(?:\\(\\w+\\))?\\s*(?:is|are|=|:|of)?\\s*[\\[({]?\\s*((?:-?\\d+(?:\\.\\d+)?[\\s,;]*)+)`, "i");
    const m = text.match(re);
    if (m) return nums(m[1]);
  }
  return null;
}
function numAfter(text, labels) {
  for (const l of labels) {
    const m = text.match(new RegExp(`${l}\\s*(?:size|value|number|count|of|=|:|is)?\\s*(?:=|:|is)?\\s*(-?\\d+)`, "i"));
    if (m) return Number(m[1]);
  }
  return null;
}
function matrixAfter(text, label) {
  const i = text.toLowerCase().indexOf(label);
  if (i < 0) return null;
  const rest = text.slice(i + label.length);
  const m = rest.match(/\[\s*\[[\s\S]*?\]\s*\]/);
  if (m && rest.indexOf(m[0]) < 40) {
    try {
      return JSON.parse(m[0].replace(/;/g, ","));
    } catch {
      /* fallthrough */
    }
  }
  const m2 = rest.match(/^[\s:=]*((?:-?\d+[ ,]*)+(?:;\s*(?:-?\d+[ ,]*)+)+)/);
  if (m2) return m2[1].split(";").map((r) => ints(r));
  return null;
}

// ------------------------------------------------------------------ number systems
const BASES = { binary: 2, bin: 2, octal: 8, oct: 8, decimal: 10, dec: 10, hexadecimal: 16, hex: 16 };
function divisionSteps(n, b) {
  const rows = [];
  let x = n;
  if (x === 0) return "0";
  while (x > 0) {
    rows.push([x, b, Math.floor(x / b), (x % b).toString(b).toUpperCase()]);
    x = Math.floor(x / b);
  }
  return table(["Number", "÷", "Quotient", "Remainder"], rows) + "\n\nRead the remainders **bottom → top**.";
}
const baseConvert = {
  id: "base",
  title: "Number system conversion",
  test: (t) => /(convert|to|in|into)\s+(binary|octal|decimal|hex|hexadecimal)\b/i.test(t) && /(binary|octal|decimal|hex|0x|0b|\(\w+\)\s*\d{1,2})/i.test(t) && !/complement/i.test(t),
  solve(t) {
    const target = BASES[(t.match(/(?:to|in|into)\s+(binary|octal|decimal|hexadecimal|hex)\b/i) || [])[1]?.toLowerCase()];
    let from = 10;
    let token = null;
    let m;
    if ((m = t.match(/0x([0-9a-f]+(?:\.[0-9a-f]+)?)/i))) [from, token] = [16, m[1]];
    else if ((m = t.match(/0b([01]+(?:\.[01]+)?)/i))) [from, token] = [2, m[1]];
    else if ((m = t.match(/\(?([0-9a-f.]+)\)?\s*(?:_|base\s*)?\(?(2|8|10|16)\)?(?!\d)/i)) && /[()_]|base/.test(m[0])) [from, token] = [Number(m[2]), m[1]];
    else if ((m = t.match(/([0-9a-f.]+)\s+(?:from\s+)?(binary|octal|decimal|hexadecimal|hex)\b/i))) [from, token] = [BASES[m[2].toLowerCase()], m[1]];
    else if ((m = t.match(/(binary|octal|decimal|hexadecimal|hex)\s+(?:number\s+)?([0-9a-f.]+)/i))) [from, token] = [BASES[m[1].toLowerCase()], m[2]];
    else if ((m = t.match(/\b(\d+(?:\.\d+)?)\b/))) token = m[1];
    if (!token || !target) return null;
    const [ip, fp = ""] = token.split(".");
    const intVal = parseInt(ip, from);
    if (Number.isNaN(intVal)) return null;
    let fracVal = 0;
    for (let i = 0; i < fp.length; i++) fracVal += parseInt(fp[i], from) / from ** (i + 1);
    const total = intVal + fracVal;
    let out = `**(${token})₍${from}₎ → base ${target}**\n\n`;
    if (from !== 10) {
      const digits = ip.toUpperCase().split("");
      out += `Step 1 — expand by positional weights:\n\n${digits.map((d, i) => `${d}×${from}^${digits.length - 1 - i}`).join(" + ")}${fp ? " + " + fp.split("").map((d, i) => `${d}×${from}^-${i + 1}`).join(" + ") : ""} = **${total}** (decimal)\n\n`;
    }
    if (target !== 10) {
      if (from === 2 && (target === 8 || target === 16)) {
        const g = target === 8 ? 3 : 4;
        const padded = ip.padStart(Math.ceil(ip.length / g) * g, "0");
        const groups = padded.match(new RegExp(`.{${g}}`, "g"));
        out += `Shortcut — group bits in ${g}s from the right: ${groups.join(" ")} → ${groups.map((x) => parseInt(x, 2).toString(target).toUpperCase()).join(" ")}\n\n`;
      } else {
        out += `Step ${from !== 10 ? 2 : 1} — repeated division of the integer part by ${target}:\n\n${divisionSteps(intVal, target)}\n\n`;
      }
      let res = intVal.toString(target).toUpperCase();
      if (fracVal > 0) {
        let f = fracVal;
        let s = "";
        const rows = [];
        for (let i = 0; i < 8 && f > 1e-12; i++) {
          const p = f * target;
          const d = Math.floor(p);
          rows.push([r2(f), `× ${target}`, r2(p), d.toString(target).toUpperCase()]);
          s += d.toString(target).toUpperCase();
          f = p - d;
        }
        out += `Fraction part — repeated multiplication (read digits top → bottom):\n\n${table(["Fraction", "", "Product", "Digit"], rows)}\n\n`;
        res += "." + s;
      }
      out += `**Answer: (${res})₍${target}₎**`;
    } else out += `**Answer: ${total}**`;
    return out;
  },
};

const complement = {
  id: "complement",
  title: "1's / 2's complement",
  test: (t) => /(1'?s|2'?s|one'?s|two'?s|ones|twos)\s*complement/i.test(t),
  solve(t) {
    const bitsM = t.match(/(\d+)\s*-?\s*bits?/i);
    const n = ints(t.replace(/(\d+)\s*-?\s*bits?/i, "").replace(/[12]'?s\s*complement/i, ""))[0];
    if (n == null) return null;
    const bits = bitsM ? Number(bitsM[1]) : Math.max(8, Math.abs(n).toString(2).length + 1);
    const mag = Math.abs(n).toString(2).padStart(bits, "0");
    const ones = mag.split("").map((b) => (b === "1" ? "0" : "1")).join("");
    const twos = ((parseInt(ones, 2) + 1) % 2 ** bits).toString(2).padStart(bits, "0");
    return `**${n} in ${bits}-bit representation**\n\n- |${n}| in binary: \`${mag}\`\n- 1's complement (flip every bit): \`${ones}\`\n- 2's complement (1's complement + 1): \`${twos}\`\n\n${n < 0 ? `So **${n}** is stored as \`${twos}\` in 2's complement.` : `A positive number is stored as is: \`${mag}\`. The complements above represent **-${n}**.`}\n\nRange of ${bits}-bit 2's complement: −${2 ** (bits - 1)} to +${2 ** (bits - 1) - 1}.`;
  },
};

// ------------------------------------------------------------------ Boolean minimization (Quine–McCluskey)
const VARS = "ABCDEFGH";
function qm(minterms, dcs, nv) {
  const all = [...new Set([...minterms, ...dcs])].sort((a, b) => a - b);
  if (!minterms.length) return { primes: [], chosen: [], expr: "0", steps: [] };
  if (all.length === 2 ** nv && minterms.length) return { primes: [{ bits: "-".repeat(nv), covers: all }], chosen: [{ bits: "-".repeat(nv), covers: all }], expr: "1", steps: [] };
  let groups = all.map((m) => ({ bits: m.toString(2).padStart(nv, "0"), covers: [m], used: false }));
  const primes = [];
  const steps = [];
  while (groups.length) {
    const next = [];
    const seen = new Set();
    for (let i = 0; i < groups.length; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        const a = groups[i].bits;
        const b = groups[j].bits;
        let diff = -1;
        let count = 0;
        for (let k = 0; k < nv; k++) if (a[k] !== b[k]) { count++; diff = k; }
        if (count === 1 && a.replace(/[01]/g, "x") === b.replace(/[01]/g, "x")) {
          const bits = a.slice(0, diff) + "-" + a.slice(diff + 1);
          groups[i].used = groups[j].used = true;
          if (!seen.has(bits)) {
            seen.add(bits);
            next.push({ bits, covers: [...new Set([...groups[i].covers, ...groups[j].covers])].sort((x, y) => x - y), used: false });
          }
        }
      }
    }
    for (const g of groups) if (!g.used && !primes.some((p) => p.bits === g.bits)) primes.push(g);
    if (next.length) steps.push(next.map((g) => `m(${g.covers.join(",")}) → ${g.bits}`));
    groups = next;
  }
  // prime implicant chart
  const need = new Set(minterms);
  const chosen = [];
  const essentials = [];
  for (const m of minterms) {
    const cov = primes.filter((p) => p.covers.includes(m));
    if (cov.length === 1 && !chosen.includes(cov[0])) {
      chosen.push(cov[0]);
      essentials.push(cov[0]);
    }
  }
  for (const p of chosen) p.covers.forEach((m) => need.delete(m));
  // Petrick-lite: exhaustive search over remaining primes for minimum cover (small inputs), else greedy
  const rest = primes.filter((p) => !chosen.includes(p) && p.covers.some((m) => need.has(m)));
  if (need.size) {
    let best = null;
    if (rest.length <= 14) {
      for (let mask = 1; mask < 1 << rest.length; mask++) {
        const pick = rest.filter((_, i) => mask & (1 << i));
        if (best && pick.length > best.length) continue;
        const cov = new Set(pick.flatMap((p) => p.covers));
        if ([...need].every((m) => cov.has(m))) {
          const lit = pick.reduce((s, p) => s + p.bits.replace(/-/g, "").length, 0);
          if (!best || pick.length < best.length || lit < best.lit) best = Object.assign(pick, { lit });
        }
      }
    } else {
      best = [];
      const left = new Set(need);
      while (left.size) {
        const p = rest.reduce((a, b) => (b.covers.filter((m) => left.has(m)).length > (a?.covers.filter((m) => left.has(m)).length || 0) ? b : a), null);
        best.push(p);
        p.covers.forEach((m) => left.delete(m));
      }
    }
    chosen.push(...best);
  }
  const term = (bits) => bits.split("").map((c, i) => (c === "-" ? "" : c === "1" ? VARS[i] : VARS[i] + "′")).join("") || "1";
  return { primes, chosen, essentials, expr: chosen.map((p) => term(p.bits)).join(" + "), term, steps };
}
function qmReport(minterms, dcs, nv, label = "F") {
  const r = qm(minterms, dcs, nv);
  const vars = VARS.slice(0, nv).split("").join(", ");
  let out = `**${label}(${vars}) = Σm(${minterms.join(", ")})${dcs.length ? ` + d(${dcs.join(", ")})` : ""}**\n\n`;
  if (r.expr === "0" || r.expr === "1") return out + `**Minimal SOP: ${label} = ${r.expr}**`;
  out += `**Step 1 — group & combine minterms (Quine–McCluskey):**\n\n`;
  r.steps.forEach((s, i) => (out += `Pass ${i + 1}: ${s.slice(0, 16).join(" · ")}${s.length > 16 ? " …" : ""}\n\n`));
  out += `**Step 2 — prime implicants:**\n\n${table(["Prime implicant", "Bits", "Covers"], r.primes.map((p) => [r.term(p.bits), p.bits, p.covers.join(", ")]))}\n\n`;
  out += `**Step 3 — essential prime implicants:** ${r.essentials.length ? r.essentials.map((p) => r.term(p.bits)).join(", ") : "none"}\n\n`;
  out += `**Minimal SOP: ${label} = ${r.expr}**`;
  return out;
}
function parseMinterms(t) {
  const sig = t.match(/(?:Σ|sum|∑|\bm)\s*m?\s*\(([\d,\s]+)\)/i) || t.match(/minterms?\s*(?:are|=|:)?\s*\(?([\d,\s]+)\)?/i);
  const pi = t.match(/(?:Π|∏|prod|product|\bM)\s*M?\s*\(([\d,\s]+)\)/) || t.match(/maxterms?\s*(?:are|=|:)?\s*\(?([\d,\s]+)\)?/i);
  const dc = t.match(/(?:\+\s*)?(?:\bd|dc|don'?t\s*cares?|φ|Σd)\s*(?:are|=|:)?\s*\(([\d,\s]+)\)/i);
  const fv = t.match(/f\s*\(([a-z](?:\s*,\s*[a-z])*)\)/i);
  return {
    minterms: sig ? ints(sig[1]) : null,
    maxterms: pi ? ints(pi[1]) : null,
    dcs: dc ? ints(dc[1]) : [],
    nvars: fv ? fv[1].split(",").length : null,
  };
}
const kmap = {
  id: "kmap",
  title: "K-map / Quine–McCluskey minimization",
  test: (t) => /(Σ|∑|Π|∏|sum\s*of\s*minterms|minterm|maxterm|\bm\s*\(\s*\d)/i.test(t),
  solve(t) {
    const p = parseMinterms(t);
    let { minterms, maxterms, dcs, nvars } = p;
    const maxIdx = Math.max(...(minterms || maxterms || [0]), ...dcs, 1);
    const nv = nvars || Math.max(2, Math.ceil(Math.log2(maxIdx + 1)));
    if (nv > 8) return null;
    const universe = [...Array(2 ** nv).keys()];
    if (!minterms && maxterms) minterms = universe.filter((m) => !maxterms.includes(m) && !dcs.includes(m));
    if (!minterms) return null;
    let out = qmReport(minterms, dcs, nv);
    if (/\bpos\b|product of sums|Π|∏|maxterm/i.test(t)) {
      const zeros = universe.filter((m) => !minterms.includes(m) && !dcs.includes(m));
      const r = qm(zeros, dcs, nv);
      const pos = r.chosen.map((p) => "(" + p.bits.split("").map((c, i) => (c === "-" ? null : c === "0" ? VARS[i] : VARS[i] + "′")).filter(Boolean).join(" + ") + ")").join("");
      out += `\n\n**POS form:** group the 0s → F′ = ${r.expr}, then apply De Morgan:\n\n**F = ${pos || "1"}**`;
    }
    return out;
  },
};

// boolean expression → truth table → minimize
function parseBool(expr) {
  const src = expr.replace(/\s+/g, "").replace(/·|\*|&|\./g, "&").replace(/\+|\|/g, "|").replace(/’|′|`/g, "'").replace(/⊕/g, "^").replace(/¬|~|!/g, "!");
  const vars = [...new Set(src.match(/[A-Z]/g) || [])].sort();
  let i = 0;
  const peek = () => src[i];
  function primary() {
    let node;
    if (peek() === "!") {
      i++;
      node = { op: "not", a: primary() };
    } else if (peek() === "(") {
      i++;
      node = orExpr();
      if (peek() !== ")") throw new Error("Missing )");
      i++;
    } else if (/[A-Z]/.test(peek() || "")) node = { v: src[i++] };
    else if (peek() === "0" || peek() === "1") node = { c: src[i++] === "1" };
    else throw new Error(`Unexpected '${peek() ?? "end"}'`);
    while (peek() === "'") {
      i++;
      node = { op: "not", a: node };
    }
    return node;
  }
  function andExpr() {
    let n = primary();
    while (peek() === "&" || /[A-Z(!01]/.test(peek() || "")) {
      if (peek() === "&") i++;
      n = { op: "and", a: n, b: primary() };
    }
    return n;
  }
  function xorExpr() {
    let n = andExpr();
    while (peek() === "^") {
      i++;
      n = { op: "xor", a: n, b: andExpr() };
    }
    return n;
  }
  function orExpr() {
    let n = xorExpr();
    while (peek() === "|") {
      i++;
      n = { op: "or", a: n, b: xorExpr() };
    }
    return n;
  }
  const tree = orExpr();
  if (i < src.length) throw new Error(`Unexpected '${src[i]}'`);
  const ev = (n, env) =>
    "v" in n ? env[n.v] : "c" in n ? n.c : n.op === "not" ? !ev(n.a, env) : n.op === "and" ? ev(n.a, env) && ev(n.b, env) : n.op === "or" ? ev(n.a, env) || ev(n.b, env) : ev(n.a, env) !== ev(n.b, env);
  return { vars, ev: (env) => ev(tree, env) };
}
const boolSimplify = {
  id: "bool",
  title: "Boolean expression simplification",
  test: (t) => /(simplify|minimi[sz]e|truth table|reduce)/i.test(t) && /[A-D]\s*['′’+·]|[A-D]{2,}|\([A-D]/.test(t) && !/Σ|∑|minterm/i.test(t),
  solve(t) {
    const m = t.match(/(?:=|:|simplify|minimi[sz]e|reduce|truth table (?:for|of))\s*([A-Z01'′’`+·.*&|^⊕!~()\s]+)$/i) || t.match(/([A-Z][A-Z01'′’`+·.*&|^⊕!~()\s]{2,})/);
    if (!m) return null;
    const exprText = m[1].trim().replace(/[a-z]/g, "");
    let p;
    try {
      p = parseBool(exprText);
    } catch (e) {
      return `I couldn't parse \`${exprText}\` (${e.message}). Use A B C D, ' for NOT, + for OR, juxtaposition or . for AND, ^ for XOR.`;
    }
    const nv = p.vars.length;
    if (!nv || nv > 6) return null;
    const minterms = [];
    const rows = [];
    for (let k = 0; k < 2 ** nv; k++) {
      const env = {};
      p.vars.forEach((v, j) => (env[v] = Boolean((k >> (nv - 1 - j)) & 1)));
      const y = p.ev(env) ? 1 : 0;
      if (y) minterms.push(k);
      rows.push([k, ...p.vars.map((v) => (env[v] ? 1 : 0)), y]);
    }
    const r = qm(minterms, [], nv);
    const rename = (s) => s.replace(/[A-H]/g, (c) => p.vars[VARS.indexOf(c)] || c);
    return `**Expression:** ${exprText}\n\n**Truth table**\n\n${table(["m", ...p.vars, "F"], rows)}\n\nMinterms: Σm(${minterms.join(", ") || "—"})\n\n**Simplified: F = ${rename(r.expr)}**`;
  },
};

// ------------------------------------------------------------------ CPU scheduling
function parseProcesses(t) {
  let at = listAfter(t, ["arrival", "\\bat\\b"]);
  let bt = listAfter(t, ["burst", "\\bbt\\b", "service", "execution"]);
  let pr = listAfter(t, ["priority", "priorities"]);
  if (!bt) {
    // table form: "P1 0 5 2" per line
    const rows = [...t.matchAll(/p\s*(\d+)\s*[,:]?\s*(\d+)\s*[,\s]\s*(\d+)(?:\s*[,\s]\s*(\d+))?/gi)];
    if (rows.length >= 2) {
      at = rows.map((r) => Number(r[2]));
      bt = rows.map((r) => Number(r[3]));
      if (rows.every((r) => r[4] != null)) pr = rows.map((r) => Number(r[4]));
    }
  }
  if (!bt) return null;
  at = at && at.length === bt.length ? at : bt.map(() => 0);
  return bt.map((b, i) => ({ id: `P${i + 1}`, at: at[i], bt: b, pr: pr?.[i] ?? 0, rem: b }));
}
function schedule(procs, algo, q = 2) {
  const P = procs.map((p) => ({ ...p }));
  const gantt = [];
  let time = 0;
  const done = [];
  const push = (id, s, e) => {
    const last = gantt[gantt.length - 1];
    if (last && last.id === id && last.e === s) last.e = e;
    else gantt.push({ id, s, e });
  };
  const preemptive = ["SRTF", "PPRIORITY", "RR"].includes(algo);
  if (algo === "RR") {
    const queue = [];
    const arrived = new Set();
    const admit = (upTo) => P.filter((p) => p.at <= upTo && !arrived.has(p.id)).sort((a, b) => a.at - b.at).forEach((p) => { arrived.add(p.id); queue.push(p); });
    admit(time);
    while (done.length < P.length) {
      if (!queue.length) {
        time = Math.min(...P.filter((p) => !arrived.has(p.id)).map((p) => p.at));
        push("idle", gantt.length ? gantt[gantt.length - 1].e : 0, time);
        admit(time);
        continue;
      }
      const p = queue.shift();
      if (p.rt == null) p.rt = time - p.at;
      const run = Math.min(q, p.rem);
      push(p.id, time, time + run);
      time += run;
      p.rem -= run;
      admit(time);
      if (p.rem > 0) queue.push(p);
      else {
        p.ct = time;
        done.push(p);
      }
    }
  } else {
    while (done.length < P.length) {
      const ready = P.filter((p) => p.at <= time && p.rem > 0);
      if (!ready.length) {
        const nt = Math.min(...P.filter((p) => p.rem > 0).map((p) => p.at));
        push("idle", time, nt);
        time = nt;
        continue;
      }
      const key = { FCFS: (p) => [p.at], SJF: (p) => [p.bt, p.at], SRTF: (p) => [p.rem, p.at], PRIORITY: (p) => [p.pr, p.at], PPRIORITY: (p) => [p.pr, p.at] }[algo];
      ready.sort((a, b) => {
        const ka = key(a);
        const kb = key(b);
        for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i];
        return Number(a.id.slice(1)) - Number(b.id.slice(1));
      });
      const p = ready[0];
      if (p.rt == null) p.rt = time - p.at;
      let run = p.rem;
      if (preemptive) {
        const nextArr = P.filter((x) => x.at > time && x.rem > 0).map((x) => x.at);
        if (nextArr.length) run = Math.min(run, Math.min(...nextArr) - time);
      }
      push(p.id, time, time + run);
      time += run;
      p.rem -= run;
      if (p.rem === 0) {
        p.ct = time;
        done.push(p);
      }
    }
  }
  for (const p of P) {
    p.tat = p.ct - p.at;
    p.wt = p.tat - p.bt;
  }
  return { P, gantt };
}
const ALGOS = [
  ["RR", /round\s*robin|\brr\b|quantum|time\s*slice/i, "Round Robin"],
  ["SRTF", /srtf|srjf|shortest\s*remaining|preemptive\s*sjf|sjf\s*\(?preemptive/i, "SRTF (preemptive SJF)"],
  ["PPRIORITY", /preemptive\s*priority|priority\s*\(?preemptive/i, "Preemptive Priority"],
  ["PRIORITY", /priority/i, "Priority (non-preemptive, lower number = higher priority)"],
  ["SJF", /sjf|shortest\s*job/i, "SJF (non-preemptive)"],
  ["FCFS", /fcfs|first\s*come|fifo/i, "FCFS"],
];
const cpu = {
  id: "cpu",
  title: "CPU scheduling",
  test: (t) => /(burst|scheduling|gantt|round robin|fcfs|sjf|srtf|waiting time|turnaround)/i.test(t) && /\d/.test(t) && !/page|frame|disk|cylinder|track/i.test(t),
  solve(t) {
    const procs = parseProcesses(t);
    if (!procs || procs.length < 2) return null;
    const q = numAfter(t, ["quantum", "time slice", "time quantum", "tq"]) || 2;
    let algos = ALGOS.filter(([, re]) => re.test(t));
    if (algos.some((a) => a[0] === "PPRIORITY")) algos = algos.filter((a) => a[0] !== "PRIORITY");
    if (algos.some((a) => a[0] === "SRTF")) algos = algos.filter((a) => a[0] !== "SJF");
    if (!algos.length) algos = ALGOS.filter(([k]) => ["FCFS", "SJF", "SRTF", "RR"].includes(k));
    let out = `**Processes**\n\n${table(["Process", "Arrival", "Burst", ...(algos.some((a) => a[0].includes("PRIORITY")) ? ["Priority"] : [])], procs.map((p) => [p.id, p.at, p.bt, ...(algos.some((a) => a[0].includes("PRIORITY")) ? [p.pr] : [])]))}\n`;
    const summary = [];
    for (const [k, , name] of algos) {
      const { P, gantt } = schedule(procs, k, q);
      out += `\n### ${name}${k === "RR" ? ` (q = ${q})` : ""}\n\n**Gantt chart**\n\n\`\`\`\n|${gantt.map((g) => ` ${g.id} `.padEnd(Math.max(4, (g.e - g.s) * 2), " ")).join("|")}|\n${gantt.map((g, i) => String(g.s).padEnd(Math.max(4, (g.e - g.s) * 2) + 1, " ") + (i === gantt.length - 1 ? g.e : "")).join("")}\n\`\`\`\n\n`;
      out += table(["Process", "AT", "BT", "CT", "TAT = CT−AT", "WT = TAT−BT", "RT"], P.map((p) => [p.id, p.at, p.bt, p.ct, p.tat, p.wt, p.rt]));
      const aw = r2(avg(P.map((p) => p.wt)));
      const at = r2(avg(P.map((p) => p.tat)));
      out += `\n\n**Average WT = ${aw}**, **Average TAT = ${at}**, Average RT = ${r2(avg(P.map((p) => p.rt)))}\n`;
      summary.push([name, aw, at]);
    }
    if (summary.length > 1) out += `\n### Comparison\n\n${table(["Algorithm", "Avg WT", "Avg TAT"], summary)}`;
    return out;
  },
};

// ------------------------------------------------------------------ page replacement
const pages = {
  id: "pages",
  title: "Page replacement",
  test: (t) => /(page\s*(fault|replacement|reference)|reference\s*string|\blru\b|optimal|belady)/i.test(t) && /frame/i.test(t),
  solve(t) {
    const frames = numAfter(t, ["frames?", "frame size", "page frames?"]) ?? ints(t.match(/(\d+)\s*(?:page\s*)?frames?/i)?.[1] || "")[0];
    const rsMatch = t.match(/(?:reference string|string|references?|pages?)\s*(?:is|=|:)?\s*\(?\[?((?:\d+[\s,]+){3,}\d+)/i);
    const refs = rsMatch ? ints(rsMatch[1]) : null;
    if (!frames || !refs) return null;
    let algos = [["FIFO", /fifo/i], ["LRU", /lru|least recently/i], ["OPT", /optimal|\bopt\b/i]].filter(([, re]) => re.test(t)).map(([k]) => k);
    if (!algos.length) algos = ["FIFO", "LRU", "OPT"];
    let out = `**Reference string:** ${refs.join(" ")} · **Frames:** ${frames}\n`;
    const sum = [];
    for (const a of algos) {
      const mem = [];
      const lastUse = {};
      let fifo = 0;
      let faults = 0;
      const cols = [];
      refs.forEach((p, i) => {
        let hit = mem.includes(p);
        if (!hit) {
          faults++;
          if (mem.length < frames) mem.push(p);
          else {
            let victim;
            if (a === "FIFO") {
              victim = fifo;
              fifo = (fifo + 1) % frames;
            } else if (a === "LRU") victim = mem.reduce((best, x, j) => (lastUse[x] < lastUse[mem[best]] ? j : best), 0);
            else {
              victim = mem.reduce((best, x, j) => {
                const nx = refs.indexOf(x, i + 1);
                const nb = refs.indexOf(mem[best], i + 1);
                return (nx === -1 ? Infinity : nx) > (nb === -1 ? Infinity : nb) ? j : best;
              }, 0);
            }
            mem[victim] = p;
          }
        }
        lastUse[p] = i;
        cols.push({ p, mem: [...mem], hit });
      });
      out += `\n### ${a === "OPT" ? "Optimal" : a}\n\n`;
      const rows = [];
      for (let f = 0; f < frames; f++) rows.push([`F${f + 1}`, ...cols.map((c) => (c.mem[f] ?? ""))]);
      rows.push(["", ...cols.map((c) => (c.hit ? "✓" : "✗"))]);
      out += table(["Ref", ...cols.map((c) => c.p)], rows);
      out += `\n\n**Page faults = ${faults}**, hits = ${refs.length - faults}, hit ratio = ${r2((refs.length - faults) / refs.length)}\n`;
      sum.push([a, faults]);
    }
    if (sum.length > 1) out += `\n${table(["Algorithm", "Faults"], sum)}\n\nOptimal gives the lower bound; LRU and OPT are stack algorithms, so they never show Belady's anomaly. FIFO can.`;
    return out;
  },
};

// ------------------------------------------------------------------ disk scheduling
const disk = {
  id: "disk",
  title: "Disk scheduling",
  test: (t) => /(disk|cylinder|track|head)\b/i.test(t) && /(sstf|scan|look|fcfs|head|seek)/i.test(t),
  solve(t) {
    const head = numAfter(t, ["head(?: is)?(?: at| position| starts at| initially at)?", "current position", "starting"]);
    const reqM = t.match(/(?:requests?|queue|sequence|cylinders?)\s*(?:is|are|=|:)?\s*\(?\[?((?:\d+[\s,]+){2,}\d+)/i);
    if (head == null || !reqM) return null;
    const reqs = ints(reqM[1]);
    const max = (numAfter(t, ["cylinders?\\s*(?:numbered)?\\s*0\\s*(?:-|to)", "disk size", "total cylinders", "tracks"]) || 200) - (/0\s*(?:-|to)\s*\d+/.test(t) ? 0 : 1);
    const down = /(towards?|direction)\s*(0|lower|left|smaller|decreasing)/i.test(t);
    let algos = ["FCFS", "SSTF", "SCAN", "C-SCAN", "LOOK", "C-LOOK"].filter((a) => new RegExp(`\\b${a.replace("-", "[- ]?")}\\b`, "i").test(t));
    if (!algos.length) algos = ["FCFS", "SSTF", "SCAN", "C-SCAN", "LOOK", "C-LOOK"];
    const lo = reqs.filter((r) => r < head).sort((a, b) => b - a);
    const hi = reqs.filter((r) => r >= head).sort((a, b) => a - b);
    const orders = {
      FCFS: () => reqs,
      SSTF: () => {
        const left = [...reqs];
        const o = [];
        let cur = head;
        while (left.length) {
          left.sort((a, b) => Math.abs(a - cur) - Math.abs(b - cur));
          cur = left.shift();
          o.push(cur);
        }
        return o;
      },
      SCAN: () => (down ? [...lo, 0, ...hi] : [...hi, max, ...lo]),
      "C-SCAN": () => (down ? [...lo, 0, max, ...[...hi].reverse()] : [...hi, max, 0, ...[...lo].reverse()]),
      LOOK: () => (down ? [...lo, ...hi] : [...hi, ...lo]),
      "C-LOOK": () => (down ? [...lo, ...[...hi].reverse()] : [...hi, ...[...lo].reverse()]),
    };
    let out = `**Head:** ${head} · **Requests:** ${reqs.join(", ")} · **Cylinders:** 0–${max} · direction ${down ? "towards 0" : "towards higher cylinders"}\n`;
    const sum = [];
    for (const a of algos) {
      const o = orders[a]();
      let cur = head;
      let total = 0;
      const steps = o.map((x) => {
        const d = Math.abs(x - cur);
        total += d;
        const s = `${cur}→${x} (${d})`;
        cur = x;
        return s;
      });
      out += `\n**${a}:** ${[head, ...o].join(" → ")}\n\n${steps.join(", ")}\n\n**Total head movement = ${total}**\n`;
      sum.push([a, total]);
    }
    if (sum.length > 1) out += `\n${table(["Algorithm", "Total movement"], sum)}${/C-SCAN/.test(algos.join()) ? "\n\nNote: some textbooks don't count the C-SCAN return sweep; subtract it if your faculty follows that convention." : ""}`;
    return out;
  },
};

// ------------------------------------------------------------------ Banker's algorithm
const bankers = {
  id: "bankers",
  title: "Banker's algorithm",
  test: (t) => /banker|safe sequence|safe state/i.test(t),
  solve(t) {
    const alloc = matrixAfter(t, "allocation") || matrixAfter(t, "alloc");
    const max = matrixAfter(t, "max");
    const availM = t.match(/available\s*(?:is|=|:)?\s*\[?\(?((?:\d+[\s,]*)+)/i);
    if (!alloc || !max || !availM) return null;
    const work = ints(availM[1]);
    const n = alloc.length;
    const need = alloc.map((row, i) => row.map((a, j) => max[i][j] - a));
    let out = `**Need = Max − Allocation**\n\n${table(["Process", "Allocation", "Max", "Need"], alloc.map((a, i) => [`P${i}`, a.join(" "), max[i].join(" "), need[i].join(" ")]))}\n\n**Safety algorithm** (Work = Available = [${work.join(" ")}])\n\n`;
    const finish = Array(n).fill(false);
    const seq = [];
    const steps = [];
    let progress = true;
    while (progress) {
      progress = false;
      for (let i = 0; i < n; i++) {
        if (!finish[i] && need[i].every((x, j) => x <= work[j])) {
          const before = [...work];
          alloc[i].forEach((a, j) => (work[j] += a));
          finish[i] = true;
          seq.push(`P${i}`);
          steps.push([`P${i}`, need[i].join(" ") + " ≤ " + before.join(" "), work.join(" ")]);
          progress = true;
        }
      }
    }
    out += table(["Pick", "Need ≤ Work", "Work after release"], steps);
    out += finish.every(Boolean) ? `\n\n✅ **System is in a SAFE state. Safe sequence: ⟨${seq.join(", ")}⟩**` : `\n\n❌ **UNSAFE** — processes ${finish.map((f, i) => (f ? null : `P${i}`)).filter(Boolean).join(", ")} can never finish.`;
    return out;
  },
};

// ------------------------------------------------------------------ infix / postfix
const PREC = { "^": 3, "*": 2, "/": 2, "%": 2, "+": 1, "-": 1 };
function toPostfix(expr) {
  const toks = expr.match(/[A-Za-z0-9.]+|[-+*/^%()]/g) || [];
  const st = [];
  const out = [];
  const rows = [];
  for (const k of toks) {
    if (/^[A-Za-z0-9.]+$/.test(k)) out.push(k);
    else if (k === "(") st.push(k);
    else if (k === ")") {
      while (st.length && st[st.length - 1] !== "(") out.push(st.pop());
      st.pop();
    } else {
      while (st.length && st[st.length - 1] !== "(" && (PREC[st[st.length - 1]] > PREC[k] || (PREC[st[st.length - 1]] === PREC[k] && k !== "^"))) out.push(st.pop());
      st.push(k);
    }
    rows.push([k, st.join(" ") || "∅", out.join(" ")]);
  }
  while (st.length) out.push(st.pop());
  rows.push(["(end)", "∅", out.join(" ")]);
  return { out, rows };
}
const infix = {
  id: "infix",
  title: "Infix → postfix / prefix",
  test: (t) => /(postfix|prefix|polish|infix)/i.test(t) && /[-+*/^]/.test(t) && !/evaluat/i.test(t),
  solve(t) {
    const m = t.match(/[:=]\s*([A-Za-z0-9.\s()+\-*/^%]+)$/) || t.match(/([A-Za-z0-9(][A-Za-z0-9.\s()+\-*/^%]{2,})/);
    if (!m) return null;
    const expr = m[1].replace(/\b(to|into|convert|postfix|prefix|infix|the|expression|of|and)\b/gi, "").trim();
    const { out, rows } = toPostfix(expr);
    let s = `**Infix:** \`${expr}\`\n\n**Postfix (stack method)**\n\n${table(["Symbol", "Stack", "Output"], rows)}\n\n**Postfix = \`${out.join(" ")}\`**`;
    if (/prefix|polish/i.test(t) && !/reverse polish/i.test(t)) {
      const rev = (expr.match(/[A-Za-z0-9.]+|[-+*/^%()]/g) || []).reverse().map((k) => (k === "(" ? ")" : k === ")" ? "(" : k)).join(" ");
      const p = toPostfix(rev).out.reverse();
      s += `\n\n**Prefix** — reverse the infix (swap brackets), convert to postfix, reverse again:\n\n**Prefix = \`${p.join(" ")}\`**`;
    }
    return s;
  },
};
const evalPostfix = {
  id: "evalpostfix",
  title: "Evaluate postfix / prefix",
  test: (t) => /evaluat/i.test(t) && /(postfix|prefix|polish)/i.test(t),
  solve(t) {
    const prefix = /prefix|polish(?! notation reverse)/i.test(t) && !/postfix|reverse polish/i.test(t);
    const m = t.match(/[:=]\s*([\d\s+\-*/^%.,]+)$/) || t.match(/((?:-?\d+(?:\.\d+)?|[-+*/^%])(?:[\s,]+(?:-?\d+(?:\.\d+)?|[-+*/^%])){2,})/);
    if (!m) return null;
    let toks = m[1].trim().split(/[\s,]+/).filter(Boolean);
    if (prefix) toks = toks.reverse();
    const st = [];
    const rows = [];
    for (const k of toks) {
      if (/^-?\d/.test(k)) st.push(Number(k));
      else {
        let b = st.pop();
        let a = st.pop();
        if (prefix) [a, b] = [b, a];
        const v = { "+": a + b, "-": a - b, "*": a * b, "/": a / b, "^": a ** b, "%": a % b }[k];
        st.push(v);
        rows.push([k, `${a} ${k} ${b} = ${r2(v)}`, st.map(r2).join(" ")]);
        continue;
      }
      rows.push([k, "push", st.map(r2).join(" ")]);
    }
    return `**${prefix ? "Prefix (scan right → left)" : "Postfix (scan left → right)"}:** \`${m[1].trim()}\`\n\n${table(["Symbol", "Action", "Stack"], rows)}\n\n**Result = ${r2(st[st.length - 1])}**`;
  },
};

// ------------------------------------------------------------------ BST / heap / hashing / sorting
function bstReport(keys) {
  let root = null;
  const ins = (n, k) => (!n ? { k, l: null, r: null } : (k < n.k ? (n.l = ins(n.l, k)) : k > n.k ? (n.r = ins(n.r, k)) : null, n));
  keys.forEach((k) => (root = ins(root, k)));
  const pre = [];
  const inn = [];
  const post = [];
  const walk = (n) => {
    if (!n) return;
    pre.push(n.k);
    walk(n.l);
    inn.push(n.k);
    walk(n.r);
    post.push(n.k);
  };
  walk(root);
  const lvl = [];
  const q = root ? [root] : [];
  while (q.length) {
    const n = q.shift();
    lvl.push(n.k);
    if (n.l) q.push(n.l);
    if (n.r) q.push(n.r);
  }
  const h = (n) => (n ? 1 + Math.max(h(n.l), h(n.r)) : 0);
  const lines = [];
  const draw = (n, prefix = "", tail = true, label = "") => {
    if (!n) return;
    lines.push(prefix + (prefix ? (tail ? "└── " : "├── ") : "") + label + n.k);
    const kids = [n.l && ["L: ", n.l], n.r && ["R: ", n.r]].filter(Boolean);
    kids.forEach(([lab, c], i) => draw(c, prefix + (prefix ? (tail ? "    " : "│   ") : ""), i === kids.length - 1, lab));
  };
  draw(root);
  const leaves = [];
  const lf = (n) => n && (!n.l && !n.r ? leaves.push(n.k) : (lf(n.l), lf(n.r)));
  lf(root);
  return `**Insert order:** ${keys.join(", ")}\n\n\`\`\`\n${lines.join("\n")}\n\`\`\`\n\n- **Inorder** (sorted): ${inn.join(", ")}\n- **Preorder:** ${pre.join(", ")}\n- **Postorder:** ${post.join(", ")}\n- **Level order:** ${lvl.join(", ")}\n- **Height:** ${h(root)} (levels), leaves: ${leaves.join(", ")}`;
}
const bst = {
  id: "bst",
  title: "Binary search tree",
  test: (t) => /\bbst\b|binary search tree/i.test(t) && ints(t).length >= 3,
  solve: (t) => bstReport(ints(t)),
};
const heap = {
  id: "heap",
  title: "Heap construction",
  test: (t) => /\bheap\b/i.test(t) && ints(t).length >= 3 && !/memory/i.test(t),
  solve(t) {
    const min = /min[\s-]*heap/i.test(t);
    const a = ints(t);
    const rows = [];
    const cmp = (x, y) => (min ? x < y : x > y);
    const h = [];
    for (const k of a) {
      h.push(k);
      let i = h.length - 1;
      while (i > 0 && cmp(h[i], h[(i - 1) >> 1])) {
        [h[i], h[(i - 1) >> 1]] = [h[(i - 1) >> 1], h[i]];
        i = (i - 1) >> 1;
      }
      rows.push([k, h.join(" ")]);
    }
    const sorted = [];
    const hh = [...h];
    while (hh.length) {
      sorted.push(hh[0]);
      const last = hh.pop();
      if (!hh.length) break;
      hh[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let b = i;
        if (l < hh.length && cmp(hh[l], hh[b])) b = l;
        if (r < hh.length && cmp(hh[r], hh[b])) b = r;
        if (b === i) break;
        [hh[i], hh[b]] = [hh[b], hh[i]];
        i = b;
      }
    }
    return `**${min ? "Min" : "Max"}-heap by successive insertion (sift-up)**\n\n${table(["Insert", "Heap array after insert"], rows)}\n\n**Final heap array:** [${h.join(", ")}]\n\nRepeated delete-${min ? "min" : "max"} (heap sort order): ${sorted.join(", ")}`;
  },
};
const hashing = {
  id: "hash",
  title: "Hashing with collision resolution",
  test: (t) => /hash/i.test(t) && /(probing|chaining|table size|mod|size)/i.test(t),
  solve(t) {
    const size = numAfter(t, ["table size", "size", "mod", "m"]) || 10;
    const keysM = t.match(/(?:keys?|insert|elements?|values?)\s*(?:are|=|:)?\s*\(?\[?((?:-?\d+[\s,]+)+-?\d+)/i);
    if (!keysM) return null;
    const keys = ints(keysM[1]);
    const mode = /quadratic/i.test(t) ? "quadratic" : /chain/i.test(t) ? "chaining" : /double/i.test(t) ? "double" : "linear";
    const R = numAfter(t, ["r =", "prime"]) || 7;
    const slots = Array.from({ length: size }, () => (mode === "chaining" ? [] : null));
    const log = [];
    for (const k of keys) {
      const h0 = ((k % size) + size) % size;
      if (mode === "chaining") {
        slots[h0].push(k);
        log.push([k, `${k} mod ${size} = ${h0}`, `chain at ${h0}`]);
        continue;
      }
      let placed = false;
      const tries = [];
      for (let i = 0; i < size; i++) {
        const idx = mode === "linear" ? (h0 + i) % size : mode === "quadratic" ? (h0 + i * i) % size : (h0 + i * (R - (k % R))) % size;
        tries.push(idx);
        if (slots[idx] == null) {
          slots[idx] = k;
          placed = true;
          break;
        }
      }
      log.push([k, `${k} mod ${size} = ${h0}`, placed ? `placed at ${tries[tries.length - 1]}${tries.length > 1 ? ` (probes: ${tries.join("→")})` : ""}` : "table full"]);
    }
    return `**Hash function:** h(k) = k mod ${size} · **Collision handling:** ${mode}${mode === "double" ? ` (h₂(k) = ${R} − k mod ${R})` : ""}\n\n${table(["Key", "h(k)", "Result"], log)}\n\n**Final table**\n\n${table(["Index", "Content"], slots.map((s, i) => [i, mode === "chaining" ? s.join(" → ") || "—" : s ?? "—"]))}`;
  },
};
const sorting = {
  id: "sort",
  title: "Sorting trace",
  test: (t) => /(bubble|selection|insertion)\s*sort/i.test(t) && ints(t).length >= 3,
  solve(t) {
    const a = ints(t);
    const kind = (t.match(/(bubble|selection|insertion)/i) || [])[1].toLowerCase();
    const rows = [];
    const x = [...a];
    if (kind === "bubble") {
      for (let i = 0; i < x.length - 1; i++) {
        let sw = false;
        for (let j = 0; j < x.length - 1 - i; j++) if (x[j] > x[j + 1]) ([x[j], x[j + 1]] = [x[j + 1], x[j]], (sw = true));
        rows.push([`Pass ${i + 1}`, x.join(" ")]);
        if (!sw) break;
      }
    } else if (kind === "selection") {
      for (let i = 0; i < x.length - 1; i++) {
        let m = i;
        for (let j = i + 1; j < x.length; j++) if (x[j] < x[m]) m = j;
        [x[i], x[m]] = [x[m], x[i]];
        rows.push([`Pass ${i + 1}`, x.join(" ")]);
      }
    } else {
      for (let i = 1; i < x.length; i++) {
        const k = x[i];
        let j = i - 1;
        while (j >= 0 && x[j] > k) (x[j + 1] = x[j]), j--;
        x[j + 1] = k;
        rows.push([`Insert ${k}`, x.join(" ")]);
      }
    }
    return `**${kind[0].toUpperCase() + kind.slice(1)} sort of** ${a.join(", ")}\n\n${table(["Step", "Array"], rows)}\n\n**Sorted:** ${x.join(", ")} · Time complexity O(n²) worst case${kind === "insertion" || kind === "bubble" ? ", O(n) best case on sorted input" : ""}.`;
  },
};

// ------------------------------------------------------------------ Booth's multiplication
const booth = {
  id: "booth",
  title: "Booth's multiplication",
  test: (t) => /booth/i.test(t) && ints(t).length >= 2,
  solve(t) {
    const [M, Q] = ints(t);
    const n = Math.max(Math.abs(M).toString(2).length, Math.abs(Q).toString(2).length) + 1;
    const mask = 2 ** n - 1;
    const bin = (v) => ((v & mask) >>> 0).toString(2).padStart(n, "0");
    let A = 0;
    let q = Q & mask;
    let q1 = 0;
    const m = M & mask;
    const rows = [["init", bin(A), bin(q), q1, "—"]];
    for (let i = 0; i < n; i++) {
      const pair = `${q & 1}${q1}`;
      let op = "no op";
      if (pair === "10") (A = (A - m) & mask), (op = "A ← A − M");
      else if (pair === "01") (A = (A + m) & mask), (op = "A ← A + M");
      // arithmetic shift right of A,Q,Q-1
      q1 = q & 1;
      q = ((q >> 1) | ((A & 1) << (n - 1))) & mask;
      const sign = A & (1 << (n - 1));
      A = ((A >> 1) | sign) & mask;
      rows.push([`${i + 1} (${pair})`, bin(A), bin(q), q1, `${op}, ASR`]);
    }
    const prod = parseInt(bin(A) + bin(q), 2);
    const signed = prod >= 2 ** (2 * n - 1) ? prod - 2 ** (2 * n) : prod;
    return `**Booth's algorithm: ${M} × ${Q}** (n = ${n} bits, M = ${bin(m)}, −M = ${bin(-M)})\n\n${table(["Step (Q₀Q₋₁)", "A", "Q", "Q₋₁", "Operation"], rows)}\n\n**Product (A,Q) = ${bin(A)}${bin(q)} = ${signed}**`;
  },
};

// ------------------------------------------------------------------ number theory (Foundations of Cryptography)
const gcdExt = (a, b) => {
  const rows = [];
  let [r0, r1, s0, s1, t0, t1] = [a, b, 1, 0, 0, 1];
  while (r1 !== 0) {
    const q = Math.floor(r0 / r1);
    rows.push([q, r0, r1, r0 - q * r1, s1, t1]);
    [r0, r1] = [r1, r0 - q * r1];
    [s0, s1] = [s1, s0 - q * s1];
    [t0, t1] = [t1, t0 - q * t1];
  }
  return { g: r0, x: s0, y: t0, rows };
};
const modpow = (b, e, m) => {
  let r = 1n;
  let x = BigInt(b) % BigInt(m);
  let k = BigInt(e);
  const M = BigInt(m);
  while (k > 0n) {
    if (k & 1n) r = (r * x) % M;
    x = (x * x) % M;
    k >>= 1n;
  }
  return Number(r);
};
const phi = (n) => {
  let r = n;
  for (let p = 2; p * p <= n; p++) if (n % p === 0) { while (n % p === 0) n /= p; r -= r / p; }
  if (n > 1) r -= r / n;
  return r;
};
const numberTheory = {
  id: "nt",
  title: "GCD / modular arithmetic",
  test: (t) => /(gcd|hcf|euclid|inverse\s*(of\s*)?\d+\s*mod|mod(ular)?\s*inverse|\bmod\b|totient|phi\(|φ|crt|chinese remainder|rsa|prime)/i.test(t) && /\d/.test(t),
  solve(t) {
    const n = ints(t);
    if (/chinese|crt/i.test(t)) {
      const eqs = [...t.matchAll(/x\s*[≡=]\s*(\d+)\s*\(?\s*mod\s*(\d+)\)?/gi)].map((m) => [Number(m[1]), Number(m[2])]);
      if (eqs.length < 2) return null;
      const M = eqs.reduce((p, [, m]) => p * m, 1);
      let x = 0;
      const rows = eqs.map(([a, m]) => {
        const Mi = M / m;
        const inv = ((gcdExt(Mi % m, m).x % m) + m) % m;
        x += a * Mi * inv;
        return [a, m, Mi, inv, a * Mi * inv];
      });
      return `**Chinese Remainder Theorem**, M = ${M}\n\n${table(["aᵢ", "mᵢ", "Mᵢ = M/mᵢ", "yᵢ = Mᵢ⁻¹ mod mᵢ", "aᵢMᵢyᵢ"], rows)}\n\n**x ≡ ${x % M} (mod ${M})**`;
    }
    if (/rsa/i.test(t)) {
      const p = numAfter(t, ["p"]);
      const q = numAfter(t, ["q"]);
      const e = numAfter(t, ["e"]);
      if (!p || !q) return null;
      const N = p * q;
      const f = (p - 1) * (q - 1);
      let E = e || 3;
      while (gcdExt(E, f).g !== 1) E += 2;
      const d = ((gcdExt(E, f).x % f) + f) % f;
      const msg = numAfter(t, ["m", "message", "plaintext"]);
      let s = `**RSA** p = ${p}, q = ${q}\n\n- n = p·q = ${N}\n- φ(n) = (p−1)(q−1) = ${f}\n- e = ${E} (gcd(e, φ) = 1)\n- d = e⁻¹ mod φ(n) = **${d}** (check: ${E}·${d} mod ${f} = ${(E * d) % f})\n- Public key (e, n) = (${E}, ${N}); private key (d, n) = (${d}, ${N})`;
      if (msg != null) {
        const c = modpow(msg, E, N);
        s += `\n- Encrypt M = ${msg}: C = Mᵉ mod n = **${c}**\n- Decrypt: Cᵈ mod n = ${modpow(c, d, N)}`;
      }
      return s;
    }
    if (/inverse/i.test(t) && n.length >= 2) {
      const [a, m] = n;
      const r = gcdExt(a, m);
      if (r.g !== 1) return `gcd(${a}, ${m}) = ${r.g} ≠ 1, so **${a} has no inverse mod ${m}**.`;
      return `**Extended Euclid for ${a}⁻¹ mod ${m}**\n\n${table(["q", "r₁", "r₂", "r", "s", "t"], r.rows)}\n\n${r.g} = ${a}·(${r.x}) + ${m}·(${r.y})\n\n**${a}⁻¹ ≡ ${((r.x % m) + m) % m} (mod ${m})**`;
    }
    if (/(\^|\*\*|power|pow)/i.test(t) && /mod/i.test(t) && n.length >= 3) {
      const [b, e, m] = n;
      return `**${b}^${e} mod ${m}** by square-and-multiply: **${modpow(b, e, m)}**\n\nBinary of ${e} = ${e.toString(2)}; square for every bit, multiply when the bit is 1.`;
    }
    if (/totient|phi|φ/i.test(t) && n.length) return `**φ(${n[0]}) = ${phi(n[0])}** (count of integers ≤ ${n[0]} coprime to it).`;
    if (/prime/i.test(t) && n.length) {
      const x = n[0];
      const f = [];
      let y = x;
      for (let p = 2; p * p <= y; p++) while (y % p === 0) f.push(p), (y /= p);
      if (y > 1) f.push(y);
      return f.length === 1 ? `**${x} is prime.**` : `**${x} is composite:** ${f.join(" × ")}`;
    }
    if (/gcd|hcf|euclid/i.test(t) && n.length >= 2) {
      const r = gcdExt(n[0], n[1]);
      return `**Euclid's algorithm for gcd(${n[0]}, ${n[1]})**\n\n${r.rows.map((x) => `${x[1]} = ${x[0]}·${x[2]} + ${x[3]}`).join("\n\n")}\n\n**gcd = ${r.g}** · Bézout: ${r.g} = ${n[0]}·(${r.x}) + ${n[1]}·(${r.y})`;
    }
    if (/\bmod\b/i.test(t) && n.length >= 2) return `**${n[0]} mod ${n[1]} = ${((n[0] % n[1]) + n[1]) % n[1]}**`;
    return null;
  },
};

// ------------------------------------------------------------------ linear algebra & probability (mathjs, lazy-loaded)
let mathjs = null;
async function getMath() {
  if (!mathjs) {
    const { create, all } = await import("mathjs");
    mathjs = create(all);
  }
  return mathjs;
}
function parseMatrix(t) {
  const m = t.match(/\[\s*\[[\d\s.,;\-\[\]/]+\]\s*\]/);
  if (m) {
    try {
      return JSON.parse(m[0]);
    } catch {
      /* ignore */
    }
  }
  const m2 = t.match(/\[([\d\s.,;\-/]+;[\d\s.,;\-/]+)\]/);
  if (m2) return m2[1].split(";").map((r) => nums(r));
  return null;
}
const fmt = (v) => (typeof v === "number" ? String(Math.round(v * 1e4) / 1e4) : String(v));
const fmtM = (M) => "```\n" + M.map((r) => r.map((x) => fmt(x).padStart(8)).join(" ")).join("\n") + "\n```";
function rref(A) {
  const M = A.map((r) => [...r]);
  const rows = M.length;
  const cols = M[0].length;
  let lead = 0;
  const pivots = [];
  for (let r = 0; r < rows && lead < cols; r++) {
    let i = r;
    while (Math.abs(M[i][lead]) < 1e-10) {
      i++;
      if (i === rows) {
        i = r;
        lead++;
        if (lead === cols) return { M, pivots };
      }
    }
    [M[i], M[r]] = [M[r], M[i]];
    const lv = M[r][lead];
    M[r] = M[r].map((x) => x / lv);
    for (let k = 0; k < rows; k++) if (k !== r) {
      const f = M[k][lead];
      M[k] = M[k].map((x, j) => x - f * M[r][j]);
    }
    pivots.push(lead);
    lead++;
  }
  return { M: M.map((r) => r.map((x) => (Math.abs(x) < 1e-10 ? 0 : x))), pivots };
}
const linalg = {
  id: "linalg",
  title: "Matrix / linear algebra",
  async: true,
  test: (t) => /\[\s*\[|\[[\d\s.,\-]+;/.test(t) || (/(determinant|eigen|inverse|rank|gram|orthonormal|null ?space|rref|echelon|svd|qr)/i.test(t) && /\[/.test(t)),
  async solve(t) {
    const A = parseMatrix(t);
    if (!A) return null;
    const math = await getMath();
    const sq = A.length === A[0].length;
    const out = [`**A =**\n${fmtM(A)}`];
    const want = (re) => re.test(t);
    const any = /(determinant|det\b|eigen|inverse|rank|gram|orthonormal|rref|echelon|transpose|null|svd|qr|solve|trace)/i.test(t);
    if ((want(/determinant|\bdet\b/i) || !any) && sq) out.push(`**det(A) = ${fmt(math.det(A))}**`);
    if (want(/rank|rref|echelon|null|independ/i) || !any) {
      const { M, pivots } = rref(A);
      out.push(`**RREF(A):**\n${fmtM(M)}\n**Rank = ${pivots.length}**, nullity = ${A[0].length - pivots.length} (rank–nullity: ${pivots.length} + ${A[0].length - pivots.length} = ${A[0].length})`);
      if (want(/null/i)) {
        const free = [...Array(A[0].length).keys()].filter((j) => !pivots.includes(j));
        const basis = free.map((f) => {
          const v = Array(A[0].length).fill(0);
          v[f] = 1;
          pivots.forEach((p, i) => (v[p] = -M[i][f]));
          return `[${v.map(fmt).join(", ")}]ᵀ`;
        });
        out.push(`**Null space basis:** ${basis.join(", ") || "{0}"}`);
      }
    }
    if (want(/inverse/i) && sq) {
      const d = math.det(A);
      out.push(Math.abs(d) < 1e-12 ? "A is singular (det = 0) → **no inverse**." : `**A⁻¹ =**\n${fmtM(math.inv(A))}`);
    }
    if (want(/transpose/i)) out.push(`**Aᵀ =**\n${fmtM(math.transpose(A))}`);
    if (want(/trace/i) && sq) out.push(`**trace(A) = ${fmt(math.trace(A))}**`);
    if ((want(/eigen|diagonali/i) || !any) && sq) {
      try {
        const e = math.eigs(A);
        const vals = e.values.toArray ? e.values.toArray() : e.values;
        const vecs = (e.eigenvectors || []).map((v) => {
          const vec = v.vector.toArray ? v.vector.toArray() : v.vector;
          const mx = vec.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0) || 1;
          return `λ = ${fmt(v.value)}: [${vec.map((x) => fmt(x / mx)).join(", ")}]ᵀ`;
        });
        const n = A.length;
        let charPoly = "";
        if (n === 2) charPoly = `\n\nCharacteristic equation: λ² − (${fmt(A[0][0] + A[1][1])})λ + (${fmt(math.det(A))}) = 0`;
        out.push(`**Eigenvalues:** ${vals.map(fmt).join(", ")}${charPoly}\n\n**Eigenvectors:**\n\n${vecs.map((v) => `- ${v}`).join("\n")}`);
        if (want(/diagonali/i)) out.push("A is diagonalizable if it has n linearly independent eigenvectors; then A = PDP⁻¹ with P = [eigenvectors], D = diag(eigenvalues).");
      } catch (err) {
        out.push(`Eigenvalues could not be computed numerically (${err.message}).`);
      }
    }
    if (want(/gram|orthonormal|qr/i)) {
      const cols = math.transpose(A);
      const Q = [];
      const steps = [];
      cols.forEach((v, i) => {
        let u = [...v];
        Q.forEach((q) => {
          const p = math.dot(v, q);
          u = u.map((x, k) => x - p * q[k]);
        });
        const nrm = Math.sqrt(math.dot(u, u));
        if (nrm < 1e-10) return steps.push(`v${i + 1} is dependent on earlier vectors — skipped`);
        const q = u.map((x) => x / nrm);
        Q.push(q);
        steps.push(`u${i + 1} = v${i + 1} − Σ proj = [${u.map(fmt).join(", ")}], ‖u${i + 1}‖ = ${fmt(nrm)} → q${i + 1} = [${q.map(fmt).join(", ")}]`);
      });
      out.push(`**Gram–Schmidt on the columns of A:**\n\n${steps.map((s) => `- ${s}`).join("\n")}`);
      if (want(/qr/i)) {
        const Qm = math.transpose(Q);
        out.push(`**Q =**\n${fmtM(Qm)}\n**R = QᵀA =**\n${fmtM(math.multiply(Q, A))}`);
      }
    }
    if (want(/solve|system|ax\s*=\s*b/i)) {
      const b = t.match(/b\s*=\s*\[([\d\s.,\-]+)\]/i);
      if (b && sq) {
        const x = math.lusolve(A, nums(b[1]));
        out.push(`**Solution x =** [${x.map((r) => fmt(r[0])).join(", ")}]ᵀ`);
      }
    }
    return out.join("\n\n");
  },
};

function binom(n, k) {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}
const probability = {
  id: "prob",
  title: "Probability distributions",
  test: (t) => /(binomial|poisson|normal distribution|ncr|npr|\bc\(|combinations?|permutations?|mean and variance|standard deviation|variance of)/i.test(t),
  async solve(t) {
    const n = nums(t);
    if (/binomial/i.test(t)) {
      const N = numAfter(t, ["n"]) ?? n[0];
      const p = Number((t.match(/p\s*=\s*(0?\.\d+|\d\/\d+)/i) || [])[1]?.replace(/(\d)\/(\d+)/, (_, a, b) => a / b)) || n.find((x) => x > 0 && x < 1);
      const kM = t.match(/(?:x|k)\s*(=|<=|≤|>=|≥|<|>)\s*(\d+)/i) || t.match(/(exactly|at least|at most)\s*(\d+)/i);
      if (N == null || p == null) return null;
      const pmf = (k) => binom(N, k) * p ** k * (1 - p) ** (N - k);
      let s = `**Binomial(n = ${N}, p = ${p})**: P(X = k) = C(n,k) pᵏ (1−p)ⁿ⁻ᵏ\n\nMean = np = ${r2(N * p)}, Variance = np(1−p) = ${fmt(N * p * (1 - p))}`;
      if (kM) {
        const op = kM[1].toLowerCase();
        const k = Number(kM[2]);
        const ks = [...Array(N + 1).keys()].filter((x) => ({ "=": x === k, exactly: x === k, "<=": x <= k, "≤": x <= k, "at most": x <= k, ">=": x >= k, "≥": x >= k, "at least": x >= k, "<": x < k, ">": x > k })[op]);
        const v = ks.reduce((s2, x) => s2 + pmf(x), 0);
        s += `\n\nP(X ${op} ${k}) = Σ over k ∈ {${ks.join(", ")}} = **${fmt(v)}**`;
      }
      return s;
    }
    if (/poisson/i.test(t)) {
      const lam = Number((t.match(/(?:λ|lambda|mean|rate)\s*(?:=|is|of)?\s*(\d+(?:\.\d+)?)/i) || [])[1]);
      const kM = t.match(/(?:x|k)\s*(=|<=|≤|>=|≥|<|>)\s*(\d+)/i) || t.match(/(exactly|at least|at most)\s*(\d+)/i);
      if (!lam) return null;
      const pmf = (k) => (Math.exp(-lam) * lam ** k) / [...Array(k).keys()].reduce((f, i) => f * (i + 1), 1);
      let s = `**Poisson(λ = ${lam})**: P(X = k) = e^(−λ) λᵏ / k!\n\nMean = Variance = ${lam}`;
      if (kM) {
        const op = kM[1].toLowerCase();
        const k = Number(kM[2]);
        let v;
        if (["=", "exactly"].includes(op)) v = pmf(k);
        else if (["<=", "≤", "at most"].includes(op)) v = [...Array(k + 1).keys()].reduce((a, x) => a + pmf(x), 0);
        else if (op === "<") v = [...Array(k).keys()].reduce((a, x) => a + pmf(x), 0);
        else if (op === ">") v = 1 - [...Array(k + 1).keys()].reduce((a, x) => a + pmf(x), 0);
        else v = 1 - [...Array(k).keys()].reduce((a, x) => a + pmf(x), 0);
        s += `\n\nP(X ${op} ${k}) = **${fmt(v)}**`;
      }
      return s;
    }
    if (/normal/i.test(t)) {
      const math = await getMath();
      const mu = Number((t.match(/(?:μ|mu|mean)\s*(?:=|is|of)?\s*(-?\d+(?:\.\d+)?)/i) || [])[1]);
      const sd = Number((t.match(/(?:σ|sigma|sd|standard deviation)\s*(?:=|is|of)?\s*(\d+(?:\.\d+)?)/i) || [])[1]);
      const xM = t.match(/x\s*(<|>|<=|>=)\s*(-?\d+(?:\.\d+)?)/i);
      if (Number.isNaN(mu) || !sd || !xM) return null;
      const z = (Number(xM[2]) - mu) / sd;
      const cdf = 0.5 * (1 + math.erf(z / Math.SQRT2));
      const v = xM[1].startsWith("<") ? cdf : 1 - cdf;
      return `**Normal(μ = ${mu}, σ = ${sd})**\n\nz = (x − μ)/σ = (${xM[2]} − ${mu})/${sd} = **${fmt(z)}**\n\nΦ(z) = ${fmt(cdf)} → P(X ${xM[1]} ${xM[2]}) = **${fmt(v)}**`;
    }
    if (/ncr|combination|\bc\(/i.test(t) && n.length >= 2) return `**C(${n[0]}, ${n[1]}) = ${n[0]}! / (${n[1]}!·${n[0] - n[1]}!) = ${binom(n[0], n[1])}**`;
    if (/npr|permutation/i.test(t) && n.length >= 2) return `**P(${n[0]}, ${n[1]}) = ${n[0]}! / ${n[0] - n[1]}! = ${binom(n[0], n[1]) * [...Array(n[1]).keys()].reduce((f, i) => f * (i + 1), 1)}**`;
    if (/(mean|variance|standard deviation)/i.test(t) && n.length >= 2) {
      const m = avg(n);
      const v = avg(n.map((x) => (x - m) ** 2));
      const sv = (n.reduce((s, x) => s + (x - m) ** 2, 0)) / (n.length - 1);
      return `Data: ${n.join(", ")}\n\n- **Mean** = ${fmt(m)}\n- **Variance** (population) = ${fmt(v)}, sample = ${fmt(sv)}\n- **Std. deviation** = ${fmt(Math.sqrt(v))} (population), ${fmt(Math.sqrt(sv))} (sample)`;
    }
    return null;
  },
};

const calculus = {
  id: "calc",
  title: "Derivatives / simplification / arithmetic",
  async: true,
  test: (t) => /^(calc(ulate)?|evaluate|compute|what is|simplify|differentiate|derivative|d\/dx|solve)\b/i.test(t.trim()) || /^[\d\s+\-*/^().%,sqrtlogsinco]+=?\s*\??$/i.test(t.trim()),
  async solve(t) {
    const math = await getMath();
    const s = t.trim();
    try {
      if (/differentiate|derivative|d\/d([a-z])/i.test(s)) {
        const v = (s.match(/(?:with respect to|w\.?r\.?t\.?|d\/d)\s*([a-z])/i) || [])[1] || "x";
        const expr = s.replace(/.*?(differentiate|derivative of|d\/d[a-z])\s*/i, "").replace(/(with respect to|w\.?r\.?t\.?)\s*[a-z]/i, "").trim();
        const d = math.derivative(expr, v);
        return `**d/d${v} [ ${expr} ] = ${d.toString()}**`;
      }
      if (/^simplify/i.test(s)) {
        const expr = s.replace(/^simplify\s*/i, "");
        return `**${expr} = ${math.simplify(expr).toString()}**`;
      }
      const expr = s.replace(/^(calc(ulate)?|evaluate|compute|what is|solve)\s*/i, "").replace(/[=?]\s*$/, "");
      const v = math.evaluate(expr);
      return `**${expr} = ${math.format(v, { precision: 10 })}**`;
    } catch {
      return null;
    }
  },
};

export const SOLVERS = [kmap, boolSimplify, complement, baseConvert, cpu, pages, disk, bankers, evalPostfix, infix, bst, heap, hashing, sorting, booth, numberTheory, linalg, probability, calculus];

export async function trySolve(text) {
  for (const s of SOLVERS) {
    let ok = false;
    try {
      ok = s.test(text);
    } catch {
      ok = false;
    }
    if (!ok) continue;
    try {
      const r = await s.solve(text);
      if (r) return { solver: s.title, answer: r };
    } catch (e) {
      console.warn("solver failed", s.id, e);
    }
  }
  return null;
}

export const SOLVER_EXAMPLES = [
  "Minimize F(A,B,C,D) = Σm(0,2,5,7,8,10,13,15)",
  "Simplify A'B + AB + AB'",
  "Round robin quantum 2 arrival 0 1 2 3 burst 5 3 1 2",
  "LRU page replacement reference string 7 0 1 2 0 3 0 4 2 3 0 3 2 frames 3",
  "Disk scheduling SSTF head at 53 requests 98 183 37 122 14 124 65 67",
  "Bankers allocation [[0,1,0],[2,0,0],[3,0,2],[2,1,1],[0,0,2]] max [[7,5,3],[3,2,2],[9,0,2],[2,2,2],[4,3,3]] available [3,3,2]",
  "Convert A+B*(C^D-E)^(F+G*H)-I to postfix and prefix",
  "Eigen values of [[4,1],[2,3]]",
  "Gram schmidt [[1,1,0],[1,0,1],[0,1,1]]",
  "Booth multiply 7 and -3",
  "Insert 50 30 70 20 40 60 80 into a BST",
  "Hash keys 72 27 36 24 63 81 92 101 table size 10 quadratic probing",
  "Convert 156.625 to binary",
  "Inverse of 17 mod 3120",
  "Binomial n = 10 p = 0.3 P(X >= 2)",
];
