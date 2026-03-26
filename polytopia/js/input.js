/**
 * input.js - Mouse/click event handling, tile selection
 */
window.Game = window.Game || {};

Game.input = {};

Game.input.init = function() {
  var canvas = Game.render.canvas;

  canvas.addEventListener('click', function(e) {
    if (Game.state.phase !== 'playing') return;
    if (Game.state.aiActing) return;
    if (Game.state.currentPlayer !== 0) return; // Only handle human player

    var rect = canvas.getBoundingClientRect();
    var mouseX = e.clientX - rect.left;
    var mouseY = e.clientY - rect.top;
    var pos = Game.render.tileFromPixel(mouseX, mouseY);
    if (!pos) return;

    Game.input.handleClick(pos.x, pos.y);
  });

  canvas.addEventListener('mousemove', function(e) {
    if (Game.state.phase !== 'playing') return;
    var rect = canvas.getBoundingClientRect();
    var mouseX = e.clientX - rect.left;
    var mouseY = e.clientY - rect.top;
    var pos = Game.render.tileFromPixel(mouseX, mouseY);
    Game.input.hoveredTile = pos;
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', function(e) {
    if (Game.state.phase !== 'playing') return;
    if (Game.state.aiActing) return;
    if (e.key === 'Escape') {
      Game.clearSelection();
      Game.render.draw();
      Game.ui.update();
    }
    if (e.key === 'Enter' || e.key === 'e') {
      Game.endTurn();
    }
  });
};

Game.input.handleClick = function(tx, ty) {
  var s = Game.state;
  var tile = Game.getTile(tx, ty);
  if (!tile) return;

  // If we have a selected unit and click on a movable tile: move
  if (s.selectedUnitId !== null) {
    var unit = s.units[s.selectedUnitId];

    // Check if clicking an attackable tile
    var isAttack = s.attackableTiles.some(function(t) { return t.x === tx && t.y === ty; });
    if (isAttack) {
      var defender = Game.getUnitAt(tx, ty);
      if (defender) {
        // Catapult: can't move+attack same turn
        if (unit.type === 'catapult' && unit.moved) {
          // Can't attack after moving
        } else {
          Game.combat.resolve(unit, defender);
          Game.clearSelection();
          Game.render.draw();
          Game.ui.update();
          Game.checkWinConditions();
          if (s.phase === 'gameOver') Game.ui.showGameOver();
          return;
        }
      }
    }

    // Check if clicking a convertable tile
    var isConvert = s.convertableTiles.some(function(t) { return t.x === tx && t.y === ty; });
    if (isConvert && unit.type === 'mindcontroller') {
      var target = Game.getUnitAt(tx, ty);
      if (target) {
        Game.units.convert(unit, target);
        Game.clearSelection();
        Game.render.draw();
        Game.ui.update();
        return;
      }
    }

    // Check if clicking a movable tile
    var isMovable = s.movableTiles.some(function(t) { return t.x === tx && t.y === ty; });
    if (isMovable) {
      Game.units.move(unit, tx, ty);

      // After moving, auto-select again if can still attack
      if (!unit.attacked) {
        Game.input.selectUnit(unit);
      } else {
        Game.clearSelection();
      }
      Game.render.draw();
      Game.ui.update();
      Game.checkWinConditions();
      if (s.phase === 'gameOver') Game.ui.showGameOver();
      return;
    }
  }

  // Click on own unit: select it
  if (tile.unitId !== null) {
    var clickedUnit = s.units[tile.unitId];
    if (clickedUnit && clickedUnit.owner === 0) {
      Game.input.selectUnit(clickedUnit);
      Game.render.draw();
      Game.ui.update();
      return;
    }
  }

  // Click on own city: select it
  if (tile.cityId !== null) {
    var city = s.cities[tile.cityId];
    if (city && city.owner === 0) {
      Game.clearSelection();
      s.selectedCityId = city.id;
      Game.render.draw();
      Game.ui.update();
      return;
    }
  }

  // Click on resource in own territory: try harvest
  if (tile.resource && !tile.resourceHarvested && tile.owner === 0) {
    if (Game.cities.harvestResource(tile)) {
      Game.render.draw();
      Game.ui.update();
      return;
    }
  }

  // Click elsewhere: deselect
  Game.clearSelection();
  Game.render.draw();
  Game.ui.update();
};

Game.input.selectUnit = function(unit) {
  var s = Game.state;
  Game.clearSelection();
  s.selectedUnitId = unit.id;

  if (!unit.moved) {
    s.movableTiles = Game.units.getMovableTiles(unit);
  }
  if (!unit.attacked) {
    s.attackableTiles = Game.units.getAttackTargets(unit);

    // Catapult: can't attack if already moved
    if (unit.type === 'catapult' && unit.moved) {
      s.attackableTiles = [];
    }

    // Mind controller convert targets
    if (unit.type === 'mindcontroller') {
      s.convertableTiles = Game.units.getConvertTargets(unit);
    }
  }
};
