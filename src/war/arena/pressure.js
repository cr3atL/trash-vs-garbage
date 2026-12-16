import {HZ} from './rounds.js';

const INTERVAL = 4 * HZ;
export const ORDERS = ['normal', 'reroute', 'clear', 'breach'];

// Only persistent gains count. A landmark is a fixed route marker, never the id of a
// freshly spawned unit, a new bridge board, or a delivery attempt.
export class Pressure {
  constructor(tick, enemyHp) {
    this.reset(tick, enemyHp);
  }

  reset(tick, enemyHp) {
    this.nextCheck = tick + INTERVAL;
    this.bestFront = 0;
    this.lowHp = enemyHp;
    this.landmarks = new Set();
    this.gained = false;
    this.idleChecks = 0;
    this.order = 'normal';
  }

  observe(tick, enemyHp, front, landmark) {
    if (enemyHp < this.lowHp) {
      this.lowHp = enemyHp;
      this.gained = true;
    }
    if (front > this.bestFront) {
      this.bestFront = front;
      this.gained = true;
    }
    if (landmark != null && !this.landmarks.has(landmark)) {
      this.landmarks.add(landmark);
      this.gained = true;
    }
    if (tick < this.nextCheck) return false;
    this.nextCheck = tick + INTERVAL;
    this.idleChecks = this.gained ? 0 : Math.min(6, this.idleChecks + 1);
    this.gained = false;
    const next = ORDERS[Math.floor(this.idleChecks / 2)];
    if (next === this.order) return false;
    this.order = next;
    return true;
  }
}
