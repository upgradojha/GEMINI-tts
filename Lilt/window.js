// Injected only after an explicit action. A closed shadow root isolates the
// native top-layer dialog from site styles. No page scripts receive the port.
export function overlay(action,token){
  const id='__liltReaderHost14';
  const old=globalThis[id];
  if(action==='toggle'){
    if(!old?.host.isConnected)return false;
    if(old.url!==location.href){old.remove();return false;}
    old.toggle();
    return true;
  }
  old?.remove();
  const host=document.createElement('div');
  host.style.setProperty('display','contents','important');
  const root=host.attachShadow({mode:'closed'});
  const box=document.createElement('dialog');
  box.setAttribute('aria-label','Lilt reader');
  box.style.cssText='position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;border:0;margin:0;padding:0;overflow:hidden;color-scheme:light;background:#f7f6ff';
  const frame=document.createElement('iframe');
  frame.title='Lilt reader';
  frame.allow='autoplay';
  frame.style.cssText='display:block;border:none;width:100%;height:100%';
  const url=chrome.runtime.getURL('reader.html');
  const channel=new MessageChannel();
  const port=channel.port1;
  let ready=false,connected=false,previous=document.activeElement;
  const show=()=>{
    previous=document.activeElement;
    box.showModal();frame.focus();
    if(ready)port.postMessage('shown');
  };
  const hide=()=>{
    if(!box.open)return;
    port.postMessage('pause');
    box.close();
    if(previous?.isConnected)previous.focus({preventScroll:true});
  };
  const remove=()=>{
    hide();clearTimeout(timer);window.removeEventListener('message',listen);host.remove();port.close();delete globalThis[id];
  };
  box.addEventListener('cancel',e=>{e.preventDefault();hide();});
  port.onmessage=e=>{
    if(e.data==='close')hide();
    if(e.data==='ready'){
      ready=true;clearTimeout(timer);
      if(box.open)frame.focus();else port.postMessage('pause');
    }
  };
  const origin=url.slice(0,url.lastIndexOf('/'));
  function listen(e){
    if(e.data==='lilt:connect'&&e.source===frame.contentWindow&&e.origin===origin)connect();
  }
  function connect(){
    if(connected||!frame.contentWindow)return;
    connected=true;
    window.removeEventListener('message',listen);
    frame.contentWindow.postMessage({lilt:token},origin,[channel.port2]);
  }
  window.addEventListener('message',listen);
  frame.onload=connect;
  frame.src=url;
  const timer=setTimeout(()=>{
    if(ready)return;
    const dismiss=document.createElement('button');
    dismiss.textContent='Lilt could not open here. Close and try the side panel.';
    dismiss.style.cssText='display:block;padding:18px;margin:20vh auto;cursor:pointer';
    dismiss.onclick=remove;
    box.replaceChildren(dismiss);
    dismiss.focus();
  },10000);
  box.append(frame);root.append(box);document.documentElement.append(host);
  globalThis[id]={host,url:location.href,toggle:()=>box.open?hide():show(),remove};
  show();
  return true;
}

// A page cannot initialize an embedded reader by framing the public HTML.
// The worker issued a single-use random capability to the isolated script.
export async function connectOverlay(){
  if(!window.parent||window===window.parent)return null;
  return new Promise(resolve=>{
    async function receive(e){
      const token=e.data?.lilt,port=e.ports?.[0];
      if(!port||typeof token!=='string'||!/^[a-f0-9-]{36}$/.test(token))return;
      const id='overlay:'+token;
      const page=(await chrome.storage.session.get(id))[id];
      if(!page||page.id!==token)return;
      window.removeEventListener('message',receive);
      await chrome.storage.session.remove(id);
      resolve({page,port});
    }
    window.addEventListener('message',receive);
    window.parent.postMessage('lilt:connect','*');
  });
}

export function bindWindow(host,button,icon,modal,pause,shown){
  if(!host){button.hidden=true;return;}
  button.hidden=false;
  button.title='Return to page (Esc)';
  button.setAttribute('aria-label',button.title);
  button.replaceChildren(icon('close'));
  button.onclick=()=>{pause();host.port.postMessage('close');};
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||e.defaultPrevented||e.repeat||e.isComposing)return;
    e.preventDefault();
    if(modal.open)modal.close();else button.click();
  });
  host.port.onmessage=e=>{
    if(e.data==='pause')pause();
    if(e.data==='shown')shown();
  };
}
