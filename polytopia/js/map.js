/**
 * map.js - Procedural map generation, fog of war
 */
window.Game = window.Game || {};

Game.map = {};

Game.map.generate = function() {
  var s = Game.state;
  var W = s.mapWidth, H = s.mapHeight;

  // Generate heightmap with smoothing
  var noise = [];
  for (var i = 0; i < W * H; i++) noise[i] = Math.random();

  // Smooth 3 passes
  for (var pass = 0; pass < 3; pass++) {
    var smoothed = [];
    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var sum = 0, count = 0;
        for (var dy = -1; dy <= 1; dy++) {
          for (var dx = -1; dx <= 1; dx++) {
            var nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < W && ny >= 0 && ny < H) {
              sum += noise[ny * W + nx];
              count++;
            }
          }
        }
        smoothed[y * W + x] = sum / count;
      }
    }
    noise = smoothed;
  }

  // Generate moisture map for variety
  var moisture = [];
  for (var i = 0; i < W * H; i++) moisture[i] = Math.random();
  for (var pass = 0; pass < 2; pass++) {
    var smoothed = [];
    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var sum = 0, count = 0;
        for (var dy = -1; dy <= 1; dy++) {
          for (var dx = -1; dx <= 1; dx++) {
            var nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < W && ny >= 0 && ny < H) {
              sum += moisture[ny * W + nx];
              count++;
            }
          }
        }
        smoothed[y * W + x] = sum / count;
      }
    }
    moisture = smoothed;
  }

  // Create tiles
  s.tiles = [];
  for (var y = 0; y < H; y++) {
    for (var x = 0; x < W; x++) {
      var h = noise[y * W + x];
      var m = moisture[y * W + x];
      var terrain;

      if (h < 0.32) terrain = 'water';
      else if (h < 0.48) terrain = m < 0.4 ? 'desert' : 'land';
      else if (h < 0.65) terrain = m > 0.55 ? 'forest' : 'land';
      else terrain = 'mountain';

      s.tiles.push({
        x: x, y: y,
        terrain: terrain,
        resource: null,
        resourceHarvested: false,
        owner: null,
        cityId: null,
        unitId: null,
        visible: {},
        explored: {},
      });

      // Init visibility per player
      s.players.forEach(function(p) {
        s.tiles[y * W + x].visible[p.id] = false;
        s.tiles[y * W + x].explored[p.id] = false;
      });
    }
  }

  // Scatter resources
  Game.map.placeResources();

  // Ensure starting areas
  Game.map.prepareStartingAreas();
};

Game.map.placeResources = function() {
  var s = Game.state;
  var W = s.mapWidth, H = s.mapHeight;

  s.tiles.forEach(function(tile) {
    var rand = Math.random();
    if (tile.terrain === 'land' && rand < 0.15) {
      tile.resource = 'fruit';
    } else if (tile.terrain === 'forest' && rand < 0.2) {
      tile.resource = 'animal';
    } else if (tile.terrain === 'mountain' && rand < 0.2) {
      tile.resource = 'ore';
    } else if (tile.terrain === 'desert' && rand < 0.12) {
      tile.resource = 'gems';
    } else if (tile.terrain === 'water' && rand < 0.12) {
      // Fish only adjacent to land
      var adjLand = false;
      Game.map.neighbors4(tile.x, tile.y).forEach(function(n) {
        if (n.terrain !== 'water') adjLand = true;
      });
      if (adjLand) tile.resource = 'fish';
    }
  });
};

Game.map.prepareStartingAreas = function() {
  var s = Game.state;
  var W = s.mapWidth, H = s.mapHeight;

  // Player 0: top-left area, Player 1: bottom-right area
  var starts = [
    { x: 3, y: 3 },
    { x: W - 4, y: H - 4 },
  ];

  starts.forEach(function(start, playerId) {
    // Clear a 3x3 area around start to be land
    for (var dy = -1; dy <= 1; dy++) {
      for (var dx = -1; dx <= 1; dx++) {
        var tile = Game.getTile(start.x + dx, start.y + dy);
        if (tile) {
          if (tile.terrain === 'water' || tile.terrain === 'mountain') {
            tile.terrain = 'land';
          }
        }
      }
    }

    // Ensure at least 2 resources nearby
    var resourceCount = 0;
    for (var dy = -2; dy <= 2; dy++) {
      for (var dx = -2; dx <= 2; dx++) {
        var tile = Game.getTile(start.x + dx, start.y + dy);
        if (tile && tile.resource) resourceCount++;
      }
    }
    while (resourceCount < 2) {
      var dx = Math.floor(Math.random() * 3) - 1;
      var dy = Math.floor(Math.random() * 3) - 1;
      if (dx === 0 && dy === 0) continue;
      var tile = Game.getTile(start.x + dx, start.y + dy);
      if (tile && !tile.resource && tile.terrain === 'land') {
        tile.resource = Math.random() < 0.5 ? 'fruit' : 'animal';
        resourceCount++;
      }
    }
  });

  return starts;
};

Game.map.neighbors4 = function(x, y) {
  var result = [];
  var dirs = [[-1,0],[1,0],[0,-1],[0,1]];
  dirs.forEach(function(d) {
    var tile = Game.getTile(x + d[0], y + d[1]);
    if (tile) result.push(tile);
  });
  return result;
};

Game.map.distance = function(x1, y1, x2, y2) {
  return Math.abs(x1 - x2) + Math.abs(y1 - y2);
};

// Fog of war
Game.fog = {};

Game.fog.revealAround = function(x, y, playerId, radius) {
  var s = Game.state;
  radius = radius || Game.CONST.VISION_RADIUS;
  for (var dy = -radius; dy <= radius; dy++) {
    for (var dx = -radius; dx <= radius; dx++) {
      if (Math.abs(dx) + Math.abs(dy) <= radius) {
        var tile = Game.getTile(x + dx, y + dy);
        if (tile) {
          tile.visible[playerId] = true;
          tile.explored[playerId] = true;
        }
      }
    }
  }
};

Game.fog.recalculate = function(playerId) {
  var s = Game.state;
  // Reset visibility
  s.tiles.forEach(function(t) { t.visible[playerId] = false; });

  // Reveal around units
  Object.values(s.units).forEach(function(u) {
    if (u.owner === playerId) {
      Game.fog.revealAround(u.x, u.y, playerId, Game.CONST.VISION_RADIUS);
    }
  });

  // Reveal around cities
  Object.values(s.cities).forEach(function(c) {
    if (c.owner === playerId) {
      var radius = c.level >= 2 ? 3 : 2;
      Game.fog.revealAround(c.x, c.y, playerId, radius);
    }
  });
};
