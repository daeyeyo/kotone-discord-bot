import Link from "next/link";
import { BookOpen, Home, SearchX, Trophy } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl py-14">
      <div className="rounded-3xl border border-white/10 bg-[#10101a]/95 p-8 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#ff6b8b]/30 bg-[#ff6b8b]/15 text-[#ff6b8b]">
          <SearchX className="h-7 w-7" />
        </div>
        <p className="mt-4 font-mono text-xs font-bold uppercase tracking-widest text-[#ff9bb0]">
          404 • Not Found
        </p>
        <h1 className="mt-2 text-2xl font-extrabold text-white">
          Collector or Page Not Found
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          That player profile or binder page does not exist in{" "}
          <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-pink-200">
            kpop_cards.db
          </code>{" "}
          yet.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-[#ff6b8b] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#ff547a]"
          >
            <Home className="h-4 w-4" />
            Home
          </Link>
          <Link
            href="/leaderboard"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            <Trophy className="h-4 w-4 text-amber-300" />
            Leaderboards
          </Link>
          <Link
            href="/codex"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            <BookOpen className="h-4 w-4 text-sky-300" />
            Card Codex
          </Link>
        </div>
      </div>
    </div>
  );
}
