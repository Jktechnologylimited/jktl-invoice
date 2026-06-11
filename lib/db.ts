import { neon } from "@neondatabase/serverless";

const DATABASE_URL = process.env.DATABASE_URL || "";
export const sql = DATABASE_URL ? neon(DATABASE_URL) : null as any;

// ── HELPERS ───────────────────────────────────────────────────────────────────

export async function getUserByAccountId(accountId: string) {
  if (!sql) return null;
  try {
    const rows = await sql`SELECT * FROM invoice_users WHERE account_id = ${accountId} LIMIT 1`;
    return rows[0] || null;
  } catch { return null; }
}

export async function getUserByEmail(email: string) {
  if (!sql) return null;
  try {
    const rows = await sql`
      SELECT iu.* FROM invoice_users iu
      JOIN jktl_accounts ja ON ja.id = iu.account_id
      WHERE ja.email = ${email.toLowerCase()} LIMIT 1
    `;
    return rows[0] || null;
  } catch { return null; }
}

export async function getOrCreateUser(accountId: string, email: string, name: string) {
  if (!sql) return null;
  try {
    const existing = await getUserByAccountId(accountId);
    if (existing) return existing;
    const rows = await sql`
      INSERT INTO invoice_users (account_id, business_name, owner_name, email, plan, platform_fee_pct)
      VALUES (${accountId}, ${name}, ${name}, ${email.toLowerCase()}, 'starter', 0.005)
      RETURNING *
    `;
    return rows[0];
  } catch { return null; }
}

export async function getInvoiceById(id: string) {
  if (!sql) return null;
  try {
    const rows = await sql`SELECT * FROM invoices WHERE id = ${id} LIMIT 1`;
    return rows[0] || null;
  } catch { return null; }
}

export async function getInvoiceWithItems(id: string) {
  if (!sql) return null;
  try {
    const invoices = await sql`SELECT * FROM invoices WHERE id = ${id} LIMIT 1`;
    if (!invoices[0]) return null;
    const items = await sql`SELECT * FROM invoice_items WHERE invoice_id = ${id} ORDER BY position ASC`;
    return { ...invoices[0], items };
  } catch { return null; }
}

export async function getInvoicesByUser(userId: string, status?: string) {
  if (!sql) return [];
  try {
    if (status) {
      return await sql`SELECT * FROM invoices WHERE user_id = ${userId} AND status = ${status} ORDER BY created_at DESC`;
    }
    return await sql`SELECT * FROM invoices WHERE user_id = ${userId} ORDER BY created_at DESC LIMIT 100`;
  } catch { return []; }
}

export async function getClientsByUser(userId: string) {
  if (!sql) return [];
  try {
    return await sql`SELECT * FROM invoice_clients WHERE user_id = ${userId} ORDER BY name ASC`;
  } catch { return []; }
}

export async function getUserStats(userId: string) {
  if (!sql) return null;
  try {
    const rows = await sql`
      SELECT
        COUNT(*)                                         AS total_invoices,
        COUNT(*) FILTER (WHERE status = 'paid')          AS paid_invoices,
        COUNT(*) FILTER (WHERE status = 'sent')          AS sent_invoices,
        COUNT(*) FILTER (WHERE status = 'overdue')       AS overdue_invoices,
        COUNT(*) FILTER (WHERE status = 'draft')         AS draft_invoices,
        COALESCE(SUM(total) FILTER (WHERE status = 'paid'), 0)  AS total_earned,
        COALESCE(SUM(total) FILTER (WHERE status = 'sent' OR status = 'overdue'), 0) AS total_outstanding
      FROM invoices WHERE user_id = ${userId}
    `;
    return rows[0];
  } catch { return null; }
}
