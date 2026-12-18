// Lanternfall rules engine: pure state transitions, no DOM. The UI and the
// headless tests both drive the game through these functions, and every
// mutation returns the events it caused so the UI can animate them.

import { ELEMENTS, advantageBonus, buildDeck, cardById } from './cards.js';

export const LANES = 3;
export const HAND_LIMIT = 8;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const other = (side) => (side === 'player' ? 'keeper' : 'player');

function makeSide(name, title, hp) {
  return { name, title, hp, maxHp: hp, energy: 0, maxEnergy: 0, deck: [], hand: [], fatigue: 0 };
}

export function createGame(seed = 1, difficulty = 'duel') {
  const rng = mulberry32(seed);
  const keeperHp = difficulty === 'story' ? 20 : difficulty === 'nightmare' ? 28 : 24;
  const sigils = ['ember', 'tide', 'thorn'].sort(() => rng() - 0.5);
  const state = {
    seed, difficulty, round: 1, turn: 'player', winner: null, uid: 1,
    sigils,
    player: makeSide('Wren', 'Lantern Keeper', 24),
    keeper: makeSide('The Hollow Keeper', 'Keeper of the Last Dark', keeperHp),
    log: [],
  };
  state.player.deck = buildDeck(rng);
  state.keeper.deck = buildDeck(rng);
  state.board = { player: [null, null, null], keeper: [null, null, null] };
  for (let i = 0; i < 5; i++) { drawCard(state, 'player'); drawCard(state, 'keeper'); }
  if (difficulty === 'nightmare') drawCard(state, 'keeper');
  startTurn(state, 'player');
  return state;
}

export function drawCard(state, side) {
  const s = state[side];
  if (s.deck.length === 0) {
    s.fatigue += 1;
    damageHero(state, side, s.fatigue, 'fatigue');
    return { type: 'fatigue', side, amount: s.fatigue };
  }
  const id = s.deck.pop();
  if (s.hand.length >= HAND_LIMIT) return { type: 'burn', side, cardId: id };
  s.hand.push(id);
  return { type: 'draw', side };
}

export function startTurn(state, side) {
  const s = state[side];
  state.turn = side;
  s.maxEnergy = Math.min(3 + state.round - 1, 8);
  s.energy = s.maxEnergy;
  for (const c of state.board[side]) {
    if (!c) continue;
    c.ready = true;
    c.attacked = false;
    if (c.ability === 'surge') c.power += 1;
  }
  return [{ type: 'turn', side, round: state.round }];
}

export function effectivePower(state, side, lane) {
  const c = state.board[side][lane];
  if (!c) return 0;
  return c.power + (state.sigils[lane] === c.element ? 1 : 0);
}

function damageHero(state, side, amount, cause) {
  state[side].hp -= amount;
  if (state[side].hp <= 0 && !state.winner) state.winner = other(side);
  return { type: 'hero-damage', side, amount, cause };
}

function damageCreature(state, side, lane, amount, events, cause = 'combat') {
  const c = state.board[side][lane];
  if (!c || amount <= 0) return;
  if (c.wardUp) {
    c.wardUp = false;
    events.push({ type: 'ward-pop', side, lane, name: c.name });
    return;
  }
  c.health -= amount;
  events.push({ type: 'creature-damage', side, lane, amount, name: c.name, cause });
  if (c.health <= 0) {
    state.board[side][lane] = null;
    events.push({ type: 'death', side, lane, name: c.name, element: c.element });
  }
}

export function canAfford(state, side, handIndex) {
  const card = cardById(state[side].hand[handIndex]);
  return card && card.cost <= state[side].energy;
}

// Where may this hand card go? Creatures need an empty lane; targeted spells
// name their targets; instant spells need none. Returns a list of targets:
// lane numbers for creatures/buffs, 'hero' or lane for blasts, 'cast' instant.
export function legalTargets(state, side, handIndex) {
  const card = cardById(state[side].hand[handIndex]);
  if (!card || !canAfford(state, side, handIndex) || state.winner) return [];
  const foe = other(side);
  if (card.kind === 'creature') {
    return [0, 1, 2].filter((lane) => !state.board[side][lane]);
  }
  if (card.target === 'none') return ['cast'];
  if (card.target === 'friendly') return [0, 1, 2].filter((lane) => state.board[side][lane]);
  if (card.target === 'enemy-creature') return [0, 1, 2].filter((lane) => state.board[foe][lane]);
  if (card.target === 'enemy-any') {
    return ['hero', ...[0, 1, 2].filter((lane) => state.board[foe][lane])];
  }
  return [];
}

