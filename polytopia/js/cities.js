/**
 * cities.js - City creation, borders, population, production
 */
window.Game = window.Game || {};

Game.cities = {};

Game.cities.create = function(owner, x, y, name) {
  var s = Game.state;
  var id = Game.nextId();
  var city = {
    id: id,
    name: name || Game.CONST.CITY_NAMES[id % Game.CONST.CITY_NAMES.length],
    owner: owner,
    x: x, y: y,
    population: 0,
    level: 1,
    populationGoal: 3, // need 3 pop to reach level 2
  };
  s.cities[id] = city;

  var tile = Game.getTile(x, y);
  if (tile) tile.cityId = id;

  // Set borders
  Game.cities.updateBorders(city);

  // Recalculate stars per turn
  Game.cities.recalcStars(owner);

  // Reveal fog
  Game.fog.revealAround(x, y, owner, 2);

  return city;
};

Game.cities.updateBorders = function(city) {
  var s = Game.state;
  var radius = city.level >= 2 ? 2 : 1;

  for (var dy = -radius; dy <= radius; dy++) {
    for (var dx = -radius; dx <= radius; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > radius) continue;
      var tile = Game.getTile(city.x + dx, city.y + dy);
      if (tile) {
        // Only claim if unowned or owned by same player
        if (tile.owner === null || tile.owner === city.owner) {
          tile.owner = city.owner;
        }
      }
    }
  }
};

Game.cities.capture = function(city, newOwner) {
  var s = Game.state;
  var oldOwner = city.owner;

  // Remove old borders
  s.tiles.forEach(function(t) {
    if (t.owner === oldOwner) {
      // Check if any other city of old owner claims this tile
      var claimed = false;
      Object.values(s.cities).forEach(function(c) {
        if (c.owner === oldOwner && c.id !== city.id) {
          var r = c.level >= 2 ? 2 : 1;
          if (Game.map.distance(t.x, t.y, c.x, c.y) <= r) claimed = true;
        }
      });
      if (!claimed) t.owner = null;
    }
  });

  city.owner = newOwner;
  Game.cities.updateBorders(city);
  Game.cities.recalcStars(newOwner);
  Game.cities.recalcStars(oldOwner);
};

Game.cities.recalcStars = function(playerId) {
  var s = Game.state;
  var total = 0;
  Object.values(s.cities).forEach(function(c) {
    if (c.owner === playerId) total += c.level;
  });
  s.players[playerId].starsPerTurn = Math.max(1, total);
};

Game.cities.addPopulation = function(city, amount) {
  city.population += amount;
  if (city.population >= city.populationGoal && city.level < 5) {
    city.level++;
    city.population = 0;
    city.populationGoal = city.level + 2;
    Game.cities.updateBorders(city);
    Game.cities.recalcStars(city.owner);
  }
};

Game.cities.harvestResource = function(tile) {
  var s = Game.state;
  if (!tile.resource || tile.resourceHarvested) return false;
  if (tile.owner === null) return false;

  var requiredTech = Game.CONST.RESOURCE_TECH_REQUIRED[tile.resource];
  var player = s.players[tile.owner];
  if (requiredTech && !player.techs.has(requiredTech)) return false;

  tile.resourceHarvested = true;

  // Find nearest owned city
  var bestCity = null;
  var bestDist = Infinity;
  Object.values(s.cities).forEach(function(c) {
    if (c.owner === tile.owner) {
      var d = Game.map.distance(tile.x, tile.y, c.x, c.y);
      if (d < bestDist) { bestDist = d; bestCity = c; }
    }
  });

  if (bestCity) {
    Game.cities.addPopulation(bestCity, 1);
  }

  return true;
};

Game.cities.canTrain = function(city, unitType) {
  var s = Game.state;
  var def = Game.CONST.UNITS[unitType];
  var player = s.players[city.owner];

  // Check tech requirement
  if (def.tech && !player.techs.has(def.tech)) return false;

  // Check cost
  if (player.stars < def.cost) return false;

  // Check tile is empty
  var tile = Game.getTile(city.x, city.y);
  if (tile.unitId !== null) return false;

  return true;
};

Game.cities.trainUnit = function(city, unitType) {
  var s = Game.state;
  if (!Game.cities.canTrain(city, unitType)) return null;

  var def = Game.CONST.UNITS[unitType];
  var player = s.players[city.owner];
  player.stars -= def.cost;

  var unit = Game.units.create(unitType, city.owner, city.x, city.y);
  unit.moved = true;  // Can't move on the turn created
  unit.attacked = true;
  return unit;
};
