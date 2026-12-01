import sqlite3
from typing import Literal

import discord

from eras import ERAS
from features._helpers import autocomplete_owned_serials
from kotone.client import slash_command
from kotone.config import BURN_REWARDS, DUST_PACK_COST, S_MEMBERS
from kotone.game import craft_dust_pack, get_burn_selection
from kotone.images import get_card_image
from kotone.views import BurnConfirmationView


async def _burn_serial_autocomplete(interaction, current):
    return autocomplete_owned_serials(
        interaction, current, exclude_binder=True, exclude_listed=True
    )


@slash_command(
    name="burn",
    autocomplete={"serial": _burn_serial_autocomplete},
    descriptions={
        "serial": "Single card serial to burn for COMO and Objekt Dust.",
        "serials": "Space- or comma-separated card serials to burn (up to 25).",
    },
)
async def burn_cards(ctx, serial: str = None, serials: str = None):
    """Recycle unwanted cards into COMO and Objekt Dust."""
    raw_serials = []
    if serial and serial.strip():
        raw_serials.append(serial.strip())
    if serials and serials.strip():
        raw_serials.extend(serials.replace(",", " ").split())

    # Deduplicate preserving order
    seen = set()
    parsed_serials = []
    for item in raw_serials:
        if item not in seen:
            seen.add(item)
            parsed_serials.append(item)

    if not parsed_serials:
        reward_guide = " • ".join(
            f"{r}: {v['como']} COMO + {v['dust']} Dust"
            for r, v in BURN_REWARDS.items()
        )
        await ctx.reply(
            "Provide `serial` or `serials` to burn.\n"
            f"Rewards per card: {reward_guide}"
        )
        return

    try:
        with get_db_cursor() as cursor:
            selected_cards, total_como, total_dust = get_burn_selection(
                cursor, ctx.author.id, parsed_serials
            )
    except ValueError as error:
        await ctx.reply(str(error))
        return
    except sqlite3.Error as error:
        print(f"Database error while checking burn cards: {error}")
        await ctx.reply("Couldn't inspect those cards due to a database error.")
        return

    card_lines = []
    for card_serial, member_code, era, rarity, _, _ in selected_cards[:15]:
        member_name = ERAS.get(era, {}).get("members", {}).get(member_code, {}).get("name", member_code)
        era_name = ERAS.get(era, {}).get("name", era)
        card_lines.append(f"• `{card_serial}` — {rarity} {member_name} ({era_name})")
    if len(selected_cards) > 15:
        card_lines.append(f"• ...and {len(selected_cards) - 15} more")

    embed = discord.Embed(
        title="🔥 Confirm Card Burn",
        description=(
            f"Burn **{len(selected_cards)}** "
            f"{'card' if len(selected_cards) == 1 else 'cards'} permanently?\n"
            f"You will receive **+{total_como:,} COMO** and **+{total_dust:,} Objekt Dust**."
        ),
        color=0xff6b8b,
    )
    embed.add_field(
        name="Cards to burn",
        value="\n".join(card_lines),
        inline=False,
    )
    view = BurnConfirmationView(ctx.author.id, str(ctx.author), parsed_serials)
    view.message = await ctx.reply(embed=embed, view=view)


def get_db_cursor():
    from contextlib import contextmanager
    from kotone.db import get_db

    @contextmanager
    def _cursor():
        with get_db() as conn:
            yield conn.cursor()

    return _cursor()


@slash_command(
    name="craft",
    descriptions={
        "era": "Optional era filter for your crafted Objekt Pack.",
        "member": "Optional member filter for your crafted Objekt Pack.",
    },
)
async def craft_card(
    ctx,
    era: Literal["AAA", "ASSEMBLE", "ASSEMBLE24", "KRE", "VV"] = None,
    member: Literal[
        "Seoyeon", "Hyerin", "Jiwoo", "Chaeyeon", "Yooyeon", "Soomin",
        "Nakyoung", "Yubin", "Kaede", "Dahyun", "Kotone", "Yeonji",
        "Nien", "Sohyun", "Xinyu", "Mayu", "Lynn", "Joobin", "Hayeon",
        "Shion", "Chaewon", "Sullin", "Seoah", "Jiyeon",
    ] = None,
):
    """Spend 500 Objekt Dust to craft a guaranteed Epic, Legendary, or Mythic card."""
    member_code = None
    if member is not None:
        member_code = next(
            (
                code
                for code, data in S_MEMBERS.items()
                if data["name"].casefold() == member.casefold()
            ),
            None,
        )
        if member_code is None:
            await ctx.reply(f"I couldn't find a tripleS member matching `{member}`.")
            return

    try:
        crafted = craft_dust_pack(
            ctx.author.id,
            str(ctx.author),
            era=era,
            member_code=member_code,
        )
    except ValueError as error:
        await ctx.reply(str(error))
        return
    except (sqlite3.Error, RuntimeError) as error:
        print(f"Error while crafting dust pack: {error}")
        await ctx.reply("Couldn't craft an Objekt Pack due to an error.")
        return

    embed = discord.Embed(
        title="✨ Objekt Pack Crafted!",
        description=(
            f"{ctx.author.mention} spent **{DUST_PACK_COST:,} Objekt Dust** and "
            f"crafted **{crafted['rarity']} {crafted['full_name']}** (`{crafted['serial']}`)!"
        ),
        color=0xff6b8b,
    )
    embed.add_field(name="Era", value=crafted["era_name"], inline=True)
    embed.add_field(name="Rarity", value=crafted["rarity"], inline=True)
    embed.add_field(
        name="Remaining Dust",
        value=f"**{crafted['remaining_dust']:,} Objekt Dust**",
        inline=True,
    )
    image_url = get_card_image(
        crafted["era"], crafted["member_code"], crafted["rarity"], animated=True
    )
    if image_url:
        embed.set_image(url=image_url)
    await ctx.reply(embed=embed)
