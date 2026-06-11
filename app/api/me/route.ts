import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser } from "@/lib/db";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  // Try local session check first
  const sessionRes  = await fetch(new URL("/api/auth/session", req.url), {
    headers: { cookie: req.headers.get("cookie") || "" },
    cache: "no-store",
  });
  const sessionData = await sessionRes.json();

  let email = sessionData.email as string | null;
  let name  = sessionData.name  as string | null;
  let id    = sessionData.id    as string | null;

  // If can't read from local, proxy to accounts.jktl.com.ng
  if (!email) {
    try {
      const accountsUrl = process.env.NEXT_PUBLIC_ACCOUNTS_URL || "https://accounts.jktl.com.ng";
      const accountsRes = await fetch(`${accountsUrl}/api/auth/session`, {
        headers: { cookie: req.headers.get("cookie") || "" },
        cache: "no-store",
      });
      const accountsData = await accountsRes.json();
      if (accountsData.email) {
        email = accountsData.email;
        name  = accountsData.name || null;
        id    = accountsData.id   || null;
      }
    } catch {}
  }

  if (!email) return NextResponse.json(null, { status: 401 });

  const user = await getOrCreateUser(id || email, email, name || email);
  return NextResponse.json(user);
}
