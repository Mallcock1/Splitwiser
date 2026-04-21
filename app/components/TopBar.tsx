import Link from "next/link";

export default function TopBar({ meName }: { meName: string }) {
  return (
    <header className="topbar sticky top-0 z-20">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-bold text-lg">
          <span className="inline-block w-7 h-7 rounded-sm bg-white/20 grid place-items-center text-base">≡</span>
          Splitwiser
        </Link>
        <div className="flex items-center gap-4 text-sm">
          <Link href="/settings" className="text-white/85 hover:text-white">Settings</Link>
          <form action="/api/logout" method="post">
            <button type="submit" className="text-white/85 hover:text-white">{meName} ▾</button>
          </form>
        </div>
      </div>
    </header>
  );
}
