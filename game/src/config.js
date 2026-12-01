// Sunpetal Garden: configuration — crops, seasons, tools, layout, tuning.
// All original art, names and numbers; no asset from any commercial game.
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 800;

export const COLS = 8;
export const ROWS = 4;
export const DAYS_PER_SEASON = 8;
export const TOTAL_DAYS = 32;
export const GOAL_COINS = 300;
export const DAY_SECONDS = 40;

export const SEASONS = [
  { name: 'Spring', color: '#7ec850', sky: '#bfe8ff', ground: '#8fce62', emoji: '🌱' },
  { name: 'Summer', color: '#f2b705', sky: '#aee3ff', ground: '#a5d84f', emoji: '☀️' },
  { name: 'Autumn', color: '#e07b39', sky: '#ffd9a0', ground: '#c9a35c', emoji: '🍂' },
  { name: 'Winter', color: '#7fb2e5', sky: '#dfeefc', ground: '#d7e6d0', emoji: '❄️' },
];

// Growth stages: 0 seed, 1 sprout, 2 growing, 3 mature (ready to harvest).
export const CROPS = {
  carrot: {
    name: 'Carrot', season: 0, days: 3, seedCost: 2, sell: 6,
    leaf: '#3f9e4d', fruit: '#ff8c2e', key: 'carrot',
  },
  lettuce: {
    name: 'Lettuce', season: 0, days: 2, seedCost: 2, sell: 4,
    leaf: '#6fbf3f', fruit: '#9ede6b', key: 'lettuce',
  },
  sunflower: {
    name: 'Sunflower', season: 1, days: 3, seedCost: 3, sell: 8,
    leaf: '#4d8f3a', fruit: '#ffd21f', key: 'sunflower',
  },
  tomato: {
    name: 'Tomato', season: 1, days: 4, seedCost: 4, sell: 10,
    leaf: '#2f7d32', fruit: '#e53935', key: 'tomato',
  },
  strawberry: {
    name: 'Strawberry', season: 1, days: 4, seedCost: 5, sell: 12,
    leaf: '#388e3c', fruit: '#ef2d5e', key: 'strawberry',
  },
  pumpkin: {
    name: 'Pumpkin', season: 2, days: 5, seedCost: 6, sell: 16,
    leaf: '#558b2f', fruit: '#ff7f11', key: 'pumpkin',
  },
};
export const CROP_ORDER = ['carrot', 'lettuce', 'sunflower', 'tomato', 'strawberry', 'pumpkin'];

export const TOOLS = {
  hoe: { name: 'Hoe', key: 'H', hint: 'Till grass into soil' },
  seed: { name: 'Seeds', key: '1-6', hint: 'Plant the selected seed' },
  water: { name: 'Watering Can', key: 'W', hint: 'Water a plot' },
  basket: { name: 'Harvest Basket', key: 'B', hint: 'Pick ripe crops' },
  shovel: { name: 'Shovel', key: 'X', hint: 'Clear weeds & snails' },
};
export const TOOL_ORDER = ['hoe', 'seed', 'water', 'basket', 'shovel'];

export const START_COINS = 30;
export const START_SEEDS = { carrot: 4, lettuce: 4, sunflower: 2, tomato: 2, strawberry: 2, pumpkin: 2 };
export const FESTIVAL_DAY = 24; // end of Autumn: Harvest Festival bonus
export const FESTIVAL_HARVEST_TARGET = 15;
export const FESTIVAL_BONUS = 40;

export const RAIN_CHANCE = 0.18;
export const WEED_CHANCE = 0.10;
export const SNAIL_CHANCE = 0.12;

// Layout (canvas coordinates, 1280x800).
export const LAYOUT = {
  topBar: { x: 0, y: 0, w: 1280, h: 64 },
  garden: { x: 20, y: 76, w: 860, h: 640 },
  sidebar: { x: 900, y: 76, w: 360, h: 640 },
  bottomBar: { x: 20, y: 728, w: 1240, h: 56 },
};
