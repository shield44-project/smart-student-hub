import { dispatch, HttpError } from "../../../lib/handlers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handle(method, req, ctx) {
  const { path } = await ctx.params;
  try {
    const data = await dispatch(method, path || [], req);
    return Response.json(data);
  } catch (e) {
    if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: "Something went wrong on the server" }, { status: 500 });
  }
}

export const GET = (req, ctx) => handle("GET", req, ctx);
export const POST = (req, ctx) => handle("POST", req, ctx);
export const PUT = (req, ctx) => handle("PUT", req, ctx);
export const PATCH = (req, ctx) => handle("PATCH", req, ctx);
export const DELETE = (req, ctx) => handle("DELETE", req, ctx);
