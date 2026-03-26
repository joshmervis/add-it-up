/**
 * combat.js - Damage calculation and attack resolution
 */
window.Game = window.Game || {};

Game.combat = {};

Game.combat.calculateDamage = function(attacker, defender) {
  var aDef = Game.CONST.UNITS[attacker.type];
  var dDef = Game.CONST.UNITS[defender.type];

  var defTile = Game.getTile(defender.x, defender.y);
  var terrainBonus = Game.CONST.TERRAIN[defTile.terrain].defenseBonus;

  // City defense bonus
  if (defTile.cityId !== null) terrainBonus = Math.max(terrainBonus, 2.0);

  // Fortify bonus for defenders that haven't moved
  var defenseVal = dDef.defense;
  if (defender.type === 'defender' && !defender.moved) {
    defenseVal += 1; // Fortify bonus
  }

  var attackForce = aDef.attack * (attacker.hp / attacker.maxHp);
  var defenseForce = defenseVal * terrainBonus;

  var damage = Math.round(attackForce * 4.5 / (1 + defenseForce / attackForce));
  return Math.max(1, damage); // Always at least 1 damage
};

Game.combat.resolve = function(attacker, defender) {
  var s = Game.state;
  var aDef = Game.CONST.UNITS[attacker.type];
  var dDef = Game.CONST.UNITS[defender.type];

  // Attacker deals damage
  var dmg = Game.combat.calculateDamage(attacker, defender);
  defender.hp -= dmg;

  var defenderDied = defender.hp <= 0;

  // If melee and defender survives, defender retaliates
  if (!defenderDied && aDef.range <= 1 && dDef.range <= 1) {
    var retalDmg = Game.combat.calculateDamage(defender, attacker);
    retalDmg = Math.round(retalDmg * 0.5); // Retaliation is weaker
    attacker.hp -= Math.max(1, retalDmg);
  }

  attacker.attacked = true;
  attacker.moved = true;

  if (defenderDied) {
    var dx = defender.x, dy = defender.y;
    Game.units.remove(defender.id);

    // Knight persist: if kill, can act again
    if (attacker.type === 'knight') {
      attacker.attacked = false;
      attacker.moved = false;
    }

    // Melee attacker moves onto the tile if adjacent
    if (aDef.range <= 1 && Game.map.distance(attacker.x, attacker.y, dx, dy) <= 1) {
      Game.units.move(attacker, dx, dy);
      attacker.moved = true;
    }
  }

  // Check if attacker died from retaliation
  if (attacker.hp <= 0) {
    Game.units.remove(attacker.id);
  }

  // Rider escape: can still move after attacking
  if (attacker.type === 'rider' && attacker.hp > 0) {
    attacker.moved = false;
  }

  return { defenderDied: defenderDied, attackerDied: attacker.hp <= 0 };
};
