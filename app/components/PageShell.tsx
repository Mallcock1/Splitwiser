import Link from "next/link";
import TopBar from "./TopBar";

export default function PageShell({
  meName, title, backHref = "/", children,
}: {
  meName: string;
  title: string;
  backHref?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <TopBar meName={meName} />
      <div className="max-w-3xl mx-auto px-4 py-4 sm:py-6">
        <div className="flex items-center justify-between mb-4">
          <Link href={backHref} className="text-muted hover:text-ink text-sm">← Back</Link>
          <h1 className="font-bold">{title}</h1>
          <div className="w-12" />
        </div>
        {children}
      </div>
    </>
  );
}
