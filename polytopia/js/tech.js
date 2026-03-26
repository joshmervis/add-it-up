/**
 * tech.js - Tech tree state management and unlock logic
 */
window.Game = window.Game || {};

Game.tech = {};

Game.tech.canResearch = function(playerId, techId) {
  var s = Game.state;
  var player = s.players[playerId];
  var techDef = Game.CONST.TECHS[techId];
  if (!techDef) return false;

  // Already researched
  if (player.techs.has(techId)) return false;

  // Check prerequisites
  for (var i = 0; i < techDef.prereqs.length; i++) {
    if (!player.techs.has(techDef.prereqs[i])) return false;
  }

  // Check cost
  if (player.stars < techDef.cost) return false;

  return true;
};

Game.tech.research = function(playerId, techId) {
  var s = Game.state;
  if (!Game.tech.canResearch(playerId, techId)) return false;

  var player = s.players[playerId];
  var techDef = Game.CONST.TECHS[techId];

  player.stars -= techDef.cost;
  player.techs.add(techId);

  // Climbing: reveal mountains passability (handled in movement)
  // Navigation: reveal water passability (handled in movement)

  return true;
};

Game.tech.getAvailable = function(playerId) {
  var result = [];
  Object.keys(Game.CONST.TECHS).forEach(function(techId) {
    var player = Game.state.players[playerId];
    var techDef = Game.CONST.TECHS[techId];

    // Skip already researched
    if (player.techs.has(techId)) return;

    // Check prerequisites
    var prereqsMet = true;
    for (var i = 0; i < techDef.prereqs.length; i++) {
      if (!player.techs.has(techDef.prereqs[i])) { prereqsMet = false; break; }
    }
    if (!prereqsMet) return;

    result.push(techId);
  });
  return result;
};
