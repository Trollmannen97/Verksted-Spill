// Egen pikselgrafikk. Tegn i lav oppløsning én gang per motiv og la CSS skalere.
import type { Car } from './types';

const ink = '#0a1224', steel = '#425772', light = '#90acc0', white = '#e7feff';
function sprite(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rect = (x: number, y: number, width: number, height: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
  };
  function line(x: number, y: number, a: number, b: number, color: string, size = 1) {
    const n = Math.max(1, Math.abs(a-x), Math.abs(b-y));
    for (let i=0; i<=n; i++) rect(x+(a-x)*i/n,y+(b-y)*i/n,size,size,color);
  }
  function oval(x: number, y: number, rx: number, ry: number, color: string) {
    for (let j=-ry; j<=ry; j++) {
      const r = Math.round(Math.sqrt(1-(j/(ry+0.4))**2)*rx);
      rect(x-r,y+j,2*r+1,1,color);
    }
  }
  return {canvas,ctx,rect,line,oval};
}

let garage: HTMLCanvasElement;
function scenery() {
  if (garage) return garage;
  const {canvas,rect:r,line,oval} = sprite(288,104);
  // Vegg, sollys og fjord bak vinduene
  r(0,0,288,104,'#23354b');
  for (let i=0; i<18; i++) {
    r(0,i*5,288,1,'#1e3046');
    for(let x=(i%2)*9;x<288;x+=18) r(x,i*5,1,5,'#1f3046');
  }
  r(0,50,288,3,'#d57741');r(0,53,288,1,'#ffbd69');r(0,54,288,30,'#18263b');
  r(0,11,92,64,ink);r(0,14,89,58,'#77afda');
  ['#92c9e6','#afd4ec','#d0d8eb','#ffd3b6','#ffbd88','#ff996e'].forEach((c,i)=>r(0,20+i*6,89,7,c));
  for(const [x,y,w] of [[5,27,24],[0,29,22],[59,33,16],[7,37,33],[45,39,18],[74,26,15]]) r(x,y,w,1,'#ffe1c2');
  oval(54,43,8,8,'#fff6cd');
  for(let x=0;x<89;x++) {
    const y=45+Math.sin(x*.13+1)*5+Math.sin(x*.29)*2;
    r(x,y,1,16,'#8a82a6');r(x,y,1,2,'#daacb0');
    r(x,54+Math.sin(x*.1)*4,1,12,'#4f668b');
  }
  r(0,58,89,14,'#7197b1');
  for(let j=0;j<9;j++)r(45+(j*7)%12,58+j,13-j,1,'#ffcb96');
  function pine(x:number,y:number,h:number,c:string) {
    r(x,y-h,1,h,c);
    for(let i=2;i<h-2;i++) {
      const w=Math.floor(i*.21)-i%3*.45;
      line(x,y-h+i,x+Math.round(w),y-h+i+2,c);line(x,y-h+i,x-Math.round(w),y-h+i+2,c);
    }
  }
  for(let i=0;i<16;i++) pine(i*6,72,12+(i*11)%14,'#36516c');
  for(const x of [3,11,18,26,69,77,85]) pine(x,73,21+x%13,'#192f48');
  for(let x=13;x<89;x+=25){r(x,11,2,63,ink);r(x+2,11,1,60,steel)}
  for(const y of [21,44,70]) {r(0,y,89,2,ink);r(0,y+2,89,1,steel)}
  r(0,74,94,1,light);
  // Rør, takbjelker, lys
  for(const y of [18,21]){r(90,y,200,2,ink);r(90,y,200,1,steel)}
  for(const x of [92,194,273]){
    r(x,0,7,84,ink);r(x+1,0,4,84,'#384c62');r(x+1,0,1,84,'#637892');
    line(x+3,27,x+23,7,ink,3);line(x+4,27,x+24,7,steel);
  }
  r(0,0,288,9,ink);r(0,3,288,2,'#2b3e55');r(0,9,288,1,steel);
  for(let x=0;x<288;x+=12)r(x,3,1,1,light);
  for(let x=92;x<=153;x++)r(x,8+Math.sin((x-92)*Math.PI/61)*7,1,1,ink);
  for(const x of [39,144,249]) {
    for(const a of [-12,12]) r(x+a,7,1,6,ink);
    r(x-19,13,38,4,ink);r(x-17,13,34,1,steel);r(x-16,16,32,2,'#fff9ce');
    for(let j=0;j<34;j++) r(x-17-j*.44,18+j,34+j*.88,1,'rgba(255,238,175,'+(0.18*(1-j/34))+')');
  }
  // Skilt og ventilasjon
  r(131,20,26,14,ink);r(132,21,24,12,'#375069');r(133,22,22,10,'#24374e');
  for(const x of [113,174]){r(x,26,10,8,ink);for(let j=0;j<4;j++)r(x,26+j*2,10,1,steel)}
  // Verktøytavle
  r(205,26,62,31,ink);r(206,27,60,29,'#304358');
  for(let i=208;i<266;i+=3)for(let j=29;j<56;j+=3)r(i,j,1,1,'#152338');
  for(let j=0;j<5;j++){
    const x=210+j*5;
    r(x,32,3,3,light);r(x+1,31,1,2,ink);r(x+1,34,1,10-j,light);r(x,43-j,3,2,light);
    r(x,48,1,4,light);r(x,51,2,4,j%2?'#ffab43':'#e76546');
  }
  for(let i=0;i<3;i++){r(239+i*7,33,2,14,'#cc864b');r(237+i*7,32,6,3,light);r(239+i*7,43,2,5,ink)}
  r(260,31,3,21,'#e04d39');r(259,31,5,2,light);r(259,51,5,2,ink);
  r(205,27,61,1,'#ffb45a');r(205,28,61,2,'#ffd58833');
  // Betonggulv og refleksjoner
  r(0,83,288,21,'#374b63');r(0,84,288,1,'#54697e');
  r(0,93,288,1,'#26394e');r(0,94,288,1,'#475b72');
  for(let x=-20;x<320;x+=47)line(x,83,x+(x-144)/4,104,'#27384e');
  for(let i=0;i<66;i++)r((i*71)%288,85+(i*7)%19,i%6+1,1,i%2?'#304359':'#45596d');
  for(let j=0;j<20;j++) {
    r(21-j,84+j,40+j,1,'#ffa76b24');
    for(const x of [96,192])r(x+(x<144?-1:1)*j,84+j,3,1,'#e4a556');
  }
  // Dekkstabel, kanne og jekk
  oval(19,87,22,3,ink);
  for(let j=0;j<4;j++){
    const x=3+j%2,y=79-j*7;
    r(x,y,22,7,ink);r(x+1,y,20,1,steel);r(x+1,y+2,20,3,'#1a273a');
    for(let i=1;i<20;i+=4)line(x+i,y+2,x+i+2,y+4,ink);
  }
  oval(27,78,9,10,ink);oval(27,78,6,7,steel);oval(27,78,5,6,ink);oval(27,78,3,4,steel);
  r(43,77,7,9,'#f3a735');r(44,75,3,3,ink);r(44,80,5,3,'#fff3b0');
  line(53,72,59,87,ink,2);r(55,87,19,2,'#da573a');r(68,85,7,2,ink);
  // Benk med skuffer, oljekanner og verktøyvogn
  r(204,61,66,23,ink);r(204,60,66,2,'#945742');r(204,60,66,1,'#f8b264');
  for(let i=0;i<4;i++){r(206+i*16,64,14,17,'#324961');r(209+i*16,65,8,1,light)}
  for(let i=0;i<3;i++){r(252+i*5,54,4,6,i===2?'#ed763d':'#8096a8');r(253+i*5,52,2,2,ink);r(252+i*5,56,4,2,'#f9c36d')}
  oval(244,89,30,2,'#18263b');
  r(227,63,30,24,ink);r(229,64,27,22,'#a53436');r(227,64,29,2,'#f85d3c');
  for(let j=0;j<4;j++){r(229,67+j*5,23,4,'#d64333');r(231,67+j*5,19,1,'#ff9667');r(229,70+j*5,23,1,ink)}
  for(const x of [230,252])oval(x,88,1,2,ink);
  r(274,59,8,17,'#de493a');r(274,64,8,5,'#e9daba');r(276,56,4,3,ink);
  // Hydraulisk løftebukk
  oval(144,89,69,4,'#172437');
  for(const x of [80,200]) {
    r(x-3,88,15,3,ink);r(x-2,88,13,1,light);
    r(x-1,30,11,58,ink);r(x,31,8,57,'#0f7179');r(x+1,31,4,57,'#1eb2ae');r(x+1,31,1,56,'#70ece1');
    r(x+6,31,1,55,'#163f54');r(x-1,32,10,2,'#206376');
    for(let y=40;y<84;y+=4)r(x+4,y,1,1,ink);
    r(x-1,56,10,12,ink);r(x,57,7,10,steel);r(x+1,58,4,2,'#6df6ce');r(x+2,63,2,2,'#ff6c44');
    for(let j=0;j<3;j++)line(x+1,75+j*4,x+5,73+j*4,'#ffbf4b',2);
  }
  return garage=canvas;
}

