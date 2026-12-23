import {newEntry,saveClip,storeMark,wordAt,restoreAudio,entries,forgetEntry,displayHistory,earlierAudio,closeEarlier} from './history.js';
import {createPicker} from './picker.js';
import {readingPlan,canAdvance} from './conversation.js';
import {bindWindow,connectOverlay} from './window.js';
import {icon} from './icons.js';
import {defaults,voices,styles,filename,synthesize,align,wav,timestamp,captions} from './speech.js';
import {db,writeUnique,clearAudio} from './storage.js';
import {identify,findAudio,rememberAudio,finishRecording,category} from './cache.js';
import {extract} from './capture.js';
const $=id=>document.getElementById(id);
const local=chrome.storage.local,session=chrome.storage.session;
const host=await connectOverlay();
const readerWindow=host?{id:host.page.windowId,incognito:host.page.incognito}:await chrome.windows.getCurrent();
const windowId=readerWindow.id;
const pageId=host?'overlay:'+host.page.id:'page'+windowId;
const cached=await session.get([pageId,'key','shared']);
const stored=await local.get(['key','prefs']);
let cfg={...defaults,...stored.prefs},key=cached.key||stored.key||'',remember=!!stored.key;
let folder=await db('folder'),shared=cached.shared;
let page,source=0,title='',text='',parts=[],nodes=[],sentences=[],active=-1,lit=[];
let picker=null,picking=false,queueRows=[],choice={count:0},readerY=0,previewY=0;
let allowed=0,syncFailed=false;
let running=null,want=false,index=0,offset=0,loaded=-1,url,problem='',phase='',done=false,saved=false,pausedScroll=0;
const audio=new Audio(), modal=$('modal');
const available=()=>parts.filter(p=>p.pcm);
const total=()=>available().reduce((s,p)=>s+p.duration,0);
const complete=()=>parts.length>0&&parts.every(p=>p.pcm);
const prefs=()=>local.set({prefs:cfg});
const time=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const notify=(msg='')=>{$('message').textContent=msg;$('notice').hidden=!msg;};
let currentEntry=null,lastMark='',skipHistory=false,historyPanel=null;
function checkpoint(force=false){
  if(!currentEntry||!cfg.keepHistory||skipHistory)return;
  const p=parts[index];
  if(!p?.pcm||loaded!==index)return;
  const seconds=audio.currentTime;
  const word=wordAt(p,seconds);
  const mark=word+':'+done;
  if(lastMark===mark&&!force)return;
  lastMark=mark;
  storeMark(currentEntry.id,{part:index,word,seconds,finished:done});
}
function finishSession(){
  checkpoint(true);
  currentEntry=null;lastMark='';skipHistory=false;
}
window.addEventListener('pagehide',()=>checkpoint(true));
document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpoint(true);});
async function registerClip(i,ref,section,signal){
  if(!cfg.keepHistory||skipHistory||readerWindow.incognito)return;
  try{
    const item=currentEntry||await newEntry(title,page.site||'',text,queueRows,cfg,nodes.length);
    signal.throwIfAborted();
    if(skipHistory)return;
    if(page.topic)item.topic=page.topic;
    await saveClip(item,i,ref,section);
    if(!signal.aborted&&!skipHistory)currentEntry=item;
  }catch{
    if(!signal.aborted)notify('History could not be saved. Download the recording to keep it.');
  }
}
function endHistory(){
  historyPanel?.abort();historyPanel=null;
  closeEarlier();
}
async function showHistory(){
  checkpoint(true);want=false;audio.pause();update();
  endHistory();
  historyPanel=new AbortController();
  const signal=historyPanel.signal;
  $('historyList').replaceChildren();
  $('earlier').hidden=true;$('earlier').open=false;
  $('historyEmpty').hidden=true;$('findHistory').hidden=true;
  $('historyStatus').textContent='Loading…';
  dialog('historyPane','History','',()=>false);
  try{
    const list=await entries();
    if(signal.aborted)return;
    $('historyStatus').textContent=cfg.keepHistory?'':'Saving listening history is off.';
    displayHistory(list,async item=>{
      if(signal.aborted||$('historyPane').inert)return;
      closeEarlier();
      $('historyStatus').textContent='Opening saved audio…';
      $('historyPane').inert=true;
      try{
        const loaded=await restoreAudio(item,folder,signal);
        signal.throwIfAborted();
        const start=()=>{
          // Restore this reading's original voices, leaving display preferences alone.
          Object.assign(cfg,item.sound);
          showPage({title:item.title,site:item.site,topic:item.topic,historyRows:loaded.rows,
            sources:[{label:'History',text:item.text}]});
          loaded.ready.forEach((clip,i)=>Object.assign(parts[i],clip));
          currentEntry=item;
          allowed=loaded.allowed;saved=true;want=true;
          cue(loaded.index,loaded.offset);
          const target=nodes[loaded.word];
          if(target)target.scrollIntoView?.({block:'center',behavior:'instant'});
          checkpoint(true);
        };
        endHistory();
        modal.close();
        replace(start);
      }catch(e){if(!signal.aborted)$('historyStatus').textContent=e.message;}
      finally{$('historyPane').inert=false;}
    },async item=>{
      if(currentEntry?.id===item.id){skipHistory=true;currentEntry=null;}
      await forgetEntry(item.id);
    });
    const used=new Set(list.flatMap(item=>item.clips.map(clip=>clip?.key)));
    await earlierAudio(used,signal);
  }catch(e){
    if(!signal.aborted)$('historyStatus').textContent='Could not load local history. Try reopening Lilt.';
  }
}
$('history').onclick=showHistory;
$('history').hidden=!!readerWindow.incognito;
modal.onclose=()=>{
  if(!modal.open){endHistory();document.documentElement.dataset.theme=cfg.theme;paint();$('key').value='';}
};

