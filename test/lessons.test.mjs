import test from 'node:test'; import assert from 'node:assert/strict';
import { LESSONS, compile, parseTrack, WaitRun, TimedRun } from '../src/lessons.js';
import { makeLayout } from '../src/core.js';
test('lezioni: battute complete, mani allineate, note dentro la tastiera piccola',()=>{
  const midis=new Set(makeLayout(48,2).keys.map(k=>k.midi));
  for(const l of LESSONS){const r=parseTrack(l.right,'R'),s=parseTrack(l.left,'L');
    for(const t of [r,s]) assert.equal(t.beats%4,0,l.id+' '+t.beats);
    if(r.beats&&s.beats) assert.equal(r.beats,s.beats,l.id);
    for(const n of [...r.notes,...s.notes]){assert.ok(n.finger>=1&&n.finger<=5,l.id+n.name);assert.ok(midis.has(n.midi),l.id+n.name);assert.ok(Math.floor(n.beat/4)===Math.floor((n.beat+n.dur-.01)/4),l.id+' a cavallo di battuta')}}
});
test('aspetta me',()=>{const p=compile(LESSONS.find(l=>l.id==='accordi'));const w=new WaitRun(p);assert.equal(w.press(64),'partial');assert.equal(w.press(61),'wrong');w.press(60);assert.equal(w.press(67),'next');
  for(const s of p.steps.slice(1))for(const n of s.notes)w.press(n.midi);assert.ok(w.done);assert.equal(w.errors,1)});
test('a tempo, con compensazione del ritardo',()=>{const p=compile(LESSONS[3]);const t=new TimedRun(p,72,100);for(const n of p.notes)assert.ok(t.press(n.midi,n.beat*60000/72+120));assert.equal(t.result.score,100);assert.equal(t.result.off,20);assert.equal(t.press(60,0),false)});
