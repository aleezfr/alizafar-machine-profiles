/* ===== The PDF editor: one place for everything that is done to a file =====
   docstudio.js draws the header, the tools and the sheets of text, erase and sign. Here are:
   undo and redo (also for pages), Save or Discard, the row of pages with ✕ and ＋, adding, replacing and arranging pages. */

/* ---------- undo and redo ----------
   A step is {pg,ops} = the writing of one page, {all:[ops]} = of every page, or {doc} = the pages themselves with everything on them.
   Pictures are kept by reference, so a step costs almost nothing */
const PE_KEEP=['src','img','tx','wpt','hpt','label','lock','bk','bkt','bkw','warn'];
const peDocNow=()=>({pg:PE.pg,l:PE.pages.map(P=>{const q={P,ops:JSON.stringify(P.ops)};PE_KEEP.forEach(k=>q[k]=P[k]);return q})});
function pePush(h){PE.gone=PE.redo||[];PE.redo=[];PE.hist.push(h);if(PE.hist.length>80)PE.hist.shift();
 /* at most 25 steps that hold pages: older pictures are let go */
 let n=0;for(let i=PE.hist.length-1;i>=0;i--)if(PE.hist[i].doc&&++n>25){PE.hist.splice(0,i+1);break}}
const peSnapDoc=()=>{peDropFresh(true);pePush({doc:peDocNow()})};
/* the last step changed nothing after all */
function peUnsnap(){PE.hist.pop();PE.redo=PE.gone||[]}
const peMirror=h=>h.doc?{doc:peDocNow()}:h.all?{all:PE.pages.map(p=>JSON.stringify(p.ops))}:{pg:h.pg,ops:JSON.stringify(PE.pages[h.pg].ops)};
function peStep(h){if(h.doc){PE.pages.splice(0,PE.pages.length,...h.doc.l.map(q=>{PE_KEEP.forEach(k=>{if(q[k]===undefined)delete q.P[k];else q.P[k]=q[k]});q.P.ops=JSON.parse(q.ops);return q.P}));PE.pg=Math.min(h.doc.pg,PE.pages.length-1)}
 else if(h.all)h.all.forEach((j,i)=>{if(PE.pages[i])PE.pages[i].ops=JSON.parse(j)});
 else{PE.pg=h.pg;peP().ops=JSON.parse(h.ops)}
 PE.sel=null;PE.pick=null;PE.was=null;PE.saved=false;peShow();if(h.doc&&PE.free)peSigReload()}
function peUndo(){if(!PE||PE.busy)return;PE.pick=null;/* a box that was only opened: closing it is the step back */if(PE.fresh&&peDropFresh(true)){PE.sel=null;return peShow()}const h=PE.hist[PE.hist.length-1];if(!h)return toast('Nothing to undo');PE.hist.pop();if(typeof h!=='object')return peShow();(PE.redo=PE.redo||[]).push(peMirror(h));peStep(h)}
function peRedo(){if(!PE||PE.busy)return;const h=(PE.redo||[]).pop();if(!h)return toast('Nothing to redo');PE.hist.push(peMirror(h));peStep(h)}

/* ---------- saved or not ----------
   Nothing is kept until he says so. What he sees now is compared with what was there at the last save, so a change that was undone is no change */
const dxSig=(st=PE)=>st.pages.map(P=>arcSig(P)+(P.lock?'L':'')).join();
const dxDirty=(st=PE)=>!!st&&!!st.doc&&st.base!==dxSig(st);
const dxSay=(st,d)=>d?'Not saved':st.isNew?'':arcDoc()?'Ready reports':'Saved';
let DX_T=0,DX_Q=Promise.resolve();
/* after every change: the line in the header, the small picture of the page and the safety copy */
function dxState(){const st=PE;if(!st||!st.pages||!st.free&&!st.report)return;dxThumb(peP());const u=$('dxun'),r=$('dxre');if(u)u.disabled=!st.hist.length;if(r)r.disabled=!(st.redo||[]).length;if(!st.doc)return;
 const d=dxDirty(st),e=$('dxsv');if(e){const t=dxSay(st,d);e.textContent=t?' · '+t:'';e.className=d?'un':''}clearTimeout(DX_T);DX_T=setTimeout(()=>dxDraftW(st),1200)}
