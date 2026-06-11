"use client";
import { useEffect, useState } from "react";
import DashboardShell from "./DashboardShell";

const ACCOUNTS_URL = process.env.NEXT_PUBLIC_ACCOUNTS_URL || "https://accounts.jktl.com.ng";

interface User { name: string; email: string; businessName: string; plan: string; }

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser]       = useState<User | null>(null);
  const [status, setStatus]   = useState<"loading" | "ok" | "redirect">("loading");

  useEffect(() => {
    let attempts = 0;
    async function check() {
      attempts++;
      try {
        const res  = await fetch("/api/auth/session", { cache: "no-store" });
        const data = await res.json();

        if (!data.authenticated) {
          if (attempts < 3) { setTimeout(check, 800); return; }
          window.location.href = "/?signin=1";
          return;
        }

        // Cookie exists but email unreadable -- retry a few times
        if (!data.email) {
          if (attempts < 4) { setTimeout(check, 1000); return; }
          // Still no email after retries -- send to sign in
          const accountsUrl = process.env.NEXT_PUBLIC_ACCOUNTS_URL || "https://accounts.jktl.com.ng";
          window.location.href = `${accountsUrl}/sign-out`;
          return;
        }

        // Get or create invoice user record
        const userRes  = await fetch("/api/me", { cache: "no-store" });
        const userData = await userRes.json();

        setUser({
          name:         data.name || "",
          email:        data.email,
          businessName: userData?.business_name || data.name || "",
          plan:         userData?.plan || "starter",
        });
        setStatus("ok");
      } catch {
        if (attempts < 3) { setTimeout(check, 800); return; }
        setStatus("redirect");
      }
    }
    check();
  }, []);

  if (status === "loading") return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#060E2A" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ width: 32, height: 32, border: "2px solid rgba(201,168,76,0.2)", borderTop: "2px solid #C9A84C", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 12px" }} />
        <p style={{ color: "rgba(226,232,240,0.4)", fontSize: "0.85rem", fontFamily: "sans-serif" }}>Loading...</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    </div>
  );

  return <DashboardShell user={user || undefined}>{children}</DashboardShell>;
}
