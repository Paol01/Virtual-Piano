import test from 'node:test'; import assert from 'node:assert/strict';
import { makeLayout, keyAt, calibrate, TouchDetector, TIPS } from '../src/core.js';

// Telecamera virtuale: pinhole, posizione e mira in mm (x destra, y verso chi suona, z su)
export function camera(pos, target, f, vw, vh) {
  const sub=(a,b)=>a.map((v,i)=>v-b[i]), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),
    cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], n=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)};
  // passa a coordinate destrorse (y capovolta)
  const R=p=>[p[0],-p[1],p[2]], P=R(pos), fw=n(sub(R(target),P)), rt=n(cr(fw,[0,0,1])), dn=cr(fw,rt);
  return (x,y,z=0)=>{const d=sub(R([x,y,z]),P),c=dot(d,fw);return [f*dot(d,rt)/c+vw/2,f*dot(d,dn)/c+vh/2]};
}
let seed=1; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const gauss=()=>Math.sqrt(-2*Math.log(rnd()))*Math.cos(6.283*rnd());

const L=makeLayout(48,3);
const cams={ 'davanti 45°':[[L.width/2,-450,500],[L.width/2,75,0]], 'davanti 60°':[[L.width/2,-250,560],[L.width/2,75,0]], 'dietro 50°':[[L.width/2,550,550],[L.width/2,75,0]] };
const setup=([p,t])=>{const proj=camera(p,t,1100,1280,720);
  const c=[[0,0],[L.width,0],[L.width,150],[0,150]].map(([x,y])=>proj(x,y)); return {proj,cal:calibrate(c,L,1280,720)}};

test('tastiera: misure e note',()=>{
  assert.equal(L.keys.length,37); assert.equal(keyAt(L,10,140).midi,48); assert.equal(keyAt(L,23,40).midi,49);
  assert.equal(keyAt(L,23,140).midi,48); assert.equal(keyAt(L,L.width-2,100).midi,84); assert.equal(keyAt(L,-30,50),null);
});
for(const [name,c] of Object.entries(cams)) test('posa: '+name,()=>{
  const {proj,cal}=setup(c);
  assert.ok(!cal.mirrored); assert.ok(Math.abs(cal.focal*1280-1100)<5,'focale '+cal.focal*1280);
  for(const q of [[0,0,0],[200,80,0],[300,20,30],[500,140,10]]){const a=proj(...q),b=cal.project(...q);assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<.5);
    const u=cal.unproject(...a,q[2]);assert.ok(Math.hypot(u[0]-q[0],u[1]-q[1])<.5)}
});
test('immagine specchiata riconosciuta',()=>{
  const {proj}=setup(cams['davanti 45°']);
  const c=[[0,0],[L.width,0],[L.width,150],[0,150]].map(([x,y])=>{const p=proj(x,y);return [1280-p[0],p[1]]});
  assert.ok(calibrate(c,L,1280,720).mirrored);
});

// Mano sintetica: 5 dita su tasti bianchi vicini, altezza z_i(t); le altre dita seguono un po'.
export function play({cam='davanti 45°',fps=30,noise=1,notes,lift=25,down=70,follow=.25,mic=false,hover=false,dur,lag=0}) {
  const {proj,cal}=setup(cams[cam]); const det=new TouchDetector(); det.setGeometry(cal,L); det.micMode=mic;
  const end=dur??Math.max(...notes.map(n=>n.t+n.len))+500, out=[]; const floor=hover?12:0;
  const z=(i,t)=>{let h=lift; for(const n of notes){ const own=n.fingers.includes(i), w=own?1:follow;
      let p=0; if(t>n.t-down&&t<n.t) p=(t-n.t+down)/down; else if(t>=n.t&&t<=n.t+n.len) p=1; else if(t>n.t+n.len&&t<n.t+n.len+90) p=1-(t-n.t-n.len)/90;
      h=Math.min(h,lift-(lift-floor)*w*Math.sin(p*Math.PI/2)**2);} return h};
  let tapI=0;
  for(let t=0;t<end;t+=1000/fps){
    while(mic&&!hover&&notes[tapI]&&notes[tapI].t-lag<=t) det.tap(notes[tapI++].t,.5);
    const lm=Array.from({length:21},()=>proj(190,190,40)); lm[9]=proj(190,150,50);
    TIPS.forEach((k,i)=>{const p=proj((7+i+.5)*23.5+1,120+(i==0?10:0),z(i,t)+7); lm[k]=[p[0]+gauss()*noise,p[1]+gauss()*noise]});
    for(const e of det.update([lm],t)) out.push({...e,t});
  } return out;
}
const M=[60,62,64,65,67];
const score=(ev,notes)=>{let ok=0,lat=[];const ons=ev.filter(e=>e.type=='on').slice();const exp=notes.flatMap(n=>n.fingers.map(f=>({t:n.t,m:M[f]})));
  for(const e of exp){const j=ons.findIndex(o=>o.midi==e.m&&o.t>e.t-90&&o.t<e.t+160);if(j>=0){ok++;lat.push(ons[j].t-e.t);ons.splice(j,1)}}
  return {ok,tot:exp.length,extra:ons.length,lat:lat.reduce((a,b)=>a+b,0)/lat.length}};
const scale5=[0,1,2,3,4,3,2,1,0,2,4,2,0].map((f,i)=>({t:600+i*400,len:250,fingers:[f]}));
const chords=[0,1,2,3].map(i=>({t:600+i*700,len:450,fingers:[0,2,4]}));
for(const cam of Object.keys(cams)) for(const fps of [15,20,30,60]) for(const mic of [false,true]) test(`scala+accordi ${cam} ${fps}fps mic=${mic}`,()=>{
  let r=[score(play({cam,fps,mic,notes:scale5}),scale5),score(play({cam,fps,mic,notes:chords}),chords)];
  console.log(cam,fps,mic?'mic':'no-mic',JSON.stringify(r));
  const k=fps<20?.2:.1; // a 15 immagini al secondo gli accordi perdono qualche nota: limite noto
  for(const q of r){assert.ok(q.ok/q.tot>=1-k);assert.ok(q.extra<=q.tot*k)}
});
test('mani ferme: nessuna nota fantasma',()=>{ for(const noise of [1,2]) {const ev=play({notes:[],dur:20000,noise,fps:30});console.log('fermo, rumore',noise,ev.length);if(noise==1)assert.equal(ev.length,0)} });
test('gesto a mezz\'aria: il microfono lo scarta',()=>{
  const a=play({notes:scale5,hover:true}).filter(e=>e.type=='on').length,b=play({notes:scale5,hover:true,mic:true}).filter(e=>e.type=='on').length;
  console.log('a mezz\'aria: senza mic',a,'con mic',b); assert.equal(b,0)});

for(const lag of [60,120,200]) test('video in ritardo di '+lag+' ms rispetto al microfono',()=>{for(const notes of [scale5,chords]){const q=score(play({mic:true,lag,notes}),notes);console.log('mic lag',lag,JSON.stringify(q));assert.ok(q.ok/q.tot>=.9);assert.ok(q.extra<=1)}});
