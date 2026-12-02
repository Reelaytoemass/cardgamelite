import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPokerAction,
  comparePokerHands,
  createPokerHostState,
  createPokerTable,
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
