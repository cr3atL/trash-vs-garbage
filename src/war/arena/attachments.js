import {HZ} from './rounds.js';

// Each *mount*, never each sprite, owns its state. The same wheel PNG may be in
// two slots on a truck or on dozens of different trucks.
export function resetMount(m, kit, tick, refitted = false) {
  m.maxHp=kit.parts[m.key].durability;
  m.hp=m.maxHp;
  m.hits=0;
  m.wobbleAt=-HZ;
  m.vulnerableAt=tick+(refitted ? HZ/2 : 0);
}

export function wearMount(m, tick, power, threshold) {
  if(m.spent || m.loose || m.hp<=0 || tick<m.vulnerableAt || power<threshold)return false;
  const loss=power>=threshold*1.8 ? 2 : 1;
  m.hp=Math.max(m.hits===0 ? 1 : 0, m.hp-loss);
  m.hits++;
  m.wobbleAt=tick;
  m.vulnerableAt=tick+Math.round(.35*HZ);
  return true;
}
