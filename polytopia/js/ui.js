/**
 * ui.js - DOM-based UI panels: sidebar, tech tree modal, end-turn button
 */
window.Game = window.Game || {};

Game.ui = {};

Game.ui.init = function() {
  document.getElementById('btn-end-turn').addEventListener('click', function() {
    Game.endTurn();
  });

  document.getElementById('btn-tech-tree').addEventListener('click', function() {
    Game.ui.showTechTree();
  });

  document.getElementById('tech-modal-close').addEventListener('click', function() {
    document.getElementById('tech-modal').style.display = 'none';
  });

  document.getElementById('tech-modal').addEventListener('click', function(e) {
    if (e.target === this) this.style.display = 'none';
  });
};

Game.ui.update = function() {
  var s = Game.state;
  if (!s) return;

  var player = s.players[0];

  // Top bar
  document.getElementById('turn-display').textContent = 'Turn ' + s.turn + '/' + s.maxTurns;
  document.getElementById('stars-display').textContent = player.stars + ' (+' + player.starsPerTurn + '/turn)';
  document.getElementById('score-display').textContent = 'Score: ' + Game.calculateScore(0);

  // Left panel
  var panel = document.getElementById('info-panel');
  panel.innerHTML = '';

  if (s.selectedUnitId !== null) {
    var unit = s.units[s.selectedUnitId];
    if (unit) Game.ui.showUnitPanel(panel, unit);
  } else if (s.selectedCityId !== null) {
    var city = s.cities[s.selectedCityId];
    if (city) Game.ui.showCityPanel(panel, city);
  } else {
    panel.innerHTML = '<div class="panel-section"><h3>Polytopia</h3><p>Click a unit to move it.<br>Click a city to train units.<br>Press E or click End Turn.</p></div>';
  }
};

Game.ui.showUnitPanel = function(panel, unit) {
  var def = Game.CONST.UNITS[unit.type];
  var html = '<div class="panel-section">';
  html += '<h3>' + def.name + '</h3>';
  html += '<div class="stat-row"><span>HP:</span><span>' + unit.hp + '/' + unit.maxHp + '</span></div>';
  html += '<div class="stat-row"><span>Attack:</span><span>' + def.attack + '</span></div>';
  html += '<div class="stat-row"><span>Defense:</span><span>' + def.defense + '</span></div>';
  html += '<div class="stat-row"><span>Range:</span><span>' + def.range + '</span></div>';
  html += '<div class="stat-row"><span>Movement:</span><span>' + def.movement + '</span></div>';

  if (def.special) {
    var specials = {
      escape: 'Can move after attacking',
      ranged: 'Attacks at range',
      fortify: '+1 defense when stationary',
      noMoveAttack: 'Cannot move and attack same turn',
      persist: 'Acts again after a kill',
      convert: 'Converts enemy units',
    };
    html += '<div class="special-text">' + (specials[def.special] || def.special) + '</div>';
  }

  if (unit.type === 'mindcontroller') {
    html += '<div class="stat-row"><span>Converts:</span><span>' + unit.convertedUnits.length + '/' + def.maxConverts + '</span></div>';
  }

  if (unit.convertedBy !== null) {
    html += '<div class="converted-text">Converted unit</div>';
  }

  var status = [];
  if (unit.moved) status.push('Moved');
  if (unit.attacked) status.push('Attacked');
  if (status.length > 0) {
    html += '<div class="unit-status">' + status.join(', ') + '</div>';
  }

  html += '</div>';
  panel.innerHTML = html;
};

