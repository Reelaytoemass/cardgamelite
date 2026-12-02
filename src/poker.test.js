import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPokerAction,
  comparePokerHands,
  createPokerHostState,
  createPokerTable,
  choosePokerBotAction,
  evaluatePokerHand,
  pokerHandName,
  startPokerHand,
} from './poker.js';

const card = (rank, suit) => ({ rank, suit });

test('ranks Texas Hold’em hands and handles the ace-low straight', () => {
  const wheel = evaluatePokerHand([
    card(14, '♠'), card(2, '♥'), card(3, '♦'), card(4, '♣'), card(5, '♠'), card(9, '♦'), card(13, '♣'),
  ]);
  const quads = evaluatePokerHand([
    card(9, '♠'), card(9, '♥'), card(9, '♦'), card(9, '♣'), card(14, '♠'), card(2, '♦'), card(3, '♣'),
  ]);
  assert.equal(pokerHandName(wheel), 'Straight');
  assert.equal(wheel[1], 5);
  assert.equal(comparePokerHands(quads, wheel) > 0, true);
});

test('compares 7-card flushes and high cards using only five-card kickers', () => {
  const firstFlush = evaluatePokerHand([
    card(14, '♠'), card(11, '♠'), card(9, '♠'), card(7, '♠'), card(5, '♠'),
    card(3, '♠'), card(2, '♥'),
  ]);
  const tiedFlush = evaluatePokerHand([
    card(14, '♦'), card(11, '♦'), card(9, '♦'), card(7, '♦'), card(5, '♦'),
    card(4, '♦'), card(2, '♥'),
  ]);
  assert.equal(comparePokerHands(firstFlush, tiedFlush), 0);

  const aceHigh = evaluatePokerHand([
    card(14, '♠'), card(12, '♥'), card(10, '♦'), card(8, '♣'), card(6, '♠'),
    card(4, '♥'), card(2, '♦'),
  ]);
  const sameTopFive = evaluatePokerHand([
    card(14, '♦'), card(12, '♣'), card(10, '♠'), card(8, '♥'), card(6, '♦'),
    card(3, '♣'), card(2, '♠'),
  ]);
  assert.equal(comparePokerHands(aceHigh, sameTopFive), 0);
});

test('starts an eight-seat table with unique private cards and blinds', () => {
  const game = createPokerTable('host', 'Host');
  const hostState = createPokerHostState();
  startPokerHand(game, hostState, () => 0.5);

  assert.equal(game.status, 'playing');
  assert.equal(game.players.length, 8);
  assert.equal(game.pot, 30);
  const dealt = Object.values(hostState.holes).flat().map((item) => `${item.rank}${item.suit}`);
  assert.equal(new Set(dealt).size, 16);
  assert.equal(hostState.deck.length, 36);
  assert.equal(game.players.some((player) => player.kind === 'bot'), true);
});

test('bots sometimes call large all-in bets with weak hands', () => {
  const game = {
    players: [{
      id: 'bot',
      kind: 'bot',
      stack: 1000,
      roundBet: 0,
    }],
    turnId: 'bot',
    currentBet: 1000,
    community: [],
    canRaise: [],
  };
  const hostState = { holes: { bot: [card(2, '♠'), card(4, '♦')] } };

  assert.deepEqual(choosePokerBotAction(game, hostState, () => 0.4), { type: 'call' });
  assert.deepEqual(choosePokerBotAction(game, hostState, () => 0.99), { type: 'fold' });
});

test('calls advance to the flop and folding awards the pot', () => {
  const game = createPokerTable('host', 'Host');
  game.players.push({
    id: 'guest',
    authUid: 'guest',
    name: 'Guest',
    kind: 'human',
    stack: 1000,
    roundBet: 0,
    totalBet: 0,
    folded: false,
    allIn: false,
  });
  const hostState = createPokerHostState();
  startPokerHand(game, hostState, () => 0.5);

  let actions = 0;
  while (game.street === 'preflop' && actions < 10) {
    const player = game.players.find((candidate) => candidate.id === game.turnId);
    const type = game.currentBet > player.roundBet ? 'call' : 'check';
    assert.equal(applyPokerAction(game, hostState, player.id, { type }), true);
    actions += 1;
  }
  assert.equal(game.street, 'flop');
  assert.equal(game.community.length, 3);

  while (game.status === 'playing') {
    assert.equal(applyPokerAction(game, hostState, game.turnId, { type: 'fold' }), true);
  }
  assert.equal(game.winners.length, 1);
  assert.equal(game.status, 'between-hands');
  assert.equal(game.players.reduce((sum, player) => sum + player.stack, 0), 8000);
});

test('all-in side pots are awarded only to players eligible for each pot', () => {
  const game = createPokerTable('host', 'Host');
  game.players = [
    { id: 'a', name: 'A', kind: 'human', stack: 0, roundBet: 100, totalBet: 100, folded: false, allIn: true },
    { id: 'b', name: 'B', kind: 'human', stack: 0, roundBet: 50, totalBet: 50, folded: false, allIn: false },
    { id: 'c', name: 'C', kind: 'bot', stack: 0, roundBet: 100, totalBet: 100, folded: true, allIn: true },
    { id: 'd', name: 'D', kind: 'bot', stack: 0, roundBet: 200, totalBet: 200, folded: true, allIn: true },
  ];
  game.status = 'playing';
  game.street = 'turn';
  game.community = [card(2, '♠'), card(3, '♦'), card(4, '♥'), card(9, '♣')];
  game.currentBet = 100;
  game.pending = ['b'];
  game.turnId = 'b';
  const hostState = {
    deck: [card(6, '♣'), card(8, '♦')],
    holes: {
      a: [card(13, '♦'), card(13, '♥')],
      b: [card(14, '♣'), card(5, '♠')],
      c: [card(7, '♠'), card(7, '♥')],
    },
  };

  assert.equal(applyPokerAction(game, hostState, 'b', { type: 'all-in' }), true);
  assert.equal(game.status, 'between-hands');
  assert.deepEqual(game.winners.map(({ id, amount }) => [id, amount]), [['b', 300], ['a', 150]]);
  assert.equal(game.players.reduce((sum, player) => sum + player.stack, 0), 450);
});
