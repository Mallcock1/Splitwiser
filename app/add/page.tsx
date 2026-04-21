import { requireUser } from "@/lib/auth";
import { getUserNames, getSettings } from "@/lib/db";
import PageShell from "@/app/components/PageShell";
import AddForm from "./AddForm";

export const dynamic = "force-dynamic";

export default async function AddPage() {
  const me = await requireUser();
  const [names, { currency }] = await Promise.all([getUserNames(), getSettings()]);
  return (
    <PageShell meName={names[me]} title="Add an expense">
      <AddForm names={names} currency={currency} />
    </PageShell>
  );
}