export function playCard(state, side, handIndex, target) {
  const events = [];
  const card = cardById(state[side].hand[handIndex]);
  if (!card || !legalTargets(state, side, handIndex).includes(target)) {
    return { ok: false, events };
  }
  state[side].hand.splice(handIndex, 1);
  state[side].energy -= card.cost;
  const foe = other(side);

  if (card.kind === 'creature') {
    const creature = {
      uid: state.uid++, cardId: card.id, name: card.name, element: card.element,
      cost: card.cost, power: card.power, health: card.health, maxHealth: card.health,
      ability: card.ability, art: card.art,
      ready: card.ability === 'rush', attacked: false, wardUp: card.ability === 'ward',
    };
    state.board[side][target] = creature;
    events.push({ type: 'play', side, lane: target, name: card.name, element: card.element });
    if (card.ability === 'mend') {
      const healed = Math.min(3, state[side].maxHp - state[side].hp);
      state[side].hp += healed;
      events.push({ type: 'heal', side, amount: healed });
    } else if (card.ability === 'draw') {
      events.push(drawCard(state, side));
    } else if (card.ability === 'spark') {
      const lanes = [0, 1, 2].filter((l) => state.board[foe][l]);
      if (lanes.length) {
        const lane = lanes.sort((a, b) => state.board[foe][a].health - state.board[foe][b].health)[0];
        damageCreature(state, foe, lane, 2 + advantageBonus(card.element, state.board[foe][lane].element), events, 'spark');
      } else {
        events.push(damageHero(state, foe, 2, 'spark'));
      }
    }
    return { ok: true, events };
  }

  events.push({ type: 'spell', side, name: card.name, element: card.element, target });
  if (card.effect === 'blast') {
    if (target === 'hero') events.push(damageHero(state, foe, card.amount, 'spell'));
    else {
      const bonus = advantageBonus(card.element, state.board[foe][target].element);
      damageCreature(state, foe, target, card.amount + bonus, events, 'spell');
    }
  } else if (card.effect === 'mend') {
    const healed = Math.min(card.amount, state[side].maxHp - state[side].hp);
    state[side].hp += healed;
    events.push({ type: 'heal', side, amount: healed });
  } else if (card.effect === 'draw') {
    for (let i = 0; i < card.amount; i++) events.push(drawCard(state, side));
  } else if (card.effect === 'buff') {
    const c = state.board[side][target];
    c.power += card.amount; c.health += card.amount; c.maxHealth += card.amount;
    events.push({ type: 'buff', side, lane: target, amount: card.amount });
  } else if (card.effect === 'weaken') {
    const c = state.board[foe][target];
    c.power = Math.max(0, c.power - card.amount);
    events.push({ type: 'weaken', side: foe, lane: target, amount: card.amount });
  }
  return { ok: true, events };
}

export function attackTargets(state, side, lane) {
  const c = state.board[side][lane];
  if (!c || !c.ready || c.attacked || state.winner) return [];
  const foe = other(side);
  const guards = [0, 1, 2].filter((l) => state.board[foe][l]?.ability === 'guard');
  if (guards.length) return guards;
  return ['hero', ...[0, 1, 2].filter((l) => state.board[foe][l])];
}

export function attack(state, side, lane, target) {
  const events = [];
  if (!attackTargets(state, side, lane).includes(target)) return { ok: false, events };
  const foe = other(side);
  const attacker = state.board[side][lane];
  attacker.attacked = true;
  const power = effectivePower(state, side, lane);
  events.push({ type: 'attack', side, lane, target, name: attacker.name });

  if (target === 'hero') {
    events.push(damageHero(state, foe, power, 'attack'));
    return { ok: true, events };
  }
  const defender = state.board[foe][target];
  const dealt = power + advantageBonus(attacker.element, defender.element);
  const taken = effectivePower(state, foe, target) + advantageBonus(defender.element, attacker.element);
  const thorns = defender.ability === 'thorns' ? 1 : 0;
  damageCreature(state, foe, target, dealt, events);
  // The defender strikes back even as it falls; thorns add their sting.
  damageCreature(state, side, lane, taken + thorns, events);
  return { ok: true, events };
}

