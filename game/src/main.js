// Lanternfall entry point: input, turn orchestration and the Keeper's animated
// turn. All rules live in engine.js; this file only asks it questions and
// plays back the events it returns, with sound and floating damage numbers.

import { cardById } from './cards.js';
import {
  SKILL, aiChooseAttack, aiChoosePlay, attack, attackTargets, createGame,
  endTurn, legalTargets, mulberry32, playCard,
} from './engine.js';
import { renderEnd, renderHelp, renderTable, renderTitle } from './render.js';
import { sfx, toggleSound, unlockAudio } from './audio.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let difficulty = 'duel';
let state = null;
let screen = 'title'; // title | game | help
let ui = freshUi();

function freshUi() {
  return {
    phase: 'player', selected: null, attacker: null, targets: [], targetSide: null,
    hint: '', log: [], floaters: [], lunge: null, shake: null, sound: true,
  };
}

function draw() {
  if (screen === 'title') {
    app.innerHTML = renderTitle(difficulty);
    return;
  }
  app.innerHTML = renderTable(state, ui)
    + (screen === 'help' ? renderHelp() : '')
    + (state.winner ? renderEnd(state, ui) : '');
}

function say(line) {
  ui.log.push(line);
  if (ui.log.length > 8) ui.log.shift();
}

function floater(text, kind, x, y) {
  const f = { text, kind, x, y };
  ui.floaters.push(f);
  setTimeout(() => { ui.floaters = ui.floaters.filter((o) => o !== f); if (screen === 'game') draw(); }, 1200);
}

// Rough screen positions (percent) for damage numbers over lanes and heroes.
function spot(side, target) {
  if (target === 'hero') return side === 'keeper' ? [30, 15] : [30, 76];
  const x = [36, 50, 64][target];
  return [x, side === 'keeper' ? 34 : 58];
}

function playEvents(events, actor) {
  for (const e of events) {
    if (e.type === 'play') { sfx.play(); say(`${actor} plays ${e.name}.`); }
    else if (e.type === 'spell') { sfx.spell(); say(`${actor} casts ${e.name}.`); }
    else if (e.type === 'attack') { sfx.attack(); ui.lunge = `${e.side}-${e.lane}`; }
    else if (e.type === 'creature-damage') {
      const [x, y] = spot(e.side, e.lane);
      floater(`-${e.amount}`, 'damage', x, y);
      ui.shake = `${e.side}-${e.lane}`;
    } else if (e.type === 'hero-damage') {
      const [x, y] = spot(e.side, 'hero');
      floater(`-${e.amount}`, 'damage', x, y);
      ui.shake = `${e.side}-hero`;
      if (e.side === 'player') sfx.hurt();
      say(`${e.side === 'player' ? 'You take' : 'The Keeper takes'} ${e.amount} damage.`);
    } else if (e.type === 'death') {
      sfx.death();
      const [x, y] = spot(e.side, e.lane);
      floater('✦', 'info', x, y);
      say(`${e.name} falls.`);
    } else if (e.type === 'heal' && e.amount > 0) {
      sfx.heal();
      const [x, y] = spot(e.side, 'hero');
      floater(`+${e.amount}`, 'heal', x, y);
    } else if (e.type === 'ward-pop') {
      const [x, y] = spot(e.side, e.lane);
      floater('WARD!', 'info', x, y);
      say(`${e.name}'s ward shatters — no damage.`);
    } else if (e.type === 'buff') {
      const [x, y] = spot(e.side, e.lane);
      floater('+2/+2', 'heal', x, y);
    } else if (e.type === 'weaken') {
      const [x, y] = spot(e.side, e.lane);
      floater('-3 power', 'info', x, y);
    } else if (e.type === 'fatigue') {
      say(`Fatigue! ${e.side === 'player' ? 'Your' : "The Keeper's"} empty deck bites for ${e.amount}.`);
    } else if (e.type === 'burn') {
      say(`A full hand burns ${cardById(e.cardId).name}.`);
    }
  }
  setTimeout(() => { ui.lunge = null; ui.shake = null; }, 480);
}

function clearSelection() {
  ui.selected = null; ui.attacker = null; ui.targets = []; ui.targetSide = null;
}

function defaultHint() {
  const ready = [0, 1, 2].some((l) => state.board.player[l]?.ready && !state.board.player[l].attacked);
  ui.hint = ready
    ? 'Your move: play cards from your hand, click a READY creature to attack, then End turn.'
    : 'Your move: click a card in your hand, then a glowing lane or target.';
}

function newGame(seed = Math.floor(Math.random() * 1e9)) {
  state = createGame(seed, difficulty);
  ui = { ...freshUi(), sound: ui.sound };
  screen = 'game';
  say('The lanterns are lit. Wren moves first.');
  defaultHint();
  draw();
}

