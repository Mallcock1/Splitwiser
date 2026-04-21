import { requireUser } from "@/lib/auth";
import { getUserNames, getSettings } from "@/lib/db";
import PageShell from "@/app/components/PageShell";
import SettingsForm from "./SettingsForm";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const me = await requireUser();
  const [names, { currency }] = await Promise.all([getUserNames(), getSettings()]);
  return (
    <PageShell meName={names[me]} title="Settings">
      <SettingsForm names={names} currency={currency} />

      <div className="card p-4 mt-4">
        <div className="label mb-2">Export data</div>
        <p className="text-sm text-muted mb-3">
          Download every expense and payment as a CSV that mirrors Splitwise's own export format.
          Safe to re-import back into Splitwiser (duplicates are deduped by content hash).
        </p>
        <a
          href="/api/export"
          className="btn-outline inline-flex"
          download
        >
          Download all data as CSV
        </a>
      </div>
    </PageShell>
  );
}
