import {hasLevel} from './levels.js';

const COMMANDS={
 left:{label:'Gauche',pose:'left'},right:{label:'Droite',pose:'right'},
 walk:{label:'Marche',pose:'walk'},stop:{label:'Arrêt',pose:'idle'},
 chase:{label:'Va chercher',pose:'fetch'},take:{label:'Prends',pose:'hold'},bring:{label:'Rapporte',pose:'recall'},
 jump:{label:'Saute',pose:'jump'}
};

const SKILLS={
 cat:{
  recall:{label:'Rappel',mode:'timing',command:'Appelle',pose:'recall'},
  jump:{label:'Saut',mode:'timing',command:'Saute',pose:'jump'},
  agility:{label:'Agilité',mode:'sequence',choices:['left','right','jump']}
 },
 dog:{
  sit:{label:'Assis',mode:'hold',command:'Assis',pose:'sit'},
  down:{label:'Couché',mode:'hold',command:'Couché',pose:'lie'},
  recall:{label:'Rappel',mode:'timing',command:'Appelle',pose:'recall'},
  fetch:{label:'Rapporter',mode:'sequence',choices:['chase','take','bring'],ordered:true},
  paw:{label:'Donner la patte',mode:'timing',command:'Donne la patte',pose:'paw'}
 },
 pony:{
  walk:{label:'Marche',mode:'sequence',choices:['walk','left','right']},
  halt:{label:'Arrêt',mode:'hold',command:'Marche',pose:'walk',release:'Arrêt'},
  recall:{label:'Rappel',mode:'timing',command:'Appelle',pose:'recall'},
  trot:{label:'Trot',mode:'timing',command:'Au trot',pose:'trot'},
  obstacles:{label:'Obstacles',mode:'timing',command:'Franchis la barre',pose:'jump'}
 },
 rabbit:{
  recall:{label:'Rappel',mode:'timing',command:'Appelle',pose:'recall'},
  jump:{label:'Saut',mode:'timing',command:'Saute',pose:'jump'},
  agility:{label:'Agilité',mode:'sequence',choices:['left','right','jump']}
 }
};

const TRIALS=3;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
export const skillsFor=species=>Object.hasOwn(SKILLS,species)?Object.entries(SKILLS[species]):[];
export const commandLabel=id=>COMMANDS[id].label;
export function normalizeSkills(species,data){
 return Object.fromEntries(skillsFor(species).map(([id])=>{
  const score=data?.[id];
  return [id,Number.isSafeInteger(score)?clamp(score,0,100):0];
 }));
}
export function normalizeTrainingBonus(species,data){
 return Object.fromEntries(skillsFor(species).map(([id])=>[id,Number.isSafeInteger(data?.[id])?clamp(data[id],0,9):0]));
}
export function trainingBlock(pet){
 if(pet?.deceasedAt)return 'Ton compagnon ne peut plus s’entraîner.';
 if(pet?.health?.returnsAt||['serious','critical'].includes(pet?.health?.kind))return 'Il a besoin du vétérinaire avant de s’entraîner.';
 if(!pet||pet.resting||pet.needs.sleep<15)return 'Il a besoin de repos avant de s’entraîner.';
 return '';
}

function nextTrial(lesson){
 lesson.trial++;
 lesson.elapsed=0;lesson.step=0;
 lesson.feedback='';
 if(lesson.skill.mode==='sequence'){
  const {choices,ordered}=lesson.skill;
  lesson.sequence=ordered?choices.slice():Array.from({length:lesson.trial===1?2:3},()=>choices[Math.floor(lesson.random()*choices.length)]);
  lesson.phase='preview';
  lesson.duration=1.6+lesson.aptitude*.65;
 }else{
  lesson.phase=lesson.skill.mode==='hold'?'ready':'go';
  lesson.duration=lesson.skill.mode==='hold'?2.9:2.55;
  const center=.55+lesson.random()*.15;
  const radius=.10+lesson.aptitude*.095;
  lesson.lower=center-radius;lesson.upper=center+radius;
 }
}

export function createLesson(pet,id,random=Math.random){
 const skill=skillsFor(pet?.species).find(([key])=>key===id)?.[1];
 if(!skill||trainingBlock(pet))return null;
 const previous=normalizeSkills(pet.species,pet.profile?.skills)[id];
 const aptitude=clamp(.24*pet.needs.sleep/100+.23*pet.needs.love/100+.28*previous/100+(pet.health?.kind==='mild'?.045:.25),0,1);
 const lesson={petId:pet.id,species:pet.species,id,skill,aptitude,trial:0,total:TRIALS,successes:0,random,committed:false};
 nextTrial(lesson);
 return lesson;
}

function grade(lesson,success){
 if(success)lesson.successes++;
 lesson.elapsed=0;lesson.duration=.75;lesson.phase='feedback';
 lesson.feedback=success?'Bravo !':'Réessaie au prochain passage.';
}
export function advanceLesson(lesson,seconds){
 if(!lesson||seconds<=0||!Number.isFinite(seconds)||['ready','done'].includes(lesson.phase))return;
 lesson.elapsed+=seconds;
 if(lesson.elapsed<lesson.duration)return;
 if(lesson.phase==='preview'){
  lesson.elapsed=0;lesson.duration=5+lesson.aptitude;lesson.phase='go';
 }else if(lesson.phase==='feedback'){
  if(lesson.trial===lesson.total)lesson.phase='done';
  else nextTrial(lesson);
 }else grade(lesson,false);
}
export function answerLesson(lesson,input){
 if(!lesson)return null;
 const {skill}=lesson;
 if(lesson.phase==='ready'&&input==='act'){
  lesson.phase='go';
  return skill.pose;
 }
 if(lesson.phase!=='go')return null;
 if(skill.mode==='sequence'){
  if(!skill.choices.includes(input))return null;
  const correct=input===lesson.sequence[lesson.step];
  if(correct)lesson.step++;
  if(!correct||lesson.step===lesson.sequence.length)grade(lesson,correct);
  return correct?COMMANDS[input].pose:null;
 }
 if(input!=='act')return null;
 const ratio=lessonRatio(lesson);
 const success=ratio>=lesson.lower&&ratio<=lesson.upper;
 grade(lesson,success);
 return skill.mode==='hold'?'idle':success?skill.pose:null;
}
export const lessonRatio=lesson=>clamp(lesson.elapsed/lesson.duration,0,1);
export function saveLesson(pet,lesson){
 if(!pet||!lesson||lesson.phase!=='done'||lesson.committed||pet.id!==lesson.petId||pet.species!==lesson.species||trainingBlock(pet))return null;
 lesson.committed=true;
 const levels=normalizeSkills(pet.species,pet.profile?.skills),before=levels[lesson.id];
 const gain=lesson.successes*Math.round(3+lesson.aptitude*3);
 pet.profile??={};
 const bonus=normalizeTrainingBonus(pet.species,pet.profile.trainingBonus);
 const accumulated=bonus[lesson.id]+(hasLevel(pet,15)?Math.min(gain,100-before):0);
 levels[lesson.id]=Math.min(100,before+gain+Math.floor(accumulated/10));
 bonus[lesson.id]=levels[lesson.id]===100?0:accumulated%10;
 pet.profile.skills=levels;
 pet.profile.trainingBonus=bonus;
 pet.needs.sleep=Math.max(0,pet.needs.sleep-(1+lesson.successes)*(hasLevel(pet,20)?.90:1));
 return {gain:levels[lesson.id]-before,level:levels[lesson.id],successes:lesson.successes,total:lesson.total};
}
