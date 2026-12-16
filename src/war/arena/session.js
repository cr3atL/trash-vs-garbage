import {Rounds, MAX_HP, TEAMS, opposing} from './rounds.js';
import {Pressure} from './pressure.js';
import {Supply} from './supply.js';

// Mutable observations can be reused by a physics adapter. Damage, repair and
// landmark are one-step inputs. The caller clears them after each physics step.
export function sideFrame() {
  return {
    damage:0, repair:0, exit:true, blocked:false, coreHeld:false,
    fighter:false, repairer:false, material:false, front:0, landmark:null,
    pit:false, pitClaimed:false, jam:false, roadClear:false,
    catDisplaced:false, catClaimed:false, incoming:false, looseCargo:false
  };
}

export class ArenaSession {
  constructor({seed=1, enabled} = {}) {
    this.rounds = new Rounds();
    this.pressure = {};
    this.supply = {};
    this.observed = {};
    for (const team of TEAMS) {
      this.pressure[team] = new Pressure(0, MAX_HP);
      this.supply[team] = new Supply(team, seed, enabled);
      this.observed[team] = {};
    }
    this.start = {...this.supply.trash.open(), ...this.supply.garbage.open()};
    this.recipient = this.start.cat.id;
    this.parcel = this.start.truck.id + '/parcel';
    this.receipt = null;
  }

  // The contact adapter passes body identities, not unit kinds or a distance.
  // A mounted parcel can be delivered by the vehicle that still carries it.
  receive(a, b, carrierId = null) {
    if (this.receipt || a === b || (a !== this.recipient && b !== this.recipient)) return null;
    const other = a === this.recipient ? b : a;
    if (other !== this.parcel && !(carrierId && other === carrierId)) return null;
    this.receipt = Object.freeze({
      type:'receipt', round:this.rounds.round, tick:this.rounds.tick,
      parcel:this.parcel, recipient:this.recipient, contact:other
    });
    return this.receipt;
  }

  // One output batch for the next step. No callbacks inside the physics solver.
  step(frame, out = []) {
    for (const team of TEAMS) {
      const scene = frame[team], observed = this.observed[team];
      observed.damage = scene.damage;
      observed.repair = scene.repair;
      observed.canFight = scene.fighter || (scene.exit && !scene.blocked && !scene.coreHeld);
    }
    const event = this.rounds.step(this.observed);
    if (event) out.push(event);
    const {tick, cores, phase} = this.rounds;
    for (const team of TEAMS) {
      const side = this.pressure[team];
      const enemyHp = cores[opposing(team)].hp;
      const scene = frame[team];
      if (event?.type === 'restart') side.reset(tick, enemyHp);
      if (phase === 'fight' && side.observe(tick, enemyHp, scene.front, scene.landmark)) {
        out.push({type:'orders', side:team, order:side.order});
      }
      if (phase === 'fight' || !scene.exit) {
        this.supply[team].step(tick, scene, cores[team].online, phase === 'fight' ? side.order : 'normal', out);
      }
    }
    return out;
  }
}
