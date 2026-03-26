/**
 * render.js - Canvas rendering for map, units, cities, fog, overlays
 */
window.Game = window.Game || {};

Game.render = {};

Game.render.canvas = null;
Game.render.ctx = null;
Game.render.tileSize = 0;
Game.render.offsetX = 0;
Game.render.offsetY = 0;

Game.render.init = function() {
  Game.render.canvas = document.getElementById('game-canvas');
  Game.render.ctx = Game.render.canvas.getContext('2d');
  Game.render.resize();
  window.addEventListener('resize', Game.render.resize);
};

Game.render.resize = function() {
  var canvas = Game.render.canvas;
  var container = canvas.parentElement;
  canvas.width = container.clientWidth;
  canvas.height = container.clientHeight;

  if (!Game.state) return;
  var s = Game.state;
  Game.render.tileSize = Math.floor(Math.min(
    canvas.width / s.mapWidth,
    canvas.height / s.mapHeight
  ));
  Game.render.offsetX = Math.floor((canvas.width - Game.render.tileSize * s.mapWidth) / 2);
  Game.render.offsetY = Math.floor((canvas.height - Game.render.tileSize * s.mapHeight) / 2);
  Game.render.draw();
};

Game.render.draw = function() {
  if (!Game.state) return;
  var ctx = Game.render.ctx;
  var canvas = Game.render.canvas;
  var s = Game.state;
  var ts = Game.render.tileSize;
  var ox = Game.render.offsetX;
  var oy = Game.render.offsetY;
  var playerId = 0; // Always show from player 0's perspective

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Draw tiles
  for (var y = 0; y < s.mapHeight; y++) {
    for (var x = 0; x < s.mapWidth; x++) {
      var tile = s.tiles[y * s.mapWidth + x];
      var px = ox + x * ts;
      var py = oy + y * ts;

      if (!tile.explored[playerId]) {
        // Never seen: dark
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(px, py, ts, ts);
        continue;
      }

      var terrainDef = Game.CONST.TERRAIN[tile.terrain];

      if (!tile.visible[playerId]) {
        // Explored but not currently visible: dim
        ctx.fillStyle = terrainDef.color;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(px, py, ts, ts);
        ctx.globalAlpha = 1.0;
        // Grid line
        ctx.strokeStyle = 'rgba(0,0,0,0.15)';
        ctx.strokeRect(px, py, ts, ts);
        continue;
      }

      // Fully visible tile
      ctx.fillStyle = terrainDef.color;
      ctx.fillRect(px, py, ts, ts);

      // Terrain decorations
      Game.render.drawTerrainDetail(ctx, tile, px, py, ts);

      // Resource
      if (tile.resource && !tile.resourceHarvested) {
        Game.render.drawResource(ctx, tile, px, py, ts);
      }

      // City border highlight
      if (tile.owner !== null) {
        var ownerColor = s.players[tile.owner].color;
        ctx.strokeStyle = ownerColor;
        ctx.lineWidth = 2;
        // Draw border on edges where neighbor is different owner
        var dirs = [[-1,0,'left'],[1,0,'right'],[0,-1,'top'],[0,1,'bottom']];
        dirs.forEach(function(d) {
          var neighbor = Game.getTile(x + d[0], y + d[1]);
          if (!neighbor || neighbor.owner !== tile.owner) {
            ctx.beginPath();
            if (d[2] === 'left') { ctx.moveTo(px, py); ctx.lineTo(px, py + ts); }
            if (d[2] === 'right') { ctx.moveTo(px + ts, py); ctx.lineTo(px + ts, py + ts); }
            if (d[2] === 'top') { ctx.moveTo(px, py); ctx.lineTo(px + ts, py); }
            if (d[2] === 'bottom') { ctx.moveTo(px, py + ts); ctx.lineTo(px + ts, py + ts); }
            ctx.stroke();
          }
        });
        ctx.lineWidth = 1;
      }

      // Grid line
      ctx.strokeStyle = 'rgba(0,0,0,0.1)';
      ctx.strokeRect(px, py, ts, ts);
    }
  }

  // Draw overlays (movable, attackable, convertable tiles)
  Game.render.drawOverlays(ctx, ox, oy, ts);

  // Draw cities
  Object.values(s.cities).forEach(function(city) {
    var tile = Game.getTile(city.x, city.y);
    if (tile && tile.visible[playerId]) {
      Game.render.drawCity(ctx, city, ox + city.x * ts, oy + city.y * ts, ts);
    }
  });

  // Draw units
  Object.values(s.units).forEach(function(unit) {
    var tile = Game.getTile(unit.x, unit.y);
    if (tile && tile.visible[playerId]) {
      Game.render.drawUnit(ctx, unit, ox + unit.x * ts, oy + unit.y * ts, ts);
    }
  });

  // Draw selection highlight
  if (s.selectedUnitId !== null) {
    var unit = s.units[s.selectedUnitId];
    if (unit) {
      var px = ox + unit.x * ts;
      var py = oy + unit.y * ts;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(px + 2, py + 2, ts - 4, ts - 4);
      ctx.lineWidth = 1;
    }
  }

  if (s.selectedCityId !== null) {
    var city = s.cities[s.selectedCityId];
    if (city) {
      var px = ox + city.x * ts;
      var py = oy + city.y * ts;
      ctx.strokeStyle = '#ffff00';
      ctx.lineWidth = 3;
      ctx.strokeRect(px + 1, py + 1, ts - 2, ts - 2);
      ctx.lineWidth = 1;
    }
  }
};

