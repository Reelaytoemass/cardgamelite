import './style.css';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from '@firebase/auth';
import { get, onChildAdded, onValue, push, ref, remove, set } from '@firebase/database';
import { Chess } from 'chess.js';
import { firebaseAuth, isFirebaseConfigured, realtimeDb } from './lib/firebase.js';
import {
  applyPokerAction,
  cardLabel,
  choosePokerBotAction,
  createPokerHostState,
  createPokerTable,
  getPokerMinimumRaise,
  startPokerHand,
} from './poker.js';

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
  { id: 'tycoon', title: 'Property Tycoon', category: 'Board game', players: '1–4 players', time: '20 min', icon: '🏡', color: 'peach', description: 'Tour the complete 40-space classic U.S. board and build your property empire.', status: 'Play now' },
  { id: 'yahtzee', title: 'Yahtzee', category: 'Dice game', players: '1–6 players', time: '15 min', icon: '🎲', color: 'blue', description: 'Pick your dice, chase the perfect roll, and fill out your scorecard.', status: 'Play now' },
  { id: 'checkers', title: 'Checkers', category: 'Strategy', players: '2 players', time: '15 min', icon: '🔴', color: 'lavender', description: 'Jump pieces, crown kings, and outplay a friend at the board.', status: 'Play now' },
  { id: 'chess', title: 'Chess', category: 'Strategy', players: '2 players', time: '30 min', icon: '♟️', color: 'mint', description: 'Classic chess with legal moves, check, and checkmate.', status: 'Play now' },
  { id: 'pool', title: 'Pool', category: 'Table game', players: '2 players', time: '10 min', icon: '🎱', color: 'blue', description: 'Line up your shot and sink the stripes, solids, and eight ball.', status: 'Play now' },
  { id: 'blackjack', title: 'Blackjack', category: 'Casino', players: '1 player', time: '5 min', icon: '🂡', color: 'green', description: 'Beat the dealer in a just-for-fun game with virtual chips.', status: 'Play now', gated: true },
  { id: 'poker', title: 'Poker Night', category: 'Casino', players: '2–8 players', time: '20 min', icon: '🃏', color: 'purple', description: 'Play Texas Hold’em online with friends and bots using free table chips.', status: 'Play now', gated: true },
  { id: 'roulette', title: 'Roulette', category: 'Casino', players: '1 player', time: '5 min', icon: '🎡', color: 'rose', description: 'Pick a number or a color and spin the single-zero wheel.', status: 'Play now', gated: true },
  { id: 'slots', title: 'Slots', category: 'Casino', players: '1 player', time: '1 min', icon: '🎰', color: 'yellow', description: 'Spin three reels and match symbols for virtual-chip payouts.', status: 'Play now', gated: true },
  { id: 'baccarat', title: 'Baccarat', category: 'Casino', players: '1 player', time: '3 min', icon: '🂠', color: 'purple', description: 'Bet on Player, Banker, or Tie in a classic Punto Banco hand.', status: 'Play now', gated: true },
  { id: 'craps', title: 'Craps', category: 'Casino', players: '1 player', time: '3 min', icon: '🎲', color: 'blue', description: 'Play the Pass Line and roll for the point.', status: 'Play now', gated: true },
  { id: 'solitaire', title: 'Solitaire', category: 'Card game', players: '1 player', time: '10 min', icon: '🂱', color: 'yellow', description: 'A little solo card break, whenever you need one.', status: 'Coming soon' },
];

const casinoGames = games.filter((game) => game.category === 'Casino');

const tycoonSpaces = [
  { name: 'GO', type: 'start', icon: '🚩' },
  { name: 'Mediterranean Avenue', type: 'property', group: 'brown', price: 60, rent: 2 },
  { name: 'Community Chest', type: 'chest', icon: '🎁' },
  { name: 'Baltic Avenue', type: 'property', group: 'brown', price: 60, rent: 4 },
  { name: 'Income Tax', type: 'tax', amount: 200, icon: '🧾' },
  { name: 'Reading Railroad', type: 'railroad', price: 200, icon: '🚂' },
  { name: 'Oriental Avenue', type: 'property', group: 'light-blue', price: 100, rent: 6 },
  { name: 'Chance', type: 'chance', icon: '❔' },
  { name: 'Vermont Avenue', type: 'property', group: 'light-blue', price: 100, rent: 6 },
  { name: 'Connecticut Avenue', type: 'property', group: 'light-blue', price: 120, rent: 8 },
  { name: 'Jail / Just Visiting', type: 'jail', icon: '🔒' },
  { name: 'St. Charles Place', type: 'property', group: 'pink', price: 140, rent: 10 },
  { name: 'Electric Company', type: 'utility', price: 150, icon: '💡' },
  { name: 'States Avenue', type: 'property', group: 'pink', price: 140, rent: 10 },
  { name: 'Virginia Avenue', type: 'property', group: 'pink', price: 160, rent: 12 },
  { name: 'Pennsylvania Railroad', type: 'railroad', price: 200, icon: '🚂' },
  { name: 'St. James Place', type: 'property', group: 'orange', price: 180, rent: 14 },
  { name: 'Community Chest', type: 'chest', icon: '🎁' },
  { name: 'Tennessee Avenue', type: 'property', group: 'orange', price: 180, rent: 14 },
  { name: 'New York Avenue', type: 'property', group: 'orange', price: 200, rent: 16 },
  { name: 'Free Parking', type: 'free', icon: '🅿️' },
  { name: 'Kentucky Avenue', type: 'property', group: 'red', price: 220, rent: 18 },
  { name: 'Chance', type: 'chance', icon: '❔' },
  { name: 'Indiana Avenue', type: 'property', group: 'red', price: 220, rent: 18 },
  { name: 'Illinois Avenue', type: 'property', group: 'red', price: 240, rent: 20 },
  { name: 'B. & O. Railroad', type: 'railroad', price: 200, icon: '🚂' },
  { name: 'Atlantic Avenue', type: 'property', group: 'yellow', price: 260, rent: 22 },
  { name: 'Ventnor Avenue', type: 'property', group: 'yellow', price: 260, rent: 22 },
  { name: 'Water Works', type: 'utility', price: 150, icon: '🚰' },
  { name: 'Marvin Gardens', type: 'property', group: 'yellow', price: 280, rent: 24 },
  { name: 'Go to Jail', type: 'go-to-jail', icon: '👮' },
  { name: 'Pacific Avenue', type: 'property', group: 'green', price: 300, rent: 26 },
  { name: 'North Carolina Avenue', type: 'property', group: 'green', price: 300, rent: 26 },
  { name: 'Community Chest', type: 'chest', icon: '🎁' },
  { name: 'Pennsylvania Avenue', type: 'property', group: 'green', price: 320, rent: 28 },
  { name: 'Short Line', type: 'railroad', price: 200, icon: '🚂' },
  { name: 'Chance', type: 'chance', icon: '❔' },
  { name: 'Park Place', type: 'property', group: 'dark-blue', price: 350, rent: 35 },
  { name: 'Luxury Tax', type: 'tax', amount: 100, icon: '💎' },
  { name: 'Boardwalk', type: 'property', group: 'dark-blue', price: 400, rent: 50 },
];

const propertyGroupColors = {
  brown: '#955b3b',
  'light-blue': '#8dc9d5',
  pink: '#d88cae',
  orange: '#e69243',
  red: '#d25349',
  yellow: '#e5c546',
  green: '#43845f',
  'dark-blue': '#4665a3',
};

const rouletteRedNumbers = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

function boardGridPosition(index) {
  if (index === 0) return { row: 11, col: 11 };
  if (index <= 9) return { row: 11, col: 11 - index };
  if (index === 10) return { row: 11, col: 1 };
  if (index <= 19) return { row: 21 - index, col: 1 };
  if (index === 20) return { row: 1, col: 1 };
  if (index <= 29) return { row: 1, col: index - 19 };
  if (index === 30) return { row: 1, col: 11 };
  return { row: index - 29, col: 11 };
}

function calculateTycoonRent(game, space, dice) {
  const tile = tycoonSpaces[space];
  const ownerId = game.owned[space];
  if (tile.type === 'railroad') {
    const railroads = tycoonSpaces.reduce((total, item, index) => total + (item.type === 'railroad' && game.owned[index] === ownerId ? 1 : 0), 0);
    return 25 * (2 ** Math.max(0, railroads - 1));
  }
  if (tile.type === 'utility') {
    const utilities = tycoonSpaces.reduce((total, item, index) => total + (item.type === 'utility' && game.owned[index] === ownerId ? 1 : 0), 0);
    return dice.reduce((sum, roll) => sum + roll, 0) * (utilities > 1 ? 10 : 4);
  }
  const monopoly = tycoonSpaces.every((item, index) => item.group !== tile.group || game.owned[index] === ownerId);
  return tile.rent * (monopoly ? 2 : 1);
}

function drawTycoonCard(type) {
  const cards = type === 'chance'
    ? [
      { amount: 0, description: 'advanced to GO and collected 🪙 200.', advanceToGo: true },
      { amount: -15, description: 'paid a 🪙 15 speeding fine.' },
      { amount: 50, description: 'collected a 🪙 50 dividend.' },
      { amount: -50, description: 'paid 🪙 50 for repairs.' },
      { amount: 0, description: 'went directly to Jail.', goToJail: true },
    ]
    : [
      { amount: 200, description: 'collected 🪙 200 from a bank error.' },
      { amount: 50, description: 'received a 🪙 50 beauty contest prize.' },
      { amount: -50, description: 'paid a 🪙 50 doctor’s fee.' },
      { amount: -100, description: 'paid 🪙 100 for hospital fees.' },
      { amount: 0, description: 'went directly to Jail.', goToJail: true },
    ];
  return cards[Math.floor(Math.random() * cards.length)];
}

const state = {
  page: 'home',
  user: null,
  authBusy: false,
  notice: '',
  filter: 'All games',
  game: null,
  tycoon: null,
  tycoonPanel: null,
  chess: null,
  checkers: null,
  pool: null,
  roomInviteId: null,
  roomId: null,
  playerId: null,
  roomHost: false,
  roomStatus: '',
  onlinePeers: {},
  boardRoom: null,
  boardRoomInviteId: null,
  boardRoomStatus: '',
  yahtzee: null,
  casinoGame: null,
  pokerGame: null,
  pokerHostState: null,
  pokerPrivateCards: [],
  pokerRoomId: null,
  pokerRoomInviteId: null,
  pokerPlayerId: null,
  pokerRoomHost: false,
  pokerRoomStatus: '',
  casinoBalance: 1000,
  casinoDebt: 0,
  casinoBalanceReady: false,
  casinoBalanceError: '',
  blackjack: { bet: 50, roundBet: 0, player: [], dealer: [], active: false, message: 'Place your bet and deal a hand.', roundOver: true },
  roulette: { bet: 50, betType: 'number', number: 7, outcome: null, message: 'Choose your bet, then spin the wheel.' },
  slots: { bet: 50, reels: ['❔', '❔', '❔'], message: 'Place your bet and spin.' },
  baccarat: { bet: 50, betOn: 'player', player: [], banker: [], result: null, message: 'Choose Player, Banker, or Tie.' },
  craps: { bet: 50, roundBet: 0, active: false, point: null, dice: [0, 0], message: 'Place a Pass Line bet and roll the dice.' },
};

const app = document.querySelector('#app');
let tycoonUnsubscribers = [];
let tycoonBotTimer = null;
let tycoonWriteQueue = Promise.resolve();
let casinoBalanceUid = null;
let casinoWriteQueue = Promise.resolve();
let pokerUnsubscribers = [];
let pokerWriteQueue = Promise.resolve();
let pokerActionQueue = Promise.resolve();
let pokerBotTimer = null;
let pokerPrivateListenerKey = null;
let boardRoomUnsubscribers = [];
let boardRoomWriteQueue = Promise.resolve();
let boardRoomActionQueue = Promise.resolve();

function render() {
  const accountUser = state.user && !state.user.isAnonymous;
  app.innerHTML = `
    <header class="topbar">
      <a class="brand" href="#" data-page="home" aria-label="Tabletop Club home"><span class="brand-mark">t<span>c</span></span><span>tabletop<span class="brand-light">club</span></span></a>
      <nav class="main-nav" aria-label="Main navigation">
        <button class="nav-link ${state.page === 'home' || state.page === 'library' ? 'active' : ''}" data-page="home">Discover</button>
        <button class="nav-link ${state.page === 'boards' ? 'active' : ''}" data-page="boards">Board games</button>
        <button class="nav-link ${state.page === 'casino' ? 'active' : ''}" data-page="casino">Casino <span class="nav-lock">${icon('lock', 13)}</span></button>
      </nav>
      <div class="topbar-right">
        ${accountUser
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
  if (state.page === 'casino') return state.user && !state.user.isAnonymous ? renderCasino() : renderAuthGate();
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
    ${state.game ? renderGame() : `<div class="section-heading library-heading"><div><div class="eyebrow">READY WHEN YOU ARE</div><h2>Board games & more</h2></div><span class="game-count">6 games to explore</span></div><div class="filter-row">${['All games', 'Board game', 'Dice game', 'Strategy', 'Table game', 'Card game'].map((filter) => `<button class="filter-chip ${state.filter === filter ? 'selected' : ''}" data-filter="${filter}">${filter}</button>`).join('')}</div><div class="game-grid library-grid">${games.filter((game) => !game.gated && (state.filter === 'All games' || game.category === state.filter)).map((game) => gameCard(game)).join('')}</div>`}`;
}

function renderAuthGate() {
  const configured = isFirebaseConfigured;
  return `<section class="casino-shell">
    <div class="casino-heading"><div><div class="eyebrow"><span class="eyebrow-dot"></span> THE CASINO LOUNGE</div><h1>A little luck.<br/><span>A lot of fun.</span></h1><p>Classic casino-style games, played just for fun with virtual chips. No real-money gambling.</p></div><div class="casino-art"><span>♠</span><span>♥</span><span>♣</span><span>♦</span><div class="casino-chip">21</div></div></div>
    <div class="auth-panel"><div class="auth-illustration"><div class="auth-lock">${icon('lock', 23)}</div><div class="eyebrow">MEMBERS’ TABLE</div><h2>Your seat is<br/>waiting.</h2><p>Sign in to play casino games and join the lounge.</p><div class="auth-benefits"><span>${icon('check', 15)} Private, account-based access</span><span>${icon('check', 15)} Virtual chips only</span><span>${icon('check', 15)} No real-money play</span></div></div>
      <div class="auth-form-wrap"><div class="auth-form-heading"><h2>Welcome to the lounge</h2><p>Sign in or create your account to continue.</p></div>
        ${!configured ? `<div class="config-notice"><b>Almost ready to connect</b><span>Add your Firebase web app config to a local <code>.env</code> file, then restart the app. Your casino stays locked until then.</span></div>` : ''}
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
    <div class="locked-games"><div><div class="eyebrow">INSIDE THE LOUNGE</div><h2>Six games to play, with more on the way.</h2></div><div class="locked-game-list">${casinoGames.map((game) => `<div class="locked-game"><span class="game-emoji ${game.color}">${game.icon}</span><div><b>${game.title}${game.status === 'Coming soon' ? ' · Coming soon' : ''}</b><span>${game.description}</span></div>${icon('lock', 16)}</div>`).join('')}</div></div>
  </section>`;
}

function renderCasino() {
  const selectedGame = casinoGames.find((game) => game.id === state.casinoGame);
  const balanceCard = `<div class="balance-card"><span>YOUR PLAY CHIPS</span><b>${state.casinoBalanceReady ? `🪙 ${state.casinoBalance.toLocaleString()}` : state.casinoBalanceError ? 'Unavailable' : 'Loading…'}</b><small>${state.casinoBalanceReady ? (state.casinoDebt ? `Bank loan owed: 🪙 ${state.casinoDebt.toLocaleString()}` : 'Just for fun — no real money') : state.casinoBalanceError ? 'Your saved balance has not changed' : 'Retrieving your saved balance'}</small></div>`;
  const heading = `<div class="casino-play-heading"><div><button class="back-link" data-page="home">← Back to the table</button><div class="eyebrow">THE CASINO LOUNGE</div><h1>Casino <span>lounge</span></h1><p>Classic casino games, just for fun with virtual chips.</p></div>${balanceCard}</div>`;
  if (!state.casinoBalanceReady && selectedGame?.id !== 'poker') {
    const balanceStatus = state.casinoBalanceError
      ? `<div class="config-notice" role="alert"><b>Could not load your casino balance</b><span>${escapeHtml(state.casinoBalanceError)}</span><button class="button button-outline" data-action="retry-casino-balance">Retry</button></div>`
      : '<p class="room-wait-message">Retrieving your saved casino balance…</p>';
    return `<section class="casino-play">${heading}${balanceStatus}${selectedGame ? `<div class="config-notice"><span>Load your casino balance before playing this game.</span><button class="button button-outline" data-action="choose-casino-game">Choose another game</button></div>` : renderCasinoPicker()}</section>`;
  }
  const loanUnavailable = hasCasinoRoundInProgress();
  return `<section class="casino-play">
    ${heading}
    ${state.casinoBalanceReady ? `<div class="casino-loan-panel"><div><div class="eyebrow">BANK LOAN</div><h2>Need more chips?</h2><p>Claim 1,000 chips now. Loan debt is repaid from future winnings.</p></div><div class="casino-loan-debt"><span>OUTSTANDING DEBT</span><b>🪙 ${state.casinoDebt.toLocaleString()}</b></div><div class="casino-loan-action"><button class="button button-outline" data-action="borrow-loan" ${loanUnavailable ? 'disabled' : ''}>Claim 🪙 1,000 loan</button>${loanUnavailable ? '<small>Finish your current round before claiming a loan.</small>' : ''}</div></div>` : `<div class="config-notice" role="status">Casino balance is unavailable, but Poker Night uses separate free table chips.</div>`}
    ${selectedGame ? `<button class="back-link casino-change-game" data-action="choose-casino-game">← Choose a different game</button><nav class="casino-game-nav" aria-label="Casino games">${casinoGames.map((game) => `<button class="casino-game-tab ${state.casinoGame === game.id ? 'selected' : ''}" data-action="select-casino-game" data-game="${game.id}" aria-pressed="${state.casinoGame === game.id}"><span class="game-emoji ${game.color}">${game.icon}</span><span>${game.title}${game.status === 'Coming soon' ? ' · Soon' : ''}</span></button>`).join('')}</nav><div class="casino-game-content">${renderCasinoGame(selectedGame)}</div>` : renderCasinoPicker()}
    <div class="casino-disclaimer">${icon('lock', 15)} Winning profits are doubled. This is a just-for-fun game; chips have no cash value and cannot be purchased or redeemed.</div>
  </section>`;
}

