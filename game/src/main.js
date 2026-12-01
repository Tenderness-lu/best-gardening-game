// Sunpetal Garden — entry point. Owns the world, the UI state and the frame
// loop; input.js translates clicks/keys into calls on this controller.
// ?shot=title|play|harvest|end&seed=N stages a deterministic screenshot scene
// (the real game, driven forward by its own rules — see shots.js).
import { World, EVENT_DAY, EVENT_SEASON, EVENT_FESTIVAL, EVENT_OVER } from './world.js';
import { Renderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, plotRect } from './render.js';
import { SoundBank } from './audio.js';
import { attachInput, clickAction, keyAction } from './input.js';
import { stageShot } from './shots.js';
import { CANVAS_WIDTH, CANVAS_HEIGHT, DAY_SECONDS, CROPS, SEASONS, GOAL_COINS } from './config.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '7') || 7;
const shotName = params.get('shot');
const shotMode = Boolean(shotName);

const world = new World(seed);
world.muted = false;
const sounds = new SoundBank();
const renderer = new Renderer(canvas);

const ui = {
  screen: SCREEN_TITLE,
  tool: 'water',
  selectedSeed: 'carrot',
  dayProgress: 0,
  shotPose: null,
};

const game = {
  world, ui, sounds, renderer,
  handleClick(point) {
    if (ui.screen === SCREEN_OVER) { this.startOrRestart(); return; }
    const action = clickAction(game, point.x, point.y);
    void action;
  },
  handleKey(key) { keyAction(game, key); },

  startOrRestart() {
    if (ui.screen === SCREEN_TITLE || ui.screen === SCREEN_OVER) {
      world.reset();
      ui.screen = SCREEN_PLAY;
      ui.tool = 'water';
      ui.selectedSeed = 'carrot';
      ui.dayProgress = 0;
      world.say('Welcome to Sunpetal Garden! Hoe a plot, plant a seed, water it.');
      sounds.day();
    }
  },

  useToolOn(col, row) {
    const plot = world.plotAt(col, row);
    if (!plot) return 'none';
    const r = plotRect(col, row);
    const cx = r.x + r.w / 2;
    const baseY = r.y + r.h - 26;
    if (plot.snail && ui.tool !== 'shovel') {
      if (world.shooSnail(plot)) {
        sounds.weed();
        renderer.burst(cx, baseY - 10, 'leaf', 6);
        world.say('Shooed a snail off the crops!');
        return 'snail';
      }
    }
    if (ui.tool === 'hoe') {
      if (!plot.tilled) {
        world.till(plot);
        sounds.till();
        renderer.burst(cx, baseY, 'leaf', 6);
        world.say('Tilled fresh soil — ready for seeds.');
        return 'till';
      }
      sounds.error();
      world.say('Already tilled. Plant a seed here!');
      return 'hoe-fail';
    }
    if (ui.tool === 'seed') {
      if (!plot.tilled) {
        sounds.error();
        world.say('Hoe this grass first, then plant.');
        return 'seed-fail';
      }
      if (plot.weed) {
        sounds.error();
        world.say('A weed is in the way — clear it with the shovel (X).');
        return 'seed-fail';
      }
      if (plot.crop) {
        sounds.error();
        world.say('Something is already growing here.');
        return 'seed-fail';
      }
      if (world.plant(plot, ui.selectedSeed)) {
        sounds.plant();
        renderer.burst(cx, baseY, 'leaf', 8);
        world.say(`Planted ${CROPS[ui.selectedSeed].name}. Water it to help it grow!`);
        return 'plant';
      }
      sounds.error();
      world.say(`Out of ${CROPS[ui.selectedSeed].name} seeds — buy more in the sidebar (+).`);
      return 'seed-fail';
    }
    if (ui.tool === 'water') {
      if (!plot.tilled) {
        sounds.error();
        world.say('Nothing to water here — hoe it first.');
        return 'water-fail';
      }
      world.water(plot);
      sounds.water();
      renderer.waterAt(cx, baseY);
      return 'water';
    }
    if (ui.tool === 'basket') {
      if (plot.crop && plot.stage >= 3) {
        const key = world.harvestPlot(plot);
        sounds.harvest();
        renderer.burst(cx, baseY - 20, 'spark', 12);
        renderer.floater(cx, baseY - 40, `+1 ${CROPS[key].name}`, '#ffd21f');
        world.say(`Harvested a ${CROPS[key].name}! Sell it in the basket panel.`);
        return 'harvest';
      }
      if (plot.crop) {
        sounds.error();
        world.say('Not ripe yet — keep it watered and wait for READY.');
        return 'basket-fail';
      }
      sounds.error();
      world.say('Nothing ripe here.');
      return 'basket-fail';
    }
    if (ui.tool === 'shovel') {
      if (plot.weed) {
        world.clearWeed(plot);
        sounds.weed();
        renderer.burst(cx, baseY, 'leaf', 8);
        world.say('Weed cleared!');
        return 'weed';
      }
      if (plot.snail) {
        world.shooSnail(plot);
        sounds.weed();
        world.say('Snail shooed away!');
        return 'snail';
      }
      if (plot.crop) {
        sounds.error();
        world.say('The shovel is for weeds and snails, not crops.');
        return 'shovel-fail';
      }
      sounds.error();
      world.say('Nothing to clear here.');
      return 'shovel-fail';
    }
    return 'none';
  },

  endDay() {
    const events = world.endDay();
    ui.dayProgress = 0;
    if (events & EVENT_DAY) {
      sounds.day();
      if (world.rainToday) {
        sounds.rain();
        world.say(`Day ${world.day - 1} done — it rained! Every plot is watered.`);
      } else {
        world.say(`Day ${world.day - 1} done. A new ${SEASONS[world.season].name} day begins — water anything thirsty!`);
      }
    }
    if (events & EVENT_SEASON) {
      world.say(`A new season begins: ${SEASONS[world.season].name}! Check which crops are in season.`);
    }
    if (events & EVENT_FESTIVAL) {
      if (world.festivalBonus > 0) {
        sounds.win();
        world.say(`🎪 Harvest Festival! ${world.festivalBonus} bonus coins for your ${world.harvestTotal} harvests!`);
      } else {
        world.say('🎪 Harvest Festival passed — 15 harvests would have earned a bonus.');
      }
    }
    if (events & EVENT_OVER) {
      ui.screen = SCREEN_OVER;
      if (world.won) sounds.win(); else sounds.lose();
    }
    return events;
  },
};

attachInput(canvas, game);

// Staged screenshot mode: build the scene, then keep the demo pose alive
// (re-splash the watering can) so the captured frame shows it.
let demoTimer = 0;
if (shotMode) {
  const staged = stageShot(shotName, world, ui, renderer);
  ui.screen = staged.screen;
  ui.shotPose = staged.pose || null;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  renderer.step(dt);
  if (ui.screen === SCREEN_PLAY && !shotMode) {
    ui.dayProgress += dt / DAY_SECONDS;
    if (ui.dayProgress >= 1) game.endDay();
  }
  if (shotMode && ui.shotPose === 'water') {
    demoTimer += dt;
    if (demoTimer > 0.9) {
      demoTimer = 0;
      const r = plotRect(3, 1);
      renderer.waterAt(r.x + r.w / 2, r.y + r.h - 40);
    }
  }
  renderer.draw(world, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Status line for screen readers.
const status = document.getElementById('status');
if (status) {
  status.textContent = 'Sunpetal Garden: plant, water and harvest crops through four seasons. '
    + `Goal: ${GOAL_COINS} coins by the end of Winter.`;
}
