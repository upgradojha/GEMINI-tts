import {overlay} from './window.js';
import {extract} from './capture.js';
import {db} from './storage.js';
chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
chrome.runtime.onInstalled.addListener(()=>{
  chrome.contextMenus.removeAll(()=>{
    chrome.contextMenus.create({id:'listen',title:'Read selection with Lilt',contexts:['selection']});
    chrome.contextMenus.create({id:'panel',title:'Read in side panel',contexts:['action']});
  });
  disable();
});
chrome.runtime.onStartup.addListener(()=>disable());
async function open(tab,selected,panel=false){
  const inject=(...args)=>chrome.scripting.executeScript({target:{tabId:tab.id},func:overlay,args});
  if(!panel&&!selected){
    try{if((await inject('toggle'))[0]?.result===true)return;}
    catch{
      // Protected pages cannot host scripts. Keep the reader inside Chrome.
      try{await chrome.sidePanel.open({windowId:tab.windowId});}catch{}
      return;
    }
  }
  const side=panel?chrome.sidePanel.open({windowId:tab.windowId}).then(()=>tab.windowId,()=>null):null;
  let result;
  try{[{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:extract});}catch{}
  result??={title:tab.title||'',site:'',sources:[]};
  if(selected&&!result.sources.some(s=>s.label==='Selection'))result.sources.unshift({label:'Selection',text:selected});
  const destination=await side;
  const data={...result,id:crypto.randomUUID(),sourceTabId:tab.id,windowId:tab.windowId,incognito:!!tab.incognito};
  const key=destination!=null?'page'+destination:'overlay:'+data.id;
  try{await chrome.storage.session.set({[key]:data});}
  catch{
    // Keep this capture within the session quota, without losing the newest messages.
    const first=data.sources[0];
    let budget=450000;
    const messages=[];
    for(const m of [...(data.messages||[])].reverse()){
      budget-=m.text.length+80;
      if(budget<0)break;
      messages.push(m);
    }
    await chrome.storage.session.set({[key]:{...data,messages:messages.reverse(),sources:first&&first.text.length<200000?[first]:[],limited:true}});
  }
  if(destination==null){
    try{await inject('mount',data.id);}
    catch{await chrome.storage.session.remove(key);return;}
    // Normally removed immediately by the reader handshake.
    setTimeout(()=>chrome.storage.session.remove(key),15000);
  }
}
chrome.action.onClicked.addListener(tab=>open(tab));
chrome.contextMenus.onClicked.addListener((info,tab)=>{if(info.menuItemId==='listen'||info.menuItemId==='panel')return open(tab,info.selectionText,info.menuItemId==='panel');});
chrome.windows.onRemoved.addListener(id=>chrome.storage.session.remove('page'+id));

// An optional local voice replays only a recording selected in Lilt.
// No speech-synthesis caller can submit arbitrary text to the Gemini API.
let playing,creating;
function send(data){return chrome.runtime.sendMessage({to:'player',...data}).catch(()=>{});}
function stop(){playing=null;send({cmd:'stop'});}
async function disable(){
  stop();
  chrome.ttsEngine.updateVoices([]);
  await chrome.alarms.clear('expire');
  await db('recording',null);
  await chrome.storage.session.remove('shared');
}
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='expire')disable();});
const events=['start','word','end','error','pause','resume'];
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(sender.id!==chrome.runtime.id)return;
  if(msg.to==='engine'&&msg.id===playing?.id&&playing){
    playing.emit(msg.event);
    if(['error','end'].includes(msg.event.type))playing=null;
  }
  if(!['enable','disable'].includes(msg.cmd)||msg.to!=='worker'||sender.url!==chrome.runtime.getURL('reader.html'))return;
  (async()=>{
    if(msg.cmd==='disable')return disable();
    const expires=Date.now()+1800000;
    chrome.ttsEngine.updateVoices(['en-US','en-IN','hi-IN'].map(lang=>({voiceName:'Lilt Gemini ('+lang+')',lang,remote:false,eventTypes:events})));
    await chrome.alarms.create('expire',{when:expires});
    await chrome.storage.session.set({shared:{expires,title:msg.title}});
  })().then(()=>reply({ok:true}),e=>reply({error:e.message}));
  return true;
});
async function prepare(){
  if((await chrome.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT']})).length)return;
  creating??=chrome.offscreen.createDocument({url:'player.html',reasons:['AUDIO_PLAYBACK'],justification:'Play the selected recording as a local Chrome speech voice.'}).finally(()=>creating=null);
  await creating;
}
chrome.ttsEngine.onSpeak.addListener((text,opt,emit)=>{
  const id=crypto.randomUUID();
  playing={id,emit};
  (async()=>{
    const {shared}=await chrome.storage.session.get('shared');
    if(!shared||shared.expires<Date.now())throw Error('Enable a recording in Lilt first.');
    await prepare();
    if(playing?.id!==id)return;
    const ok=await send({cmd:'speak',id,text,opt});
    if(!ok)throw Error('Could not start Lilt playback.');
  })().catch(e=>{if(playing?.id===id){emit({type:'error',errorMessage:e.message});playing=null;}});
});
chrome.ttsEngine.onStop.addListener(stop);
chrome.ttsEngine.onPause.addListener(()=>send({cmd:'pause'}));
chrome.ttsEngine.onResume.addListener(()=>send({cmd:'resume'}));
