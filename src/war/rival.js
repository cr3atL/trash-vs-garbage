// Uses the same purchases, cooldowns, customs fee and single-use R as the player.
export function counterplay(s,team) {
  if (s.frames%10 || s.freeze[team]) return;
  const enemy=1-team;
  const foes=s.units.filter(u=>!u.dead && !u.ghost && u.team===enemy && !u.car);
  const near=foes.filter(u=>team?u.x>540:u.x<460).length;
  const car=s.queue(team)[0];
  const traffic=s.queue(enemy);
  if(car && car.wait>=1.5 && !s.lock && s.escorted(team)){
    const fee=Math.ceil(car.wait)*10;
    const clear=!traffic.length && !s.units.some(u=>u.team===enemy && u.state==='rush');
    const intercept=traffic.some(u=>u.load>=3 && u.wait<1.75);
    if((intercept || (clear && s.bank[team]>=fee+70)) && s.bank[team]>=fee) s.dispatch(team);
  }
  const [q,e,r]=s.cd[team].slice(6);
  if(!team) {
    if(!q && (near || s.count(0,1)<2)) s.ability(0,0);
    const lethal=90+(s.count(0,3)+s.count(0,1)+s.files.length)*12>=s.hp[1];
    if(!r && !s.used[0] && (lethal || (near>=3 && s.hp[0]<300))) s.ability(0,2);
    else if(!e && s.files.length && (s.files.length*9>=s.hp[1] || s.files.length>=11)) s.ability(0,1);
  } else {
    if(!q && s.actual>=2 && s.ghosts<18) s.ability(1,0);
    if(!e && (near>=2 || foes.length>=4 || s.queue(0).some(u=>u.wait<1.5))) s.ability(1,1);
    if(!r && !s.used[1] && s.t>13 && (s.actual>=4 || (s.actual>=2 && s.hp[0]<230))) s.ability(1,2);
  }
  if(s.done || s.t<s.ai[team]) return;
  const front=team ? s.count(1,4)+s.count(1,0)+s.count(1,1) : s.count(0,1);
  const support=s.count(team,2);
  let slot;
  if(!front && near) slot=team?4:1;
  else if(!team && s.files.length>=4 && !car) slot=3;
  else if(front && !support) slot=2;
  else if(!car && !traffic.length && !s.count(team,3)) slot=3;
  else if(foes.length>=4) slot=team?5:4;
  else slot=(team?[1,2,0,4,3,5]:[0,4,2,0,3,5])[s.wave[team]%6];
  if(!team && slot===3) s.load=s.files.length>=7?4:s.files.length>=4?3:s.files.length>=2?2:1;
  if(s.buy(team,slot) || s.buy(team,front?0:1)){
    s.wave[team]++;
    s.ai[team]=s.t+1.12+s.random()*.48;
  } else s.ai[team]=s.t+.44;
}
