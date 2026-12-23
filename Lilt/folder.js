import {db} from './storage.js';
document.querySelector('#choose').onclick=async()=>{
  const result=document.querySelector('#result');
  try{
    const folder=await window.showDirectoryPicker({id:'lilt',startIn:'desktop',mode:'readwrite'});
    await db('folder',folder);
    const {prefs}=await chrome.storage.local.get('prefs');
    await chrome.storage.local.set({prefs:{...prefs,auto:true}});
    await chrome.storage.session.set({folderUpdated:Date.now()});
    result.textContent='Auto-save is on for '+folder.name+'. You can close this tab.';
  }catch(e){if(e.name!=='AbortError')result.textContent='Could not access the folder. Use Save WAV as… in the reader.';}
};
