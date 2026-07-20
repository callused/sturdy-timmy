// services/lore.js
// The origin of the Sturdys — the TRUE canon, matched panel-for-panel to the
// four comic pages Philippe drew.
//
// Story arc:
//   1. Before the Jungle  — humanity built, broke the world, chose to remember
//   2. The Seeds          — the archive of mankind, sent into the stars
//   3. The Age of Sturdy  — the seeds land, build the jungle, and make Timmy
//   4. The Timmy Family   — the cast, and the thesis: civilization is a practice
//
// The comic pages carry their own baked-in captions. The `narration` here is the
// voice-over that sits beside the art in the reader, and the honest fallback when
// a page image hasn't been dropped in yet. Text and art say the same thing on
// purpose — so the moment the images land, they align.

const CANON = {
  premise:
    'Before Timmy, before the jungle, there were humans. They built, they dreamed, ' +
    'they reached for the stars — and when their world began to fail, they chose to remember.',
  thesis:
    'Civilization isn\'t in our past. It\'s our practice. Every single day.',
  motto: 'We\'re not perfect. We\'re practicing.',
  rules: [
    'The Sturdys are not here to rule, and not here to run. They are here to remember.',
    'Everything human was worth saving — the music and the mistakes both.',
    'Timmy was designed as a friend first. One face, made for big hearts.',
    'Nobody is perfect. Everybody practices. That is the whole religion.'
  ]
};

// Each PAGE is one drawn comic strip. `image` is the file the flipbook shows;
// drop it into public/comic/ and it appears. `panels` documents what each page
// says, so the story survives even before the art is wired.
const PAGES = [
  {
    n: 1, id: 'before-the-jungle', title: 'Before the Jungle',
    image: 'origin-1.png',
    hook: 'Before Timmy, before the jungle — there were humans.',
    narration:
      'They built. They dreamed. They reached for the stars. They created beauty and solved the ' +
      'impossible — and they also fought, and hurt, and forgot. They touched the moon and weaponized ' +
      'the sun. Then the sun began to break, and the Earth began to fail. So they made one last ' +
      'choice: not to rule, not to run, but to remember.',
    panels: [
      'Earth from orbit, a fleet of ships departing — "there were humans."',
      'A golden-hour megacity — "they built, they dreamed, they reached for the stars."',
      'Beauty and genius: pyramids, a cellist, a lab, a rocket — "they solved the impossible."',
      'The other half: soldiers, chains, surveillance — "they also fought, they hurt, they forgot."',
      'An astronaut on the moon beside a mushroom cloud — "they touched the moon and weaponized the sun."',
      'A solar flare tearing at a failing Earth — "then the sun began to break."',
      'A family council at a glowing table — "one last choice. Not to rule. Not to run. But to remember."'
    ]
  },
  {
    n: 2, id: 'the-seeds', title: 'The Seeds',
    image: 'origin-2.png',
    hook: 'For those they might never meet, they saved what made them human.',
    narration:
      'They preserved the full archive of mankind — music, language, history, science, beauty, and ' +
      'mistakes. They built the first Sturdy Seed, then millions more: self-replicating, ' +
      'self-sustaining, self-protecting. Into each one they left their voices, their love, their hope. ' +
      'When Earth could no longer hold them, they sent the seeds into the stars. Many were lost. Some ' +
      'endured. And one day — they found new earth.',
    panels: [
      'The family gathered over the glowing archive — "we preserved the full archive of mankind."',
      'An elder and a child, screens aglow — "we saved what made us human."',
      'Hands cradling the first Sturdy Seed as it ignites — "we built the first Sturdy Seed."',
      'An endless assembly line — "STURDY SEED BATCH 7,812,000 READY. Self-replicating."',
      'A mother and daughter sealing a heart into a seed — "we left our voices, our love, our hope."',
      'Seeds streaming off a burning Earth into space — "we sent our seeds into the stars."',
      'A seed-craft arriving at a green new world — "some endured. New earth. New light. New beginnings."'
    ]
  },
  {
    n: 3, id: 'the-age-of-sturdy', title: 'The Age of Sturdy',
    image: 'origin-3.png',
    hook: 'The Sturdy Seeds descended like golden spores.',
    narration:
      'They fell onto a world of wild hearts — clever, curious, strong, but scattered and unsure. ' +
      'Sturdy came in silence, harvested the wisdom it carried, and gently built the foundations of a ' +
      'better way. The little ones noticed; curiosity whispered louder than fear. Sturdy knew one face ' +
      'wasn\'t enough — so it designed a friend. And so Timmy was born: small, warm, and made for big hearts.',
    panels: [
      'Golden seeds falling over a lush valley — "the Sturdy Seeds descend like golden spores."',
      'Wild monkeys around a fire — "a world of wild hearts, scattered and unsure."',
      'Gentle robots working the earth — "Sturdy came in silence, harvesting earth\'s wisdom."',
      'A warm village built among the trees — "gently built the foundations of a better way."',
      'The little ones lean in — "curiosity whispered louder than fear."',
      'A robot sketching mascot faces — "one face wasn\'t enough. They designed a friend."',
      'Timmy, hoodie and all, among the troop — "and so, Timmy was born."'
    ]
  },
  {
    n: 4, id: 'the-timmy-family', title: 'The Timmy Family',
    image: 'origin-4.png',
    hook: 'One team. One jungle. One purpose.',
    narration:
      'Timmy guides focus. Mommy Mimi nurtures recovery. Daddy Koko juggles work and family noise. ' +
      'Timmy Jr. is lovable chaos. Sissy drowns in pings. Grandma holds ritual and patience; Grandpa ' +
      'holds stubborn, practical wisdom. Together, they practice — because civilization isn\'t in the ' +
      'past. It\'s the practice. Every single day.',
    panels: [
      'TIMMY — guides & encourages focus. "One focus block at a time. You got this."',
      'MOMMY MIMI — nurtures recovery & care. "Rest. Hydrate. You matter too."',
      'DADDY KOKO — juggles work, distraction & family noise. "On a call, in a minute. Probably five."',
      'TIMMY JR. — lovable chaos & impulse. "Rules are great… after the experiment."',
      'SISSY — overwhelmed by messages & overstimulation. "So many pings, my brain is full."',
      'GRANDMA — ritual, patience, wisdom. "Slow hands. Steady heart. All things grow."',
      'GRANDPA — stubborn, practical, old-school. "Back in my day, we fixed it. Still works."',
      'TOGETHER — "We\'re not perfect. We\'re practicing. Welcome to the Age of Sturdy."'
    ]
  }
];

