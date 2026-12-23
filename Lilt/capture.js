// Runs only after the toolbar or context-menu gesture, in Chrome's isolated world.
export function extract(){
  const selected=window.getSelection()?.toString().trim()||'';
  const site=location.hostname.replace(/^www\./,'');
  const clean=node=>{
    if(!node||(!node.getClientRects().length&&getComputedStyle(node).display!=='contents'))return '';
    const skip='script,style,noscript,svg,canvas,button,form,select,textarea,nav,aside,footer,[role="navigation"],[role="toolbar"],[role="button"],[aria-hidden="true"],[hidden],[contenteditable="true"],.sr-only,.katex-html';
    const out=[];
    function visit(el){
      if(el.nodeType===3){
        const multiline=/^(pre|pre-wrap|pre-line|break-spaces)$/.test(getComputedStyle(el.parentElement||node).whiteSpace);
        out.push(el.nodeValue.replace(multiline?/[ \t]+/g:/\s+/g,' '));return;
      }
      if(el.nodeType!==1||el.matches(skip))return;
      const css=getComputedStyle(el);
      if(css.display==='none'||css.visibility==='hidden')return;
      const line=/^(P|H[1-6]|LI|BLOCKQUOTE|TR|PRE|DIV|BR|SECTION|ARTICLE|HR)$/.test(el.tagName);
      if(line)out.push('\n');
      if(el.tagName==='PRE')out.push(el.innerText);
      else for(const child of el.childNodes)visit(child);
      if(line)out.push('\n');
      if(/^(TD|TH)$/.test(el.tagName))out.push(' ');
    }
    visit(node);
    return out.join('').replace(/[ \t]*\n[ \t\n]*/g,'\n\n').replace(/[ \t]+/g,' ').trim();
  };
  const title=document.title.replace(/^(ChatGPT|Claude|Gemini)\s+[-–—|]\s+|\s+[-–—|]\s+(ChatGPT|Claude|Google Gemini|Gemini)$/i,'').trim()||site;
  const root=document.querySelector('main,[role="main"]')||document.body;
  // One site-specific selector pair at a time prevents duplicate nested messages.
  const candidates=[
    ['[data-message-author-role="user"]','[data-message-author-role="assistant"]'],
    ['user-query','model-response'],
    ['[data-testid="user-message"]','.font-claude-response'],
    ['[data-turn="user"]','[data-turn="assistant"]']
  ];
  const messages=[];
  for(const [user,answer] of candidates){
    const selector=user+','+answer;
    for(const node of root.querySelectorAll(selector)){
      if(node.parentElement?.closest(selector))continue;
      const text=clean(node);
      if(text)messages.push({role:node.matches(user)?'user':'assistant',text});
    }
    if(messages.length)break;
  }
  const sources=[];
  if(selected)sources.push({label:'Selection',text:selected});
  if(!messages.length){
    const article=[...root.querySelectorAll('article')].sort((a,b)=>b.innerText.length-a.innerText.length)[0];
    const page=clean(article&&article.innerText.length>root.innerText.length*0.45?article:root);
    if(page&&page!==selected)sources.push({label:'Article',text:page});
  }
  return {site,title,sources,messages};
}
