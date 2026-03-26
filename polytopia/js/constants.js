/**
 * constants.js - Game data definitions: terrain, units, techs, tuning
 */
window.Game = window.Game || {};

Game.CONST = {
  MAP_WIDTH: 24,
  MAP_HEIGHT: 24,
  MAX_TURNS: 30,
  STARTING_STARS: 5,
  VISION_RADIUS: 2,

  TERRAIN: {
    land:     { color: '#88cc55', passable: true,  defenseBonus: 1.0, name: 'Plains' },
    forest:   { color: '#447733', passable: true,  defenseBonus: 1.5, name: 'Forest' },
    mountain: { color: '#999999', passable: false, defenseBonus: 1.5, name: 'Mountain' },
    water:    { color: '#4488cc', passable: false, defenseBonus: 1.0, name: 'Water' },
    desert:   { color: '#d4b84f', passable: true,  defenseBonus: 0.8, name: 'Desert' },
  },

  RESOURCE_COLORS: {
    fruit:  '#ff8833',
    animal: '#8B4513',
    ore:    '#555555',
    fish:   '#66ccee',
    gems:   '#cc44ff',
  },

  RESOURCE_TECH_REQUIRED: {
    fruit:  'farming',
    animal: 'hunting',
    ore:    'climbing',
    fish:   'fishing',
    gems:   'mining',
  },

  UNITS: {
    warrior: {
      name: 'Warrior', hp: 10, attack: 2, defense: 2,
      range: 1, movement: 1, cost: 2, tech: null,
      special: null, letter: 'W',
    },
    rider: {
      name: 'Rider', hp: 10, attack: 2, defense: 1,
      range: 1, movement: 2, cost: 3, tech: 'riding',
      special: 'escape', letter: 'R',
    },
    archer: {
      name: 'Archer', hp: 10, attack: 2, defense: 1,
      range: 2, movement: 1, cost: 3, tech: 'hunting',
      special: 'ranged', letter: 'A',
    },
    defender: {
      name: 'Defender', hp: 15, attack: 1, defense: 3,
      range: 1, movement: 1, cost: 3, tech: 'shields',
      special: 'fortify', letter: 'D',
    },
    swordsman: {
      name: 'Swordsman', hp: 15, attack: 3, defense: 3,
      range: 1, movement: 1, cost: 5, tech: 'smithing',
      special: null, letter: 'S',
    },
    catapult: {
      name: 'Catapult', hp: 10, attack: 4, defense: 0,
      range: 3, movement: 1, cost: 8, tech: 'mathematics',
      special: 'noMoveAttack', letter: 'C',
    },
    knight: {
      name: 'Knight', hp: 10, attack: 3, defense: 1,
      range: 1, movement: 3, cost: 6, tech: 'chivalry',
      special: 'persist', letter: 'K',
    },
    mindcontroller: {
      name: 'Mind Controller', hp: 8, attack: 1, defense: 1,
      range: 2, movement: 1, cost: 10, tech: 'mindcontrol',
      special: 'convert', letter: 'M', maxConverts: 3,
    },
  },

  TECHS: {
    hunting:     { name: 'Hunting',      cost: 5,  prereqs: [],                   unlocks: 'Archer, harvest animals' },
    fishing:     { name: 'Fishing',      cost: 5,  prereqs: [],                   unlocks: 'Harvest fish' },
    farming:     { name: 'Farming',      cost: 5,  prereqs: [],                   unlocks: 'Harvest fruit' },
    climbing:    { name: 'Climbing',     cost: 5,  prereqs: [],                   unlocks: 'Traverse mountains, harvest ore' },
    riding:      { name: 'Riding',       cost: 7,  prereqs: [],                   unlocks: 'Rider unit' },
    shields:     { name: 'Shields',      cost: 7,  prereqs: [],                   unlocks: 'Defender unit' },
    forestry:    { name: 'Forestry',     cost: 7,  prereqs: ['hunting'],          unlocks: 'Lumber huts (+1 pop)' },
    mining:      { name: 'Mining',       cost: 7,  prereqs: ['climbing'],         unlocks: 'Mines, harvest gems' },
    roads:       { name: 'Roads',        cost: 7,  prereqs: ['riding'],           unlocks: '+1 movement on owned tiles' },
    smithing:    { name: 'Smithing',     cost: 8,  prereqs: ['shields'],          unlocks: 'Swordsman unit' },
    mathematics: { name: 'Mathematics',  cost: 10, prereqs: ['farming'],          unlocks: 'Catapult unit' },
    chivalry:    { name: 'Chivalry',     cost: 8,  prereqs: ['riding'],           unlocks: 'Knight unit' },
    navigation:  { name: 'Navigation',   cost: 8,  prereqs: ['fishing'],          unlocks: 'Water traversal' },
    mindcontrol: { name: 'Mind Control', cost: 15, prereqs: ['mathematics', 'shields'], unlocks: 'Mind Controller unit' },
  },

  PLAYER_COLORS: ['#4488ff', '#ff4444', '#44cc44', '#ffaa00'],

  CITY_NAMES: [
    'Xin-xi', 'Imperius', 'Bardur', 'Oumaji', 'Kickoo', 'Hoodrick',
    'Luxidoor', 'Vengir', 'Zebasi', 'Ai-Mo', 'Quetzali', 'Yadakk',
    'Aquarion', 'Elyrion', 'Polaris', 'Cymanti', 'Ancarta', 'Torenia',
    'Galatia', 'Meridia', 'Valoria', 'Duskholm', 'Rimewatch', 'Ashveil',
  ],
};