Game.render.drawTerrainDetail = function(ctx, tile, px, py, ts) {
  var cx = px + ts / 2;
  var cy = py + ts / 2;

  if (tile.terrain === 'mountain') {
    // Triangle
    ctx.fillStyle = '#776655';
    ctx.beginPath();
    ctx.moveTo(cx, py + ts * 0.2);
    ctx.lineTo(px + ts * 0.25, py + ts * 0.8);
    ctx.lineTo(px + ts * 0.75, py + ts * 0.8);
    ctx.closePath();
    ctx.fill();
    // Snow cap
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx, py + ts * 0.2);
    ctx.lineTo(cx - ts * 0.1, py + ts * 0.35);
    ctx.lineTo(cx + ts * 0.1, py + ts * 0.35);
    ctx.closePath();
    ctx.fill();
  } else if (tile.terrain === 'forest') {
    // Simple tree
    ctx.fillStyle = '#335522';
    ctx.beginPath();
    ctx.arc(cx, cy - ts * 0.1, ts * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(cx - ts * 0.04, cy + ts * 0.1, ts * 0.08, ts * 0.2);
  } else if (tile.terrain === 'water') {
    // Waves
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + ts * 0.2, cy);
    ctx.quadraticCurveTo(px + ts * 0.35, cy - ts * 0.1, px + ts * 0.5, cy);
    ctx.quadraticCurveTo(px + ts * 0.65, cy + ts * 0.1, px + ts * 0.8, cy);
    ctx.stroke();
  }
};

Game.render.drawResource = function(ctx, tile, px, py, ts) {
  var color = Game.CONST.RESOURCE_COLORS[tile.resource];
  var size = ts * 0.15;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(px + ts * 0.8, py + ts * 0.8, size, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.stroke();
};

Game.render.drawCity = function(ctx, city, px, py, ts) {
  var color = Game.state.players[city.owner].color;

  // City base
  ctx.fillStyle = color;
  ctx.fillRect(px + ts * 0.15, py + ts * 0.25, ts * 0.7, ts * 0.55);

  // Roof
  ctx.beginPath();
  ctx.moveTo(px + ts * 0.1, py + ts * 0.3);
  ctx.lineTo(px + ts * 0.5, py + ts * 0.05);
  ctx.lineTo(px + ts * 0.9, py + ts * 0.3);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  // Outline
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + ts * 0.15, py + ts * 0.25, ts * 0.7, ts * 0.55);
  ctx.beginPath();
  ctx.moveTo(px + ts * 0.1, py + ts * 0.3);
  ctx.lineTo(px + ts * 0.5, py + ts * 0.05);
  ctx.lineTo(px + ts * 0.9, py + ts * 0.3);
  ctx.closePath();
  ctx.stroke();

  // Level number
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold ' + Math.floor(ts * 0.35) + 'px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(city.level, px + ts * 0.5, py + ts * 0.58);

  // Population bar
  var barW = ts * 0.6;
  var barH = ts * 0.08;
  var barX = px + ts * 0.2;
  var barY = py + ts * 0.85;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(barX, barY, barW, barH);
  var pct = city.population / city.populationGoal;
  ctx.fillStyle = '#ffdd44';
  ctx.fillRect(barX, barY, barW * pct, barH);
};

Game.render.drawUnit = function(ctx, unit, px, py, ts) {
  var color = Game.state.players[unit.owner].color;
  var unitDef = Game.CONST.UNITS[unit.type];
  var cx = px + ts / 2;
  var cy = py + ts / 2;
  var r = ts * 0.3;

  // Unit circle
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Converted indicator (purple ring)
  if (unit.convertedBy !== undefined && unit.convertedBy !== null) {
    ctx.strokeStyle = '#cc44ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Letter
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold ' + Math.floor(ts * 0.3) + 'px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(unitDef.letter, cx, cy);

  // HP bar
  var barW = ts * 0.6;
  var barH = ts * 0.06;
  var barX = px + ts * 0.2;
  var barY = py + ts * 0.85;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(barX, barY, barW, barH);
  var hpPct = unit.hp / unit.maxHp;
  ctx.fillStyle = hpPct > 0.5 ? '#44cc44' : hpPct > 0.25 ? '#cccc44' : '#cc4444';
  ctx.fillRect(barX, barY, barW * hpPct, barH);

  // Dimmed if already moved
  if (unit.moved && unit.attacked && unit.owner === 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
};

Game.render.drawOverlays = function(ctx, ox, oy, ts) {
  var s = Game.state;

  // Movable tiles (blue)
  s.movableTiles.forEach(function(pos) {
    ctx.fillStyle = 'rgba(68, 136, 255, 0.3)';
    ctx.fillRect(ox + pos.x * ts, oy + pos.y * ts, ts, ts);
  });

  // Attackable tiles (red)
  s.attackableTiles.forEach(function(pos) {
    ctx.fillStyle = 'rgba(255, 68, 68, 0.35)';
    ctx.fillRect(ox + pos.x * ts, oy + pos.y * ts, ts, ts);
  });

  // Convertable tiles (purple)
  s.convertableTiles.forEach(function(pos) {
    ctx.fillStyle = 'rgba(204, 68, 255, 0.35)';
    ctx.fillRect(ox + pos.x * ts, oy + pos.y * ts, ts, ts);
  });
};

Game.render.tileFromPixel = function(mouseX, mouseY) {
  var ts = Game.render.tileSize;
  var ox = Game.render.offsetX;
  var oy = Game.render.offsetY;
  var tx = Math.floor((mouseX - ox) / ts);
  var ty = Math.floor((mouseY - oy) / ts);
  if (tx < 0 || tx >= Game.state.mapWidth || ty < 0 || ty >= Game.state.mapHeight) return null;
  return { x: tx, y: ty };
};