export function endTurn(state, side) {
  if (side === 'keeper') state.round += 1;
  const next = other(side);
  const events = startTurn(state, next);
  events.push(drawCard(state, next));
  return events;
}

// --- The Hollow Keeper's mind -------------------------------------------------
// It scores every legal play and attack, then takes the best. Difficulty is
// noise: on Story it often picks a merely decent move, on Nightmare almost
// never. Its intent line (below) is computed from the same scores, so what
// the player reads is what it will actually try to do.

function creatureValue(state, side, lane) {
  const c = state.board[side][lane];
  if (!c) return 0;
  let v = effectivePower(state, side, lane) * 1.4 + c.health + c.cost;
  if (c.ability === 'guard') v += 2;
  if (c.wardUp) v += 2;
  if (c.ready && !c.attacked) v += 1.5;
  return v;
}

export function boardScore(state, side) {
  const foe = other(side);
  let score = (state[side].hp - state[foe].hp) * 1.6;
  for (let lane = 0; lane < LANES; lane++) {
    score += creatureValue(state, side, lane) - creatureValue(state, foe, lane);
  }
  score += state[side].hand.length * 0.7 - state[foe].hand.length * 0.7;
  return score;
}

function clone(state) {
  return JSON.parse(JSON.stringify(state));
}

function pickBest(scored, skill, rng) {
  if (!scored.length) return null;
  const noise = (1 - skill) * 7;
  return scored
    .map((s) => ({ ...s, jittered: s.score + (rng() - 0.5) * noise }))
    .sort((a, b) => b.jittered - a.jittered)[0];
}

export function aiChoosePlay(state, side, skill, rng) {
  const options = [];
  state[side].hand.forEach((id, handIndex) => {
    for (const target of legalTargets(state, side, handIndex)) {
      const sim = clone(state);
      const before = boardScore(sim, side);
      playCard(sim, side, handIndex, target);
      let score = boardScore(sim, side) - before;
      const card = cardById(id);
      // Prefer spending energy and developing the board early.
      score += card.cost * 0.35;
      if (card.kind === 'creature' && state.sigils[target] === card.element) score += 1.2;
      if (sim.winner === side) score += 100;
      if (card.effect === 'mend' && state[side].hp > state[side].maxHp - 4) score -= 6;
      options.push({ handIndex, target, score, name: card.name });
    }
  });
  const best = pickBest(options, skill, rng);
  return best && best.score > -1 ? best : null;
}

export function aiChooseAttack(state, side, skill, rng) {
  const options = [];
  for (let lane = 0; lane < LANES; lane++) {
    for (const target of attackTargets(state, side, lane)) {
      const sim = clone(state);
      const before = boardScore(sim, side);
      attack(sim, side, lane, target);
      let score = boardScore(sim, side) - before;
      if (target === 'hero') score += effectivePower(state, side, lane) * 0.55;
      if (sim.winner === side) score += 100;
      options.push({ lane, target, score });
    }
  }
  const best = pickBest(options, skill, rng);
  return best && best.score > -2.5 ? best : null;
}

export const SKILL = { story: 0.45, duel: 0.8, nightmare: 0.97 };

// A readable telegraph: what the Keeper is threatening right now.
export function keeperIntent(state) {
  if (state.winner) return '';
  const ready = [0, 1, 2].filter((l) => state.board.keeper[l]?.ready && !state.board.keeper[l].attacked);
  const faceDamage = ready.reduce((sum, l) => sum + effectivePower(state, 'keeper', l), 0);
  const guards = [0, 1, 2].some((l) => state.board.player[l]?.ability === 'guard');
  if (faceDamage >= state.player.hp && !guards) return 'Intent: lethal — it will strike you down next turn unless you guard or heal.';
  if (guards && ready.length) return 'Intent: your Guard draws its attacks. It will chew through the wall first.';
  if (faceDamage >= 7) return `Intent: ${faceDamage} damage aimed at your lantern. Trade, guard, or race it.`;
  if (state.keeper.energy >= 5) return 'Intent: gathering dark — a heavy card is coming. Hold removal if you can.';
  if (ready.length) return 'Intent: probing your lanes for a favourable trade.';
  return 'Intent: watching. Build your board while it waits.';
}

export { ELEMENTS };
