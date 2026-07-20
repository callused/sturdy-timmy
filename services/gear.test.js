// services/gear.test.js — run: node services/gear.test.js
//
// The live site currently shows a 27-day streak directly above the words
// "No activity yet this week." These assertions exist so the gear system can
// never grow that bug: every number the vitrine shows must come from the ledger.

const { vitrine, claim, ownedBy, credits, TIERS, CATALOG, byId } = require('./gear');

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); }
};

console.log('\nGEAR — collection, scarcity, tiers\n');

// 1 ─ empty means empty
console.log('1: an empty ledger reports zero, never a flattering number');
{
  const v = vitrine({});
  ok('every item claimed = 0', v.every((g) => g.claimed === 0), v.filter((g) => g.claimed !== 0));
  ok('nothing is sold out yet', v.every((g) => !g.sold_out));
  const firstgen = v.find((g) => g.id === 'jersey-firstgen');
  ok('capped item shows the full run remaining', firstgen.remaining === 500, firstgen);
  const uncapped = v.find((g) => g.edition === null);
  ok('uncapped item reports remaining as null, not a fake cap', uncapped.remaining === null, uncapped);
}

// 2 ─ counts follow the ledger exactly
console.log('\n2: claim counts are the ledger length');
{
  const ledger = {};
  for (let i = 1; i <= 7; i++) claim(ledger, { gearId: 'band-first-light', userId: 'u' + i, tier: 'free' });
  const g = vitrine(ledger).find((x) => x.id === 'band-first-light');
  ok('seven claims reads as seven', g.claimed === 7, g.claimed);
  ok('ledger and display agree', g.claimed === ledger['band-first-light'].length);
}

// 3 ─ scarcity is real
console.log('\n3: a capped edition actually closes');
{
  const ledger = {};
  const cap = byId('mantle-silverback').edition;
  for (let i = 0; i < cap; i++) claim(ledger, { gearId: 'mantle-silverback', userId: 'u' + i, tier: 'pro' });
  const before = vitrine(ledger).find((g) => g.id === 'mantle-silverback');
  ok('exactly the cap claimed', before.claimed === cap, before.claimed);
  ok('reports sold out', before.sold_out === true);
  ok('remaining hits zero, never negative', before.remaining === 0, before.remaining);

  const over = claim(ledger, { gearId: 'mantle-silverback', userId: 'straggler', tier: 'pro' });
  ok('the 501st claim is refused', over.ok === false && over.sold_out === true, over);
  ok('ledger did not grow past the cap', ledger['mantle-silverback'].length === cap);
}

// 4 ─ serials
console.log('\n4: serial numbers are sequential and permanent');
{
  const ledger = {};
  const a = claim(ledger, { gearId: 'jersey-firstgen', userId: 'philippe', tier: 'founding' });
  const b = claim(ledger, { gearId: 'jersey-firstgen', userId: 'second',   tier: 'founding' });
  ok('first claim is serial 1', a.serial === 1, a);
  ok('second claim is serial 2', b.serial === 2, b);
  ok('serial carries the edition size', a.edition === 500, a);
  const dup = claim(ledger, { gearId: 'jersey-firstgen', userId: 'philippe', tier: 'founding' });
  ok('cannot claim the same item twice', dup.ok === false && dup.reason === 'already owned', dup);
}

// 5 ─ tier gates
console.log('\n5: rarity is gated by tier, and refusals explain themselves');
{
  const ledger = {};
  const freeRare = claim(ledger, { gearId: 'crown-canopy', userId: 'u1', tier: 'free' });
  ok('free user is refused rare gear', freeRare.ok === false, freeRare);
  ok('refusal points at the upgrade', freeRare.upgrade === true && /Keeper/.test(freeRare.reason), freeRare);

  ok('free user CAN claim common', claim(ledger, { gearId: 'band-first-light', userId: 'u1', tier: 'free' }).ok);
  ok('free user CAN claim uncommon', claim(ledger, { gearId: 'cloak-nightwatch', userId: 'u1', tier: 'free' }).ok);
  ok('pro user CAN claim rare', claim(ledger, { gearId: 'crown-canopy', userId: 'u2', tier: 'pro' }).ok);
  ok('pro user CAN claim legendary', claim(ledger, { gearId: 'mantle-silverback', userId: 'u2', tier: 'pro' }).ok);
  ok('pro user is refused First Generation', claim(ledger, { gearId: 'jersey-firstgen', userId: 'u2', tier: 'pro' }).ok === false);
  ok('founding user CAN claim First Generation', claim(ledger, { gearId: 'jersey-firstgen', userId: 'u3', tier: 'founding' }).ok);
}

// 6 ─ inventory
console.log('\n6: a user sees exactly what they own');
{
  const ledger = {};
  claim(ledger, { gearId: 'band-first-light', userId: 'me', tier: 'free' });
  claim(ledger, { gearId: 'cloak-nightwatch', userId: 'me', tier: 'free' });
  claim(ledger, { gearId: 'band-first-light', userId: 'someone-else', tier: 'free' });

  const mine = ownedBy(ledger, 'me');
  ok('two items owned', mine.length === 2, mine);
  ok('no one else\'s gear leaks in', mine.every((g) => g.serial <= 2));
  ok('empty inventory is an empty list, not a placeholder', ownedBy(ledger, 'nobody').length === 0);
}

// 7 ─ the business model, made visible
console.log('\n7: Jarvis credits are metered honestly');
{
  const free = credits('free', 0);
  ok('free tier has no live minutes', free.total === 0 && free.mode === 'text', free);
  ok('free tier never shows a fake percentage', free.percent === 0, free);

  const pro = credits('pro', 75);
  ok('pro gets 300 minutes', pro.total === 300, pro);
  ok('remaining is exact', pro.remaining === 225, pro);
  ok('percent is honest', pro.percent === 25, pro);
  ok('not exhausted yet', pro.exhausted === false);

  const spent = credits('pro', 300);
  ok('exhaustion is reported plainly', spent.exhausted === true && spent.remaining === 0, spent);
  const over = credits('pro', 999);
  ok('overuse never goes negative', over.remaining === 0 && over.percent === 100, over);

  ok('founding gets more compute', credits('founding', 0).total === 500);
}

// 8 ─ catalog integrity
console.log('\n8: the catalog itself is coherent');
{
  ok('every item has a checkable earn condition', CATALOG.every((g) => typeof g.how === 'string' && g.how.length > 10));
  ok('every item has lore', CATALOG.every((g) => typeof g.lore === 'string' && g.lore.length > 20));
  ok('ids are unique', new Set(CATALOG.map((g) => g.id)).size === CATALOG.length);
  ok('nothing is purchasable — gear is earned only',
     CATALOG.every((g) => !/buy|purchase|\$/i.test(g.how)), CATALOG.filter((g) => /buy|purchase|\$/i.test(g.how)));
  ok('First Generation cap matches the founding tier cap',
     byId('jersey-firstgen').edition === TIERS.founding.capped);
}

console.log('\n' + '─'.repeat(56));
console.log(fail === 0
  ? `ALL ${pass} GEAR ASSERTIONS PASSED — every number traces to the ledger.`
  : `${fail} FAILED / ${pass} passed`);
console.log('─'.repeat(56) + '\n');
process.exit(fail ? 1 : 0);