async function keeperTurn() {
  ui.phase = 'keeper';
  clearSelection();
  ui.hint = 'The Hollow Keeper stirs…';
  draw();
  const rng = mulberry32(state.seed + state.round * 7919);
  const skill = SKILL[difficulty];
  await sleep(750);

  // Play cards until the Keeper passes, then attack with everything ready,
  // then play once more in case a Rush creature or drawn card fits.
  for (let phase = 0; phase < 2 && !state.winner; phase++) {
    for (let guard = 0; guard < 8 && !state.winner; guard++) {
      const move = aiChoosePlay(state, 'keeper', skill, rng);
      if (!move) break;
      const { events } = playCard(state, 'keeper', move.handIndex, move.target);
      playEvents(events, 'The Keeper');
      draw();
      await sleep(720);
    }
    for (let guard = 0; guard < 6 && !state.winner; guard++) {
      const move = aiChooseAttack(state, 'keeper', skill, rng);
      if (!move) break;
      const { events } = attack(state, 'keeper', move.lane, move.target);
      playEvents(events, 'The Keeper');
      draw();
      await sleep(680);
    }
  }

  if (state.winner) return finish();
  playEvents(endTurn(state, 'keeper'), 'The Keeper');
  ui.phase = 'player';
  sfx.turn();
  say(`Round ${state.round} — your lanterns refill.`);
  defaultHint();
  draw();
}

function finish() {
  ui.phase = 'over';
  clearSelection();
  ui.hint = '';
  if (state.winner === 'player') sfx.win(); else sfx.lose();
  draw();
}

function afterPlayerAction(events) {
  playEvents(events, 'You');
  clearSelection();
  if (state.winner) { finish(); return; }
  defaultHint();
  draw();
}

// --- input -------------------------------------------------------------------

function selectHandCard(index) {
  if (ui.phase !== 'player' || state.winner) return;
  const card = cardById(state.player.hand[index]);
  if (!card) return;
  unlockAudio();
  if (card.cost > state.player.energy) {
    ui.hint = `${card.name} costs ${card.cost} lanterns — you have ${state.player.energy}.`;
    draw();
    return;
  }
  const targets = legalTargets(state, 'player', index);
  if (card.kind === 'spell' && card.target === 'none') {
    afterPlayerAction(playCard(state, 'player', index, 'cast').events);
    return;
  }
  if (!targets.length) {
    ui.hint = card.kind === 'creature'
      ? 'All three lanes are full — trade or wait for a lane to open.'
      : `${card.name} has no valid target right now.`;
    draw();
    return;
  }
  sfx.select();
  ui.selected = index;
  ui.attacker = null;
  ui.targets = targets;
  ui.targetSide = card.kind === 'creature' || card.target === 'friendly' ? 'player' : 'keeper';
  ui.hint = card.kind === 'creature'
    ? `Choose a lane for ${card.name}${card.element ? ` — its ${card.element} sigil lane grants +1 power` : ''}.`
    : `Choose a target for ${card.name}.`;
  draw();
}

function clickSlot(side, lane) {
  if (ui.phase !== 'player' || state.winner) return;
  unlockAudio();
  if (ui.selected !== null && ui.targetSide === side && ui.targets.includes(lane)) {
    afterPlayerAction(playCard(state, 'player', ui.selected, lane).events);
    return;
  }
  if (ui.attacker !== null && side === 'keeper' && ui.targets.includes(lane)) {
    afterPlayerAction(attack(state, 'player', ui.attacker, lane).events);
    return;
  }
  if (side === 'player') {
    const c = state.board.player[lane];
    if (c && c.ready && !c.attacked) {
      sfx.select();
      ui.attacker = lane;
      ui.selected = null;
      ui.targets = attackTargets(state, 'player', lane);
      ui.targetSide = 'keeper';
      const guards = ui.targets.every((t) => t !== 'hero')
        && [0, 1, 2].some((l) => state.board.keeper[l]?.ability === 'guard');
      ui.hint = guards
        ? `${c.name} must break the Guard first.`
        : `${c.name} attacks — pick a foe, or the Keeper's portrait for face damage.`;
      draw();
    } else if (c) {
      ui.hint = `${c.name} is resting — it can attack next turn${c.ability === 'rush' ? '' : ' (Rush creatures attack at once)'}.`;
      draw();
    }
  }
}

function clickHero(side) {
  if (ui.phase !== 'player' || state.winner || side !== 'keeper') return;
  unlockAudio();
  if (ui.selected !== null && ui.targets.includes('hero')) {
    afterPlayerAction(playCard(state, 'player', ui.selected, 'hero').events);
  } else if (ui.attacker !== null && ui.targets.includes('hero')) {
    afterPlayerAction(attack(state, 'player', ui.attacker, 'hero').events);
  }
}

