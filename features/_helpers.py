import sqlite3

from discord import app_commands

from eras import ERAS
from kotone.config import MEMBER_SPECIALTY
from kotone.db import get_db
from kotone.shop import SHOP_ITEMS


def autocomplete_owned_serials(
    interaction,
    current,
    *,
    exclude_binder=False,
    exclude_listed=False,
    specialty=None,
):
    """Return up to 25 Discord autocomplete choices for a player's owned cards."""
    query = '''
        SELECT c.serial, c.member_code, c.era, c.rarity, c.in_binder,
               m.card_serial IS NOT NULL AS listed
        FROM cards c
        LEFT JOIN market_listings m ON m.card_serial = c.serial
        WHERE c.owner_id=?
    '''
    params = [interaction.user.id]
    if exclude_binder:
        query += " AND c.in_binder=0"
    if exclude_listed:
        query += " AND m.card_serial IS NULL"
    current = (current or "").strip()
    if current:
        query += " AND (c.serial LIKE ? OR c.member_code LIKE ? OR c.era LIKE ? OR c.rarity LIKE ?)"
        like_val = f"%{current}%"
        params.extend([like_val, like_val, like_val, like_val])
    query += " ORDER BY c.obtained_at DESC, c.id DESC LIMIT 60"

    try:
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute(query, params)
            rows = cursor.fetchall()
    except sqlite3.Error as error:
        print(f"Database error while loading serial autocomplete: {error}")
        return []

    choices = []
    for serial, member_code, era, rarity, in_binder, listed in rows:
        if specialty is not None and MEMBER_SPECIALTY.get(member_code, "Vocals") != specialty:
            continue
        try:
            member_name = ERAS[era]["members"][member_code]["name"]
        except KeyError:
            member_name = member_code
        status = []
        if in_binder:
            status.append("binder")
        if listed:
            status.append("listed")
        suffix = f" • {', '.join(status)}" if status else ""
        choices.append(
            app_commands.Choice(
                name=f"{serial} • {member_name} ({era}) • {rarity}{suffix}"[:100],
                value=serial,
            )
        )
        if len(choices) >= 25:
            break
    return choices


async def autocomplete_shop_buy(interaction, current):
    """Autocomplete `buy <item>` options for /shop."""
    cleaned = (current or "").strip().casefold()
    choices = []
    for item_key, item in SHOP_ITEMS.items():
        value = f"buy {item_key}"
        label = f"{item['name']} — {item['price']:,} COMO ({value})"
        if cleaned and cleaned not in value.casefold() and cleaned not in item["name"].casefold():
            continue
        choices.append(app_commands.Choice(name=label[:100], value=value))
    return choices[:25]


async def autocomplete_shop_use(interaction, current):
    """Autocomplete consumable items in /use, prioritizing items owned by the player."""
    cleaned = (current or "").strip().casefold()
    owned_counts = {}
    try:
        with get_db() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT item_key, quantity FROM user_items WHERE user_id=? AND quantity>0",
                (interaction.user.id,),
            )
            owned_counts = dict(cursor.fetchall())
    except sqlite3.Error:
        owned_counts = {}

    ordered_keys = sorted(
        SHOP_ITEMS.keys(),
        key=lambda key: (-(owned_counts.get(key, 0) > 0), key),
    )
    choices = []
    for item_key in ordered_keys:
        item = SHOP_ITEMS[item_key]
        qty = owned_counts.get(item_key, 0)
        if cleaned and cleaned not in item_key.casefold() and cleaned not in item["name"].casefold():
            continue
        qty_note = f" (×{qty} owned)" if qty > 0 else ""
        choices.append(
            app_commands.Choice(
                name=f"{item['name']}{qty_note}"[:100],
                value=item_key,
            )
        )
    return choices[:25]