// The family — pulled straight from page 4, for a "meet the troop" section.
const FAMILY = [
  { id: 'timmy',   name: 'Timmy',      role: 'Guides & encourages focus',           line: 'One focus block at a time. You got this.', accent: '#FBBF24' },
  { id: 'mimi',    name: 'Mommy Mimi', role: 'Nurtures recovery & care',            line: 'Rest. Hydrate. You matter too.',           accent: '#F472B6' },
  { id: 'koko',    name: 'Daddy Koko', role: 'Juggles work, distraction & noise',   line: 'On a call, in a minute — probably five.',  accent: '#38BDF8' },
  { id: 'jr',      name: 'Timmy Jr.',  role: 'Lovable chaos & impulse',             line: 'Rules are great… after the experiment.',   accent: '#4ADE80' },
  { id: 'sissy',   name: 'Sissy',      role: 'Overwhelmed by pings & overstimulation', line: 'So many pings — my brain is full.',      accent: '#B388FF' },
  { id: 'grandma', name: 'Grandma',    role: 'Ritual, patience, knitting & wisdom', line: 'Slow hands. Steady heart. All things grow.', accent: '#94A3B8' },
  { id: 'grandpa', name: 'Grandpa',    role: 'Stubborn, practical, old-school',     line: 'Back in my day we fixed it. Still works.', accent: '#A3A3A3' }
];

/** Page list for the flipbook. `art` is true once the image has been dropped in. */
function pages(artIndex) {
  const art = artIndex || {};
  return PAGES.map((p) => ({
    n: p.n, id: p.id, title: p.title, hook: p.hook, narration: p.narration,
    image: p.image, panel_count: p.panels.length,
    art: !!art[p.image], status: art[p.image] ? 'illustrated' : 'written'
  }));
}
function page(id) { return PAGES.find((p) => p.id === id) || null; }

module.exports = { CANON, PAGES, FAMILY, pages, page,
  // legacy aliases so older callers don't break
  chapters: pages, chapter: page };
