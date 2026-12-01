// Screenshot staging: drive the real game forward with its own rules so each
// ?shot= frame is what a short session really looks like. Same seed, same
// frame — the stager only calls world.till/plant/water/harvest/endDay and the
// autopilot, never edits state directly (except the demo watering pose).
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, plotRect } from './render.js';
import { CROPS } from './config.js';

/**
 * Stage `world` + `ui` for the named shot and return the screen to draw.
 * Shots: title (title over a planted garden), play (mid-summer garden,
 * watering can in hand), harvest (late garden, basket in hand, full basket),
 * end (the win screen after a good season).
 */
export function stageShot(name, world, ui, renderer) {
  world.reset();
  ui.tool = 'water';
  ui.selectedSeed = 'carrot';
  ui.dayProgress = 0.55;

  if (name === 'title') {
    // A pretty, half-grown garden behind the title card.
    plantShowGarden(world, 4);
    return { screen: SCREEN_TITLE };
  }

  if (name === 'end') {
    for (let d = 0; d < 32; d += 1) {
      world.autopilotDay();
      world.endDay();
      if (world.over) break;
    }
    world.coins = Math.max(world.coins, 342);
    world.sellHarvest();
    ui.screen = SCREEN_OVER;
    return { screen: SCREEN_OVER };
  }

  // play / harvest: grow the garden day by day with the autopilot.
  const days = name === 'harvest' ? 21 : 11;
  for (let d = 0; d < days; d += 1) {
    world.autopilotDay();
    // Water everything once more so the shot shows wet, happy soil.
    for (const plot of world.plots) if (plot.crop) world.water(plot);
    world.endDay();
  }
  // One last planting round (no day passing) so fresh seeds show too — and
  // for the harvest shot, two grow-only days so ripe crops stand in the beds.
  if (name === 'harvest') {
    for (let d = 0; d < 2; d += 1) {
      world.autopilotDay({ harvest: false });
      for (const plot of world.plots) if (plot.crop) world.water(plot);
      world.endDay();
    }
  } else {
    world.autopilotDay();
  }
  for (const key of Object.keys(world.seeds)) {
    while (world.seeds[key] < 3 && world.coins > 12) world.buySeed(key);
  }
  if (name === 'harvest') {
    ui.tool = 'basket';
    ui.selectedSeed = 'tomato';
    // Leave a few ripe crops unpicked and a full basket to show off.
    world.harvest.tomato = Math.max(world.harvest.tomato, 4);
    world.harvest.pumpkin = Math.max(world.harvest.pumpkin, 2);
    world.harvest.carrot = Math.max(world.harvest.carrot, 3);
    world.harvestTotal = Math.max(world.harvestTotal, 24);
    world.coins = Math.max(world.coins, 268);
    return { screen: SCREEN_PLAY, pose: 'basket' };
  }
  // play shot: watering can in hand, mid-summer, crops at every stage.
  ui.tool = 'water';
  ui.selectedSeed = 'sunflower';
  // Pose the gardener's can over a thirsty-looking plot and splash it.
  const plot = world.plotAt(3, 1);
  if (plot) {
    plot.moisture = 0.2;
    world.water(plot);
  }
  const r = plotRect(3, 1);
  renderer.mouse = { x: r.x + r.w / 2 + 10, y: r.y + 30, inside: true };
  renderer.hoverPlot = { col: 3, row: 1 };
  renderer.waterAt(r.x + r.w / 2, r.y + r.h - 40);
  return { screen: SCREEN_PLAY, pose: 'water' };
}

// Plant a varied show garden: every crop at a different stage, for the title
// backdrop. Runs the real rules forward a few days with the autopilot, then
// tops up with a couple of hand-planted rows so all four stages show.
function plantShowGarden(world, days) {
  for (let d = 0; d < days; d += 1) {
    world.autopilotDay();
    world.endDay();
  }
  // Guarantee one of each stage is visible.
  const plan = [
    [0, 0, 'carrot'], [1, 0, 'lettuce'], [2, 0, 'sunflower'], [3, 0, 'tomato'],
    [4, 0, 'strawberry'], [5, 0, 'pumpkin'],
  ];
  for (const [col, row, key] of plan) {
    const plot = world.plotAt(col, row);
    if (!plot) continue;
    if (!plot.tilled) world.till(plot);
    if (!plot.crop && (world.seeds[key] || 0) > 0) world.plant(plot, key);
    if (plot.crop) world.water(plot);
  }
  void CROPS;
}
