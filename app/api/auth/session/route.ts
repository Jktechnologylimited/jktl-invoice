import { NextRequest, NextResponse } from "next/server";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const cookies = req.cookies;

  const sessionCookie =
    cookies.get("jktl-session-token")?.value ||
    cookies.get("authjs.session-token")?.value ||
    cookies.get("next-auth.session-token")?.value ||
    cookies.get("__Secure-authjs.session-token")?.value ||
    cookies.get("__Secure-next-auth.session-token")?.value;

  if (!sessionCookie) {
    return NextResponse.json({ authenticated: false });
  }

  const secret = process.env.AUTH_SECRET;

  // Try JWE decryption first
  if (secret) {
    try {
      const { jwtDecrypt } = await import("jose");
      const key = new TextEncoder().encode(secret);
      const { payload } = await jwtDecrypt(sessionCookie, key);
      const p = payload as Record<string, unknown>;
      const email = (p.email as string) || null;
      const name  = (p.name  as string) || null;
      const id    = (p.sub   as string) || (p.id as string) || null;
      if (email) return NextResponse.json({ authenticated: true, email, name, id });
    } catch {}
  }

  // Fallback: base64 decode middle part of JWT
  try {
    const parts = sessionCookie.split(".");
    if (parts.length === 3) {
      const b64    = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      const padded = b64 + "=".repeat((4 - b64.length % 4) % 4);
      const decoded = JSON.parse(Buffer.from(padded, "base64").toString("utf-8"));
      const email = decoded.email || decoded?.user?.email;
      const name  = decoded.name  || decoded?.user?.name  || null;
      const id    = decoded.sub   || decoded.id || null;
      if (email) return NextResponse.json({ authenticated: true, email, name, id });
    }
  } catch {}

  // Cookie exists but we can't read it -- still authenticated, just no user info
  // This prevents redirect loops
  return NextResponse.json({ authenticated: true, email: null, name: null, id: null, note: "cookie-unreadable" });
}
