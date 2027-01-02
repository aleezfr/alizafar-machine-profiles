/* ===== Share, save or print only some pages, as one PDF or one for each folder. Works from the sheet every finished file goes through (outSheet) =====
   OUT.src.base = the whole files, .sel = for each file the chosen pages (null = all), .mode = 'one' PDF or a PDF for each 'fold'er,
   .meta = for each file and page {t: name, f: folder, fs: all folders it belongs to, g: a General report, k: which page of which report}, .one / .name(folder) = file names */
let SPK=null;
const spBase=()=>OUT&&OUT.src&&OUT.src.base||null,spNative=s=>s.base.length>1?'fold':'one';
/* the units of a file are read once and stay as long as the sheet's file does */
const SP_U=new WeakMap(),spUnits=async f=>{if(!SP_U.has(f))SP_U.set(f,await pgUnits(f));return SP_U.get(f)};
/* what the pages of a finished report file are */
function spMeta(F){const set=stuSet();if(!set||!F.pages)return null;const at=new Map(),lab=v=>String(v||'').replace(/^Report \d+ · /,'');if(!F.folder)stuParts(set,F.pages).forEach(q=>q.pages.forEach(P=>{if(!at.has(P))at.set(P,[]);at.get(P).push(q.folder)}));
 return F.pages.map(P=>{const it=stuItem(P.rid),fs=F.folder?[F.folder]:at.get(P)||['Reports'];return{t:lab(P.label),f:fs[0],fs,g:!!it&&it.cat==='General',k:P.rid?P.rid+'|'+P.key:''}})}
/* everything the sheet needs to know about finished report files */
const spSrc=(l,month)=>({meta:l.map(spMeta),one:stuOutFile('',l.flatMap(F=>F.pages),month).title,name:f=>stuOutFile(f,[],month).title});
/* the same for files from Ready reports: what each page is was kept with the file */
function spArc(l){if(!l.every(x=>x&&x.np)||!l.some(rdPages))return{};const m=arcMonth(l[0]),p=(rpP().name+' '+stuLocTag()).trim();return{meta:l.map(x=>rdPages(x)||Array.from({length:x.np},()=>({t:'',f:x.name,fs:[x.name],g:false,k:''}))),one:p+' '+stuFoldName(l.flatMap(x=>(rdPages(x)||[]).map(q=>q.f)))+' '+m,name:f=>p+' '+f+' '+m}}
const spFolds=s=>s.meta&&s.meta.every(Boolean)&&s.name?[...new Set(s.meta.flat().flatMap(m=>m.fs))]:[];
/* first: everything, or only the General reports */
function spWhat(){const S=OUT.src,M=spBase()&&S.meta&&S.meta.every(Boolean)?S.meta:null,g=M?M.flat().filter(m=>m.g).length:0;if(!g||g===M.flat().length)return'';const all=!S.sel,gen=!!S.sel&&S.sel.every((l,i)=>l.length===M[i].filter(m=>m.g).length&&l.every(j=>M[i][j].g));
 return `<div class="dxseg" id="spwhat">${[[all,'','All reports'],[gen,1,'Only General']].map(([on,v,l])=>`<button class="${on?'on':''}" aria-pressed="${on}" onclick="spOnly(${v})">${l}</button>`).join('')}</div>`}
function spOnly(g){const S=OUT.src,was=S.sel;S.sel=g?S.meta.map(l=>l.map((m,j)=>m.g?j:-1).filter(j=>j>=0)):null;return spApply(S).then(ok=>{if(!ok)S.sel=was})}
/* the buttons inside the sheet */
function spTiles(t){const b=spBase();if(!b)return'';const S=OUT.src,s=S.sel,n=s?s.reduce((a,l)=>a+l.length,0):0,m=S.mode||spNative(S),gen=s&&S.meta&&s.every((l,i)=>l.every(j=>S.meta[i]&&S.meta[i][j]&&S.meta[i][j].g));
 return `${spFolds(S).length>1?`<div class="dxseg" id="spmode">${[['fold','📁 A PDF for each folder'],['one','📄 All in one PDF']].map(([k,l])=>`<button class="${k===m?'on':''}" aria-pressed="${k===m}" onclick="spMode('${k}')">${l}</button>`).join('')}</div>`:''}<div class="dxgrid">${t('📑',s?(gen?n+' General':stuPl(n,'page'))+' chosen':'Choose pages',s?'Tap to change':S.meta?'Some reports, or only General':'Share only some of them','spOpen()',s?'spsel':'')}${t('🖨','Print',s?'Only the chosen pages':'All pages','spPrintOut()')}${!s&&S.meta&&S.meta.every(Boolean)&&S.meta.flat().some(q=>q.g)&&!S.meta.flat().every(q=>q.g)?t('🖨','Print General','For the customer to sign','spPrintGen()'):''}</div>`}
