// services/gear.js
// The collection layer: gear, rarity, editions, and the tier model.
//
// THE RULE THIS FILE EXISTS TO ENFORCE:
// A claim count is a fact, not a marketing number. `claimed` is the length of the
// real ledger. If nobody has claimed an item, it says 0 — it does not say 47 to
// look busy. Scarcity that can be checked is worth something; scarcity that is
// decorative is a lie the first honest user catches.
//
// Gear is EARNED, never bought. Money buys compute and features (Pro). It never
// buys a collectible — that's what keeps the vitrine meaningful and keeps this
// out of pay-to-win territory.

// ── tiers ────────────────────────────────────────────────────
const TIERS = {
  free: {
    id: 'free',
    label: 'Wanderer',
    price_month: 0,
    gear_slots: 3,
    max_rarity: 'uncommon',
    jarvis: 'text',                 // Claude text + browser voice
    jarvis_minutes: 0,              // no live voice — that's the compute cost
    market: 'browse',
    perks: [
      'Timmy Lite and focus blocks',
      'Streaks, Sturdy Points, Action Log',
      'Chrome extension',
      'Study Hall, solo',
      'Timmy answers by text',
      'Earn common and uncommon gear'
    ]
  },
  pro: {
    id: 'pro',
    label: 'Keeper',
    price_month: 9,
    gear_slots: 12,
    max_rarity: 'legendary',
    jarvis: 'live',
    jarvis_minutes: 300,            // the metered thing the subscription actually funds
    market: 'trade',
    perks: [
      'Everything in Wanderer',
      'Jarvis Live — real voice, full duplex',
      '300 Jarvis minutes each month',
      'Desktop awareness and privacy zones',
      'Protocols and Boundaries automation',
      'Accountability partners and weekly reports',
      'Earn rare and legendary gear',
      'Trade in the Timmy Market'
    ]
  },
  founding: {
    id: 'founding',
    label: 'First Generation',
    price_month: 9,
    one_time: 40,
    gear_slots: 20,
    max_rarity: 'firstgen',
    jarvis: 'live',
    jarvis_minutes: 500,
    market: 'trade',
    capped: 500,                    // real cap — when it's gone it is gone
    perks: [
      'Everything in Keeper',
      '500 Jarvis minutes each month',
      'The First Generation jersey — never reissued',
      'Serial number under 500, permanently on your profile',
      'Vote on what Timmy learns next',
      'Name in the credits'
    ]
  }
};

// ── rarity ───────────────────────────────────────────────────
const RARITY = {
  common:    { rank: 0, label: 'Common',           color: '#8C86B0', glow: 0 },
  uncommon:  { rank: 1, label: 'Uncommon',         color: '#4ADE80', glow: 6 },
  rare:      { rank: 2, label: 'Rare',             color: '#38BDF8', glow: 12 },
  legendary: { rank: 3, label: 'Legendary',        color: '#FBBF24', glow: 20 },
  firstgen:  { rank: 4, label: 'First Generation', color: '#B388FF', glow: 28 }
};
const rarityRank = (r) => (RARITY[r] ? RARITY[r].rank : -1);

// ── the catalog ──────────────────────────────────────────────
// `edition: null` = uncapped. A number = a hard cap that never reissues.
// `how` is the literal earn condition — it must be checkable in code.
const CATALOG = [
  { id: 'band-first-light',  name: 'First Light Band',    slot: 'head',  rarity: 'common',
    how: 'Finish your first focus session',                    edition: null,
    lore: 'Woven the morning a Sturdy first chooses the work over the noise.' },

  { id: 'wrap-seven',        name: 'Seven-Day Wrap',      slot: 'arm',   rarity: 'common',
    how: 'Hold a 7-day streak',                                edition: null,
    lore: 'One knot per morning kept. Seven knots and the wrap holds itself.' },

  { id: 'cloak-nightwatch',  name: 'Nightwatch Cloak',    slot: 'back',  rarity: 'uncommon',
    how: 'Recover from drift after midnight, five times',       edition: null,
    lore: 'The hours after midnight belong to whoever stays awake on purpose.' },

  { id: 'gloves-grip',       name: 'Grip Gloves',         slot: 'hands', rarity: 'uncommon',
    how: 'Beat the same boss three sessions running',           edition: null,
    lore: 'Worn smooth at the palm. The Sturdy who owned them never let go mid-climb.' },

  { id: 'crown-canopy',      name: 'Canopy Crown',        slot: 'head',  rarity: 'rare',
    how: 'Hold a 30-day streak',                               edition: 2000,
    lore: 'Given at the top of the canopy, where you can finally see how far you came.' },

  { id: 'totem-return',      name: 'Totem of Return',     slot: 'held',  rarity: 'rare',
    how: 'Come back after breaking a streak of 14 or more',     edition: 2000,
    lore: 'Carved for the ones who came back. The jungle counts returns, not perfect records.' },

  { id: 'mantle-silverback', name: 'Silverback Mantle',   slot: 'back',  rarity: 'legendary',
    how: 'Hold a 100-day streak',                              edition: 500,
    lore: 'Only a silverback wears this. It is not given. It is outlasted.' },

  { id: 'jersey-firstgen',   name: 'First Generation Jersey', slot: 'body', rarity: 'firstgen',
    how: 'Be one of the first 500 Keepers, and complete one session',
    edition: 500,
    lore: 'Before the jungle had a name, five hundred showed up anyway. Numbered. Never reissued.' }
];

