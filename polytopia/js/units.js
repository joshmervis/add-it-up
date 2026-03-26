/**
 * units.js - Unit creation, movement, pathfinding
 */
window.Game = window.Game || {};

Game.units = {};

Game.units.create = function(type, owner, x, y) {
  var s = Game.state;
  var def = Game.CONST.UNITS[type];
  var id = Game.nextId();
  var unit = {
    id: id,
    type: type,
    owner: owner,
    x: x, y: y,
    hp: def.hp,
    maxHp: def.hp,
    moved: false,
    attacked: false,
    convertedBy: null,      // ID of the MC that converted this unit (null if not converted)
    originalOwner: null,    // original owner before conversion
    convertedUnits: [],     // only for mind controllers: IDs of units they control
  };
  s.units[id] = unit;
  var tile = Game.getTile(x, y);
  if (tile) tile.unitId = id;

  // Reveal fog
  Game.fog.revealAround(x, y, owner, Game.CONST.VISION_RADIUS);

  return unit;
};

Game.units.remove = function(unitId) {
  var s = Game.state;
  var unit = s.units[unitId];
  if (!unit) return;

  // If this is a mind controller, revert all converted units
  if (unit.type === 'mindcontroller' && unit.convertedUnits.length > 0) {
    Game.units.revertConverts(unit);
  }

  // If this unit was converted, remove from MC's list
  if (unit.convertedBy !== null) {
    var mc = s.units[unit.convertedBy];
    if (mc) {
      mc.convertedUnits = mc.convertedUnits.filter(function(id) { return id !== unitId; });
    }
  }

  // Clear tile
  var tile = Game.getTile(unit.x, unit.y);
  if (tile && tile.unitId === unitId) tile.unitId = null;

  delete s.units[unitId];
};

Game.units.revertConverts = function(mc) {
  var s = Game.state;
  mc.convertedUnits.forEach(function(uid) {
    var u = s.units[uid];
    if (u && u.originalOwner !== null) {
      u.owner = u.originalOwner;
      u.convertedBy = null;
      u.originalOwner = null;
    }
  });
  mc.convertedUnits = [];
};

Game.units.getMovableTiles = function(unit) {
  var s = Game.state;
  var def = Game.CONST.UNITS[unit.type];
  var maxMove = def.movement;
  var player = s.players[unit.owner];

  // Roads bonus
  if (player.techs.has('roads')) {
    // Handled per-tile below
  }

  // BFS
  var visited = {};
  var queue = [{ x: unit.x, y: unit.y, steps: 0 }];
  visited[unit.x + ',' + unit.y] = true;
  var result = [];

  while (queue.length > 0) {
    var cur = queue.shift();
    if (cur.steps > 0) {
      var tile = Game.getTile(cur.x, cur.y);
      if (tile && tile.unitId === null) {
        result.push({ x: cur.x, y: cur.y });
      }
    }
    if (cur.steps >= maxMove) continue;

    Game.map.neighbors4(cur.x, cur.y).forEach(function(neighbor) {
      var key = neighbor.x + ',' + neighbor.y;
      if (visited[key]) return;

      var terrainDef = Game.CONST.TERRAIN[neighbor.terrain];
      var passable = terrainDef.passable;

      // Climbing allows mountain traversal
      if (neighbor.terrain === 'mountain' && player.techs.has('climbing')) passable = true;
      // Navigation allows water traversal
      if (neighbor.terrain === 'water' && player.techs.has('navigation')) passable = true;

      if (!passable) return;

      // Can't move through enemy units
      if (neighbor.unitId !== null) {
        var otherUnit = s.units[neighbor.unitId];
        if (otherUnit && otherUnit.owner !== unit.owner) return;
      }

      visited[key] = true;
      var moveCost = 1;
      // Roads: owned tiles cost 0.5 movement (rounded)
      if (player.techs.has('roads') && neighbor.owner === unit.owner) {
        moveCost = 0.5;
      }
      queue.push({ x: neighbor.x, y: neighbor.y, steps: cur.steps + moveCost });
    });
  }

  return result;
};

Game.units.getAttackTargets = function(unit) {
  var s = Game.state;
  var def = Game.CONST.UNITS[unit.type];
  var range = def.range;
  var targets = [];

  for (var dy = -range; dy <= range; dy++) {
    for (var dx = -range; dx <= range; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (Math.abs(dx) + Math.abs(dy) > range) continue;
      var tile = Game.getTile(unit.x + dx, unit.y + dy);
      if (tile && tile.unitId !== null) {
        var target = s.units[tile.unitId];
        if (target && target.owner !== unit.owner) {
          targets.push({ x: tile.x, y: tile.y });
        }
      }
    }
  }
  return targets;
};

Game.units.getConvertTargets = function(unit) {
  if (unit.type !== 'mindcontroller') return [];
  var def = Game.CONST.UNITS.mindcontroller;
  if (unit.convertedUnits.length >= def.maxConverts) return [];

  var s = Game.state;
  var range = def.range;
  var targets = [];

  for (var dy = -range; dy <= range; dy++) {
    for (var dx = -range; dx <= range; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (Math.abs(dx) + Math.abs(dy) > range) continue;
      var tile = Game.getTile(unit.x + dx, unit.y + dy);
      if (tile && tile.unitId !== null) {
        var target = s.units[tile.unitId];
        if (target && target.owner !== unit.owner && target.type !== 'mindcontroller') {
          targets.push({ x: tile.x, y: tile.y });
        }
      }
    }
  }
  return targets;
};

Game.units.move = function(unit, tx, ty) {
  var s = Game.state;
  // Clear old tile
  var oldTile = Game.getTile(unit.x, unit.y);
  if (oldTile) oldTile.unitId = null;

  unit.x = tx;
  unit.y = ty;
  unit.moved = true;

  var newTile = Game.getTile(tx, ty);
  if (newTile) newTile.unitId = unit.id;

  // Reveal fog
  Game.fog.revealAround(tx, ty, unit.owner, Game.CONST.VISION_RADIUS);

  // Check city capture
  if (newTile && newTile.cityId !== null) {
    var city = s.cities[newTile.cityId];
    if (city && city.owner !== unit.owner) {
      Game.cities.capture(city, unit.owner);
    }
  }
};

Game.units.convert = function(mc, target) {
  if (mc.type !== 'mindcontroller') return false;
  var def = Game.CONST.UNITS.mindcontroller;
  if (mc.convertedUnits.length >= def.maxConverts) return false;

  target.originalOwner = target.owner;
  target.owner = mc.owner;
  target.convertedBy = mc.id;
  mc.convertedUnits.push(target.id);
  mc.attacked = true;

  return true;
};