/* if the phone closes the app while something is not saved, it can be taken up again. The pictures are written only when they change */
function dxDraftW(st){return DX_Q=DX_Q.then(async()=>{if(PE!==st||st.shut)return;if(!dxDirty(st))return dxDraftDel(st);const rec=pdfRec(st),src=[...new Set(rec.pages.map(p=>p.src))],k=src.map(s=>s.length+s.slice(-40)).join();if(st.dk!==k){await IDB.set('pdfdraftpic',src);st.dk=k}
  rec.pages=rec.pages.map(p=>({...p,src:src.indexOf(p.src)}));await IDB.set('pdfdraft',{...rec,isNew:st.isNew,meta:st.doc.meta});st.dr=1}).catch(e=>console.warn('draft',e))}
async function dxDraftDel(st){if(!st.dr)return;st.dr=0;st.dk='';await IDB.set('pdfdraft',null);await IDB.set('pdfdraftpic',null)}
function dxDraftX(st){clearTimeout(DX_T);return DX_Q=DX_Q.then(()=>dxDraftDel(st)).catch(()=>{})}
async function dxDraftAsk(){if(PE||SHARE||$('sturp'))return;const d=await IDB.get('pdfdraft').catch(()=>null);if(!d||!d.pages||PE||$('sturp'))return;
 dxSheet('Continue where you stopped?',`<div class="dxnote">The changes in <b>${esc(d.name)}</b> were not saved when the app was closed (${new Date(d.at).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}).</div>${dxTile('text','Continue editing','Everything is still there','dxDraftOpen()','main')}${dxTile('trash','Discard these changes','The file stays as it was before','dxDraftNo()','bad')}`)}
async function dxDraftNo(){stuSheetX();await IDB.set('pdfdraft',null);await IDB.set('pdfdraftpic',null);toast('Changes discarded')}
async function dxDraftOpen(){stuSheetX();try{const d=await IDB.get('pdfdraft'),pic=await IDB.get('pdfdraftpic');if(!d||!pic)return toast('This file could not be found');toast('Opening…');await rpFonts();const pages=[];for(const p of d.pages)pages.push(await pdfPage({...p,src:pic[p.src]}));
 const st=PE=pdfState(d.id,d.name,pages);if(d.inv)st.doc.inv=d.inv;if(d.arc)st.doc.arc=d.arc;if(d.meta)st.doc.meta=d.meta;st.isNew=d.isNew;st.base='';st.dr=1;if(arcDoc())st.hw=1;peShow();peSigReload()}catch(e){console.error(e);toast('Could not open the file')}}

/* Save: a document stays open, a ready report is written into its PDF and shown */
async function dxSave(){const st=PE;if(!st||!st.doc||st.saving)return;peDropFresh(true);if(arcDoc())return dxDirty(st)?arcDone(1):dxGone(st,1);if(!dxDirty(st)&&!st.isNew)return toast('Everything is saved already');st.saving=1;try{await pdfSave(false,st)}finally{st.saving=0}if(st.saved)st.kept=1}
/* Back: asked only when something was changed */
function dxLeave(){const st=PE;if(!st||st.shut)return;if(!dxDirty(st))return dxGone(st);
 dxSheet('Save your changes?',`<div class="dxnote" style="overflow-wrap:anywhere">You changed <b>${esc(st.pdf||'this file')}</b>.</div>${dxTile('save','Save changes',arcDoc()?'In Ready reports':'In Document Studio','dxLeaveDo(1)','main')}${dxTile('trash','Discard changes',st.isNew?'Nothing is kept':'The file stays as it was before','dxLeaveDo(0)','bad')}<button class="btn w-full" style="min-height:48px" onclick="stuSheetX()">Keep editing</button>`)}
async function dxLeaveDo(keep){const st=PE;stuSheetX();if(!st||st.shut)return;if(!keep){dxGone(st);return toast('Changes discarded')}if(arcDoc())return arcDone();st.closing=1;await pdfSave(true,st);if(!st.saved){st.closing=0;return}st.kept=1;dxGone(st);toast('✓ Saved')}
/* the editor is closed. A blank paper that was opened to be filled: written and saved = a bill, left empty = no file */
function dxGone(st,show){st.shut=1;const id=st.doc.id,A=arcDoc()&&id.slice(4);dxDraftX(st);if(PE===st)peShut();
 if(STD.fill===id){STD.fill='';IDB.get('pdf:'+id).then(async d=>{if(d&&d.pages&&d.pages.some(p=>p.ops.length))return exIntake([id]);if(!st.kept){await IDB.set('pdfdocs',(await pdfList()).filter(x=>x.id!==id));await IDB.set('pdf:'+id,null);await stdLoad()}})}
 if(show&&A&&R.v==='reports')arcView(A)}

