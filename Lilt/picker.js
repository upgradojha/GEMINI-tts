import {parseMessages,selectedRows} from './conversation.js';
import {icon} from './icons.js';
const $=id=>document.getElementById(id);
const element=(tag,cls,text)=>{
  const el=document.createElement(tag);
  el.className=cls;
  if(text!==undefined)el.textContent=text;
  return el;
};
function check(name){
  const box=element('input','mark');box.type='checkbox';box.setAttribute('aria-label',name);return box;
}
function button(name,shape,cls){
  const b=element('button',cls);
  b.type='button';b.title=name;b.setAttribute('aria-label',name);b.append(icon(shape));
  return b;
}
export function createPicker(raw,onChange,onRead){
  const messages=parseMessages(raw);
  const chosen=new Set(),views=[];
  const rows=()=>selectedRows(messages,chosen);
  function paint(){
    let count=0,paragraphCount=0,words=0;
    for(const {msg,box,card,children,summary} of views){
      const included=msg.paragraphs.filter(p=>chosen.has(p.id));
      const n=included.length;
      if(n)count++;
      paragraphCount+=n;
      for(const p of included)words+=p.count;
      box.checked=n===msg.paragraphs.length;
      box.indeterminate=n>0&&!box.checked;
      card.classList.toggle('selected',n>0);
      summary.textContent=msg.paragraphs.length===1?'':(box.indeterminate?n+' of ':'')+msg.paragraphs.length+' paragraphs';
      for(const [id,input] of children)input.checked=chosen.has(id);
    }
    $('picked').textContent=count?count+' of '+messages.length+' selected · '+words.toLocaleString()+' words':messages.length+' messages';
    $('clearPick').disabled=!count;
    onChange({count,paragraphCount,words});
  }
  function setGroup(group,checked){
    for(const p of group)checked?chosen.add(p.id):chosen.delete(p.id);
    paint();
  }
  function selectWhere(predicate){
    chosen.clear();
    for(const msg of messages)if(predicate(msg))for(const p of msg.paragraphs)chosen.add(p.id);
    paint();
  }
  $('allPick').onclick=()=>selectWhere(()=>true);
  $('answersPick').onclick=()=>selectWhere(m=>m.role==='assistant');
  $('answersPick').hidden=!messages.some(m=>m.role==='assistant');
  $('clearPick').onclick=()=>selectWhere(()=>false);
  const fragment=document.createDocumentFragment();
  for(const msg of messages){
    const label=msg.role==='user'?'You':'Assistant';
    const name=label+' · '+msg.number;
    const card=element('section','message '+msg.role);
    const row=element('div','messageRow');
    const whole=element('label','messageSelect');
    const box=check('Select '+name);
    const body=element('div','messageBody');
    const meta=element('div','messageMeta');
    const summary=element('small','');
    meta.append(element('strong','',name),summary);
    const snippet=element('div','snippet',msg.paragraphs.map(p=>p.text).join(' '));snippet.dir='auto';
    for(const p of msg.paragraphs)p.count=p.text.match(/\S+/gu)?.length||0;
    body.append(meta,snippet);
    whole.append(box,body);
    const read=button('Read just this message · '+msg.number,'play','quickRead');
    const expand=button('Show full message · '+msg.number,'down','expand');
    expand.setAttribute('aria-expanded','false');
    const details=element('div','paragraphs');
    details.hidden=true;details.id='paragraphs-'+msg.number;
    expand.setAttribute('aria-controls',details.id);
    const children=new Map();
    box.onchange=()=>setGroup(msg.paragraphs,box.checked);
    read.onclick=()=>onRead(msg.paragraphs);
    expand.onclick=()=>{
      if(!children.size){
        for(const [i,p] of msg.paragraphs.entries()){
          const line=element('label','paragraphChoice');
          const input=check('Message '+msg.number+', paragraph '+(i+1));
          const content=element('span','',p.text);content.dir='auto';
          input.checked=chosen.has(p.id);
          input.onchange=()=>setGroup([p],input.checked);
          children.set(p.id,input);line.append(input,content);details.append(line);
        }
      }
      details.hidden=!details.hidden;
      snippet.hidden=!details.hidden;
      expand.setAttribute('aria-expanded',String(!details.hidden));
      expand.title=(details.hidden?'Show full message':'Collapse message')+' · '+msg.number;
      expand.setAttribute('aria-label',expand.title);
    };
    row.append(whole,read,expand);card.append(row,details);fragment.append(card);
    views.push({msg,box,card,children,summary});
  }
  $('messageList').replaceChildren(fragment);
  paint();
  return {rows,selectWhere};
}
