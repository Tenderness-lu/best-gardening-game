// Sunpetal Garden world: plots, crops, seasons, coins, inventory and the day cycle.
// Pure rules — no drawing here, so the screenshot stager can drive the same
// functions a player uses (till, plant, water, harvest, endDay).
import {
  COLS, ROWS, CROPS, CROP_ORDER, DAYS_PER_SEASON, TOTAL_DAYS, GOAL_COINS,
  START_COINS, START_SEEDS, SEASONS, RAIN_CHANCE, WEED_CHANCE, SNAIL_CHANCE,
  FESTIVAL_DAY, FESTIVAL_HARVEST_TARGET, FESTIVAL_BONUS,
} from './config.js';
import { makeRng, pick, chance } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_DAY = 1 << 0;
export const EVENT_SEASON = 1 << 1;
export const EVENT_FESTIVAL = 1 << 2;
export const EVENT_OVER = 1 << 3;

export function seasonOf(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function makePlot() {
  return { tilled: false, crop: null, stage: 0, growth: 0, moisture: 0, weed: false, snail: false };
}

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.reset();
  }

  reset() {
    this.rng = makeRng(this.seed);
    this.day = 1;
    this.coins = START_COINS;
    this.seeds = { ...START_SEEDS };
    this.harvest = {};
    for (const key of CROP_ORDER) this.harvest[key] = 0;
    this.harvestTotal = 0;
    this.plots = [];
    for (let i = 0; i < COLS * ROWS; i += 1) this.plots.push(makePlot());
    this.rainToday = false;
    this.festivalPaid = false;
    this.festivalBonus = 0;
    this.over = false;
    this.won = false;
    this.log = [];
    this.stats = { planted: 0, watered: 0, harvested: 0, weedsCleared: 0, snailsShooed: 0 };
  }

  get season() { return seasonOf(this.day); }
  get seasonName() { return SEASONS[this.season].name; }
  get goalReached() { return this.coins >= GOAL_COINS; }

  plotAt(col, row) {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
    return this.plots[row * COLS + col];
  }

  say(text) {
    this.log.unshift(text);
    if (this.log.length > 3) this.log.length = 3;
  }

  till(plot) {
    if (!plot || plot.tilled) return false;
    plot.tilled = true;
    plot.moisture = 0.25;
    return true;
  }

  plant(plot, cropKey) {
    if (!plot || !plot.tilled || plot.crop || plot.weed) return false;
    if (!CROPS[cropKey] || (this.seeds[cropKey] || 0) <= 0) return false;
    this.seeds[cropKey] -= 1;
    plot.crop = cropKey;
    plot.stage = 0;
    plot.growth = 0;
    this.stats.planted += 1;
    return true;
  }

  water(plot) {
    if (!plot || !plot.tilled) return false;
    plot.moisture = 1;
    this.stats.watered += 1;
    return true;
  }

  harvestPlot(plot) {
    if (!plot || !plot.crop || plot.stage < 3) return null;
    const key = plot.crop;
    this.harvest[key] += 1;
    this.harvestTotal += 1;
    this.stats.harvested += 1;
    plot.crop = null;
    plot.stage = 0;
    plot.growth = 0;
    plot.moisture = 0.4;
    return key;
  }

  clearWeed(plot) {
    if (!plot || !plot.weed) return false;
    plot.weed = false;
    this.stats.weedsCleared += 1;
    return true;
  }

  shooSnail(plot) {
    if (!plot || !plot.snail) return false;
    plot.snail = false;
    this.stats.snailsShooed += 1;
    return true;
  }

  buySeed(cropKey) {
    const crop = CROPS[cropKey];
    if (!crop || this.coins < crop.seedCost) return false;
    this.coins -= crop.seedCost;
    this.seeds[cropKey] = (this.seeds[cropKey] || 0) + 1;
    return true;
  }

  sellHarvest() {
    let total = 0;
    for (const key of CROP_ORDER) {
      total += this.harvest[key] * CROPS[key].sell;
      this.harvest[key] = 0;
    }
    this.coins += total;
    return total;
  }

  harvestValue() {
    let total = 0;
    for (const key of CROP_ORDER) total += this.harvest[key] * CROPS[key].sell;
    return total;
  }

  seedCount() {
    return CROP_ORDER.reduce((n, k) => n + (this.seeds[k] || 0), 0);
  }

  // Advance one day: crops grow if watered, rain may fall, weeds and snails
  // may appear, the season may turn, and the Harvest Festival pays out.
  endDay() {
    if (this.over) return EVENT_NONE;
    let events = EVENT_DAY;
    const season = this.season;
    this.rainToday = chance(this.rng, RAIN_CHANCE);
    if (this.rainToday) {
      for (const plot of this.plots) if (plot.tilled) plot.moisture = 1;
    }
    for (const plot of this.plots) {
      if (plot.crop) {
        const crop = CROPS[plot.crop];
        const inSeason = crop.season === season;
        const rate = season === 3 ? 0.5 : (inSeason ? 1 : 0.5);
        if (plot.moisture > 0) {
          plot.growth += rate;
          const need = crop.days;
          plot.stage = Math.min(3, Math.floor((plot.growth / need) * 4));
          if (plot.stage >= 3) plot.stage = 3;
        }
        if (plot.snail) plot.growth = Math.max(0, plot.growth - 0.5);
        plot.moisture = Math.max(0, plot.moisture - 0.5);
      } else if (plot.tilled && !plot.weed && chance(this.rng, WEED_CHANCE)) {
        plot.weed = true;
      }
      if (plot.crop && plot.stage < 3 && !plot.snail && chance(this.rng, SNAIL_CHANCE)) {
        plot.snail = true;
      }
    }
    this.day += 1;
    if (this.day === FESTIVAL_DAY + 1 && !this.festivalPaid) {
      this.festivalPaid = true;
      events |= EVENT_FESTIVAL;
      if (this.harvestTotal >= FESTIVAL_HARVEST_TARGET) {
        this.festivalBonus = FESTIVAL_BONUS;
        this.coins += FESTIVAL_BONUS;
      }
    }
    if (seasonOf(this.day) !== season) events |= EVENT_SEASON;
    if (this.day > TOTAL_DAYS) {
      this.over = true;
      this.won = this.goalReached;
      events |= EVENT_OVER;
    }
    return events;
  }

  // A deterministic scripted gardener: tills, plants a seasonal mix, waters
  // everything, harvests what is ripe. Used by the screenshot stager (and it
  // is exactly how a player would play, one real action at a time).
  // opts.harvest === false leaves ripe crops standing (for a harvest shot).
  autopilotDay(opts = {}) {
    const season = this.season;
    const inSeason = CROP_ORDER.filter((k) => CROPS[k].season === season);
    // Winter has no in-season crop: every crop counts as seasonal then.
    const seasonal = inSeason.length > 0 ? inSeason : CROP_ORDER;
    const offSeason = CROP_ORDER.filter((k) => CROPS[k].season !== season);
    for (const plot of this.plots) {
      if (plot.weed) this.clearWeed(plot);
      if (plot.snail) this.shooSnail(plot);
      if (plot.crop && plot.stage >= 3 && opts.harvest !== false) this.harvestPlot(plot);
      if (!plot.tilled) this.till(plot);
      if (!plot.crop) {
        const pool = this.rng() < 0.75 ? seasonal : offSeason;
        let key = pool[Math.floor(this.rng() * pool.length)];
        if ((this.seeds[key] || 0) <= 0) {
          if (this.coins >= CROPS[key].seedCost * 2 + 2) {
            this.buySeed(key);
            this.buySeed(key);
          } else {
            key = pool.find((c) => (this.seeds[c] || 0) > 0) || null;
          }
        }
        if (key && this.rng() < 0.85) this.plant(plot, key);
      }
      if (plot.crop && plot.moisture < 0.6) this.water(plot);
    }
    // Sell the basket every few days so coins visibly grow.
    if (this.day % 3 === 0) this.sellHarvest();
  }

  // Snapshot for the HUD: counts of crops at each growth stage.
  stageCounts() {
    const counts = [0, 0, 0, 0];
    let planted = 0;
    for (const plot of this.plots) {
      if (plot.crop) { counts[plot.stage] += 1; planted += 1; }
    }
    return { counts, planted };
  }
}
