import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { sql, getUserNames, getSettings, otherUser, type Expense, type Settlement, type UserId } from "@/lib/db";
import { computeBalance } from "@/lib/balance";
import { fmtMoney } from "@/lib/money";
import { categoryStyle } from "@/lib/categories";
import TopBar from "@/app/components/TopBar";

export const dynamic = "force-dynamic";

type FeedItem =
  | (Expense & { kind: "expense" })
  | (Settlement & { kind: "settlement" });

export default async function Home({ searchParams }: { searchParams?: { all?: string } }) {
  const me = await requireUser();
  const showAll = searchParams?.all === "1";
  const perTableLimit = showAll ? 100_000 : 500;

  const [names, { currency }, balance, expenseRes, settlementRes, countsRes] = await Promise.all([
    getUserNames(),
    getSettings(),
    computeBalance(me),
    sql<Expense>`
      select id, payer_id, amount_cents, description, payer_share_cents,
             to_char(date, 'YYYY-MM-DD') as date,
             category, source_hash, created_at
      from splitwiser.expenses
      order by date desc, created_at desc, id desc
      limit ${perTableLimit}
    `,
    sql<Settlement>`
      select id, from_user, to_user, amount_cents,
             to_char(date, 'YYYY-MM-DD') as date,
             source_hash, created_at
      from splitwiser.settlements
      order by date desc, created_at desc, id desc
      limit ${perTableLimit}
    `,
    sql<{ expenses: string; settlements: string }>`
      select (select count(*) from splitwiser.expenses)    as expenses,
             (select count(*) from splitwiser.settlements) as settlements
    `,
  ]);
  const totalExpenses = Number(countsRes.rows[0]?.expenses ?? 0);
  const totalSettlements = Number(countsRes.rows[0]?.settlements ?? 0);
  const loadedAll = expenseRes.rows.length >= totalExpenses && settlementRes.rows.length >= totalSettlements;

  const feed: FeedItem[] = [
    ...expenseRes.rows.map(e => ({ ...e, kind: "expense" as const })),
    ...settlementRes.rows.map(s => ({ ...s, kind: "settlement" as const })),
  ].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.created_at < b.created_at ? 1 : -1;
  });

  const groups = groupByMonth(feed);
  const other = otherUser(me);

  return (
    <>
      <TopBar meName={names[me]} />
      <div className="max-w-6xl mx-auto px-4 py-4 sm:py-6 grid gap-4 sm:gap-6 md:grid-cols-[1fr_280px]">
        <main className="card overflow-hidden">
          <GroupHeader balance={balance} names={names} currency={currency} />
          {groups.length === 0 ? (
            <div className="p-10 text-center text-muted">
              No activity yet. Click “Add an expense” to get started.
            </div>
          ) : (
            <>
              {groups.map(g => (
                <section key={g.label}>
                  <div className="month-divider flex items-center justify-between">
                    <span>{g.label}</span>
                  </div>
                  <div className="divide-y divide-line">
                    {g.items.map(item =>
                      item.kind === "expense" ? (
                        <ExpenseRow key={"e" + item.id} e={item} me={me} names={names} currency={currency} />
                      ) : (
                        <SettlementRow key={"s" + item.id} s={item} me={me} names={names} currency={currency} />
                      ),
                    )}
                  </div>
                </section>
              ))}
              {!loadedAll && (
                <div className="px-4 py-4 text-center border-t border-line">
                  <Link href="/?all=1" className="text-brand font-semibold hover:underline">
                    Load all earlier activity
                  </Link>
                  <div className="text-xs text-muted mt-1">
                    Showing latest {feed.length} of {totalExpenses + totalSettlements} entries
                  </div>
                </div>
              )}
            </>
          )}
        </main>

        <aside className="space-y-4">
          <BalancesCard me={me} balance={balance} names={names} currency={currency} />
          <QuickLinks />
        </aside>
      </div>
    </>
  );
}

/* ---------------- Group header ---------------- */

