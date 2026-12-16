import {regular, sides} from '../catalog.js';
import {HZ} from './rounds.js';

export const ACTIVE_LIMIT = 15;
export const LINE_LIMIT = 3;
const RECRUIT = 4 * HZ;
const DISPATCH = 1.5 * HZ;
const BUILDER = {trash: 'jingwei', garbage: 'fake3x'};
const TRUCK = 'customs_truck';
const CAT = 'nomod_orphan';
const CLOWN = 'fake3x';

function specialNeed(side, scene, order) {
  if (side === 'trash') {
    if (scene.jam || order === 'reroute') return 'lojban';
    if (scene.pit && !scene.pitClaimed) return scene.material ? 'jingwei' : 'json_bug';
    if (order === 'breach' || scene.roadClear) return TRUCK;
  } else {
    if (order !== 'normal' || scene.jam || scene.incoming) return 'vulkan_tank';
    if (scene.catDisplaced && !scene.catClaimed) return CLOWN;
    if (scene.looseCargo) return 'rust_crab';
  }
  return null;
}

// The world owns movement, grabbing and collision. The line contains references
// to those same units, so a unit pulled out by hand cannot also march out later.
export class Supply {
  constructor(side, seed, enabled) {
    this.side = side;
    this.pool = regular[sides.indexOf(side)].map(u => u.id)
      .filter(id => id !== CAT && (!enabled || enabled.has(id)));
    if (!this.pool.includes(BUILDER[side])) throw Error('Missing repair unit for ' + side);
    this.rng = (seed ^ (side === 'trash' ? 0x73d41 : 0xa5be3)) >>> 0;
    this.units = new Map();
    this.queue = [];
    this.serial = 0;
    this.nextRecruit = RECRUIT;
    this.nextDispatch = 0;
    this.last = null;
    this.helper = null;
  }

  #make(kind, waiting = false) {
    const unit = {id: this.side + '-' + (++this.serial), kind, side: this.side};
    this.units.set(unit.id, unit);
    if (waiting) this.queue.push(unit);
    return unit;
  }

  open() {
    if (this.serial) throw Error('Opening already placed');
    return this.side === 'trash' ? {truck:this.#make(TRUCK)}
      : {cat:this.#make(CAT), clown:this.#make(CLOWN)};
  }

  take(id) {
    const i = this.queue.findIndex(u => u.id === id);
    if (i === -1) return false;
    this.queue.splice(i, 1);
    return true;
  }

  place(id, index) {
    const unit = this.units.get(id);
    if (!unit || unit.kind === CAT || unit === this.helper) return false;
    if (!this.take(id) && this.queue.length >= LINE_LIMIT) return false;
    this.queue.splice(Math.max(0, index), 0, unit);
    return true;
  }

  retire(id, defeated=false) {
    const unit = this.units.get(id);
    if (!unit || unit.kind === CAT && !defeated) return false;
    if (unit.kind === CAT) this.offline = true;
    this.take(id);
    if (unit === this.helper) this.helper = null;
    this.units.delete(id);
    return true;
  }

  reconnect() {
    if (!this.offline) throw Error('Recipient is already online');
    this.offline = false;
    return this.#make(CAT);
  }

  nextKind(scene, order) {
    const needed = specialNeed(this.side, scene, order);
    const vehicle = this.side === 'trash' ? TRUCK : 'vulkan_tank';
    let traffic = 0;
    if (this.activeLimit) for (const u of this.units.values()) if (u.kind === vehicle) traffic++;
    const available = id => !(id === vehicle && traffic >= 2)
      && !(id === TRUCK && (scene.jam || scene.pit))
      && !(id === 'rust_crab' && !scene.looseCargo);
    // Don't keep filling the same vacancy when the first replacement is still in line.
    if (this.pool.includes(needed) && available(needed) && needed !== this.last
        && !this.queue.some(u => u.kind === needed)) return needed;
    const choices = this.pool.filter(id => id !== this.last && available(id));
    if (!choices.length) return this.pool.find(available);
    this.rng = (Math.imul(1664525, this.rng) + 1013904223) >>> 0;
    return choices[Math.floor(this.rng / 4294967296 * choices.length)];
  }

  // No timers accumulate while production or dispatch is blocked.
  step(tick, scene, online, order, out) {
    if (!online) return;
    const limit = (this.activeLimit ?? ACTIVE_LIMIT) - (this.offline ? 1 : 0);
    if (!scene.exit) {
      if (!this.helper && !scene.repairer && !scene.coreHeld && this.units.size < limit) {
        this.helper = this.#make(BUILDER[this.side]);
        out.push({type:'repairer', unit:this.helper, needBoard:!scene.material});
      }
      return;
    }
    this.helper = null;
    if (!scene.blocked && this.queue.length && tick >= this.nextDispatch) {
      out.push({type:'deploy', unit:this.queue.shift()});
      this.nextDispatch = tick + DISPATCH;
    }
    if (tick < this.nextRecruit || this.units.size >= limit || this.queue.length >= LINE_LIMIT) return;
    const kind = this.nextKind(scene, order);
    if (!kind) return;
    this.last = kind;
    out.push({type:'queue', unit:this.#make(kind, true)});
    this.nextRecruit = tick + RECRUIT;
    if (this.queue.length === 1) this.nextDispatch = tick + DISPATCH;
  }
}