async function spPrintGen(){const S=OUT.src,was=S.sel;S.sel=S.meta.map(l=>l.map((m,j)=>m.g?j:-1).filter(j=>j>=0));try{await spPrintOut()}finally{S.sel=was}}
/* the chosen pages in the order they are sent: [{name, fold, refs:[[file,page]]}] */
function spPlan(S,U){const sel=S.sel||U.map(u=>[...u.keys()]),me=(i,j)=>S.meta&&S.meta[i]&&S.meta[i][j]||null,nat=spNative(S),mode=S.mode||nat,strip=f=>f.name.replace(/\.pdf$/i,''),
  end=(refs,all,range)=>{if(refs.length===all)return'';if(refs.every(([i,j])=>(me(i,j)||{}).g))return' - General';const r=range?xpRange(refs.map(q=>q[1])):'';return r&&r.length<=24?' - page'+(refs.length>1?'s ':' ')+r:' - '+stuPl(refs.length,'page')};
 if(mode===nat)return S.base.map((f,i)=>({file:sel[i].length===U[i].length?f:null,fold:(me(i,0)||{}).f||'',refs:sel[i].map(j=>[i,j]),name:strip(f)+end(sel[i].map(j=>[i,j]),U[i].length,1)})).filter(q=>q.refs.length);
 const uniq=l=>{const seen=new Set();return l.filter(([i,j])=>{const k=rdKey((me(i,j)||{}).k);if(!k)return true;if(seen.has(k))return false;seen.add(k);return true})},every=U.flatMap((u,i)=>u.map((_,j)=>[i,j])),refs=sel.flatMap((l,i)=>l.map(j=>[i,j]));
 if(mode==='one'){const l=uniq(refs);return[{fold:'',refs:l,name:S.one+end(l,uniq(every).length)}]}
 return spFolds(S).map(f=>{const of=l=>l.filter(([i,j])=>me(i,j).fs.includes(f)),l=of(refs);return{fold:f,refs:l,name:S.name(f)+end(l,of(every).length)}}).filter(q=>q.refs.length)}
/* on paper every page once: a General page is in the file of each folder it covers */
const spOnce=(seen,meta,i,j)=>{const k=rdKey((meta&&meta[i]&&meta[i][j]||{}).k);if(!k)return true;if(seen.has(k))return false;return!!seen.add(k)};
/* new files with the chosen pages; the whole files stay untouched */
async function spApply(S){const w=stuWait('Preparing the pages…');w.style.zIndex=100012;try{const U=[];for(const f of S.base)U.push(await spUnits(f));const out=[];for(const q of spPlan(S,U)){const f=q.file||new File([await pgPdf(q.refs.map(([i,j])=>U[i][j]),t=>{const s=$('stumsg');if(s)s.textContent=t})],q.name+'.pdf',{type:'application/pdf'});f.fold=q.fold;out.push(f)}
  S.pdf=out[0];if(S.many!==undefined||S.base.length>1||out.length>1)S.many=out.length>1;outSheet(out,S);return true}
 catch(e){console.error(e);toast((e&&e.message)||'The pages could not be prepared');return false}finally{w.remove()}}
