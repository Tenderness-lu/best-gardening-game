// Sunpetal Garden input: mouse + keyboard, translating clicks into the tool
// actions the world understands, and clicks on the sidebar into shop/tool
// choices. Coordinates are canvas pixels (1280x800); main.js scales them.
import { CROPS, CROP_ORDER, TOOLS } from './config.js';
import { Renderer, plotAtPoint, SCREEN_PLAY } from './render.js';

// Wire canvas events. `game` is the controller object in main.js (it owns
// world, ui, sounds and the renderer); the handlers only call its methods.
export function attachInput(canvas, game) {
  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 800,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    game.renderer.mouse = { x: p.x, y: p.y, inside: true };
    game.renderer.hoverPlot = plotAtPoint(p.x, p.y);
  });
  canvas.addEventListener('mouseleave', () => {
    game.renderer.mouse.inside = false;
    game.renderer.hoverPlot = null;
  });
  canvas.addEventListener('mousedown', (event) => {
    game.sounds.unlock();
    game.handleClick(toCanvas(event));
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    game.handleKey(event.key.toLowerCase());
  });
}

// What a click at canvas point (x, y) does, given the current screen.
export function clickAction(game, x, y) {
  const { world, ui } = game;
  if (ui.screen !== SCREEN_PLAY) {
    game.startOrRestart();
    return 'start';
  }
  const regions = Renderer.sidebarRegions();
  // Mute toggle (top bar).
  if (Renderer.pointIn(regions.muteButton, x, y)) {
    world.muted = !world.muted;
    game.sounds.muted = world.muted;
    return 'mute';
  }
  // Tool buttons.
  for (const b of regions.toolButtons) {
    if (Renderer.pointIn(b, x, y)) {
      ui.tool = b.tool;
      if (b.tool === 'seed' && !ui.selectedSeed) ui.selectedSeed = 'carrot';
      return 'tool:' + b.tool;
    }
  }
  // Seed rows: row body selects the seed, the + button buys one.
  for (const row of regions.seedRows) {
    if (Renderer.pointIn(row.buy, x, y)) {
      if (world.buySeed(row.key)) {
        game.sounds.coin();
        world.say(`Bought 1 ${CROPS[row.key].name} seed for ${CROPS[row.key].seedCost} coins.`);
        return 'buy:' + row.key;
      }
      game.sounds.error();
      world.say(`Not enough coins for a ${CROPS[row.key].name} seed.`);
      return 'buy-fail';
    }
    if (Renderer.pointIn(row, x, y)) {
      ui.tool = 'seed';
      ui.selectedSeed = row.key;
      return 'seed:' + row.key;
    }
  }
  if (Renderer.pointIn(regions.sellButton, x, y)) {
    const value = world.sellHarvest();
    if (value > 0) {
      game.sounds.coin();
      world.say(`Sold the harvest for ${value} coins!`);
      return 'sell';
    }
    game.sounds.error();
    world.say('Basket is empty — harvest ripe crops first.');
    return 'sell-empty';
  }
  if (Renderer.pointIn(regions.endDayButton, x, y)) {
    game.endDay();
    return 'end-day';
  }
  // Garden plots.
  const hit = plotAtPoint(x, y);
  if (hit) return game.useToolOn(hit.col, hit.row);
  return 'none';
}

export function keyAction(game, key) {
  const { world, ui } = game;
  if (ui.screen !== SCREEN_PLAY) {
    if (key === 'enter' || key === ' ') game.startOrRestart();
    return;
  }
  const seedIndex = ['1', '2', '3', '4', '5', '6'].indexOf(key);
  if (seedIndex >= 0) {
    ui.tool = 'seed';
    ui.selectedSeed = CROP_ORDER[seedIndex];
    return;
  }
  switch (key) {
    case 'h': ui.tool = 'hoe'; break;
    case 'w': ui.tool = 'water'; break;
    case 'b': ui.tool = 'basket'; break;
    case 'x': ui.tool = 'shovel'; break;
    case 'm':
      world.muted = !world.muted;
      game.sounds.muted = world.muted;
      break;
    case ' ': game.endDay(); break;
    case 'r': game.startOrRestart(); break;
    default: break;
  }
}
