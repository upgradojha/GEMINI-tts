import {db} from './storage.js';
import {wav,rate} from './speech.js';
let current,source,position=0;
const clean=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu,'');
function notify(type,charIndex=0,errorMessage){
  if(current)chrome.runtime.sendMessage({to:'engine',id:current.id,event:{type,charIndex,errorMessage}}).catch(()=>{});
}
function stop(){
  if(current){current.audio.pause();clearInterval(current.timer);if(current.url)URL.revokeObjectURL(current.url);}
  current=null;
}
async function play(msg){
  stop();
  const {text,opt,id}=msg;
  const audio=new Audio(),job=current={id,audio};
  const rec=await db('recording');
  if(job!==current)return;
  if(!rec||rec.expires<Date.now())throw Error('Recording expired.');
  if(rec.id!==source){source=rec.id;position=0;}
  const words=Array.from(text.matchAll(/\S+/gu),m=>({word:clean(m[0]),at:m.index})).filter(w=>w.word);
  const tokens=rec.words.filter(w=>w.key);
  const match=i=>words.every((w,j)=>w.word===tokens[i+j]?.key);
  let k=tokens.findIndex((w,i)=>i>=position&&match(i));
  if(k<0)k=tokens.findIndex((w,i)=>match(i));
  if(!words.length||k<0){notify('start');notify('end',text.length);stop();return;}
  position=k+words.length;
  const start=tokens[k].t, end=tokens[position]?.t??rec.pcm.size/(rate*2);
  const data=rec.pcm.slice(Math.floor(start*rate)*2,Math.floor(end*rate)*2);
  job.url=URL.createObjectURL(wav([new Uint8Array(await data.arrayBuffer())]));
  if(job!==current){URL.revokeObjectURL(job.url);return;}
  audio.src=job.url;
  audio.playbackRate=Math.min(3,Math.max(.5,opt.rate||1));audio.volume=opt.volume??1;
  let n=0;
  audio.onended=()=>{if(current===job){notify('end',text.length);stop();}};
  audio.onplaying=()=>{if(!job.started&&current===job){job.started=true;notify('start');}};
  job.timer=setInterval(()=>{
    if(!audio.paused&&job.started)while(n<words.length&&tokens[k+n].t-start<=audio.currentTime)notify('word',words[n++].at);
  },30);
  if(!job.paused)await audio.play();
}
chrome.runtime.onMessage.addListener((m,sender,reply)=>{
  if(m.to!=='player')return;
  reply(true);
  if(m.cmd==='stop')stop();
  if(m.cmd==='speak')play(m).catch(e=>{if(current?.id===m.id&&e.name!=='AbortError'){notify('error',0,e.message);stop();}});
  if(current&&m.cmd==='pause'){current.paused=true;current.audio.pause();notify('pause');}
  if(current&&m.cmd==='resume'){current.paused=false;if(current.url)current.audio.play();notify('resume');}
});
