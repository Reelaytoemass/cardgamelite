import './style.css';
import { isSupabaseConfigured, supabase } from './lib/supabase.js';

const icon = (name, size = 20) => {
  const paths = {
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowUp: '<path d="M12 19V5m-7 7 7-7 7 7"/>',
    board: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.01M16 8h.01M8 16h.01M16 16h.01M12 12h.01"/>',
    cards: '<path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M9 8h6M9 12h6M9 16h2"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
    logout: '<path d="M10 17l5-5-5-5m5 5H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    play: '<path d="m8 5 12 7-12 7z"/>',
    sparkle: '<path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    x: '<path d="m18 6-12 12M6 6l12 12"/>',
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? ''}</svg>`;
};

const games = [
  { id: 'tycoon', title: 'Property Tycoon', category: 'Board game', players: '1–4 players', time: '20 min', icon: '🏡', color: 'peach', description: 'Roll the dice, buy up the neighborhood, and make every turn count.', status: 'Play now' },
  { id: 'yahtzee', title: 'Yahtzee', category: 'Dice game', players: '1–6 players', time: '15 min', icon: '🎲', color: 'blue', description: 'Pick your dice, chase the perfect roll, and fill out your scorecard.', status: 'Play now' },
  { id: 'checkers', title: 'Checkers', category: 'Strategy', players: '2 players', time: '15 min', icon: '🔴', color: 'lavender', description: 'A friendly classic of clever moves and king-making.', status: 'Coming soon' },
  { id: 'chess', title: 'Chess', category: 'Strategy', players: '2 players', time: '30 min', icon: '♟️', color: 'mint', description: 'Bring your best opening and see where the board takes you.', status: 'Coming soon' },
  { id: 'blackjack', title: 'Blackjack', category: 'Casino', players: '1 player', time: '5 min', icon: '🂡', color: 'green', description: 'Beat the dealer in a just-for-fun game with virtual chips.', status: 'Sign in to play', gated: true },
  { id: 'poker', title: 'Poker Night', category: 'Casino', players: '2–8 players', time: '20 min', icon: '🃏', color: 'purple', description: 'Read the table, build a hand, and enjoy a friendly round.', status: 'Coming soon', gated: true },
  { id: 'roulette', title: 'Roulette', category: 'Casino', players: '1 player', time: '5 min', icon: '🎡', color: 'rose', description: 'Pick a number and watch the wheel spin. Virtual chips only.', status: 'Coming soon', gated: true },
  { id: 'solitaire', title: 'Solitaire', category: 'Card game', players: '1 player', time: '10 min', icon: '🂱', color: 'yellow', description: 'A little solo card break, whenever you need one.', status: 'Coming soon' },
];

const state = {
  page: 'home',
  user: null,
  authBusy: false,
  notice: '',
  filter: 'All games',
  game: null,
  tycoon: null,
  yahtzee: null,
  blackjack: { balance: 1000, bet: 50, player: [], dealer: [], active: false, message: 'Place your bet and deal a hand.', roundOver: true },
};

const app = document.querySelector('#app');

function render() {
  app.innerHTML = `
    <header class="topbar">
      <a class="brand" href="#" data-page="home" aria-label="Tabletop Club home"><span class="brand-mark">t<span>c</span></span><span>tabletop<span class="brand-light">club</span></span></a>
      <nav class="main-nav" aria-label="Main navigation">
        <button class="nav-link ${state.page === 'home' || state.page === 'library' ? 'active' : ''}" data-page="home">Discover</button>
        <button class="nav-link ${state.page === 'boards' ? 'active' : ''}" data-page="boards">Board games</button>
        <button class="nav-link ${state.page === 'casino' ? 'active' : ''}" data-page="casino">Casino <span class="nav-lock">${icon('lock', 13)}</span></button>
      </nav>
      <div class="topbar-right">
        ${state.user
          ? `<span class="user-pill">${icon('check', 15)} ${escapeHtml(state.user.email?.split('@')[0] ?? 'Player')}</span><button class="button button-outline button-small" data-action="signout">Sign out</button>`
          : `<button class="button button-outline button-small" data-page="casino">Sign in</button>`}
        <button class="menu-toggle" data-action="menu" aria-label="Open menu">☰</button>
      </div>
    </header>
    <main>${renderPage()}</main>
    <footer class="footer"><a class="brand brand-small" href="#" data-page="home"><span class="brand-mark">t<span>c</span></span><span>tabletop<span class="brand-light">club</span></span></a><span>Good games. Good company.</span><span>Casino games use virtual chips only.</span></footer>
    <div class="toast" role="status" aria-live="polite">${escapeHtml(state.notice)}</div>`;
  bindEvents();
}

function renderPage() {
  if (state.page === 'casino') return state.user ? renderCasino() : renderAuthGate();
  if (state.page === 'boards') return renderBoards();
  if (state.page === 'game') return renderGame();
  return renderHome();
}

function renderHome() {
  return `
    <section class="hero">
      <div class="hero-copy">
        <div class="eyebrow"><span class="eyebrow-dot"></span> YOUR NEXT GAME NIGHT STARTS HERE</div>
        <h1>Pick a game.<br/><span>Pull up a chair.</span></h1>
        <p>From big-board adventures to quick card games, there’s always room at the table.</p>
        <div class="hero-actions"><button class="button button-primary" data-page="boards">${icon('play', 16)} Find a game</button><button class="button button-text" data-page="casino">${icon('lock', 16)} Casino games <span class="text-arrow">→</span></button></div>
        <div class="hero-proof"><div class="avatar-stack"><span>🎲</span><span>🧩</span><span>🃏</span></div><span><b>Good games,</b> better company</span></div>
      </div>
      <div class="hero-art" aria-label="Illustration of a game night">
        <div class="art-sun"></div><div class="art-card art-card-one"><div class="art-card-corner">A<span>♥</span></div><div class="art-heart">♥</div><div class="art-card-corner bottom">A<span>♥</span></div></div>
        <div class="art-card art-card-two"><div class="art-dice">⚄</div><span>ROLL THE DICE</span></div>
        <div class="art-board"><div class="board-track"><span>GO</span><span>🏠</span><span>🎲</span><span>🌳</span><span>💰</span><span>⭐</span><span>🚂</span><span>🎁</span><span>🍀</span></div><div class="board-center">GAME<br/>NIGHT</div><span class="board-token token-red"></span><span class="board-token token-blue"></span></div>
        <span class="art-sparkle sparkle-one">✳</span><span class="art-sparkle sparkle-two">✦</span><span class="art-sparkle sparkle-three">✳</span>
        <div class="art-note"><span>✦</span><span>Let the good times roll</span></div>
      </div>
    </section>
    <section class="section" id="featured">
      <div class="section-heading"><div><div class="eyebrow">THE TABLE IS SET</div><h2>Find your kind of fun</h2></div><button class="button button-text" data-page="boards">See all games ${icon('arrow', 16)}</button></div>
      <div class="game-grid home-grid">${gameCard(games[0], true)}${gameCard(games[1], true)}${gameCard(games[4], true)}</div>
    </section>
    <section class="split-banner"><div class="banner-icon">🧩</div><div><div class="eyebrow">SOMETHING FOR EVERYONE</div><h2>From strategy to serendipity.</h2><p>Choose your pace, gather your people, and make tonight a game night.</p></div><button class="button button-dark" data-page="boards">Explore the library ${icon('arrow', 16)}</button></section>
    <section class="section"><div class="section-heading"><div><div class="eyebrow">PICK YOUR PLAYSTYLE</div><h2>Two sides of game night</h2></div></div><div class="category-grid"><button class="category-card category-board" data-page="boards"><span class="category-emoji">🎲</span><span class="category-label">Board games</span><span>Big plans, friendly rivalries, and dice that never quite land where you want.</span><b>Explore board games ${icon('arrow', 15)}</b></button><button class="category-card category-casino" data-page="casino"><span class="category-emoji">🂡</span><span class="category-label">Casino games</span><span>Classic casino-style fun, with virtual chips and no real-money play.</span><b>Sign in to enter ${icon('lock', 14)}</b></button></div></section>`;
}

function renderBoards() {
  return `<section class="page-intro"><div class="eyebrow">THE BOARD GAME SHELF</div><h1>Let’s play <span>together.</span></h1><p>Pick a favorite, try something new, and make yourself at home.</p></section>
    ${state.game ? renderGame() : `<div class="section-heading library-heading"><div><div class="eyebrow">READY WHEN YOU ARE</div><h2>Board games & more</h2></div><span class="game-count">5 games to explore</span></div><div class="filter-row">${['All games', 'Board game', 'Dice game', 'Strategy', 'Card game'].map((filter) => `<button class="filter-chip ${state.filter === filter ? 'selected' : ''}" data-filter="${filter}">${filter}</button>`).join('')}</div><div class="game-grid library-grid">${games.filter((game) => !game.gated && (state.filter === 'All games' || game.category === state.filter)).map((game) => gameCard(game)).join('')}</div>`}`;
}

function renderAuthGate() {
  const configured = isSupabaseConfigured;
  return `<section class="casino-shell">
    <div class="casino-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> THE CASINO LOUNGE</div><h1>A little luck.<br/><span>A lot of fun.</span></h1><p>Classic casino-style games, played just for fun with virtual chips. No real-money gambling.</p></div><div class="casino-art"><span>♠</span><span>♥</span><span>♣</span><span>♦</span><div class="casino-chip">21</div></div></div>
    <div class="auth-panel"><div class="auth-illustration"><div class="auth-lock">${icon('lock', 23)}</div><div class="eyebrow">MEMBERS’ TABLE</div><h2>Your seat is<br/>waiting.</h2><p>Sign in to play Blackjack and join the casino lounge.</p><div class="auth-benefits"><span>${icon('check', 15)} Private, account-based access</span><span>${icon('check', 15)} Virtual chips only</span><span>${icon('check', 15)} No real-money play</span></div></div>
      <div class="auth-form-wrap"><div class="auth-form-heading"><h2>Welcome to the lounge</h2><p>Sign in or create your account to continue.</p></div>
        ${!configured ? `<div class="config-notice"><b>Almost ready to connect</b><span>Add your Supabase project URL and anon key to a local <code>.env</code> file, then restart the app. Your casino stays locked until then.</span></div>` : ''}
        <div class="form-message" role="status">${escapeHtml(state.notice)}</div>
        <form id="auth-form">
          <label for="auth-email">Email address</label><div class="input-wrap">${icon('mail', 17)}<input id="auth-email" name="email" type="email" placeholder="you@example.com" autocomplete="email" required ${!configured || state.authBusy ? 'disabled' : ''}></div>
          <label for="auth-password">Password</label><div class="input-wrap"><span class="input-lock">${icon('lock', 17)}</span><input id="auth-password" name="password" type="password" placeholder="At least 6 characters" autocomplete="current-password" minlength="6" required ${!configured || state.authBusy ? 'disabled' : ''}></div>
          <button class="button button-primary auth-submit" type="submit" ${!configured || state.authBusy ? 'disabled' : ''}>${state.authBusy ? 'Please wait…' : 'Sign in'}</button>
        </form>
        <div class="auth-divider"><span>new around here?</span></div><button class="button button-outline signup-button" data-action="signup" ${!configured || state.authBusy ? 'disabled' : ''}>Create an account</button>
        <p class="auth-footnote">Signing in is only for access to this section. All games use play money.</p>
      </div>
    </div>
    <div class="locked-games"><div><div class="eyebrow">INSIDE THE LOUNGE</div><h2>Good times, coming up.</h2></div><div class="locked-game-list">${games.filter((game) => game.gated).map((game) => `<div class="locked-game"><span class="game-emoji ${game.color}">${game.icon}</span><div><b>${game.title}</b><span>${game.description}</span></div>${icon('lock', 16)}</div>`).join('')}</div></div>
  </section>`;
}

function renderCasino() {
  return `<section class="casino-play">
    <div class="casino-play-heading"><div><button class="back-link" data-page="home">← Back to the table</button><div class="eyebrow">THE CASINO LOUNGE</div><h1>Blackjack <span>21</span></h1><p>Get closer to 21 than the dealer. Aces count as 1 or 11.</p></div><div class="balance-card"><span>YOUR PLAY CHIPS</span><b>🪙 ${state.blackjack.balance.toLocaleString()}</b><small>Just for fun — no real money</small></div></div>
    <div class="blackjack-table"><div class="table-label">DEALER <span>${state.blackjack.active ? cardValue(state.blackjack.dealer[0]) : state.blackjack.dealer.length ? handTotal(state.blackjack.dealer) : '—'}</span></div><div class="playing-cards">${renderHand(state.blackjack.dealer, !state.blackjack.active)}</div><div class="table-center"><span class="table-star">✦</span><span>${escapeHtml(state.blackjack.message)}</span><span class="table-star">✦</span></div><div class="playing-cards">${renderHand(state.blackjack.player, true)}</div><div class="table-label player-label">YOU <span>${state.blackjack.player.length ? handTotal(state.blackjack.player) : '—'}</span></div></div>
    <div class="blackjack-controls"><div class="bet-control"><span>BET</span><button data-action="bet-down" ${state.blackjack.active || state.blackjack.bet <= 10 ? 'disabled' : ''}>−</button><b>🪙 ${state.blackjack.bet}</b><button data-action="bet-up" ${state.blackjack.active || state.blackjack.bet >= 500 ? 'disabled' : ''}>+</button></div><div class="play-actions">${state.blackjack.active ? `<button class="button button-outline" data-action="hit">Hit</button><button class="button button-primary" data-action="stand">Stand</button>` : `<button class="button button-primary" data-action="deal" ${state.blackjack.balance < state.blackjack.bet ? 'disabled' : ''}>${state.blackjack.roundOver && state.blackjack.player.length ? 'Play again' : 'Deal cards'} ${icon('arrow', 16)}</button>`}</div></div>
    <div class="casino-disclaimer">${icon('lock', 15)} This is a just-for-fun game. Chips have no cash value and cannot be purchased or redeemed.</div>
  </section>`;
}

function renderGame() {
  if (state.game === 'tycoon') return renderTycoon();
  if (state.game === 'yahtzee') return renderYahtzee();
  const game = games.find((item) => item.id === state.game);
  return `<section class="coming-soon"><button class="back-link" data-page="boards">← Back to games</button><div class="game-emoji lavender">${game?.icon ?? '🎲'}</div><h1>${game?.title ?? 'Game'}</h1><p>This game is on its way. In the meantime, try Property Tycoon or Yahtzee.</p><button class="button button-primary" data-action="start-game" data-game="tycoon">Play Property Tycoon</button></section>`;
}

function renderTycoon() {
  const game = state.tycoon ?? createTycoon();
  const track = [
    { name: 'START', type: 'start', icon: '🚩' }, { name: 'Maple Lane', type: 'property', price: 180, rent: 35, icon: '🏡' },
    { name: 'Community Chest', type: 'event', icon: '🎁' }, { name: 'Pine Street', type: 'property', price: 220, rent: 45, icon: '🌲' },
    { name: 'City Tax', type: 'tax', icon: '🧾' }, { name: 'Harbor View', type: 'property', price: 280, rent: 55, icon: '⛵' },
    { name: 'Free Parking', type: 'rest', icon: '🅿️' }, { name: 'Oak Avenue', type: 'property', price: 320, rent: 65, icon: '🌳' },
    { name: 'Lucky Day', type: 'event', icon: '🍀' }, { name: 'Sunset Blvd', type: 'property', price: 360, rent: 75, icon: '🌇' },
    { name: 'City Tax', type: 'tax', icon: '🧾' }, { name: 'Grand Station', type: 'property', price: 400, rent: 90, icon: '🚂' },
  ];
  const spots = [...track.slice(0, 4), ...track.slice(4, 7), ...track.slice(7, 10), ...track.slice(10, 12)];
  return `<section class="game-page"><div class="game-page-head"><div><button class="back-link" data-page="boards">← Back to games</button><div class="eyebrow">A FRIENDLY PROPERTY GAME</div><h1>Property <span>Tycoon</span></h1><p>Roll your way around town. Buy properties and collect rent.</p></div><div class="game-stats"><span>YOUR CASH</span><b>🪙 ${(game.cash).toLocaleString()}</b><small>Properties: ${Object.keys(game.owned).length}</small></div></div><div class="tycoon-layout"><div class="tycoon-board">${spots.map((tile, index) => {
    const owner = game.owned[index];
    const playerHere = game.position === index;
    return `<div class="property-tile ${tile.type} ${playerHere ? 'player-here' : ''} ${owner ? 'owned' : ''}"><span class="tile-icon">${tile.icon}</span><b>${tile.name}</b>${tile.price ? `<small>🪙 ${tile.price}</small>` : '<small>' + (tile.type === 'tax' ? 'Pay 100' : tile.type === 'start' ? 'Collect 200' : 'Draw a card') + '</small>'}${owner ? `<span class="owner-dot">${owner === 'you' ? 'YOU' : 'BOT'}</span>` : ''}${playerHere ? '<span class="player-marker" title="You">●</span>' : ''}${game.botPosition === index ? '<span class="bot-marker" title="Neighbor">●</span>' : ''}</div>`;
  }).join('')}<div class="tycoon-center"><span class="center-icon">🏘️</span><b>MAPLEWOOD</b><span>${escapeHtml(game.message)}</span><div class="dice-result">${game.lastRoll ? `🎲 ${game.lastRoll}` : '🎲 Roll to begin'}</div></div></div><aside class="tycoon-side"><div class="turn-card"><div class="eyebrow">${game.turn === 'you' ? 'YOUR TURN' : 'NEIGHBOR’S TURN'}</div><h2>${game.turn === 'you' ? 'Make your move.' : 'Your neighbor is up.'}</h2><p>${game.message}</p><button class="button button-primary full-button" data-action="tycoon-roll" ${game.turn !== 'you' || game.pending ? 'disabled' : ''}>${icon('dice', 17)} Roll the dice</button>${game.pending ? `<button class="button button-outline full-button buy-button" data-action="tycoon-buy">Buy ${game.pending.name} · 🪙 ${game.pending.price}</button><button class="skip-buy" data-action="tycoon-skip">Pass on property</button>` : ''}<div class="log-list">${game.log.slice(-4).reverse().map((entry) => `<span>${escapeHtml(entry)}</span>`).join('')}</div></div><div class="turn-note">You and one neighbor take turns. Pass Start to collect 🪙 200.</div></aside></div></section>`;
}

function renderYahtzee() {
  const game = state.yahtzee ?? createYahtzee();
  const categories = ['Ones', 'Twos', 'Threes', 'Fours', 'Fives', 'Sixes', 'Three of a kind', 'Four of a kind', 'Full house', 'Small straight', 'Large straight', 'Chance', 'Yahtzee'];
  return `<section class="game-page"><div class="game-page-head"><div><button class="back-link" data-page="boards">← Back to games</button><div class="eyebrow">A CLASSIC DICE CHALLENGE</div><h1>Yahtzee</h1><p>Three rolls to make your best hand. Choose one score each turn.</p></div><div class="game-stats"><span>TOTAL SCORE</span><b>🎲 ${Object.values(game.scores).reduce((sum, score) => sum + score, 0)}</b><small>Turn ${game.turn} of 13 · Rolls left: ${3 - game.rolls}</small></div></div><div class="yahtzee-layout"><div class="yahtzee-play"><div class="dice-row">${game.dice.map((die, index) => `<button class="die ${game.held.includes(index) ? 'held' : ''} ${game.rolls ? '' : 'empty-die'}" data-action="hold-die" data-index="${index}" aria-label="${game.held.includes(index) ? 'Unhold' : 'Hold'} die ${index + 1}">${game.dice.length ? die : '·'}</button>`).join('')}</div><p class="dice-hint">${game.dice.length ? 'Tap dice to hold them between rolls.' : 'Roll to get your first five dice.'}</p><button class="button button-primary" data-action="yahtzee-roll" ${game.rolls >= 3 || game.finished ? 'disabled' : ''}>${icon('dice', 17)} ${game.rolls ? 'Roll again' : 'Roll dice'}</button><p class="yahtzee-message">${escapeHtml(game.message)}</p></div><div class="scorecard"><div class="scorecard-title"><b>Scorecard</b><span>${Object.values(game.scores).reduce((sum, score) => sum + score, 0)} pts</span></div>${categories.map((category) => `<button class="score-row ${game.scores[category] !== undefined ? 'scored' : ''}" data-action="score-category" data-category="${category}" ${game.scores[category] !== undefined || !game.dice.length || game.finished ? 'disabled' : ''}><span>${category}</span><b>${game.scores[category] !== undefined ? game.scores[category] : scoreFor(game.dice, category)}</b></button>`).join('')}${game.finished ? '<div class="finished-note">Game complete! Start a new game to play again.</div>' : ''}<button class="new-game-link" data-action="new-yahtzee">Start a new game</button></div></div></section>`;
}

function gameCard(game, compact = false) {
  const action = game.id === 'blackjack' ? 'data-page="casino"' : `data-action="start-game" data-game="${game.id}"`;
  return `<article class="game-card ${compact ? 'compact-card' : ''}"><button class="game-card-hit" ${action} aria-label="${game.status === 'Coming soon' ? 'Learn about' : 'Play'} ${game.title}"><span class="game-emoji ${game.color}">${game.icon}</span><span class="game-card-meta">${game.category} <span>·</span> ${game.time}</span><h3>${game.title}</h3><p>${game.description}</p><span class="game-card-bottom"><span>${game.status === 'Play now' ? icon('play', 14) : game.gated ? icon('lock', 14) : icon('users', 14)} ${game.status}</span>${icon('chevron', 17)}</span></button></article>`;
}

function renderHand(cards, reveal) {
  if (!cards.length) return '<div class="empty-hand">Your cards will appear here</div>';
  return cards.map((card, index) => {
    const hidden = !reveal && index === 1;
    const red = card.suit === '♥' || card.suit === '♦';
    return `<div class="playing-card ${red ? 'red-card' : ''} ${hidden ? 'hidden-card' : ''}">${hidden ? '<span>♠</span>' : `<span class="card-corner">${card.rank}<br/>${card.suit}</span><b>${card.suit}</b><span class="card-corner card-corner-bottom">${card.rank}<br/>${card.suit}</span>`}</div>`;
  }).join('');
}

function createTycoon() {
  return { cash: 1200, botCash: 1200, position: 0, botPosition: 0, owned: {}, turn: 'you', pending: null, lastRoll: 0, message: 'You go first. Good luck!', log: ['A new game begins.'] };
}

function createYahtzee() {
  return { dice: [], held: [], rolls: 0, scores: {}, turn: 1, finished: false, message: 'Ready when you are. Roll the dice!' };
}

function renderGameScreen(game) {
  state.game = game;
  state.page = 'game';
  render();
}

function openPage(page) {
  if (page === 'casino') {
    state.game = null;
    state.page = 'casino';
    state.notice = '';
  } else if (page === 'boards') {
    state.page = 'boards';
    state.game = null;
  } else {
    state.page = 'home';
    state.game = null;
  }
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function startBlackjack() {
  const blackjack = state.blackjack;
  if (blackjack.active || blackjack.balance < blackjack.bet) return;
  blackjack.balance -= blackjack.bet;
  blackjack.player = [drawCard(), drawCard()];
  blackjack.dealer = [drawCard(), drawCard()];
  blackjack.active = true;
  blackjack.roundOver = false;
  blackjack.message = 'Your move — hit or stand?';
  if (handTotal(blackjack.player) === 21) finishBlackjack();
}

function drawCard() {
  const suits = ['♠', '♥', '♦', '♣'];
  const rank = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][Math.floor(Math.random() * 13)];
  return { rank, suit: suits[Math.floor(Math.random() * suits.length)] };
}

function cardValue(card) {
  if (['J', 'Q', 'K'].includes(card.rank)) return 10;
  if (card.rank === 'A') return 11;
  return Number(card.rank);
}

function handTotal(hand) {
  let total = hand.reduce((sum, card) => sum + cardValue(card), 0);
  let aces = hand.filter((card) => card.rank === 'A').length;
  while (total > 21 && aces > 0) { total -= 10; aces -= 1; }
  return total;
}

function finishBlackjack() {
  const blackjack = state.blackjack;
  while (handTotal(blackjack.dealer) < 17) blackjack.dealer.push(drawCard());
  const playerTotal = handTotal(blackjack.player);
  const dealerTotal = handTotal(blackjack.dealer);
  blackjack.active = false;
  blackjack.roundOver = true;
  if (playerTotal > 21) blackjack.message = `Bust! Dealer wins this hand.`;
  else if (dealerTotal > 21 || playerTotal > dealerTotal) {
    const payout = playerTotal === 21 && blackjack.player.length === 2 ? Math.floor(blackjack.bet * 2.5) : blackjack.bet * 2;
    blackjack.balance += payout;
    blackjack.message = `You win! ${playerTotal} beats ${dealerTotal}. +${payout - blackjack.bet} chips`;
  } else if (playerTotal === dealerTotal) {
    blackjack.balance += blackjack.bet;
    blackjack.message = `It’s a push — your bet is returned.`;
  } else blackjack.message = `Dealer wins ${dealerTotal} to ${playerTotal}.`;
}

function scoreFor(dice, category) {
  if (!dice.length) return '—';
  const counts = Array(7).fill(0);
  dice.forEach((value) => { counts[value] += 1; });
  const sum = dice.reduce((total, value) => total + value, 0);
  const values = [...new Set(dice)].sort((a, b) => a - b);
  if (['Ones', 'Twos', 'Threes', 'Fours', 'Fives', 'Sixes'].includes(category)) {
    const value = ['Ones', 'Twos', 'Threes', 'Fours', 'Fives', 'Sixes'].indexOf(category) + 1;
    return counts[value] * value;
  }
  if (category === 'Three of a kind') return counts.some((count) => count >= 3) ? sum : 0;
  if (category === 'Four of a kind') return counts.some((count) => count >= 4) ? sum : 0;
  if (category === 'Full house') return counts.includes(3) && counts.includes(2) ? 25 : 0;
  if (category === 'Small straight') return ['1234', '2345', '3456'].some((sequence) => sequence.split('').every((digit) => values.includes(Number(digit)))) ? 30 : 0;
  if (category === 'Large straight') return ['12345', '23456'].some((sequence) => sequence.split('').every((digit) => values.includes(Number(digit)))) ? 40 : 0;
  if (category === 'Yahtzee') return counts.includes(5) ? 50 : 0;
  return sum;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function bindEvents() {
  app.querySelectorAll('[data-page]').forEach((button) => button.addEventListener('click', (event) => {
    event.preventDefault();
    openPage(button.dataset.page);
  }));
  app.querySelectorAll('[data-filter]').forEach((button) => button.addEventListener('click', () => {
    state.filter = button.dataset.filter;
    render();
  }));
  app.querySelectorAll('[data-action]').forEach((button) => button.addEventListener('click', () => onAction(button)));
  app.querySelector('#auth-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    signIn(String(formData.get('email')), String(formData.get('password')));
  });
}

async function signIn(email, password) {
  if (!supabase || state.authBusy) return;
  state.authBusy = true;
  state.notice = '';
  render();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  state.authBusy = false;
  if (error) state.notice = error.message;
  else {
    state.user = data.user;
    state.notice = '';
  }
  render();
}

async function signUp() {
  const form = app.querySelector('#auth-form');
  if (!supabase || !form || state.authBusy) return;
  const formData = new FormData(form);
  const email = String(formData.get('email') ?? '');
  const password = String(formData.get('password') ?? '');
  if (!email || password.length < 6) {
    state.notice = 'Enter a valid email and a password with at least 6 characters.';
    render();
    return;
  }
  state.authBusy = true;
  state.notice = '';
  render();
  const { data, error } = await supabase.auth.signUp({ email, password });
  state.authBusy = false;
  if (error) state.notice = error.message;
  else if (data.session) {
    state.user = data.user;
    state.notice = '';
  } else state.notice = 'Check your email to confirm your account, then sign in.';
  render();
}

async function signOut() {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) state.notice = error.message;
  else {
    state.user = null;
    state.page = 'casino';
    state.notice = '';
  }
  render();
}

function onAction(button) {
  const action = button.dataset.action;
  if (action === 'signup') return signUp();
  if (action === 'signout') return signOut();
  if (action === 'menu') {
    app.querySelector('.main-nav')?.classList.toggle('nav-open');
    return;
  }
  if (action === 'start-game') {
    const game = button.dataset.game;
    if (game === 'blackjack') return openPage('casino');
    state.game = game;
    if (game === 'tycoon') state.tycoon = createTycoon();
    if (game === 'yahtzee') state.yahtzee = createYahtzee();
    state.page = 'game';
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  if (action === 'bet-down') state.blackjack.bet = Math.max(10, state.blackjack.bet - 10);
  if (action === 'bet-up') state.blackjack.bet = Math.min(500, state.blackjack.bet + 10, state.blackjack.balance);
  if (action === 'deal') startBlackjack();
  if (action === 'hit' && state.blackjack.active) {
    state.blackjack.player.push(drawCard());
    if (handTotal(state.blackjack.player) > 21) finishBlackjack();
  }
  if (action === 'stand' && state.blackjack.active) finishBlackjack();
  if (action === 'tycoon-roll') tycoonRoll();
  if (action === 'tycoon-buy') tycoonBuy();
  if (action === 'tycoon-skip') tycoonSkip();
  if (action === 'yahtzee-roll') yahtzeeRoll();
  if (action === 'hold-die') {
    const index = Number(button.dataset.index);
    if (state.yahtzee.rolls > 0 && state.yahtzee.rolls < 3) {
      state.yahtzee.held = state.yahtzee.held.includes(index) ? state.yahtzee.held.filter((held) => held !== index) : [...state.yahtzee.held, index];
    }
  }
  if (action === 'score-category') scoreCategory(button.dataset.category);
  if (action === 'new-yahtzee') state.yahtzee = createYahtzee();
  render();
}

function tycoonRoll() {
  const game = state.tycoon;
  if (!game || game.turn !== 'you' || game.pending) return;
  const roll = Math.floor(Math.random() * 6) + 1;
  const previous = game.position;
  game.position = (game.position + roll) % 12;
  if (game.position < previous) game.cash += 200;
  game.lastRoll = roll;
  const track = [
    { name: 'START', type: 'start' }, { name: 'Maple Lane', type: 'property', price: 180, rent: 35 }, { name: 'Community Chest', type: 'event' },
    { name: 'Pine Street', type: 'property', price: 220, rent: 45 }, { name: 'City Tax', type: 'tax' }, { name: 'Harbor View', type: 'property', price: 280, rent: 55 },
    { name: 'Free Parking', type: 'rest' }, { name: 'Oak Avenue', type: 'property', price: 320, rent: 65 }, { name: 'Lucky Day', type: 'event' },
    { name: 'Sunset Blvd', type: 'property', price: 360, rent: 75 }, { name: 'City Tax', type: 'tax' }, { name: 'Grand Station', type: 'property', price: 400, rent: 90 },
  ];
  const tile = track[game.position];
  if (tile.type === 'property' && !game.owned[game.position]) {
    if (game.cash >= tile.price) game.pending = tile;
    else game.message = `You landed on ${tile.name}, but need more cash to buy it.`;
  } else if (game.owned[game.position] === 'bot') {
    game.cash -= tile.rent;
    game.message = `Paid 🪙 ${tile.rent} rent at ${tile.name}.`;
  } else if (tile.type === 'tax') {
    game.cash -= 100;
    game.message = 'City tax! Paid 🪙 100.';
  } else if (tile.type === 'event') {
    const amount = Math.random() > 0.5 ? 100 : -75;
    game.cash += amount;
    game.message = amount > 0 ? 'Community bonus! Collected 🪙 100.' : 'A small repair bill: paid 🪙 75.';
  } else game.message = tile.type === 'start' ? 'Back at Start — collect 🪙 200!' : `A quiet stop at ${tile.name}.`;
  if (previous !== 0 && game.position < previous) game.message = `Passed Start — collected 🪙 200. ${game.message}`;
  game.log.push(`You rolled ${roll}: ${tile.name}.`);
  if (!game.pending) {
    game.turn = 'bot';
    window.setTimeout(tycoonBotTurn, 700);
  }
}

function tycoonBuy() {
  const game = state.tycoon;
  if (!game?.pending) return;
  const index = game.position;
  game.cash -= game.pending.price;
  game.owned[index] = 'you';
  game.message = `You bought ${game.pending.name}!`;
  game.log.push(`Bought ${game.pending.name}.`);
  game.pending = null;
  game.turn = 'bot';
  render();
  window.setTimeout(tycoonBotTurn, 700);
}

function tycoonSkip() {
  if (!state.tycoon) return;
  state.tycoon.message = `Passed on ${state.tycoon.pending.name}.`;
  state.tycoon.pending = null;
  state.tycoon.turn = 'bot';
  render();
  window.setTimeout(tycoonBotTurn, 700);
}

function tycoonBotTurn() {
  const game = state.tycoon;
  if (!game || state.game !== 'tycoon' || state.page !== 'game') return;
  const roll = Math.floor(Math.random() * 6) + 1;
  const previous = game.botPosition;
  game.botPosition = (game.botPosition + roll) % 12;
  const botTrack = [
    { name: 'START', type: 'start' }, { name: 'Maple Lane', type: 'property', price: 180, rent: 35 }, { name: 'Community Chest', type: 'event' },
    { name: 'Pine Street', type: 'property', price: 220, rent: 45 }, { name: 'City Tax', type: 'tax' }, { name: 'Harbor View', type: 'property', price: 280, rent: 55 },
    { name: 'Free Parking', type: 'rest' }, { name: 'Oak Avenue', type: 'property', price: 320, rent: 65 }, { name: 'Lucky Day', type: 'event' },
    { name: 'Sunset Blvd', type: 'property', price: 360, rent: 75 }, { name: 'City Tax', type: 'tax' }, { name: 'Grand Station', type: 'property', price: 400, rent: 90 },
  ];
  if (game.botPosition < previous) game.botCash += 200;
  const tile = botTrack[game.botPosition];
  if (tile.type === 'property' && !game.owned[game.botPosition] && game.botCash >= tile.price && Math.random() > 0.3) {
    game.botCash -= tile.price;
    game.owned[game.botPosition] = 'bot';
  }
  else if (game.owned[game.botPosition] === 'you') game.cash += tile.rent;
  else if (tile.type === 'tax') game.cash = Math.max(0, game.cash - 100);
  game.log.push(`Neighbor rolled ${roll}: ${tile.name}.`);
  game.turn = 'you';
  game.message = `Neighbor landed on ${tile.name}. Your turn!`;
  render();
}

function yahtzeeRoll() {
  const game = state.yahtzee;
  if (!game || game.rolls >= 3 || game.finished) return;
  game.dice = Array.from({ length: 5 }, (_, index) => game.held.includes(index) ? game.dice[index] : Math.floor(Math.random() * 6) + 1);
  game.rolls += 1;
  game.message = game.rolls === 3 ? 'Last roll! Pick a category to score.' : `Roll ${game.rolls} of 3 — hold the dice you like.`;
}

function scoreCategory(category) {
  const game = state.yahtzee;
  if (!game || game.scores[category] !== undefined || !game.dice.length) return;
  game.scores[category] = scoreFor(game.dice, category);
  game.turn += 1;
  game.rolls = 0;
  game.held = [];
  game.dice = [];
  game.finished = Object.keys(game.scores).length === 13;
  game.message = game.finished ? 'All done — what a game!' : 'Category scored. Roll for your next turn!';
}

if (supabase) {
  supabase.auth.getSession().then(({ data }) => {
    state.user = data.session?.user ?? null;
    render();
  });
  supabase.auth.onAuthStateChange((_event, session) => {
    state.user = session?.user ?? null;
    render();
  });
}

render();
