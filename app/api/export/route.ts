import { sql, getUserNames, getSettings, type Expense, type Settlement, type UserId } from "@/lib/db";

// CSV-escape a single field per RFC 4180.
function esc(v: string | number | null | undefined): string {
  const s = v == null ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function dollars(cents: number): string {
  // Always two decimals, no currency symbol — matches Splitwise export format.
  return (Math.abs(cents) / 100).toFixed(2);
}

// Render one Splitwise-style row. `users[0]` is the column-1 user id, `users[1]` is column-2.
function row(cols: (string | number | null)[]): string {
  return cols.map(esc).join(",");
}

export async function GET() {
  const [names, { currency }, expRes, setRes] = await Promise.all([
    getUserNames(),
    getSettings(),
    sql<Expense>`
      select id, payer_id, amount_cents, description, payer_share_cents,
             to_char(date, 'YYYY-MM-DD') as date,
             category, source_hash, created_at
      from splitwiser.expenses
      order by date asc, created_at asc, id asc
    `,
    sql<Settlement>`
      select id, from_user, to_user, amount_cents,
             to_char(date, 'YYYY-MM-DD') as date,
             source_hash, created_at
      from splitwiser.settlements
      order by date asc, created_at asc, id asc
    `,
  ]);

  // Merge expenses + settlements into a single chronological list (oldest first),
  // matching Splitwise's own export ordering.
  type Item = { date: string; created_at: string; line: string; signedNet: { matt: number; becky: number } };
  const items: Item[] = [];

  for (const e of expRes.rows) {
    // user net = paid - share
    const mattPaid = e.payer_id === "matt" ? e.amount_cents : 0;
    const mattShare = e.payer_id === "matt" ? e.payer_share_cents : e.amount_cents - e.payer_share_cents;
    const beckyPaid = e.payer_id === "becky" ? e.amount_cents : 0;
    const beckyShare = e.payer_id === "becky" ? e.payer_share_cents : e.amount_cents - e.payer_share_cents;
    const mattNet = mattPaid - mattShare;
    const beckyNet = beckyPaid - beckyShare;
    items.push({
      date: e.date,
      created_at: String(e.created_at),
      line: row([
        e.date,
        e.description,
        e.category ?? "",
        dollars(e.amount_cents),
        currency,
        (mattNet / 100).toFixed(2),
        (beckyNet / 100).toFixed(2),
      ]),
      signedNet: { matt: mattNet, becky: beckyNet },
    });
  }

  for (const s of setRes.rows) {
    // Payment convention: sender column = +amount, receiver column = -amount.
    const mattNet = s.from_user === "matt" ? s.amount_cents : -s.amount_cents;
    const beckyNet = s.from_user === "becky" ? s.amount_cents : -s.amount_cents;
    const description = `${names[s.from_user]} paid ${names[s.to_user]}`;
    items.push({
      date: s.date,
      created_at: String(s.created_at),
      line: row([
        s.date,
        description,
        "Payment",
        dollars(s.amount_cents),
        currency,
        (mattNet / 100).toFixed(2),
        (beckyNet / 100).toFixed(2),
      ]),
      signedNet: { matt: mattNet, becky: beckyNet },
    });
  }

  items.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return a.created_at < b.created_at ? -1 : 1;
  });

  const header = row(["Date", "Description", "Category", "Cost", "Currency", names.matt, names.becky]);

  // Running totals for the "Total balance" trailer row, matching Splitwise's exports.
  const totals = items.reduce(
    (acc, it) => ({ matt: acc.matt + it.signedNet.matt, becky: acc.becky + it.signedNet.becky }),
    { matt: 0, becky: 0 },
  );
  const today = new Date().toISOString().slice(0, 10);
  const totalRow = row([today, "Total balance", "", "", currency, (totals.matt / 100).toFixed(2), (totals.becky / 100).toFixed(2)]);

  const body = [header, ...items.map(i => i.line), "", totalRow].join("\n") + "\n";

  const filename = `splitwiser-${today}.csv`;
  return new Response(body, {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}
