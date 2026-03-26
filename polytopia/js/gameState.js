/**
 * gameState.js - Central game state and turn lifecycle
 */
window.Game = window.Game || {};

Game.state = null;

Game.createState = function() {
  var C = Game.CONST;
  Game.state = {
    turn: 1,
    maxTurns: C.MAX_TURNS,
    currentPlayer: 0,
    phase: 'playing', // 'playing' | 'gameOver'
    mapWidth: C.MAP_WIDTH,
    mapHeight: C.MAP_HEIGHT,
    tiles: [],
    units: {},
    cities: {},
    players: [
      {
        id: 0, name: 'Player', isAI: false,
        stars: C.STARTING_STARS, starsPerTurn: 1,
        techs: new Set(), color: C.PLAYER_COLORS[0], score: 0,
      },
      {
        id: 1, name: 'AI Tribe', isAI: true,
        stars: C.STARTING_STARS, starsPerTurn: 1,
        techs: new Set(), color: C.PLAYER_COLORS[1], score: 0,
      },
    ],
    nextId: 1,
    selectedUnitId: null,
    selectedCityId: null,
    movableTiles: [],    // tiles the selected unit can move to
    attackableTiles: [], // tiles the selected unit can attack
    convertableTiles: [], // tiles the selected MC can convert
    aiActing: false,
    winner: null,
  };
};

Game.nextId = function() {
  return Game.state.nextId++;
};

Game.getTile = function(x, y) {
  var s = Game.state;
  if (x < 0 || x >= s.mapWidth || y < 0 || y >= s.mapHeight) return null;
  return s.tiles[y * s.mapWidth + x];
};

Game.getUnitAt = function(x, y) {
  var tile = Game.getTile(x, y);
  if (!tile || tile.unitId === null) return null;
  return Game.state.units[tile.unitId] || null;
};

Game.getCityAt = function(x, y) {
  var tile = Game.getTile(x, y);
  if (!tile || tile.cityId === null) return null;
  return Game.state.cities[tile.cityId] || null;
};

Game.currentPlayer = function() {
  return Game.state.players[Game.state.currentPlayer];
};

Game.endTurn = function() {
  var s = Game.state;
  if (s.phase !== 'playing' || s.aiActing) return;

  Game.clearSelection();

  // Advance to next player
  s.currentPlayer = (s.currentPlayer + 1) % s.players.length;

  // If we wrapped around to player 0, increment turn
  if (s.currentPlayer === 0) {
    s.turn++;
    if (s.turn > s.maxTurns) {
      Game.endGame();
      return;
    }
  }

  var player = Game.currentPlayer();

  // Collect stars
  player.stars += player.starsPerTurn;

  // Reset units
  Object.values(s.units).forEach(function(u) {
    if (u.owner === player.id) {
      u.moved = false;
      u.attacked = false;
    }
  });

  // Recalculate fog
  Game.fog.recalculate(player.id);

  // Check win conditions
  Game.checkWinConditions();

  if (s.phase === 'playing' && player.isAI) {
    s.aiActing = true;
    Game.ai.takeTurn(function() {
      s.aiActing = false;
      Game.endTurn(); // AI auto-ends turn
    });
  } else {
    Game.render.draw();
    Game.ui.update();
  }
};

Game.clearSelection = function() {
  var s = Game.state;
  s.selectedUnitId = null;
  s.selectedCityId = null;
  s.movableTiles = [];
  s.attackableTiles = [];
  s.convertableTiles = [];
};

Game.calculateScore = function(playerId) {
  var s = Game.state;
  var score = 0;
  Object.values(s.cities).forEach(function(c) {
    if (c.owner === playerId) {
      score += 50 + c.level * 20;
    }
  });
  Object.values(s.units).forEach(function(u) {
    if (u.owner === playerId) score += 5;
  });
  var player = s.players[playerId];
  score += player.techs.size * 10;
  return score;
};

Game.checkWinConditions = function() {
  var s = Game.state;
  var cityOwners = new Set();
  Object.values(s.cities).forEach(function(c) { cityOwners.add(c.owner); });

  // Domination: one player owns all cities
  if (cityOwners.size === 1) {
    s.phase = 'gameOver';
    s.winner = Array.from(cityOwners)[0];
    return;
  }

  // Turn limit
  if (s.turn > s.maxTurns) {
    Game.endGame();
  }
};

Game.endGame = function() {
  var s = Game.state;
  s.phase = 'gameOver';
  var bestScore = -1;
  s.players.forEach(function(p) {
    p.score = Game.calculateScore(p.id);
    if (p.score > bestScore) {
      bestScore = p.score;
      s.winner = p.id;
    }
  });
  Game.render.draw();
  Game.ui.showGameOver();
};
