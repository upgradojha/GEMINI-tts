import {split} from './speech.js';

// Keep the original order even if the user ticks boxes out of sequence.
export function parseMessages(messages=[]){
  return messages.map(({text,role},i)=>({
    number:i+1,role,
    paragraphs:text.split(/\n[ \t]*\n+/u).map(p=>p.trim()).filter(Boolean)
      .map((text,j)=>({id:i+'-'+j,text,role,message:i+1}))
  })).filter(m=>m.paragraphs.length);
}
export function selectedRows(messages,selection){
  return messages.flatMap(m=>m.paragraphs.filter(p=>selection.has(p.id)));
}
// Partition the *selected* words exactly once. Floor boundaries keep the
// first request within one fifth, apart from the one-word minimum.
export function batches(text){
  const words=Array.from(text.matchAll(/\S+/gu),m=>m.index);
  const total=Math.min(5,words.length),out=[];
  for(let b=0;b<total;b++){
    const first=Math.floor(b*words.length/total);
    const last=Math.floor((b+1)*words.length/total);
    const offset=words[first];
    const section=text.slice(offset,words[last]??text.length);
    const pieces=split(section);
    for(const [j,p] of pieces.entries()){
      p.piece=j+1;p.pieces=pieces.length;
      p.start+=offset;p.index+=first;p.batch=b;p.batchCount=total;
      for(const w of p.words)w.at+=offset;
      out.push(p);
    }
  }
  return out;
}
// Compare the playhead against the duration of the whole fifth, including
// all sections that had to be split to stay within speech request limits.
export function canAdvance(parts,index,time,allowed){
  const current=parts[index];
  if(!current||current.batch!==allowed||allowed+1>=current.batchCount)return false;
  let elapsed=0,total=0;
  for(const [i,p] of parts.entries()){
    if(p.batch!==allowed)continue;
    if(!p.pcm||!p.duration)return false;
    total+=p.duration;
    if(i<index)elapsed+=p.duration;
    if(i===index)elapsed+=Math.min(p.duration,time);
  }
  return total>0&&elapsed>=total*.8;
}
export function readingPlan(text,rows,mode){
  if(mode==='one'||!mode)return {parts:batches(text),labels:new Map()};
  const roleMode=mode==='role'&&rows?.length>0;
  const paragraphs=rows?.length?rows:text.split(/\r?\n/).map(t=>t.trim()).filter(Boolean).map(text=>({text}));
  const labels=new Map();
  let cursor=0;
  for(const [i,row] of paragraphs.entries()){
    const start=text.indexOf(row.text,cursor);
    if(start<0)throw Error('Could not match the selected paragraphs.');
    cursor=start+row.text.length;
    const slot=roleMode?Number(row.role==='assistant'):i%2;
    labels.set(start,{slot,role:roleMode?row.role:null});
  }
  // Attribute words before constructing requests. A long paragraph retains
  // one continuous voice even when it spans multiple network requests.
  const parts=batches(text);
  let slot=0;
  for(const part of parts){
    const turns=[];
    for(const word of part.words){
      const next=labels.get(word.at);
      if(next)slot=next.slot;
      if(!turns.length||next)turns.push({start:word.at,slot});
    }
    part.turns=turns.map(({start,slot},i)=>({
      slot,text:text.slice(start,turns[i+1]?.start??(part.start+part.text.length)).trim()
    }));
  }
  return {parts,labels};
}
