// One call per completed physics step. Damage is already reduced by the *actual*
// structure that protected each core. Location, ownership and exits never cause a KO.
export const HZ = 120;
export const TEAMS = ['trash', 'garbage'];
export const opposing = side => side === 'trash' ? 'garbage' : 'trash';
export const MAX_HP = 1000;
const RESTART_HP = MAX_HP * .30;
const RECOVERY_DELAY = 2 * HZ;
const HP_PER_SECOND = MAX_HP * .05;
const newCore = () => ({
  hp: MAX_HP, online: true, recoverAt: 0, credit: 0
});

function applyDamage(core, amount, tick) {
  if (!(amount > 0)) return;
  core.hp = Math.max(0, core.hp - amount);
  core.recoverAt = tick + RECOVERY_DELAY;
  core.credit = 0;
  if (core.hp === 0) core.online = false;
}

// Integer carry keeps the first passive restart exactly 8 sim seconds after a KO.
function repairCore(core, amount, tick) {
  if (amount > 0) core.hp = Math.min(MAX_HP, core.hp + amount);
  if (core.online) return;
  if (tick > core.recoverAt) {
    core.credit += HP_PER_SECOND;
    const whole = Math.floor(core.credit / HZ);
    core.hp += whole;
    core.credit -= whole * HZ;
  }
  if (core.hp >= RESTART_HP) {
    core.online = true;
    core.credit = 0;
  }
}

export class Rounds {
  constructor() {
    this.tick = 0;
    this.round = 1;
    this.phase = 'fight';
    this.cores = {trash: newCore(), garbage: newCore()};
    this.lastResult = null;
  }

  // A side frame supplies aggregate damage/repair for this step and canFight,
  // calculated from its current exit and free combatants, excluding props/decoys.
  step(frame) {
    const tick = ++this.tick;
    for (const team of TEAMS) applyDamage(this.cores[team], frame[team].damage, tick);
    const {trash, garbage} = this.cores;
    const destroyedThisStep = (frame.trash.damage > 0 && trash.hp === 0)
      || (frame.garbage.damage > 0 && garbage.hp === 0);
    let event = null;
    if (this.phase === 'fight' && (!trash.online || !garbage.online)) {
      this.phase = 'rebuild';
      const winner = trash.online ? 'trash' : garbage.online ? 'garbage' : 'draw';
      event = Object.freeze({
        type: 'result', round: this.round, tick, winner,
        trashHp: trash.hp, garbageHp: garbage.hp
      });
      this.lastResult = event;
    }
    for (const team of TEAMS) repairCore(this.cores[team], frame[team].repair, tick);
    // A reactor rebuilt on the same step as a lethal impact is still in the pileup.
    if (!destroyedThisStep && this.phase === 'rebuild' && trash.online && garbage.online
        && frame.trash.canFight && frame.garbage.canFight) {
      this.phase = 'fight';
      event = {type: 'restart', round: ++this.round, tick};
    }
    return event;
  }
}
