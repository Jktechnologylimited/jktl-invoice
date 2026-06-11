import { cookies } from "next/headers";

export interface JKTLSession {
  id: string;
  email: string;
  name: string;
}

export async function getJKTLSession(): Promise<JKTLSession | null> {
  const cookieStore = await cookies();

  const sessionCookie =
    cookieStore.get("jktl-session-token")?.value ||
    cookieStore.get("authjs.session-token")?.value ||
    cookieStore.get("next-auth.session-token")?.value ||
    cookieStore.get("__Secure-authjs.session-token")?.value ||
    cookieStore.get("__Secure-next-auth.session-token")?.value;

  if (!sessionCookie) return null;

  const secret = process.env.AUTH_SECRET;
  if (!secret) return null;

  try {
    const { jwtDecrypt } = await import("jose");
    const key = new TextEncoder().encode(secret);
    const { payload } = await jwtDecrypt(sessionCookie, key);
    const p = payload as Record<string, unknown>;
    const email = (p.email as string) || null;
    const name  = (p.name  as string) || "";
    const id    = (p.sub   as string) || (p.id as string) || "";
    if (!email) return null;
    return { id, email, name };
  } catch {
    // Fallback: base64 decode
    try {
      const parts = sessionCookie.split(".");
      if (parts.length === 3) {
        const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
        const padded = b64 + "=".repeat((4 - b64.length % 4) % 4);
        const decoded = JSON.parse(Buffer.from(padded, "base64").toString("utf-8"));
        const email = decoded.email || decoded?.user?.email;
        if (!email) return null;
        return { id: decoded.sub || decoded.id || "", email, name: decoded.name || "" };
      }
    } catch {}
    return null;
  }
}

// For client-side use - calls the session API
export async function getClientSession(): Promise<JKTLSession | null> {
  try {
    const res = await fetch("/api/auth/session", { cache: "no-store" });
    const data = await res.json();
    if (!data.authenticated || !data.email) return null;
    return { id: data.id || "", email: data.email, name: data.name || "" };
  } catch { return null; }
}
