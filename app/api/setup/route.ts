import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "DATABASE_URL not set" }, { status: 503 });
  }

  const sql = neon(process.env.DATABASE_URL);
  const created: string[] = [];
  const errors: string[] = [];

  async function run(name: string, query: string) {
    try { await sql.query(query); created.push(name); }
    catch (err) { errors.push(`${name}: ${String(err)}`); }
  }

  await run("invoice_users", `
    CREATE TABLE IF NOT EXISTS invoice_users (
      id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      account_id       UUID NOT NULL,
      business_name    TEXT NOT NULL DEFAULT '',
      owner_name       TEXT NOT NULL DEFAULT '',
      email            TEXT NOT NULL,
      phone            TEXT,
      address          TEXT,
      city             TEXT,
      country          TEXT DEFAULT 'Nigeria',
      logo_url         TEXT,
      brand_color      TEXT DEFAULT '#060E2A',
      plan             TEXT NOT NULL DEFAULT 'starter',
      platform_fee_pct NUMERIC(6,4) NOT NULL DEFAULT 0.005,
      paystack_bank_code    TEXT,
      paystack_account_no   TEXT,
      paystack_account_name TEXT,
      paystack_recipient_code TEXT,
      tax_id           TEXT,
      invoice_prefix   TEXT DEFAULT 'INV',
      next_invoice_no  INT NOT NULL DEFAULT 1,
      currency         TEXT NOT NULL DEFAULT 'NGN',
      created_at       TIMESTAMPTZ DEFAULT NOW(),
      updated_at       TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(account_id)
    )
  `);

  await run("invoice_clients", `
    CREATE TABLE IF NOT EXISTS invoice_clients (
      id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id    UUID NOT NULL,
      name       TEXT NOT NULL,
      email      TEXT,
      phone      TEXT,
      address    TEXT,
      city       TEXT,
      country    TEXT DEFAULT 'Nigeria',
      company    TEXT,
      notes      TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  await run("invoices", `
    CREATE TABLE IF NOT EXISTS invoices (
      id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id         UUID NOT NULL,
      client_id       UUID,
      type            TEXT NOT NULL DEFAULT 'invoice',
      invoice_number  TEXT NOT NULL,
      status          TEXT NOT NULL DEFAULT 'draft',
      currency        TEXT NOT NULL DEFAULT 'NGN',
      subtotal        NUMERIC(14,2) NOT NULL DEFAULT 0,
      tax_pct         NUMERIC(6,2) DEFAULT 0,
      tax_amount      NUMERIC(14,2) DEFAULT 0,
      discount_pct    NUMERIC(6,2) DEFAULT 0,
      discount_amount NUMERIC(14,2) DEFAULT 0,
      total           NUMERIC(14,2) NOT NULL DEFAULT 0,
      platform_fee    NUMERIC(14,2) DEFAULT 0,
      paystack_fee    NUMERIC(14,2) DEFAULT 0,
      amount_received NUMERIC(14,2) DEFAULT 0,
      client_name     TEXT NOT NULL DEFAULT '',
      client_email    TEXT,
      client_phone    TEXT,
      client_address  TEXT,
      title           TEXT,
      notes           TEXT,
      footer          TEXT,
      due_date        DATE,
      issued_date     DATE NOT NULL DEFAULT CURRENT_DATE,
      paid_at         TIMESTAMPTZ,
      sent_at         TIMESTAMPTZ,
      paystack_ref    TEXT,
      paystack_link   TEXT,
      recurring_id    UUID,
      created_at      TIMESTAMPTZ DEFAULT NOW(),
      updated_at      TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  await run("invoice_items", `
    CREATE TABLE IF NOT EXISTS invoice_items (
      id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      invoice_id  UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      description TEXT NOT NULL,
      quantity    NUMERIC(10,2) NOT NULL DEFAULT 1,
      unit_price  NUMERIC(14,2) NOT NULL DEFAULT 0,
      amount      NUMERIC(14,2) NOT NULL DEFAULT 0,
      position    INT NOT NULL DEFAULT 0
    )
  `);

  await run("invoice_payments", `
    CREATE TABLE IF NOT EXISTS invoice_payments (
      id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      invoice_id      UUID NOT NULL REFERENCES invoices(id),
      user_id         UUID NOT NULL,
      amount_paid     NUMERIC(14,2) NOT NULL,
      platform_fee    NUMERIC(14,2) NOT NULL DEFAULT 0,
      paystack_fee    NUMERIC(14,2) NOT NULL DEFAULT 0,
      amount_settled  NUMERIC(14,2) NOT NULL DEFAULT 0,
      currency        TEXT DEFAULT 'NGN',
      paystack_ref    TEXT,
      transfer_ref    TEXT,
      status          TEXT DEFAULT 'pending',
      paid_at         TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  await run("invoice_recurring", `
    CREATE TABLE IF NOT EXISTS invoice_recurring (
      id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id        UUID NOT NULL,
      client_id      UUID,
      client_name    TEXT NOT NULL,
      client_email   TEXT,
      title          TEXT,
      items          JSONB NOT NULL DEFAULT '[]',
      currency       TEXT DEFAULT 'NGN',
      subtotal       NUMERIC(14,2) DEFAULT 0,
      tax_pct        NUMERIC(6,2) DEFAULT 0,
      discount_pct   NUMERIC(6,2) DEFAULT 0,
      total          NUMERIC(14,2) DEFAULT 0,
      frequency      TEXT NOT NULL DEFAULT 'monthly',
      next_send_date DATE NOT NULL,
      end_date       DATE,
      active         BOOLEAN DEFAULT TRUE,
      notes          TEXT,
      created_at     TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  // Indexes
  await run("idx_inv_user",    `CREATE INDEX IF NOT EXISTS idx_inv_user    ON invoices(user_id)`);
  await run("idx_inv_status",  `CREATE INDEX IF NOT EXISTS idx_inv_status  ON invoices(status)`);
  await run("idx_inv_client",  `CREATE INDEX IF NOT EXISTS idx_inv_client  ON invoices(client_id)`);
  await run("idx_ic_user",     `CREATE INDEX IF NOT EXISTS idx_ic_user     ON invoice_clients(user_id)`);
  await run("idx_ip_invoice",  `CREATE INDEX IF NOT EXISTS idx_ip_invoice  ON invoice_payments(invoice_id)`);

  // Verify
  let tables: string[] = [];
  try {
    const rows = await sql.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public'
      AND table_name IN ('invoice_users','invoices','invoice_items','invoice_clients','invoice_payments','invoice_recurring')
      ORDER BY table_name
    `);
    tables = rows.map((r: Record<string, unknown>) => r.table_name as string);
  } catch {}

  return NextResponse.json({ ok: errors.length === 0, created, errors, tablesInDb: tables });
}
