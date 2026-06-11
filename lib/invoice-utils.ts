// Generate next invoice number for a user
export async function getNextInvoiceNumber(userId: string, prefix: string = "INV"): Promise<string> {
  try {
    const { sql } = await import("@/lib/db");
    const rows = await sql`
      UPDATE invoice_users
      SET next_invoice_no = next_invoice_no + 1
      WHERE id = ${userId}
      RETURNING next_invoice_no - 1 AS num, invoice_prefix
    `;
    const num    = rows[0]?.num    || 1;
    const pfx    = rows[0]?.invoice_prefix || prefix;
    return `${pfx}-${String(num).padStart(4, "0")}`;
  } catch {
    return `${prefix}-${Date.now()}`;
  }
}

// Calculate invoice totals
export function calcInvoiceTotals(
  items: { quantity: number; unit_price: number }[],
  taxPct: number = 0,
  discountPct: number = 0
) {
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
  const discount_amount = (subtotal * discountPct) / 100;
  const taxable  = subtotal - discount_amount;
  const tax_amount = (taxable * taxPct) / 100;
  const total = taxable + tax_amount;
  return { subtotal, discount_amount, tax_amount, total };
}

// Calculate platform and Paystack fees
export function calcFees(total: number, platformFeePct: number = 0.005) {
  const platform_fee = Math.round(total * platformFeePct * 100) / 100;
  // Paystack: 1.5% + ₦100 (capped at ₦2000 for NGN transactions above ₦2500)
  const paystack_pct_fee = Math.round(total * 0.015 * 100) / 100;
  const paystack_flat    = total >= 2500 ? 100 : 0;
  const paystack_fee     = Math.min(paystack_pct_fee + paystack_flat, 2000);
  // What the payer actually pays
  const amount_to_charge = total + platform_fee + paystack_fee;
  // What the invoice creator receives
  const amount_received  = total;
  return { platform_fee, paystack_fee, amount_to_charge, amount_received };
}

// Format currency
export function fmtCurrency(amount: number, currency: string = "NGN"): string {
  if (currency === "NGN") return "N" + Number(amount || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (currency === "USD") return "$" + Number(amount || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (currency === "GBP") return "£" + Number(amount || 0).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${currency} ${Number(amount || 0).toFixed(2)}`;
}

// Status colors
export const STATUS_COLORS: Record<string, { bg: string; color: string }> = {
  draft:    { bg: "rgba(107,114,128,0.15)", color: "#9CA3AF" },
  sent:     { bg: "rgba(59,130,246,0.15)",  color: "#60A5FA" },
  viewed:   { bg: "rgba(139,92,246,0.15)",  color: "#A78BFA" },
  paid:     { bg: "rgba(16,185,129,0.15)",  color: "#34D399" },
  overdue:  { bg: "rgba(239,68,68,0.15)",   color: "#F87171" },
  cancelled:{ bg: "rgba(107,114,128,0.1)",  color: "#6B7280" },
  estimate: { bg: "rgba(201,168,76,0.15)",  color: "#C9A84C" },
  accepted: { bg: "rgba(16,185,129,0.15)",  color: "#34D399" },
  declined: { bg: "rgba(239,68,68,0.15)",   color: "#F87171" },
};

export const CURRENCIES = [
  { code: "NGN", label: "NGN -- Nigerian Naira",    symbol: "N"  },
  { code: "USD", label: "USD -- US Dollar",          symbol: "$"  },
  { code: "GBP", label: "GBP -- British Pound",      symbol: "£"  },
  { code: "EUR", label: "EUR -- Euro",               symbol: "€"  },
  { code: "GHS", label: "GHS -- Ghanaian Cedi",      symbol: "GH₵"},
  { code: "KES", label: "KES -- Kenyan Shilling",    symbol: "KSh"},
  { code: "ZAR", label: "ZAR -- South African Rand", symbol: "R"  },
];
