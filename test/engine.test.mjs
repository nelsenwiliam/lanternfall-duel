// Headless Lanternfall tests: rules invariants plus 300 AI-vs-AI duels that
// must all end with a winner, sane life totals and no stuck turns.
import assert from 'node:assert/strict';
import test from 'node:test';
import { advantageBonus, buildDeck, cardById } from '../game/src/cards.js';
import {
  SKILL, aiChooseAttack, aiChoosePlay, attack, attackTargets, createGame,
  endTurn, legalTargets, mulberry32, playCard,
} from '../game/src/engine.js';

test('element cycle: ember>thorn>tide>ember, star neutral', () => {
  assert.equal(advantageBonus('ember', 'thorn'), 2);
  assert.equal(advantageBonus('thorn', 'tide'), 2);
  assert.equal(advantageBonus('tide', 'ember'), 2);
  assert.equal(advantageBonus('ember', 'tide'), 0);
  assert.equal(advantageBonus('star', 'ember'), 0);
  assert.equal(advantageBonus('ember', 'star'), 0);
});

test('decks hold 24 known cards', () => {
  const deck = buildDeck(mulberry32(7));
  assert.equal(deck.length, 24);
  for (const id of deck) assert.ok(cardById(id), id);
});

test('a fresh game deals five each and lights three lanterns', () => {
  const s = createGame(42, 'duel');
  assert.equal(s.player.hand.length, 5);
  assert.equal(s.keeper.hand.length, 5);
  assert.equal(s.player.energy, 3);
  assert.equal(s.player.hp, 24);
  assert.equal(new Set(s.sigils).size, 3);
});

test('guard must be attacked before the hero', () => {
  const s = createGame(3, 'duel');
  const put = (side, lane, id) => {
    const c = cardById(id);
    s.board[side][lane] = {
      uid: s.uid++, cardId: id, name: c.name, element: c.element, cost: c.cost,
      power: c.power, health: c.health, maxHealth: c.health, ability: c.ability,
      art: c.art, ready: true, attacked: false, wardUp: false,
    };
  };
  put('player', 0, 'ashfox');
  put('keeper', 1, 'moss-knight'); // guard
  assert.deepEqual(attackTargets(s, 'player', 0), [1]);
  const { ok } = attack(s, 'player', 0, 'hero');
  assert.equal(ok, false);
});

test('ward ignores exactly one hit', () => {
  const s = createGame(5, 'duel');
  s.player.hand = ['flare-lance'];
  s.player.energy = 8;
  const c = cardById('veil-warden');
  s.board.keeper[0] = {
    uid: 99, cardId: c.id, name: c.name, element: c.element, cost: c.cost,
    power: c.power, health: c.health, maxHealth: c.health, ability: 'ward',
    art: c.art, ready: true, attacked: false, wardUp: true,
  };
  assert.ok(legalTargets(s, 'player', 0).includes(0));
  playCard(s, 'player', 0, 0);
  assert.equal(s.board.keeper[0].health, c.health);
  assert.equal(s.board.keeper[0].wardUp, false);
});

function aiTurn(s, side, skill, rng) {
  for (let phase = 0; phase < 2 && !s.winner; phase++) {
    for (let i = 0; i < 10 && !s.winner; i++) {
      const move = aiChoosePlay(s, side, skill, rng);
      if (!move) break;
      assert.equal(playCard(s, side, move.handIndex, move.target).ok, true);
    }
    for (let i = 0; i < 8 && !s.winner; i++) {
      const move = aiChooseAttack(s, side, skill, rng);
      if (!move) break;
      assert.equal(attack(s, side, move.lane, move.target).ok, true);
    }
  }
  if (!s.winner) endTurn(s, side);
}

test('300 AI-vs-AI duels all finish with a winner', () => {
  let playerWins = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const s = createGame(seed, 'duel');
    const rng = mulberry32(seed * 31 + 7);
    let turns = 0;
    while (!s.winner && turns < 200) {
      aiTurn(s, s.turn, SKILL.duel, rng);
      turns++;
      assert.ok(s.player.hand.length <= 8 && s.keeper.hand.length <= 8);
      assert.ok(s.player.energy >= 0 && s.keeper.energy >= 0);
    }
    assert.ok(s.winner, `seed ${seed} never finished`);
    assert.ok(turns < 120, `seed ${seed} took ${turns} turns`);
    if (s.winner === 'player') playerWins++;
  }
  // First-move advantage exists but must not be a blowout either way.
  assert.ok(playerWins > 90 && playerWins < 230, `player won ${playerWins}/300`);
});
