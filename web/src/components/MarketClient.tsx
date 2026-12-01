"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Copy,
  Loader2,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import {
  ERAS,
  ERA_ORDER,
  MARKET_TAX_RATE,
  RARITY_ORDER,
  S_MEMBERS,
  S_ORDER,
  getRarityMeta,
} from "@/lib/catalog";
import type { OwnedCard } from "@/lib/db/cards";
import type { MarketListing } from "@/lib/db/market";

interface MarketClientProps {
  listings: MarketListing[];
  viewerId: string | null;
  viewerComo: number;
  writesEnabled: boolean;
  listableCards: OwnedCard[];
}

type MarketSort = "newest" | "price_asc" | "price_desc" | "rarity";

const PAGE_SIZE = 24;

export function MarketClient({
  listings,
  viewerId,
  viewerComo,
  writesEnabled,
  listableCards,
}: MarketClientProps) {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [eraFilter, setEraFilter] = useState("ALL");
  const [memberFilter, setMemberFilter] = useState("ALL");
  const [rarityFilter, setRarityFilter] = useState("ALL");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sortBy, setSortBy] = useState<MarketSort>("newest");
  const [myListingsOnly, setMyListingsOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [busySerial, setBusySerial] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Confirm buy modal
  const [confirmBuy, setConfirmBuy] = useState<MarketListing | null>(null);

  // List a card modal
  const [showListModal, setShowListModal] = useState(false);
  const [listSearch, setListSearch] = useState("");
  const [selectedListSerial, setSelectedListSerial] = useState(
    listableCards[0]?.serial ?? ""
  );
  const [listPrice, setListPrice] = useState("");
  const [listSubmitting, setListSubmitting] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const filteredListings = useMemo(() => {
    const query = search.trim().toLowerCase();
    const minP = minPrice.trim() ? Number(minPrice) : null;
    const maxP = maxPrice.trim() ? Number(maxPrice) : null;

    const list = listings.filter((item) => {
      if (myListingsOnly && viewerId && item.sellerId !== viewerId) return false;
      if (eraFilter !== "ALL" && item.era !== eraFilter) return false;
      if (memberFilter !== "ALL" && item.memberCode !== memberFilter)
        return false;
      if (rarityFilter !== "ALL" && item.rarity !== rarityFilter) return false;
      if (minP !== null && Number.isFinite(minP) && item.price < minP)
        return false;
      if (maxP !== null && Number.isFinite(maxP) && item.price > maxP)
        return false;
      if (query) {
        const haystack =
          `${item.serial} ${item.memberName} ${item.memberFullName} ${item.eraName} ${item.rarity} ${item.sellerName}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "price_asc") return a.price - b.price || b.id - a.id;
      if (sortBy === "price_desc") return b.price - a.price || b.id - a.id;
      if (sortBy === "rarity") {
        return (
          b.rarityRank - a.rarityRank ||
          a.price - b.price ||
          b.id - a.id
        );
      }
      return b.id - a.id;
    });
  }, [
    listings,
    myListingsOnly,
    viewerId,
    eraFilter,
    memberFilter,
    rarityFilter,
    minPrice,
    maxPrice,
    search,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredListings.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedListings = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredListings.slice(start, start + PAGE_SIZE);
  }, [filteredListings, safePage]);

  const filteredListableCards = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    if (!q) return listableCards;
    return listableCards.filter((c) =>
      `${c.serial} ${c.memberName} ${c.eraName} ${c.rarity}`
        .toLowerCase()
        .includes(q)
    );
  }, [listableCards, listSearch]);

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleUnlist = async (serial: string) => {
    setBusySerial(serial);
    setActionMessage(null);
    try {
      const res = await fetch("/api/actions/market/unlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serial }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setActionMessage({
          type: "error",
          text: data.error ?? "Failed to unlist card.",
        });
      } else {
        setActionMessage({
          type: "success",
          text: `Unlisted ${serial} from the market.`,
        });
        router.refresh();
      }
    } catch {
      setActionMessage({ type: "error", text: "Network error while unlisting." });
    } finally {
      setBusySerial(null);
    }
  };

  const handleConfirmBuy = async () => {
    if (!confirmBuy) return;
    const target = confirmBuy;
    setBusySerial(target.serial);
    setActionMessage(null);
    try {
      const res = await fetch("/api/actions/market/buy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serial: target.serial }),
      });
      const data = (await res.json()) as {
        error?: string;
        price?: number;
        newBuyerBalance?: number;
      };
      if (!res.ok) {
        setActionMessage({
          type: "error",
          text: data.error ?? "Purchase failed.",
        });
      } else {
        setActionMessage({
          type: "success",
          text: `Purchased ${target.rarity} ${target.memberName} (${target.serial}) for ${target.price.toLocaleString()} COMO!`,
        });
        setConfirmBuy(null);
        router.refresh();
      }
    } catch {
      setActionMessage({
        type: "error",
        text: "Network error while processing purchase.",
      });
    } finally {
      setBusySerial(null);
    }
  };

  const handleListSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setListError(null);
    const parsedPrice = Number.parseInt(listPrice.trim(), 10);
    if (!selectedListSerial) {
      setListError("Choose a card to list.");
      return;
    }
    if (!Number.isInteger(parsedPrice) || parsedPrice <= 0) {
      setListError("Enter a positive whole-number COMO price.");
      return;
    }

    setListSubmitting(true);
    try {
      const res = await fetch("/api/actions/market/list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serial: selectedListSerial,
          price: parsedPrice,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setListError(data.error ?? "Could not list card.");
      } else {
        setShowListModal(false);
        setListPrice("");
        setActionMessage({
          type: "success",
          text: `Listed ${selectedListSerial} for ${parsedPrice.toLocaleString()} COMO.`,
        });
        router.refresh();
      }
    } catch {
      setListError("Network error while listing card.");
    } finally {
      setListSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Status & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#10101a]/90 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <span className="text-zinc-300">
            <strong className="text-white">{filteredListings.length}</strong>{" "}
            {filteredListings.length === 1 ? "listing" : "listings"}
          </span>
          {viewerId && (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-200">
              <Coins className="h-3.5 w-3.5 text-amber-300" />
              Your Balance: {viewerComo.toLocaleString()} COMO
            </span>
          )}
        </div>

        {viewerId && writesEnabled ? (
          <button
            type="button"
            disabled={listableCards.length === 0}
            onClick={() => {
              setListError(null);
              setSelectedListSerial(listableCards[0]?.serial ?? "");
              setShowListModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#ff6b8b] px-4 py-2 text-xs font-bold text-white shadow-[0_0_20px_-4px_rgba(255,107,139,0.7)] transition hover:bg-[#ff547a] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {listableCards.length > 0 ? "List a Card" : "No Unlisted Cards"}
          </button>
        ) : (
          <span className="text-xs text-zinc-400">
            {writesEnabled
              ? "Sign in with Discord to buy or list cards."
              : "Use /buy <serial> or /list <serial> <price> in Discord."}
          </span>
        )}
      </div>

      {actionMessage && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
            actionMessage.type === "success"
              ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-200"
              : "border-rose-500/40 bg-rose-950/30 text-rose-200"
          }`}
        >
          <span>{actionMessage.text}</span>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="text-xs opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="rounded-2xl border border-white/10 bg-[#10101a]/90 p-4">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-7">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search serial, member, era, or seller..."
              className="h-10 w-full rounded-xl border border-white/10 bg-black/40 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#ff6b8b]/60 focus:outline-none"
            />
          </div>

          <select
            value={eraFilter}
            onChange={(e) => {
              setEraFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-white/10 bg-black/40 px-3 text-sm text-zinc-200 focus:border-[#ff6b8b]/60 focus:outline-none"
          >
            <option value="ALL">All Eras</option>
            {ERA_ORDER.map((era) => (
              <option key={era} value={era}>
                {ERAS[era].name}
              </option>
            ))}
          </select>

          <select
            value={memberFilter}
            onChange={(e) => {
              setMemberFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-white/10 bg-black/40 px-3 text-sm text-zinc-200 focus:border-[#ff6b8b]/60 focus:outline-none"
          >
            <option value="ALL">All 24 Members</option>
            {S_ORDER.map((code, idx) => (
              <option key={code} value={code}>
                S{idx + 1} • {S_MEMBERS[code]?.name ?? code}
              </option>
            ))}
          </select>

          <select
            value={rarityFilter}
            onChange={(e) => {
              setRarityFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-white/10 bg-black/40 px-3 text-sm text-zinc-200 focus:border-[#ff6b8b]/60 focus:outline-none"
          >
            <option value="ALL">All Rarities</option>
            {RARITY_ORDER.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              value={minPrice}
              onChange={(e) => {
                setMinPrice(e.target.value);
                setPage(1);
              }}
              placeholder="Min"
              aria-label="Minimum COMO price"
              className="h-10 w-1/2 rounded-xl border border-white/10 bg-black/40 px-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#ff6b8b]/60 focus:outline-none"
            />
            <input
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value);
                setPage(1);
              }}
              placeholder="Max"
              aria-label="Maximum COMO price"
              className="h-10 w-1/2 rounded-xl border border-white/10 bg-black/40 px-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#ff6b8b]/60 focus:outline-none"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as MarketSort);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-white/10 bg-black/40 px-3 text-sm text-zinc-200 focus:border-[#ff6b8b]/60 focus:outline-none"
          >
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Sort: Price Low → High</option>
            <option value="price_desc">Sort: Price High → Low</option>
            <option value="rarity">Sort: Rarity</option>
          </select>
        </div>

        {viewerId && (
          <div className="mt-3 flex items-center gap-2 border-t border-white/5 pt-3">
            <button
              type="button"
              onClick={() => {
                setMyListingsOnly((prev) => !prev);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                myListingsOnly
                  ? "border-[#ff6b8b]/60 bg-[#ff6b8b]/15 text-[#ff9bb0]"
                  : "border-white/10 bg-white/5 text-zinc-400 hover:text-white"
              }`}
            >
              <Tag className="h-3 w-3" />
              My Listings Only
            </button>
          </div>
        )}
      </div>

      {/* Listings Grid */}
      {pagedListings.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/15 bg-[#10101a]/60 px-6 py-16 text-center">
          <p className="text-base font-semibold text-white">
            {listings.length === 0
              ? "The marketplace is currently empty"
              : "No listings match these filters"}
          </p>
          <p className="mt-1 text-sm text-zinc-400">
            {listings.length === 0
              ? "List a card using /list in Discord to put it up for sale."
              : "Try clearing your search or widening your price range."}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {pagedListings.map((item) => {
              const rarity = getRarityMeta(item.rarity);
              const isOwn = viewerId === item.sellerId;
              const canAfford = viewerComo >= item.price;
              const isBusy = busySerial === item.serial;
              const showImage = Boolean(item.imageUrl) && !failedImages[item.serial];

              return (
                <div
                  key={item.serial}
                  className={`group flex flex-col overflow-hidden rounded-2xl border bg-[#10101a] transition ${rarity.borderClass} ${rarity.glowClass}`}
                >
                  <div className="relative aspect-[194/300] w-full overflow-hidden bg-[#141422]">
                    {showImage ? (
                      <img
                        src={item.imageUrl!}
                        alt={`${item.rarity} ${item.memberName}`}
                        loading="lazy"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [item.serial]: true,
                          }))
                        }
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center">
                        <span className="text-xs font-semibold uppercase tracking-widest text-zinc-400">
                          {item.sNumber} • {item.eraName}
                        </span>
                        <span className="mt-1 text-base font-bold text-white">
                          {item.memberName}
                        </span>
                        <span className="mt-1 text-xs text-zinc-500">
                          Artwork pending
                        </span>
                      </div>
                    )}

                    {rarity.isHolo && (
                      <div className="holo-foil pointer-events-none absolute inset-0 opacity-0 mix-blend-screen transition-opacity duration-300 group-hover:opacity-100" />
                    )}

                    <div className="pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-1">
                      <span
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold backdrop-blur-md ${rarity.badgeClass}`}
                      >
                        {item.rarity}
                      </span>
                      {item.animatedUrl && (
                        <span className="inline-flex items-center gap-0.5 rounded-md border border-amber-400/50 bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          <Sparkles className="h-2.5 w-2.5" />
                          GIF
                        </span>
                      )}
                    </div>

                    <div className="pointer-events-none absolute inset-x-2 bottom-2 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/50 bg-black/85 px-2 py-0.5 text-xs font-extrabold text-emerald-300 backdrop-blur-md">
                        <Coins className="h-3 w-3" />
                        {item.price.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
                    <div className="space-y-1">
                      <div className="flex items-baseline justify-between gap-1">
                        <p className="truncate text-sm font-bold text-white">
                          {item.memberName}
                        </p>
                        <span className="shrink-0 text-[11px] text-zinc-400">
                          {item.eraName}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() => handleCopy(item.serial, item.serial)}
                          className="inline-flex items-center gap-1 font-mono text-zinc-400 hover:text-white"
                          title="Copy serial"
                        >
                          <span>{item.serial}</span>
                          {copiedKey === item.serial ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                        {item.skillPoints !== null && (
                          <span className="inline-flex items-center gap-0.5 text-zinc-300">
                            <Zap className="h-3 w-3 text-[#ff6b8b]" />
                            {item.skillPoints}/{item.skillCap}
                          </span>
                        )}
                      </div>
                      <Link
                        href={`/profile/${item.sellerId}`}
                        className="flex items-center gap-1.5 pt-0.5 text-xs text-zinc-400 hover:text-[#ff9bb0]"
                      >
                        {item.sellerAvatarUrl ? (
                          <img
                            src={item.sellerAvatarUrl}
                            alt={item.sellerName}
                            className="h-4 w-4 rounded-full object-cover"
                          />
                        ) : (
                          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/10 text-[9px] font-bold text-white">
                            {item.sellerName[0]?.toUpperCase() ?? "K"}
                          </span>
                        )}
                        <span className="truncate">
                          {isOwn ? "You" : item.sellerName}
                        </span>
                      </Link>
                    </div>

                    {writesEnabled && viewerId ? (
                      isOwn ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleUnlist(item.serial)}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          Unlist
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy || !canAfford}
                          onClick={() => setConfirmBuy(item)}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#ff6b8b] py-1.5 text-xs font-bold text-white transition hover:bg-[#ff547a] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-400"
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          {canAfford ? "Buy Card" : "Insufficient COMO"}
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(`cmd-${item.serial}`, `/buy ${item.serial}`)
                        }
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-1.5 font-mono text-[11px] font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
                      >
                        {copiedKey === `cmd-${item.serial}` ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" />
                            Copied /buy
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy /buy
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#10101a]/80 px-4 py-3 text-xs text-zinc-300">
              <span>
                Page <strong className="text-white">{safePage}</strong> of{" "}
                <strong className="text-white">{totalPages}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 font-semibold text-white transition hover:bg-white/10 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 font-semibold text-white transition hover:bg-white/10 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Buy Confirmation Modal */}
      {confirmBuy && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setConfirmBuy(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-white/15 bg-[#0e0e18] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-lg font-extrabold text-white">
                Confirm Purchase
              </h2>
              <button
                type="button"
                onClick={() => setConfirmBuy(null)}
                className="rounded-full p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-2 text-sm text-zinc-300">
              Buy{" "}
              <strong className="text-white">
                {confirmBuy.rarity} {confirmBuy.memberName}
              </strong>{" "}
              (<code className="font-mono text-pink-200">{confirmBuy.serial}</code>)
              from <strong className="text-white">{confirmBuy.sellerName}</strong>?
            </p>

            <div className="mt-4 space-y-2 rounded-2xl border border-white/10 bg-black/40 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-400">Listing Price</span>
                <span className="font-bold text-amber-300">
                  {confirmBuy.price.toLocaleString()} COMO
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Your Balance</span>
                <span className="font-semibold text-white">
                  {viewerComo.toLocaleString()} COMO
                </span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-2">
                <span className="text-zinc-400">Remaining After</span>
                <span className="font-bold text-emerald-300">
                  {(viewerComo - confirmBuy.price).toLocaleString()} COMO
                </span>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmBuy(null)}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busySerial === confirmBuy.serial}
                onClick={handleConfirmBuy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#ff6b8b] px-4 py-2 text-xs font-bold text-white hover:bg-[#ff547a] disabled:opacity-50"
              >
                {busySerial === confirmBuy.serial && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Confirm Buy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* List a Card Modal */}
      {showListModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setShowListModal(false)}
        >
          <form
            onSubmit={handleListSubmit}
            className="w-full max-w-md space-y-4 rounded-3xl border border-white/15 bg-[#0e0e18] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  List a Photocard
                </h2>
                <p className="text-xs text-zinc-400">
                  Only unprotected, unlisted cards are eligible.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowListModal(false)}
                className="rounded-full p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-zinc-300">
                Filter your cards
              </label>
              <input
                type="text"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder="Filter by serial, member, rarity..."
                className="h-9 w-full rounded-xl border border-white/10 bg-black/40 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#ff6b8b]/60 focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-zinc-300">
                Card to list
              </label>
              <select
                value={selectedListSerial}
                onChange={(e) => setSelectedListSerial(e.target.value)}
                className="h-10 w-full rounded-xl border border-white/10 bg-black/40 px-3 text-sm text-white focus:border-[#ff6b8b]/60 focus:outline-none"
              >
                {filteredListableCards.map((card) => (
                  <option key={card.serial} value={card.serial}>
                    {card.serial} • {card.rarity} {card.memberName} (
                    {card.eraName})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-zinc-300">
                Price (COMO)
              </label>
              <input
                type="number"
                min={1}
                max={1000000000}
                required
                value={listPrice}
                onChange={(e) => setListPrice(e.target.value)}
                placeholder="e.g. 500"
                className="h-10 w-full rounded-xl border border-white/10 bg-black/40 px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#ff6b8b]/60 focus:outline-none"
              />
              {(() => {
                const parsed = Number.parseInt(listPrice.trim(), 10);
                const feePct = Math.round(MARKET_TAX_RATE * 100);
                if (Number.isInteger(parsed) && parsed > 0) {
                  const tax = Math.floor(parsed * MARKET_TAX_RATE);
                  const proceeds = parsed - tax;
                  return (
                    <p className="text-[11px] text-zinc-400">
                      {feePct}% market fee ({tax.toLocaleString()} COMO) → you receive{" "}
                      <strong className="text-emerald-300">
                        {proceeds.toLocaleString()} COMO
                      </strong>
                      .
                    </p>
                  );
                }
                return (
                  <p className="text-[11px] text-zinc-400">
                    A {feePct}% market fee applies when the card sells.
                  </p>
                );
              })()}
            </div>

            {listError && (
              <p className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
                {listError}
              </p>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowListModal(false)}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={listSubmitting || filteredListableCards.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#ff6b8b] px-4 py-2 text-xs font-bold text-white hover:bg-[#ff547a] disabled:opacity-50"
              >
                {listSubmitting && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                List Card
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
