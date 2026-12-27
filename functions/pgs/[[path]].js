// Cloudflare Pages Function: /pgs/* -> https://secure.pixelgunserver.com/* (the original game's config server:
// only its lucky chest config is allowed through). It still answers but sends no CORS headers, so browsers
// block it; this proxy adds them.
// The same proxy body is in getBanList.php.js and config/[[path]].js (Pages treats every file here as a route).
const UPSTREAM = "https://secure.pixelgunserver.com";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With",
  "Access-Control-Max-Age": "86400",
};

const DROP = /^(host|cf-.*|x-forwarded-.*|x-real-ip|content-length|connection|accept-encoding)$/i;

export async function onRequest({ request }) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "GET" && request.method !== "POST" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405, headers: CORS });
  }
  const url = new URL(request.url);
  // only the lucky chest config: other old configs (news, ads, traffic forwarding, signatures) break the port
  if (!/^\/pgs\/pixelgun3d-config\/gift\/[\w.-]+\.json$/.test(url.pathname)) {
    return new Response("Not found", { status: 404, headers: CORS });
  }
  const headers = new Headers();
  for (const [k, v] of request.headers) if (!DROP.test(k)) headers.set(k, v);
  const hasBody = request.method === "POST";
  let upstream;
  try {
    upstream = await fetch(UPSTREAM + url.pathname.replace(/^\/pgs/, "") + url.search, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: "manual",
    });
  } catch (err) {
    return new Response("Upstream unreachable", { status: 502, headers: CORS });
  }
  const out = new Headers(upstream.headers);
  for (const [k, v] of Object.entries(CORS)) out.set(k, v);
  out.delete("content-encoding");
  out.delete("content-length");
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: out });
}
