// services/lore.js
// The origin of the Sturdys.
//
// Written to carry the product's actual thesis, not decorate it: the jungle does
// not reward the one who never left. It rewards the one who came back. Every gear
// item, every streak mechanic, and every line Timmy says should trace to this.
//
// Panels are described tightly enough to hand to an illustrator and get back
// something consistent. Art drops into public/comic/ as it's made; the reader
// renders text-only until then, which is honest rather than empty.

const CANON = {
  premise:
    'Sturdys are the keepers of the Canopy — the high green where the troop can see far enough ahead to choose. ' +
    'Below the Canopy lies the Understory, and in the Understory there is a light.',
  antagonist:
    'The Glow. Not a monster. A light that shows you everything except the thing you came for. ' +
    'It never lies and it never forces. It simply keeps being interesting.',
  thesis:
    'The Canopy was never lost to an enemy. It was lost one glance at a time. ' +
    'And it is not retaken by a hero who never looked down. It is retaken by whoever climbs back.',
  rules: [
    'The Glow is never evil. Rest is not the enemy; unconscious drift is.',
    'No Sturdy is shamed for descending. Every Sturdy has descended.',
    'Timmy is not the strongest. He is the one who kept coming back.',
    'The jungle counts returns, not perfect records.'
  ]
};

const CHAPTERS = [
  {
    n: 1, id: 'the-canopy', title: 'The Canopy',
    hook: 'Before the Glow, the troop could see the whole day at once.',
    body:
      'High in the green, a Sturdy could look out and see the day laid flat — the work, the rest, the hour it would ' +
      'all take. Choosing was easy up there. Not because the Sturdys were disciplined, but because they could see. ' +
      'They kept one rule and it was barely a rule: say what you are climbing for before you climb.',
    panels: [
      'WIDE — sunrise through the canopy. Dozens of Sturdy silhouettes on branches, all facing the same horizon.',
      'CLOSE — a young Timmy speaks his intention aloud to the open air. No one is listening. That is the point.',
      'WIDE — the troop moves as one along the high branches, unhurried, certain.'
    ]
  },
  {
    n: 2, id: 'the-glow', title: 'The Glow',
    hook: 'It did not attack. It just kept being interesting.',
    body:
      'It appeared in the Understory without a sound — a soft light between the roots that showed you things. ' +
      'Wonderful things. True things. Things from far away and long ago and none of them the thing you had climbed for. ' +
      'The first Sturdy to look down did not fall. She simply stayed, one more moment, and then one more.',
    panels: [
      'LOW ANGLE — warm light rising between enormous roots. Beautiful, not sinister.',
      'CLOSE — a Sturdy\'s face lit from below, pupils wide, expression soft and pleased. Not afraid. That is what makes it work.',
      'WIDE — one empty branch in the canopy where she used to sit.'
    ]
  },
  {
    n: 3, id: 'the-scattering', title: 'The Scattering',
    hook: 'Nobody decided to leave. Everyone just stopped coming back up.',
    body:
      'There was no battle and no betrayal. The Glow gave each Sturdy a light shaped exactly like their own curiosity, ' +
      'and each of them followed it down alone, believing they would climb back before dark. ' +
      'The Canopy did not fall. It emptied.',
    panels: [
      'WIDE — the canopy at dusk, branch after branch empty, the last light draining out of the green.',
      'BELOW — dozens of Sturdys scattered through the Understory, each alone, each in their own pool of light, none aware of the others.',
      'DETAIL — an unfinished thing on an abandoned branch. Whatever it was, it was almost done.'
    ]
  },
  {
    n: 4, id: 'the-descent', title: 'Timmy Goes Down',
    hook: 'He did not resist it. He wants that on the record.',
    body:
      'Timmy tells this part himself, and he tells it plainly. He was not the last to hold out. ' +
      'He went down like everyone else, and he stayed longer than most, and the light was good. ' +
      'What woke him was not strength. It was hearing himself say the thing he had climbed for that morning — ' +
      'out loud, hours late, to nobody.',
    panels: [
      'CLOSE — Timmy in the Glow, fully content, no struggle on his face. This panel must not be dramatic.',
      'CLOSE — his own mouth forming the words. Small panel. Quiet.',
      'MEDIUM — Timmy standing, back to the light. It is still beautiful behind him. He is simply done for now.'
    ]
  },
  {
    n: 5, id: 'the-climb', title: 'The Climb Back',
    hook: 'The climb up is the whole story. Everything before it was just weather.',
    body:
      'Going down took no effort at all. Coming up took everything. He fell twice, went back to the light once more, ' +
      'and climbed again the next morning with no audience and no streak to protect. ' +
      'When he reached the Canopy the branch was exactly where he had left it, and so was the unfinished thing.',
    panels: [
      'VERTICAL — a tall thin panel of Timmy climbing, the Glow shrinking beneath him.',
      'MID-CLIMB — he stops. Looks down. Genuinely considers it. Show the temptation as reasonable.',
      'TOP — his hand closes on the branch. Dawn. He finishes the thing he started.'
    ]
  },
  {
    n: 6, id: 'the-keeper', title: 'The Keeper',
    hook: 'He never asks anyone to stay up. He asks them to come back.',
    body:
      'Timmy did not go down to drag the others out — he had learned that nobody leaves the Glow because they were ' +
      'pulled. So he sits at the treeline where the light thins, and when a Sturdy surfaces he says the same thing ' +
      'he needed said to him: you are here now, the branch is still yours, what were you climbing for? ' +
      'The ones who come back get a mark for it. Not for never falling. For the climb.',
    panels: [
      'WIDE — Timmy at the boundary between Glow and green, seated, unhurried, waiting rather than hunting.',
      'TWO-SHOT — a Sturdy surfaces, expecting judgement. Timmy offers a hand instead.',
      'FINAL WIDE — the canopy at dawn, filling back in one Sturdy at a time. Several branches still empty. That is honest.'
    ]
  }
];

/** Chapter list for the site; `art` reports whether panels are drawn yet. */
function chapters(artIndex) {
  const art = artIndex || {};
  return CHAPTERS.map((c) => ({
    n: c.n, id: c.id, title: c.title, hook: c.hook, body: c.body,
    panel_count: c.panels.length,
    art: !!art[c.id],
    status: art[c.id] ? 'illustrated' : 'written'
  }));
}

function chapter(id) { return CHAPTERS.find((c) => c.id === id) || null; }

module.exports = { CANON, CHAPTERS, chapters, chapter };
