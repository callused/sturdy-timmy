// services/lore.test.js — run: node services/lore.test.js
// Locks the comic canon and the multi-provider key detector.

const lore = require('./lore');
const kc = require('./keycheck');

let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); }
  else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? '  → ' + JSON.stringify(x) : '')); } };

console.log('\nLORE + KEYCHECK\n');

// 1 — the four canon pages
console.log('1: the origin is four pages, in order');
{
  ok('exactly 4 pages', lore.PAGES.length === 4, lore.PAGES.length);
  ok('numbered 1..4', lore.PAGES.every((p, i) => p.n === i + 1));
  ok('image slots are origin-1..4', lore.PAGES.map((p) => p.image).join() === 'origin-1.png,origin-2.png,origin-3.png,origin-4.png');
  ok('every page has hook + narration', lore.PAGES.every((p) => p.hook.length > 8 && p.narration.length > 40));
  ok('every page documents its panels', lore.PAGES.every((p) => p.panels.length >= 6));
  const titles = lore.PAGES.map((p) => p.title);
  ok('the arc is fall→seeds→arrival→family',
    /before/i.test(titles[0]) && /seed/i.test(titles[1]) && /sturdy/i.test(titles[2]) && /family/i.test(titles[3]), titles);
}

// 2 — art index drives status honestly
console.log('\n2: a page is "illustrated" only when its art exists');
{
  ok('empty index → all written', lore.pages({}).every((p) => p.status === 'written' && p.art === false));
  const one = lore.pages({ 'origin-2.png': true });
  ok('one image → exactly one illustrated', one.filter((p) => p.art).length === 1, one.map((p) => p.status));
  ok('the illustrated one is page 2', one[1].art === true && one[1].status === 'illustrated');
}

// 3 — the family roster from page 4
console.log('\n3: the family roster is complete');
{
  ok('seven members', lore.FAMILY.length === 7, lore.FAMILY.length);
  ok('Timmy leads', lore.FAMILY[0].id === 'timmy');
  ok('everyone has a role and a line', lore.FAMILY.every((f) => f.role && f.line && f.accent));
  ok('the cast matches the comic', lore.FAMILY.map((f) => f.name).join() ===
    'Timmy,Mommy Mimi,Daddy Koko,Timmy Jr.,Sissy,Grandma,Grandpa', lore.FAMILY.map((f) => f.name));
}

// 4 — the thesis survived the rewrite
console.log('\n4: canon carries the practice thesis');
{
  ok('thesis is about practice, not the old Glow', /practice/i.test(lore.CANON.thesis) && !/glow|canopy emptied/i.test(lore.CANON.thesis), lore.CANON.thesis);
  ok('has four unbreakable rules', lore.CANON.rules.length === 4);
  ok('legacy aliases still resolve', typeof lore.chapters === 'function' && lore.chapter('the-seeds').n === 2);
}

// 5 — key detection is provider-agnostic
console.log('\n5: a key is recognized regardless of provider');
{
  ok('anthropic sk-ant-', kc.detect('sk-ant-api03-' + 'x'.repeat(30)).provider === 'anthropic');
  ok('gemini AIzaSy', kc.detect('AIzaSy' + 'x'.repeat(33)).provider === 'gemini');
  ok('openai recognized but flagged not-ready', (() => { const d = kc.detect('sk-proj-' + 'x'.repeat(30)); return d.provider === 'openai' && d.ok === false; })());
  ok('temp Google token caught before it wastes an hour', (() => { const d = kc.detect('AQ.Ab8xxxxxxxxxxxxxxxx'); return d.ok === false && /temporary|expire/i.test(d.note); })());
  ok('garbage rejected', kc.detect('hello').provider === 'unknown');
  ok('empty is handled', kc.detect('').ok === false);
}

// 6 — anthropic is checked before the generic sk- rule
console.log('\n6: sk-ant- is Anthropic, not misread as OpenAI');
{
  ok('sk-ant- routes to anthropic env', kc.envFor('sk-ant-api03-' + 'x'.repeat(30)) === 'ANTHROPIC_API_KEY');
  ok('AIza routes to gemini env', kc.envFor('AIzaSy' + 'x'.repeat(33)) === 'GEMINI_API_KEY');
  ok('dropdown override wins', kc.envFor('AIzaSy' + 'x'.repeat(33), 'anthropic') === 'ANTHROPIC_API_KEY');
}

// 7 — mask never leaks
console.log('\n7: the masker never reveals a key');
{
  const m = kc.mask('sk-ant-api03-SECRETSECRETSECRET');
  ok('shows only first/last 4', m === 'sk-a…CRET', m);
  ok('short values fully hidden', kc.mask('abc') === '••••');
}

console.log('\n' + '─'.repeat(52));
console.log(fail === 0
  ? `ALL ${pass} LORE + KEY ASSERTIONS PASSED.`
  : `${fail} FAILED / ${pass} passed`);
console.log('─'.repeat(52) + '\n');
process.exit(fail ? 1 : 0);