/* ---------- the row of pages ---------- */
const DX_TH=new WeakMap();
const dxStripOn=()=>PE&&(PE.free||PE.report)&&!PE.pick&&!PE.list&&!PE.ai&&!PE.busy&&!PE.reply&&!PE.sel&&(PE.free||PE.tool==='view');
function dxStrip(){if(!dxStripOn())return'';return `<div class="dxst" id="dxst" role="list" aria-label="Pages">${PE.pages.map((P,i)=>`<div class="pg${i===PE.pg?' on':''}" role="listitem"><button class="t" aria-label="Page ${i+1}${i===PE.pg?', open now. Tap for its options':''}" onclick="dxPgTap(${i})"><span class="c"></span><em>${i+1}${P.lock?' 🔒':''}</em></button><button class="x" aria-label="Delete page ${i+1}" onclick="dxPgDel(${i})">✕</button></div>`).join('')}<button class="add" aria-label="Add pages" onclick="dxAddMenu()">${dxIc('plus')}<span>Add</span></button></div>`}
/* the small pictures are made one after the other and kept with the page */
function dxThumb(P){const e=$('dxst');if(!e||!P)return;const i=PE.pages.indexOf(P),b=e.querySelectorAll('.pg .c')[i];if(!b)return;let t=DX_TH.get(P);const k=arcSig(P);if(!t||t.k!==k){const c=document.createElement('canvas');c.width=128;c.height=Math.max(40,Math.round(128*P.img.height/P.img.width));try{const x=c.getContext('2d');x.imageSmoothingQuality='high';if(P.ops.some(o=>o.erase)){const f=document.createElement('canvas');f.width=Math.min(900,P.img.width);f.height=Math.round(f.width*P.img.height/P.img.width);peDraw(f,P,false);x.drawImage(f,0,0,c.width,c.height);f.width=f.height=1}else peDraw(c,P,false)}catch(err){}DX_TH.set(P,t={k,c})}if(b.firstChild!==t.c)b.replaceChildren(t.c)}
async function dxStripUp(){const e=$('dxst'),st=PE;if(!e)return;e.scrollLeft=st.stx||0;const on=e.querySelector('.pg.on');if(on){const a=on.offsetLeft-e.offsetLeft,b=a+on.offsetWidth;if(a<e.scrollLeft+8||b>e.scrollLeft+e.clientWidth-8)e.scrollLeft=a-e.clientWidth/2+on.offsetWidth/2}e.onscroll=()=>st.stx=e.scrollLeft;
 dxSort(e,'.pg',(a,z)=>dxPgMove(a,z),1);const l=[...st.pages].filter(P=>{if(!DX_TH.has(P))return true;dxThumb(P);return false});const near=q=>Math.abs(st.pages.indexOf(q)-st.pg);l.sort((a,b)=>near(a)-near(b));for(const P of l){if($('dxst')!==e||PE!==st)return;dxThumb(P);await new Promise(r=>setTimeout(r,0))}}