Game.ui.showCityPanel = function(panel, city) {
  var s = Game.state;
  var player = s.players[city.owner];
  var html = '<div class="panel-section">';
  html += '<h3>' + city.name + '</h3>';
  html += '<div class="stat-row"><span>Level:</span><span>' + city.level + '</span></div>';
  html += '<div class="stat-row"><span>Population:</span><span>' + city.population + '/' + city.populationGoal + '</span></div>';
  html += '<div class="stat-row"><span>Income:</span><span>+' + city.level + ' stars</span></div>';
  html += '</div>';

  html += '<div class="panel-section"><h4>Train Units</h4>';
  var unitTypes = ['warrior', 'rider', 'archer', 'defender', 'swordsman', 'catapult', 'knight', 'mindcontroller'];
  unitTypes.forEach(function(type) {
    var def = Game.CONST.UNITS[type];
    var canTrain = Game.cities.canTrain(city, type);
    var hasReq = !def.tech || player.techs.has(def.tech);

    if (hasReq) {
      html += '<button class="train-btn' + (canTrain ? '' : ' disabled') + '" ' +
        'data-unit="' + type + '" data-city="' + city.id + '"' +
        (canTrain ? '' : ' disabled') + '>' +
        def.name + ' (' + def.cost + '★)' +
        '</button>';
    }
  });
  html += '</div>';

  panel.innerHTML = html;

  // Bind train buttons
  panel.querySelectorAll('.train-btn:not(.disabled)').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var unitType = this.getAttribute('data-unit');
      var cityId = parseInt(this.getAttribute('data-city'));
      var c = s.cities[cityId];
      if (c) {
        Game.cities.trainUnit(c, unitType);
        Game.render.draw();
        Game.ui.update();
      }
    });
  });
};

Game.ui.showTechTree = function() {
  var s = Game.state;
  var player = s.players[0];
  var modal = document.getElementById('tech-modal');
  var grid = document.getElementById('tech-grid');
  grid.innerHTML = '';

  Object.keys(Game.CONST.TECHS).forEach(function(techId) {
    var def = Game.CONST.TECHS[techId];
    var researched = player.techs.has(techId);
    var canResearch = Game.tech.canResearch(0, techId);
    var prereqsMet = true;
    def.prereqs.forEach(function(p) {
      if (!player.techs.has(p)) prereqsMet = false;
    });

    var card = document.createElement('div');
    card.className = 'tech-card';
    if (researched) card.className += ' researched';
    else if (canResearch) card.className += ' available';
    else if (!prereqsMet) card.className += ' locked';
    else card.className += ' too-expensive';

    var prereqText = def.prereqs.length > 0 ?
      '<div class="tech-prereq">Requires: ' + def.prereqs.map(function(p) {
        return Game.CONST.TECHS[p].name;
      }).join(', ') + '</div>' : '';

    card.innerHTML =
      '<div class="tech-name">' + def.name + '</div>' +
      '<div class="tech-cost">' + (researched ? 'Researched' : def.cost + ' ★') + '</div>' +
      prereqText +
      '<div class="tech-unlocks">' + def.unlocks + '</div>';

    if (canResearch) {
      card.addEventListener('click', function() {
        Game.tech.research(0, techId);
        Game.ui.showTechTree(); // Refresh
        Game.render.draw();
        Game.ui.update();
      });
    }

    grid.appendChild(card);
  });

  modal.style.display = 'flex';
};

Game.ui.showGameOver = function() {
  var s = Game.state;
  var modal = document.getElementById('gameover-modal');
  var winner = s.players[s.winner];

  var html = '<h2>' + (s.winner === 0 ? 'Victory!' : 'Defeat!') + '</h2>';
  html += '<p>' + winner.name + ' wins!</p>';
  html += '<div class="scores">';
  s.players.forEach(function(p) {
    p.score = Game.calculateScore(p.id);
    html += '<div class="score-row"><span>' + p.name + '</span><span>' + p.score + ' pts</span></div>';
  });
  html += '</div>';
  html += '<button id="btn-new-game" class="action-btn">New Game</button>';

  document.getElementById('gameover-content').innerHTML = html;
  modal.style.display = 'flex';

  document.getElementById('btn-new-game').addEventListener('click', function() {
    modal.style.display = 'none';
    Game.init();
  });
};
