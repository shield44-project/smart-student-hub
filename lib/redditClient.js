"use client";
// Fallback used when the server's request to Reddit is blocked: the student's own browser asks
// Reddit's public JSON listing directly (Reddit allows cross-origin reads of these listings).
import { api } from "./client";

export async function getRedditFeed({ sort = "hot", query = "" } = {}) {
  const server = await api(`reddit?sort=${sort}${query ? `&q=${encodeURIComponent(query)}` : ""}`).catch((e) => ({ ok: false, error: e.message, posts: [] }));
  if (server.ok && server.posts.length) return server;
  const sub = server.subreddit || "rvce";
  const url = query
    ? `https://www.reddit.com/r/${sub}/search.json?q=${encodeURIComponent(query)}&restrict_sr=1&sort=relevance&t=all&limit=25`
    : `https://www.reddit.com/r/${sub}/${sort}.json?limit=25${sort === "top" ? "&t=year" : ""}`;
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Reddit responded ${r.status}`);
    const j = await r.json();
    const posts = (j.data?.children || []).map(({ data: p }) => ({
      title: p.title,
      url: `https://www.reddit.com${p.permalink}`,
      author: `/u/${p.author}`,
      updated: new Date(p.created_utc * 1000).toISOString(),
      excerpt: (p.selftext || "").slice(0, 400),
      score: p.score,
      comments: p.num_comments,
    }));
    return { ok: true, via: "browser", subreddit: sub, posts };
  } catch (e) {
    return { ...server, error: `${server.error || "server blocked"}; browser fetch: ${e.message}` };
  }
}