function renderCasinoPicker() {
  return `<div class="casino-picker"><div class="eyebrow">PICK YOUR GAME</div><h2>What would you like to play?</h2><p>Choose a table to get started. You can switch games any time.</p><div class="casino-picker-grid">${casinoGames.map((game) => `<button class="casino-picker-card" data-action="select-casino-game" data-game="${game.id}"><span class="game-emoji ${game.color}">${game.icon}</span><span class="casino-picker-copy"><b>${game.title}</b><small>${game.status === 'Coming soon' ? 'Coming soon' : game.description}</small></span><span class="casino-picker-status">${game.status === 'Coming soon' ? 'Soon' : 'Play'} ${icon('chevron', 16)}</span></button>`).join('')}</div></div>`;
}

function renderCasinoGame(game) {
  if (game.id === 'blackjack') return renderBlackjack();
  if (game.id === 'roulette') return renderRoulette();
  if (game.id === 'slots') return renderSlots();
  if (game.id === 'baccarat') return renderBaccarat();
  if (game.id === 'craps') return renderCraps();
  if (game.id === 'poker') return renderPokerNight();
  return `<div class="casino-coming-soon"><span class="game-emoji ${game.color}">${game.icon}</span><h2>${game.title}</h2><p>This casino game is coming soon. Choose another tab to keep playing.</p></div>`;
}

function renderBlackjack() {
  const blackjack = state.blackjack;
  return `<h2 class="casino-game-title">Blackjack <span>21</span></h2><p class="casino-game-description">Get closer to 21 than the dealer. Aces count as 1 or 11.</p>
    <div class="blackjack-table"><div class="table-label">DEALER <span>${blackjack.active ? cardValue(blackjack.dealer[0]) : blackjack.dealer.length ? handTotal(blackjack.dealer) : '—'}</span></div><div class="playing-cards">${renderHand(blackjack.dealer, !blackjack.active)}</div><div class="table-center"><span class="table-star">✦</span><span>${escapeHtml(blackjack.message)}</span><span class="table-star">✦</span></div><div class="playing-cards">${renderHand(blackjack.player, true)}</div><div class="table-label player-label">YOU <span>${blackjack.player.length ? handTotal(blackjack.player) : '—'}</span></div></div>
    <div class="blackjack-controls">${renderCasinoBetControl(blackjack, blackjack.active)}<div class="play-actions">${blackjack.active ? `<button class="button button-outline" data-action="hit">Hit</button><button class="button button-primary" data-action="stand">Stand</button>` : `<button class="button button-primary" data-action="deal" ${state.casinoBalance < blackjack.bet ? 'disabled' : ''}>${blackjack.roundOver && blackjack.player.length ? 'Play again' : 'Deal cards'} ${icon('arrow', 16)}</button>`}</div></div>`;
}

function renderRoulette() {
  const roulette = state.roulette;
  const betOptions = [['number', 'Number'], ['red', 'Red'], ['black', 'Black'], ['even', 'Even'], ['odd', 'Odd'], ['low', '1–18'], ['high', '19–36']];
  const outcomeColor = roulette.outcome === null ? '' : roulette.outcome === 0 ? 'green' : rouletteRedNumbers.has(roulette.outcome) ? 'red' : 'black';
  return `<h2 class="casino-game-title">Roulette</h2><p class="casino-game-description">Single-zero wheel. Straight-up numbers pay 70:1; outside bets pay 2:1.</p>
    <div class="roulette-layout"><div class="roulette-wheel"><span class="roulette-wheel-label">LAST SPIN</span><b class="roulette-outcome ${outcomeColor}">${roulette.outcome ?? '—'}</b><span>${roulette.outcome === null ? 'Place your bet' : `${outcomeColor === 'green' ? 'Green' : outcomeColor === 'red' ? 'Red' : 'Black'}`}</span></div>
      <div class="roulette-controls"><div class="casino-choice-row">${betOptions.map(([type, label]) => `<button class="choice-button ${roulette.betType === type ? 'selected' : ''}" data-action="roulette-type" data-type="${type}" aria-pressed="${roulette.betType === type}">${label}</button>`).join('')}</div>
        ${roulette.betType === 'number' ? `<label class="casino-select-label" for="roulette-number">Pick a number</label><select id="roulette-number" data-change="roulette-number">${Array.from({ length: 37 }, (_, number) => `<option value="${number}" ${roulette.number === number ? 'selected' : ''}>${number}</option>`).join('')}</select>` : ''}
        <p class="casino-result" role="status">${escapeHtml(roulette.message)}</p>
        <div class="casino-action-row">${renderCasinoBetControl(roulette)}<button class="button button-primary" data-action="spin-roulette" ${state.casinoBalance < roulette.bet ? 'disabled' : ''}>Spin wheel</button></div>
      </div>
    </div>`;
}

function renderSlots() {
  const slots = state.slots;
  return `<h2 class="casino-game-title">Slots</h2><p class="casino-game-description">Match three symbols to win. Triple sevens pay 39×, other triples 19×, and pairs 3× your bet total.</p>
    <div class="slots-machine"><div class="slot-reels" aria-label="Slot results">${slots.reels.map((symbol) => `<span class="slot-reel">${symbol}</span>`).join('')}</div><p class="casino-result" role="status">${escapeHtml(slots.message)}</p>
      <div class="casino-action-row">${renderCasinoBetControl(slots)}<button class="button button-primary" data-action="spin-slots" ${state.casinoBalance < slots.bet ? 'disabled' : ''}>Spin reels</button></div>
    </div>`;
}

function renderBaccarat() {
  const baccarat = state.baccarat;
  return `<h2 class="casino-game-title">Baccarat</h2><p class="casino-game-description">Punto Banco rules. Player and Banker bets pay 2:1; Tie pays 16:1. Banker wins pay 1.9:1, rounded down to whole chips.</p>
    <div class="baccarat-table"><div class="baccarat-hand"><div class="table-label">BANKER <span>${baccarat.result ? baccarat.result.bankerScore : '—'}</span></div><div class="playing-cards">${renderHand(baccarat.banker, true)}</div></div>
      <div class="table-center"><span class="table-star">✦</span><span>${escapeHtml(baccarat.message)}</span><span class="table-star">✦</span></div>
      <div class="baccarat-hand"><div class="table-label">PLAYER <span>${baccarat.result ? baccarat.result.playerScore : '—'}</span></div><div class="playing-cards">${renderHand(baccarat.player, true)}</div></div>
    </div>
    <div class="casino-play-controls"><div class="casino-choice-row">${[['player', 'Player'], ['banker', 'Banker'], ['tie', 'Tie']].map(([value, label]) => `<button class="choice-button ${baccarat.betOn === value ? 'selected' : ''}" data-action="baccarat-choice" data-choice="${value}" aria-pressed="${baccarat.betOn === value}">${label}</button>`).join('')}</div>
      <div class="casino-action-row">${renderCasinoBetControl(baccarat)}<button class="button button-primary" data-action="deal-baccarat" ${state.casinoBalance < baccarat.bet ? 'disabled' : ''}>Deal hand</button></div>
    </div>`;
}