function dxPgTap(i){if(i===PE.pg)return PE.free?dxPagesMenu():pePageMenu();peGo(i)}
/* hold a page and slide it to its new place. g = the list, sel = one item, done(from,to) */
function dxSort(g,sel,done,row){let t=0,d=null,skip=0,at=null;const items=()=>[...g.querySelectorAll(sel)],
 over=()=>{const o=document.elementFromPoint(d.x,d.y),b=o&&o.closest&&o.closest(sel);if(!b||b===d.b||b.parentElement!==g)return;const l=items(),a=l.indexOf(d.b),z=l.indexOf(b);g.insertBefore(d.b,z>a?b.nextSibling:b)},
 roll=()=>{if(!d)return;const r=g.getBoundingClientRect(),v=row?(d.x<r.left+46?-8:d.x>r.right-46?8:0):(d.y<r.top+60?-9:d.y>r.bottom-60?9:0);if(v){if(row)g.scrollLeft+=v;else g.scrollTop+=v;over()}d.raf=requestAnimationFrame(roll)},
 stop=()=>{clearTimeout(t);t=0;if(!d)return;cancelAnimationFrame(d.raf);d.g.remove();d.b.classList.remove('up');const z=items().indexOf(d.b),a=d.a;d=null;skip=Date.now();if(z!==a)done(a,z)};
 g.onpointerdown=ev=>{const b=ev.target.closest(sel);if(!b||items().length<2||ev.target.closest('.x'))return;const x=ev.clientX,y=ev.clientY;at=[x,y];clearTimeout(t);t=setTimeout(()=>{const r=b.getBoundingClientRect(),c=document.createElement('div');c.className='dxfly';c.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;const pic=b.querySelector('canvas,img');if(pic){const k=document.createElement('canvas');k.width=pic.width||pic.naturalWidth;k.height=pic.height||pic.naturalHeight;try{k.getContext('2d').drawImage(pic,0,0,k.width,k.height)}catch(e){}c.appendChild(k)}document.body.appendChild(c);b.classList.add('up');d={b,g:c,a:items().indexOf(b),x,y,dx:x-r.left,dy:y-r.top,raf:0};try{navigator.vibrate&&navigator.vibrate(15)}catch(e){}try{g.setPointerCapture(ev.pointerId)}catch(e){}roll()},280)};
 g.onpointermove=ev=>{if(!d){if(t&&Math.hypot(ev.clientX-at[0],ev.clientY-at[1])>9){clearTimeout(t);t=0}return}d.x=ev.clientX;d.y=ev.clientY;d.g.style.left=d.x-d.dx+'px';d.g.style.top=d.y-d.dy+'px';over()};
 g.onpointerup=g.onpointercancel=stop;g.oncontextmenu=g.ondragstart=ev=>ev.preventDefault();if(!g.dxs){g.dxs=1;g.addEventListener('touchmove',ev=>{if(d)ev.preventDefault()},{passive:false});g.addEventListener('click',ev=>{if(Date.now()-skip<350){ev.stopPropagation();ev.preventDefault()}},true)}}

/* ---------- what is done with pages. Every one of these can be undone ---------- */
function dxPgDone(say){PE.sel=null;PE.pick=null;PE.saved=false;if(PE.report)PE.dirty=true;PE.pg=Math.max(0,Math.min(PE.pg,PE.pages.length-1));peShow();if(say)toast(say)}
function dxPgMove(a,z){peSnapDoc();const on=peP(),[p]=PE.pages.splice(a,1);PE.pages.splice(z,0,p);PE.pg=PE.pages.indexOf(a===PE.pg?p:on);dxPgDone('Page '+(a+1)+' is now page '+(z+1))}
async function dxPgDel(i){const M=PE,P=PE.pages[i];if(!P)return;if(P.lock)return toast('🔒 This page is locked. Unlock it first.');if(PE.pages.length<2)return toast('A file needs at least one page');
 if(!await stuConfirm('Delete page '+(i+1)+'?',(P.rid&&P.label?'<b>'+esc(P.label)+'</b><br>It is taken out of this file only. The report stays in the app for next month.':'It is taken out of this file.')+' Undo brings it back.','Delete',1)||PE!==M)return;
 const k=PE.pages.indexOf(P);if(k<0)return;peSnapDoc();PE.pages.splice(k,1);if(k<PE.pg)PE.pg--;dxPgDone('Page '+(k+1)+' deleted')}
