/**
 * ai.js - Priority-based AI opponent
 */
window.Game = window.Game || {};

Game.ai = {};

Game.ai.takeTurn = function(callback) {
  var s = Game.state;
  var playerId = s.currentPlayer;
  var actions = [];

  // 1. Harvest resources
  s.tiles.forEach(function(tile) {
    if (tile.owner === playerId && tile.resource && !tile.resourceHarvested) {
      var requiredTech = Game.CONST.RESOURCE_TECH_REQUIRED[tile.resource];
      if (!requiredTech || s.players[playerId].techs.has(requiredTech)) {
        actions.push(function(cb) {
          Game.cities.harvestResource(tile);
          cb();
        });
      }
    }
  });

  // 2. Research tech
  var available = Game.tech.getAvailable(playerId);
  if (available.length > 0) {
    // Prefer military techs
    var preferred = ['hunting', 'riding', 'shields', 'climbing', 'farming', 'smithing', 'chivalry'];
    var techToResearch = null;
    for (var i = 0; i < preferred.length; i++) {
      if (available.indexOf(preferred[i]) !== -1 && Game.tech.canResearch(playerId, preferred[i])) {
        techToResearch = preferred[i];
        break;
      }
    }
    if (!techToResearch) {
      // Pick any affordable
      for (var i = 0; i < available.length; i++) {
        if (Game.tech.canResearch(playerId, available[i])) {
          techToResearch = available[i];
          break;
        }
      }
    }
    if (techToResearch) {
      actions.push(function(cb) {
        Game.tech.research(playerId, techToResearch);
        cb();
      });
    }
  }

  // 3. Train units from cities
  Object.values(s.cities).forEach(function(city) {
    if (city.owner !== playerId) return;
    actions.push(function(cb) {
      Game.ai.trainFromCity(city);
      cb();
    });
  });

  // 4. Move and attack with units
  var unitIds = Object.keys(s.units).filter(function(id) {
    return s.units[id].owner === playerId;
  });

  unitIds.forEach(function(uid) {
    actions.push(function(cb) {
      var unit = s.units[uid];
      if (!unit || unit.owner !== playerId) { cb(); return; }
      Game.ai.actWithUnit(unit);
      cb();
    });
  });

  // Execute actions with delays for visualization
  Game.ai.executeActions(actions, 0, function() {
    Game.render.draw();
    Game.ui.update();
    setTimeout(callback, 300);
  });
};

Game.ai.executeActions = function(actions, index, callback) {
  if (index >= actions.length) {
    callback();
    return;
  }
  actions[index](function() {
    Game.render.draw();
    setTimeout(function() {
      Game.ai.executeActions(actions, index + 1, callback);
    }, 150);
  });
};

Game.ai.trainFromCity = function(city) {
  var s = Game.state;
  var player = s.players[city.owner];

  // Count units
  var unitCount = 0;
  Object.values(s.units).forEach(function(u) {
    if (u.owner === city.owner) unitCount++;
  });

  if (unitCount >= 12) return; // Cap

  // Try to train best available unit
  var priorities = ['swordsman', 'knight', 'rider', 'archer', 'warrior'];
  for (var i = 0; i < priorities.length; i++) {
    if (Game.cities.canTrain(city, priorities[i])) {
      Game.cities.trainUnit(city, priorities[i]);
      return;
    }
  }
};

Game.ai.actWithUnit = function(unit) {
  var s = Game.state;
  if (unit.moved && unit.attacked) return;

  // Check for attack targets first - prioritize Mind Controllers
  if (!unit.attacked) {
    var targets = Game.units.getAttackTargets(unit);
    if (targets.length > 0) {
      // Prioritize Mind Controllers, then lowest HP
      var best = null;
      var bestScore = -1;
      targets.forEach(function(t) {
        var target = Game.getUnitAt(t.x, t.y);
        if (!target) return;
        var score = 0;
        if (target.type === 'mindcontroller') score += 100;
        score += (target.maxHp - target.hp); // Prefer wounded
        if (score > bestScore) { bestScore = score; best = t; }
      });
      if (best) {
        var defender = Game.getUnitAt(best.x, best.y);
        if (defender) {
          Game.combat.resolve(unit, defender);
          Game.render.draw();
          return;
        }
      }
    }
  }

  // Move toward nearest enemy city or unit
  if (!unit.moved) {
    var movable = Game.units.getMovableTiles(unit);
    if (movable.length === 0) return;

    var bestTarget = Game.ai.findNearestEnemy(unit);
    if (bestTarget) {
      // Pick movable tile closest to target
      var bestTile = null;
      var bestDist = Infinity;
      movable.forEach(function(m) {
        var d = Game.map.distance(m.x, m.y, bestTarget.x, bestTarget.y);
        if (d < bestDist) { bestDist = d; bestTile = m; }
      });
      if (bestTile) {
        Game.units.move(unit, bestTile.x, bestTile.y);
      }
    } else {
      // Explore: move toward nearest unexplored tile
      var bestTile = null;
      var bestDist = Infinity;
      movable.forEach(function(m) {
        // Score by how many unexplored tiles nearby
        var unexplored = 0;
        for (var dy = -2; dy <= 2; dy++) {
          for (var dx = -2; dx <= 2; dx++) {
            var t = Game.getTile(m.x + dx, m.y + dy);
            if (t && !t.explored[unit.owner]) unexplored++;
          }
        }
        if (unexplored > 0) {
          var d = Game.map.distance(m.x, m.y, unit.x, unit.y);
          if (unexplored > bestDist || (unexplored === bestDist && d < bestDist)) {
            bestDist = unexplored;
            bestTile = m;
          }
        }
      });
      if (bestTile) {
        Game.units.move(unit, bestTile.x, bestTile.y);
      } else if (movable.length > 0) {
        // Random move
        var idx = Math.floor(Math.random() * movable.length);
        Game.units.move(unit, movable[idx].x, movable[idx].y);
      }
    }

    // After moving, try to attack
    if (!unit.attacked && s.units[unit.id]) {
      var targets = Game.units.getAttackTargets(unit);
      if (targets.length > 0) {
        var t = targets[0];
        var defender = Game.getUnitAt(t.x, t.y);
        if (defender) {
          Game.combat.resolve(unit, defender);
        }
      }
    }
  }
};

Game.ai.findNearestEnemy = function(unit) {
  var s = Game.state;
  var best = null;
  var bestDist = Infinity;

  // Prefer cities over units
  Object.values(s.cities).forEach(function(c) {
    if (c.owner !== unit.owner) {
      var d = Game.map.distance(unit.x, unit.y, c.x, c.y);
      if (d < bestDist) { bestDist = d; best = { x: c.x, y: c.y }; }
    }
  });

  // Also consider nearby enemy units (if closer)
  Object.values(s.units).forEach(function(u) {
    if (u.owner !== unit.owner) {
      var d = Game.map.distance(unit.x, unit.y, u.x, u.y);
      if (d < bestDist * 0.7) { // Must be significantly closer
        bestDist = d;
        best = { x: u.x, y: u.y };
      }
    }
  });

  return best;
};
