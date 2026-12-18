// Lanternfall rendering: DOM cards with hand-drawn inline SVG art. Every card
// shows its cost lantern, element shape, power and health as big numerals so
// the table stays readable even shrunk to a thumbnail.

import { ABILITY_TEXT, ELEMENTS, cardById } from './cards.js';
import { effectivePower, keeperIntent } from './engine.js';

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function elementIcon(element, size = 18) {
  const paths = {
    flame: 'M12 2 C15 7 19 9 19 14 a7 7 0 1 1 -14 0 C5 9 9 7 12 2 Z M12 22 a3.4 3.4 0 0 1 -3.4 -3.4 C8.6 16 11 14.6 12 12 c1 2.6 3.4 4 3.4 6.6 A3.4 3.4 0 0 1 12 22 Z',
    drop: 'M12 2 C15 8 19 11 19 15 a7 7 0 1 1 -14 0 C5 11 9 8 12 2 Z',
    leaf: 'M20 4 C10 4 4 10 4 20 C14 20 20 14 20 4 Z M4 20 C8 14 13 9 19 5',
    star: 'M12 2 L14.6 9.2 L22 9.6 L16.4 14.4 L18 21.6 L12 17.8 L6 21.6 L7.6 14.4 L2 9.6 L9.4 9.2 Z',
  };
  const glyph = ELEMENTS[element].glyph;
  const fill = glyph === 'leaf' ? 'none' : 'currentColor';
  return `<svg class="el-icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[glyph]}" fill="${fill}" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
}

// A little scene per card: layered hills, a moon, and a silhouette creature
// whose shape comes from the card's art key. Pure SVG, no image files.
function cardArt(card) {
  const el = ELEMENTS[card.element];
  const seed = [...card.id].reduce((a, ch) => a + ch.charCodeAt(0), 0);
  const moonX = 18 + (seed % 60);
  const shapes = {
    moth: '<ellipse cx="50" cy="46" rx="7" ry="16"/><ellipse cx="30" cy="38" rx="18" ry="10" transform="rotate(-28 30 38)"/><ellipse cx="70" cy="38" rx="18" ry="10" transform="rotate(28 70 38)"/>',
    fox: '<path d="M28 62 L38 30 L48 48 L58 30 L70 62 L78 78 L22 78 Z"/><path d="M70 62 Q92 58 88 38 Q80 52 66 54 Z"/>',
    golem: '<rect x="34" y="26" width="32" height="34" rx="6"/><rect x="22" y="34" width="12" height="30" rx="5"/><rect x="66" y="34" width="12" height="30" rx="5"/><rect x="38" y="60" width="10" height="18"/><rect x="53" y="60" width="10" height="18"/>',
    herald: '<path d="M50 18 L60 44 L74 78 L26 78 L40 44 Z"/><circle cx="50" cy="30" r="8"/><path d="M62 40 L84 26 L80 48 Z"/>',
    sprite: '<circle cx="50" cy="38" r="11"/><path d="M38 78 Q50 48 62 78 Z"/><ellipse cx="30" cy="44" rx="13" ry="6" transform="rotate(-24 30 44)"/><ellipse cx="70" cy="44" rx="13" ry="6" transform="rotate(24 70 44)"/>',
    serpent: '<path d="M18 72 Q38 40 56 62 Q72 80 84 44 L76 40 Q68 64 56 50 Q38 28 24 62 Z"/><circle cx="82" cy="40" r="7"/>',
    caller: '<path d="M50 22 L62 78 L38 78 Z"/><circle cx="50" cy="30" r="8"/><path d="M60 44 Q80 36 84 52 Q70 54 60 52 Z"/>',
    lantern: '<rect x="36" y="30" width="28" height="38" rx="8"/><path d="M42 30 Q50 16 58 30" fill="none" stroke-width="4"/><circle cx="50" cy="49" r="8" fill="#ffe9a8"/>',
    cub: '<circle cx="50" cy="50" r="20"/><circle cx="34" cy="34" r="8"/><circle cx="66" cy="34" r="8"/><path d="M30 78 Q50 62 70 78 Z"/>',
    knight: '<path d="M36 78 L36 40 Q36 24 50 20 Q64 24 64 40 L64 78 Z"/><rect x="44" y="36" width="12" height="4"/><path d="M50 20 Q58 8 70 12 Q60 18 56 26 Z"/>',
    dancer: '<path d="M50 20 Q66 40 56 56 Q74 62 78 78 L24 78 Q34 60 46 56 Q36 38 50 20 Z"/><circle cx="52" cy="26" r="7"/>',
    root: '<path d="M44 78 L47 44 Q30 36 26 20 Q42 24 48 34 L50 14 L54 34 Q62 22 76 20 Q70 38 55 44 L58 78 Z"/>',
    wisp: '<path d="M50 16 Q66 36 64 54 Q62 72 50 78 Q38 72 36 54 Q34 36 50 16 Z"/><circle cx="44" cy="50" r="3.4" fill="#fff"/><circle cx="56" cy="50" r="3.4" fill="#fff"/>',
    hare: '<ellipse cx="52" cy="60" rx="20" ry="14"/><circle cx="34" cy="48" r="10"/><path d="M30 40 Q22 16 30 12 Q38 22 36 40 Z"/><path d="M40 40 Q40 14 48 12 Q52 26 46 42 Z"/>',
    warden: '<path d="M34 78 L40 34 Q50 24 60 34 L66 78 Z"/><circle cx="50" cy="40" r="9"/><path d="M28 78 Q50 66 72 78 Z"/>',
    saint: '<circle cx="50" cy="34" r="11"/><path d="M34 78 Q38 50 50 46 Q62 50 66 78 Z"/><path d="M50 6 L54 20 L68 20 L57 28 L61 42 L50 33 L39 42 L43 28 L32 20 L46 20 Z" opacity=".85"/>',
    lance: '<path d="M26 78 L68 22 L78 14 L74 28 L40 78 Z"/><path d="M68 22 Q84 30 80 46 Q70 38 64 34 Z"/>',
    dawn: '<path d="M22 74 A28 28 0 0 1 78 74 Z"/><path d="M50 22 L54 36 L46 36 Z M24 34 L36 42 L30 48 Z M76 34 L64 42 L70 48 Z"/>',
    current: '<path d="M8 34 Q28 22 48 34 Q68 46 92 32 L92 44 Q68 58 48 46 Q28 34 8 46 Z"/><path d="M8 58 Q28 46 48 58 Q68 70 92 56 L92 68 Q68 82 48 70 Q28 58 8 70 Z"/>',
    growth: '<path d="M47 80 L49 48 Q30 44 24 24 Q44 28 50 42 Q54 24 74 18 Q72 42 53 48 L55 80 Z"/>',
    eclipse: '<circle cx="46" cy="44" r="24"/><circle cx="60" cy="38" r="20" fill="#fff7dd" opacity=".92"/>',
    wildfire: '<path d="M50 8 Q62 30 76 40 Q86 58 72 74 Q58 86 42 76 Q26 66 30 46 Q33 30 44 22 Q42 34 50 40 Q46 24 50 8 Z"/>',
  };
  const silhouette = shapes[card.art] || '<path d="M50 16 L78 78 L22 78 Z"/>';
  return `<svg class="card-art" viewBox="0 0 100 84" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="g-${card.id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${el.color}"/><stop offset="1" stop-color="${el.deep}"/>
    </linearGradient></defs>
    <rect width="100" height="84" fill="url(#g-${card.id})"/>
    <circle cx="${moonX}" cy="16" r="8" fill="#fff7dd" opacity=".9"/>
    <path d="M0 66 Q26 52 50 64 Q76 76 100 60 L100 84 L0 84 Z" fill="#10182e" opacity=".45"/>
    <g fill="#141c33">${silhouette}</g>
    <circle cx="50" cy="44" r="30" fill="#ffffff" opacity=".10"/>
  </svg>`;
}

export function cardFace(card, { selected = false, playable = true, index = -1, small = false } = {}) {
  const el = ELEMENTS[card.element];
  const stats = card.kind === 'creature'
    ? `<span class="stat power" title="Power">${card.power}</span><span class="stat health" title="Health">${card.health}</span>`
    : `<span class="spell-tag">SPELL</span>`;
  const body = card.kind === 'creature'
    ? (card.ability ? `<b>${esc(card.ability.toUpperCase())}</b> ${esc(ABILITY_TEXT[card.ability].split('—')[1].trim())}` : esc(card.flavour))
    : esc(card.text);
  return `<button type="button" class="card el-${card.element} ${selected ? 'selected' : ''} ${playable ? 'playable' : 'dim'} ${small ? 'small' : ''}"
      data-hand="${index}" style="--el:${el.color};--deep:${el.deep}" aria-label="${esc(card.name)}, cost ${card.cost}">
    <span class="card-top"><span class="cost">${card.cost}</span><span class="card-name">${esc(card.name)}</span>
      <span class="card-el" title="${el.name}">${elementIcon(card.element, 17)}</span></span>
    ${cardArt(card)}
    <span class="card-body">${body}</span>
    <span class="card-stats">${stats}</span>
  </button>`;
}

function boardCreature(state, side, lane, ui) {
  const c = state.board[side][lane];
  if (!c) {
    const targetable = ui.targets?.includes(lane) && ui.targetSide === side;
    return `<div class="slot empty ${targetable ? 'targetable' : ''}" data-lane="${lane}" data-side="${side}">
      <span class="slot-sigil" style="color:${ELEMENTS[state.sigils[lane]].color}">${elementIcon(state.sigils[lane], 30)}</span>
      <span class="slot-hint">${targetable ? 'Play here' : `${ELEMENTS[state.sigils[lane]].name} lane · +1`}</span></div>`;
  }
  const el = ELEMENTS[c.element];
  const power = effectivePower(state, side, lane);
  const boosted = power !== c.power;
  const isTarget = ui.targets?.includes(lane) && ui.targetSide === side;
  const isAttacker = ui.attacker === lane && side === 'player';
  const canAttack = side === 'player' && c.ready && !c.attacked && ui.phase === 'player';
  const hurt = c.health < c.maxHealth;
  return `<div class="slot filled el-${c.element} ${isTarget ? 'targetable' : ''} ${isAttacker ? 'attacker' : ''} ${canAttack ? 'can-attack' : ''} ${ui.lunge === `${side}-${lane}` ? 'lunge' : ''} ${ui.shake === `${side}-${lane}` ? 'shake' : ''}"
      data-lane="${lane}" data-side="${side}" style="--el:${el.color};--deep:${el.deep}" title="${esc(c.name)}${c.ability ? ' — ' + esc(ABILITY_TEXT[c.ability]) : ''}">
    ${cardArt(cardById(c.cardId))}
    <span class="board-name">${esc(c.name)}</span>
    <span class="board-el">${elementIcon(c.element, 15)}</span>
    ${c.wardUp ? '<span class="badge ward">WARD</span>' : ''}
    ${c.ability === 'guard' ? '<span class="badge guard">GUARD</span>' : ''}
    ${side === 'player' && !c.ready ? '<span class="badge sleep">RESTING</span>' : ''}
    ${canAttack ? '<span class="badge ready">READY</span>' : ''}
    <span class="stat power ${boosted ? 'boosted' : ''}">${power}</span>
    <span class="stat health ${hurt ? 'hurt' : ''}">${c.health}</span>
  </div>`;
}

function heroPanel(state, side, ui) {
  const s = state[side];
  const pct = Math.max(0, Math.min(100, (s.hp / s.maxHp) * 100));
  const lanterns = Array.from({ length: s.maxEnergy }, (_, i) =>
    `<span class="lantern ${i < s.energy ? 'lit' : ''}"></span>`).join('');
  const targetable = side === 'keeper' && ui.targets?.includes('hero');
  return `<div class="hero ${side} ${targetable ? 'targetable' : ''} ${ui.shake === `${side}-hero` ? 'shake' : ''}" data-hero="${side}">
    <div class="hero-portrait">${side === 'player'
      ? '<svg viewBox="0 0 48 48"><circle cx="24" cy="17" r="9" fill="#ffd9a0"/><path d="M8 44 Q12 28 24 28 Q36 28 40 44 Z" fill="#2e7d6b"/><rect x="34" y="26" width="9" height="13" rx="3" fill="#ffb84d"/><circle cx="38.5" cy="32.5" r="3" fill="#fff3c4"/></svg>'
      : '<svg viewBox="0 0 48 48"><path d="M24 4 Q38 10 38 26 Q38 40 24 44 Q10 40 10 26 Q10 10 24 4 Z" fill="#1b2340"/><circle cx="18" cy="22" r="3" fill="#b78cff"/><circle cx="30" cy="22" r="3" fill="#b78cff"/><path d="M16 34 Q24 30 32 34" stroke="#b78cff" fill="none" stroke-width="2.4"/></svg>'}
    </div>
    <div class="hero-info">
      <div class="hero-name">${esc(s.name)} <span class="hero-title">${esc(s.title)}</span></div>
      <div class="hp-bar"><span style="width:${pct}%"></span></div>
      <div class="hero-meta"><b class="hp-num">${s.hp}</b> life · deck ${s.deck.length} · hand ${s.hand.length}</div>
    </div>
    <div class="energy" title="Lantern energy">${lanterns}<span class="energy-num">${s.energy}/${s.maxEnergy}</span></div>
  </div>`;
}

function keeperHand(state) {
  return `<div class="keeper-hand" aria-label="Keeper hand">${state.keeper.hand.map((_, i) =>
    `<span class="card-back" style="--i:${i}"><span class="back-star">✦</span></span>`).join('')}</div>`;
}

export function renderTable(state, ui) {
  const hand = state.player.hand.map((id, i) => cardFace(cardById(id), {
    index: i,
    selected: ui.selected === i,
    playable: ui.phase === 'player' && cardById(id).cost <= state.player.energy,
  })).join('');
  const lanes = [0, 1, 2].map((lane) => `<div class="lane">
      ${boardCreature(state, 'keeper', lane, ui)}
      <div class="lane-vs"><span style="color:${ELEMENTS[state.sigils[lane]].color}">${elementIcon(state.sigils[lane], 16)}</span></div>
      ${boardCreature(state, 'player', lane, ui)}
    </div>`).join('');
  const floaters = (ui.floaters || []).map((f) =>
    `<span class="floater ${f.kind}" style="left:${f.x}%;top:${f.y}%">${esc(f.text)}</span>`).join('');

  return `
  <div class="table">
    <header class="topbar">
      <div class="brand">✦ LANTERNFALL</div>
      <div class="round">Round ${state.round} · ${ui.phase === 'player' ? 'Your turn' : ui.phase === 'keeper' ? 'Keeper is moving…' : ''}</div>
      <div class="top-actions">
        <button type="button" id="btn-help">How to play</button>
        <button type="button" id="btn-sound">${ui.sound ? '♪ Sound on' : '♪ Muted'}</button>
        <button type="button" id="btn-restart">Restart</button>
      </div>
    </header>
    <section class="keeper-zone">
      ${heroPanel(state, 'keeper', ui)}
      ${keeperHand(state)}
    </section>
    <div class="intent">${esc(keeperIntent(state))}</div>
    <main class="board">${lanes}</main>
    <section class="player-zone">
      ${heroPanel(state, 'player', ui)}
      <button type="button" id="btn-end" ${ui.phase === 'player' && !state.winner ? '' : 'disabled'}>End turn ⏎</button>
    </section>
    <section class="hand" aria-label="Your hand">${hand || '<p class="empty-hand">No cards in hand — end your turn to draw.</p>'}</section>
    <div class="hint">${esc(ui.hint || '')}</div>
    <div class="floaters">${floaters}</div>
    <div class="log">${(ui.log || []).slice(-3).map((line) => `<div>${esc(line)}</div>`).join('')}</div>
  </div>`;
}

export function renderTitle(difficulty) {
  const sample = ['pyre-herald', 'abyssal-lantern', 'elderroot', 'nova-saint']
    .map((id, i) => `<div class="fan-card" style="--r:${(i - 1.5) * 9}deg;--x:${(i - 1.5) * 118}px">${cardFace(cardById(id), { playable: true })}</div>`).join('');
  return `<div class="overlay title-screen">
    <div class="title-inner">
      <div class="title-stars">✦ ✦ ✦</div>
      <h1>LANTERNFALL</h1>
      <p class="tagline">A duel of lanterns against the Hollow Keeper.<br>
      Ember burns Thorn · Thorn drinks Tide · Tide quenches Ember · Star breaks the cycle.</p>
      <div class="fan">${sample}</div>
      <div class="difficulty" role="group" aria-label="Difficulty">
        ${['story', 'duel', 'nightmare'].map((d) =>
          `<button type="button" data-difficulty="${d}" class="${difficulty === d ? 'chosen' : ''}">${d === 'story' ? 'Story · 20 life' : d === 'duel' ? 'Duel · 24 life' : 'Nightmare · 28 life'}</button>`).join('')}
      </div>
      <button type="button" id="btn-start" class="big-button">Light the lanterns — play</button>
      <p class="controls">Mouse: click a card, then a glowing lane or target. Click a READY creature, then its victim.<br>
      Keys: 1–8 pick a card · Q/W/E lanes · Enter end turn · Esc cancel. Matching a lane sigil grants +1 power.</p>
    </div>
  </div>`;
}

export function renderEnd(state, ui) {
  const won = state.winner === 'player';
  const particles = Array.from({ length: 42 }, (_, i) =>
    `<span class="particle" style="--x:${(i * 37) % 100}%;--d:${(i % 9) * 0.22}s;--h:${(i * 47) % 360}"></span>`).join('');
  return `<div class="overlay end-screen ${won ? 'victory' : 'defeat'}">
    ${won ? `<div class="particles">${particles}</div>` : ''}
    <div class="end-inner">
      <div class="end-glyph">${won ? '✦' : '☾'}</div>
      <h1>${won ? 'VICTORY' : 'THE LANTERNS FALL'}</h1>
      <p>${won
        ? 'The Hollow Keeper bows, and dawn remembers your name. Every lantern on the table burns a little brighter.'
        : 'Darkness takes the table — this time. The Keeper is already shuffling for a rematch.'}</p>
      <div class="end-stats">
        <span>Rounds <b>${state.round}</b></span>
        <span>Your life <b>${Math.max(0, state.player.hp)}</b></span>
        <span>Keeper life <b>${Math.max(0, state.keeper.hp)}</b></span>
        <span>Cards left <b>${state.player.deck.length + state.player.hand.length}</b></span>
      </div>
      <button type="button" id="btn-again" class="big-button">${won ? 'Play again' : 'Rematch — relight'}</button>
      <button type="button" id="btn-title" class="ghost-button">Back to title</button>
    </div>
  </div>`;
}

export function renderHelp() {
  return `<div class="overlay help-screen"><div class="help-inner">
    <h2>How to play Lanternfall</h2>
    <ul>
      <li><b>Goal:</b> reduce the Hollow Keeper to 0 life before your own lantern goes out (24 life each).</li>
      <li><b>Energy:</b> lanterns refill each turn and grow by 1 (3 → 8). Cards cost lanterns, shown top-left.</li>
      <li><b>Lanes:</b> three lanes, one creature each. A creature on its matching element sigil gains <b>+1 power</b>.</li>
      <li><b>Elements:</b> Ember beats Thorn, Thorn beats Tide, Tide beats Ember — winning element deals <b>+2 damage</b>. Star is neutral but tricky.</li>
      <li><b>Combat:</b> creatures rest the turn they arrive (unless Rush), then click a READY creature and its target. Defenders strike back. Guard must be attacked first.</li>
      <li><b>Read the Keeper:</b> its intent line telegraphs lethal, face damage and heavy turns — counter with Guard, healing, removal or a race.</li>
      <li><b>Deck:</b> 24 cards, draw 1 a turn, hand limit 8. Empty deck? Fatigue bites harder every draw.</li>
    </ul>
    <button type="button" id="btn-close-help" class="big-button">Back to the duel</button>
  </div></div>`;
}
