import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../literature-catalog.js';
import {readyTask} from '../literature-texts.js';
import {makeTask,starter} from '../literature.js';
test('every bundled chapter has matching vocabulary, no extra text in questions-only package',()=>{
 let count=0;
 for(const c of catalog.filter(c=>c.book==='Пиковая дама')){
  const t=readyTask(c);assert.ok(t.glossary.length>=3);count+=t.glossary.length;
  for(const g of t.glossary){assert.ok(t.text.toLowerCase().includes(g.term.toLowerCase()));assert.ok(g.definition.length<=1000);}
 }
 assert.equal(count,92);assert.equal(makeTask(starter).glossary,undefined);
});
test('glossary schema rejects invalid or duplicate entries',()=>{
 const e={term:'test',label:'test',definition:'meaning'};
 assert.throws(()=>makeTask(starter,{glossary:[e,e]}));
 assert.throws(()=>makeTask(starter,{glossary:[{...e,definition:''}]}));
 assert.throws(()=>makeTask(starter,{glossary:{}}));
});