function GroupHeader({
  balance, names, currency,
}: {
  balance: { me: UserId; other: UserId; net_cents: number };
  names: Record<UserId, string>;
  currency: string;
}) {
  const { me, other, net_cents } = balance;
  let subtitle: React.ReactNode;
  if (net_cents === 0) subtitle = <span className="text-muted">You are settled up</span>;
  else if (net_cents > 0) subtitle = (
    <span className="text-owed">{names[other]} owes you <strong>{fmtMoney(net_cents, currency)}</strong></span>
  );
  else subtitle = (
    <span className="text-owe">You owe {names[other]} <strong>{fmtMoney(net_cents, currency)}</strong></span>
  );

  return (
    <div className="p-4 sm:p-5 border-b border-line flex items-center flex-wrap gap-3 sm:gap-4">
      <div className="w-12 h-12 rounded-full bg-brand-light text-brand grid place-items-center font-bold text-lg shrink-0">
        {names[me][0]}{names[other][0]}
      </div>
      <div className="flex-1 min-w-[10rem]">
        <div className="text-xl sm:text-2xl font-bold text-ink leading-tight">Expenses</div>
        <div className="text-sm mt-0.5">{subtitle}</div>
      </div>
      <div className="flex gap-2 w-full sm:w-auto">
        <Link href="/add" className="btn-cta flex-1 sm:flex-initial">Add an expense</Link>
        <Link href="/settle" className="btn-ghost-brand flex-1 sm:flex-initial">Settle up</Link>
      </div>
    </div>
  );
}

/* ---------------- Rows ---------------- */

function DateCell({ iso }: { iso: string }) {
  const d = new Date(iso + "T00:00:00");
  const mon = d.toLocaleDateString(undefined, { month: "short" }).toUpperCase();
  const day = d.getDate();
  return (
    <div className="w-10 text-center shrink-0">
      <div className="text-[10px] font-bold tracking-wider text-muted">{mon}</div>
      <div className="text-xl leading-none font-light text-ink mt-0.5">{day}</div>
    </div>
  );
}

function IconBox({ emoji, bg }: { emoji: string; bg: string }) {
  return (
    <div
      className="w-10 h-10 rounded flex items-center justify-center text-lg shrink-0"
      style={{ background: bg }}
    >
      <span>{emoji}</span>
    </div>
  );
}

function ExpenseRow({
  e, me, names, currency,
}: {
  e: Expense; me: UserId; names: Record<UserId, string>; currency: string;
}) {
  const iPaid = e.payer_id === me;
  const myDelta = iPaid ? e.amount_cents - e.payer_share_cents : -(e.amount_cents - e.payer_share_cents);
  const style = categoryStyle(e.category);
  const payerName = iPaid ? "You" : names[e.payer_id];
  // "Other" is whoever isn't the signed-in user, regardless of who paid.
  const otherName = names[otherUser(me)];

  return (
    <Link href={`/expense/${e.id}`} className="flex items-center gap-3 sm:gap-4 px-3 sm:px-4 py-3 hover:bg-gray-50">
      <DateCell iso={e.date} />
      <IconBox emoji={style.emoji} bg={style.bg} />
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-ink truncate">{e.description}</div>
        <div className="sm:hidden text-xs text-muted truncate">
          {payerName} paid {fmtMoney(e.amount_cents, currency)}
        </div>
      </div>
      <div className="amount-col hidden sm:block w-24">
        <div className="text-[11px] text-muted">{payerName} paid</div>
        <div className="font-semibold text-ink">{fmtMoney(e.amount_cents, currency)}</div>
      </div>
      <div className="amount-col w-24 sm:w-28">
        {myDelta === 0 ? (
          <>
            <div className="text-[11px] text-muted">not involved</div>
            <div className="font-semibold text-muted">—</div>
          </>
        ) : (
          <>
            <div className={`text-[11px] ${myDelta > 0 ? "text-owed" : "text-owe"}`}>
              {myDelta > 0 ? `you lent ${otherName}` : `${otherName} lent you`}
            </div>
            <div className={`font-semibold ${myDelta > 0 ? "text-owed" : "text-owe"}`}>
              {fmtMoney(myDelta, currency)}
            </div>
          </>
        )}
      </div>
    </Link>
  );
}

