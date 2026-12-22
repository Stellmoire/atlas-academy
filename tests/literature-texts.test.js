import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {catalog} from '../literature-catalog.js';
import {makeTask} from '../literature.js';
import {texts,readyTask} from '../literature-texts.js';
test('all seven Pushkin sections have complete offline text and correct questions',()=>{
 const chapters=catalog.filter(c=>c.book==='Пиковая дама');
 assert.equal(chapters.length,7);
 assert.deepEqual(Object.keys(texts),chapters.map(c=>c.id));
 const lengths=chapters.map(c=>readyTask(c).text.length);
 assert.ok(lengths.slice(0,6).every(n=>n>2000));
 assert.ok(lengths[6]>350 && lengths[6]<1000);
 for(const c of chapters){
  const task=readyTask(c,{mode:'Focus',wpm:275});
  assert.equal(task.id,makeTask(c).id);
  assert.deepEqual(task.questions,makeTask(c).questions);
  assert.equal(task.reading.wpm,275);assert.equal(task.reading.mode,'Focus');
  assert.match(texts[c.id].source,/^https:\/\/ilibrary\.ru\/text\/480\/p\.[1-7]\/index\.html$/);
  assert.doesNotMatch(task.text,/<(?:script|iframe|div)\b|\uFFFD|\bundefined\b/i);
 }
});
test('unbundled and mismatched chapters cannot accidentally export a different text',()=>{
 const custom={...catalog[0],book:'Другая книга'};
 assert.throws(()=>readyTask(custom));
 assert.throws(()=>readyTask(catalog.find(c=>c.book==='Шинель')));
});
test('texts are cached by the offline service worker',()=>{
 assert.match(fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8'),/"\.\/literature-texts\.js"/);
});
