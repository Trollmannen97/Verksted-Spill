// Representative seeded days, not a reconstruction of an individual save.
import { fresh, setState, S, newLoc } from '../src/state.ts';
import { prepareOpening, spawnCar, assign, tick, maintain, answerAsk, answerFault } from '../src/game.ts';
import { bookDayEnd } from '../src/economy.ts';
import { newDaily, makeLong } from '../src/missions.ts';
import { MAX_BAYS, STAFF_KEYS } from '../src/data.ts';
import { sum } from '../src/util.ts';
const el = () => ({ style:{}, classList:{toggle(){}}, children:[], prepend(){}, innerHTML:'', querySelectorAll:()=>[], getBoundingClientRect:()=>({left:0,top:0,width:0}), appendChild(){}, remove(){} });
globalThis.document = {querySelector:()=>el(),createElement:el,getElementById:()=>null,body:el()};
const originalRandom = Math.random;
const results = [];
try {
  for (const scenario of ['new-start','threshold-before','threshold-after','day14-three-workshops']) {
    const large=scenario==='day14-three-workshops';
    const days=[];
    for(let seed=1; seed<=30; seed++) {
      let value=seed; Math.random=()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296;};
      setState(fresh());
      if(scenario==='new-start')prepareOpening();
      if(scenario.startsWith('threshold-')) {
        S.day=5;S.money=0;S.life=10000;S.rep=3;S.up.tools=1;S.hard=scenario==='threshold-after';
        S.hist=[{day:4,inc:2000,exp:1000,tax:220,net:780,cash:10000}];
      }
      if(large) {
        S.day=14;S.money=400000;S.life=1000000;S.hard=true;S.rep=5;S.price=1.3;
        S.hist=[{day:13,inc:720230,exp:658740,tax:9223,net:52267,cash:400000}];
        S.locs.push(newLoc('Lillestrøm','Kari'),newLoc('Ryen','Per'));
        S.locs.forEach(L=>{L.advisor=true;L.queueUp=7;L.bays=Array.from({length:MAX_BAYS},(_,i)=>({mech:{name:'Mekaniker '+i,lvl:3},car:null}));});
        Object.assign(S.up,{tools:5,ai:3,lean:15,premium:10,brand:10,coffee:3,booking:3,autodeler:3,hotel:5,lade:3,
          lager:true,diag:true,dekkrobot:true,vaskrobot:true,vask:true,glass:true,lakk:true,elbil:true,pauserom:true,app:true,sol:true,valet:true,showroom:true,hytte:true,laan:true});
        STAFF_KEYS.filter(k=>k!=='selger').forEach(k=>S.staff[k]=true);
      }
      S.missions=[newDaily(),makeLong()];
      for(let frame=0;frame<359;frame++) {
        for(let loc=0;loc<S.locs.length;loc++) {
          S.cur=loc;const L=S.locs[loc];
          L.bays.forEach((b,i)=>{if((b.wear??0)>=80)maintain(i);if(b.car?.fault)answerFault(i,true);if(b.car?.ask)answerAsk(i,true);});
          if(!L.advisor && L.queue.length)assign(L.queue[0].id);
        }
        tick(0.25);
      }
      bookDayEnd();const revenue=sum(S.led.inc),cost=sum(S.led.exp),net=revenue-cost-S.led.tax;
      days.push({revenue,cost,net,served:S.today.served,lost:S.today.lost});
    }
    const avg=k=>Math.round(days.reduce((a,d)=>a+d[k],0)/days.length);
    results.push({scenario,revenue:avg('revenue'),cost:avg('cost'),net:avg('net'),served:avg('served'),lost:avg('lost'),profitableDays:days.filter(d=>d.net>0).length});
  }
  console.log(JSON.stringify(results,null,2));
}finally {Math.random=originalRandom;}
