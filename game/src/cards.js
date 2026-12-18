// Lanternfall card library: four elements, one advantage cycle, eighteen original cards.
// Ember burns Thorn, Thorn drinks Tide, Tide quenches Ember. Star stands outside the cycle
// and trades raw power for wards, card draw and second chances.

export const ELEMENTS = {
  ember: { name: 'Ember', color: '#ff7a3c', deep: '#8a2c10', beats: 'thorn', glyph: 'flame' },
  tide: { name: 'Tide', color: '#3fb6d9', deep: '#14506e', beats: 'ember', glyph: 'drop' },
  thorn: { name: 'Thorn', color: '#7ecb54', deep: '#2c5a1e', beats: 'tide', glyph: 'leaf' },
  star: { name: 'Star', color: '#b78cff', deep: '#4b2a7a', beats: null, glyph: 'star' },
};

export const ABILITY_TEXT = {
  rush: 'Rush — attacks the turn it arrives.',
  guard: 'Guard — enemies must attack this first.',
  ward: 'Ward — ignores the first damage it takes.',
  thorns: 'Thorns 1 — attackers take 1 back.',
  mend: 'Kindle — on arrival, restore 3 life.',
  spark: 'Spark — on arrival, deal 2 to the weakest foe.',
  draw: 'Omen — on arrival, draw a card.',
  surge: 'Surge — gains +1 power each dawn.',
};

const C = (id, name, element, cost, power, health, ability, flavour, art) =>
  ({ id, name, element, cost, power, health, ability, flavour, art, kind: 'creature' });
const S = (id, name, element, cost, effect, amount, target, text, flavour, art) =>
  ({ id, name, element, cost, effect, amount, target, text, flavour, art, kind: 'spell' });

export const CARD_LIBRARY = [
  C('cindermoth', 'Cindermoth', 'ember', 1, 2, 1, 'rush', 'It mistakes every lantern for the sun.', 'moth'),
  C('ashfox', 'Ashfox', 'ember', 2, 3, 2, null, 'Nine tails, all of them smouldering.', 'fox'),
  C('kiln-golem', 'Kiln Golem', 'ember', 4, 4, 6, 'thorns', 'Fired once. Still angry about it.', 'golem'),
  C('pyre-herald', 'Pyre Herald', 'ember', 5, 6, 5, 'spark', 'Announces the fire by starting one.', 'herald'),
  C('brine-sprite', 'Brine Sprite', 'tide', 1, 1, 3, 'mend', 'Carries the sea in a thimble.', 'sprite'),
  C('reef-serpent', 'Reef Serpent', 'tide', 3, 3, 5, 'guard', 'The reef learned to bite back.', 'serpent'),
  C('tidecaller', 'Tidecaller', 'tide', 4, 4, 4, 'draw', 'Every wave is an answer.', 'caller'),
  C('abyssal-lantern', 'Abyssal Lantern', 'tide', 6, 6, 8, 'guard', 'Its light is the last thing ships see.', 'lantern'),
  C('briar-cub', 'Briar Cub', 'thorn', 1, 2, 2, 'thorns', 'Hugs are not advised.', 'cub'),
  C('moss-knight', 'Moss Knight', 'thorn', 3, 2, 6, 'guard', 'Sworn to a very slow king.', 'knight'),
  C('thorn-dancer', 'Thorn Dancer', 'thorn', 3, 4, 3, 'rush', 'The hedge applauds with both hands.', 'dancer'),
  C('elderroot', 'Elderroot', 'thorn', 6, 5, 9, 'surge', 'Older than the court. Growing older.', 'root'),
  C('wish-wisp', 'Wish Wisp', 'star', 1, 1, 2, 'draw', 'Make a wish. It is listening.', 'wisp'),
  C('comet-hare', 'Comet Hare', 'star', 2, 3, 2, 'rush', 'Late for nothing, ever.', 'hare'),
  C('veil-warden', 'Veil Warden', 'star', 4, 3, 6, 'ward', 'Stands where the night is thinnest.', 'warden'),
  C('nova-saint', 'Nova Saint', 'star', 7, 8, 7, 'ward', 'Canonised by explosion.', 'saint'),
  S('flare-lance', 'Flare Lance', 'ember', 2, 'blast', 3, 'enemy-any', 'Deal 3 damage to any foe.', 'Point. Ignite. Apologise later.', 'lance'),
  S('second-dawn', 'Second Dawn', 'star', 3, 'mend', 6, 'none', 'Restore 6 life.', 'The night negotiates.', 'dawn'),
  S('deep-current', 'Deep Current', 'tide', 2, 'draw', 2, 'none', 'Draw 2 cards.', 'What the river keeps, it returns.', 'current'),
  S('overgrowth', 'Overgrowth', 'thorn', 2, 'buff', 2, 'friendly', 'Give a friend +2 power and +2 health.', 'Spring, weaponised.', 'growth'),
  S('eclipse', 'Eclipse', 'star', 3, 'weaken', 3, 'enemy-creature', 'A foe loses 3 power (min 0).', 'Even lanterns blink.', 'eclipse'),
  S('wildfire', 'Wildfire', 'ember', 4, 'blast', 5, 'enemy-any', 'Deal 5 damage to any foe.', 'Subtlety was never an option.', 'wildfire'),
];

// A 24-card deck: cheap openers twice, finishers once, every element represented.
const DECK_RECIPE = [
  'cindermoth', 'cindermoth', 'ashfox', 'ashfox', 'kiln-golem', 'pyre-herald',
  'brine-sprite', 'brine-sprite', 'reef-serpent', 'reef-serpent', 'tidecaller', 'abyssal-lantern',
  'briar-cub', 'briar-cub', 'moss-knight', 'thorn-dancer', 'thorn-dancer', 'elderroot',
  'wish-wisp', 'comet-hare', 'veil-warden', 'nova-saint',
  'flare-lance', 'deep-current',
];
const SPELL_SWAPS = ['second-dawn', 'overgrowth', 'eclipse', 'wildfire'];

export const cardById = (id) => CARD_LIBRARY.find((c) => c.id === id);

export function buildDeck(rng) {
  const ids = [...DECK_RECIPE];
  // Swap two random slots for two of the four extra spells, so no two decks match.
  const swaps = [...SPELL_SWAPS].sort(() => rng() - 0.5).slice(0, 2);
  for (const spell of swaps) ids[Math.floor(rng() * ids.length)] = spell;
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

export function advantageBonus(attackerElement, defenderElement) {
  return ELEMENTS[attackerElement]?.beats === defenderElement ? 2 : 0;
}
