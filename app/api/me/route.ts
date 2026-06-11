import { NextRequest, NextResponse } from "next/server";
import { getJKTLSession } from "@/lib/auth";
import { getOrCreateUser } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const session = await getJKTLSession();
  if (!session?.email) return NextResponse.json(null, { status: 401 });
  const user = await getOrCreateUser(session.id || session.email, session.email, session.name || session.email);
  return NextResponse.json(user);
}