function SettlementRow({
  s, me, names, currency,
}: {
  s: Settlement; me: UserId; names: Record<UserId, string>; currency: string;
}) {
  const iPaid = s.from_user === me;
  const title = iPaid ? `You paid ${names[s.to_user]}` : `${names[s.from_user]} paid you`;
  return (
    <Link href={`/settlement/${s.id}`} className="flex items-center gap-3 sm:gap-4 px-3 sm:px-4 py-3 hover:bg-gray-50">
      <DateCell iso={s.date} />
      <IconBox emoji="💸" bg="#e8faf5" />
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-ink truncate">{title}</div>
        <div className="sm:hidden text-xs text-muted truncate">Payment · {fmtMoney(s.amount_cents, currency)}</div>
      </div>
      <div className="amount-col hidden sm:block w-24">
        <div className="text-[11px] text-muted">payment</div>
        <div className="font-semibold text-ink">{fmtMoney(s.amount_cents, currency)}</div>
      </div>
      <div className="amount-col w-24 sm:w-28">
        <div className="text-[11px] text-muted">&nbsp;</div>
        <div className="font-semibold text-muted">—</div>
      </div>
    </Link>
  );
}

/* ---------------- Sidebar ---------------- */

function BalancesCard({
  me, balance, names, currency,
}: {
  me: UserId;
  balance: { me: UserId; other: UserId; net_cents: number };
  names: Record<UserId, string>;
  currency: string;
}) {
  const other = balance.other;
  const net = balance.net_cents;

  return (
    <div>
      <div className="label mb-3">Group balances</div>
      <div className="space-y-4">
        <BalanceLine
          name={names[me]}
          statusColor={net > 0 ? "text-owed" : net < 0 ? "text-owe" : "text-muted"}
          statusText={
            net === 0 ? "settled up"
              : net > 0 ? <>gets back <strong>{fmtMoney(net, currency)}</strong></>
                : <>owes <strong>{fmtMoney(net, currency)}</strong></>
          }
          accent="#1cc29f"
        />
        <BalanceLine
          name={names[other]}
          statusColor={net < 0 ? "text-owed" : net > 0 ? "text-owe" : "text-muted"}
          statusText={
            net === 0 ? "settled up"
              : net > 0 ? <>owes <strong>{fmtMoney(net, currency)}</strong></>
                : <>gets back <strong>{fmtMoney(net, currency)}</strong></>
          }
          accent="#2b3e47"
        />
      </div>
    </div>
  );
}

function BalanceLine({
  name, statusColor, statusText, accent,
}: {
  name: string; statusColor: string; statusText: React.ReactNode; accent: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 rounded-full shrink-0" style={{ background: accent }} />
      <div className="min-w-0">
        <div className="font-semibold text-ink truncate">{name}</div>
        <div className={`text-sm ${statusColor}`}>{statusText}</div>
      </div>
    </div>
  );
}

function QuickLinks() {
  return (
    <div className="card p-4 text-sm">
      <div className="label mb-2">Tools</div>
      <ul className="space-y-2">
        <li><Link href="/import" className="text-brand hover:underline">Import from Splitwise CSV</Link></li>
        <li><Link href="/settings" className="text-brand hover:underline">Settings</Link></li>
      </ul>
    </div>
  );
}

/* ---------------- Helpers ---------------- */

function groupByMonth(items: FeedItem[]) {
  const map = new Map<string, FeedItem[]>();
  for (const it of items) {
    const d = new Date(it.date + "T00:00:00");
    const label = d.toLocaleDateString(undefined, { month: "long", year: "numeric" }).toUpperCase();
    const arr = map.get(label) ?? [];
    arr.push(it);
    map.set(label, arr);
  }
  return Array.from(map.entries()).map(([label, items]) => ({ label, items }));
}