function dxAddMenu(){const A=arcDoc(),n=PE.pages.length;dxSheet('Add pages',`<div class="dxnote">They come after page ${PE.pg+1}${n>1?' of '+n:''}.</div>${dxTile('scan','Scan with the camera','Edges and shadows are done by itself','stuSheetX();peScan()','main')}<div class="dxgrid">${dxTile('pdf','File or photo','PDF, picture, Word, Excel','stuSheetX();peFile()')}${dxTile('dup','Copy of this page','With its writing','stuSheetX();peDup()')}${dxTile('pages','Blank page','To write on','stuSheetX();dxBlank()')}${A&&rdPages(A.x)?dxTile('sign','Signed pages','Each goes to its own place','dxSigned()'):''}</div>`)}
async function dxBlankP(B){const c=document.createElement('canvas');c.width=1240;c.height=Math.round(1240*B.hpt/B.wpt);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);const src=c.toDataURL('image/jpeg',.9),img=await rpLoadImg(src);return{img,src,tx:[],wpt:B.wpt,hpt:B.hpt,ops:[],auto:[],warn:'',label:'Blank page',rid:null,key:null,scan:1}}
async function dxBlank(){const M=PE,P=await dxBlankP(peP());if(PE===M)peAddPages([P])}
/* this page, or the whole file, makes room for another one */
function dxReplace(){if(peP().lock)return toast('🔒 This page is locked. Unlock it first.');const n=PE.pages.length;dxSheet('Replace page '+(PE.pg+1),`${dxTile('scan','Scan it again','With the camera','stuSheetX();peScan(dxSwap)','main')}${dxTile('pdf','Another file or photo','PDF, picture, Word or Excel comes in its place','stuSheetX();peFile(dxSwap)')}${PE.free&&n>1?dxTile('pages','Replace the whole file','All '+n+' pages, with another PDF','stuSheetX();peFile(dxSwapAll)'):''}`)}
function dxSwap(l){if(!l.length)return;peSnapDoc();const o=peP();/* in a ready report the new page still is the report it stands for */if(l.length===1&&o.ax)l[0].ax={i:o.ax.i,s:'new'};if(o.label&&l.length===1&&(o.ax||o.rid))l[0].label=o.label;PE.pages.splice(PE.pg,1,...l);dxPgDone('Page replaced');if(PE.free)peSigReload()}
async function dxSwapAll(l){if(!l.length)return;const M=PE;if(!await stuConfirm('Replace the whole file?','All '+stuPl(PE.pages.length,'page')+' go out and '+stuPl(l.length,'new page')+' come'+(l.length>1?'':'s')+' in. Undo brings them back.','Replace',1)||PE!==M)return;peSnapDoc();PE.pages.splice(0,PE.pages.length,...l);PE.pg=0;dxPgDone('The file is replaced');if(PE.free)peSigReload()}
/* all pages side by side: for long files */
function dxArrange(){const M=PE,at=peP();peDropFresh(true);pgOpen({title:'Arrange pages',units:PE.pages.map(P=>({P,t:0,label:P.rid?P.label:'',wpt:P.wpt,hpt:P.hpt})),go:'✓ Done',save:async u=>{const l=[];for(const q of u)l.push(q.P||await pgPage(q.data?q:{...await pgOut(q,u.length),t:0,label:'Added page'}));if(PE!==M)return true;peSnapDoc();PE.pages.splice(0,PE.pages.length,...l);PE.pg=Math.max(0,l.indexOf(at));dxPgDone('Pages changed');if(PE.free)peSigReload()}})}
/* signed papers go into the PDF itself, each in place of the same page, so what is open is saved first */
async function dxSigned(){const A=arcDoc(),st=PE;if(!A)return;const id=A.x.id;if(dxDirty(st)){if(!await stuConfirm('Save your changes first?','The signed pages are put into the saved file.','Save and go on')||PE!==st)return;stuSheetX();await arcDone();if(PE===st)return}else{stuSheetX();dxGone(st)}rdSign('',id)}

/* ---------- the assistant of the editor ---------- */
/* whole pages. The numbers are the ones he sees before anything is done */
async function pePages(l){const M=PE,ops=(Array.isArray(l)?l:[]).filter(o=>o&&['delete','move','turn','copy','blank','filter'].includes(o.op)).slice(0,20);if(!ops.length)return 0;const was=[...PE.pages],of=o=>[...new Set((Array.isArray(o.n)?o.n:[o.n]).map(Number))].map(k=>was[k-1]).filter(Boolean);let n=0;
 const del=[...new Set(ops.filter(o=>o.op==='delete').flatMap(of))].filter(P=>!P.lock);let cut=[];if(del.length){if(del.length>=was.length)toast('A file needs at least one page');else{const nums=del.map(P=>was.indexOf(P)+1).sort((a,b)=>a-b);if(await stuConfirm('Delete page '+nums.join(', ')+'?','Undo brings '+(nums.length>1?'them':'it')+' back.','Delete',1))cut=del;if(PE!==M)return 0}}
 const rest=ops.filter(o=>o.op!=='delete'&&o.op!=='filter');if(cut.length||rest.length)peSnapDoc();
 for(const o of rest)for(const P of of(o)){const i=PE.pages.indexOf(P);if(i<0)continue;if(o.op==='move'){const to=Math.max(1,Math.min(PE.pages.length,+o.to||1))-1;PE.pages.splice(i,1);PE.pages.splice(to,0,P);n++}
  else if(o.op==='turn'){if(P.lock)continue;PE.pg=i;for(let k=(Math.round((+o.deg||90)/90)%4+4)%4;k>0;k--)await dxTurn(P);n++}
  else if(o.op==='copy'){PE.pages.splice(i+1,0,{...P,ops:clone(P.ops).map(q=>({...q,id:uid()})),ax:undefined});n++}
  else{PE.pages.splice(i+1,0,await dxBlankP(P));n++}}
 if(PE!==M)return 0;if(cut.length){PE.pages.splice(0,PE.pages.length,...PE.pages.filter(P=>!cut.includes(P)));n+=cut.length}PE.pg=Math.max(0,Math.min(PE.pg,PE.pages.length-1));if(n&&PE.report)PE.dirty=true;
 const f=ops.find(o=>o.op==='filter');if(f){const P=of(f)[0];if(P&&PE.pages.includes(P))PE.pg=PE.pages.indexOf(P);PE.then=()=>peFilter();n++}return n}