const byId = (id) => CATALOG.find((g) => g.id === id) || null;

/**
 * Public vitrine state — what the website may display.
 * Every number here traces to the ledger. No decoration.
 */
function vitrine(ledger) {
  const claims = ledger || {};
  return CATALOG.map((g) => {
    const owners = claims[g.id] || [];
    const claimed = owners.length;
    const r = RARITY[g.rarity];
    return {
      id: g.id, name: g.name, slot: g.slot, how: g.how, lore: g.lore,
      rarity: g.rarity, rarity_label: r.label, color: r.color, glow: r.glow,
      edition: g.edition,
      claimed,
      remaining: g.edition == null ? null : Math.max(0, g.edition - claimed),
      sold_out: g.edition != null && claimed >= g.edition,
      min_tier: rarityRank(g.rarity) >= 2 ? 'pro' : 'free'
    };
  });
}

/**
 * Claim gear for a user. Returns { ok } or { ok:false, reason }.
 * Refuses politely and specifically — the refusal is the product surface where
 * a user learns how the collection actually works.
 */
function claim(ledger, { gearId, userId, tier }) {
  const g = byId(gearId);
  if (!g) return { ok: false, reason: 'no such gear' };

  const t = TIERS[tier] || TIERS.free;
  if (rarityRank(g.rarity) > rarityRank(t.max_rarity)) {
    return { ok: false, reason: `${RARITY[g.rarity].label} gear needs ${g.rarity === 'firstgen' ? 'First Generation' : 'Keeper'}`, upgrade: true };
  }

  const owners = ledger[gearId] = ledger[gearId] || [];
  if (owners.some((o) => o.userId === userId)) return { ok: false, reason: 'already owned' };
  if (g.edition != null && owners.length >= g.edition) return { ok: false, reason: 'edition closed', sold_out: true };

  const serial = owners.length + 1;
  owners.push({ userId, serial, at: new Date().toISOString() });
  return { ok: true, gearId, serial, edition: g.edition, name: g.name };
}

/** What a specific user owns, newest first. */
function ownedBy(ledger, userId) {
  const out = [];
  for (const [gearId, owners] of Object.entries(ledger || {})) {
    const mine = owners.find((o) => o.userId === userId);
    if (!mine) continue;
    const g = byId(gearId);
    if (g) out.push({ id: g.id, name: g.name, slot: g.slot, rarity: g.rarity, serial: mine.serial, edition: g.edition, at: mine.at });
  }
  return out.sort((a, b) => (a.at < b.at ? 1 : -1));
}

/**
 * Jarvis credit meter. This is the honest face of the business model: part of a
 * subscription buys compute, and the user can see exactly how much is left.
 */
function credits(tier, usedMinutes) {
  const t = TIERS[tier] || TIERS.free;
  const used = Math.max(0, usedMinutes || 0);
  const total = t.jarvis_minutes;
  return {
    tier: t.id, label: t.label, total, used,
    remaining: Math.max(0, total - used),
    percent: total ? Math.min(100, Math.round((used / total) * 100)) : 0,
    exhausted: total > 0 && used >= total,
    mode: total > 0 ? 'live' : 'text'
  };
}

module.exports = { TIERS, RARITY, CATALOG, vitrine, claim, ownedBy, credits, byId, rarityRank };