const paints = [
  ['#ffb380','#ff6243','#dc3531','#852238'],['#abe9ff','#55b1fd','#2872dd','#243b83'],
  ['#fff6ac','#ffc348','#ea831b','#833e28'],['#baffed','#3ae1c5','#109998','#135066'],
  ['#fff','#dce8f5','#93accc','#4d6381'],['#f5c9ff','#bd96ff','#8655d8','#4f3583'],
];
const vehicles = new Map<string, HTMLCanvasElement>();
export function vehicle(c: Car) {
  const model=c.model.split(' · ')[0], color=Math.floor(c.hue/60)%paints.length;
  const key=model+color;
  if (vehicles.has(key)) return vehicles.get(key)!;
  const {canvas,rect:r,line,oval} = sprite(112,44);
  const [shine,mid,base,dark]=paints[color];
  const van=model==='Varebil', sport=model==='Sportsbil', truck=model==='Pickup';
  const wagon=['Stasjonsvogn','Kombi','SUV'].includes(model);
  const roof=van?1:(truck||model==='SUV')?5:wagon?8:sport?13:10;
  const left=van?9:truck?35:wagon?15:33, right=van?74:67;
  // Karosseri og vinduer, tegnet vannrett for skarpe trappetrinn
  for(let y=roof;y<=24;y++){
    const p=(y-roof)/(24-roof), x=Math.round(left-p*(left-(truck?35:van?8:wagon?9:13)));
    const end=Math.round(right+p*(86-right));
    if (y===roof) r(x-2,y-1,end-x+4,1,ink);
    r(x-2,y,end-x+4,1,ink);r(x,y,end-x,1,y===roof?shine:mid);
    if(y>=roof+2) {
      const a=van?54:x+3;
      r(a,y,end-a-2,1,ink);
      if(y>=roof+3 && y<23){
        r(a+2,y,end-a-7,1,y<roof+6?'#5484a1':'#254961');
        r(end-8,y,2,1,'#92c0d3');r(49,y,4,1,ink);
        if(!van&&!truck){r(x+7,y,3,1,'#78b0c4');r(43-y+roof,y,2,1,'#5c91ab')}
      }
    }
  }
  r(5,23,82,14,ink);r(3,26,105,11,ink);r(8,36,96,3,ink);
  r(6,24,81,11,base);r(4,27,102,8,base);r(5,24,94,3,mid);r(6,24,90,1,shine);
  r(5,28,101,1,mid);r(6,33,100,3,dark);r(35,34,40,1,mid);
  r(7,30,95,1,dark);r(50,25,1,10,dark);r(54,26,6,1,ink);r(55,26,4,1,shine);
  r(75,22,6,3,ink);r(76,22,5,2,base);
  if(sport){r(7,20,3,4,ink);r(2,19,16,2,ink);r(3,19,13,1,mid);line(36,33,46,31,ink)}
  if(truck)r(4,22,30,2,ink);
  r(4,26,8,4,'#8e2236');r(4,27,6,2,'#ff4a39');r(5,28,4,1,'#ffcd6f');
  r(96,27,11,4,ink);r(97,27,9,2,'#ffe190');r(99,27,7,1,white);
  r(100,32,8,3,ink);r(101,32,5,1,light);r(3,34,8,2,steel);
  for(const x of [23,88]){
    oval(x,35,11,9,dark);oval(x,36,11,9,ink);oval(x,36,8,7,'#1d2a40');
    oval(x,36,6,6,light);oval(x,36,5,5,ink);
    for(let i=0;i<6;i++)line(x,36,x+Math.round(Math.sin(i*Math.PI/3)*5),36+Math.round(Math.cos(i*Math.PI/3)*5),light);
    oval(x,36,2,2,steel);r(x,35,1,1,white);
  }
  vehicles.set(key,canvas);
  return canvas;
}

