export const models = ['gemini-3.8-flash-tts','gemini-3.8-flash-lite-tts'];
export const styles = {
  Natural:'Conversational, clear, warm, at a natural pace.',
  Professor:'Thoughtful young university professor, lower register, precise emphasis and deliberate pauses after key ideas.',
  Audiobook:'Intimate, resonant storytelling, expressive with gentle pauses between scenes.',
  Hinglish:'Conversational Indian delivery, fluid transitions between Hindi and English, clear technical terms, measured pace.',
  Focus:'Calm, even, unhurried, with distinct pauses between sentences.',
  Energetic:'Upbeat and lively, crisp articulation with varied emphasis.',
  Custom:''
};
export const voices = 'Charon Kore Puck Zephyr Sulafat Fenrir Leda Orus Aoede Callirrhoe Autonoe Enceladus Iapetus Umbriel Algieba Despina Erinome Algenib Rasalgethi Laomedeia Achernar Alnilam Schedar Gacrux Pulcherrima Achird Zubenelgenubi Vindemiatrix Sadachbia Sadaltager'.split(' ');
export const defaults = {keepHistory:true,cache:true,mode:'one',voice2:'Kore',voice:'Charon',model:models[0],style:'Natural',custom:'',size:19,speed:1,auto:false,precise:true,font:"serif",theme:"lagoon",highlight:"word",follow:true};
export const rate = 24000;
export const normalize = text => text.replace(/\s+/gu,' ').trim();
export function filename(name){
  let s=Array.from(name.normalize('NFC').replace(/[<>:"/\\|?*\u0000-\u001f\u202a-\u202e\u2066-\u2069]/gu,' ').replace(/\s+/g,' ').trim().replace(/\.wav$/i,'')).slice(0,110).join('');
  while(new TextEncoder().encode(s).length>225)s=Array.from(s).slice(0,-1).join('');
  s=s.replace(/^[. ]+|[. ]+$/g,'')||'Lilt recording';
  return /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(s)?'_'+s:s;
}
// Keep original offsets even across line breaks and mixed scripts.
export function split(text){
  const tokens=Array.from(text.matchAll(/\S+/gu),m=>({word:m[0],at:m.index}));
  const list=[];
  for(let i=0;i<tokens.length;){
    const start=tokens[i].at, max=i===0?265:510;
    let j=i+1, cut=0;
    while(j<tokens.length){
      const t=tokens[j], last=tokens[j-1], end=last.at+last.word.length;
      if(/[.!?।。]["'’”)]?$/u.test(last.word)||text.slice(end,t.at).includes('\n'))cut=j;
      if(t.at+t.word.length-start>max)break;
      j++;
    }
    if(j<tokens.length&&cut>i&&tokens[cut].at-start>=max*0.32)j=cut;
    const words=tokens.slice(i,j);
    const last=words.at(-1);
    list.push({words,text:text.slice(start,last.at+last.word.length),start,index:i});
    i=j;
  }
  return list;
}
export function payload(text,settings,turns){
  const style=settings.style==='Custom'?settings.custom.trim():styles[settings.style];
  if(!style)throw Error('Write a custom style or choose a preset.');
  const lines=turns?.length?turns:[{text,slot:0}];
  const mixed=lines.some(t=>t.slot!==lines[0].slot);
  const names=['Alex','Sam'],voices=[settings.voice,settings.voice2];
  let content,speech_config;
  if(mixed){
    if(!voices[1]||voices[0]===voices[1])throw Error('Choose two different voices.');
    speech_config={speakers:names.map((speaker,i)=>({speaker,voice:voices[i]}))};
    content=lines.map(t=>({type:'text',text:t.text,annotations:[
      {type:'speech_metadata',speaker:names[t.slot],style}]}));
  }else{
    speech_config=[{voice:voices[lines[0].slot]}];
    content=[{type:'text',text,annotations:[{type:'speech_metadata',style}]}];
  }
  return {model:settings.model,store:false,input:[{type:'user_input',content}],
    response_format:{type:'audio'},generation_config:{speech_config}};
}
export async function synthesize(text,settings,key,signal,turns){
  const body=JSON.stringify(payload(text,settings,turns));
  let res;
  try{
    res=await fetch('https://generativelanguage.googleapis.com/v1beta/interactions',{
      method:'POST',redirect:'error',credentials:'omit',headers:{'x-goog-api-key':key,'Content-Type':'application/json'},
      body,signal:AbortSignal.any([signal,AbortSignal.timeout(105000)])});
  }catch(e){
    if(signal.aborted)throw e;
    throw Error(e.name==='TimeoutError'?'Gemini took too long. Retry this part.':'Cannot reach Gemini. Check your connection and key.');
  }
  const data=await res.json().catch(()=>({}));
  if(!res.ok||data.error){
    const hint={400:'Check your key, model and text.',401:'Check your Gemini API key.',403:'Check API access and billing.',404:'Try the other TTS model.',429:'Quota or rate limit reached. Wait, then resume.'}[res.status];
    throw Error('Gemini '+res.status+' · '+(hint||'Try again later.')+' '+String(data.error?.message||'').replaceAll(key,'…').slice(0,170));
  }
  const parts=(data.steps||[]).filter(s=>s.type==='model_output').flatMap(s=>s.content||[]).filter(c=>c.type==='audio'&&c.data);
  if(!parts.length)throw Error('Gemini returned no audio. Try a shorter selection or another voice.');
  return join(parts.map(p=>decode(p.data,p.mime_type)));
}
function join(arr){
  if(arr.length===1)return arr[0];
  const result=new Uint8Array(arr.reduce((n,a)=>n+a.length,0));
  let offset=0;
  for(const a of arr){result.set(a,offset);offset+=a.length;}
  return result;
}
export function decode(data,mime=''){
  const str=atob(data),bytes=new Uint8Array(str.length);
  for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);
  return parseAudio(bytes,mime);
}
export function parseAudio(bytes,mime=''){
  const tag=i=>String.fromCharCode(...bytes.subarray(i,i+4));
  if(tag(0)!=='RIFF'||tag(8)!=='WAVE'){
    if(/audio\/(l16|pcm)/i.test(mime)&&bytes.length&&bytes.length%2===0)return bytes;
    throw Error('Expected a WAV file from Gemini.');
  }
  const view=new DataView(bytes.buffer);
  let ok=false;
  for(let i=12;i+8<=bytes.length;){
    const type=tag(i),n=view.getUint32(i+4,true);i+=8;
    if(i+n>bytes.length)break;
    if(type==='fmt '&&n>=16)ok=view.getUint16(i,true)===1&&view.getUint16(i+2,true)===1&&view.getUint32(i+4,true)===rate&&view.getUint16(i+14,true)===16;
    if(type==='data'&&ok&&n>0&&n%2===0)return bytes.slice(i,i+n);
    i+=n+(n%2);
  }
  throw Error('Incomplete WAV or unsupported sample format. Retry this part.');
}
export function wav(chunks){
  const n=chunks.reduce((s,b)=>s+b.byteLength,0);
  if(!n||n>0xffffffff-36)throw Error('Choose a shorter passage for WAV export.');
  const h=new DataView(new ArrayBuffer(44));
  function tag(i,t){for(const c of t)h.setUint8(i++,c.charCodeAt(0));}
  tag(0,'RIFF');h.setUint32(4,36+n,true);tag(8,'WAVEfmt ');h.setUint32(16,16,true);
  h.setUint16(20,1,true);h.setUint16(22,1,true);h.setUint32(24,rate,true);h.setUint32(28,rate*2,true);
  h.setUint16(32,2,true);h.setUint16(34,16,true);tag(36,'data');h.setUint32(40,n,true);
  return new Blob([h,...chunks],{type:'audio/wav'});
}
// Match weighted text to 10 ms energy frames, discounting silence.
export function align(pcm,words){
  const samples=new Int16Array(pcm.buffer,pcm.byteOffset,pcm.byteLength/2);
  const bins=[], wave=[];
  let peak=1;
  for(let i=0;i<samples.length;i+=240){
    let sum=0;
    for(let j=i;j<Math.min(i+240,samples.length);j++)sum+=Math.abs(samples[j]);
    const energy=sum/240;
    peak=Math.max(peak,energy); bins.push(energy);
  }
  let total=0;
  for(let i=0;i<bins.length;i++){
    const a=bins[i]/peak;
    total+=a<0.022?0.016:Math.min(1,0.65+2*a);
    bins[i]=total;
    if(i%5===0)wave.push(Math.sqrt(a));
  }
  const weights=words.map(({word})=>1.6+Math.min(12,Array.from(word.replace(/[^\p{L}\p{N}]/gu,'')).length)**0.8);
  const all=weights.reduce((a,b)=>a+b,0);
  let t=0,k=0;
  const times=weights.map(w=>{
    while(k+1<bins.length&&bins[k]<total*t/all)k++;
    t+=w;return k/100;
  });
  return {times,wave,duration:samples.length/rate};
}
// Align Gemini's transcript to the displayed text, including repeated words.
// Only matched words become anchors. Interpolate unmatched runs locally.
export function reconcile(section,annotations){
  const clean=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,'');
  const a=section.words.map(w=>clean(w.word));
  const b=annotations.filter(x=>x.type==='word_info'&&x.text)
    .map(x=>({w:clean(x.text),t:parseFloat(x.start_offset)})).filter(x=>x.w&&x.t>=0&&x.t<section.duration);
  if(!b.length||b.length>2000)return null;
  const grid=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
  for(let i=a.length-1;i>=0;i--)
    for(let j=b.length-1;j>=0;j--)grid[i][j]=a[i]===b[j].w?grid[i+1][j+1]+1:Math.max(grid[i+1][j],grid[i][j+1]);
  const marks=[];
  for(let i=0,j=0;i<a.length&&j<b.length;){
    if(a[i]===b[j].w){
      if(!marks.length||b[j].t>marks.at(-1)[1])marks.push([i,b[j].t]);
      i++;j++;
    }else if(grid[i+1][j]>grid[i][j+1])i++;else j++;
  }
  if(marks.length<a.length*0.35)return null;
  if(marks[0][0]!==0)marks.unshift([0,0]);
  marks.push([a.length,section.duration]);
  const times=[];
  for(let p=1;p<marks.length;p++){
    const [lo,t]=marks[p-1],[hi,end]=marks[p];
    for(let i=lo;i<hi;i++)times.push(t+(end-t)*(i-lo)/(hi-lo));
  }
  return times;
}
export async function timestamp(section,key,signal){
  const file=wav([section.pcm]);
  const data=await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;
    reader.readAsDataURL(file);
  });
  const res=await fetch('https://generativelanguage.googleapis.com/v1beta/interactions',{
    method:'POST',redirect:'error',credentials:'omit',headers:{'x-goog-api-key':key,'Content-Type':'application/json'},
    body:JSON.stringify({model:'gemini-transcribe-1',store:false,input:[{type:'audio',mime_type:'audio/wav',data}],
      generation_config:{transcription_config:{mode:{type:'verbatim',timestamp_granularities:['word']}}}}),
    signal:AbortSignal.any([signal,AbortSignal.timeout(45000)])});
  if(!res.ok)throw Error('Transcription failed ('+res.status+')');
  const json=await res.json();
  return reconcile(section,(json.steps||[]).flatMap(s=>s.content||[]).flatMap(c=>c.annotations||[]));
}
export function captions(sections){
  const stamp=t=>new Date(Math.round(t*1000)).toISOString().slice(11,23).replace('.',',');
  let offset=0,out='',id=0;
  for(const s of sections){
    for(let i=0;i<s.words.length;){
      let end=i+1;
      while(end<s.words.length&&end-i<9&&s.times[end]-s.times[i]<4&&!/[.!?।]$/.test(s.words[end-1].word))end++;
      const text=s.words.slice(i,end).map(w=>w.word).join(' ');
      out+=++id+'\n'+stamp(offset+s.times[i])+' --> '+stamp(offset+(s.times[end]??s.duration))+'\n'+text+'\n\n';
      i=end;
    }
    offset+=s.duration;
  }
  return new Blob([out],{type:'application/x-subrip'});
}
