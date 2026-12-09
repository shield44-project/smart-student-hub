// Live r/rvce feed via Reddit's public RSS/Atom endpoints (no API key). Results are cached for
// 10 minutes in memory. If Reddit blocks the request, the caller gets ok:false and the UI falls back
// to the compiled senior-advice wall.
const SUB = (process.env.REDDIT_SUBREDDIT || "rvce").replace(/[^A-Za-z0-9_]/g, "");
const cache = new Map();
const TTL = 10 * 60 * 1000;

const decode = (s) =>
  s
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#32;/g, " ")
    .replace(/&amp;/g, "&");

function stripHtml(h) {
  return decode(h)
    .replace(/<[^>]+>/g, " ")
    .replace(/\[link\]|\[comments\]|submitted by\s+\/u\/\S+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseAtom(xml) {
  const out = [];
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1];
    const pick = (re) => (e.match(re) || [])[1] || "";
    const content = stripHtml(pick(/<content[^>]*>([\s\S]*?)<\/content>/));
    out.push({
      title: decode(pick(/<title>([\s\S]*?)<\/title>/)),
      url: decode(pick(/<link href="([^"]+)"/)),
      author: decode(pick(/<name>([\s\S]*?)<\/name>/)),
      updated: pick(/<updated>([\s\S]*?)<\/updated>/) || pick(/<published>([\s\S]*?)<\/published>/),
      excerpt: content.slice(0, 400),
    });
  }
  return out;
}

export async function fetchReddit({ sort = "hot", query = "" } = {}) {
  const s = ["hot", "new", "top"].includes(sort) ? sort : "hot";
  const url = query
    ? `https://www.reddit.com/r/${SUB}/search.rss?q=${encodeURIComponent(query)}&restrict_sr=1&sort=relevance&t=all`
    : `https://www.reddit.com/r/${SUB}/${s}.rss${s === "top" ? "?t=year" : ""}`;
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  try {
    const r = await fetch(url, {
      headers: { "User-Agent": "SmartStudentHub/1.0 (student academic support portal)" },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error(`Reddit responded ${r.status}`);
    const posts = parseAtom(await r.text());
    const data = { ok: true, subreddit: SUB, source: url, fetchedAt: new Date().toISOString(), posts };
    cache.set(url, { at: Date.now(), data });
    return data;
  } catch (e) {
    const stale = hit?.data;
    if (stale) return { ...stale, stale: true };
    return { ok: false, subreddit: SUB, error: String(e.message || e), posts: [], source: url };
  }
}
