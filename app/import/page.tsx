import { requireUser } from "@/lib/auth";
import { getUserNames, getSettings } from "@/lib/db";
import PageShell from "@/app/components/PageShell";
import ImportClient from "./ImportClient";

export const dynamic = "force-dynamic";

export default async function ImportPage() {
  const me = await requireUser();
  const [names, { currency }] = await Promise.all([getUserNames(), getSettings()]);
  return (
    <PageShell meName={names[me]} title="Import from Splitwise">
      <ImportClient names={names} currency={currency} />
    </PageShell>
  );
}
