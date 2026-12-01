import { auth } from "@/auth";
import { MarketClient } from "@/components/MarketClient";
import { isWebWritesEnabled } from "@/lib/db/client";
import { getPlayerCards, type OwnedCard } from "@/lib/db/cards";
import {
  enrichMarketListingsWithDiscord,
  getMarketListings,
  type MarketListing,
} from "@/lib/db/market";
import { getPlayerProfile } from "@/lib/db/players";

export const dynamic = "force-dynamic";

export default async function MarketPage() {
  const session = await auth();
  const viewerId = session?.user?.id || null;
  const writesEnabled = isWebWritesEnabled();

  let listings: MarketListing[] = [];
  let viewerComo = 0;
  let listableCards: OwnedCard[] = [];
  let dbError: string | null = null;

  try {
    const rawListings = getMarketListings();
    listings = await enrichMarketListingsWithDiscord(rawListings);

    if (viewerId) {
      const profile = getPlayerProfile(viewerId);
      viewerComo = profile?.como ?? 0;
      if (writesEnabled) {
        listableCards = getPlayerCards(viewerId).filter(
          (c) => !c.inBinder && c.marketPrice === null
        );
      }
    }
  } catch (err) {
    dbError =
      err instanceof Error
        ? err.message
        : "Could not read shared SQLite database.";
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black tracking-tight text-white">
          Photocard Marketplace
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Browse player listings synced with{" "}
          <code className="font-mono text-pink-200">/market</code> in Discord.
        </p>
      </div>

      {dbError ? (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
          <strong>Database Connection Notice:</strong> {dbError}
        </div>
      ) : (
        <MarketClient
          listings={listings}
          viewerId={viewerId}
          viewerComo={viewerComo}
          writesEnabled={writesEnabled}
          listableCards={listableCards}
        />
      )}
    </div>
  );
}
