const shapes={
history:'M3 4v5h5M3.4 8.7a9 9 0 1 1-.1 6M12 7v5l3 2',
down:'M6 9l6 6 6-6',
expand:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',
restore:'M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6',
plus:'M5 12h14M12 5v14',close:'M6 6l12 12M6 18 18 6',
settings:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
refresh:'M20 7v5h-5M4 17v-5h5M19 11a7.5 7.5 0 0 0-13-4m-1 6a7.5 7.5 0 0 0 13 4',
edit:'M4 16 16 4q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4',
voice:'M3 10v4m4.5-8v12M12 2v20m4.5-15v10M21 10v4',
sync:'M3 4v16M21 4v16M7 9v6m5-10v14m5-10v6',
style:'M10 3Q9 11 2 12q7 1 8 9 1-8 8-9-7-1-8-9M19 2v6m-3-3h6',
save:'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
folder:'M2 19V5q0-1 1-1h6l3 3h9q1 0 1 1v11q0 1-1 1H3q-1 0-1-1',
book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
text:'M4 5h16M4 10h13M4 15h16M4 20h8',
play:'M6 4q0-2 2-1l13 8q1 1 0 2L8 21q-2 1-2-1z',
pause:'M5 4h5v16H5zM15 4h5v16h-5z',
back:'M4 3v5h5M4 8a9 9 0 1 1-1 7',forward:'M20 3v5h-5m5 0a9 9 0 1 0 1 7'
};
export function icon(name){
 const s=document.createElementNS('http://www.w3.org/2000/svg','svg');
 s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');
 const path=document.createElementNS(s.namespaceURI,'path');path.setAttribute('d',shapes[name]);s.append(path);
 if(['back','forward'].includes(name)){
  const t=document.createElementNS(s.namespaceURI,'text');t.setAttribute('x','12');t.setAttribute('y','16');t.setAttribute('text-anchor','middle');
  t.setAttribute('font-size','9');t.setAttribute('fill','currentColor');t.setAttribute('stroke','none');t.textContent='10';s.append(t);
 }
 return s;
}
document.querySelectorAll('[data-icon]').forEach(el=>{el.prepend(icon(el.dataset.icon));if(el.title)el.setAttribute('aria-label',el.title);});
