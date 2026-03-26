/**
 * main.js - Bootstrap: wire everything together, start game
 */
window.Game = window.Game || {};

Game.init = function() {
  // Create state
  Game.createState();

  // Generate map
  Game.map.generate();

  // Get starting positions
  var s = Game.state;
  var starts = [
    { x: 3, y: 3 },
    { x: s.mapWidth - 4, y: s.mapHeight - 4 },
  ];

  // Create starting cities and units
  s.players.forEach(function(player, i) {
    var start = starts[i];
    Game.cities.create(player.id, start.x, start.y);
    Game.units.create('warrior', player.id, start.x + 1, start.y);
    Game.units.create('warrior', player.id, start.x, start.y + 1);
  });

  // Initial fog calculation for player 0
  Game.fog.recalculate(0);
  Game.fog.recalculate(1);

  // Render
  Game.render.draw();
  Game.ui.update();
};

// Start when DOM is ready
document.addEventListener('DOMContentLoaded', function() {
  Game.render.init();
  Game.input.init();
  Game.ui.init();
  Game.init();
});