export function drawScene(canvas: HTMLCanvasElement, car: Car|null, number: number, mechanic: boolean) {
  const ctx=canvas.getContext('2d')!;
  ctx.drawImage(scenery(),0,0);
  ctx.fillStyle='#e5f2f7';ctx.font='bold 10px monospace';ctx.textAlign='center';
  ctx.fillText(String(number).padStart(2,'0'),144,31);
  const y=car?71:85;
  ctx.fillStyle=ink;ctx.fillRect(87,y,114,6);
  ctx.fillStyle='#12818b';ctx.fillRect(88,y+1,112,3);
  ctx.fillStyle='#73ebd4';ctx.fillRect(89,y+1,110,1);
  for(let x=92;x<199;x+=9) {ctx.fillStyle='#1b4255';ctx.fillRect(x,y+3,4,1)}
  if(car) ctx.drawImage(vehicle(car),88,y-44);
  if(mechanic) {
    const x=car?183:111;
    ctx.fillStyle=ink;ctx.fillRect(x-4,92,22,2);
    ctx.drawImage(worker(),x,59);
  }
}
let person: HTMLCanvasElement;
export function worker(){
  if(person)return person;
  const {canvas,rect:r}=sprite(18,34);
  const skin='#ffc180',blue='#3677bd';
  r(4,1,11,14,ink);r(2,5,14,7,ink);r(3,6,9,7,skin);r(4,13,6,1,'#d67e58');
  r(5,8,2,3,ink);r(9,6,3,4,'#673239');r(11,8,3,3,'#e6996b');
  r(4,0,9,1,ink);r(3,1,12,5,ink);r(4,1,9,4,'#f26437');r(6,1,6,1,'#ffbb65');
  r(0,4,12,2,'#ec5930');r(0,4,10,1,'#ff9560');
  r(3,15,12,11,ink);r(4,15,9,8,blue);r(6,15,3,5,'#bbecf0');r(4,20,8,4,'#24518a');
  r(4,24,11,2,'#704333');r(5,24,3,2,'#ffb943');
  for(const x of [3,10]){r(x,26,6,8,ink);r(x,26,4,5,'#24518a');r(x,26,1,5,blue);r(x-2,32,7,2,ink)}
  r(10,16,6,8,ink);r(10,16,5,5,'#4e94d5');r(10,21,4,3,skin);
  r(1,17,3,6,ink);r(1,20,3,3,skin);
  return person=canvas;
}
