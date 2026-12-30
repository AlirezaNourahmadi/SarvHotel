import { NextResponse } from "next/server";

// A random tab handle separates simultaneous role sessions. The browser never sees
// the refresh token in a JSON response from this endpoint.
export async function POST(request) {
  const origin = request.headers.get("origin");
  if (
    !origin ||
    new URL(origin).host !== request.headers.get("host") ||
    request.headers.get("sec-fetch-site") === "cross-site" ||
    request.headers.get("content-type") !== "application/json"
  )
    return new Response(null, { status: 403 });
  const { action, id, username, password, portal } = await request.json();
  if (
    !/^[a-f0-9-]{36}$/.test(id) ||
    !["login", "refresh", "logout"].includes(action)
  )
    return new Response(null, { status: 400 });
  const key = "sarv-" + id,
    refresh = request.cookies.get(key)?.value;
  const login = action === "login",
    logout = action === "logout";
  if (!login && !refresh)
    return NextResponse.json({ detail: "Session expired" }, { status: 401 });
  const base = process.env.HOTEL_API_ORIGIN || "http://127.0.0.1:18080";
  const upstream = await fetch(
    base + "/api/v1/token/" + (login ? "" : action + "/"),
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forwarded-Proto": origin.startsWith("https:") ? "https" : "http" },
      body: JSON.stringify(login ? { username, password, portal } : { refresh }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    },
  ).catch(() => null);
  const data = await upstream?.json().catch(() => ({}));
  const result = NextResponse.json(
    logout
      ? {}
      : upstream?.ok
        ? { access: data.access }
        : { detail: data?.detail || "Session unavailable" },
    {
      status: logout ? 200 : upstream?.status || 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
  if (logout || data?.refresh || upstream?.status === 401)
    result.cookies.set(key, logout ? "" : data?.refresh || "", {
      httpOnly: true,
      secure: origin.startsWith("https:"),
      sameSite: "strict",
      path: "/session",
      maxAge: !logout && data?.refresh ? 86400 : 0,
    });
  return result;
}