function renderCraps() {
  const craps = state.craps;
  return `<h2 class="casino-game-title">Craps</h2><p class="casino-game-description">Pass Line: win on 7 or 11, lose on 2, 3, or 12. Otherwise, roll your point before a 7.</p>
    <div class="craps-table"><div class="craps-dice" aria-label="Dice result">${craps.dice.map((die) => `<span>${die ? ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'][die - 1] : '–'}</span>`).join('')}</div><div class="craps-point"><span>${craps.active ? 'POINT' : 'PASS LINE'}</span><b>${craps.active ? craps.point : 'COME-OUT ROLL'}</b></div><p class="casino-result" role="status">${escapeHtml(craps.message)}</p>
      <div class="casino-action-row">${renderCasinoBetControl(craps, craps.active)}<button class="button button-primary" data-action="roll-craps" ${!craps.active && state.casinoBalance < craps.bet ? 'disabled' : ''}>${craps.active ? `Roll for ${craps.point}` : 'Roll dice'}</button></div>
    </div>`;
}

function renderPokerNight() {
  const game = state.pokerGame;
  if (state.pokerRoomInviteId && !game && !state.pokerRoomId) {
    return `<div class="poker-lobby"><div class="eyebrow">YOU’RE INVITED</div><h2>Join Poker Night</h2><p>Enter a name to take a seat at this Texas Hold’em table.</p><form id="join-poker-room-form" class="join-room-form"><label for="join-poker-name">Your player name</label><input id="join-poker-name" name="name" maxlength="20" placeholder="e.g. Alex" autocomplete="nickname" required><button class="button button-primary" type="submit">Join table ${icon('arrow', 15)}</button></form><p class="room-wait-message">${escapeHtml(state.pokerRoomStatus)}</p></div>`;
  }
  if (!game) {
    if (state.pokerRoomId) {
      return `<div class="poker-lobby"><div class="eyebrow">POKER NIGHT</div><h2>Connecting to table…</h2><p>${escapeHtml(state.pokerRoomStatus || 'Waiting for the host.')}</p></div>`;
    }
    return `<div class="poker-lobby"><div class="eyebrow">TEXAS HOLD’EM · 2–8 SEATS</div><h2>Join the table.</h2><p>Create an invite-only online table for friends. Start when everyone is ready; bots fill any empty seats. Each player gets 1,000 free tournament chips, separate from casino credits.</p><button class="button button-primary" data-action="create-poker-room" ${!isFirebaseConfigured ? 'disabled title="Configure Firebase to enable online rooms"' : ''}>Create online table ${icon('arrow', 15)}</button>${state.pokerRoomStatus ? `<p class="room-wait-message">${escapeHtml(state.pokerRoomStatus)}</p>` : ''}</div>`;
  }

  const mine = game.players.find((player) => player.id === state.pokerPlayerId);
  const currentPlayer = game.players.find((player) => player.id === game.turnId);
  const privateCards = game.showdownHands?.[state.pokerPlayerId] ?? state.pokerPrivateCards;
  const toCall = mine ? Math.max(0, game.currentBet - mine.roundBet) : 0;
  const maxTotal = mine ? mine.roundBet + mine.stack : 0;
  const minRaise = getPokerMinimumRaise(game);
  const myTurn = game.status === 'playing' && game.turnId === state.pokerPlayerId;
  const canRaise = myTurn && game.canRaise.includes(state.pokerPlayerId) && maxTotal > game.currentBet;
  const raiseTarget = Math.min(maxTotal, Math.max(minRaise, game.currentBet + 1));
  const tableCards = (cards) => cards.map((card) => `<span class="poker-card ${card.suit === '♥' || card.suit === '♦' ? 'red-card' : ''}">${cardLabel(card)}</span>`).join('');
  const shownCommunity = tableCards(game.community);
  const ownCards = tableCards(privateCards);
  const players = game.players.map((player, index) => {
    const revealed = game.showdownHands?.[player.id];
    const cards = player.folded ? 'Folded' : revealed ? tableCards(revealed) : player.id === state.pokerPlayerId ? ownCards : '<span class="poker-card-back">🂠 🂠</span>';
    return `<div class="poker-seat-position seat-position-${index + 1}"><div class="poker-seat ${player.id === game.turnId ? 'active' : ''} ${player.folded ? 'folded' : ''}"><b>${escapeHtml(player.name)}${player.id === state.pokerPlayerId ? ' (you)' : ''}</b><span>${player.kind === 'bot' ? 'Bot' : 'Player'} · 🪙 ${player.stack.toLocaleString()}</span><div class="poker-seat-cards">${cards || 'Cards dealt at hand start'}</div>${player.allIn ? '<small>All-in</small>' : ''}</div>${player.roundBet > 0 ? `<span class="poker-seat-bet">🪙 ${player.roundBet.toLocaleString()}</span>` : ''}</div>`;
  }).join('');
  const lobby = game.status === 'waiting'
    ? `<div class="poker-lobby"><div class="eyebrow">INVITE FRIENDS</div><h2>Table is open</h2><p>Share the invite and start when your friends have joined. Empty seats fill with bots when the game begins.</p><div class="poker-lobby-actions"><button class="button button-outline" data-action="copy-poker-invite">${icon('users', 15)} Copy invite link</button>${state.pokerRoomHost ? `<button class="button button-primary" data-action="start-poker-table">Start with bots ${icon('arrow', 15)}</button>` : ''}<button class="skip-buy" data-action="leave-poker-room">Leave table</button></div><p class="room-wait-message">${escapeHtml(state.pokerRoomStatus || 'Waiting for players…')}</p></div>`
    : '';
  const actions = myTurn
    ? `<div class="poker-actions"><button class="button button-outline" data-action="poker-fold">Fold</button><button class="button button-outline" data-action="${toCall ? 'poker-call' : 'poker-check'}">${toCall ? `Call 🪙 ${Math.min(toCall, mine.stack)}` : 'Check'}</button>${canRaise && minRaise <= maxTotal ? `<label class="poker-raise-field">Raise total to <input id="poker-raise-amount" type="number" min="${minRaise}" max="${maxTotal}" step="1" value="${raiseTarget}"></label><button class="button button-outline" data-action="poker-raise">Raise</button>` : ''}${canRaise && maxTotal > game.currentBet ? `<button class="button button-primary" data-action="poker-all-in">All-in · 🪙 ${mine.stack}</button>` : ''}</div>`
    : game.status === 'playing'
      ? `<p class="room-wait-message">${currentPlayer ? `${escapeHtml(currentPlayer.name)} is ${currentPlayer.kind === 'bot' ? 'thinking' : 'to act'}…` : 'Waiting for the next action…'}</p>`
      : '';
  const nextHand = game.status === 'between-hands' && state.pokerRoomHost
    ? '<button class="button button-primary" data-action="next-poker-hand">Deal next hand</button>'
    : '';
  const tablePot = game.pot || game.lastPot || 0;
  return `<div class="poker-room-banner"><div><span class="room-status-dot"></span><b>Online Hold’em</b><span>Hand ${game.handNumber} · ${game.status === 'waiting' ? 'Lobby' : game.status === 'complete' ? 'Tournament complete' : game.street}</span></div><button class="button button-outline button-small" data-action="copy-poker-invite">${icon('users', 14)} Invite</button><button class="skip-buy" data-action="leave-poker-room">Leave</button><span class="room-status-copy">${escapeHtml(state.pokerRoomStatus)}</span></div>${lobby}<div class="poker-table"><div class="poker-felt blackjack-table"><div class="poker-pot"><span>TOTAL POT</span><b>🪙 ${tablePot.toLocaleString()}</b></div><div class="poker-community">${shownCommunity || '<span class="poker-card-placeholder">Community cards appear here</span>'}</div><p class="poker-message">${escapeHtml(game.message)}</p><div class="poker-seats">${players}</div></div><div class="poker-player-area"><span class="eyebrow">${myTurn ? 'YOUR TURN' : mine ? 'YOUR HAND' : 'TABLE'}</span><div class="poker-own-cards">${ownCards || '<span class="poker-card-placeholder">Your hole cards appear when the hand starts.</span>'}</div>${actions}${nextHand}${game.status === 'complete' ? '<p class="room-wait-message">Tournament complete.</p>' : ''}</div></div>${game.status !== 'waiting' ? '<p class="casino-disclaimer">Free table chips only. Poker stacks never change your casino balance.</p>' : ''}`;
}

function renderCasinoBetControl(gameState, locked = false) {
  const bet = locked ? gameState.roundBet : gameState.bet;
  return `<div class="bet-control"><span>BET</span><button data-action="casino-bet-down" ${locked || gameState.bet <= 10 || state.casinoBalance < 10 ? 'disabled' : ''} aria-label="Decrease bet">−</button><b>🪙 ${bet}</b><button data-action="casino-bet-up" ${locked || gameState.bet >= 500 || gameState.bet + 10 > state.casinoBalance ? 'disabled' : ''} aria-label="Increase bet">+</button></div>`;
}

function renderGame() {
  if (state.boardRoomInviteId && !state.boardRoom) return renderBoardRoomJoin();
  if (state.game === 'tycoon') return renderTycoon();
  if (state.game === 'yahtzee') return renderYahtzee();
  if (state.game === 'chess') return renderChess();
  if (state.game === 'checkers') return renderCheckers();
  if (state.game === 'pool') return renderPool();
  const game = games.find((item) => item.id === state.game);
  return `<section class="coming-soon"><button class="back-link" data-page="boards">← Back to games</button><div class="game-emoji lavender">${game?.icon ?? '🎲'}</div><h1>${game?.title ?? 'Game'}</h1><p>This game is on its way. In the meantime, try Property Tycoon or Yahtzee.</p><button class="button button-primary" data-action="start-game" data-game="tycoon">Play Property Tycoon</button></section>`;
}

function renderBoardRoomPanel() {
  const room = state.boardRoom;
  if (room) {
    return `<div class="room-banner"><div><span class="room-status-dot"></span><b>Online ${escapeHtml(games.find((game) => game.id === room.gameId)?.title ?? 'game')} room</b><span>${room.players.length} player${room.players.length === 1 ? '' : 's'}</span></div><button class="button button-outline button-small" data-action="copy-board-invite">${icon('users', 14)} Copy invite link</button><button class="skip-buy" data-action="leave-board-room">Leave room</button><span class="room-code">${escapeHtml(room.id)}</span><span class="room-status-copy">${escapeHtml(state.boardRoomStatus || room.players.map((player) => player.name).join(' · '))}</span></div>`;
  }
  return `<div class="online-prompt"><span class="online-prompt-icon">${icon('users', 20)}</span><div><b>Want to play with a friend?</b><span>Create an invite room and share the link. Everyone can play from their own device.</span></div><button class="button button-outline button-small" data-action="create-board-room" ${!isFirebaseConfigured ? 'disabled title="Configure Firebase to enable online rooms"' : ''}>Create online room ${icon('arrow', 14)}</button></div>${!isFirebaseConfigured ? '<p class="online-config-note">Online rooms need Firebase configured in <code>.env</code>.</p>' : ''}`;
}

function renderBoardRoomJoin() {
  const game = games.find((item) => item.id === state.game);
  return `<section class="coming-soon room-join"><button class="back-link" data-page="boards">← Back to games</button><div class="game-emoji ${game?.color ?? 'mint'}">${game?.icon ?? '🎲'}</div><div class="eyebrow">YOU’RE INVITED</div><h1>Join ${escapeHtml(game?.title ?? 'game')}</h1><p>Enter your name to join the room. A Firebase connection is needed to play online.</p><form id="join-board-room-form" class="join-room-form"><label for="join-board-room-name">Your player name</label><input id="join-board-room-name" name="name" maxlength="20" placeholder="e.g. Alex" autocomplete="nickname" required ${!isFirebaseConfigured ? 'disabled' : ''}><button class="button button-primary" type="submit" ${!isFirebaseConfigured ? 'disabled' : ''}>Join game ${icon('arrow', 15)}</button></form>${!isFirebaseConfigured ? '<div class="config-notice"><b>Online play isn’t connected yet</b><span>The room invite will work after the owner configures Firebase Auth and Realtime Database. See the setup steps in README.</span></div>' : ''}<p class="room-wait-message">${escapeHtml(state.boardRoomStatus)}</p></section>`;
}

function renderChess() {
  const game = state.chess ?? new Chess();
  const board = game.board();
  const legalMoves = state.chessSelected
    ? game.moves({ square: state.chessSelected, verbose: true })
    : [];
  const chessPlayers = state.boardRoom?.players ?? [];
  const sideToMove = game.turn() === 'w' ? 0 : 1;
  let status = state.chessMessage || `${chessPlayers[sideToMove]?.name ?? (game.turn() === 'w' ? 'White' : 'Black')} to move.`;
  if (game.isCheckmate()) status = `Checkmate — ${game.turn() === 'w' ? 'Black' : 'White'} wins!`;
  else if (game.isStalemate()) status = 'Stalemate — the game is a draw.';
  else if (game.isDraw()) status = 'Draw.';
  else if (game.isCheck()) status = `${game.turn() === 'w' ? 'White' : 'Black'} is in check.`;
  const pieceGlyphs = { wk: '♔', wq: '♕', wr: '♖', wb: '♗', wn: '♘', wp: '♙', bk: '♚', bq: '♛', br: '♜', bb: '♝', bn: '♞', bp: '♟' };
  const squares = board.flatMap((rank, row) => rank.map((piece, col) => {
    const square = `${'abcdefgh'[col]}${8 - row}`;
    const destination = legalMoves.some((move) => move.to === square);
    const isSelected = state.chessSelected === square;
    const checkedKing = piece?.type === 'k' && piece.color === game.turn() && game.isCheck();
    return `<button class="chess-square ${(row + col) % 2 ? 'dark' : 'light'} ${isSelected ? 'selected' : ''} ${destination ? 'legal-move' : ''} ${checkedKing ? 'checked-king' : ''}" data-action="chess-square" data-square="${square}" aria-label="${square}${piece ? ` ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ''}">${piece ? `<span class="chess-piece ${piece.color === 'w' ? 'white-piece' : 'black-piece'}">${pieceGlyphs[piece.color + piece.type]}</span>` : ''}${destination && !piece ? '<span class="move-dot"></span>' : ''}${row === 7 ? `<span class="file-label">${'abcdefgh'[col]}</span>` : ''}${col === 0 ? `<span class="rank-label">${8 - row}</span>` : ''}</button>`;
  })).join('');
  return `<section class="game-page"><div class="game-page-head"><div><button class="back-link" data-page="boards">← Back to games</button><div class="eyebrow">CLASSIC STRATEGY</div><h1>Chess</h1><p>Two players, one board. Select a piece, then a highlighted square.</p></div><div class="game-stats"><span>TO MOVE</span><b>${game.turn() === 'w' ? '♙ White' : '♟ Black'}</b><small>${game.history().length} half-moves played</small></div></div>${renderBoardRoomPanel()}<div class="chess-layout"><div class="chess-board" role="grid" aria-label="Chess board">${squares}</div><aside class="chess-side"><div class="turn-card"><div class="eyebrow">GAME STATUS</div><h2>${game.isGameOver() ? 'Game over.' : 'Your move.'}</h2><p>${escapeHtml(status)}</p><button class="button button-primary full-button" data-action="new-chess">New game</button><div class="turn-note">${state.boardRoom ? 'Make a move when it is your side’s turn. Your friend will see the board update.' : 'Local two-player chess. Pawns reaching the last rank promote to a queen.'}</div></div></aside></div></section>`;
}

function moveChessSquare(square) {
  const game = state.chess;
  if (!game || game.isGameOver()) return;
  const turnIndex = game.turn() === 'w' ? 0 : 1;
  if (!canUseBoardRoomTurn(turnIndex)) return;
  if (state.chessSelected) {
    const legalMove = game.moves({ square: state.chessSelected, verbose: true }).find((move) => move.to === square);
    if (legalMove) {
      if (state.boardRoom) {
        performBoardGameAction({ type: 'chess-move', from: state.chessSelected, to: square });
      } else {
        try {
          game.move({ from: state.chessSelected, to: square, promotion: 'q' });
          state.chessMessage = game.isCheckmate() ? 'Checkmate!' : game.isCheck() ? 'Check!' : '';
        } catch {
          state.chessMessage = 'That move is not legal.';
        }
      }
      state.chessSelected = null;
      return;
    }
  }
  const piece = game.get(square);
  state.chessSelected = piece?.color === game.turn() ? square : null;
  state.chessMessage = '';
}

function createCheckers() {
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      if ((row + col) % 2 === 1) board[row][col] = 'b';
    }
  }
  for (let row = 5; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      if ((row + col) % 2 === 1) board[row][col] = 'r';
    }
  }
  return { board, turn: 'r', selected: null, mustContinue: false, finished: false, message: 'Red moves first. Jump opponents to capture them.' };
}

function checkersMoves(game, row, col, capturesOnly = false) {
  const piece = game.board[row][col];
  if (!piece) return [];
  const king = piece === piece.toUpperCase();
  const directions = king ? [-1, 1] : [piece.toLowerCase() === 'r' ? -1 : 1];
  const moves = [];
  for (const dr of directions) {
    for (const dc of [-1, 1]) {
      const nextRow = row + dr;
      const nextCol = col + dc;
      if (!capturesOnly && game.board[nextRow]?.[nextCol] === null) {
        moves.push({ row: nextRow, col: nextCol, capture: null });
      }
      const jumpRow = row + dr * 2;
      const jumpCol = col + dc * 2;
      const jumpedPiece = game.board[nextRow]?.[nextCol];
      if (
        jumpedPiece &&
        jumpedPiece.toLowerCase() !== piece.toLowerCase() &&
        game.board[jumpRow]?.[jumpCol] === null
      ) {
        moves.push({ row: jumpRow, col: jumpCol, capture: { row: nextRow, col: nextCol } });
      }
    }
  }
  return moves;
}

function allCheckersMoves(game, player = game.turn) {
  const pieces = [];
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const piece = game.board[row][col];
      if (piece?.toLowerCase() === player) pieces.push({ row, col, moves: checkersMoves(game, row, col) });
    }
  }
  const captures = pieces.flatMap((piece) => piece.moves.filter((move) => move.capture));
  return captures.length ? pieces.map((piece) => ({ ...piece, moves: piece.moves.filter((move) => move.capture) })).filter((piece) => piece.moves.length) : pieces.filter((piece) => piece.moves.length);
}

function renderCheckers() {
  const game = state.checkers ?? createCheckers();
  const available = game.mustContinue
    ? [{ row: game.selected.row, col: game.selected.col, moves: checkersMoves(game, game.selected.row, game.selected.col, true) }]
    : allCheckersMoves(game);
  const validTargets = available.find((piece) => piece.row === game.selected?.row && piece.col === game.selected?.col)?.moves ?? [];
  const legalRows = available.map((piece) => `${piece.row},${piece.col}`);
  const glyph = { r: '●', R: '♔', b: '●', B: '♔' };
  const cells = game.board.flatMap((rank, row) => rank.map((piece, col) => {
    const selected = game.selected?.row === row && game.selected?.col === col;
    const target = validTargets.some((move) => move.row === row && move.col === col);
    const canSelect = legalRows.includes(`${row},${col}`);
    return `<button class="checkers-square ${(row + col) % 2 ? 'checkers-dark' : 'checkers-light'} ${selected ? 'selected' : ''} ${target ? 'legal-move' : ''}" data-action="checkers-square" data-row="${row}" data-col="${col}" aria-label="Row ${8 - row}, column ${col + 1}">${piece ? `<span class="checker-piece ${piece.toLowerCase() === 'r' ? 'red-checker' : 'black-checker'} ${piece === piece.toUpperCase() ? 'king' : ''}">${glyph[piece]}</span>` : ''}${target && !piece ? '<span class="move-dot"></span>' : ''}${canSelect && !game.finished && !piece ? '<span class="select-hint"></span>' : ''}</button>`;
  })).join('');
  const turnName = game.turn === 'r' ? 'Red' : 'Black';
  return `<section class="game-page"><div class="game-page-head"><div><button class="back-link" data-page="boards">← Back to games</button><div class="eyebrow">CLASSIC STRATEGY</div><h1>Checkers</h1><p>Move diagonally, jump to capture, and crown kings at the far edge.</p></div><div class="game-stats"><span>TO MOVE</span><b>${game.turn === 'r' ? '🔴 Red' : '⚫ Black'}</b><small>${state.boardRoom ? escapeHtml(state.boardRoom.players[game.turn === 'r' ? 0 : 1]?.name ?? 'Waiting for player') : 'Local two-player game'}</small></div></div>${renderBoardRoomPanel()}<div class="chess-layout"><div class="checkers-board" role="grid" aria-label="Checkers board">${cells}</div><aside class="chess-side"><div class="turn-card"><div class="eyebrow">GAME STATUS</div><h2>${game.finished ? 'Game over.' : `${turnName} to move.`}</h2><p>${escapeHtml(game.message)}</p><button class="button button-primary full-button" data-action="new-checkers">New game</button><div class="turn-note">Captures are mandatory. Chain jumps continue with the same piece. Crowned kings move both ways.</div></div></aside></div></section>`;
}

function moveCheckersSquare(row, col) {
  const game = state.checkers;
  if (!game || game.finished) return;
  if (game.selected) {
    const possible = checkersMoves(game, game.selected.row, game.selected.col, game.mustContinue);
    const move = possible.find((candidate) => candidate.row === row && candidate.col === col);
    if (move) {
      const piece = game.board[game.selected.row][game.selected.col];
      game.board[row][col] = piece;
      game.board[game.selected.row][game.selected.col] = null;
      if (move.capture) game.board[move.capture.row][move.capture.col] = null;
      if ((piece === 'r' && row === 0) || (piece === 'b' && row === 7)) game.board[row][col] = piece.toUpperCase();
      const followup = move.capture ? checkersMoves(game, row, col, true) : [];
      if (followup.length) {
        game.selected = { row, col };
        game.mustContinue = true;
        game.message = 'Jump again with the same piece.';
        return;
      }
      game.turn = game.turn === 'r' ? 'b' : 'r';
      game.selected = null;
      game.mustContinue = false;
      const remaining = game.board.flat().filter((candidate) => candidate?.toLowerCase() === game.turn);
      if (!remaining.length || !allCheckersMoves(game).length) {
        game.finished = true;
        game.message = `${game.turn === 'r' ? 'Black' : 'Red'} wins!`;
      } else {
        game.message = `${game.turn === 'r' ? 'Red' : 'Black'} to move.`;
      }
      return;
    }
  }
  if (!game.mustContinue) {
    const allowed = allCheckersMoves(game);
    const piece = game.board[row][col];
    game.selected = piece?.toLowerCase() === game.turn && allowed.some((candidate) => candidate.row === row && candidate.col === col)
      ? { row, col }
      : null;
    game.message = game.selected ? `${game.turn === 'r' ? 'Red' : 'Black'}: choose a highlighted square.` : `${game.turn === 'r' ? 'Red' : 'Black'} to move.`;
  }
}

function createPool() {
  const balls = [{ number: 0, x: 190, y: 200, vx: 0, vy: 0, color: '#fff' }];
  const colors = ['#e9c547', '#3778bb', '#c84336', '#744d96', '#ed7e29', '#3e8b57', '#8d3549', '#242424', '#ead6a4', '#e9c547', '#3778bb', '#c84336', '#744d96', '#ed7e29', '#3e8b57', '#8d3549'];
  const rackNumbers = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
  let index = 0;
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col <= row; col += 1) {
      const number = rackNumbers[index];
      balls.push({ number, x: 515 + row * 18, y: 200 + (col - row / 2) * 21, vx: 0, vy: 0, color: colors[number - 1] });
      index += 1;
    }
  }
  return { balls, turn: 0, groups: [null, null], aiming: false, aimPoint: null, moving: false, message: 'Player 1 breaks. Drag back from the cue ball to aim and shoot.', winner: null };
}

function renderPool() {
  const game = state.pool ?? createPool();
  const playerName = game.winner ? `Player ${game.winner + 1} wins!` : `Player ${game.turn + 1}’s turn`;
  const groups = game.groups.map((group) => group === 'solids' ? 'Solids' : group === 'stripes' ? 'Stripes' : '—');
  return `<section class="game-page"><div class="game-page-head"><div><button class="back-link" data-page="boards">← Back to games</button><div class="eyebrow">AIM, SHOOT, AND SINK</div><h1>Pool</h1><p>Two-player 8-ball. Pull back from the cue ball and release to shoot.</p></div><div class="game-stats"><span>AT THE TABLE</span><b>${escapeHtml(playerName)}</b><small>${state.boardRoom?.players[game.turn]?.name ?? `Player ${game.turn + 1}`} · P1 ${groups[0]} · P2 ${groups[1]}</small></div></div>${renderBoardRoomPanel()}<div class="pool-layout"><div class="pool-table-wrap"><canvas id="pool-canvas" class="pool-canvas" width="760" height="400" aria-label="Pool table; drag from the cue ball to aim and shoot"></canvas></div><aside class="chess-side"><div class="turn-card"><div class="eyebrow">8-BALL</div><h2>${escapeHtml(playerName)}</h2><p>${escapeHtml(game.message)}</p><button class="button button-primary full-button" data-action="new-pool">New game</button><div class="turn-note">Pocket a solid or stripe to claim that group. Clear yours, then sink the 8 ball to win. Scratching the cue ball hands over the turn.</div></div></aside></div><p class="pool-hint">On mobile, drag from the cue ball to set your aim and power.</p></section>`;
}

function bindPoolCanvas() {
  if (state.game !== 'pool') return;
  const canvas = app.querySelector('#pool-canvas');
  const game = state.pool;
  if (!canvas || !game) return;
  const pointFromEvent = (event) => {
    const bounds = canvas.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * canvas.width / bounds.width, y: (event.clientY - bounds.top) * canvas.height / bounds.height };
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (game.moving || game.winner !== null || !canUseBoardRoomTurn(game.turn)) return;
    game.aiming = true;
    game.aimPoint = pointFromEvent(event);
    canvas.setPointerCapture(event.pointerId);
    drawPoolTable(canvas, game);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!game.aiming) return;
    game.aimPoint = pointFromEvent(event);
    drawPoolTable(canvas, game);
  });
  canvas.addEventListener('pointerup', (event) => {
    if (!game.aiming) return;
    game.aiming = false;
    const point = pointFromEvent(event);
    game.aimPoint = null;
    if (state.boardRoom) performBoardGameAction({ type: 'pool-shot', point });
    else shootPool(game, point, canvas);
  });
  canvas.addEventListener('pointercancel', () => {
    game.aiming = false;
    game.aimPoint = null;
    drawPoolTable(canvas, game);
  });
  drawPoolTable(canvas, game);
}

function drawPoolTable(canvas, game) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const width = canvas.width;
  const height = canvas.height;
  context.clearRect(0, 0, width, height);
  context.fillStyle = '#73523a';
  roundRect(context, 0, 0, width, height, 23);
  context.fill();
  context.fillStyle = '#236549';
  roundRect(context, 23, 23, width - 46, height - 46, 18);
  context.fill();
  context.strokeStyle = '#7eb08e';
  context.lineWidth = 2;
  context.strokeRect(39, 39, width - 78, height - 78);
  const pockets = [[34, 34], [width - 34, 34], [34, height - 34], [width - 34, height - 34], [29, height / 2], [width - 29, height / 2]];
  pockets.forEach(([x, y]) => {
    context.beginPath();
    context.arc(x, y, 16, 0, Math.PI * 2);
    context.fillStyle = '#161a18';
    context.fill();
  });
  if (game.aiming && game.aimPoint && !game.moving) {
    const cue = game.balls.find((ball) => ball.number === 0);
    if (cue) {
      const dx = cue.x - game.aimPoint.x;
      const dy = cue.y - game.aimPoint.y;
      const length = Math.hypot(dx, dy) || 1;
      const scale = Math.min(1, 180 / length);
      context.beginPath();
      context.moveTo(cue.x, cue.y);
      context.lineTo(cue.x + dx / length * 155 * scale, cue.y + dy / length * 155 * scale);
      context.setLineDash([6, 6]);
      context.strokeStyle = '#fff8';
      context.lineWidth = 2;
      context.stroke();
      context.setLineDash([]);
    }
  }
  game.balls.forEach((ball) => drawPoolBall(context, ball));
}

function drawPoolBall(context, ball) {
  context.beginPath();
  context.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
  context.fillStyle = ball.number >= 9 ? '#f5f0e2' : ball.color;
  context.fill();
  if (ball.number >= 9) {
    context.save();
    context.beginPath();
    context.rect(ball.x - 9, ball.y - 4, 18, 8);
    context.clip();
    context.beginPath();
    context.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
    context.fillStyle = ball.color;
    context.fill();
    context.restore();
  }
  context.strokeStyle = '#ffffff88';
  context.lineWidth = 1;
  context.stroke();
  if (ball.number > 0) {
    context.beginPath();
    context.arc(ball.x, ball.y, 4, 0, Math.PI * 2);
    context.fillStyle = '#fff';
    context.fill();
    context.fillStyle = '#242a28';
    context.font = '6px sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(String(ball.number), ball.x, ball.y);
  }
}

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function shootPool(game, aimPoint, canvas) {
  const cue = game.balls.find((ball) => ball.number === 0);
  if (!cue) return;
  const dx = cue.x - aimPoint.x;
  const dy = cue.y - aimPoint.y;
  const length = Math.hypot(dx, dy);
  if (length < 8) {
    drawPoolTable(canvas, game);
    return;
  }
  const power = Math.min(13, length * 0.075);
  cue.vx = dx / length * power;
  cue.vy = dy / length * power;
  game.moving = true;
  game.message = `Player ${game.turn + 1} takes a shot.`;
  const potted = [];
  let scratched = false;
  const pockets = [[34, 34], [726, 34], [34, 366], [726, 366], [29, 200], [731, 200]];
  const animate = () => {
    if (!game.moving || state.pool !== game || (state.game !== 'pool' && !state.boardRoom)) return;
    const bounds = { minX: 48, maxX: 712, minY: 48, maxY: 352 };
    for (const ball of game.balls) {
      ball.x += ball.vx;
      ball.y += ball.vy;
      ball.vx *= 0.986;
      ball.vy *= 0.986;
      if (Math.abs(ball.vx) < 0.035) ball.vx = 0;
      if (Math.abs(ball.vy) < 0.035) ball.vy = 0;
      const nearPocket = pockets.some(([x, y]) => Math.hypot(ball.x - x, ball.y - y) < 30);
      if (!nearPocket) {
        if (ball.x < bounds.minX + 9) { ball.x = bounds.minX + 9; ball.vx = Math.abs(ball.vx) * 0.82; }
        if (ball.x > bounds.maxX - 9) { ball.x = bounds.maxX - 9; ball.vx = -Math.abs(ball.vx) * 0.82; }
        if (ball.y < bounds.minY + 9) { ball.y = bounds.minY + 9; ball.vy = Math.abs(ball.vy) * 0.82; }
        if (ball.y > bounds.maxY - 9) { ball.y = bounds.maxY - 9; ball.vy = -Math.abs(ball.vy) * 0.82; }
      }
    }
    for (let i = 0; i < game.balls.length; i += 1) {
      for (let j = i + 1; j < game.balls.length; j += 1) {
        collidePoolBalls(game.balls[i], game.balls[j]);
      }
    }
    for (let index = game.balls.length - 1; index >= 0; index -= 1) {
      const ball = game.balls[index];
      if (pockets.some(([x, y]) => Math.hypot(ball.x - x, ball.y - y) < 25)) {
        if (ball.number === 0) scratched = true;
        else potted.push(ball.number);
        game.balls.splice(index, 1);
      }
    }
    drawPoolTable(canvas, game);
    if (game.balls.some((ball) => Math.abs(ball.vx) > 0 || Math.abs(ball.vy) > 0)) {
      window.requestAnimationFrame(animate);
    } else {
      finishPoolShot(game, potted, scratched);
    }
  };
  window.requestAnimationFrame(animate);
}

function collidePoolBalls(first, second) {
  const dx = second.x - first.x;
  const dy = second.y - first.y;
  const distance = Math.hypot(dx, dy);
  const minimum = 18;
  if (!distance || distance >= minimum) return;
  const nx = dx / distance;
  const ny = dy / distance;
  const overlap = (minimum - distance) / 2;
  first.x -= nx * overlap;
  first.y -= ny * overlap;
  second.x += nx * overlap;
  second.y += ny * overlap;
  const relative = (first.vx - second.vx) * nx + (first.vy - second.vy) * ny;
  if (relative > 0) {
    first.vx -= relative * nx;
    first.vy -= relative * ny;
    second.vx += relative * nx;
    second.vy += relative * ny;
  }
}

function finishPoolShot(game, potted, scratched) {
  game.moving = false;
  const groupOf = (number) => number >= 1 && number <= 7 ? 'solids' : number >= 9 ? 'stripes' : null;
  const eightSunk = potted.includes(8);
  const objectBalls = potted.filter((number) => number !== 8);
  if (game.groups[game.turn] === null && objectBalls.length) {
    game.groups[game.turn] = groupOf(objectBalls[0]);
    game.groups[1 - game.turn] = game.groups[game.turn] === 'solids' ? 'stripes' : 'solids';
  }
  if (eightSunk) {
    const ownGroup = game.groups[game.turn];
    const remaining = ownGroup ? game.balls.some((ball) => groupOf(ball.number) === ownGroup) : true;
    game.winner = scratched || remaining ? 1 - game.turn : game.turn;
    game.message = scratched ? 'Cue ball scratched on the 8 — game over.' : remaining ? 'The 8 ball went down too early — game over.' : `Player ${game.winner + 1} sank the 8 ball and wins!`;
  } else {
    const ownGroup = game.groups[game.turn];
    const pottedOwn = ownGroup ? objectBalls.some((number) => groupOf(number) === ownGroup) : objectBalls.length > 0;
    if (scratched) {
      game.balls.push({ number: 0, x: 190, y: 200, vx: 0, vy: 0, color: '#fff' });
      game.turn = 1 - game.turn;
      game.message = `Cue ball scratched. Player ${game.turn + 1} shoots.`;
    } else if (pottedOwn) {
      game.message = `Nice shot! Player ${game.turn + 1} stays at the table.`;
    } else {
      game.turn = 1 - game.turn;
      game.message = `Player ${game.turn + 1} is up.`;
    }
  }
  render();
  publishBoardRoomSnapshot();
}

function renderTycoon() {
  if (state.roomInviteId && !state.tycoon) return renderTycoonJoin();
  const game = state.tycoon ?? createTycoon();
  const currentPlayer = game.players[game.turnIndex];
  const myPlayer = game.players.find((player) => player.id === state.playerId);
  const myTurn = !game.ended && currentPlayer?.id === state.playerId;
  const ownedCount = Object.values(game.owned).filter((owner) => owner === state.playerId).length;
  const viewedPlayer = game.players.find((player) => player.id === state.tycoonPanel?.playerId);
  const tradeTarget = game.players.find((player) => player.id === state.tycoonPanel?.targetId);
  return `<section class="game-page"><div class="game-page-head"><div><button class="back-link" data-page="boards">← Back to games</button><div class="eyebrow">CLASSIC PROPERTY TRADING</div><h1>Property <span>Tycoon</span></h1><p>Play the complete 40-space classic U.S. property board.</p></div><div class="game-stats"><span>YOUR CASH</span><b>🪙 ${(myPlayer?.cash ?? 1500).toLocaleString()}</b><small>Properties: ${ownedCount}</small></div></div>
    ${game.mode === 'online' ? `<div class="room-banner"><div><span class="room-status-dot"></span><b>Online room</b><span>${game.players.filter((player) => player.kind === 'human').length} player${game.players.filter((player) => player.kind === 'human').length === 1 ? '' : 's'} · bots fill open seats</span></div><button class="button button-outline button-small" data-action="copy-invite">${icon('users', 14)} Copy invite link</button><button class="skip-buy" data-action="leave-room">Leave room</button><span class="room-code">${escapeHtml(state.roomId ?? '')}</span><span class="room-status-copy">${escapeHtml(state.roomStatus)}</span></div>` : `<div class="online-prompt"><span class="online-prompt-icon">${icon('users', 20)}</span><div><b>Want to play with friends?</b><span>Create an invite room. Friends can join from another device; bots fill the remaining seats.</span></div><button class="button button-outline button-small" data-action="create-room" ${!isFirebaseConfigured ? 'disabled title="Configure Firebase to enable online rooms"' : ''}>Create online room ${icon('arrow', 14)}</button></div>${!isFirebaseConfigured ? '<p class="online-config-note">Online rooms need Firebase configured in <code>.env</code>.</p>' : ''}`}
    <div class="tycoon-layout"><div class="tycoon-board">${tycoonSpaces.map((tile, index) => {
    const ownerId = game.owned[index];
    const owner = game.players.find((player) => player.id === ownerId);
    const playersHere = game.players.filter((player) => player.position === index);
    const position = boardGridPosition(index);
    const tileColor = tile.group ? propertyGroupColors[tile.group] : '';
    const sideClass = index === 0 || index === 10 || index === 20 || index === 30 ? 'corner' : index < 10 ? 'bottom-side' : index < 20 ? 'left-side' : index < 30 ? 'top-side' : 'right-side';
    const displayName = tile.name;
    return `<div class="property-tile ${tile.type} ${sideClass} ${playersHere.length ? 'player-here' : ''} ${owner ? 'owned' : ''}" style="grid-row:${position.row};grid-column:${position.col};--tile-color:${tileColor}" title="${escapeHtml(tile.name)}">${tile.group ? '<span class="tile-color"></span>' : ''}${tile.icon ? `<span class="tile-icon">${tile.icon}</span>` : ''}<b>${escapeHtml(displayName)}</b>${tile.price ? `<small>${tile.type === 'property' ? '🪙 ' : ''}${tile.price}</small>` : tile.type === 'tax' ? `<small>Pay 🪙 ${tile.amount}</small>` : ''}${owner ? `<span class="owner-dot">${escapeHtml(owner.name)}</span>` : ''}${playersHere.map((player, markerIndex) => `<span class="player-marker ${player.kind === 'bot' ? 'bot-marker' : ''}" style="left:${5 + markerIndex * 12}px" title="${escapeHtml(player.name)}">●</span>`).join('')}</div>`;
  }).join('')}<div class="tycoon-center"><span class="center-icon">🎲</span><b>PROPERTY TYCOON</b><span>${escapeHtml(game.message)}</span><div class="dice-result">${game.lastRoll?.length ? `🎲 ${game.lastRoll.join(' + ')} = ${game.lastRoll.reduce((sum, roll) => sum + roll, 0)}` : 'Classic 40-space board'}</div></div></div>
    <div class="tycoon-player-panel"><div class="tycoon-player-heading"><div class="eyebrow">PLAYERS</div><span>${game.ended ? 'Game over' : `${escapeHtml(currentPlayer?.name ?? 'Waiting')} is playing now`}</span></div><div class="tycoon-player-cards">${game.players.map((player) => {
    const playerProperties = Object.values(game.owned).filter((owner) => owner === player.id).length;
    return `<article class="tycoon-player-card ${player.id === currentPlayer?.id ? 'active' : ''}"><div class="tycoon-player-name"><span class="player-dot ${player.kind === 'bot' ? 'bot' : ''}"></span><b>${escapeHtml(player.name)}${player.id === state.playerId ? ' (you)' : ''}</b></div><span class="tycoon-player-summary">🪙 ${player.cash.toLocaleString()} · ${playerProperties} propert${playerProperties === 1 ? 'y' : 'ies'}${player.id === currentPlayer?.id ? ' · Playing now' : ''}</span><div class="tycoon-player-actions"><button class="button button-outline button-small" data-action="tycoon-properties" data-player-id="${escapeHtml(player.id)}">Properties</button><button class="button button-outline button-small" data-action="tycoon-trade" data-player-id="${escapeHtml(player.id)}" ${player.id === state.playerId || game.ended ? 'disabled' : ''}>Trade</button></div></article>`;
  }).join('')}</div>
    ${state.tycoonPanel?.type === 'properties' && viewedPlayer ? `<div class="tycoon-detail-panel"><div class="tycoon-detail-heading"><div><div class="eyebrow">PROPERTY PORTFOLIO</div><h3>${escapeHtml(viewedPlayer.name)}’s properties</h3></div><button class="skip-buy" data-action="tycoon-panel-close" aria-label="Close property portfolio">Close</button></div>${renderTycoonProperties(game, viewedPlayer.id)}</div>` : ''}
    ${state.tycoonPanel?.type === 'trade' && tradeTarget && myPlayer ? renderTycoonTradeForm(game, myPlayer, tradeTarget) : ''}
    </div>
    <aside class="tycoon-side"><div class="turn-card"><div class="eyebrow">${myTurn ? 'YOUR TURN' : `${escapeHtml(currentPlayer?.name ?? 'Waiting')}’S TURN`}</div><h2>${myTurn ? 'Make your move.' : `${escapeHtml(currentPlayer?.name ?? 'Neighbor')} is up.`}</h2><p>${escapeHtml(game.message)}</p><button class="button button-primary full-button" data-action="tycoon-roll" ${!myTurn || game.pending || game.ended ? 'disabled' : ''}>${icon('dice', 17)} ${currentPlayer?.inJail ? 'Roll for doubles' : 'Roll the dice'}</button>${game.pending && myTurn ? `<button class="button button-outline full-button buy-button" data-action="tycoon-buy">Buy ${escapeHtml(game.pending.name)} · 🪙 ${game.pending.price}</button><button class="skip-buy" data-action="tycoon-skip">Pass on property</button>` : ''}${myTurn && currentPlayer?.inJail ? `<button class="button button-outline full-button buy-button" data-action="tycoon-jail-pay">Pay 🪙 50 bail</button>` : ''}<div class="player-list">${game.players.map((player) => `<div class="player-row"><span class="player-dot ${player.kind === 'bot' ? 'bot' : ''}"></span><span>${escapeHtml(player.name)}${player.id === state.playerId ? ' (you)' : ''}${player.inJail ? ' · in jail' : ''}</span><span>🪙 ${player.cash}</span></div>`).join('')}</div><div class="log-list">${game.log.slice(-4).reverse().map((entry) => `<span>${escapeHtml(entry)}</span>`).join('')}</div></div><div class="turn-note">Classic US board spaces and prices. Houses and hotels are not included yet. In online rooms, keep the host connected.</div></aside></div></section>`;
}

function renderTycoonProperties(game, playerId) {
  const properties = tycoonSpaces
    .map((space, index) => ({ ...space, index }))
    .filter((space) => game.owned[space.index] === playerId);
  if (!properties.length) return '<p class="tycoon-empty-properties">No properties owned yet.</p>';
  return `<div class="tycoon-asset-list">${properties.map((space) => `<div class="tycoon-asset"><span class="tycoon-asset-color" style="--tile-color:${space.group ? propertyGroupColors[space.group] : '#8b948c'}"></span><span><b>${escapeHtml(space.name)}</b><small>${space.group ? `${space.group.replace('-', ' ')} · ` : ''}${space.type === 'property' ? `Base rent 🪙 ${space.rent}` : space.type === 'railroad' ? 'Railroad' : 'Utility'}</small></span><b>🪙 ${space.price}</b></div>`).join('')}</div>`;
}

function renderTycoonTradeForm(game, player, target) {
  const offerable = tycoonSpaces.map((space, index) => ({ ...space, index })).filter((space) => game.owned[space.index] === player.id);
  const requestable = tycoonSpaces.map((space, index) => ({ ...space, index })).filter((space) => game.owned[space.index] === target.id);
  return `<form id="tycoon-trade-form" class="tycoon-detail-panel tycoon-trade-form"><div class="tycoon-detail-heading"><div><div class="eyebrow">PROPERTY TRADE</div><h3>Trade with ${escapeHtml(target.name)}</h3></div><button class="skip-buy" type="button" data-action="tycoon-panel-close" aria-label="Close trade form">Close</button></div><p>Select what you’ll each give. The exchange happens when you confirm.</p><div class="tycoon-trade-columns"><fieldset><legend>You give</legend>${offerable.length ? offerable.map((space) => `<label class="tycoon-trade-property"><input type="checkbox" name="offerSpaces" value="${space.index}"><span>${escapeHtml(space.name)}</span><small>🪙 ${space.price}</small></label>`).join('') : '<small>No properties to offer.</small>'}<label class="tycoon-trade-cash">Cash <input type="number" name="offerCash" min="0" max="${player.cash}" step="1" value="0"> <span>(you have 🪙 ${player.cash})</span></label></fieldset><fieldset><legend>${escapeHtml(target.name)} gives</legend>${requestable.length ? requestable.map((space) => `<label class="tycoon-trade-property"><input type="checkbox" name="requestSpaces" value="${space.index}"><span>${escapeHtml(space.name)}</span><small>🪙 ${space.price}</small></label>`).join('') : '<small>No properties to request.</small>'}<label class="tycoon-trade-cash">Cash <input type="number" name="requestCash" min="0" max="${target.cash}" step="1" value="0"> <span>(${escapeHtml(target.name)} has 🪙 ${target.cash})</span></label></fieldset></div><div class="tycoon-trade-footer"><button class="button button-outline button-small" type="button" data-action="tycoon-panel-close">Cancel</button><button class="button button-primary button-small" type="submit" ${game.ended ? 'disabled' : ''}>Confirm trade</button></div></form>`;
}

function renderTycoonJoin() {
  return `<section class="coming-soon room-join"><button class="back-link" data-page="boards">← Back to games</button><div class="game-emoji peach">🏡</div><div class="eyebrow">YOU’RE INVITED</div><h1>Join Property Tycoon</h1><p>Enter a name to join the room. A Firebase connection is needed to play online.</p><form id="join-room-form" class="join-room-form"><label for="join-room-name">Your player name</label><input id="join-room-name" name="name" maxlength="20" placeholder="e.g. Alex" autocomplete="nickname" required ${!isFirebaseConfigured ? 'disabled' : ''}><button class="button button-primary" type="submit" ${!isFirebaseConfigured ? 'disabled' : ''}>Join game ${icon('arrow', 15)}</button></form>${!isFirebaseConfigured ? '<div class="config-notice"><b>Online play isn’t connected yet</b><span>The room invite will work after the owner configures Firebase Auth and Realtime Database. See the setup steps in README.</span></div>' : ''}<p class="room-wait-message">${escapeHtml(state.roomStatus)}</p></section>`;
}

function renderYahtzee() {
  const game = state.yahtzee ?? createYahtzee();
  const categories = ['Ones', 'Twos', 'Threes', 'Fours', 'Fives', 'Sixes', 'Three of a kind', 'Four of a kind', 'Full house', 'Small straight', 'Large straight', 'Chance', 'Yahtzee'];
  const onlineRoom = state.boardRoom?.gameId === 'yahtzee' ? state.boardRoom : null;
  const activePlayer = onlineRoom?.players[game.turnIndex];
  const scores = onlineRoom ? (game.playerScores?.[state.playerId] ?? {}) : game.scores;
  const total = Object.values(scores).reduce((sum, score) => sum + score, 0);
  const myTurn = !onlineRoom || activePlayer?.id === state.playerId;
  return `<section class="game-page"><div class="game-page-head"><div><button class="back-link" data-page="boards">← Back to games</button><div class="eyebrow">A CLASSIC DICE CHALLENGE</div><h1>Yahtzee</h1><p>Three rolls to make your best hand. Choose one score each turn.</p></div><div class="game-stats"><span>${onlineRoom ? 'YOUR SCORE' : 'TOTAL SCORE'}</span><b>🎲 ${total}</b><small>${onlineRoom ? `${activePlayer?.name ?? 'Waiting for player'}’s turn` : `Turn ${game.turn} of 13`} · Rolls left: ${3 - game.rolls}</small></div></div>${renderBoardRoomPanel()}<div class="yahtzee-layout"><div class="yahtzee-play"><div class="dice-row">${game.dice.map((die, index) => `<button class="die ${game.held.includes(index) ? 'held' : ''} ${game.rolls ? '' : 'empty-die'}" data-action="hold-die" data-index="${index}" aria-label="${game.held.includes(index) ? 'Unhold' : 'Hold'} die ${index + 1}" ${!myTurn ? 'disabled' : ''}>${game.dice.length ? die : '·'}</button>`).join('')}</div><p class="dice-hint">${game.dice.length ? 'Tap dice to hold them between rolls.' : 'Roll to get your first five dice.'}</p><button class="button button-primary" data-action="yahtzee-roll" ${!myTurn || game.rolls >= 3 || game.finished ? 'disabled' : ''}>${icon('dice', 17)} ${game.rolls ? 'Roll again' : 'Roll dice'}</button><p class="yahtzee-message">${escapeHtml(game.message)}</p></div><div class="scorecard"><div class="scorecard-title"><b>${onlineRoom ? `${escapeHtml(onlineRoom.players.find((player) => player.id === state.playerId)?.name ?? 'Your')}’s scorecard` : 'Scorecard'}</b><span>${total} pts</span></div>${categories.map((category) => `<button class="score-row ${scores[category] !== undefined ? 'scored' : ''}" data-action="score-category" data-category="${category}" ${scores[category] !== undefined || !game.dice.length || game.finished || !myTurn ? 'disabled' : ''}><span>${category}</span><b>${scores[category] !== undefined ? scores[category] : scoreFor(game.dice, category)}</b></button>`).join('')}${game.finished ? '<div class="finished-note">Game complete! Start a new game to play again.</div>' : ''}<button class="new-game-link" data-action="new-yahtzee">Start a new game</button></div></div></section>`;
}

function gameCard(game, compact = false) {
  const action = game.gated ? 'data-page="casino"' : `data-action="start-game" data-game="${game.id}"`;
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
  const playerId = crypto.randomUUID();
  state.playerId = playerId;
  state.roomId = null;
  state.roomInviteId = null;
  state.roomHost = false;
  state.roomStatus = '';
  state.onlinePeers = {};
  return {
    mode: 'solo',
    hostId: playerId,
    players: [
      { id: playerId, name: 'You', kind: 'human', cash: 1500, position: 0, doubles: 0, jailTurns: 0 },
      { id: 'bot-1', name: 'Neighbor', kind: 'bot', cash: 1500, position: 0, doubles: 0, jailTurns: 0 },
    ],
    turnIndex: 0,
    owned: {},
    pending: null,
    message: 'You go first. Good luck!',
    log: ['A new game begins.'],
    lastRoll: [],
  };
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
    state.casinoGame = null;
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
  if (blackjack.active || state.casinoBalance < blackjack.bet) return;
  state.casinoBalance -= blackjack.bet;
  blackjack.roundBet = blackjack.bet;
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
  const bet = blackjack.roundBet;
  blackjack.active = false;
  blackjack.roundOver = true;
  if (playerTotal > 21) blackjack.message = `Bust! Dealer wins this hand.`;
  else if (dealerTotal > 21 || playerTotal > dealerTotal) {
    const payout = playerTotal === 21 && blackjack.player.length === 2 ? Math.floor(bet * 2.5) : bet * 2;
    const settlement = settleCasinoWin(bet, payout);
    blackjack.message = `You win! ${playerTotal} beats ${dealerTotal}. ${casinoPayoutMessage(settlement.payout, settlement.repaid)}`;
  } else if (playerTotal === dealerTotal) {
    state.casinoBalance += bet;
    blackjack.message = `It’s a push — your bet is returned.`;
  } else blackjack.message = `Dealer wins ${dealerTotal} to ${playerTotal}.`;
}

function selectedCasinoGameState() {
  return state[state.casinoGame] ?? state.blackjack;
}

function changeCasinoBet(amount) {
  const gameState = selectedCasinoGameState();
  if (state.casinoGame === 'blackjack' && gameState.active) return;
  if (state.casinoGame === 'craps' && gameState.active) return;
  gameState.bet = Math.min(500, Math.max(10, gameState.bet + amount));
}

function hasCasinoRoundInProgress() {
  return state.blackjack.active || state.craps.active;
}

function borrowCasinoLoan() {
  if (hasCasinoRoundInProgress()) return;
  state.casinoBalance += 1000;
  state.casinoDebt += 1000;
}

function settleCasinoWin(bet, totalPayout) {
  const profit = Math.max(0, totalPayout - bet) * 2;
  const repaid = Math.min(state.casinoDebt, profit);
  state.casinoDebt -= repaid;
  state.casinoBalance += bet + profit - repaid;
  return { payout: bet + profit, repaid };
}

function casinoPayoutMessage(totalPayout, repaid) {
  return repaid
    ? `Payout ${totalPayout} chips; ${repaid} paid toward your bank loan.`
    : `Payout ${totalPayout} chips.`;
}

function spinRoulette() {
  const roulette = state.roulette;
  const bet = roulette.bet;
  if (state.casinoBalance < bet) return;
  state.casinoBalance -= bet;
  roulette.outcome = Math.floor(Math.random() * 37);
  const outcome = roulette.outcome;
  const won = roulette.betType === 'number'
    ? outcome === roulette.number
    : roulette.betType === 'red'
      ? rouletteRedNumbers.has(outcome)
      : roulette.betType === 'black'
        ? outcome !== 0 && !rouletteRedNumbers.has(outcome)
        : roulette.betType === 'even'
          ? outcome !== 0 && outcome % 2 === 0
          : roulette.betType === 'odd'
            ? outcome % 2 === 1
            : roulette.betType === 'low'
              ? outcome >= 1 && outcome <= 18
              : outcome >= 19 && outcome <= 36;
  if (won) {
    const totalPayout = bet * (roulette.betType === 'number' ? 36 : 2);
    const settlement = settleCasinoWin(bet, totalPayout);
    roulette.message = `The ball landed on ${outcome}. ${casinoPayoutMessage(settlement.payout, settlement.repaid)}`;
  } else roulette.message = `The ball landed on ${outcome}. No win this spin.`;
}

function spinSlots() {
  const slots = state.slots;
  const bet = slots.bet;
  if (state.casinoBalance < bet) return;
  state.casinoBalance -= bet;
  const symbols = ['🍒', '🍋', '🍀', '🔔', '⭐', '7️⃣'];
  slots.reels = Array.from({ length: 3 }, () => symbols[Math.floor(Math.random() * symbols.length)]);
  const counts = new Map();
  slots.reels.forEach((symbol) => counts.set(symbol, (counts.get(symbol) ?? 0) + 1));
  const triple = [...counts.values()].some((count) => count === 3);
  const pair = [...counts.values()].some((count) => count === 2);
  const multiplier = triple ? (slots.reels[0] === '7️⃣' ? 20 : 10) : pair ? 2 : 0;
  if (multiplier) {
    const totalPayout = bet * multiplier;
    const settlement = settleCasinoWin(bet, totalPayout);
    slots.message = `${multiplier === 20 ? 'Triple sevens!' : triple ? 'Three of a kind!' : 'A pair!'} ${casinoPayoutMessage(settlement.payout, settlement.repaid)}`;
  } else slots.message = 'No match this time. Give it another spin.';
}

function baccaratCardValue(rank) {
  if (rank === 'A') return 1;
  if (['10', 'J', 'Q', 'K'].includes(rank)) return 0;
  return Number(rank);
}

function createBaccaratShoe() {
  const suits = ['♠', '♥', '♦', '♣'];
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const deck = suits.flatMap((suit) => ranks.map((rank) => ({ rank, suit })));
  const shoe = Array.from({ length: 8 }, () => deck.map((card) => ({ ...card }))).flat();
  for (let index = shoe.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shoe[index], shoe[swapIndex]] = [shoe[swapIndex], shoe[index]];
  }
  return shoe;
}

function baccaratTotal(hand) {
  return hand.reduce((total, card) => total + baccaratCardValue(card.rank), 0) % 10;
}

function bankerDraws(bankerScore, playerThirdCard) {
  if (playerThirdCard === null) return bankerScore <= 5;
  if (bankerScore <= 2) return true;
  if (bankerScore === 3) return playerThirdCard !== 8;
  if (bankerScore === 4) return playerThirdCard >= 2 && playerThirdCard <= 7;
  if (bankerScore === 5) return playerThirdCard >= 4 && playerThirdCard <= 7;
  if (bankerScore === 6) return playerThirdCard === 6 || playerThirdCard === 7;
  return false;
}

function dealBaccarat() {
  const baccarat = state.baccarat;
  const bet = baccarat.bet;
  if (state.casinoBalance < bet) return;
  state.casinoBalance -= bet;
  baccarat.player = [];
  baccarat.banker = [];
  const shoe = createBaccaratShoe();
  baccarat.player.push(shoe.pop(), shoe.pop());
  baccarat.banker.push(shoe.pop(), shoe.pop());
  let playerScore = baccaratTotal(baccarat.player);
  let bankerScore = baccaratTotal(baccarat.banker);
  let playerThirdCard = null;
  if (playerScore < 8 && bankerScore < 8) {
    if (playerScore <= 5) {
      const card = shoe.pop();
      baccarat.player.push(card);
      playerThirdCard = baccaratCardValue(card.rank);
      playerScore = baccaratTotal(baccarat.player);
    }
    if (bankerDraws(bankerScore, playerThirdCard)) {
      baccarat.banker.push(shoe.pop());
      bankerScore = baccaratTotal(baccarat.banker);
    }
  }
  const winner = playerScore > bankerScore ? 'player' : bankerScore > playerScore ? 'banker' : 'tie';
  baccarat.result = { playerScore, bankerScore, winner };
  if (winner === baccarat.betOn) {
    const totalPayout = bet * (winner === 'tie' ? 9 : winner === 'banker' ? 1 : 2);
    const adjustedPayout = winner === 'banker' ? bet + Math.floor(bet * 0.95) : totalPayout;
    const settlement = settleCasinoWin(bet, adjustedPayout);
    baccarat.message = `${winner[0].toUpperCase()}${winner.slice(1)} wins ${playerScore}–${bankerScore}. ${casinoPayoutMessage(settlement.payout, settlement.repaid)}`;
  } else if (winner === 'tie' && baccarat.betOn !== 'tie') {
    state.casinoBalance += bet;
    baccarat.message = `Tie at ${playerScore}. Your Player/Banker bet is returned.`;
  } else baccarat.message = `${winner[0].toUpperCase()}${winner.slice(1)} wins ${playerScore}–${bankerScore}. Your bet did not win.`;
}

function rollCraps() {
  const craps = state.craps;
  if (!craps.active) {
    if (state.casinoBalance < craps.bet) return;
    state.casinoBalance -= craps.bet;
    craps.roundBet = craps.bet;
  }
  craps.dice = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
  const total = craps.dice[0] + craps.dice[1];
  if (!craps.active) {
    if (total === 7 || total === 11) {
      craps.active = false;
      const settlement = settleCasinoWin(craps.roundBet, craps.roundBet * 2);
      craps.message = `${total} — Pass Line wins. ${casinoPayoutMessage(settlement.payout, settlement.repaid)}`;
    } else if (total === 2 || total === 3 || total === 12) {
      craps.message = `${total} — Pass Line loses. Place another bet to roll again.`;
    } else {
      craps.active = true;
      craps.point = total;
      craps.message = `Point is ${total}. Roll it again before a 7.`;
    }
    return;
  }
  if (total === craps.point) {
    const point = craps.point;
    craps.active = false;
    craps.point = null;
    const settlement = settleCasinoWin(craps.roundBet, craps.roundBet * 2);
    craps.message = `You hit ${point} — Pass Line wins. ${casinoPayoutMessage(settlement.payout, settlement.repaid)}`;
  } else if (total === 7) {
    const point = craps.point;
    craps.active = false;
    craps.point = null;
    craps.message = `Seven-out — ${point} loses. Place another bet to roll again.`;
  } else craps.message = `${total} — Point remains ${craps.point}. Roll again.`;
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
  app.querySelectorAll('[data-change]').forEach((input) => input.addEventListener('change', () => {
    if (input.dataset.change === 'roulette-number') {
      const number = Number(input.value);
      if (Number.isInteger(number) && number >= 0 && number <= 36) state.roulette.number = number;
      render();
    }
  }));
  app.querySelector('#auth-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    signIn(String(formData.get('email')), String(formData.get('password')));
  });
  app.querySelector('#join-room-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    joinTycoonRoom(state.roomInviteId, String(formData.get('name') ?? '').trim());
  });
  app.querySelector('#join-board-room-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    joinBoardRoom(state.boardRoomInviteId, String(formData.get('name') ?? '').trim());
  });
  app.querySelector('#join-poker-room-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    joinPokerRoom(state.pokerRoomInviteId, String(formData.get('name') ?? '').trim());
  });
  app.querySelector('#tycoon-trade-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    submitTycoonTrade(new FormData(event.currentTarget));
  });
  bindPoolCanvas();
}

async function signIn(email, password) {
  if (!firebaseAuth || state.authBusy) return;
  state.authBusy = true;
  state.notice = '';
  render();
  try {
    const credential = await signInWithEmailAndPassword(firebaseAuth, email, password);
    state.user = credential.user;
    state.notice = '';
  } catch (error) {
    state.notice = error.message;
  } finally {
    state.authBusy = false;
  }
  render();
}

async function signUp() {
  const form = app.querySelector('#auth-form');
  if (!firebaseAuth || !form || state.authBusy) return;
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
  try {
    const credential = await createUserWithEmailAndPassword(firebaseAuth, email, password);
    state.user = credential.user;
    state.notice = '';
  } catch (error) {
    state.notice = error.message;
  } finally {
    state.authBusy = false;
  }
  render();
}

async function signOut() {
  if (!firebaseAuth) return;
  try {
    if (state.tycoon?.mode === 'online') await leaveTycoonRoom();
    if (state.pokerRoomId) await leavePokerRoom();
    await casinoWriteQueue;
    await firebaseSignOut(firebaseAuth);
    state.user = null;
    state.page = 'casino';
    state.notice = '';
  } catch (error) {
    state.notice = error.message;
  }
  render();
}

function onAction(button) {
  const action = button.dataset.action;
  const previousBalance = state.casinoBalance;
  const previousDebt = state.casinoDebt;
  if (action === 'signup') return signUp();
  if (action === 'signout') return signOut();
  if (action === 'menu') {
    app.querySelector('.main-nav')?.classList.toggle('nav-open');
    return;
  }
  if (action === 'create-room') return createTycoonRoom();
  if (action === 'copy-invite') return copyRoomInvite();
  if (action === 'leave-room') return leaveTycoonRoom();
  if (action === 'create-board-room') return createBoardRoom(state.game);
  if (action === 'copy-board-invite') return copyBoardRoomInvite();
  if (action === 'leave-board-room') return leaveBoardRoom();
  if (action === 'create-poker-room') return createPokerRoom();
  if (action === 'copy-poker-invite') return copyPokerInvite();
  if (action === 'leave-poker-room') return leavePokerRoom();
  if (action === 'start-poker-table') return startPokerTable();
  if (action === 'next-poker-hand') return startPokerTable();
  if (action === 'poker-fold') return submitPokerMove('fold');
  if (action === 'poker-check') return submitPokerMove('check');
  if (action === 'poker-call') return submitPokerMove('call');
  if (action === 'poker-raise') return submitPokerMove('raise', Number(app.querySelector('#poker-raise-amount')?.value));
  if (action === 'poker-all-in') return submitPokerMove('all-in');
  if (action === 'retry-casino-balance') return loadCasinoBalance(state.user);
  if (action === 'select-casino-game') state.casinoGame = button.dataset.game;
  if (action === 'choose-casino-game') state.casinoGame = null;
  if (action === 'casino-bet-down') changeCasinoBet(-10);
  if (action === 'casino-bet-up') changeCasinoBet(10);
  if (action === 'roulette-type') state.roulette.betType = button.dataset.type;
  if (action === 'baccarat-choice') state.baccarat.betOn = button.dataset.choice;
  if (action === 'spin-roulette') spinRoulette();
  if (action === 'spin-slots') spinSlots();
  if (action === 'deal-baccarat') dealBaccarat();
  if (action === 'roll-craps') rollCraps();
  if (action === 'borrow-loan') borrowCasinoLoan();
  if (action === 'start-game') {
    const game = button.dataset.game;
    if (game === 'blackjack') return openPage('casino');
    if (state.boardRoom) leaveBoardRoom();
    disconnectBoardRoom();
    state.game = game;
    if (game === 'tycoon') {
      disconnectTycoonChannel();
      state.tycoon = createTycoon();
    }
    if (game === 'yahtzee') state.yahtzee = createYahtzee();
    if (game === 'chess') {
      state.chess = new Chess();
      state.chessSelected = null;
      state.chessMessage = '';
    }
    if (game === 'checkers') state.checkers = createCheckers();
    if (game === 'pool') state.pool = createPool();
    state.page = 'game';
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  if (action === 'deal') startBlackjack();
  if (action === 'hit' && state.blackjack.active) {
    state.blackjack.player.push(drawCard());
    if (handTotal(state.blackjack.player) > 21) finishBlackjack();
  }
  if (action === 'stand' && state.blackjack.active) finishBlackjack();
  if (action === 'tycoon-roll') submitTycoonAction('roll');
  if (action === 'tycoon-buy') submitTycoonAction('buy');
  if (action === 'tycoon-skip') submitTycoonAction('skip');
  if (action === 'tycoon-jail-pay') submitTycoonAction('jail-pay');
  if (action === 'tycoon-properties') {
    state.tycoonPanel = { type: 'properties', playerId: button.dataset.playerId };
  }
  if (action === 'tycoon-trade') {
    state.tycoonPanel = { type: 'trade', targetId: button.dataset.playerId };
  }
  if (action === 'tycoon-panel-close') state.tycoonPanel = null;
  if (action === 'yahtzee-roll') performBoardGameAction({ type: 'yahtzee-roll' }, yahtzeeRoll);
  if (action === 'hold-die') {
    const index = Number(button.dataset.index);
    performBoardGameAction({ type: 'yahtzee-hold', index }, () => {
      if (state.yahtzee.rolls > 0 && state.yahtzee.rolls < 3) {
        state.yahtzee.held = state.yahtzee.held.includes(index) ? state.yahtzee.held.filter((held) => held !== index) : [...state.yahtzee.held, index];
      }
    });
  }
  if (action === 'score-category') performBoardGameAction({ type: 'yahtzee-score', category: button.dataset.category }, () => scoreCategory(button.dataset.category));
  if (action === 'new-yahtzee') performBoardGameAction({ type: 'yahtzee-new' }, () => { state.yahtzee = createYahtzee(); });
  if (action === 'chess-square') moveChessSquare(button.dataset.square);
  if (action === 'new-chess') performBoardGameAction({ type: 'chess-new' }, () => {
    state.chess = new Chess();
    state.chessSelected = null;
    state.chessMessage = '';
  });
  if (action === 'checkers-square') performBoardGameAction({ type: 'checkers-square', row: Number(button.dataset.row), col: Number(button.dataset.col) }, () => moveCheckersSquare(Number(button.dataset.row), Number(button.dataset.col)));
  if (action === 'new-checkers') performBoardGameAction({ type: 'checkers-new' }, () => { state.checkers = createCheckers(); });
  if (action === 'new-pool') performBoardGameAction({ type: 'pool-new' }, () => { state.pool = createPool(); });
  if (state.casinoBalanceReady
    && (state.casinoBalance !== previousBalance || state.casinoDebt !== previousDebt)) {
    saveCasinoProgress();
  }
  render();
}

function saveCasinoProgress() {
  if (!realtimeDb || !casinoBalanceUid || !state.casinoBalanceReady) return;
  const uid = casinoBalanceUid;
  const progress = { balance: state.casinoBalance, debt: state.casinoDebt };
  casinoWriteQueue = casinoWriteQueue
    .then(() => set(ref(realtimeDb, `players/${uid}/casinoProgress`), progress))
    .catch((error) => {
      state.notice = `Could not save your casino balance: ${error.message}`;
      render();
    });
}

function currentTycoonPlayer() {
  return state.tycoon?.players[state.tycoon.turnIndex];
}

function submitTycoonAction(action) {
  const game = state.tycoon;
  const currentPlayer = currentTycoonPlayer();
  if (!game || currentPlayer?.id !== state.playerId || currentPlayer.kind !== 'human') return;
  if (game.mode === 'online' && !state.roomHost) {
    sendTycoonAction(action);
    return;
  }
  applyTycoonAction(state.playerId, action, firebaseAuth?.currentUser?.uid);
}

function validateTycoonTrade(game, playerId, trade) {
  const player = game?.players.find((candidate) => candidate.id === playerId);
  const target = game?.players.find((candidate) => candidate.id === trade.targetId);
  const offerSpaces = trade.offerSpaces;
  const requestSpaces = trade.requestSpaces;
  const offerCash = trade.offerCash;
  const requestCash = trade.requestCash;
  if (!game || game.ended || !player || !target || player.id === target.id) return 'This trade is no longer available.';
  if (!Array.isArray(offerSpaces) || !Array.isArray(requestSpaces)
    || !Number.isSafeInteger(offerCash) || !Number.isSafeInteger(requestCash)
    || offerCash < 0 || requestCash < 0) return 'Enter valid cash amounts and select properties to trade.';
  if (offerCash > player.cash || requestCash > target.cash) return 'A player does not have enough cash for this trade.';
  if (offerSpaces.length + requestSpaces.length === 0 && offerCash === 0 && requestCash === 0) {
    return 'Choose at least one property or cash amount for the trade.';
  }
  if (new Set(offerSpaces).size !== offerSpaces.length || new Set(requestSpaces).size !== requestSpaces.length) {
    return 'A property can only be included once in a trade.';
  }
  const validSpace = (space) => Number.isInteger(space) && tycoonSpaces[space]
    && ['property', 'railroad', 'utility'].includes(tycoonSpaces[space].type);
  if (!offerSpaces.every((space) => validSpace(space) && game.owned[space] === player.id)
    || !requestSpaces.every((space) => validSpace(space) && game.owned[space] === target.id)) {
    return 'The selected properties are no longer owned by the players in this trade.';
  }
  return '';
}

function submitTycoonTrade(formData) {
  const game = state.tycoon;
  const targetId = state.tycoonPanel?.type === 'trade' ? state.tycoonPanel.targetId : '';
  const trade = {
    type: 'trade',
    targetId,
    offerSpaces: formData.getAll('offerSpaces').map(Number),
    requestSpaces: formData.getAll('requestSpaces').map(Number),
    offerCash: Number(formData.get('offerCash') || 0),
    requestCash: Number(formData.get('requestCash') || 0),
  };
  const error = validateTycoonTrade(game, state.playerId, trade);
  if (error) {
    state.notice = error;
    render();
    return;
  }
  if (game.mode === 'online' && !state.roomHost) {
    sendTycoonAction(trade);
    state.tycoonPanel = null;
    render();
    return;
  }
  applyTycoonTrade(state.playerId, trade, firebaseAuth?.currentUser?.uid);
}

function applyTycoonTrade(playerId, trade, actorUid) {
  const game = state.tycoon;
  const player = game?.players.find((candidate) => candidate.id === playerId);
  if (!game || (game.mode === 'online' && (!player || player.kind !== 'human' || player.authUid !== actorUid))) return;
  const error = validateTycoonTrade(game, playerId, trade);
  if (error) {
    state.notice = error;
    render();
    return;
  }
  const target = game.players.find((candidate) => candidate.id === trade.targetId);
  player.cash = player.cash - trade.offerCash + trade.requestCash;
  target.cash = target.cash - trade.requestCash + trade.offerCash;
  trade.offerSpaces.forEach((space) => { game.owned[space] = target.id; });
  trade.requestSpaces.forEach((space) => { game.owned[space] = player.id; });
  game.message = `${player.name} and ${target.name} completed a trade.`;
  game.log.push(game.message);
  state.tycoonPanel = null;
  state.notice = '';
  syncTycoonGame();
}

function applyTycoonAction(playerId, action, actorUid) {
  const game = state.tycoon;
  const player = currentTycoonPlayer();
  if (!game || player?.id !== playerId) return;
  if (game.mode === 'online' && player.kind === 'human' && player.authUid !== actorUid) return;
  if (action === 'roll' && !game.pending) {
    const dice = [Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1];
    const roll = dice[0] + dice[1];
    const isDouble = dice[0] === dice[1];
    game.lastRoll = dice;
    if (player.inJail) {
      if (isDouble) {
        player.inJail = false;
        player.jailTurns = 0;
        game.message = `${player.name} rolled doubles and is out of jail.`;
      } else {
        player.jailTurns = (player.jailTurns ?? 0) + 1;
        if (player.jailTurns >= 3) {
          if (player.cash >= 50) {
            player.cash -= 50;
            player.inJail = false;
            player.jailTurns = 0;
            game.message = `${player.name} paid 🪙 50 after three failed attempts.`;
          } else {
            game.message = `${player.name} cannot afford bail.`;
            advanceTycoonTurn();
            syncTycoonGame();
            return;
          }
        } else {
          game.message = `${player.name} did not roll doubles and remains in jail (${player.jailTurns}/3).`;
          advanceTycoonTurn();
          syncTycoonGame();
          return;
        }
      }
    } else if (isDouble) {
      player.doubles = (player.doubles ?? 0) + 1;
      if (player.doubles >= 3) {
        player.position = 10;
        player.inJail = true;
        player.jailTurns = 0;
        player.doubles = 0;
        game.message = `${player.name} rolled three doubles and goes directly to jail.`;
        game.log.push(game.message);
        advanceTycoonTurn();
        syncTycoonGame();
        return;
      }
    } else {
      player.doubles = 0;
    }
    const previous = player.position;
    player.position = (player.position + roll) % 40;
    const passedGo = player.position < previous;
    if (passedGo) player.cash += 200;
    const tile = tycoonSpaces[player.position];
    const ownerId = game.owned[player.position];
    if (['property', 'railroad', 'utility'].includes(tile.type) && !ownerId) {
      if (player.cash >= tile.price) {
        game.pending = { space: player.position, name: tile.name, price: tile.price };
        game.message = `${player.name} rolled ${dice.join(' + ')} and landed on ${tile.name}. Buy it or pass?`;
      } else {
        game.message = `${player.name} landed on ${tile.name}, but needs more cash to buy it.`;
      }
    } else if (ownerId && ownerId !== player.id) {
      const owner = game.players.find((candidate) => candidate.id === ownerId);
      const rent = Math.min(calculateTycoonRent(game, player.position, dice), player.cash);
      player.cash -= rent;
      if (owner) owner.cash += rent;
      game.message = `${player.name} paid 🪙 ${rent} rent at ${tile.name}.`;
    } else if (tile.type === 'tax') {
      const tax = Math.min(tile.amount, player.cash);
      player.cash -= tax;
      game.message = `${player.name} paid 🪙 ${tax} ${tile.name}.`;
    } else if (tile.type === 'chance' || tile.type === 'chest') {
      const card = drawTycoonCard(tile.type);
      player.cash = Math.max(0, player.cash + card.amount);
      if (card.goToJail) {
        player.position = 10;
        player.inJail = true;
        player.jailTurns = 0;
      } else if (card.advanceToGo) {
        player.cash += 200;
        player.position = 0;
      }
      game.message = `${tile.name}: ${player.name} ${card.description}`;
    } else if (tile.type === 'go-to-jail') {
      player.position = 10;
      player.inJail = true;
      player.jailTurns = 0;
      player.doubles = 0;
      game.message = `${player.name} goes directly to jail.`;
    } else {
      game.message = tile.type === 'start'
        ? `${player.name} landed on GO.`
        : tile.type === 'jail'
          ? `${player.name} is just visiting jail.`
          : `A quiet stop at ${tile.name}.`;
    }
    if (passedGo) game.message += ' Passed GO — collected 🪙 200!';
    game.log.push(`${player.name} rolled ${dice.join(' + ')}: ${tile.name}.`);
    if (!game.pending && (!isDouble || player.inJail)) advanceTycoonTurn();
  } else if (action === 'buy' && game.pending) {
    const property = game.pending;
    if (player.cash < property.price || game.owned[property.space]) return;
    player.cash -= property.price;
    game.owned[property.space] = player.id;
    game.message = `${player.name} bought ${property.name}!`;
    game.log.push(`${player.name} bought ${property.name}.`);
    game.pending = null;
    if (!(player.doubles && !player.inJail)) advanceTycoonTurn();
  } else if (action === 'skip' && game.pending) {
    game.message = `${player.name} passed on ${game.pending.name}.`;
    game.pending = null;
    if (!(player.doubles && !player.inJail)) advanceTycoonTurn();
  } else if (action === 'jail-pay' && player.inJail && player.cash >= 50) {
    player.cash -= 50;
    player.inJail = false;
    player.jailTurns = 0;
    game.message = `${player.name} paid 🪙 50 bail. Roll the dice to move.`;
  } else {
    return;
  }
  syncTycoonGame();
}

function advanceTycoonTurn() {
  const game = state.tycoon;
  game.turnIndex = (game.turnIndex + 1) % game.players.length;
}

function syncTycoonGame() {
  render();
  if (state.roomHost) publishTycoonSnapshot();
  scheduleTycoonBotTurn();
}

function scheduleTycoonBotTurn() {
  window.clearTimeout(tycoonBotTimer);
  const game = state.tycoon;
  const player = currentTycoonPlayer();
  if (!game || player?.kind !== 'bot' || (game.mode === 'online' && !state.roomHost)) return;
  tycoonBotTimer = window.setTimeout(() => {
    const bot = currentTycoonPlayer();
    if (!bot || bot.kind !== 'bot') return;
    const action = game.pending ? (bot.cash > game.pending.price + 100 ? 'buy' : 'skip') : 'roll';
    applyTycoonAction(bot.id, action);
  }, 850);
}

async function createPokerRoom() {
  if (!realtimeDb || !isFirebaseConfigured) {
    state.pokerRoomStatus = 'Configure Firebase to create an online poker table.';
    render();
    return;
  }
  try {
    const user = await ensureFirebaseUser();
    if (user.isAnonymous) throw new Error('Sign in to your casino account before creating a poker table.');
    disconnectPokerRoom();
    const roomId = crypto.randomUUID();
    const playerName = state.user?.email?.split('@')[0] || 'Player';
    const game = createPokerTable(user.uid, playerName);
    state.pokerRoomId = roomId;
    state.pokerRoomInviteId = null;
    state.pokerPlayerId = user.uid;
    state.pokerRoomHost = true;
    state.pokerGame = game;
    state.pokerHostState = createPokerHostState();
    state.pokerPrivateCards = [];
    state.pokerRoomStatus = 'Creating your table…';
    state.notice = '';
    await set(ref(realtimeDb, `rooms/${roomId}/game`), game);
    await set(ref(realtimeDb, `pokerPrivate/${roomId}/hostState`), state.pokerHostState);
    attachPokerHostListeners(roomId);
    state.pokerRoomStatus = 'Table ready — invite friends before starting.';
    render();
  } catch (error) {
    state.pokerRoomStatus = `Could not create the poker table: ${pokerErrorMessage(error)}`;
    state.pokerGame = null;
    state.pokerRoomId = null;
    state.pokerRoomHost = false;
    state.notice = state.pokerRoomStatus;
    render();
  }
}

async function joinPokerRoom(roomId, name) {
  if (!realtimeDb || !isFirebaseConfigured || !roomId) {
    state.pokerRoomStatus = 'This invite needs a configured Firebase project.';
    render();
    return;
  }
  if (!name) {
    state.pokerRoomStatus = 'Enter a player name to join.';
    render();
    return;
  }
  try {
    const user = await ensureFirebaseUser();
    if (user.isAnonymous) throw new Error('Sign in to your casino account before joining Poker Night.');
    disconnectPokerRoom();
    state.pokerRoomId = roomId;
    state.pokerPlayerId = user.uid;
    state.pokerRoomHost = false;
    state.pokerGame = null;
    state.pokerHostState = null;
    state.pokerPrivateCards = [];
    state.pokerRoomStatus = 'Requesting a seat…';

    listenToPoker(ref(realtimeDb, `rooms/${roomId}/game`), (snapshot) => {
      if (!snapshot.exists()) {
        state.pokerRoomStatus = 'Table not found or the host has left.';
        render();
        return;
      }
      state.pokerGame = snapshot.val();
      const seated = state.pokerGame.players?.some((player) => player.authUid === user.uid);
      if (seated) attachPokerPrivateListener(roomId, user.uid);
      if (state.pokerGame.status === 'closed') state.pokerRoomStatus = 'The host closed this table.';
      render();
    });

    listenToPoker(ref(realtimeDb, `rooms/${roomId}/joinResults/${user.uid}`), (snapshot) => {
      const result = snapshot.val();
      if (result === 'full') state.pokerRoomStatus = 'This table already has eight players.';
      else if (result === 'started') state.pokerRoomStatus = 'This game has already started.';
      else if (result === 'accepted') state.pokerRoomStatus = 'You have a seat at the table.';
      render();
    });

    await set(ref(realtimeDb, `rooms/${roomId}/joinRequests/${user.uid}`), {
      uid: user.uid,
      playerId: user.uid,
      name: name.trim().slice(0, 20),
    });
    render();
  } catch (error) {
    state.pokerRoomStatus = `Could not join this table: ${pokerErrorMessage(error)}`;
    state.notice = state.pokerRoomStatus;
    disconnectPokerRoom();
    render();
  }
}

function attachPokerHostListeners(roomId) {
  listenToPoker(ref(realtimeDb, `rooms/${roomId}/joinRequests`), (snapshot) => {
    const request = snapshot.val();
    if (request?.uid === snapshot.key) addPokerGuest(request);
  }, onChildAdded);
  listenToPoker(ref(realtimeDb, `rooms/${roomId}/actions`), (snapshot) => {
    pokerActionQueue = pokerActionQueue
      .then(() => processPokerRoomAction(snapshot))
      .catch(showPokerDatabaseError);
  }, onChildAdded);
}

function listenToPoker(databaseRef, callback, subscribe = onValue) {
  const unsubscribe = subscribe(databaseRef, callback, showPokerDatabaseError);
  pokerUnsubscribers.push(unsubscribe);
}

async function addPokerGuest(request) {
  const game = state.pokerGame;
  const guestName = typeof request.name === 'string' ? request.name.trim().slice(0, 20) : '';
  if (!game || typeof request.uid !== 'string' || request.playerId !== request.uid || !guestName) return;
  const existing = game.players.find((player) => player.authUid === request.uid);
  if (existing) {
    await set(ref(realtimeDb, `rooms/${state.pokerRoomId}/joinResults/${request.uid}`), 'accepted')
      .catch(showPokerDatabaseError);
    return;
  }
  if (game.status !== 'waiting') {
    await set(ref(realtimeDb, `rooms/${state.pokerRoomId}/joinResults/${request.uid}`), 'started')
      .catch(showPokerDatabaseError);
    return;
  }
  if (game.players.length >= 8) {
    await set(ref(realtimeDb, `rooms/${state.pokerRoomId}/joinResults/${request.uid}`), 'full')
      .catch(showPokerDatabaseError);
    return;
  }
  game.players.push({
    id: request.playerId,
    authUid: request.uid,
    name: guestName,
    kind: 'human',
    stack: 1000,
    roundBet: 0,
    totalBet: 0,
    folded: false,
    allIn: false,
  });
  state.pokerRoomStatus = `${guestName} joined the table.`;
  await publishPokerSnapshot();
  await set(ref(realtimeDb, `rooms/${state.pokerRoomId}/joinResults/${request.uid}`), 'accepted')
    .catch(showPokerDatabaseError);
  render();
}

function attachPokerPrivateListener(roomId, uid) {
  const key = `${roomId}:${uid}`;
  if (pokerPrivateListenerKey === key) return;
  pokerPrivateListenerKey = key;
  listenToPoker(ref(realtimeDb, `pokerPrivate/${roomId}/hands/${uid}`), (snapshot) => {
    state.pokerPrivateCards = snapshot.val() ?? [];
    render();
  });
}

async function startPokerTable() {
  if (!state.pokerRoomHost || !state.pokerGame || !state.pokerHostState) return;
  if (!['waiting', 'between-hands'].includes(state.pokerGame.status)) return;
  startPokerHand(state.pokerGame, state.pokerHostState);
  state.pokerPrivateCards = state.pokerHostState.holes[state.pokerPlayerId] ?? [];
  await publishPokerSnapshot();
  schedulePokerBot();
  render();
}

async function submitPokerMove(type, amount) {
  if (!state.pokerGame || !state.pokerRoomId || !firebaseAuth?.currentUser) return;
  const action = { type, amount };
  if (state.pokerRoomHost) {
    const applied = applyPokerAction(state.pokerGame, state.pokerHostState, state.pokerPlayerId, action);
    if (!applied) {
      state.pokerRoomStatus = 'That move is not legal at this point in the hand.';
      render();
      return;
    }
    state.pokerPrivateCards = state.pokerHostState.holes[state.pokerPlayerId] ?? [];
    await publishPokerSnapshot();
    schedulePokerBot();
    render();
    return;
  }
  try {
    await push(ref(realtimeDb, `rooms/${state.pokerRoomId}/actions`), {
      uid: firebaseAuth.currentUser.uid,
      playerId: state.pokerPlayerId,
      action: 'poker-move',
      moveType: type,
      amount: amount ?? null,
    });
  } catch (error) {
    showPokerDatabaseError(error);
  }
}

async function processPokerRoomAction(snapshot) {
  const payload = snapshot.val();
  if (!payload) return;
  const game = state.pokerGame;
  const player = game?.players.find((candidate) => candidate.id === payload.playerId);
  if (payload.action === 'poker-leave') {
    if (player?.kind === 'human' && player.authUid === payload.uid) {
      if (game.status === 'waiting') game.players = game.players.filter((candidate) => candidate.id !== player.id);
      else {
        player.kind = 'bot';
        player.name = `Dealer Bot ${game.players.indexOf(player) + 1}`;
        delete player.authUid;
      }
      await publishPokerSnapshot();
      schedulePokerBot();
    }
  } else if (payload.action === 'poker-move' && player?.kind === 'human'
    && player.authUid === payload.uid
    && applyPokerAction(game, state.pokerHostState, player.id, { type: payload.moveType, amount: payload.amount })) {
    await publishPokerSnapshot();
    schedulePokerBot();
  }
  await remove(snapshot.ref);
  render();
}

async function publishPokerSnapshot() {
  if (!state.pokerRoomHost || !state.pokerGame || !state.pokerHostState || !state.pokerRoomId) return;
  const roomId = state.pokerRoomId;
  const game = structuredClone(state.pokerGame);
  const hostState = structuredClone(state.pokerHostState);
  pokerWriteQueue = pokerWriteQueue
    .then(async () => {
      await set(ref(realtimeDb, `pokerPrivate/${roomId}/hostState`), hostState);
      const privateWrites = game.players
        .filter((player) => player.kind === 'human' && player.authUid)
        .map((player) => set(ref(realtimeDb, `pokerPrivate/${roomId}/hands/${player.authUid}`), hostState.holes[player.id] ?? []));
      await Promise.all(privateWrites);
      await set(ref(realtimeDb, `rooms/${roomId}/game`), game);
    })
    .catch(showPokerDatabaseError);
  return pokerWriteQueue;
}

function schedulePokerBot() {
  window.clearTimeout(pokerBotTimer);
  if (!state.pokerRoomHost || state.pokerGame?.status !== 'playing') return;
  const current = state.pokerGame.players.find((player) => player.id === state.pokerGame.turnId);
  if (current?.kind !== 'bot') return;
  pokerBotTimer = window.setTimeout(async () => {
    const action = choosePokerBotAction(state.pokerGame, state.pokerHostState);
    if (action && applyPokerAction(state.pokerGame, state.pokerHostState, current.id, action)) {
      await publishPokerSnapshot();
      schedulePokerBot();
      render();
    }
  }, 850);
}

function showPokerDatabaseError(error) {
  state.pokerRoomStatus = `Firebase poker error: ${pokerErrorMessage(error)}`;
  state.notice = state.pokerRoomStatus;
  render();
}

function pokerErrorMessage(error) {
  const message = error?.message ?? String(error);
  if (/PERMISSION_DENIED|Permission denied/i.test(message)) {
    return 'Permission denied. Sign in and deploy the Firebase Realtime Database rules with `firebase deploy --only database`.';
  }
  return message;
}

function pokerInviteUrl(roomId) {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('pokerRoom', roomId);
  return url.toString();
}

async function copyPokerInvite() {
  if (!state.pokerRoomId) return;
  try {
    await navigator.clipboard.writeText(pokerInviteUrl(state.pokerRoomId));
    state.notice = 'Poker invite link copied. Send it to your friends!';
  } catch {
    state.notice = `Copy this poker invite link: ${pokerInviteUrl(state.pokerRoomId)}`;
  }
  render();
}

async function leavePokerRoom() {
  window.clearTimeout(pokerBotTimer);
  if (state.pokerRoomHost && state.pokerGame) {
    state.pokerGame.status = 'closed';
    state.pokerGame.turnId = null;
    state.pokerGame.message = 'The host closed this poker table.';
    await publishPokerSnapshot();
  } else if (state.pokerRoomId && firebaseAuth?.currentUser) {
    try {
      await push(ref(realtimeDb, `rooms/${state.pokerRoomId}/actions`), {
        uid: firebaseAuth.currentUser.uid,
        playerId: state.pokerPlayerId,
        action: 'poker-leave',
      });
    } catch (error) {
      showPokerDatabaseError(error);
    }
  }
  disconnectPokerRoom();
  state.pokerGame = null;
  state.pokerHostState = null;
  state.pokerPrivateCards = [];
  state.pokerRoomId = null;
  state.pokerRoomInviteId = null;
  state.pokerPlayerId = null;
  state.pokerRoomHost = false;
  state.pokerRoomStatus = '';
  const url = new URL(window.location.href);
  url.searchParams.delete('pokerRoom');
  window.history.replaceState({}, '', url);
  render();
}

function disconnectPokerRoom() {
  window.clearTimeout(pokerBotTimer);
  pokerUnsubscribers.forEach((unsubscribe) => unsubscribe());
  pokerUnsubscribers = [];
  pokerPrivateListenerKey = null;
}

async function createTycoonRoom() {
  if (!realtimeDb || !isFirebaseConfigured) {
    state.notice = 'Configure Firebase in .env to create an online room.';
    render();
    return;
  }
  try {
    const user = await ensureFirebaseUser();
    const roomId = crypto.randomUUID();
    const playerId = crypto.randomUUID();
    state.tycoon = {
      mode: 'online',
      hostId: playerId,
      hostUid: user.uid,
      players: [
        { id: playerId, authUid: user.uid, name: 'Host', kind: 'human', cash: 1500, position: 0, doubles: 0, jailTurns: 0 },
        ...Array.from({ length: 3 }, (_, index) => ({ id: `bot-${index + 1}`, name: `Neighbor ${index + 1}`, kind: 'bot', cash: 1500, position: 0, doubles: 0, jailTurns: 0 })),
      ],
      turnIndex: 0,
      owned: {},
      pending: null,
      message: 'Invite friends to join. Bots fill any empty seats.',
      log: ['A new online room is ready.'],
      lastRoll: [],
    };
    state.roomId = roomId;
    state.roomInviteId = null;
    state.playerId = playerId;
    state.roomHost = true;
    state.roomStatus = 'Creating your room…';
    state.onlinePeers = {};
    state.notice = '';
    await set(ref(realtimeDb, `rooms/${roomId}/game`), state.tycoon);
    attachTycoonHostListeners(roomId);
    state.roomStatus = 'Room ready — invite friends to join.';
    render();
  } catch (error) {
    state.notice = `Could not create an online room: ${error.message}`;
    state.tycoon = createTycoon();
    state.roomId = null;
    state.roomHost = false;
    render();
  }
}

async function ensureFirebaseUser() {
  if (!firebaseAuth) throw new Error('Firebase is not configured.');
  if (firebaseAuth.currentUser) return firebaseAuth.currentUser;
  const credential = await signInAnonymously(firebaseAuth);
  return credential.user;
}

async function joinTycoonRoom(roomId, name) {
  if (!realtimeDb || !isFirebaseConfigured || !roomId) {
    state.notice = 'Online rooms need a configured Firebase project.';
    render();
    return;
  }
  if (!name) {
    state.roomStatus = 'Enter a player name to join.';
    render();
    return;
  }
  try {
    const user = await ensureFirebaseUser();
    const playerId = getRoomPlayerId(roomId);
    state.playerId = playerId;
    state.roomId = roomId;
    state.roomHost = false;
    state.roomStatus = 'Waiting for the room host…';
    state.notice = '';

    const gameRef = ref(realtimeDb, `rooms/${roomId}/game`);
    listenToTycoon(gameRef, (snapshot) => {
      if (!snapshot.exists()) {
        state.roomStatus = 'Room not found or the host has left.';
        render();
        return;
      }
      const game = snapshot.val();
      const seatedPlayer = game.players?.find((player) => player.id === playerId || player.authUid === user.uid);
      if (seatedPlayer) {
        state.playerId = seatedPlayer.id;
        state.tycoon = game;
        state.roomInviteId = null;
        state.roomStatus = game.ended ? 'The host has closed this room.' : '';
      } else if (game.ended) {
        state.roomStatus = 'The host has closed this room.';
      }
      render();
    }, showTycoonDatabaseError);

    const resultRef = ref(realtimeDb, `rooms/${roomId}/joinResults/${user.uid}`);
    listenToTycoon(resultRef, (snapshot) => {
      const result = snapshot.val();
      if (result === 'full') {
        state.roomStatus = 'Sorry, this room is full (maximum 4 players).';
      } else if (result === 'accepted' && !state.tycoon) {
        state.roomStatus = 'You’re in — loading the game…';
      }
      render();
    }, showTycoonDatabaseError);

    await set(ref(realtimeDb, `rooms/${roomId}/joinRequests/${user.uid}`), {
      uid: user.uid,
      playerId,
      name: name.slice(0, 20),
    });
    render();
  } catch (error) {
    state.roomStatus = `Could not join this room: ${error.message}`;
    state.notice = state.roomStatus;
    disconnectTycoonChannel();
    render();
  }
}

function getRoomPlayerId(roomId) {
  const key = `tycoon-room:${roomId}`;
  try {
    const savedId = window.sessionStorage.getItem(key);
    if (savedId && /^[0-9a-f-]{36}$/i.test(savedId)) return savedId;
    const playerId = crypto.randomUUID();
    window.sessionStorage.setItem(key, playerId);
    return playerId;
  } catch {
    return crypto.randomUUID();
  }
}

function attachTycoonHostListeners(roomId) {
  const requestsRef = ref(realtimeDb, `rooms/${roomId}/joinRequests`);
  listenToTycoon(requestsRef, (snapshot) => {
    const request = snapshot.val();
    if (request?.uid === snapshot.key) addTycoonGuest(request);
  }, showTycoonDatabaseError, onChildAdded);

  const actionsRef = ref(realtimeDb, `rooms/${roomId}/actions`);
  listenToTycoon(actionsRef, (snapshot) => {
    const action = snapshot.val();
    if (action?.uid) {
      if (action.action === 'leave') releaseTycoonSeat(action.playerId, action.uid);
      else if (action.action?.type === 'trade') applyTycoonTrade(action.playerId, action.action, action.uid);
      else applyTycoonAction(action.playerId, action.action, action.uid);
    }
    remove(snapshot.ref).catch(showTycoonDatabaseError);
  }, showTycoonDatabaseError, onChildAdded);
}

function listenToTycoon(databaseRef, callback, onError, subscribe = onValue) {
  const unsubscribe = subscribe(databaseRef, callback, onError);
  tycoonUnsubscribers.push(unsubscribe);
}

function addTycoonGuest(request) {
  const game = state.tycoon;
  const guestName = typeof request.name === 'string' ? request.name.trim().slice(0, 20) : '';
  if (typeof request.playerId !== 'string' || typeof request.uid !== 'string' || !guestName) return;
  const existingPlayer = game?.players.find((player) => player.authUid === request.uid || player.id === request.playerId);
  if (existingPlayer) {
    set(ref(realtimeDb, `rooms/${state.roomId}/joinResults/${request.uid}`), 'accepted')
      .catch(showTycoonDatabaseError);
    return;
  }
  const botIndex = game?.players.findIndex((player) => player.kind === 'bot') ?? -1;
  if (!game || botIndex < 0) {
    set(ref(realtimeDb, `rooms/${state.roomId}/joinResults/${request.uid}`), 'full')
      .catch(showTycoonDatabaseError);
    return;
  }
  const bot = game.players[botIndex];
  const guest = { ...bot, id: request.playerId, authUid: request.uid, name: guestName, kind: 'human' };
  game.players[botIndex] = guest;
  Object.keys(game.owned).forEach((space) => {
    if (game.owned[space] === bot.id) game.owned[space] = guest.id;
  });
  game.log.push(`${guest.name} joined the game.`);
  game.message = `${guest.name} joined the room.`;
  publishTycoonSnapshot();
  set(ref(realtimeDb, `rooms/${state.roomId}/joinResults/${request.uid}`), 'accepted')
    .catch(showTycoonDatabaseError);
  render();
}

function releaseTycoonSeat(playerId, authUid) {
  const player = state.tycoon?.players.find((candidate) => candidate.id === playerId);
  if (!player || player.kind !== 'human' || player.authUid !== authUid) return;
  player.kind = 'bot';
  player.name = `Neighbor ${state.tycoon.players.indexOf(player)}`;
  delete player.authUid;
  state.tycoon.log.push(`${player.name} is taking over an open seat.`);
  state.tycoon.message = `${player.name} is back in the game.`;
  syncTycoonGame();
}

function publishTycoonSnapshot() {
  if (!state.roomHost || !state.tycoon || !state.roomId) return Promise.resolve();
  const roomId = state.roomId;
  const snapshot = structuredClone(state.tycoon);
  tycoonWriteQueue = tycoonWriteQueue
    .then(() => set(ref(realtimeDb, `rooms/${roomId}/game`), snapshot))
    .catch(showTycoonDatabaseError);
  return tycoonWriteQueue;
}

async function sendTycoonAction(action) {
  if (!realtimeDb || !firebaseAuth?.currentUser || !state.roomId) {
    state.notice = 'Not connected to the room. Rejoin before making a move.';
    render();
    return;
  }
  try {
    await push(ref(realtimeDb, `rooms/${state.roomId}/actions`), {
      uid: firebaseAuth.currentUser.uid,
      playerId: state.playerId,
      action,
    });
  } catch (error) {
    state.notice = `Could not send your move: ${error.message}`;
    render();
  }
}

function showTycoonDatabaseError(error) {
  state.roomStatus = `Firebase room error: ${error.message}`;
  state.notice = state.roomStatus;
  render();
}

function roomInviteUrl(roomId) {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('room', roomId);
  return url.toString();
}

async function copyRoomInvite() {
  if (!state.roomId) return;
  try {
    await navigator.clipboard.writeText(roomInviteUrl(state.roomId));
    state.notice = 'Invite link copied. Send it to your friends!';
  } catch {
    state.notice = `Copy this invite link: ${roomInviteUrl(state.roomId)}`;
  }
  render();
}

async function leaveTycoonRoom() {
  window.clearTimeout(tycoonBotTimer);
  if (state.roomHost && state.tycoon) {
    state.tycoon.ended = true;
    state.tycoon.message = 'The host closed this room.';
    await publishTycoonSnapshot();
  } else if (state.tycoon?.mode === 'online' && firebaseAuth?.currentUser) {
    await sendTycoonAction('leave');
  }
  disconnectTycoonChannel();
  state.tycoon = createTycoon();
  state.roomId = null;
  state.roomInviteId = null;
  state.roomHost = false;
  state.onlinePeers = {};
  const url = new URL(window.location.href);
  url.searchParams.delete('room');
  window.history.replaceState({}, '', url);
  render();
}

function disconnectTycoonChannel() {
  window.clearTimeout(tycoonBotTimer);
  tycoonUnsubscribers.forEach((unsubscribe) => unsubscribe());
  tycoonUnsubscribers = [];
}

function createBoardGameData(gameId, playerIds = []) {
  if (gameId === 'yahtzee') {
    return {
      dice: [],
      held: [],
      rolls: 0,
      playerScores: Object.fromEntries(playerIds.map((playerId) => [playerId, {}])),
      turnIndex: 0,
      finished: false,
      message: 'Invite friends, then roll the dice!',
    };
  }
  if (gameId === 'chess') return { fen: new Chess().fen(), message: '' };
  if (gameId === 'checkers') return createCheckers();
  if (gameId === 'pool') return createPool();
  throw new Error('This game does not support online rooms.');
}

function sanitizeBoardRoomPlayerName(value) {
  return typeof value === 'string'
    ? value.trim().slice(0, 20).replace(/[&<>"']/g, '') || 'Player'
    : 'Player';
}

function setBoardGameData(gameId, data) {
  if (gameId === 'yahtzee') state.yahtzee = data;
  else if (gameId === 'chess') {
    state.chess = new Chess(data.fen);
    state.chessMessage = data.message ?? '';
    state.chessSelected = null;
  } else if (gameId === 'checkers') state.checkers = data;
  else if (gameId === 'pool') state.pool = data;
}

function getBoardGameData(gameId) {
  if (gameId === 'yahtzee') return state.yahtzee;
  if (gameId === 'chess') return { fen: state.chess.fen(), message: state.chessMessage ?? '' };
  if (gameId === 'checkers') return state.checkers;
  if (gameId === 'pool') return state.pool;
  throw new Error('This game does not support online rooms.');
}

async function createBoardRoom(gameId) {
  if (!realtimeDb || !isFirebaseConfigured) {
    state.notice = 'Configure Firebase in .env to create an online room.';
    render();
    return;
  }
  try {
    if (!['yahtzee', 'chess', 'checkers', 'pool'].includes(gameId)) throw new Error('This game does not support online rooms.');
    disconnectBoardRoom();
    const user = await ensureFirebaseUser();
    const roomId = crypto.randomUUID();
    const playerId = crypto.randomUUID();
    const player = { id: playerId, authUid: user.uid, name: 'Host' };
    const room = {
      gameId,
      hostUid: user.uid,
      players: [player],
      data: createBoardGameData(gameId, [playerId]),
    };
    state.boardRoom = { id: roomId, gameId, playerId, uid: user.uid, host: true, players: room.players };
    state.boardRoomInviteId = null;
    state.boardRoomStatus = 'Room ready — invite a friend to join.';
    state.playerId = playerId;
    setBoardGameData(gameId, room.data);
    state.notice = '';
    await set(ref(realtimeDb, `rooms/${roomId}/game`), room);
    attachBoardRoomHostListeners(roomId);
  } catch (error) {
    state.notice = `Could not create an online room: ${error.message}`;
    disconnectBoardRoom();
    state.boardRoom = null;
  }
  render();
}

function attachBoardRoomHostListeners(roomId) {
  const requestsRef = ref(realtimeDb, `rooms/${roomId}/joinRequests`);
  const unsubscribeRequests = onChildAdded(requestsRef, (snapshot) => {
    const request = snapshot.val();
    if (!request || request.uid !== snapshot.key) return;
    boardRoomActionQueue = boardRoomActionQueue
      .then(() => addBoardRoomGuest(request))
      .catch(showBoardRoomError);
  }, showBoardRoomError);
  boardRoomUnsubscribers.push(unsubscribeRequests);

  const actionsRef = ref(realtimeDb, `rooms/${roomId}/actions`);
  const unsubscribeActions = onChildAdded(actionsRef, (snapshot) => {
    const entryRef = snapshot.ref;
    const entry = snapshot.val();
    boardRoomActionQueue = boardRoomActionQueue
      .then(async () => {
        if (entry?.uid) applyBoardRoomAction(entry.playerId, entry.uid, entry.action);
        await remove(entryRef);
      })
      .catch(showBoardRoomError);
  }, showBoardRoomError);
  boardRoomUnsubscribers.push(unsubscribeActions);
}

async function addBoardRoomGuest(request) {
  const room = state.boardRoom;
  const name = sanitizeBoardRoomPlayerName(request.name);
  if (!room || typeof request.uid !== 'string' || typeof request.playerId !== 'string') return;
  const existing = room.players.find((player) => player.authUid === request.uid || player.id === request.playerId);
  if (existing) {
    await set(ref(realtimeDb, `rooms/${room.id}/joinResults/${request.uid}`), 'accepted');
    return;
  }
  const limit = room.gameId === 'yahtzee' ? 6 : 2;
  if (room.players.length >= limit) {
    await set(ref(realtimeDb, `rooms/${room.id}/joinResults/${request.uid}`), 'full');
    return;
  }
  room.players.push({ id: request.playerId, authUid: request.uid, name });
  if (room.gameId === 'yahtzee') state.yahtzee.playerScores[request.playerId] = {};
  await publishBoardRoomSnapshot();
  await set(ref(realtimeDb, `rooms/${room.id}/joinResults/${request.uid}`), 'accepted');
  state.boardRoomStatus = `${name} joined the room.`;
  render();
}

async function joinBoardRoom(roomId, name) {
  if (!realtimeDb || !isFirebaseConfigured || !roomId) {
    state.boardRoomStatus = 'Online rooms need a configured Firebase project.';
    render();
    return;
  }
  name = name.trim().slice(0, 20).replace(/[&<>"']/g, '');
  if (!name) {
    state.boardRoomStatus = 'Enter a name without HTML symbols to join.';
    render();
    return;
  }
  try {
    const user = await ensureFirebaseUser();
    const playerId = getBoardRoomPlayerId(roomId);
    state.boardRoomStatus = 'Waiting for the room host…';
    const roomRef = ref(realtimeDb, `rooms/${roomId}/game`);
    const unsubscribeRoom = onValue(roomRef, (snapshot) => {
      if (!snapshot.exists()) {
        state.boardRoomStatus = 'Room not found or the host has left.';
        render();
        return;
      }
      const room = snapshot.val();
      if (!['yahtzee', 'chess', 'checkers', 'pool'].includes(room.gameId)) {
        state.boardRoomStatus = 'This invite is not for a supported board game.';
        render();
        return;
      }
      if (room.closed) {
        state.boardRoomStatus = 'The host has closed this room.';
        if (state.boardRoom) {
          disconnectBoardRoom();
          state.boardRoom = null;
          state.boardRoomInviteId = null;
          state.notice = state.boardRoomStatus;
          const url = new URL(window.location.href);
          url.searchParams.delete('boardRoom');
          url.searchParams.delete('boardGame');
          window.history.replaceState({}, '', url);
        }
        render();
        return;
      }
      const players = Array.isArray(room.players)
        ? room.players.map((candidate) => ({ ...candidate, name: sanitizeBoardRoomPlayerName(candidate.name) }))
        : [];
      const player = players.find((candidate) => candidate.authUid === user.uid || candidate.id === playerId);
      if (!player) {
        state.boardRoomStatus = 'Waiting for the host to accept your seat…';
        render();
        return;
      }
      state.boardRoom = { id: roomId, gameId: room.gameId, playerId: player.id, uid: user.uid, host: false, players };
      state.playerId = player.id;
      state.game = room.gameId;
      state.boardRoomInviteId = null;
      setBoardGameData(room.gameId, room.data);
      state.boardRoomStatus = '';
      render();
    }, showBoardRoomError);
    boardRoomUnsubscribers.push(unsubscribeRoom);

    const resultUnsubscribe = onValue(ref(realtimeDb, `rooms/${roomId}/joinResults/${user.uid}`), (snapshot) => {
      if (snapshot.val() === 'full') state.boardRoomStatus = 'This room is full.';
      else if (snapshot.val() === 'invalid') state.boardRoomStatus = 'Choose a name without HTML symbols.';
      else if (snapshot.val() === 'accepted' && !state.boardRoom) state.boardRoomStatus = 'You’re in — loading the game…';
      render();
    }, showBoardRoomError);
    boardRoomUnsubscribers.push(resultUnsubscribe);
    await set(ref(realtimeDb, `rooms/${roomId}/joinRequests/${user.uid}`), { uid: user.uid, playerId, name: name.slice(0, 20) });
  } catch (error) {
    state.boardRoomStatus = `Could not join this room: ${error.message}`;
    state.notice = state.boardRoomStatus;
    disconnectBoardRoom();
  }
  render();
}

function getBoardRoomPlayerId(roomId) {
  const key = `board-room:${roomId}`;
  try {
    const savedId = window.sessionStorage.getItem(key);
    if (savedId && /^[0-9a-f-]{36}$/i.test(savedId)) return savedId;
    const playerId = crypto.randomUUID();
    window.sessionStorage.setItem(key, playerId);
    return playerId;
  } catch {
    return crypto.randomUUID();
  }
}

function performBoardGameAction(action, localAction) {
  if (!state.boardRoom) {
    localAction?.();
    return;
  }
  if (state.boardRoom.host) {
    applyBoardRoomAction(state.boardRoom.playerId, state.boardRoom.uid, action);
    return;
  }
  sendBoardRoomAction(action);
}

function canUseBoardRoomTurn(turnIndex) {
  if (!state.boardRoom) return true;
  return state.boardRoom.players[turnIndex]?.id === state.boardRoom.playerId;
}

function sendBoardRoomAction(action) {
  const room = state.boardRoom;
  if (!realtimeDb || !firebaseAuth?.currentUser || !room) {
    state.notice = 'Not connected to the room. Rejoin before making a move.';
    render();
    return;
  }
  return push(ref(realtimeDb, `rooms/${room.id}/actions`), {
    uid: firebaseAuth.currentUser.uid,
    playerId: room.playerId,
    action,
  }).catch((error) => {
    state.notice = `Could not send your move: ${error.message}`;
    render();
  });
}

function applyBoardRoomAction(playerId, actorUid, action) {
  const room = state.boardRoom;
  if (!room || !action || typeof action.type !== 'string') return;
  const playerIndex = room.players.findIndex((player) => player.id === playerId && player.authUid === actorUid);
  if (playerIndex < 0) return;
  if (action.type === 'leave') {
    room.players = room.players.filter((player) => player.id !== playerId);
    if (room.gameId === 'yahtzee') delete state.yahtzee.playerScores[playerId];
    publishBoardRoomSnapshot();
    return;
  }
  const data = getBoardGameData(room.gameId);
  if (room.gameId === 'yahtzee') {
    if (action.type === 'yahtzee-new') {
      setBoardGameData(room.gameId, createBoardGameData(room.gameId, room.players.map((player) => player.id)));
    } else {
      if (data.turnIndex !== playerIndex || data.finished) return;
      if (action.type === 'yahtzee-roll' && data.rolls < 3) {
        data.dice = Array.from({ length: 5 }, (_, index) => data.held.includes(index) ? data.dice[index] : Math.floor(Math.random() * 6) + 1);
        data.rolls += 1;
        data.message = data.rolls === 3 ? 'Last roll! Pick a category to score.' : `Roll ${data.rolls} of 3 — hold the dice you like.`;
      } else if (action.type === 'yahtzee-hold' && Number.isInteger(action.index) && action.index >= 0 && action.index < 5 && data.rolls > 0 && data.rolls < 3) {
        data.held = data.held.includes(action.index) ? data.held.filter((held) => held !== action.index) : [...data.held, action.index];
      } else if (action.type === 'yahtzee-score' && typeof action.category === 'string' && data.dice.length) {
        const categories = ['Ones', 'Twos', 'Threes', 'Fours', 'Fives', 'Sixes', 'Three of a kind', 'Four of a kind', 'Full house', 'Small straight', 'Large straight', 'Chance', 'Yahtzee'];
        const scores = data.playerScores[playerId] ?? {};
        if (!categories.includes(action.category) || scores[action.category] !== undefined) return;
        scores[action.category] = scoreFor(data.dice, action.category);
        data.playerScores[playerId] = scores;
        data.dice = [];
        data.held = [];
        data.rolls = 0;
        const nextIndex = (playerIndex + 1) % room.players.length;
        data.turnIndex = nextIndex;
        data.finished = room.players.every((player) => Object.keys(data.playerScores[player.id] ?? {}).length === 13);
        data.message = data.finished ? 'All done — what a game!' : `${room.players[nextIndex].name} is up.`;
      } else return;
    }
  } else if (room.gameId === 'chess') {
    if (action.type === 'chess-new') {
      setBoardGameData(room.gameId, createBoardGameData(room.gameId));
      state.chessSelected = null;
    } else {
      const chess = state.chess;
      const expectedIndex = chess.turn() === 'w' ? 0 : 1;
      if (action.type !== 'chess-move' || expectedIndex !== playerIndex || typeof action.from !== 'string' || typeof action.to !== 'string') return;
      try {
        chess.move({ from: action.from, to: action.to, promotion: 'q' });
        state.chessMessage = chess.isCheckmate() ? 'Checkmate!' : chess.isCheck() ? 'Check!' : '';
        state.chessSelected = null;
      } catch {
        return;
      }
    }
  } else if (room.gameId === 'checkers') {
    if (action.type === 'checkers-new') {
      state.checkers = createCheckers();
    } else {
      if (action.type !== 'checkers-square' || (state.checkers.turn === 'r' ? 0 : 1) !== playerIndex
        || !Number.isInteger(action.row) || !Number.isInteger(action.col)
        || action.row < 0 || action.row > 7 || action.col < 0 || action.col > 7) return;
      moveCheckersSquare(action.row, action.col);
    }
  } else if (room.gameId === 'pool') {
    if (action.type === 'pool-new') {
      state.pool = createPool();
    } else {
      if (action.type !== 'pool-shot' || state.pool.turn !== playerIndex || state.pool.moving
        || !Number.isFinite(action.point?.x) || !Number.isFinite(action.point?.y)) return;
      const canvas = app.querySelector('#pool-canvas') ?? document.createElement('canvas');
      canvas.width = 760;
      canvas.height = 400;
      shootPool(state.pool, action.point, canvas);
      return;
    }
  }
  publishBoardRoomSnapshot();
  render();
}

function publishBoardRoomSnapshot() {
  const room = state.boardRoom;
  if (!room?.host || !realtimeDb) return Promise.resolve();
  const snapshot = {
    gameId: room.gameId,
    hostUid: room.uid,
    players: room.players,
    data: getBoardGameData(room.gameId),
    closed: room.closed === true,
  };
  boardRoomWriteQueue = boardRoomWriteQueue
    .then(() => set(ref(realtimeDb, `rooms/${room.id}/game`), structuredClone(snapshot)))
    .catch(showBoardRoomError);
  return boardRoomWriteQueue;
}

async function copyBoardRoomInvite() {
  const room = state.boardRoom;
  if (!room) return;
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('boardRoom', room.id);
  url.searchParams.set('boardGame', room.gameId);
  try {
    await navigator.clipboard.writeText(url.toString());
    state.notice = 'Invite link copied. Send it to your friend!';
  } catch {
    state.notice = `Copy this invite link: ${url.toString()}`;
  }
  render();
}

async function leaveBoardRoom() {
  const room = state.boardRoom;
  if (room?.host) {
    room.closed = true;
    await publishBoardRoomSnapshot();
  } else if (room) {
    await sendBoardRoomAction({ type: 'leave' });
  }
  disconnectBoardRoom();
  state.boardRoom = null;
  state.boardRoomInviteId = null;
  state.boardRoomStatus = '';
  const url = new URL(window.location.href);
  url.searchParams.delete('boardRoom');
  url.searchParams.delete('boardGame');
  window.history.replaceState({}, '', url);
  render();
}

function disconnectBoardRoom() {
  boardRoomUnsubscribers.forEach((unsubscribe) => unsubscribe());
  boardRoomUnsubscribers = [];
}

function showBoardRoomError(error) {
  state.boardRoomStatus = `Firebase room error: ${error.message}`;
  state.notice = state.boardRoomStatus;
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

let casinoBalanceRequestId = 0;

async function loadCasinoBalance(user) {
  const requestId = ++casinoBalanceRequestId;
  casinoBalanceUid = user && !user.isAnonymous ? user.uid : null;
  state.casinoBalanceReady = false;
  state.casinoBalanceError = '';

  if (!casinoBalanceUid) {
    render();
    return;
  }
  if (!realtimeDb) {
    state.casinoBalanceError = 'The casino database is not configured.';
    render();
    return;
  }

  const uid = casinoBalanceUid;
  render();
  let timeoutId;
  try {
    const snapshot = await Promise.race([
      get(ref(realtimeDb, `players/${uid}/casinoProgress`)),
      new Promise((_, reject) => {
        timeoutId = window.setTimeout(() => reject(new Error('The request timed out. Check your connection and try again.')), 15000);
      }),
    ]);
    if (requestId !== casinoBalanceRequestId) return;

    const progress = snapshot.val();
    if (progress && Number.isFinite(progress.balance) && progress.balance >= 0
      && Number.isFinite(progress.debt) && progress.debt >= 0) {
      state.casinoBalance = progress.balance;
      state.casinoDebt = progress.debt;
    } else {
      state.casinoBalance = 1000;
      state.casinoDebt = 0;
    }
    state.casinoBalanceReady = true;
  } catch (error) {
    if (requestId !== casinoBalanceRequestId) return;
    state.casinoBalanceError = error?.message ?? String(error);
  } finally {
    window.clearTimeout(timeoutId);
  }
  if (requestId === casinoBalanceRequestId) render();
}

if (firebaseAuth) {
  onAuthStateChanged(firebaseAuth, (user) => {
    state.user = user;
    loadCasinoBalance(user);
  });
}

const invitedRoomId = new URLSearchParams(window.location.search).get('room');
if (invitedRoomId) {
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(invitedRoomId)) {
    state.page = 'game';
    state.game = 'tycoon';
    state.roomInviteId = invitedRoomId;
  } else {
    state.notice = 'That room invite link is invalid.';
  }
}

const pokerRoomInviteId = new URLSearchParams(window.location.search).get('pokerRoom');
if (pokerRoomInviteId) {
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(pokerRoomInviteId)) {
    state.page = 'casino';
    state.casinoGame = 'poker';
    state.pokerRoomInviteId = pokerRoomInviteId;
  } else {
    state.notice = 'That Poker Night invite link is invalid.';
  }
}

const boardRoomInviteId = new URLSearchParams(window.location.search).get('boardRoom');
const boardRoomGameId = new URLSearchParams(window.location.search).get('boardGame');
if (boardRoomInviteId || boardRoomGameId) {
  if (
    boardRoomInviteId
    && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(boardRoomInviteId)
    && ['yahtzee', 'chess', 'checkers', 'pool'].includes(boardRoomGameId)
  ) {
    state.page = 'game';
    state.game = boardRoomGameId;
    state.boardRoomInviteId = boardRoomInviteId;
  } else {
    state.notice = 'That board game invite link is invalid.';
  }
}

render();
