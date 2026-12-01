"use client";

import { useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Filter,
  Grid2x2,
  Layers,
  Lock,
  Search,
  Sparkles,
  Tag,
} from "lucide-react";
import {
  ERAS,
  ERA_ORDER,
  MERGE_CARD_COUNT,
  MERGE_COMO_FEES,
  MERGE_DISCOUNT_CARD_COUNT,
  RARITY_ORDER,
  S_MEMBERS,
  S_ORDER,
  getCardImage,
  getRarityMeta,
} from "@/lib/catalog";
import type { EraCompletionSummary, OwnedCard } from "@/lib/db/cards";
import { CardDetailModal } from "./CardDetailModal";
import { PhotocardTile } from "./PhotocardTile";

interface PlayerCollectionViewProps {
  cards: OwnedCard[];
  eraCompletion: EraCompletionSummary[];
  isOwnProfile?: boolean;
  writesEnabled?: boolean;
}

type ActiveTab = "binder" | "completion" | "duplicates";
type SortBy = "newest" | "rarity" | "skill" | "member" | "serial";

const BINDER_PAGE_SIZE = 48;
const MERGEABLE_RARITIES = ["Common", "Rare", "Epic", "Legendary"] as const;

interface DuplicateGroup {
  key: string;
  era: string;
  eraName: string;
  memberCode: string;
  memberName: string;
  rarity: string;
  copies: OwnedCard[];
  keeper: OwnedCard;
  readySpares: OwnedCard[];
  binderCount: number;
  listedCount: number;
}

