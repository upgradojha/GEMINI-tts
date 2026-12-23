import {db,listStored} from './storage.js';
import {findAudio,category} from './cache.js';
import {align} from './speech.js';
import {readingPlan} from './conversation.js';
import {icon} from './icons.js';

const $=id=>document.getElementById(id);
const markKey=id=>'lilt.position.'+id;
const recent=new Map();
const historyKey=id=>'history:'+id;
const {stringify,parse}=JSON;
export async function newEntry(title,site,text,rows,config,count){
  // Save only the chosen text and its turn boundaries. Never include the page,
  // the account key, or unselected messages in the listening history.
  const {model,voice,style,mode}=config;
  const sound={model,voice,style,mode};
  if(mode!=='one')sound.voice2=config.voice2;
  if(style==='Custom')sound.custom=config.custom;
  const roles=rows.map(row=>[row.role,row.text.length]);
  const raw=stringify([title,site,text,roles,sound]);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
  const id=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  return {id,title,site,text,roles,sound,count,created:Date.now(),clips:[]};
}
export function restoreRows(entry){
  let offset=0;
  return entry.roles.map(([role,n],i)=>{
    const text=entry.text.slice(offset,offset+n);
    offset+=n+2;
    return {text,role,id:'saved-'+i};
  });
}
export async function saveClip(entry,i,ref,section){
  return navigator.locks.request('lilt-history-'+entry.id,async()=>{
    const old=await db(historyKey(entry.id));
    entry.clips=old?.clips||entry.clips;
    entry.clips[i]={...ref,duration:section.duration,synced:!!section.synced,
      times:section.times,first:section.index,count:section.words.length};
    entry.created=old?.created||entry.created;
    entry.updated=Date.now();
    await db(historyKey(entry.id),entry);
  });
}
export function storeMark(id,position){
  // Write this small marker synchronously so closing the reader mid-word is safe.
  const mark={...position,updated:Date.now()};
  recent.set(id,mark);
  try{localStorage.setItem(markKey(id),stringify(mark));}
  catch{db('mark:'+id,mark).catch(()=>{});}
}
export async function readMark(id){
  let position=recent.get(id);
  try{
    const stored=parse(localStorage.getItem(markKey(id))||'null');
    if(stored&&(!position||position.updated<=stored.updated))position=stored;
  }catch{}
  const fallback=await db('mark:'+id);
  if(fallback&&(!position||position.updated<fallback.updated))position=fallback;
  return position||{part:0,word:0,seconds:0,finished:false};
}
export async function forgetEntry(id){
  await navigator.locks.request('lilt-history-'+id,async()=>{
    await db(historyKey(id),null);await db('mark:'+id,null);
    recent.delete(id);
    try{localStorage.removeItem(markKey(id));}catch{}
  });
}
export async function entries(){
  const list=await listStored('history:');
  const result=await Promise.all(list.map(async item=>({...item,position:await readMark(item.id)})));
  return result.sort((a,b)=>(b.position.updated||b.updated)-(a.position.updated||a.updated));
}
export function wordAt(part,seconds){
  return part.index+Math.max(0,part.times.findLastIndex(x=>x<=seconds+0.0001));
}

// Restoration is deliberately a local-only path. A missing cache entry must
// never be silently replaced with a new, billable synthesis or transcription.
export async function restoreAudio(entry,folder,signal){
  const rows=restoreRows(entry);
  const {parts}=readingPlan(entry.text,rows,entry.sound.mode);
  const ready=[];
  for(const [i,clip] of entry.clips.entries()){
    signal.throwIfAborted();
    const p=parts[i];
    if(!p||!clip||clip.first!==p.index||clip.count!==p.words.length)
      throw Error('The saved word positions do not match this recording. No request was sent.');
    const hit=await findAudio(clip,folder,p.words.length);
    signal.throwIfAborted();
    if(!hit)throw Error('Part '+(p.batch+1)+' is unavailable. Reconnect your Music folder in Settings and try again. No API request was sent.');
    const segment={ref:{key:clip.key,name:clip.name},pcm:hit.pcm,...align(hit.pcm,p.words),fromCache:true,persisted:true,fileSaved:hit.location==='folder'};
    if(Math.abs(segment.duration-clip.duration)>.001)throw Error('A saved audio file has changed. Restore its original copy to resume.');
    if(clip.times?.length===p.words.length){
      segment.times=clip.times;segment.synced=clip.synced;
    }else if(hit.times){segment.times=hit.times;segment.synced=true;}
    ready.push(segment);
  }
  if(!ready.length)throw Error('There are no saved parts for this recording.');
  const position=entry.position||await readMark(entry.id);
  const word=position.finished?0:Math.max(0,Math.min(entry.count-1,position.word));
  const index=parts.findLastIndex(p=>p.index<=word);
  if(!ready[index])throw Error('The saved word is outside the available audio. No API request was sent.');
  // Rewind just to the start of the last highlighted word, even mid-syllable.
  const offset=word===0?0:ready[index].times[word-parts[index].index];
  return {ready,rows,index,offset,word,allowed:parts[ready.length-1].batch};
}

