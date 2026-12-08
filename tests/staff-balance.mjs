import assert from 'node:assert/strict';
// Capacity-constrained comparison: same workshop, tools and job stream at each skill level.
import { fresh, setState, S } from '../src/state.ts';
import { spawnCar, tick, assign, answerAsk, answerFault, maintain, rest } from '../src/game.ts';
import { bookDayEnd } from '../src/economy.ts';
import { sum } from '../src/util.ts';
const element=()=>({style:{},classList:{toggle(){}},children:[],prepend(){},innerHTML:'',querySelectorAll:()=>[],getBoundingClientRect:()=>({left:0,top:0,width:0}),appendChild(){},remove(){}});
globalThis.document={querySelector:()=>element(),createElement:element,getElementById:()=>null,body:element()};
const originalRandom=Math.random;
const results=[];
try {
 for(const fullGrowth of [false,true]) for(const level of [1,2,3]) {
  const days=[];
  for(let seed=1;seed<=30;seed++) {
   let value=seed;Math.random=()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296;};
   setState(fresh());S.money=100000;S.day=8;S.hard=true;S.price=1.2;S.rep=4.5;S.ev=1e6;
   S.hist=[{day:7,inc:fullGrowth?60000:4000,exp:0,tax:0,net:0,cash:100000}];
   Object.assign(S.up,{tools:2,diag:true,glass:true,lakk:true,elbil:true,lager:true,coffee:3,booking:3,pauserom:true});
   const L=S.locs[0];L.queueUp=7;L.spawn=1e6;L.bays[0].mech.lvl=level;
   const jobs=['brems','feil','lakk','elbil'];
   for(let frame=0;frame<359;frame++) {
    if(frame%8===0)spawnCar(jobs[(frame/8)%4],false);
    const b=L.bays[0];
    if((b.wear??0)>=80)maintain(0);
    if(!b.car&&(b.mech?.fatigue??0)>65)rest(0);
    if(b.car?.fault)answerFault(0,true);if(b.car?.ask)answerAsk(0,true);
    if(L.queue.length)assign(L.queue[0].id);
    tick(.25);
   }
   bookDayEnd();days.push({net:sum(S.led.inc)-sum(S.led.exp)-S.led.tax,served:S.today.paidJobs,wages:S.led.exp['Lønn mekanikere']});
  }
  const avg=key=>Math.round(days.reduce((n,d)=>n+d[key],0)/days.length);
  results.push({fullGrowth,level,net:avg('net'),served:avg('served'),wages:avg('wages')});
 }
 for(const fullGrowth of [false,true]) {
   const group=results.filter(r=>r.fullGrowth===fullGrowth);
   assert.ok(group[1].served>group[0].served && group[2].served>group[1].served);
   assert.ok(group[1].net>group[0].net && group[2].net>group[1].net,'skill must pay off with sufficient demand');
 }
 console.log(JSON.stringify(results,null,2));
}finally {Math.random=originalRandom;}