/* the name of the file, or what should be done with it. Sheets open after the answer is on the screen */
async function peFileDo(f){if(!f||typeof f!=='object')return 0;let n=0;const nm=stuStr(f.name).replace(/[\\/:*?"<>|]/g,' ').slice(0,120);if(nm&&PE.doc&&nm!==PE.pdf){await dxNameSet(nm);n++}
 const go={save:()=>PE.doc?dxSave():PE.keep&&peKeep(),share:()=>PE.free?dxShare():pePdf(),print:()=>PE.free?dxShare():pePdf(),scan:()=>peScan(),add:()=>dxAddMenu(),undo:()=>peUndo(),redo:()=>peRedo()}[f.do];if(go){PE.then=go;n++}return n}
/* clear short orders, understood without internet: Roman Urdu, Hindi, Urdu and English */
const PE_SAY=[['undo',/^(undo|wapas karo|wapis karo|peeche karo|अनडू|वापस करो|واپس کرو)$/i],['redo',/^(redo|dobara karo|aage karo|रीडू|دوبارہ کرو)$/i],['save',/^(save|save karo|save kar do|mehfooz karo|सेव( करो| कर दो)?|محفوظ کرو|سیو کرو)$/i],['share',/^(share|share karo|bhejo|send|print|print karo|शेयर( करो)?|भेजो|प्रिंट( करो)?|بھیجو|شیئر کرو)$/i],['scan',/^(scan|scan page|scan karo|page scan karo|स्कैन( करो)?|اسکین کرو)$/i]];
const PE_DEL='delete|remove|hata|hatao|hata do|hataen|hatayen|nikal|nikalo|nikal do|khatam karo|हटाओ|हटा दो|निकालो|निकाल दो|डिलीट करो|हटा|ہٹاؤ|ہٹا دو|نکالو|نکال دو';
async function peSaid(q){const t=q.trim().replace(/[.!۔।]+$/,'').replace(/\s+/g,' '),did=f=>{PE.draft='';PE.reply='';f();return true},c=PE_SAY.find(x=>x[1].test(t));if(c)return did(()=>peFileDo({do:c[0]}).then(()=>{const f=PE&&PE.then;if(f){PE.then=null;f()}}));
 const num='((?:\\d+)(?:\\s*(?:,|and|aur|&|और|اور)\\s*\\d+)*)',pg='(?:page|pages|पेज|पन्ना|صفحہ|پیج)',ko='(?:\\s*(?:number|no|ko|को|کو))?',m=new RegExp('^'+pg+'\\s*(?:number|no\\.?)?\\s*'+num+ko+'\\s*(?:'+PE_DEL+')(?:\\s*(?:karo|kar do|do|करो|कर दो|کرو|کر دو))?$','i').exec(t)||new RegExp('^(?:delete|remove)\\s+'+pg+'\\s*'+num+'$','i').exec(t),here=!m&&new RegExp('^(?:(?:yeh|ye|is|this|यह|ये|इस|یہ|اس)\\s+'+pg+ko+'\\s*(?:'+PE_DEL+')(?:\\s*(?:karo|kar do|do|करो|कर दो))?|(?:delete|remove) this page)$','i').test(t);
 if(!m&&!here)return false;const l=here?[PE.pg+1]:m[1].match(/\d+/g).map(Number),bad=l.filter(k=>k<1||k>PE.pages.length);if(bad.length){PE.reply='There is no page '+bad.join(', ')+'. This file has '+stuPl(PE.pages.length,'page')+'.';peShow();return true}
 const M=PE,n=await pePages([{op:'delete',n:l}]);if(PE===M){PE.draft='';PE.reply=n?'✓ Page '+l.join(', ')+' deleted. Undo brings it back.':'Nothing was deleted.';peShow()}return true}
const DX_ASK=['Correct the spelling','Make the wording professional','Translate to Arabic','Change the date to today','Delete this page'];
const dxAskRow=()=>PE.draft||PE.reply||PE.busy?'':`<div class="dxask">${DX_ASK.map(t=>`<button onclick="PE.draft=this.textContent;peAsk()">${t}</button>`).join('')}</div>`;

/* ---------- print from Share ---------- */
function dxPrint(gen){const A=arcDoc(),pm=A&&rdPages(A.x);stuSheetX();const l=PE.pages.filter(P=>!gen||pm&&P.ax&&pm[P.ax.i]&&pm[P.ax.i].g);if(!l.length)return toast('There is no General report in this file');return peSigReload().then(()=>spPrint(l.map(P=>({P,t:0,wpt:P.wpt,hpt:P.hpt}))))}

window.addEventListener('load',()=>setTimeout(dxDraftAsk,1500));
{const s=document.createElement('style');s.textContent=`
#pedit .dxst{flex:none;display:flex;gap:10px;align-items:flex-start;overflow-x:auto;overflow-y:hidden;padding:12px 12px 6px;background:#dfe4ec;scrollbar-width:none;-webkit-user-select:none;user-select:none}#pedit .dxst::-webkit-scrollbar{display:none}
#pedit .dxst .pg{position:relative;flex:none;width:52px}#pedit .dxst .pg.up{opacity:.25}
#pedit .dxst .t{display:block;width:52px;padding:0;border:0;background:none;cursor:pointer}#pedit .dxst .c{display:flex;align-items:center;justify-content:center;width:52px;height:68px;box-sizing:border-box;border-radius:8px;background:#fff;border:2px solid #fff;overflow:hidden;box-shadow:0 1px 4px rgba(20,33,61,.18)}#pedit .dxst .c canvas{max-width:100%;max-height:100%;display:block}
#pedit .dxst .on .c{border-color:#f6a821;box-shadow:0 0 0 2px rgba(246,168,33,.35)}#pedit .dxst em{display:block;text-align:center;font:700 11.5px/18px system-ui,sans-serif;color:#475569}#pedit .dxst .on em{color:#14213d}
#pedit .dxst .x{position:absolute;top:-9px;right:-9px;width:32px;height:32px;border:0;padding:0;background:none;color:#fff;font:800 11px/1 system-ui,sans-serif;cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:1}#pedit .dxst .x:before{content:'';position:absolute;inset:6px;border-radius:50%;background:#b42318;box-shadow:0 0 0 2px #fff;z-index:-1}
#pedit .dxst .add{flex:none;width:52px;height:68px;border:2px dashed #8a97ab;border-radius:8px;background:rgba(255,255,255,.55);color:#14213d;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font:700 11.5px system-ui,sans-serif;cursor:pointer}
.dxfly{position:fixed;z-index:100020;pointer-events:none;transform:scale(1.12) rotate(-2deg);border-radius:8px;overflow:hidden;background:#fff;box-shadow:0 14px 34px rgba(15,23,42,.4)}.dxfly canvas,.dxfly img{width:100%;height:auto;display:block}#pgg .up{opacity:.25}
#pedit .dxh small .un{color:#ffc44d;font-weight:700}#pedit .pfloat button:disabled{opacity:.35}#pedit .pfloat svg{width:20px;height:20px;display:block;margin:0 auto}#pedit .pfloat .fl svg{transform:scaleX(-1)}
body:has(#pedit) #toast{bottom:calc(158px + env(safe-area-inset-bottom))!important}
.stutwo>button:only-child{grid-column:1/-1}.stutwo .go{background:linear-gradient(135deg,#ffc44d,#f6a821)!important;border-color:transparent!important;color:#14213d!important}
#pedit .dxask{display:flex;gap:7px;overflow-x:auto;scrollbar-width:none;padding-bottom:8px}#pedit .dxask::-webkit-scrollbar{display:none}#pedit .dxask button{flex:none;border:1px solid #e6e1d6;background:#fff;color:#14213d;border-radius:99px;padding:0 14px;min-height:40px;font:650 13px system-ui,sans-serif;cursor:pointer}
@media print{.dxfly{display:none}}`;document.head.appendChild(s)}
