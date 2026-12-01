from eras import ERAS


RARITIES = {
    "Common": 6500,
    "Rare": 2800,
    "Epic": 550,
    "Legendary": 130,
    "Mythic": 20,
}
TARGET_BOOST_MULTIPLIER = 3.0
SPIN_DAILY_LIMIT = 5
SPIN_REWARD_COUNTS = {
    "Common": {
        "Common": 9,
        "Rare": 4,
        "Epic": 1,
        "Legendary": 0,
        "Mythic": 0,
    },
    "Rare": {
        "Common": 5,
        "Rare": 6,
        "Epic": 3,
        "Legendary": 0,
        "Mythic": 0,
    },
    "Epic": {
        "Common": 2,
        "Rare": 4,
        "Epic": 5,
        "Legendary": 3,
        "Mythic": 0,
    },
    "Legendary": {
        "Common": 0,
        "Rare": 2,
        "Epic": 5,
        "Legendary": 6,
        "Mythic": 1,
    },
    "Mythic": {
        "Common": 0,
        "Rare": 0,
        "Epic": 2,
        "Legendary": 6,
        "Mythic": 6,
    },
}
SPIN_BOMB_SLOTS = 2
SPIN_BOARD_SIZE = 16
MERGE_CARD_COUNT = 5
MERGE_DISCOUNT_CARD_COUNT = 4
MERGE_UPGRADES = {
    "Common": "Rare",
    "Rare": "Epic",
    "Epic": "Legendary",
    "Legendary": "Mythic",
}
MERGE_COMO_FEES = {
    "Common": 50,
    "Rare": 150,
    "Epic": 400,
    "Legendary": 1000,
}
MARKET_TAX_RATE = 0.05
MAX_MARKET_PRICE = 1_000_000_000

S_ORDER = (
    "YSY", "JHR", "LJW", "KCY", "KYY", "KSM", "KNK", "GYB", "KAE", "SDH",
    "KTN", "KYJ", "HST", "PSH", "ZXY", "KMY", "LYN", "JBN", "JHY", "SHI",
    "KCW", "SUL", "SEO", "JSH",
)
S_MEMBERS = {
    code: ERAS["ASSEMBLE"]["members"][code]
    for code in S_ORDER[:10]
}
S_MEMBERS.update({
    "KTN": {"name": "Kotone", "full_name": "Kamimoto Kotone"},
    "KYJ": {"name": "Yeonji", "full_name": "Kwak Yeonji"},
    "HST": {"name": "Nien", "full_name": "Hsu Nien Tzu"},
    "PSH": {"name": "Sohyun", "full_name": "Park Sohyun"},
    "ZXY": {"name": "Xinyu", "full_name": "Zhou Xinyu"},
    "KMY": {"name": "Mayu", "full_name": "Koma Mayu"},
    "LYN": {"name": "Lynn", "full_name": "Kawakami Lynn"},
    "JBN": {"name": "Joobin", "full_name": "Joo Bin"},
    "JHY": {"name": "Hayeon", "full_name": "Jeong Hayeon"},
    "SHI": {"name": "Shion", "full_name": "Park Shion"},
    "KCW": {"name": "Chaewon", "full_name": "Kim Chaewon"},
    "SUL": {"name": "Sullin", "full_name": "Pirada Bunraksa"},
    "SEO": {"name": "Seoah", "full_name": "Jeong Haerin"},
    "JSH": {"name": "Jiyeon", "full_name": "Ji Suhyeon"},
})
MEMBER_SPECIALTY = {
    "YSY": "Vocals",
    "JHR": "Dance",
    "LJW": "Vocals",
    "KCY": "Vocals",
    "KYY": "Vocals",
    "KSM": "Vocals",
    "KNK": "Rap",
    "GYB": "Dance",
    "KAE": "Dance",
    "SDH": "Vocals",
    "KTN": "Rap",
    "KYJ": "Dance",
    "HST": "Rap",
    "PSH": "Rap",
    "ZXY": "Dance",
    "KMY": "Vocals",
    "LYN": "Dance",
    "JBN": "Vocals",
    "JHY": "Vocals",
    "SHI": "Vocals",
    "KCW": "Vocals",
    "SUL": "Dance",
    "SEO": "Vocals",
    "JSH": "Dance",
}
RARITY_ABILITY_ROLLS = {
    "Common": {"specialty": (10, 15), "cap": 40},
    "Rare": {"specialty": (15, 25), "cap": 60},
    "Epic": {"specialty": (26, 42), "cap": 85},
    "Legendary": {"specialty": (44, 66), "cap": 115},
    "Mythic": {"specialty": (68, 92), "cap": 150},
}
TRAIN_COOLDOWN_SECONDS = 4 * 60 * 60
TRAIN_GAIN_MIN = 3
TRAIN_GAIN_MAX = 6
TRAIN_PERFECT_CHANCE = 0.1
TRAIN_PERFECT_BONUS = 3
PERFORM_COOLDOWN_SECONDS = 4 * 60 * 60
HUNT_COOLDOWN_SECONDS = 4 * 60 * 60
HUNT_COMO_REWARDS = {
    "Common": (20, 35),
    "Rare": (35, 60),
    "Epic": (70, 120),
    "Legendary": (140, 220),
    "Mythic": (250, 400),
}
PERFORM_BASE_SCORE = 20
PERFORM_SKILL_WEIGHT = 0.9
HUNT_RARITY_BONUSES = {
    "Common": 0.0,
    "Rare": 0.15,
    "Epic": 0.35,
    "Legendary": 0.60,
    "Mythic": 0.90,
}
STAGE_COOLDOWN_SECONDS = 6 * 60 * 60
STAGE_SYNERGY_MULTIPLIER = 1.25
STAGE_SAME_ERA_BONUS = 0.15
BURN_REWARDS = {
    "Common": {"como": 10, "dust": 5},
    "Rare": {"como": 25, "dust": 15},
    "Epic": {"como": 80, "dust": 50},
    "Legendary": {"como": 250, "dust": 150},
    "Mythic": {"como": 600, "dust": 400},
}
DUST_PACK_COST = 500
DUST_PACK_RARITY_WEIGHTS = {
    "Epic": 75,
    "Legendary": 21,
    "Mythic": 4,
}
PERFORM_RARITY_MULTIPLIERS = {
    "Common": 1.0,
    "Rare": 1.08,
    "Epic": 1.2,
    "Legendary": 1.35,
    "Mythic": 1.55,
}
PERFORM_GRADE_MULTIPLIERS = {
    "C": 1.0,
    "B": 1.08,
    "A": 1.18,
    "S": 1.3,
}
MINIGAMES = (
    (
        "tripleS Trivia",
        "Answer tripleS trivia questions to earn COMO.",
        "/trivia",
    ),
    (
        "Card Hunt",
        "Send a card into the forest to find COMO and another card.",
        "/hunt",
    ),
)