function spMode(m){const S=OUT.src;if((S.mode||spNative(S))===m)return;S.mode=m;return spApply(S)}
async function spOpen(){const src=OUT.src,w=stuWait('Opening the pages…');try{const U=[];for(const f of src.base)U.push(await spUnits(f));
  /* under each folder its pages; without folders under each file */
  const M=src.meta&&src.meta.every((m,i)=>m&&m.length===U[i].length)?src.meta:null,sec=[];U.forEach((u,i)=>u.forEach((q,j)=>{const m=M&&M[i][j],id=m&&spNative(src)==='one'?m.f:i,name=m?m.f:src.base[i].name.replace(/\.pdf$/i,'');let s=sec.find(s=>s.id===id);if(!s)sec.push(s={id,name,l:[]});s.l.push({key:i+':'+j,i,j,u:q,t:m?m.t:'',g:!!(m&&m.g)})}));
  pgCss();spShut();SPK={src,sec,all:sec.flatMap(s=>s.l),on:new Set((src.sel||[]).flatMap((l,i)=>l.map(j=>i+':'+j))),ov:document.body.style.overflow};const e=document.createElement('div');e.id='spk';e.setAttribute('role','dialog');e.setAttribute('aria-label','Choose pages');document.body.appendChild(e);document.body.style.overflow='hidden';spDraw()}
 catch(e){console.error(e);toast((e&&e.message)||'This PDF could not be opened')}finally{w.remove()}}
function spShut(){const e=$('spk');if(e)e.remove();if(SPK)document.body.style.overflow=SPK.ov||'';SPK=null}
function spDraw(){const e=$('spk'),{sec,all}=SPK,g=all.filter(q=>q.g).length;let k=0;e.innerHTML=`<header><button aria-label="Close" onclick="spShut()">✕</button><b>Choose pages<small id="spn"></small></b></header>
 <div class="spc"><button id="spall" onclick="spPick()">All ${all.length}</button>${g&&g<all.length?`<button id="spgen" onclick="spPick('g')">Only General · ${g}</button>`:''}<button id="spnone" onclick="spPick('none')">None</button></div>
 <div id="spg">${sec.map((s,n)=>{const c=s.l.filter(q=>q.g).length;return(sec.length>1?`<div class="sph" data-s="${n}"><b>📁 ${esc(s.name)}</b>${c&&c<s.l.length?`<button data-w="g" onclick="spSec(${n},1)">General ${c}</button>`:''}<button data-w="a" onclick="spSec(${n})">All ${s.l.length}</button></div>`:'')+s.l.map(q=>`<button class="spp" data-k="${k++}" aria-label="${esc(sec.length>1?s.name+', page ':'Page ')}${q.j+1}" onclick="spTap('${q.key}')"><span class="pv">${q.u.th?`<img alt="" src="${q.u.th}">`:'…'}</span><span>${q.j+1}${q.g?' <em>General</em>':''}</span>${q.t?`<small>${esc(q.t)}</small>`:''}</button>`).join('')}).join('')}</div>
 <div class="pa" style="border-top:1px solid #e2e8f0;padding-bottom:max(10px,env(safe-area-inset-bottom))"><button id="spp" onclick="spGo(1)"></button><button id="sps" class="go" onclick="spGo()"></button></div>`;spMark();spThumbs()}
/* only marks change on a tap, the pictures stay */
function spMark(){const{sec,all,on}=SPK,n=on.size,full=l=>l.length>0&&l.every(q=>on.has(q.key)),set=(b,v)=>{if(b){b.classList.toggle('on',v);b.setAttribute('aria-pressed',v)}};document.querySelectorAll('#spg .spp').forEach((b,k)=>set(b,on.has(all[k].key)));
 sec.forEach((s,i)=>document.querySelectorAll(`#spg .sph[data-s="${i}"] button`).forEach(b=>set(b,full(b.dataset.w==='g'?s.l.filter(q=>q.g):s.l))));set($('spall'),n===all.length);set($('spgen'),n>0&&n===all.filter(q=>q.g).length&&all.every(q=>q.g===on.has(q.key)));
 $('spn').textContent=n?n+' of '+stuPl(all.length,'page')+' chosen':'Tap the pages you want';$('spp').textContent=n?'🖨 Print '+n:'🖨 Print';$('sps').textContent=n?'📤 Share '+stuPl(n,'page'):'📤 Share';$('spp').disabled=$('sps').disabled=$('spnone').disabled=!n}