export function PlayerCollectionView({
  cards,
  eraCompletion,
  isOwnProfile = false,
  writesEnabled = false,
}: PlayerCollectionViewProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>("binder");
  const [selectedSerial, setSelectedSerial] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Binder filters & pagination
  const [search, setSearch] = useState("");
  const [eraFilter, setEraFilter] = useState("ALL");
  const [memberFilter, setMemberFilter] = useState("ALL");
  const [rarityFilter, setRarityFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "binder" | "listed" | "dupes"
  >("all");
  const [sortBy, setSortBy] = useState<SortBy>("rarity");
  const [page, setPage] = useState(1);

  // Era completion controls
  const [selectedEra, setSelectedEra] = useState(
    eraCompletion[0]?.era ?? "ASSEMBLE24"
  );
  const [selectedCompletionRarity, setSelectedCompletionRarity] =
    useState("Common");
  const [failedCompletionImages, setFailedCompletionImages] = useState<
    Record<string, boolean>
  >({});

  const selectedCard = useMemo(
    () =>
      selectedSerial
        ? cards.find((c) => c.serial === selectedSerial) ?? null
        : null,
    [cards, selectedSerial]
  );

  const filteredCards = useMemo(() => {
    const query = search.trim().toLowerCase();

    const list = cards.filter((card) => {
      if (eraFilter !== "ALL" && card.era !== eraFilter) return false;
      if (memberFilter !== "ALL" && card.memberCode !== memberFilter)
        return false;
      if (rarityFilter !== "ALL" && card.rarity !== rarityFilter) return false;
      if (statusFilter === "binder" && !card.inBinder) return false;
      if (statusFilter === "listed" && card.marketPrice === null) return false;
      if (statusFilter === "dupes" && card.copyCount <= 1) return false;

      if (query) {
        const haystack =
          `${card.serial} ${card.memberName} ${card.memberFullName} ${card.memberCode} ${card.eraName} ${card.rarity}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "newest") return b.id - a.id;
      if (sortBy === "rarity") {
        return (
          b.rarityRank - a.rarityRank ||
          (b.skillPoints ?? 0) - (a.skillPoints ?? 0) ||
          b.id - a.id
        );
      }
      if (sortBy === "skill") {
        return (
          (b.skillPoints ?? -1) - (a.skillPoints ?? -1) ||
          b.rarityRank - a.rarityRank
        );
      }
      if (sortBy === "member") {
        return (
          S_ORDER.indexOf(a.memberCode) - S_ORDER.indexOf(b.memberCode) ||
          b.rarityRank - a.rarityRank
        );
      }
      return a.serial.localeCompare(b.serial);
    });
  }, [
    cards,
    search,
    eraFilter,
    memberFilter,
    rarityFilter,
    statusFilter,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredCards.length / BINDER_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedCards = useMemo(() => {
    const start = (safePage - 1) * BINDER_PAGE_SIZE;
    return filteredCards.slice(start, start + BINDER_PAGE_SIZE);
  }, [filteredCards, safePage]);

  const duplicateGroups = useMemo<DuplicateGroup[]>(() => {
    const map = new Map<string, OwnedCard[]>();
    for (const card of cards) {
      const key = `${card.era}|${card.memberCode}|${card.rarity}`;
      const existing = map.get(key);
      if (existing) {
        existing.push(card);
      } else {
        map.set(key, [card]);
      }
    }

    const groups: DuplicateGroup[] = [];
    for (const [key, groupCards] of map.entries()) {
      if (groupCards.length < 2) continue;

      const sorted = [...groupCards].sort((a, b) => {
        if (a.inBinder !== b.inBinder) return a.inBinder ? 1 : -1;
        const aListed = a.marketPrice !== null ? 1 : 0;
        const bListed = b.marketPrice !== null ? 1 : 0;
        if (aListed !== bListed) return aListed - bListed;
        const aMissingObtained = a.obtainedAt ? 0 : 1;
        const bMissingObtained = b.obtainedAt ? 0 : 1;
        if (aMissingObtained !== bMissingObtained) {
          return aMissingObtained - bMissingObtained;
        }
        if (a.obtainedAt && b.obtainedAt && a.obtainedAt !== b.obtainedAt) {
          return a.obtainedAt.localeCompare(b.obtainedAt);
        }
        return a.id - b.id;
      });

      const keeper = sorted[0];
      const spares = sorted.slice(1);
      const readySpares = spares.filter(
        (c) => !c.inBinder && c.marketPrice === null
      );
      const binderCount = sorted.filter((c) => c.inBinder).length;
      const listedCount = sorted.filter((c) => c.marketPrice !== null).length;

      groups.push({
        key,
        era: keeper.era,
        eraName: keeper.eraName,
        memberCode: keeper.memberCode,
        memberName: keeper.memberName,
        rarity: keeper.rarity,
        copies: sorted,
        keeper,
        readySpares,
        binderCount,
        listedCount,
      });
    }

    groups.sort(
      (a, b) =>
        ERA_ORDER.indexOf(a.era) - ERA_ORDER.indexOf(b.era) ||
        S_ORDER.indexOf(a.memberCode) - S_ORDER.indexOf(b.memberCode) ||
        RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity)
    );
    return groups;
  }, [cards]);

  const readySparesByRarity = useMemo(() => {
    const result: Record<string, string[]> = {
      Common: [],
      Rare: [],
      Epic: [],
      Legendary: [],
    };
    for (const group of duplicateGroups) {
      if (group.rarity in result) {
        for (const spare of group.readySpares) {
          result[group.rarity].push(spare.serial);
        }
      }
    }
    return result;
  }, [duplicateGroups]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard may be unavailable
    }
  };

  const currentEraSummary = useMemo(
    () =>
      eraCompletion.find((item) => item.era === selectedEra) ?? eraCompletion[0],
    [eraCompletion, selectedEra]
  );

  const eraMembers = useMemo(() => {
    if (!currentEraSummary) return [];
    const eraObj = ERAS[currentEraSummary.era];
    if (!eraObj) return [];
    return Object.entries(eraObj.members);
  }, [currentEraSummary]);

  return (
    <div className="space-y-6">
      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-2xl border border-white/10 bg-[#10101a] p-1">
          <button
            type="button"
            onClick={() => setActiveTab("binder")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "binder"
                ? "bg-[#ff6b8b] text-white shadow-[0_0_20px_-4px_rgba(255,107,139,0.7)]"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Grid2x2 className="h-4 w-4" />
            Photocard Binder ({cards.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("completion")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "completion"
                ? "bg-[#ff6b8b] text-white shadow-[0_0_20px_-4px_rgba(255,107,139,0.7)]"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Layers className="h-4 w-4" />
            Era Completion
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("duplicates")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "duplicates"
                ? "bg-[#ff6b8b] text-white shadow-[0_0_20px_-4px_rgba(255,107,139,0.7)]"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            Duplicates ({duplicateGroups.length})
          </button>
        </div>

        {activeTab === "binder" && (
          <p className="text-xs text-zinc-400">
            Showing <strong className="text-white">{filteredCards.length}</strong>{" "}
            of {cards.length} cards
          </p>
        )}
      </div>

      {activeTab === "binder" ? (
        <>
          {/* Filter Bar */}
          <div className="rounded-2xl border border-white/10 bg-[#10101a]/90 p-4">
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search serial, member, or era..."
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

              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as SortBy);
                  setPage(1);
                }}
                className="h-10 rounded-xl border border-white/10 bg-black/40 px-3 text-sm text-zinc-200 focus:border-[#ff6b8b]/60 focus:outline-none"
              >
                <option value="rarity">Sort: Rarity</option>
                <option value="newest">Sort: Newest</option>
                <option value="skill">Sort: Skill Points</option>
                <option value="member">Sort: S1–S24 Order</option>
                <option value="serial">Sort: Serial</option>
              </select>
            </div>

            {/* Quick Status Chips */}
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/5 pt-3">
              <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
                <Filter className="h-3.5 w-3.5" />
                Quick Filter:
              </span>
              {(
                [
                  ["all", "All Cards"],
                  ["binder", "In Binder"],
                  ["listed", "On Market"],
                  ["dupes", "Duplicates"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(key);
                    setPage(1);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                    statusFilter === key
                      ? "border-[#ff6b8b]/60 bg-[#ff6b8b]/15 text-[#ff9bb0]"
                      : "border-white/10 bg-white/5 text-zinc-400 hover:text-white"
                  }`}
                >
                  {key === "binder" && <Lock className="h-3 w-3" />}
                  {key === "listed" && <Tag className="h-3 w-3" />}
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Photocard Grid */}
          {pagedCards.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-white/15 bg-[#10101a]/60 px-6 py-16 text-center">
              <p className="text-base font-semibold text-white">
                No photocards match these filters
              </p>
              <p className="mt-1 text-sm text-zinc-400">
                Try clearing your search or switching era/rarity filters.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {pagedCards.map((card) => (
                  <PhotocardTile
                    key={card.serial}
                    card={card}
                    onSelect={(c) => setSelectedSerial(c.serial)}
                  />
                ))}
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
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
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
        </>
      ) : activeTab === "completion" ? (
        /* Era Completion Matrix */
        <div className="space-y-6">
          {/* Era Progress Cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {eraCompletion.map((eraItem) => {
              const isSelected = eraItem.era === currentEraSummary?.era;
              return (
                <button
                  key={eraItem.era}
                  type="button"
                  onClick={() => setSelectedEra(eraItem.era)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? "border-[#ff6b8b] bg-[#ff6b8b]/10 shadow-[0_0_24px_-8px_rgba(255,107,139,0.65)]"
                      : "border-white/10 bg-[#10101a]/80 hover:border-white/25"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">
                      {eraItem.eraName}
                    </span>
                    <span className="font-mono text-xs font-bold text-[#ff9bb0]">
                      {eraItem.percentage}%
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    {eraItem.ownedSlots}/{eraItem.totalSlots} slots •{" "}
                    {eraItem.totalCopies} total
                  </p>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#ff6b8b] to-violet-400"
                      style={{ width: `${eraItem.percentage}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {currentEraSummary && (
            <div className="rounded-3xl border border-white/10 bg-[#10101a]/90 p-5 sm:p-6">
              {/* Rarity Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    {currentEraSummary.eraName} • {selectedCompletionRarity}{" "}
                    Slots
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Owned photocards appear in full color; missing slots are
                    dimmed just like /collection.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {RARITY_ORDER.map((rarityName) => {
                    const progress = currentEraSummary.byRarity[rarityName];
                    const rarityMeta = getRarityMeta(rarityName);
                    const active = selectedCompletionRarity === rarityName;
                    return (
                      <button
                        key={rarityName}
                        type="button"
                        onClick={() => setSelectedCompletionRarity(rarityName)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? rarityMeta.badgeClass
                            : "border-white/10 bg-white/5 text-zinc-400 hover:text-white"
                        }`}
                      >
                        <span>{rarityName}</span>
                        <span className="font-mono">
                          {progress?.ownedCount ?? 0}/
                          {progress?.totalMembers ?? 0}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Member Slots Grid */}
              <div className="mt-5 grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {eraMembers.map(([memberCode, memberData]) => {
                  const rarityProgress =
                    currentEraSummary.byRarity[selectedCompletionRarity];
                  const copies =
                    rarityProgress?.copyCountsByMember[memberCode] ?? 0;
                  const owned = copies > 0;
                  const imgUrl = getCardImage(
                    currentEraSummary.era,
                    memberCode,
                    selectedCompletionRarity
                  );
                  const rarityMeta = getRarityMeta(selectedCompletionRarity);

                  return (
                    <div
                      key={memberCode}
                      className={`relative overflow-hidden rounded-2xl border bg-[#0b0b14] transition ${
                        owned
                          ? `${rarityMeta.borderClass} ${rarityMeta.glowClass}`
                          : "border-white/10 opacity-55"
                      }`}
                    >
                      <div className="relative aspect-[194/300] w-full overflow-hidden bg-[#141422]">
                        {imgUrl && !failedCompletionImages[imgUrl] ? (
                          <img
                            src={imgUrl}
                            alt={`${selectedCompletionRarity} ${memberData.name}`}
                            loading="lazy"
                            onError={() =>
                              setFailedCompletionImages((prev) => ({
                                ...prev,
                                [imgUrl]: true,
                              }))
                            }
                            className={`h-full w-full object-cover transition ${
                              owned ? "" : "brightness-50 grayscale"
                            }`}
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center p-3 text-center">
                            <span className="text-sm font-bold text-zinc-200">
                              {memberData.name}
                            </span>
                            <span className="text-[11px] text-zinc-500">
                              {memberCode}
                            </span>
                          </div>
                        )}

                        <div className="absolute right-2 top-2">
                          {owned ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/50 bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" />×{copies}
                            </span>
                          ) : (
                            <span className="rounded-md border border-white/15 bg-black/80 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400">
                              Missing
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between px-3 py-2">
                        <span className="truncate text-xs font-bold text-white">
                          {memberData.name}
                        </span>
                        <span className="font-mono text-[10px] text-zinc-400">
                          {memberCode}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Duplicates & /merge Helper */
        <div className="space-y-6">
          <div className="rounded-3xl border border-white/10 bg-[#10101a]/90 p-5 sm:p-6">
            <h2 className="text-lg font-bold text-white">
              /merge Ready-Spare Helper
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Collects unprotected, unlisted spares across duplicate groups
              (oldest copy in each group is preserved as your keeper).
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {MERGEABLE_RARITIES.map((rarityName) => {
                const serials = readySparesByRarity[rarityName] ?? [];
                const meta = getRarityMeta(rarityName);
                const fee = MERGE_COMO_FEES[rarityName] ?? 0;
                const keyFull = `merge-${MERGE_CARD_COUNT}-${rarityName}`;
                const keyDiscount = `merge-${MERGE_DISCOUNT_CARD_COUNT}-${rarityName}`;
                return (
                  <div
                    key={rarityName}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-black/35 p-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-xs font-bold ${meta.badgeClass}`}
                        >
                          {rarityName}
                        </span>
                        <span className="font-mono text-xs text-zinc-300">
                          {serials.length} ready spares
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        {MERGE_CARD_COUNT} cards + {fee.toLocaleString()} COMO (or{" "}
                        {MERGE_DISCOUNT_CARD_COUNT} + Token, 0 fee)
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={serials.length < MERGE_CARD_COUNT}
                        onClick={() =>
                          handleCopy(
                            keyFull,
                            serials.slice(0, MERGE_CARD_COUNT).join(" ")
                          )
                        }
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#ff6b8b] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#ff547a] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-zinc-500"
                      >
                        {copiedKey === keyFull ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Copied {MERGE_CARD_COUNT}
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy {MERGE_CARD_COUNT}
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={serials.length < MERGE_DISCOUNT_CARD_COUNT}
                        onClick={() =>
                          handleCopy(
                            keyDiscount,
                            serials.slice(0, MERGE_DISCOUNT_CARD_COUNT).join(" ")
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {copiedKey === keyDiscount ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                            Copied {MERGE_DISCOUNT_CARD_COUNT}
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy {MERGE_DISCOUNT_CARD_COUNT}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {duplicateGroups.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-white/15 bg-[#10101a]/60 px-6 py-16 text-center">
              <p className="text-base font-semibold text-white">
                No duplicate cards found
              </p>
              <p className="mt-1 text-sm text-zinc-400">
                Duplicates appear when you own multiple copies of the same
                member, era, and rarity.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {duplicateGroups.map((group) => {
                const rarityMeta = getRarityMeta(group.rarity);
                const copyGroupKey = `group-${group.key}`;
                return (
                  <div
                    key={group.key}
                    className="rounded-2xl border border-white/10 bg-[#10101a]/90 p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${rarityMeta.badgeClass}`}
                          >
                            {group.rarity}
                          </span>
                          <span className="text-xs text-zinc-400">
                            {group.eraName}
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-base font-extrabold text-white">
                          {group.memberName}{" "}
                          <span className="font-mono text-xs font-semibold text-zinc-400">
                            ×{group.copies.length}
                          </span>
                        </h3>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          {group.readySpares.length} ready spares
                          {group.binderCount > 0
                            ? ` • ${group.binderCount} in binder`
                            : ""}
                          {group.listedCount > 0
                            ? ` • ${group.listedCount} listed`
                            : ""}
                        </p>
                      </div>

                      {group.readySpares.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              copyGroupKey,
                              group.readySpares.map((c) => c.serial).join(" ")
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
                        >
                          {copiedKey === copyGroupKey ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              Copied Spares
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copy Ready Spares
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {group.copies.map((copy) => {
                        const isKeeper = copy.serial === group.keeper.serial;
                        return (
                          <button
                            key={copy.serial}
                            type="button"
                            onClick={() => setSelectedSerial(copy.serial)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs transition ${
                              isKeeper
                                ? "border-amber-400/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                                : copy.inBinder
                                ? "border-[#ff6b8b]/40 bg-[#ff6b8b]/10 text-[#ff9bb0] hover:bg-[#ff6b8b]/20"
                                : copy.marketPrice !== null
                                ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20"
                                : "border-white/10 bg-black/40 text-zinc-200 hover:border-white/25 hover:bg-white/10"
                            }`}
                          >
                            <span>{copy.serial}</span>
                            {isKeeper && (
                              <span className="font-sans text-[10px] font-bold uppercase text-amber-300">
                                Keeper
                              </span>
                            )}
                            {copy.inBinder && <Lock className="h-3 w-3" />}
                            {copy.marketPrice !== null && (
                              <Tag className="h-3 w-3" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <CardDetailModal
        card={selectedCard}
        onClose={() => setSelectedSerial(null)}
        canManage={isOwnProfile && writesEnabled}
      />
    </div>
  );
}