let hiddenReader=false;
bindWindow(host,$('fullscreen'),icon,modal,()=>{
  hiddenReader=true;
  checkpoint(true);want=false;audio.pause();$('earlierPlayer').pause?.();
  if(modal.open)modal.close();
  update();
},()=>{hiddenReader=false;requestAnimationFrame(()=>{paint();update();});});
function options(id,items){$(id).replaceChildren(...items.map(x=>new Option(x,x)));}
options('speaker',voices);options('speaker2',voices);options('preset',Object.keys(styles));
options('rate',[.5,.75,.9,1,1.1,1.25,1.5,1.75,2]);options('size',[15,17,19,21,24,28,32]);
function appearance(){
  const root=document.documentElement;
  root.dataset.theme=cfg.theme;root.style.setProperty('--size',cfg.size+'px');
  root.style.setProperty('--reading',cfg.font==='serif'?'Georgia, "Times New Roman", serif':'"Segoe UI", Arial, sans-serif');
  $('voice').querySelector('span').textContent=cfg.mode==='one'?'1 speaker':'2 speakers';
  $('voice').title=cfg.mode==='one'?cfg.voice:cfg.voice+' and '+cfg.voice2;
  $('style').querySelector('span').textContent=cfg.style;
  $('sync').classList.toggle('active',cfg.precise);
  $('sync').title='Precise sync '+(cfg.precise?'on':'off')+' · Settings';
  $('speed').textContent=cfg.speed+'×';audio.playbackRate=cfg.speed;
  paint();
}
function switchView(browse){
  if(picking!==browse){
    if(browse)readerY=$('scroll').scrollTop;
    else previewY=$('scroll').scrollTop;
  }
  picking=browse;
  if(picking){checkpoint(true);want=false;audio.pause();}
  $('app').classList.toggle('picking',picking);
  $('picker').hidden=!picking;
  $('article').hidden=picking||!text;$('empty').hidden=picking||!!text;
  $('edit').hidden=picking;$('edit').disabled=!text;
  $('type').hidden=false;
  $('sourceLabel').hidden=picking||page.sources.length<2;
  $('browse').hidden=!picker||(picking&&!text);
  $('browse').textContent=picking?'Back to reader':'Messages';
  $('scroll').scrollTop=picking?previewY:readerY;
  update();
}
$('browse').onclick=()=>switchView(!picking);
function startRows(rows){
  if(!rows?.length)return;
  const same=queueRows.length===rows.length&&queueRows.every((row,i)=>row.id===rows[i].id);
  const play=()=>{
    if(!same){
      queueRows=rows;
      text=rows.map(p=>p.text).join('\n\n');
      title=page.title||text.slice(0,65);$('title').textContent=title;
      readerY=0;reset();
    }
    switchView(false);
    if(!want)toggle();
  };
  if(same)play();else replace(play);
}
function showPage(next,n=0){
  page=next||{sources:[],title:'',site:''};source=n;
  if(!page.topic&&page.messages?.some(m=>/leet[\s-]*code/i.test(m.text)))page.topic='LeetCode';
  picker=null;queueRows=page.historyRows||[];previewY=readerY=0;picking=false;
  $('messageList').replaceChildren();
  options('source',page.sources.map(s=>s.label));$('source').selectedIndex=n;
  const item=page.sources[n];
  text=item?.text.trim()||'';title=page.title||text.slice(0,65);
  $('title').textContent=title;
  if(page.messages?.length){
    $('chatSite').textContent=page.site||'Conversation';
    $('chatTitle').textContent=title||'Choose messages';
    picker=createPicker(page.messages,stats=>{choice=stats;if(picking)update();},startRows);
  }
  reset();switchView(Boolean(picker&&!text));
  if(page.limited)notify('Only part of this long page could be loaded. Select a shorter passage to capture it separately.');
  else if(!text&&!picker&&next)notify('No readable text found. Click Lilt on the original tab or paste your text.');
}
function reset(){
  finishSession();
  running?.abort();running=null;want=false;problem='';phase='';done=false;saved=false;
  unload();index=offset=allowed=0;syncFailed=false;readerY=0;
  const plan=readingPlan(text,queueRows,cfg.mode);
  parts=plan.parts;nodes=[];sentences=[];lit=[];active=-1;
  const frag=document.createDocumentFragment();
  let prev=0,sentence=[];
  for(const p of parts)for(const w of p.words){
    const space=text.slice(prev,w.at);
    if(space.includes('\n'))sentence=[];
    const node=document.createElement('span');node.textContent=w.word;
    node.dataset.i=nodes.length;
    sentence.push(node);sentences.push(sentence);nodes.push(node);
    frag.append(space);
    const tag=plan.labels.get(w.at);
    if(tag){
      const badge=document.createElement('div');badge.className='speakerTag';badge.dataset.slot=tag.slot;
      const voice=tag.slot?cfg.voice2:cfg.voice;
      badge.textContent=tag.role?(tag.role==='user'?'You':'Assistant')+' · '+voice:voice;
      frag.append(badge);
    }
    frag.append(node);
    if(/[.!?।。]["'”)]?$/.test(w.word)||sentence.length>=32)sentence=[];
    prev=w.at+w.word.length;
  }
  $('transcript').replaceChildren(frag);
  $('byline').textContent=[page.site,nodes.length.toLocaleString()+' words',Math.max(1,Math.round(nodes.length/155))+' min'].filter(Boolean).join('  ·  ');
  if(!picking)$('scroll').scrollTop=0;pausedScroll=0;notify();appearance();update();
}
function unload(){
  audio.pause();audio.removeAttribute('src');audio.load();loaded=-1;
  if(url)URL.revokeObjectURL(url);url=null;
}
function focusWord(i){
  if(i===active)return;
  nodes[active]?.classList.remove('current');active=i;
  if(lit!==sentences[i]){
    for(const el of lit)el.classList.remove('lit');
    lit=cfg.highlight==='line'?sentences[i]||[]:[];
    for(const el of lit)el.classList.add('lit');
  }
  const node=nodes[i];if(!node)return;
  if(cfg.highlight==='word')node.classList.add('current');
  if(!picking&&cfg.follow&&Date.now()>pausedScroll){
    const box=$('scroll').getBoundingClientRect(),y=node.getBoundingClientRect().top;
    if(y<box.top+8||y>box.bottom-56)$('scroll').scrollBy({top:y-box.top-box.height*.35,behavior:'smooth'});
  }
}
let lastWave,levels=[];
function paint(){
  const canvas=$('wave'),w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const ratio=devicePixelRatio||1;
  canvas.width=w*ratio;canvas.height=h*ratio;
  const ctx=canvas.getContext('2d');ctx.scale(ratio,ratio);
  const style=getComputedStyle(document.documentElement);
  const count=Math.floor(w/4);
  const waveEnd=available().at(-1);
  if(waveEnd!==lastWave||count!==levels.length){
    lastWave=waveEnd;levels=[];
    const samples=available().flatMap(p=>p.wave);
    for(let i=0;i<count;i++){
    let vol=0;
    if(samples.length){
      const j=Math.floor(i*samples.length/count),end=Math.max(j+1,Math.ceil((i+1)*samples.length/count));
      for(let k=j;k<end;k++)vol=Math.max(vol,samples[k]);
    }else vol=.09+.38*Math.sin(i*.41)**2+.31*Math.sin(i*2.107)**2;
      levels.push(vol);
    }
  }
  for(let i=0;i<count;i++){
    const bar=3+(h-4)*levels[i];
    ctx.fillStyle=style.getPropertyValue(i/count<$('seek').value/1000?'--accent':'--bar');
    ctx.beginPath();ctx.roundRect(i*4+1,(h-bar)/2,2.5,bar,1.25);ctx.fill();
  }
}
new ResizeObserver(paint).observe($('timeline'));
// Reflow without reloading the audio element or initiating another paid request.
let resizeFrame;
new ResizeObserver(()=>{
  cancelAnimationFrame(resizeFrame);
  resizeFrame=requestAnimationFrame(()=>{
    const target=nodes[active];
    if(picking||!target||!cfg.follow||Date.now()<pausedScroll)return;
    const box=$('scroll').getBoundingClientRect();
    const word=target.getBoundingClientRect();
    if(word.top<box.top||word.bottom>box.bottom){
      $('scroll').scrollBy({top:word.top-box.top-box.height*.35,behavior:'instant'});
    }
  });
}).observe($('scroll'));
function tick(){
  const p=parts[index],full=total();
  const t=loaded===index?audio.currentTime:offset;
  if(p?.times){
    focusWord(wordAt(p,t));
  }
  const pos=done?full:parts.slice(0,index).reduce((s,x)=>s+(x.duration||0),0)+t;
  $('elapsed').textContent=time(pos);
  $('duration').textContent=full?time(full):'~'+time(nodes.length/155*60);
  $('seek').value=full?Math.min(1000,1000*pos/full):0;
  paint();
}
function update(){
  if(picking){
    const label=choice.count?'Read selected ('+choice.count+')':'Select a message';
    $('play').replaceChildren(icon('play'),label);
    $('play').disabled=!choice.count;$('play').title=label;
    return;
  }
  const has=!!available().length,ready=complete();
  const label=want?'Pause':done?'Replay':has&&audio.currentTime>0?'Resume':has?'Play':'Read aloud';
  $('play').replaceChildren(icon(want?'pause':'play'),label);
  $('play').disabled=!text;$('play').title=label;
  $('save').disabled=!has||!!running;
  $('seek').disabled=$('back').disabled=$('forward').disabled=!has;
  const percent=Math.floor(available().reduce((n,p)=>n+p.words.length,0)*100/Math.max(1,nodes.length));
  const cacheLabel=has&&available().every(p=>p.fromCache)?'Cached · ':'';
  const status=ready?cacheLabel+(parts.every(p=>p.synced)?'Word sync':parts.some(p=>p.synced)?'Mixed timing':'Estimated timing'):
    has?cacheLabel+percent+'% ready':!key?'Add Gemini key':text?'Generate first part':'';
  $('state').textContent=running?phase+' · Stop':problem?'Retry part':status;
  $('state').title=running?'Stop this request':ready?'Reading settings':'The next fifth loads at 80% playback of the current part.';
  tick();
}
function cue(i,t=0){
  index=i;offset=t;done=false;
  const p=parts[i];
  if(!p?.pcm){unload();update();return;}
  if(loaded!==i){
    unload();loaded=i;url=URL.createObjectURL(wav([p.pcm]));audio.src=url;audio.playbackRate=cfg.speed;
  }
  audio.currentTime=t;
  checkpoint(true);
  if(want)playAudio();
  update();
}
function playAudio(){
  audio.playbackRate=cfg.speed;
  audio.play().catch(e=>{if(e.name!=='AbortError'){want=false;notify('Press Play to continue. '+e.message);update();}});
}
function progress(finished=false){
  if(!want||picking||problem||loaded!==index||(!finished&&(audio.paused||audio.seeking)))return;
  const t=finished?parts[index].duration:audio.currentTime;
  if(canAdvance(parts,index,t,allowed)){allowed++;generate();}
}
audio.onended=()=>{
  if(loaded!==index||!audio.ended||!parts[index])return;
  progress(true);
  if(index+1<parts.length){
    if(problem&&!parts[index+1].pcm)want=false;
    cue(index+1);
    if(want&&!parts[index].pcm&&!running)generate();
  }else{want=false;done=true;checkpoint(true);update();}
};
function pulse(){if(!picking)tick();if(want)checkpoint();progress();}
audio.ontimeupdate=pulse;
let timer;
audio.onplaying=()=>{clearInterval(timer);timer=setInterval(pulse,65);};
audio.onpause=()=>{clearInterval(timer);checkpoint();};
function seek(t){
  if(picking||!total())return;
  t=Math.max(0,Math.min(t,total()-.01));pausedScroll=0;
  for(let i=0;i<parts.length;i++){
    if(t<parts[i].duration){cue(i,t);return;}
    t-=parts[i].duration;
  }
}
$('seek').oninput=e=>seek(total()*e.target.value/1000);
$('back').onclick=()=>seek(total()*$('seek').value/1000-10);
$('forward').onclick=()=>seek(total()*$('seek').value/1000+10);
$('scroll').onwheel=$('scroll').ontouchmove=()=>pausedScroll=Date.now()+4500;
$('transcript').onclick=e=>{
  if(window.getSelection().toString()||!e.target.hasAttribute('data-i'))return;
  const n=Number(e.target.dataset.i),i=parts.findLastIndex(p=>p.index<=n),p=parts[i];
  if(!p?.pcm){notify('This word is not ready yet. Start reading and tap it once generated.');return;}
  pausedScroll=0;want=true;cue(i,p.times[n-p.index]);if(!running&&!problem)generate();
};
function cancel(){
  checkpoint(true);running?.abort();running=null;want=false;audio.pause();update();
}
async function generate(manual=false){
  if(running||picking||!parts.some(p=>!p.pcm&&p.batch<=allowed))return;
  if(parts.some(p=>p.batch<=allowed&&p.text.length>3500)){want=false;notify('A long unbroken string was found. Edit out long links or encoded data first.');update();return;}
  const ctrl=running=new AbortController(),signal=ctrl.signal;
  const selected=parts,lastAllowed=allowed,config={...cfg},recordingTitle=title;
  const autoFolder=config.auto?folder:null;
  problem='';notify();
  const canContinue=()=>!hiddenReader&&!picking&&(manual||want);
  try{
    for(const [i,p] of selected.entries()){
      if(p.batch>lastAllowed||!canContinue())break;
      if(p.pcm)continue;
      const number=(p.batch+1)+'/'+p.batchCount;
      phase='Checking '+number;update();
      const ref=await identify(p,config,recordingTitle);
      signal.throwIfAborted();
      const result=await navigator.locks.request('lilt-'+ref.key,{signal},async()=>{
        const hit=config.cache?await findAudio(ref,folder,p.words.length):null;
        signal.throwIfAborted();
        if(!canContinue())return;
        if(!hit&&!p.pending&&!key){
          problem='A Gemini key is needed for the next uncached part.';
          notify(problem);
          // Cached audio can finish even if the next part needs credentials.
          if(!parts[index]?.pcm||audio.paused){
            want=false;audio.pause();
            if(!modal.open)settings();
          }
          return;
        }
        phase=(hit?'Cached ':'Voicing ')+number;update();
        const pcm=hit?.pcm||p.pending||await synthesize(p.text,config,key,signal,p.turns);
        signal.throwIfAborted();
        p.pending=pcm;
        const section={...p,ref,pcm,...align(pcm,p.words),fromCache:!!hit};
        if(hit?.times){section.times=hit.times;section.synced=true;}
        let stored=hit?.location==='browser';
        // Retain paid audio even when a transcription is interrupted.
        if(config.cache&&!stored){
          try{await rememberAudio(ref,section);stored=true;}catch{}
        }
        signal.throwIfAborted();
        if(stored||hit||autoFolder)await registerClip(i,ref,section,signal);
        signal.throwIfAborted();
        if(canContinue()&&!hit&&config.precise&&!syncFailed&&key){
          phase='Syncing '+number;update();
          try{
            const times=await timestamp(section,key,signal);
            signal.throwIfAborted();
            if(times){
              section.times=times;section.synced=true;
              if(config.cache)await rememberAudio(ref,section).catch(()=>{});
              if(stored||autoFolder)await registerClip(i,ref,section,signal);
            }else notify('Some words could not be matched. Using estimated timing for this part.');
          }catch(e){
            signal.throwIfAborted();syncFailed=true;
            notify('Word timestamps unavailable. Using local timing for the rest of this recording.');
          }
        }
        if(config.cache&&!stored&&hit?.location!=='folder'){
          notify('Chrome could not cache this part. Save the recording before closing.');
        }
        section.persisted=Boolean(stored||hit);
        return section;
      });
      signal.throwIfAborted();
      if(!result)break;
      Object.assign(p,result);delete p.pending;
      saved=available().every(x=>x.persisted);
      if(index===i&&loaded!==i)cue(i);else update();
    }
    if(complete()&&(autoFolder||config.cache)){
      phase='Combining audio';update();
      await finish(recordingTitle,autoFolder,config.cache);
    }
  }catch(e){
    if(signal.aborted)return;
    problem=e.message;
    if(!parts[index]?.pcm)want=false;
    notify(problem);
  }finally{if(ctrl===running){running=null;update();}}
}
async function finish(name,root,cache){
  const origin=parts;
  try{
    const {path,warning}=await finishRecording(origin,{title:name,site:page.site,text,cache,folder:root,topic:page.topic});
    if(origin!==parts)return;
    if(path||cache&&!warning)saved=true;
    if(path)for(const p of origin){p.fileSaved=true;p.persisted=true;}
    if(warning)notify(warning);
    else if(path)notify('WAV + SRT saved in '+root.name+' / '+path.group+' / '+path.dir);
  }catch(e){
    if(origin===parts)notify('Recording is ready. Could not finish saving. '+e.message+' Use Save to retry.');
  }
}
function toggle(){
  if(picking){startRows(picker.rows());return;}
  if(!text)return;
  if(!key&&problem?.startsWith('A Gemini key')&&!parts[index]?.pcm){settings();return;}
  if(want){checkpoint(true);want=false;audio.pause();}
  else{
    want=true;pausedScroll=0;
    if(done)cue(0);
    else if(parts[index]?.pcm){if(loaded!==index)cue(index);else playAudio();}
    if(!complete()&&!running)generate();
  }
  update();
}
$('play').onclick=toggle;
$('state').onclick=()=>{
  if(running)cancel();
  else if(!key&&!available().length)settings();
  else if(problem||!available().length)generate(true);
  else if(!complete())notify('Listening unlocks the next part at 80%. You can save the audio already generated.');
  else display();
};
document.addEventListener('keydown',e=>{
  if(modal.open||e.target.matches('button,select,input,textarea'))return;
  if(e.code==='Space'){e.preventDefault();toggle();}
  if(e.key==='ArrowLeft')$('back').click();
  if(e.key==='ArrowRight')$('forward').click();
});
let submit;
function dialog(id,label,button,action){
  if(id!=='historyPane'&&historyPanel)endHistory();
  $('apply').hidden=id==='historyPane';
  $('heading').textContent=label;$('apply').textContent=button;$('error').hidden=true;
  document.querySelectorAll('#form section').forEach(s=>{
    s.hidden=s.id!==id;s.querySelectorAll('input,textarea,select').forEach(el=>el.disabled=s.hidden);
  });
  submit=action;
  if(!modal.open)modal.showModal();modal.scrollTop=0;
}
$('form').onsubmit=async e=>{
  e.preventDefault();const action=submit;
  $('apply').disabled=true;
  try{if(await action()!==false&&action===submit)modal.close();}
  catch(e){$('error').textContent=e.message;$('error').hidden=false;}
  finally{$('apply').disabled=false;}
};
$('close').onclick=()=>{endHistory();modal.close();};
$('dismiss').onclick=()=>notify();
function replace(action){
  if(!running&&(!parts.some(p=>p.pending||p.pcm)||saved))return action();
  $('warning').textContent='This stops active requests and removes unsaved audio from the player. Saved files and cached parts stay available.';
  dialog('confirm','Replace recording?','Replace',action);
  return false;
}
function edit(fresh){
  $('newTitle').value=fresh?'':title;$('newText').value=fresh?'':text;
  dialog('editor',fresh?'Add text':'Edit reading','Use text',()=>{
    const t=$('newText').value.trim(),name=$('newTitle').value.trim()||t.split('\n')[0].slice(0,70);
    if(!t)throw Error('Enter some text to read.');
    if(t===text){$('chatTitle').textContent=$('title').textContent=title=page.title=name;return;}
    const original=!fresh&&page.messages?.length?{messages:page.messages,sourceTabId:page.sourceTabId,site:page.site}:{};
    return replace(()=>showPage({title:name,site:'My text',...original,sources:[{label:'My text',text:t}]}));
  });
  if(fresh)$('newText').focus();
}
$('paste').onclick=$('startText').onclick=()=>edit(true);
$('edit').onclick=()=>edit(false);
$('source').onchange=e=>{
  const i=e.target.selectedIndex;e.target.selectedIndex=source;
  if(i!==source)replace(()=>showPage(page,i));
};
$('refresh').onclick=async()=>{
  try{
    const tabId=page.sourceTabId??host?.page.sourceTabId??(await chrome.tabs.query({active:true,currentWindow:true}))[0]?.id;
    if(tabId==null)throw Error();
    const [{result}]=await chrome.scripting.executeScript({target:{tabId},func:extract});
    result.sourceTabId=tabId;
    if(!result.sources.length&&!result.messages?.length)throw Error();
    receive(result);
  }catch{notify('Click the Lilt toolbar icon on the tab you want to read, or add text manually.');}
};
function styleInfo(){
  const k=$('preset').value;
  $('customBox').hidden=k!=='Custom';$('description').hidden=k==='Custom';
  $('description').textContent=styles[k];
}
$('preset').onchange=styleInfo;
function voiceInfo(){
  const mode=$('voiceMode').value,dual=mode!=='one',roles=mode==='role';
  $('firstVoice').textContent=roles?'You':dual?'Speaker 1':'Voice';
  $('secondVoice').textContent=roles?'Assistant':'Speaker 2';
  $('modeHint').hidden=$('otherVoice').hidden=!dual;
  $('modeHint').textContent=roles?'Your messages and assistant replies keep separate voices. Plain text alternates by paragraph.':'Each selected paragraph switches voices, starting with Speaker 1.';
}
$('voiceMode').onchange=voiceInfo;
$('voice').onclick=$('style').onclick=()=>{
  $('voiceMode').value=cfg.mode;$('speaker2').value=cfg.voice2;voiceInfo();
  $('speaker').value=cfg.voice;$('preset').value=cfg.style;$('custom').value=cfg.custom;styleInfo();
  dialog('sound','Voice & style','Apply',()=>{
    const voice=$('speaker').value,style=$('preset').value,custom=$('custom').value.trim();
    if(style==='Custom'&&!custom)throw Error('Enter a direction for this voice.');
    const voice2=$('speaker2').value,mode=$('voiceMode').value;
    if(mode!=='one'&&voice===voice2)throw Error('Choose a different voice for each speaker.');
    if(voice===cfg.voice&&voice2===cfg.voice2&&mode===cfg.mode&&style===cfg.style&&custom===cfg.custom)return;
    return replace(()=>{Object.assign(cfg,{voice,voice2,mode,style,custom});prefs();reset();});
  });
};
const themeButtons=Array.from(document.querySelectorAll('[data-palette]'));
function previewTheme(value){
  $('theme').value=value;
  document.documentElement.dataset.theme=value;
  for(const button of themeButtons)button.setAttribute('aria-pressed',String(button.dataset.palette===value));
  paint();
}
for(const button of themeButtons)button.onclick=()=>previewTheme(button.dataset.palette);
$('theme').onchange=()=>previewTheme($('theme').value);
function display(){
  previewTheme(cfg.theme);
  for(const k of ['size','theme','font','highlight'])$(k).value=cfg[k];
  $('follow').checked=cfg.follow;
  dialog('display','Reading view','Done',()=>{
    for(const k of ['size','theme','font','highlight'])cfg[k]=$(k).value;
    cfg.size=Number(cfg.size);cfg.follow=$('follow').checked;prefs();appearance();focusWord(-1);tick();
  });
}
$('type').onclick=display;
$('speed').onclick=()=>{
  $('rate').value=cfg.speed;
  dialog('rates','Playback speed','Apply',()=>{cfg.speed=Number($('rate').value);prefs();appearance();});
};
let selectedFolder;
function folderLabel(){
  $('folder').textContent=selectedFolder?'Selected folder · '+selectedFolder.name:'Choose Desktop → Music, or use Save as for each recording.';
  $('auto').disabled=!selectedFolder;
}
$('pick').onclick=async()=>{
  try{
    if(host){$('folderTab').onclick();return;}
    selectedFolder=await window.showDirectoryPicker({id:'lilt',startIn:'desktop',mode:'readwrite'});
    $('auto').checked=true;folderLabel();
  }catch(e){if(e.name!=='AbortError'){
    $('error').hidden=false;$('error').textContent='Folder access unavailable here. Try the folder setup tab.';
    $('folderTab').hidden=false;
  }}
};
$('folderTab').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('folder.html')});
function settings(){
  selectedFolder=folder;
  if(host){
    $('pick').title='Set up your Music folder in a temporary tab';
    $('pick').setAttribute('aria-label',$('pick').title);
  }
  $('key').value=key;$('model').value=cfg.model;$('remember').checked=remember;
  $('clearAudio').textContent='Clear browser cache';$('clearNote').textContent='';
  for(const id of ['auto','precise','cache','keepHistory'])$(id).checked=cfg[id];
  $('disable').hidden=!shared;
  dialog('prefs','Settings','Save settings',()=>{
    const model=$('model').value,precise=$('precise').checked;
    const changed=model!==cfg.model;
    const apply=async()=>{
      const newKey=$('key').value.trim();remember=$('remember').checked;
      if(newKey&&remember){await local.set({key:newKey});await session.remove('key');}
      else{await local.remove('key');if(newKey)await session.set({key:newKey});else await session.remove('key');}
      key=newKey;
      if(selectedFolder!==folder){await db('folder',selectedFolder);folder=selectedFolder;}
      Object.assign(cfg,{model,precise,keepHistory:$('keepHistory').checked,cache:$('cache').checked,auto:$('auto').checked&&!!folder});
      await prefs();
      if(changed)reset();else{appearance();update();}
      notify(key?'Settings saved. '+(complete()?'Timing changes apply to new audio.':''):'Add a Gemini key before reading aloud.');
    };
    return changed?replace(apply):apply();
  });
  folderLabel();if(!key)$('key').focus();
}
$('settings').onclick=$('sync').onclick=settings;
$('clearAudio').onclick=async()=>{
  const b=$('clearAudio');
  if(running){$('clearNote').textContent='Stop generation before clearing.';return;}
  if(b.textContent!=='Confirm clear'){
    b.textContent='Confirm clear';
    $('clearNote').textContent='History and files in your chosen folder remain. Entries without a saved WAV will no longer play.';
    return;
  }
  b.disabled=true;
  try{
    await clearAudio();
    for(const p of parts)p.persisted=!!p.fileSaved;
    saved=complete()&&parts.every(p=>p.persisted);
    $('clearNote').textContent='Browser audio cache cleared. Current playback is still in memory.';
  }catch{$('clearNote').textContent='Chrome could not clear the cache.';}
  finally{b.disabled=false;b.textContent='Clear browser cache';}
};
function download(blob,name){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
async function exportFile(ext,name,automatic=false,ask=false){
  const stem=filename(name),file=stem+'.'+ext,origin=parts,recording=available();
  const data=ext==='wav'?(!ask&&folder&&complete()?null:wav(recording.map(p=>p.pcm))):captions(recording);
  const withSubs=ext==='wav'&&!ask&&complete();
  try{
    let message;
    if(!ask&&folder){
      const opts={mode:'readwrite'};
      if(await folder.queryPermission(opts)!=='granted'&&(automatic||await folder.requestPermission(opts)!=='granted'))
        throw Error('Folder access expired. Click Save to grant access again or choose Save WAV as…');
      if(withSubs)return finish(stem,folder,cfg.cache);
      const actual=await writeUnique(folder,stem,ext,data);
      message='Saved '+folder.name+' / '+actual;
    }else if(!host&&window.showSaveFilePicker){
      const handle=await window.showSaveFilePicker({id:'lilt',startIn:folder||'music',suggestedName:file,
        types:[{description:ext==='wav'?'WAV audio':'Subtitles',accept:ext==='wav'?{'audio/wav':['.wav']}:{'text/plain':['.srt']}}]});
      const writer=await handle.createWritable();await writer.write(data);await writer.close();
      message='Saved '+handle.name;
      if(withSubs){download(captions(recording),stem+'.srt');message+=' · Subtitles sent to Downloads';}
    }else{
      download(data,file);message='Sent to Downloads · '+file;
      if(withSubs)download(captions(recording),stem+'.srt');
    }
    if(parts===origin){if(ext==='wav'&&recording.length===available().length)saved=true;notify(message);}
  }catch(e){
    if(e.name!=='AbortError'){
      if(!automatic&&(!folder||ask)&&e.name==='SecurityError'){download(data,file);if(withSubs)download(captions(recording),stem+'.srt');notify('Folder unavailable. Sent to Downloads.');}
      else notify('Save failed. '+e.message);
    }
  }
}
$('save').onclick=()=>{
  if(!complete()){checkpoint(true);want=false;audio.pause();update();}
  $('share').hidden=$('sharing').hidden=!complete();
  $('name').value=filename(title)+(complete()?'':' - partial');
  $('destination').textContent=(folder?'Folder · '+folder.name+' / '+(page.topic||category(page.site,title,text)):'Choose a location when saving')+' · WAV · '+time(total())+' · '+(total()*.048).toFixed(1)+' MB';
  dialog('export',complete()?'Save recording':'Save available audio',complete()?'Save WAV + SRT':'Save partial WAV',()=>{const name=$('name').value;modal.close();return exportFile('wav',name);});
};
$('saveAs').onclick=()=>{modal.close();exportFile('wav',$('name').value,false,true);};
$('subs').onclick=()=>{modal.close();exportFile('srt',$('name').value);};
$('share').onclick=async()=>{
  try{
    $('share').disabled=true;
    let t=0;const words=[];
    for(const p of parts){
      p.words.forEach((w,i)=>words.push({key:w.word.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu,''),t:t+p.times[i]}));
      t+=p.duration;
    }
    await db('recording',{id:crypto.randomUUID(),pcm:new Blob(parts.map(p=>p.pcm)),words,expires:Date.now()+1800000});
    const res=await chrome.runtime.sendMessage({to:'worker',cmd:'enable',title});
    if(!res?.ok)throw Error(res?.error||'Could not register voice.');
    checkpoint(true);want=false;audio.pause();update();modal.close();
    notify('Voice enabled for 30 minutes. In Chrome Reading Mode, choose Lilt Gemini if listed. Only matching text will play.');
  }catch(e){await db('recording',null);$('error').hidden=false;$('error').textContent=e.message;}
  finally{$('share').disabled=false;}
};
$('disable').onclick=async()=>{
  await chrome.runtime.sendMessage({to:'worker',cmd:'disable'});$('disable').hidden=true;
};
function receive(p){
  if(!p||(p.id&&page?.id===p.id))return;
  if(p.title===page.title&&p.site===page.site&&JSON.stringify(p.sources)===JSON.stringify(page.sources)&&JSON.stringify(p.messages||[])===JSON.stringify(page.messages||[])){page.sourceTabId=p.sourceTabId;return;}
  replace(()=>showPage(p));
}
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='local'&&changes.key&&!modal.open){
    key=changes.key.newValue||'';remember=!!key;update();
  }
  if(area!=='session')return;
  if(changes.key&&!modal.open){
    if(changes.key.newValue){key=changes.key.newValue;remember=false;}
    else if(!remember)key='';
    update();
  }
  if(changes.folderUpdated){
    db('folder').then(f=>{
      if(!f)return;
      selectedFolder=folder=f;cfg.auto=true;prefs();$('auto').checked=true;folderLabel();
      $('error').hidden=$('folderTab').hidden=true;notify('Auto-save enabled in '+f.name);
    });
  }
  if(changes.shared)shared=changes.shared.newValue;
  if(!host&&changes[pageId])receive(changes[pageId].newValue);
});
showPage(host?.page||cached[pageId]);
if(host)host.port.postMessage('ready');
else receive((await session.get(pageId))[pageId]);
