import { BANKRUPTCY_LIMIT } from '../src/data.ts';
import assert from 'node:assert/strict';
import { encode, importSave } from '../src/saveFormat.ts';
import { fresh,setState,S } from '../src/state.ts';
import { prepareOpening,tick,assign,answerAsk,answerFault,maintain,rest } from '../src/game.ts';
import { shopItems,buy } from '../src/shop.ts';
import { newDaily,makeLong } from '../src/missions.ts';
const el=()=>({style:{},classList:{toggle(){}},children:[],prepend(){},innerHTML:'',querySelectorAll:()=>[],getBoundingClientRect:()=>({left:0,top:0,width:0}),appendChild(){},remove(){}});
globalThis.document={querySelector:()=>el(),createElement:el,getElementById:()=>null,body:el()};
globalThis.localStorage={setItem(){},removeItem(){}};
let survivors=0, grew=0, outcomes=[];
const originalRandom=Math.random;
try {
for(let seed=1;seed<=30;seed++){
 let v=seed;Math.random=()=>{v=(Math.imul(v,1664525)+1013904223)>>>0;return v/4294967296;};
 setState(fresh());prepareOpening();S.price=1.2;S.missions=[newDaily(),makeLong()];
 for(let day=1;day<=30;day++){
  const L=S.locs[0];
  for(let frame=0;frame<360;frame++){
   L.bays.forEach((b,i)=>{if(!b.car&&(b.mech?.fatigue??0)>60)rest(i);if((b.wear??0)>=80)maintain(i);if(b.car?.fault)answerFault(i,true);if(b.car?.ask)answerAsk(i,true);});
   if(L.queue.length)assign(L.queue[0].id);
   tick(.25);
   if(frame % 120 === 119) assert.equal(encode(importSave(encode(S)), 0), encode(S, 0));
  }
  if(S.money< BANKRUPTCY_LIMIT)break;
  const items=shopItems();
  if(S.up.tools<1 && S.money>=2200)buy('tools');
  else if(S.up.coffee<1 && S.money>=1750)buy('coffee');
  else if(L.bays.length<3){
   const lift=items.find(i=>i.key==='lift');
   if(S.money>=lift.cost+2000){buy('lift');buy('hire1');}
  }else if(S.up.tools<3){const tool=items.find(i=>i.key==='tools');if(S.money>=tool.cost+2000)buy('tools');}
 }
 const alive=S.money>=BANKRUPTCY_LIMIT;survivors+=+alive;grew+=+(alive&&S.locs[0].bays.length>=2);
 outcomes.push({seed,day:S.day,cash:Math.round(S.money),bays:S.locs[0].bays.length,hard:S.hard,tools:S.up.tools});
}
console.log(JSON.stringify({survivors,grew,averageCash:Math.round(outcomes.reduce((a,x)=>a+x.cash,0)/30),examples:outcomes.slice(0,5)},null,2));

assert.equal(survivors,30,'careful starter strategy must survive these 30 seeded campaigns');
assert.ok(grew>=25,'most seeded campaigns should afford additional capacity');
} finally { Math.random=originalRandom; }
