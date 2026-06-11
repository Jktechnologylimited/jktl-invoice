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
  if (!sessionCookie) return NextResponse.json({ authenticated: false });
  const secret = process.env.AUTH_SECRET;
  if (!secret) return NextResponse.json({ authenticated: true, name: null, email: null, id: null });
  try {
    const { jwtDecrypt } = await import("jose");
    const key = new TextEncoder().encode(secret);
    const { payload } = await jwtDecrypt(sessionCookie, key);
    const p = payload as Record<string, unknown>;
    return NextResponse.json({ authenticated: true, email: p.email || null, name: p.name || null, id: p.sub || p.id || null });
  } catch {
    try {
      const parts = sessionCookie.split(".");
      if (parts.length === 3) {
        const b64 = parts[1].replace(/-/g,"+").replace(/_/g,"/");
        const padded = b64 + "=".repeat((4-b64.length%4)%4);
        const decoded = JSON.parse(Buffer.from(padded,"base64").toString("utf-8"));
        if (decoded.email) return NextResponse.json({ authenticated: true, email: decoded.email, name: decoded.name||null, id: decoded.sub||decoded.id||null });
      }
    } catch {}
    return NextResponse.json({ authenticated: true, name: null, email: null, id: null });
  }
}
