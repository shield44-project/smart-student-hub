// Streams a *public* Google Drive file so PDFs can be rendered in-app with pdf.js
// (Drive's own /preview iframe breaks in browsers that block third-party cookies).
import dns from "node:dns";

export const runtime = "nodejs";
dns.setDefaultResultOrder("ipv4first"); // avoid slow failures on networks without IPv6

export async function GET(req) {
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^[\w-]{20,80}$/.test(id)) return new Response("Bad file id", { status: 400 });
  let r;
  try {
    r = await fetch(`https://drive.google.com/uc?export=download&id=${id}`, { redirect: "follow", signal: AbortSignal.timeout(30000) });
  } catch {
    try {
      r = await fetch(`https://drive.usercontent.google.com/download?id=${id}&export=download`, { signal: AbortSignal.timeout(30000) });
    } catch (e) {
      return new Response(`Couldn't reach Google Drive (${e.message})`, { status: 504 });
    }
  }
  const type = r.headers.get("content-type") || "";
  if (!r.ok || type.startsWith("text/html")) {
    // private file, or Drive's "too large to scan" interstitial
    return new Response("This Drive file can't be streamed; open it on Google Drive.", { status: 502 });
  }
  return new Response(r.body, {
    headers: {
      "Content-Type": type || "application/octet-stream",
      "Cache-Control": "public, max-age=86400",
      ...(r.headers.get("content-length") ? { "Content-Length": r.headers.get("content-length") } : {}),
    },
  });
}