app.addEventListener('click', (event) => {
  const el = event.target.closest('[data-hand],[data-lane],[data-hero],[data-difficulty],button');
  if (!el) return;
  if (el.dataset.difficulty) { difficulty = el.dataset.difficulty; sfx.select(); draw(); return; }
  switch (el.id) {
    case 'btn-start': unlockAudio(); sfx.turn(); newGame(); return;
    case 'btn-again': unlockAudio(); newGame(); return;
    case 'btn-title': screen = 'title'; draw(); return;
    case 'btn-restart': if (screen === 'game') newGame(); return;
    case 'btn-help': screen = 'help'; draw(); return;
    case 'btn-close-help': screen = 'game'; draw(); return;
    case 'btn-sound': ui.sound = toggleSound(); draw(); return;
    case 'btn-end':
      if (ui.phase === 'player' && !state.winner) {
        unlockAudio();
        clearSelection();
        playEvents(endTurn(state, 'player'), 'You');
        if (state.winner) finish(); else keeperTurn();
      }
      return;
    default: break;
  }
  if (el.dataset.hand !== undefined && screen === 'game') selectHandCard(Number(el.dataset.hand));
  else if (el.dataset.lane !== undefined) clickSlot(el.dataset.side, Number(el.dataset.lane));
  else if (el.dataset.hero) clickHero(el.dataset.hero);
});

document.addEventListener('keydown', (event) => {
  if (screen === 'title' && (event.key === 'Enter' || event.key === ' ')) {
    unlockAudio(); newGame(); return;
  }
  if (screen !== 'game' || !state || state.winner) return;
  if (event.key >= '1' && event.key <= '8') selectHandCard(Number(event.key) - 1);
  else if (['q', 'w', 'e'].includes(event.key.toLowerCase())) {
    const lane = 'qwe'.indexOf(event.key.toLowerCase());
    clickSlot(ui.targetSide || 'player', lane);
  } else if (event.key === 'Enter' && ui.phase === 'player') {
    document.getElementById('btn-end')?.click();
  } else if (event.key === 'Escape') {
    clearSelection(); defaultHint(); draw();
  }
});

// --- screenshot staging (?shot=title|battle|victory|defeat&seed=N) -----------
// Real game states, arranged deterministically so screenshots show a full
// table: both hands, creatures in lanes, a selected card and legal targets.

function stageBattle(seed) {
  difficulty = 'duel';
  state = createGame(seed, 'duel');
  ui = freshUi();
  screen = 'game';
  state.round = 5;
  state.sigils = ['tide', 'ember', 'thorn'];
  state.player.deck = state.player.deck.slice(0, 11);
  state.keeper.deck = state.keeper.deck.slice(0, 12);
  state.player.hp = 17; state.keeper.hp = 14;
  state.player.energy = 5; state.player.maxEnergy = 7;
  state.keeper.energy = 2; state.keeper.maxEnergy = 7;
  state.player.hand = ['pyre-herald', 'flare-lance', 'thorn-dancer', 'second-dawn', 'comet-hare'];
  state.keeper.hand = ['eclipse', 'moss-knight', 'wish-wisp', 'ashfox'];
  const place = (side, lane, id, ready, damage = 0) => {
    const card = cardById(id);
    state.board[side][lane] = {
      uid: state.uid++, cardId: id, name: card.name, element: card.element, cost: card.cost,
      power: card.power, health: card.health - damage, maxHealth: card.health,
      ability: card.ability, art: card.art, ready, attacked: false, wardUp: card.ability === 'ward',
    };
  };
  place('keeper', 0, 'reef-serpent', true, 1);
  place('keeper', 1, 'veil-warden', true);
  place('keeper', 2, 'ashfox', true, 1);
  place('player', 0, 'moss-knight', true, 2);
  place('player', 2, 'cindermoth', true);
  ui.selected = 0;
  ui.targets = [1];
  ui.targetSide = 'player';
  ui.hint = 'Choose a lane for Pyre Herald — its ember sigil lane grants +1 power.';
  ui.log = ['The Keeper plays Veil Warden.', 'You play Moss Knight.', 'Cindermoth singes the Keeper for 2.'];
  ui.floaters = [{ text: '-2', kind: 'damage', x: 30, y: 15 }];
  draw();
}

function stageEnd(seed, winner) {
  stageBattle(seed);
  state.winner = winner;
  state.player.hp = winner === 'player' ? 9 : 0;
  state.keeper.hp = winner === 'player' ? 0 : 6;
  ui.phase = 'over';
  ui.selected = null; ui.targets = []; ui.floaters = [];
  draw();
}

const shot = params.get('shot');
const seed = Number(params.get('seed') || 42);
if (shot === 'battle') stageBattle(seed);
else if (shot === 'victory') stageEnd(seed, 'player');
else if (shot === 'defeat') stageEnd(seed, 'keeper');
else draw();