function node(tag,cls,text){
  const el=document.createElement(tag);el.className=cls;
  if(text!==undefined)el.textContent=text;
  return el;
}
function dateLabel(ts){
  return new Date(ts).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
}
export function displayHistory(list,onResume,onForget){
  const draw=()=>{
    const q=$('findHistory').value.trim().toLocaleLowerCase();
    const items=list.filter(item=>[item.title,item.site,item.text,item.topic||category(item.site,item.title,item.text)].some(v=>v?.toLocaleLowerCase().includes(q)));
    $('historyList').replaceChildren();
    $('historyEmpty').hidden=!!items.length;
    $('historyEmpty').textContent=q?'No matching recordings.':'Read a message or an article to save your place here.';
    for(const item of items){
      const pos=item.position;
      const row=node('div','historyRow');
      const resume=node('button','historyResume');
      resume.type='button';
      const verb=pos.finished?'Replay':pos.word||pos.seconds?'Resume':'Play';
      resume.setAttribute('aria-label',verb+' '+item.title);
      const desc=node('span','historyText');
      const title=node('strong','historyTitle',item.title);title.dir='auto';
      const words=item.text.match(/\S+/gu)||[];
      const word=pos.finished?0:pos.word;
      const excerpt=node('span','historyExcerpt',(word?'… ':'')+words.slice(word,word+16).join(' '));
      excerpt.dir='auto';
      const location=pos.finished?'Finished':'Word '+(word+1).toLocaleString()+' of '+item.count.toLocaleString();
      const voice=[item.sound.voice,item.sound.voice2].filter(Boolean).join(' + ');
      const info=node('small','historyInfo',[location,voice,item.topic||category(item.site,item.title,item.text),dateLabel(pos.updated||item.updated)].join(' · '));
      const bar=node('progress','historyMeter');bar.max=item.count;bar.value=pos.finished?item.count:word;
      bar.setAttribute('aria-label',location);
      desc.append(title,excerpt,info,bar);
      const action=node('span','historyAction',verb);
      resume.append(desc,action);
      resume.onclick=()=>onResume(item);
      const remove=node('button','forget');
      remove.type='button';remove.append(icon('close'));
      remove.title='Remove from history';remove.setAttribute('aria-label','Remove '+item.title+' from history');
      remove.onclick=async()=>{
        if(remove.dataset.confirm!=='yes'){
          remove.dataset.confirm='yes';remove.replaceChildren('Remove?');
          remove.title='Remove the saved text and position. Keep the audio.';
          remove.onblur=()=>{remove.dataset.confirm='';remove.replaceChildren(icon('close'));};
          return;
        }
        try{
          await onForget(item);
          list=list.filter(x=>x.id!==item.id);draw();
        }catch{$('historyStatus').textContent='Could not remove this entry.';}
      };
      row.append(resume,remove);$('historyList').append(row);
    }
  };
  $('findHistory').value='';$('findHistory').hidden=list.length<4;
  $('findHistory').oninput=draw;draw();
}

// Version 1.2 stored named audio with no text, turn map, or playback position.
let priorURL;
export function closeEarlier(){
  const player=$('earlierPlayer');
  if(priorURL){
    player.pause();player.removeAttribute('src');player.load();
    URL.revokeObjectURL(priorURL);priorURL=null;
  }
  player.hidden=true;
}
export async function earlierAudio(exclude,signal){
  const keys=await listStored('audio:',true);
  const clips=[];
  for(const id of keys){
    if(signal.aborted)return;
    if(exclude.has(id))continue;
    const item=await db(id);
    if(!item?.historyVersion&&item?.audio?.name)clips.push({id,name:item.audio.name,created:item.audio.lastModified});
  }
  if(signal.aborted)return;
  $('earlier').hidden=!clips.length;
  $('earlierList').replaceChildren();
  for(const clip of clips.sort((a,b)=>b.created-a.created)){
    const b=node('button','earlierClip',clip.name.replace(/ - [0-9a-f]{16}\.wav$/i,''));
    b.type='button';
    b.onclick=async()=>{
      const item=await db(clip.id);
      if(!item?.audio||signal.aborted)return;
      closeEarlier();
      const player=$('earlierPlayer');
      const pos=await readMark(clip.id);
      if(signal.aborted)return;
      priorURL=URL.createObjectURL(item.audio);
      player.hidden=false;player.src=priorURL;
      player.currentTime=pos.finished?0:pos.seconds||0;
      player.ontimeupdate=()=>{if(priorURL)storeMark(clip.id,{seconds:player.currentTime,finished:player.ended});};
      player.play().catch(()=>{});
    };
    $('earlierList').append(b);
  }
}
