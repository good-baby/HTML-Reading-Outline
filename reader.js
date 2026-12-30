'use strict';
const {randomBytes} = require('crypto');

// Runs inside the sandbox, with no access to the workbench API.
function navigation(initial) {
  let nodes=[], previous='', last=-2, timer, refresh;
  function visible(h) {
    if (h.closest('[hidden],[aria-hidden="true"],.sr-only,.visually-hidden,.screen-reader-text')) return false;
    const r=h.getBoundingClientRect();
    return r.width>1 && r.height>1 && getComputedStyle(h).visibility==='visible';
  }
  function report(rows) {
    let index=-1;
    for(let i=0;i<nodes.length;i++){
      if(nodes[i].getBoundingClientRect().top<=Math.max(48,innerHeight*.15)) index=i;
    }
    if (index<0 && nodes.length) index=0;
    if (scrollY>0 && innerHeight+scrollY>=document.documentElement.scrollHeight-2) index=nodes.length-1;
    if (rows || index!==last || scrollY!==report.y) {
      parent.postMessage({type:rows?'outline':'active',rows,index,scroll:scrollY},'*');
      last=index; report.y=scrollY;
    }
  }
  function scan() {
    const rows=[]; nodes=[];
    for(const h of document.querySelectorAll('h1,h2,h3,h4,h5,h6')){
      if(!visible(h)) continue;
      const text=h.innerText.replace(/\s+/g,' ').trim().slice(0,512);
      if(!text) continue;
      rows.push({text,level:Number(h.tagName[1])});
      nodes.push(h);
      if(nodes.length===10000) break;
    }
    const key=JSON.stringify(rows);
    report(key===previous?undefined:rows); previous=key;
  }
  function rescan(){clearTimeout(refresh);refresh=setTimeout(scan,120);}
  addEventListener('message',e=>{
    if(e.source!==parent || e.data?.type!=='jump') return;
    const h=nodes[e.data.index];
    if(!h) return;
    h.scrollIntoView({block:'start',behavior:'instant'});
    if(scrollY>0) scrollBy({top:-14,behavior:'instant'});
    h.animate([{backgroundColor:'rgba(222,168,42,.36)'},{backgroundColor:'transparent'}],850);
    report();
  });
  document.addEventListener('click',e=>{
    const href=e.target.closest?.('a')?.getAttribute('href');
    if(!href?.startsWith('#')) return;
    e.preventDefault();
    if(href==='#') return scrollTo(0,0);
    try { document.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView(); } catch {}
  },true);
  addEventListener('scroll',()=>{
    if(!timer) timer=setTimeout(()=>{timer=0;report();},80);
  },true);
  addEventListener('resize',rescan);
  addEventListener('DOMContentLoaded',()=>{
    scan();
    new MutationObserver(rescan).observe(document.body,{childList:true,subtree:true,
      characterData:true,attributes:true,attributeFilter:['hidden','class','aria-hidden','open']});
  });
  addEventListener('load',()=>{if(initial) scrollTo(0,initial);scan();});
}

// Parent is a fixed bridge. Untrusted markup is decoded only into an opaque-origin frame.
function bridge(encoded,version) {
  const api=acquireVsCodeApi(), frame=document.querySelector('iframe');
  addEventListener('message',e=>{
    const m=e.data;
    if(e.source===frame.contentWindow){
      if(m?.type==='outline'||m?.type==='active')
        api.postMessage({type:m.type,version,rows:m.rows,index:m.index,scroll:m.scroll});
    } else if(m?.type==='jump' && Number.isInteger(m.index)){
      frame.contentWindow.postMessage({type:'jump',index:m.index},'*');
    }
  });
  frame.srcdoc=new TextDecoder().decode(Uint8Array.fromBase64(encoded));
}
function webPage(data,base,source,version,scroll,trusted){
  const nonce=randomBytes(18).toString('hex');
  const policy="default-src 'none'; frame-src 'self' data: blob:; img-src "+source+" data: blob: https:; "+
    "style-src "+source+" 'unsafe-inline'; font-src "+source+" data:; media-src "+source+" blob: data:; "+
    "script-src "+(trusted?"'unsafe-inline'":"'nonce-"+nonce+"'")+"; form-action 'none';";
  const script='<base href="'+base.replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'">'+
    '<script nonce="'+nonce+'">('+navigation+')('+scroll+')</script>';
  let html=Buffer.from(data).toString('utf8');
  const head=/<head(?:\s[^>]*)?>/i;
  html=head.test(html)?html.replace(head,x=>x+script):'<!doctype html>'+script+html;
  const payload=Buffer.from(html).toString('base64');
  return '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+
    policy+'"><style>html,body,iframe{margin:0;padding:0;border:0;width:100%;height:100%;display:block;overflow:hidden}iframe{background:white}</style></head>'+
    '<body><iframe sandbox="allow-scripts" title="HTML"></iframe><script nonce="'+nonce+'">('+bridge+')("'+payload+'",'+version+')</script></body></html>';
}
module.exports={webPage};
