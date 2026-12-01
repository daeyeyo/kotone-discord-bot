import {
  MEMBER_SPECIALTY,
  RARITY_ABILITY_ROLLS,
  getAnimatedCardImage,
  getCardImage,
  getMemberDisplay,
  getRarityMeta,
} from "@/lib/catalog";
import {
  formatFallbackDisplayName,
  getStoredDisplayName,
  isSyntheticUserId,
  resolveDiscordUsers,
} from "@/lib/discord-users";
import {
  getReadOnlyDb,
  hasUsersDisplayNameColumn,
  toInt,
  toSnowflakeString,
} from "./client";

export interface MarketListing {
  id: number;
  serial: string;
  price: number;
  sellerId: string;
  sellerName: string;
  sellerHasStoredName: boolean;
  sellerAvatarUrl: string | null;
  listedAt: string;
  memberCode: string;
  memberName: string;
  memberFullName: string;
  sNumber: string;
  era: string;
  eraName: string;
  rarity: string;
  rarityRank: number;
  skill: string;
  skillPoints: number | null;
  skillCap: number;
  trainingSessions: number;
  performances: number;
  imageUrl: string | null;
  animatedUrl: string | null;
}

export function getMarketListings(): MarketListing[] {
  const db = getReadOnlyDb();
  const displayNameSelect = hasUsersDisplayNameColumn(db)
    ? "u.display_name AS seller_display_name"
    : "NULL AS seller_display_name";

  const rows = db
    .prepare(
      `SELECT
         m.id,
         m.card_serial,
         m.price,
         m.seller_id,
         m.listed_at,
         c.member_code,
         c.era,
         c.rarity,
         s.skill,
         s.points,
         s.training_sessions,
         s.performances,
         u.username AS seller_username,
         ${displayNameSelect}
       FROM market_listings m
       JOIN cards c ON m.card_serial = c.serial
       LEFT JOIN card_skill_points s ON c.serial = s.card_serial
       LEFT JOIN users u ON m.seller_id = u.user_id
       ORDER BY m.listed_at DESC, m.id DESC`
    )
    .all() as Array<{
    id: bigint;
    card_serial: string;
    price: bigint;
    seller_id: bigint;
    listed_at: string;
    member_code: string;
    era: string;
    rarity: string;
    skill: string | null;
    points: bigint | null;
    training_sessions: bigint | null;
    performances: bigint | null;
    seller_username: string | null;
    seller_display_name: string | null;
  }>;

  return rows.map((row) => {
    const sellerId = toSnowflakeString(row.seller_id);
    const storedSellerName = getStoredDisplayName(
      row.seller_display_name,
      row.seller_username
    );
    const display = getMemberDisplay(row.era, row.member_code);
    const rarityMeta = getRarityMeta(row.rarity);
    const cap =
      RARITY_ABILITY_ROLLS[row.rarity]?.cap ??
      RARITY_ABILITY_ROLLS.Common.cap;

    return {
      id: toInt(row.id),
      serial: row.card_serial,
      price: toInt(row.price),
      sellerId,
      sellerName: storedSellerName ?? formatFallbackDisplayName(sellerId),
      sellerHasStoredName: Boolean(storedSellerName),
      sellerAvatarUrl: null,
      listedAt: row.listed_at,
      memberCode: row.member_code,
      memberName: display.name,
      memberFullName: display.fullName,
      sNumber: display.sNumber,
      era: row.era,
      eraName: display.eraName,
      rarity: row.rarity,
      rarityRank: rarityMeta.rank,
      skill: row.skill ?? MEMBER_SPECIALTY[row.member_code] ?? "Vocals",
      skillPoints: row.points !== null ? toInt(row.points) : null,
      skillCap: cap,
      trainingSessions: toInt(row.training_sessions),
      performances: toInt(row.performances),
      imageUrl: getCardImage(row.era, row.member_code, row.rarity, false),
      animatedUrl: getAnimatedCardImage(row.era, row.member_code, row.rarity),
    };
  });
}

export async function enrichMarketListingsWithDiscord(
  listings: MarketListing[]
): Promise<MarketListing[]> {
  if (listings.length === 0) return listings;

  const sellerIds = Array.from(new Set(listings.map((l) => l.sellerId)));
  const priorityIds = Array.from(
    new Set(
      listings
        .filter(
          (l) => !l.sellerHasStoredName && !isSyntheticUserId(l.sellerId)
        )
        .map((l) => l.sellerId)
    )
  );

  const discordMap = await resolveDiscordUsers(sellerIds, { priorityIds });

  return listings.map((listing) => {
    const discordUser = discordMap.get(listing.sellerId);
    if (!discordUser) return listing;
    return {
      ...listing,
      sellerName: listing.sellerHasStoredName
        ? listing.sellerName
        : discordUser.displayName || listing.sellerName,
      sellerAvatarUrl: discordUser.avatarUrl ?? listing.sellerAvatarUrl,
    };
  });
}
