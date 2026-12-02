export const POKER_MAX_PLAYERS = 8;
export const POKER_STARTING_STACK = 1000;
export const POKER_SMALL_BLIND = 10;
export const POKER_BIG_BLIND = 20;

const suits = ['♠', '♥', '♦', '♣'];
const rankNames = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
const handNames = ['High card', 'One pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];

export function createPokerTable(hostUid, hostName) {
  return {
    hostUid,
    status: 'waiting',
    players: [{
      id: hostUid,
      authUid: hostUid,
      name: hostName,
      kind: 'human',
      stack: POKER_STARTING_STACK,
      roundBet: 0,
      totalBet: 0,
      folded: false,
      allIn: false,
    }],
    handNumber: 0,
    dealerId: null,
    street: 'waiting',
    smallBlind: POKER_SMALL_BLIND,
    bigBlind: POKER_BIG_BLIND,
    community: [],
    pot: 0,
    currentBet: 0,
    minRaise: POKER_BIG_BLIND,
    pending: [],
    canRaise: [],
    turnId: null,
    winners: [],
    message: 'Invite friends, then start the table. Bots will fill the open seats.',
  };
}

export function createPokerHostState() {
  return { deck: [], holes: {} };
}

export function startPokerHand(game, hostState, random = Math.random) {
  game.players = game.players.filter((player) => player.stack > 0);
  if (game.status === 'waiting') {
    let botNumber = 1;
    while (game.players.length < POKER_MAX_PLAYERS) {
      const id = `poker-bot-${botNumber}`;
      if (!game.players.some((player) => player.id === id)) {
        game.players.push({
          id,
          name: `Dealer Bot ${botNumber}`,
          kind: 'bot',
          stack: POKER_STARTING_STACK,
          roundBet: 0,
          totalBet: 0,
          folded: false,
          allIn: false,
        });
      }
      botNumber += 1;
    }
  }
  if (game.players.length < 2) {
    game.status = 'complete';
    game.turnId = null;
    game.message = `${game.players[0]?.name ?? 'The table'} wins the tournament.`;
    return;
  }

  const previousDealer = game.players.findIndex((player) => player.id === game.dealerId);
  const dealerIndex = previousDealer < 0 ? 0 : (previousDealer + 1) % game.players.length;
  game.dealerId = game.players[dealerIndex].id;
  const deck = createDeck();
  shuffle(deck, random);
  hostState.deck = deck;
  hostState.holes = {};
  game.players.forEach((player) => {
    player.roundBet = 0;
    player.totalBet = 0;
    player.folded = false;
    player.allIn = false;
    hostState.holes[player.id] = [hostState.deck.pop(), hostState.deck.pop()];
  });
  game.community = [];
  game.winners = [];
  game.street = 'preflop';
  const blindLevel = Math.min(5, Math.floor(game.handNumber / 5));
  game.smallBlind = POKER_SMALL_BLIND * (2 ** blindLevel);
  game.bigBlind = POKER_BIG_BLIND * (2 ** blindLevel);
  game.handNumber += 1;
  game.status = 'playing';
  game.currentBet = 0;
  game.minRaise = game.bigBlind;
  game.pending = [];
  game.canRaise = [];

  const smallBlindIndex = game.players.length === 2 ? dealerIndex : (dealerIndex + 1) % game.players.length;
  const bigBlindIndex = (smallBlindIndex + 1) % game.players.length;
  postBlind(game, game.players[smallBlindIndex], game.smallBlind);
  postBlind(game, game.players[bigBlindIndex], game.bigBlind);
  game.currentBet = Math.max(...game.players.map((player) => player.roundBet));
  const firstToAct = game.players.length === 2 ? dealerIndex : (bigBlindIndex + 1) % game.players.length;
  game.pending = playersClockwise(game, firstToAct, (player) => !player.folded && !player.allIn);
  game.canRaise = [...game.pending];
  game.pot = totalPot(game);
  game.message = `${game.players[dealerIndex].name} has the button. Blinds are ${game.smallBlind}/${game.bigBlind}.`;
  progressPokerHand(game, hostState);
}

export function applyPokerAction(game, hostState, playerId, action) {
  const player = game.players.find((candidate) => candidate.id === playerId);
  if (game.status !== 'playing' || game.turnId !== playerId || !player || player.folded || player.allIn) return false;
  const toCall = Math.max(0, game.currentBet - player.roundBet);
  const canRaise = game.canRaise.includes(playerId);

  if (action.type === 'fold') {
    player.folded = true;
    removeFromPending(game, playerId);
    game.message = `${player.name} folds.`;
  } else if (action.type === 'check') {
    if (toCall > 0) return false;
    removeFromPending(game, playerId);
    game.message = `${player.name} checks.`;
  } else if (action.type === 'call') {
    const paid = payChips(player, Math.min(toCall, player.stack));
    player.allIn = player.stack === 0;
    removeFromPending(game, playerId);
    game.message = paid === 0 ? `${player.name} checks.` : `${player.name} calls ${paid}.`;
  } else if (action.type === 'raise' || action.type === 'all-in') {
    const maxTotal = player.roundBet + player.stack;
    if (action.type === 'all-in' && maxTotal <= game.currentBet) {
      payChips(player, player.stack);
      player.allIn = true;
      removeFromPending(game, playerId);
      game.message = `${player.name} calls all-in.`;
      game.pot = totalPot(game);
      progressPokerHand(game, hostState);
      return true;
    }
    if (!canRaise) return false;
    const target = action.type === 'all-in' ? maxTotal : Number(action.amount);
    const minimum = game.currentBet === 0 ? POKER_BIG_BLIND : game.currentBet + game.minRaise;
    if (!Number.isInteger(target) || target <= game.currentBet || target > maxTotal
      || (target < minimum && target !== maxTotal)) return false;

    const oldBet = game.currentBet;
    payChips(player, target - player.roundBet);
    player.allIn = player.stack === 0;
    game.currentBet = player.roundBet;
    const raiseSize = game.currentBet - oldBet;
    const fullRaise = raiseSize >= game.minRaise;
    if (fullRaise) {
      game.minRaise = raiseSize;
      game.canRaise = playersClockwise(game, (game.players.indexOf(player) + 1) % game.players.length,
        (candidate) => candidate.id !== playerId && !candidate.folded && !candidate.allIn);
      game.pending = [...game.canRaise];
    } else {
      game.canRaise = game.canRaise.filter((id) => id !== playerId);
      game.pending = playersClockwise(game, (game.players.indexOf(player) + 1) % game.players.length,
        (candidate) => !candidate.folded && !candidate.allIn && candidate.roundBet < game.currentBet);
    }
    game.message = `${player.name} ${oldBet ? 'raises to' : 'bets'} ${game.currentBet}${player.allIn ? ' all-in' : ''}.`;
  } else {
    return false;
  }

  game.pot = totalPot(game);
  progressPokerHand(game, hostState);
  return true;
}

export function getPokerMinimumRaise(game) {
  return game.currentBet === 0 ? game.bigBlind : game.currentBet + game.minRaise;
}

export function choosePokerBotAction(game, hostState, random = Math.random) {
  const player = game.players.find((candidate) => candidate.id === game.turnId);
  if (!player || player.kind !== 'bot') return null;
  const toCall = Math.max(0, game.currentBet - player.roundBet);
  if (toCall === 0) {
    const strength = botHandStrength(hostState.holes[player.id] ?? [], game.community);
    if (game.canRaise.includes(player.id) && strength >= 6 && random() < 0.18) {
      return { type: 'raise', amount: Math.min(player.roundBet + player.stack, getPokerMinimumRaise(game)) };
    }
    return { type: 'check' };
  }
  const strength = botHandStrength(hostState.holes[player.id] ?? [], game.community);
  if (toCall > player.stack * 0.45 && strength < 5) {
    const callChance = Math.min(0.8, 0.45 + strength * 0.08);
    if (random() > callChance) return { type: 'fold' };
  }
  if (game.canRaise.includes(player.id) && strength >= 7 && player.stack > toCall + game.minRaise && random() < 0.2) {
    return { type: 'raise', amount: Math.min(player.roundBet + player.stack, getPokerMinimumRaise(game)) };
  }
  return { type: 'call' };
}

export function evaluatePokerHand(cards) {
  if (cards.length < 5) return null;
  let best = null;
  for (let a = 0; a < cards.length - 4; a += 1) {
    for (let b = a + 1; b < cards.length - 3; b += 1) {
      for (let c = b + 1; c < cards.length - 2; c += 1) {
        for (let d = c + 1; d < cards.length - 1; d += 1) {
          for (let e = d + 1; e < cards.length; e += 1) {
            const score = scoreFive([cards[a], cards[b], cards[c], cards[d], cards[e]]);
            if (!best || comparePokerHands(score, best) > 0) best = score;
          }
        }
      }
    }
  }
  return best;
}

export function comparePokerHands(first, second) {
  for (let index = 0; index < Math.max(first.length, second.length); index += 1) {
    const difference = (first[index] ?? 0) - (second[index] ?? 0);
    if (difference) return difference;
  }
  return 0;
}

export function pokerHandName(score) {
  return handNames[score[0]] ?? 'High card';
}

function createDeck() {
  return suits.flatMap((suit) => Array.from({ length: 13 }, (_, index) => ({ rank: index + 2, suit })));
}

function shuffle(deck, random) {
  for (let index = deck.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [deck[index], deck[other]] = [deck[other], deck[index]];
  }
}

function postBlind(game, player, amount) {
  payChips(player, amount);
  player.allIn = player.stack === 0;
}

function payChips(player, amount) {
  const paid = Math.min(player.stack, Math.max(0, amount));
  player.stack -= paid;
  player.roundBet += paid;
  player.totalBet += paid;
  return paid;
}

function removeFromPending(game, playerId) {
  game.pending = game.pending.filter((id) => id !== playerId);
  game.canRaise = game.canRaise.filter((id) => id !== playerId);
}

function playersClockwise(game, startIndex, predicate) {
  return Array.from({ length: game.players.length }, (_, offset) => game.players[(startIndex + offset) % game.players.length])
    .filter(predicate)
    .map((player) => player.id);
}

function totalPot(game) {
  return game.players.reduce((total, player) => total + player.totalBet, 0);
}

function progressPokerHand(game, hostState) {
  const contenders = game.players.filter((player) => !player.folded);
  if (contenders.length === 1) {
    awardUncontestedPot(game, contenders[0]);
    return;
  }

  game.pending = game.pending.filter((id) => {
    const player = game.players.find((candidate) => candidate.id === id);
    return player && !player.folded && !player.allIn;
  });
  if (game.pending.length) {
    game.turnId = game.pending[0];
    return;
  }

  const canAct = contenders.filter((player) => !player.allIn);
  if (canAct.length <= 1) {
    runOutBoard(game, hostState);
    settleShowdown(game, hostState);
    return;
  }

  if (game.street === 'river') {
    settleShowdown(game, hostState);
    return;
  }

  dealNextStreet(game, hostState);
  const dealerIndex = game.players.findIndex((player) => player.id === game.dealerId);
  game.pending = playersClockwise(game, (dealerIndex + 1) % game.players.length,
    (player) => !player.folded && !player.allIn);
  game.canRaise = [...game.pending];
  if (game.pending.length <= 1) {
    runOutBoard(game, hostState);
    settleShowdown(game, hostState);
    return;
  }
  game.turnId = game.pending[0];
}

function dealNextStreet(game, hostState) {
  if (game.street === 'preflop') {
    hostState.deck.pop();
    game.community.push(hostState.deck.pop(), hostState.deck.pop(), hostState.deck.pop());
    game.street = 'flop';
  } else if (game.street === 'flop' || game.street === 'turn') {
    hostState.deck.pop();
    game.community.push(hostState.deck.pop());
    game.street = game.street === 'flop' ? 'turn' : 'river';
  }
  game.players.forEach((player) => { player.roundBet = 0; });
  game.currentBet = 0;
  game.minRaise = game.bigBlind;
  game.message = `${game.street[0].toUpperCase()}${game.street.slice(1)} — ${game.pending.length ? 'action is on' : 'dealing the next card'}.`;
}

function runOutBoard(game, hostState) {
  while (game.community.length < 5) {
    if (game.community.length === 0) hostState.deck.pop();
    else if (game.community.length === 3 || game.community.length === 4) hostState.deck.pop();
    const cardsToDeal = game.community.length === 0 ? 3 : 1;
    for (let index = 0; index < cardsToDeal; index += 1) game.community.push(hostState.deck.pop());
  }
  game.street = 'river';
  game.players.forEach((player) => { player.roundBet = 0; });
  game.currentBet = 0;
}

function awardUncontestedPot(game, winner) {
  const amount = totalPot(game);
  winner.stack += amount;
  game.winners = [{ id: winner.id, name: winner.name, amount, hand: '' }];
  endPokerHand(game, amount, `${winner.name} wins ${amount} chips — everyone else folded.`);
}

function settleShowdown(game, hostState) {
  const contributors = game.players.filter((player) => player.totalBet > 0);
  const levels = [...new Set(contributors.map((player) => player.totalBet))].sort((a, b) => a - b);
  const awards = new Map();
  let previousLevel = 0;
  const revealed = {};
  game.players.filter((player) => !player.folded).forEach((player) => {
    revealed[player.id] = hostState.holes[player.id];
  });

  levels.forEach((level) => {
    const inLayer = contributors.filter((player) => player.totalBet >= level);
    const layerAmount = (level - previousLevel) * inLayer.length;
    const potEligible = inLayer.filter((player) => !player.folded);
    const eligible = potEligible.length ? potEligible : game.players.filter((player) => !player.folded);
    const ranked = eligible.map((player) => ({
      player,
      score: evaluatePokerHand([...(hostState.holes[player.id] ?? []), ...game.community]),
    })).sort((a, b) => comparePokerHands(b.score, a.score));
    const best = ranked[0].score;
    const winners = ranked.filter((candidate) => comparePokerHands(candidate.score, best) === 0);
    const share = Math.floor(layerAmount / winners.length);
    let remainder = layerAmount - share * winners.length;
    winners.forEach(({ player, score }) => {
      const amount = share + (remainder-- > 0 ? 1 : 0);
      player.stack += amount;
      const previous = awards.get(player.id) ?? { id: player.id, name: player.name, amount: 0, hand: pokerHandName(score) };
      previous.amount += amount;
      awards.set(player.id, previous);
    });
    previousLevel = level;
  });

  const sortedAwards = [...awards.values()].sort((a, b) => b.amount - a.amount);
  const summary = sortedAwards.map((winner) => `${winner.name} wins ${winner.amount} with ${winner.hand}`).join('. ');
  game.showdownHands = revealed;
  game.winners = sortedAwards;
  endPokerHand(game, totalPot(game), summary || 'The hand is a draw.');
}

function endPokerHand(game, amount, message) {
  game.lastPot = amount;
  game.pot = 0;
  game.pending = [];
  game.canRaise = [];
  game.turnId = null;
  const remaining = game.players.filter((player) => player.stack > 0);
  game.status = remaining.length <= 1 ? 'complete' : 'between-hands';
  game.message = game.status === 'complete' && remaining[0]
    ? `${remaining[0].name} wins the tournament. ${message}`
    : message;
}

function scoreFive(cards) {
  const ranks = cards.map((card) => card.rank).sort((a, b) => b - a);
  const counts = new Map();
  ranks.forEach((rank) => counts.set(rank, (counts.get(rank) ?? 0) + 1));
  const groups = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const suitCounts = new Map();
  cards.forEach((card) => suitCounts.set(card.suit, (suitCounts.get(card.suit) ?? 0) + 1));
  const flushSuit = [...suitCounts].find(([, count]) => count >= 5)?.[0];
  const flushRanks = flushSuit
    ? cards.filter((card) => card.suit === flushSuit).map((card) => card.rank).sort((a, b) => b - a).slice(0, 5)
    : [];
  const flush = flushRanks.length === 5;
  const unique = [...new Set(ranks)].sort((a, b) => b - a);
  const straightHigh = unique.length === 5 && unique[0] - unique[4] === 4
    ? unique[0]
    : unique.join(',') === '14,5,4,3,2' ? 5 : 0;
  const flushStraightHigh = flush
    ? (() => {
        const flushUnique = [...new Set(flushRanks)].sort((a, b) => b - a);
        return flushUnique.length === 5 && flushUnique[0] - flushUnique[4] === 4
          ? flushUnique[0]
          : flushUnique.join(',') === '14,5,4,3,2' ? 5 : 0;
      })()
    : 0;
  if (flush && flushStraightHigh) return [8, flushStraightHigh];
  if (groups[0][1] === 4) return [7, groups[0][0], groups[1][0]];
  if (groups[0][1] === 3 && groups[1][1] === 2) return [6, groups[0][0], groups[1][0]];
  if (flush) return [5, ...flushRanks];
  if (straightHigh) return [4, straightHigh];
  if (groups[0][1] === 3) {
    const kickers = groups.slice(1).map(([rank]) => rank).sort((a, b) => b - a).slice(0, 2);
    return [3, groups[0][0], ...kickers];
  }
  if (groups[0][1] === 2 && groups[1][1] === 2) return [2, Math.max(groups[0][0], groups[1][0]), Math.min(groups[0][0], groups[1][0]), groups[2][0]];
  if (groups[0][1] === 2) {
    const kickers = groups.slice(1).map(([rank]) => rank).sort((a, b) => b - a).slice(0, 3);
    return [1, groups[0][0], ...kickers];
  }
  return [0, ...unique.slice(0, 5)];
}

function botHandStrength(holeCards, community) {
  const cards = [...holeCards, ...community];
  if (cards.length >= 5) return evaluatePokerHand(cards)[0] * 2;
  const [first, second] = holeCards;
  if (!first || !second) return 0;
  if (first.rank === second.rank) return 4 + first.rank / 14;
  const high = Math.max(first.rank, second.rank);
  const low = Math.min(first.rank, second.rank);
  return (high >= 12 ? 2 : 0) + (high + low) / 14 + (first.suit === second.suit ? 0.5 : 0);
}

export function cardLabel(card) {
  return `${rankNames[card.rank] ?? card.rank}${card.suit}`;
}
