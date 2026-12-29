import {diagnosticSummary} from "./diagnostics.js";
export const foundationGroups={
  "physics": [
    {
      "id": "physics-start",
      "title": "Начало · измерения и формулы",
      "ids": [
        "physics-f-observation",
        "physics-1",
        "physics-f-formulas"
      ]
    },
    {
      "id": "physics-motion",
      "title": "Движение и взаимодействие",
      "ids": [
        "physics-2",
        "physics-f-mass-density",
        "physics-f-forces",
        "physics-3"
      ]
    },
    {
      "id": "physics-pressure",
      "title": "Давление и жидкости",
      "ids": [
        "physics-f-pressure",
        "physics-f-liquid"
      ]
    },
    {
      "id": "physics-energy",
      "title": "Работа и энергия",
      "ids": [
        "physics-f-work",
        "physics-f-energy"
      ]
    },
    {
      "id": "physics-heat",
      "title": "Тепловые явления",
      "ids": [
        "physics-f-thermal",
        "physics-f-heat"
      ]
    },
    {
      "id": "physics-electric",
      "title": "Электричество",
      "ids": [
        "physics-f-electricity",
        "physics-f-ohm",
        "physics-f-circuits"
      ]
    },
    {
      "id": "physics-waves",
      "title": "Колебания, звук и свет",
      "ids": [
        "physics-f-waves",
        "physics-f-optics"
      ]
    }
  ],
  "english": [
    {
      "id": "english-a1",
      "title": "A1 · восстановление основы",
      "ids": [
        "english-1",
        "english-2",
        "english-f-questions",
        "english-f-nouns",
        "english-3"
      ]
    },
    {
      "id": "english-a2",
      "title": "A2 · времена и повседневная речь",
      "ids": [
        "english-f-past",
        "english-f-continuous",
        "english-f-future",
        "english-f-quantity"
      ]
    },
    {
      "id": "english-b1",
      "title": "B1 · связная грамматика",
      "ids": [
        "english-f-perfect",
        "english-f-past-cont",
        "english-f-modals",
        "english-f-conditionals",
        "english-f-passive"
      ]
    },
    {
      "id": "english-skills",
      "title": "Чтение, аудирование и технический английский",
      "ids": [
        "english-f-reading",
        "english-f-listening",
        "english-f-it"
      ]
    }
  ]
};
const englishSkills={
 "english-d1":["english-1"],"english-d2":["english-2"],"english-d3":["english-f-past"],"english-d4":["english-3"],
 "english-d5":["english-f-perfect"],"english-d6":["english-f-questions","english-2"],"english-d7":["english-f-conditionals"],"english-d8":["english-f-passive"],
 "english-diag-a1-1":["english-1"],"english-diag-a1-2":["english-f-questions"],"english-diag-a1-3":["english-f-nouns"],"english-diag-a1-4":["english-f-nouns"],
 "english-diag-a2-1":["english-2"],"english-diag-a2-2":["english-f-past"],"english-diag-a2-3":["english-f-future"],"english-diag-a2-4":["english-f-questions"],
 "english-diag-b1-1":["english-f-perfect"],"english-diag-b1-2":["english-f-past-cont"],"english-diag-b1-3":["english-f-modals"],"english-diag-b1-4":["english-f-conditionals"],
 "english-diag-b2-1":["english-f-passive"],"english-diag-b2-2":["english-f-conditionals"],"english-diag-b2-3":["english-f-it"],"english-diag-b2-4":["english-f-it"]
};
export function foundationRecommendations(s,c){
 if(c.id==="physics")return diagnosticSummary(s,c).filter(b=>b.completed&&b.misses.length).map(b=>({title:b.title,lessonIds:({
 diagnostic:["physics-f-observation","physics-1","physics-f-formulas"],"diag-units":["physics-1"],"diag-mechanics":["physics-2","physics-f-forces","physics-3"],"diag-energy":["physics-f-pressure","physics-f-work","physics-f-energy"],"diag-thermal":["physics-f-thermal","physics-f-heat"],"diag-electric":["physics-f-electricity","physics-f-ohm","physics-f-circuits","physics-f-waves","physics-f-optics"]})[b.id]||[],reason:"Нужна базовая практика"}));
 if(c.id!=="english")return [];
 return diagnosticSummary(s,c).filter(b=>b.completed&&b.misses.length).map(b=>({title:b.title,lessonIds:[...new Set(b.misses.flatMap(x=>englishSkills[x.id]||(b.id==="diag-reading"?["english-f-reading"]:[])))],reason:"Ошибки, пропуски или неуверенные ответы"})).filter(b=>b.lessonIds.length);
}
export function englishPriority(s,c){
 const wanted=new Set(foundationRecommendations(s,c).flatMap(b=>b.lessonIds)),rank=new Map(foundationGroups.english.flatMap((g,i)=>g.ids.map(id=>[id,i])));
 // Within A1/A2, prefer diagnosed gaps; B1 and skills follow. No automatic mastery.
 return [...c.lessons].sort((a,b)=>{
 const band=l=>(rank.get(l.id)??4)<=1?0:rank.get(l.id)??4;
 return band(a)-band(b)||Number(wanted.has(b.id))-Number(wanted.has(a.id))||c.lessons.indexOf(a)-c.lessons.indexOf(b);
 });
}
