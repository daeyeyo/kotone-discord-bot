import type { DatabaseSync } from "node:sqlite";
import {
  ERAS,
  MARKET_TAX_RATE,
  RARITY_ORDER,
  S_MEMBERS,
  S_ORDER,
} from "@/lib/catalog";
import { isPlaceholderUsername } from "@/lib/player-names";
import {
  SqliteActionError,
  parseSnowflake,
  toInt,
  withWritableTransaction,
} from "./client";

const MAX_SERIAL_LENGTH = 50;
const MAX_BIO_LENGTH = 300;
const MAX_LISTING_PRICE = 1_000_000_000;

function formatBotTimestamp(date = new Date()): string {
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

function normalizeSerial(serial: string): string {
  const cleaned = typeof serial === "string" ? serial.trim() : "";
  if (!cleaned || cleaned.length > MAX_SERIAL_LENGTH) {
    throw new SqliteActionError("Invalid card serial.", 400);
  }
  return cleaned;
}

function requireSnowflake(userId: string): bigint {
  const snowflake = parseSnowflake(userId);
  if (snowflake === null) {
    throw new SqliteActionError("Invalid Discord user ID.", 400);
  }
  return snowflake;
}

function ensureUserRow(
  db: DatabaseSync,
  userId: bigint,
  username?: string | null,
  displayName?: string | null
): void {
  const cleanUsername =
    username && !isPlaceholderUsername(username) ? username.trim() : null;
  const cleanDisplayName =
    displayName && !isPlaceholderUsername(displayName)
      ? displayName.trim()
      : null;

  const columns = db
    .prepare("PRAGMA table_info(users)")
    .all() as Array<{ name: string }>;
  const colNames = new Set(columns.map((c) => c.name));
  const hasDisplayName = colNames.has("display_name");
  const hasCustomDisplay = colNames.has("custom_display_name");

  if (hasDisplayName && hasCustomDisplay) {
    db.prepare(
      `INSERT INTO users (user_id, username, display_name)
       VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
           username = COALESCE(excluded.username, users.username),
           display_name = CASE
               WHEN COALESCE(users.custom_display_name, 0) = 0
               THEN COALESCE(excluded.display_name, users.display_name)
               ELSE users.display_name
           END
       WHERE (excluded.username IS NOT NULL AND (users.username IS NULL OR users.username != excluded.username))
          OR (COALESCE(users.custom_display_name, 0) = 0
              AND excluded.display_name IS NOT NULL
              AND (users.display_name IS NULL OR users.display_name != excluded.display_name))`
    ).run(userId, cleanUsername, cleanDisplayName);
  } else {
    db.prepare(
      `INSERT INTO users (user_id, username)
       VALUES (?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
           username = COALESCE(excluded.username, users.username)`
    ).run(userId, cleanUsername);
  }
}

export function toggleCardBinder(
  userId: string,
  serial: string,
  inBinder: boolean
): { serial: string; inBinder: boolean } {
  const ownerId = requireSnowflake(userId);
  const cleanedSerial = normalizeSerial(serial);

  return withWritableTransaction((db) => {
    const card = db
      .prepare("SELECT owner_id, in_binder FROM cards WHERE serial = ?")
      .get(cleanedSerial) as
      | { owner_id: bigint | null; in_binder: bigint }
      | undefined;

    if (!card) {
      throw new SqliteActionError("Card not found.", 404);
    }
    if (card.owner_id !== ownerId) {
      throw new SqliteActionError("You don't own that card.", 403);
    }

    if (inBinder) {
      const listed = db
        .prepare("SELECT 1 FROM market_listings WHERE card_serial = ?")
        .get(cleanedSerial);
      if (listed) {
        throw new SqliteActionError(
          "Unlist this card from the market before adding it to your binder.",
          409
        );
      }
    }

    db.prepare(
      "UPDATE cards SET in_binder = ? WHERE serial = ? AND owner_id = ?"
    ).run(inBinder ? 1 : 0, cleanedSerial, ownerId);

    return { serial: cleanedSerial, inBinder };
  });
}

export interface UpdateProfilePayload {
  username?: string | null;
  displayName?: string | null;
  bio?: string | null;
  biases?: string[] | null;
  target?: {
    memberCode: string;
    era?: string | null;
    rarity?: string | null;
  } | null;
}

export function updatePlayerProfile(
  userId: string,
  payload: UpdateProfilePayload
): {
  bio: string | null;
  biases: string[];
  target: { memberCode: string; era: string | null; rarity: string | null } | null;
} {
  const ownerId = requireSnowflake(userId);

  let nextBio: string | null = null;
  if (payload.bio !== undefined) {
    const trimmed = payload.bio === null ? "" : payload.bio.trim();
    if (trimmed.length > MAX_BIO_LENGTH) {
      throw new SqliteActionError(
        `Your bio must be ${MAX_BIO_LENGTH} characters or fewer.`,
        400
      );
    }
    nextBio = trimmed.length > 0 ? trimmed : null;
  }

  let nextBiases: string[] = [];
  if (payload.biases !== undefined && payload.biases !== null) {
    if (!Array.isArray(payload.biases)) {
      throw new SqliteActionError("Invalid biases list.", 400);
    }
    const validSet = new Set<string>();
    for (const raw of payload.biases) {
      if (typeof raw !== "string" || !(raw in S_MEMBERS)) {
        throw new SqliteActionError(`Unknown member code: ${String(raw)}`, 400);
      }
      validSet.add(raw);
    }
    nextBiases = S_ORDER.filter((code) => validSet.has(code));
  }

  let nextTarget: {
    memberCode: string;
    era: string | null;
    rarity: string | null;
  } | null = null;
  if (payload.target !== undefined && payload.target !== null) {
    const { memberCode, era = null, rarity = null } = payload.target;
    if (!memberCode || !(memberCode in S_MEMBERS)) {
      throw new SqliteActionError("Please select a valid tripleS member.", 400);
    }
    const cleanEra = era && era.trim() ? era.trim() : null;
    if (cleanEra !== null) {
      if (!(cleanEra in ERAS)) {
        throw new SqliteActionError(`Unknown era: ${cleanEra}`, 400);
      }
      if (!(memberCode in ERAS[cleanEra].members)) {
        throw new SqliteActionError(
          `${S_MEMBERS[memberCode].name} does not appear in ${ERAS[cleanEra].name}.`,
          400
        );
      }
    }
    const cleanRarity = rarity && rarity.trim() ? rarity.trim() : null;
    if (cleanRarity !== null && !RARITY_ORDER.includes(cleanRarity)) {
      throw new SqliteActionError(`Unknown rarity: ${cleanRarity}`, 400);
    }
    nextTarget = { memberCode, era: cleanEra, rarity: cleanRarity };
  }

  return withWritableTransaction((db) => {
    ensureUserRow(db, ownerId, payload.username, payload.displayName);

    if (payload.bio !== undefined) {
      if (nextBio === null) {
        db.prepare("DELETE FROM user_bios WHERE user_id = ?").run(ownerId);
      } else {
        db.prepare(
          "INSERT OR REPLACE INTO user_bios (user_id, bio) VALUES (?, ?)"
        ).run(ownerId, nextBio);
      }
    }

    if (payload.biases !== undefined) {
      db.prepare("DELETE FROM user_biases WHERE user_id = ?").run(ownerId);
      const insertBias = db.prepare(
        "INSERT INTO user_biases (user_id, member_code) VALUES (?, ?)"
      );
      for (const code of nextBiases) {
        insertBias.run(ownerId, code);
      }
    }

    if (payload.target !== undefined) {
      if (nextTarget === null) {
        db.prepare("DELETE FROM user_targets WHERE user_id = ?").run(ownerId);
      } else {
        db.prepare(
          `INSERT OR REPLACE INTO user_targets (user_id, era, member_code, rarity)
           VALUES (?, ?, ?, ?)`
        ).run(ownerId, nextTarget.era, nextTarget.memberCode, nextTarget.rarity);
      }
    }

    return {
      bio: nextBio,
      biases: nextBiases,
      target: nextTarget,
    };
  });
}

export function listCardOnMarket(
  userId: string,
  serial: string,
  price: number
): { serial: string; price: number } {
  const ownerId = requireSnowflake(userId);
  const cleanedSerial = normalizeSerial(serial);
  if (
    typeof price !== "number" ||
    !Number.isInteger(price) ||
    price <= 0 ||
    price > MAX_LISTING_PRICE
  ) {
    throw new SqliteActionError(
      `Price must be a whole number between 1 and ${MAX_LISTING_PRICE.toLocaleString()} COMO.`,
      400
    );
  }

  return withWritableTransaction((db) => {
    const card = db
      .prepare("SELECT owner_id, in_binder FROM cards WHERE serial = ?")
      .get(cleanedSerial) as
      | { owner_id: bigint | null; in_binder: bigint }
      | undefined;

    if (!card) {
      throw new SqliteActionError("Card not found.", 404);
    }
    if (card.owner_id !== ownerId) {
      throw new SqliteActionError("You don't own that card.", 403);
    }
    if (toInt(card.in_binder) === 1) {
      throw new SqliteActionError(
        "Remove this card from your binder before listing it on the market.",
        409
      );
    }

    const existing = db
      .prepare("SELECT 1 FROM market_listings WHERE card_serial = ?")
      .get(cleanedSerial);
    if (existing) {
      throw new SqliteActionError("This card is already listed on the market.", 409);
    }

    db.prepare(
      `INSERT INTO market_listings (card_serial, seller_id, price, listed_at)
       VALUES (?, ?, ?, ?)`
    ).run(cleanedSerial, ownerId, price, formatBotTimestamp());

    return { serial: cleanedSerial, price };
  });
}

export function unlistCardFromMarket(
  userId: string,
  serial: string
): { serial: string } {
  const ownerId = requireSnowflake(userId);
  const cleanedSerial = normalizeSerial(serial);

  return withWritableTransaction((db) => {
    const listing = db
      .prepare("SELECT seller_id FROM market_listings WHERE card_serial = ?")
      .get(cleanedSerial) as { seller_id: bigint } | undefined;

    if (!listing) {
      throw new SqliteActionError("This card is not listed on the market.", 404);
    }
    if (listing.seller_id !== ownerId) {
      throw new SqliteActionError("You didn't list this card.", 403);
    }

    db.prepare("DELETE FROM market_listings WHERE card_serial = ?").run(
      cleanedSerial
    );

    return { serial: cleanedSerial };
  });
}

export function buyCardFromMarket(
  buyerId: string,
  serial: string,
  buyerUsername?: string | null,
  buyerDisplayName?: string | null
): {
  serial: string;
  price: number;
  tax: number;
  sellerProceeds: number;
  sellerId: string;
  newBuyerBalance: number;
} {
  const buyerSnowflake = requireSnowflake(buyerId);
  const cleanedSerial = normalizeSerial(serial);

  return withWritableTransaction((db) => {
    const listing = db
      .prepare(
        "SELECT seller_id, price FROM market_listings WHERE card_serial = ?"
      )
      .get(cleanedSerial) as
      | { seller_id: bigint; price: bigint }
      | undefined;

    if (!listing) {
      throw new SqliteActionError("This card is no longer listed for sale.", 404);
    }

    const sellerSnowflake = listing.seller_id;
    const price = toInt(listing.price);

    if (sellerSnowflake === buyerSnowflake) {
      throw new SqliteActionError(
        "You already own this card — unlist it instead of buying it.",
        400
      );
    }

    const buyerRow = db
      .prepare("SELECT COALESCE(como, 0) AS como FROM users WHERE user_id = ?")
      .get(buyerSnowflake) as { como: bigint } | undefined;
    const buyerBalance = buyerRow ? toInt(buyerRow.como) : 0;

    if (buyerBalance < price) {
      throw new SqliteActionError(
        `Insufficient COMO! You have ${buyerBalance.toLocaleString()}, but this card costs ${price.toLocaleString()}.`,
        409
      );
    }

    const cardRow = db
      .prepare("SELECT owner_id FROM cards WHERE serial = ?")
      .get(cleanedSerial) as { owner_id: bigint | null } | undefined;

    if (!cardRow || cardRow.owner_id !== sellerSnowflake) {
      db.prepare("DELETE FROM market_listings WHERE card_serial = ?").run(
        cleanedSerial
      );
      throw new SqliteActionError(
        "The seller no longer owns this card. Stale listing removed.",
        409
      );
    }

    ensureUserRow(db, buyerSnowflake, buyerUsername, buyerDisplayName);

    const debit = db
      .prepare(
        `UPDATE users
         SET como = COALESCE(como, 0) - ?
         WHERE user_id = ? AND COALESCE(como, 0) >= ?`
      )
      .run(price, buyerSnowflake, price);

    if (debit.changes !== 1) {
      throw new SqliteActionError("Insufficient COMO balance.", 409);
    }

    const tax = Math.floor(price * MARKET_TAX_RATE);
    const sellerProceeds = price - tax;

    db.prepare(
      `INSERT INTO users (user_id, como)
       VALUES (?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
           como = COALESCE(users.como, 0) + excluded.como`
    ).run(sellerSnowflake, sellerProceeds);

    db.prepare(
      `UPDATE cards
       SET owner_id = ?, obtained_at = ?, in_binder = 0
       WHERE serial = ?`
    ).run(buyerSnowflake, formatBotTimestamp(), cleanedSerial);

    db.prepare("DELETE FROM market_listings WHERE card_serial = ?").run(
      cleanedSerial
    );

    return {
      serial: cleanedSerial,
      price,
      tax,
      sellerProceeds,
      sellerId: sellerSnowflake.toString(),
      newBuyerBalance: buyerBalance - price,
    };
  });
}