function spTap(k){const s=SPK.on;s.has(k)?s.delete(k):s.add(k);spMark()}
/* all, none, or every General of all folders */
function spPick(w){SPK.on=new Set(w==='none'?[]:SPK.all.filter(q=>w!=='g'||q.g).map(q=>q.key));spMark()}
/* one folder: all of it or its General, added to what is chosen; a second tap takes it out again */
function spSec(i,g){const l=SPK.sec[i].l.filter(q=>!g||q.g),out=l.every(q=>SPK.on.has(q.key));l.forEach(q=>out?SPK.on.delete(q.key):SPK.on.add(q.key));spMark()}
async function spThumbs(){const M=SPK;for(const[k,q]of M.all.entries()){if(SPK!==M)return;if(q.u.th)continue;try{const c=await pgDraw(q.u,220);q.u.th=c.toDataURL('image/jpeg',.75);c.width=c.height=1}catch(e){q.u.th='data:,'}const b=SPK===M&&document.querySelector(`#spg .spp[data-k="${k}"] .pv`);if(b)b.innerHTML=`<img alt="" src="${q.u.th}">`}}
async function spGo(print){const M=SPK;if(!M||M.busy||!M.on.size)return;if(print){const seen=new Set();return spPrint(M.all.filter(q=>M.on.has(q.key)&&spOnce(seen,M.src.meta,q.i,q.j)).map(q=>q.u))}M.busy=1;const S=M.src,was=S.sel;S.sel=M.on.size===M.all.length?null:S.base.map((_,i)=>M.all.filter(q=>q.i===i&&M.on.has(q.key)).map(q=>q.j).sort((a,b)=>a-b));if(await spApply(S))spShut();else{S.sel=was;M.busy=0}}
/* ---- print: every page as a picture on its own A4 sheet, inside the app's own page, as phones do not print a PDF from a web app ---- */
async function spPrintOut(){const S=OUT.src,w=stuWait('Opening the pages…'),l=[];try{const U=[];for(const f of S.base)U.push(await spUnits(f));const seen=new Set();spPlan(S,U).forEach(q=>q.refs.forEach(([i,j])=>{if(spOnce(seen,S.meta,i,j))l.push(U[i][j])}))}catch(e){console.error(e);w.remove();return toast((e&&e.message)||'This PDF could not be opened')}w.remove();return spPrint(l)}
function spClean(){const o=$('sprt');if(o){o.querySelectorAll('img').forEach(i=>URL.revokeObjectURL(i.src));o.remove()}}
async function spPrint(l){if(typeof window.print!=='function')return toast('This browser cannot print. Save the PDF and print it from the phone.');spClean();const w=stuWait('Preparing to print…'),t0=Date.now(),W=l.length<=6?2200:1654,o=document.createElement('div');w.style.zIndex=100012;o.id='sprt';
 o.innerHTML='<style>#sprt{display:none}@media print{@page{size:A4 portrait;margin:0}html,body{margin:0!important;padding:0!important;height:auto!important;min-height:0!important;overflow:visible!important;background:#fff!important}body>*:not(#sprt){display:none!important}#sprt{display:block!important}#sprt div{width:210mm;height:296mm;display:flex;align-items:center;justify-content:center;overflow:hidden;break-after:page;break-inside:avoid}#sprt div:last-child{break-after:auto}#sprt img{display:block;width:100%;height:100%;object-fit:contain}}</style>';
 try{for(let i=0;i<l.length;i++){const s=$('stumsg');if(s)s.textContent='Preparing page '+(i+1)+' of '+l.length+'…';await new Promise(r=>setTimeout(r,0));const u=l[i],side=(u.t%2?u.hpt>u.wpt:u.wpt>u.hpt),c=await pgDraw(side?{...u,t:(u.t+1)%4}:u,side?Math.round(W*u.wpt/u.hpt):W),b=await new Promise(r=>c.toBlob(r,'image/jpeg',.92));c.width=c.height=1;const d=document.createElement('div'),im=new Image();im.alt='';im.src=URL.createObjectURL(b);await im.decode();d.appendChild(im);o.appendChild(d)}}
 catch(e){console.error(e);w.remove();return toast('The pages could not be prepared for printing')}
 w.remove();document.body.appendChild(o);
 /* the iPhone opens the print window only right after a tap */
 if(/iPhone|iPad|Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1&&Date.now()-t0>700){stuSheet(`<h3>Ready to print</h3><div class="dxsheet"><button class="dxt main" style="justify-content:center" onclick="stuSheetX();window.print()"><span><b>🖨 Print ${stuPl(l.length,'page')}</b></span></button></div>`);$('sturp').style.zIndex=100013;return}
 window.print()}
