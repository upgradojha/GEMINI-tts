import {db,putTogether} from './storage.js';
import {filename,payload,parseAudio,wav,rate,captions} from './speech.js';
const pad=n=>String(n).padStart(2,'0');
export async function identify(part,config,title){
  // Hash only what determines the speech. No key, page URL or reading preferences.
  const input=JSON.stringify(payload(part.text,config,part.turns));
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));
  const id=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
  const stem=filename(Array.from(filename(title)).slice(0,48).join(''));
  const piece=part.pieces>1?' - Clip '+pad(part.piece):'';
  const label='Part '+pad(part.batch+1)+' of '+pad(part.batchCount)+piece;
  return {key:'audio:'+id,name:stem+' - '+label+' - '+id.slice(0,16)+'.wav'};
}

export function category(site,title,text){
  const s=[site,title,text].join(' ');
  if(/leet[\s-]*code|\bleetcode\.com\b/i.test(s)||
    (/\bExample\s*1\s*:/i.test(text)&&/\bConstraints\s*:/i.test(text)&&/\b(?:Easy|Medium|Hard)\b/i.test(s)))return 'LeetCode';
  if(/\b(?:postgres(?:ql)?|mysql|sql|database|dbms)\b/i.test(s))return 'Databases';
  if(/\b(?:programming|github|python|javascript|typescript|java|linked lists?|algorithms?|data structures?|codeforces|coding|binary search|stack overflow)\b/i.test(s))return 'Programming';
  if(/\b(?:exam|exams|syllabus|study|lecture|unit [1-9]|revision|semester|notes|assignment)\b|परीक्षा/i.test(s))return 'Study';
  if(/chatgpt|claude\.ai|gemini\.google|copilot\.microsoft/i.test(site))return 'Chats';
  return !site||site==='My text'?'Other':'Articles';
}
async function digest(input){
  const hash=await crypto.subtle.digest('SHA-256',input);
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
async function getDirectory(root,path){
  return (await root.getDirectoryHandle(path.group)).getDirectoryHandle(path.dir);
}
async function readFile(root,path,ext){
  const dir=await getDirectory(root,path);
  return (await dir.getFileHandle(path.stem+'.'+ext)).getFile();
}
async function readSlice(blob,index,location,n){
  if(!blob||blob.size!==index.size||index.offset<44||index.length<2||index.offset+index.length>blob.size)return null;
  const pcm=new Uint8Array(await blob.slice(index.offset,index.offset+index.length).arrayBuffer());
  if(location==='folder'&&await digest(pcm)!==index.hash)return null;
  return hit(pcm,index,location,n);
}
function hit(pcm,index,location,n){
  const times=index.times;
  const valid=index.synced&&Array.isArray(times)&&times.length===n&&times.every((t,i)=>
    Number.isFinite(t)&&t>=0&&t<pcm.length/(2*rate)&&(!i||t>=times[i-1]));
  return {pcm,times:valid?times:null,location};
}
export async function findAudio(ref,folder,n){
  try{
    const item=await db(ref.key);
    if(item?.mix){
      const data=await readSlice((await db(item.mix))?.audio,item,'browser',n);
      if(data)return data;
    }else if(item?.audio instanceof Blob&&item.audio.size>44){
      return hit(parseAudio(new Uint8Array(await item.audio.arrayBuffer())),item,'browser',n);
    }
  }catch{/* Try the corresponding Music file. */}
  const index=await db('link:'+ref.key).catch(()=>null);
  if(!folder&&!index)return null;
  try{
    if(await folder.queryPermission({mode:'read'})!=='granted')throw Error('Permission expired');
    if(index){
      const data=await readSlice(await readFile(folder,index.path,'wav'),index,'folder',n);
      if(data)return data;
    }
  }catch{/* A moved file is a miss. */}
  // v1.3 compatibility. Never create or change legacy files.
  try{
    const dir=await folder.getDirectoryHandle('Lilt parts');
    const file=await (await dir.getFileHandle(ref.name)).getFile();
    if(file.size>44&&file.size<100000000)
      return {pcm:parseAudio(new Uint8Array(await file.arrayBuffer())),location:'folder'};
  }catch{}
  if(index)throw Error('Saved WAV unavailable. Reconnect your Music folder or restore the file. No API request was sent.');
  return null;
}
export async function rememberAudio(ref,part){
  const audio=new File([wav([part.pcm])],ref.name,{type:'audio/wav'});
  await db(ref.key,{audio,historyVersion:1,times:part.times,synced:Boolean(part.synced)});
}

async function unusedDirectory(parent,base){
  for(let i=0;i<10000;i++){
    const name=base+(i?' ('+(i+1)+')':'');
    try{await parent.getDirectoryHandle(name);}
    catch(e){
      if(e.name==='TypeMismatchError')continue;
      if(e.name!=='NotFoundError')throw e;
      return {name,handle:await parent.getDirectoryHandle(name,{create:true})};
    }
  }
  throw Error('Choose a different title.');
}
async function write(dir,name,blob){
  const handle=await dir.getFileHandle(name,{create:true});
  const stream=await handle.createWritable();
  try{await stream.write(blob);await stream.close();}
  catch(e){await stream.abort().catch(()=>{});throw e;}
  if((await handle.getFile()).size!==blob.size)throw Error('Incomplete file. Check free space.');
}
async function archive(root,group,stem,id,pair){
  if(await root.queryPermission({mode:'readwrite'})!=='granted')
    throw Error('Reconnect your Music folder in Settings.');
  const key='saved:'+id;
  const old=await db(key);
  if(old){
    try{
      const audio=await readFile(root,old,'wav'),subs=await readFile(root,old,'srt');
      if(audio.size===pair.audio.size&&subs.size===pair.subtitles.size&&
        audio.lastModified===old.modified&&subs.lastModified===old.subModified)return old;
    }catch{/* New destination or missing files. Preserve existing content. */}
  }
  const parent=await root.getDirectoryHandle(group,{create:true});
  const {handle,name}=await unusedDirectory(parent,stem+' - '+id.slice(0,8));
  const path={group,dir:name,stem};
  await write(handle,stem+'.wav',pair.audio);
  await write(handle,stem+'.srt',pair.subtitles);
  path.modified=(await readFile(root,path,'wav')).lastModified;
  path.subModified=(await readFile(root,path,'srt')).lastModified;
  return path;
}

// Only the final pair contains media. Both browser and disk indices can
// address an individual PCM range without copying another audio file.
export async function finishRecording(parts,{site,title,text,cache,folder,topic}){
  const group=topic==='LeetCode'?'LeetCode':category(site,title,text);
  const stem=filename(Array.from(filename(title)).slice(0,68).join(''));
  const hashes=[];
  for(const p of parts)hashes.push(await digest(p.pcm));
  const identity=[group,stem,parts.map((p,i)=>[p.ref.key,hashes[i],p.times])];
  const id=await digest(new TextEncoder().encode(JSON.stringify(identity)));
  const mix='mix:'+id;
  return navigator.locks.request('lilt-save',async()=>{
    const old=cache?await db(mix).catch(()=>null):null;
    const pair=old||{audio:wav(parts.map(p=>p.pcm)),subtitles:captions(parts)};
    let offset=44;
    const rows=parts.map((p,i)=>{
      const index={mix,offset,length:p.pcm.byteLength,hash:hashes[i],size:pair.audio.size,
        times:p.times,synced:!!p.synced,historyVersion:2};
      offset+=index.length;
      return [p.ref.key,index];
    });
    let warning='',path=null;
    if(cache)try{await putTogether(old?rows:[[mix,pair],...rows]);}
    catch{warning='Could not store the merged audio in Chrome. Check free space.';}
    if(folder){
      path=await archive(folder,group,stem,id,pair);
      await putTogether([['saved:'+id,path],...rows.map(([key,index])=>['link:'+key,{...index,path}])]);
    }
    return {path,warning};
  });
}
