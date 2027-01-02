/* Documents in the cloud: the files of Document Studio and the files of Ready reports, kept in his own private account, so a lost phone or a deleted app loses nothing.
   Only when he switched it on (Premium). Every file is one item: 'd_<id>' = document, 'a_<id>' = ready report. The index 'docs' says what is there:
   {m:{key:{v:version, n:parts, at, del}}, folds:[folders]}; the parts are 'q_<key>_<i>'. What was the same on both sides last time is remembered in IndexedDB beside
   the files themselves: when the phone loses its data it loses this memory too, so an empty phone can never delete anything in the cloud. */
const DC={max:40,total:700,left:0,big:0,ask:false};
const dcOn=()=>{try{return PREM.on&&!!CL.user&&localStorage.getItem('az_dcs')===CL.user.uid}catch(e){return false}};
function dcSet(on){try{localStorage.setItem('az_dcs',on&&CL.user?CL.user.uid:'0')}catch(e){}if($('modal')&&!$('modal').classList.contains('hidden')&&$('clbox'))openCloud(true);if(R.v==='studio')render();if(on){toast('Your documents are being saved in your account');clSync(true)}else toast('Documents stay only on this phone from now on')}
/* a new or emptied phone: his account already holds documents, so they are brought back without asking again */
async function dcWake(){let v=null;try{v=localStorage.getItem('az_dcs')}catch(e){return}if(v!=null&&v!=='0'&&!dcOn()&&CL.user&&v!==CL.user.uid)v=null;if(v!=null||!PREM.on||!CL.user||SHARE)return;const{doc,getDoc}=CL.fb.fs,d=await getDoc(doc(CL.fb.db,'users',CL.user.uid,'data','docs'));if(d.exists()&&Object.values(d.data().m||{}).some(x=>!x.del))localStorage.setItem('az_dcs',CL.user.uid)}
/* a change in the documents: tell the cloud when it is quiet */
function dcKick(){if(dcOn()&&CL.user&&!SHARE)cloudKick()}
const dcVer=(e)=>(e.at||0)+'.'+shHash([e.name,e.f||'',e.k||'',e.no||'',e.total||'',e.form||''].join('|')),dcAt=v=>+String(v||'0').split('.')[0]||0;
async function dcSync(){if(!dcOn()||!CL.user||SHARE)return 0;const fb=CL.fb,{doc,getDoc,setDoc,runTransaction,writeBatch}=fb.fs,U=CL.user.uid,ref=k=>doc(fb.db,'users',U,'data',k),ix=ref('docs'),MEM='dcs:'+U;
 const s0=await getDoc(ix),cloud=s0.exists()?s0.data():{m:{},folds:[]},M=cloud.m||{};let mem=(await IDB.get(MEM))||{m:{},folds:null};if(!s0.exists())mem={m:{},folds:null};const B=mem.m;let got=0,put=0;DC.big=0;
 const keep=()=>IDB.set(MEM,mem),index=ch=>runTransaction(fb.db,async tx=>{const d=await tx.get(ix),o=d.exists()?d.data():{m:{},folds:[]};o.m=o.m||{};ch(o);tx.set(ix,o)});
 const wipe=async(key,a,b)=>{for(let i=a;i<b;i+=100){const w=writeBatch(fb.db);for(let k=i;k<Math.min(b,i+100);k++)w.delete(ref('q_'+key+'_'+k));await w.commit()}};
 const L=new Map(),list=await pdfList(),say=t=>{CL.msg=t;clUI()};/* converted files stay on this phone until he sends them himself */list.filter(e=>!e.local).forEach(e=>L.set('d_'+e.id,{v:dcVer(e),e}));
 const arcs=new Map();S.projects.forEach(p=>((p.reports||{}).arch||[]).forEach(a=>arcs.set(a.id,a)));for(const id of arcs.keys()){const r=await IDB.get('arc:'+id);if(r&&r.bytes)L.set('a_'+id,{v:(r.at||1)+'.a',arc:1})}
 let used=Object.values(M).reduce((n,x)=>n+(x.del?0:x.n||0),0);
 const up=async(key,l)=>{const id=key.slice(2);let o;if(l.arc){const r=await IDB.get('arc:'+id);o={at:r.at,b:b64(r.bytes)}}else{const d=await IDB.get('pdf:'+id);if(!d||!d.pages&&!d.bytes)return;const{th,...e}=l.e;o={e:{...l.e,th:th&&th.length<40000?th:''},d:d.bytes?{...d,bytes:b64(d.bytes),_b:1}:d}}
  const str=JSON.stringify(o),n=Math.ceil(str.length/300000),old=M[key]&&!M[key].del?M[key].n:0;if(n>DC.max||used-old+n>DC.total){DC.big++;return}
  for(let i=0;i<n;i++)await setDoc(ref('q_'+key+'_'+i),{v:l.v,i,s:str.slice(i*300000,(i+1)*300000)});await index(x=>{x.m[key]={v:l.v,n,at:Date.now()}});if(old>n)await wipe(key,n,old);used+=n-old;B[key]=l.v;await keep();put++};
 const down=async(key,c)=>{let str='';for(let i=0;i<c.n;i++){const d=await getDoc(ref('q_'+key+'_'+i));if(!d.exists()||d.data().v!==c.v)return;str+=d.data().s}const o=JSON.parse(str),id=key.slice(2),un=x=>Uint8Array.from(atob(x),q=>q.charCodeAt(0)).buffer;
  if(key[0]==='a'){await IDB.set('arc:'+id,{at:o.at,bytes:un(o.b)});try{ARC_TH.delete(id);ARC_OK.delete(id)}catch(e){}}
  else{const d=o.d;if(d._b){d.bytes=un(d.bytes);delete d._b}const now=await pdfList();await IDB.tx('kv','readwrite',q=>{q.put(d,'pdf:'+id);q.put([o.e,...now.filter(x=>x.id!==id)].sort((a,b)=>b.at-a.at),'pdfdocs')});STD.docs=null}B[key]=c.v;await keep();got++};
 /* the folders: rows that are matched one by one, like the other lists */
 const F=(await IDB.get('docfolds'))||[],CF=cloud.folds||[],nf=merge3(mem.folds||undefined,F,CF,true,'');if(!same(nf,F)){await IDB.set('docfolds',nf);STD.docs=null}if(!same(nf,CF)||!s0.exists())await index(o=>{o.folds=nf});mem.folds=nf;await keep();
 const keys=[...new Set([...L.keys(),...Object.keys(M),...Object.keys(B)])],todo=[];for(const key of keys){const l=L.get(key),c=M[key],b=B[key],open=PE&&PE.doc&&'d_'+PE.doc.id===key;if(open)continue;const live=c&&!c.del;
  if(l&&live){if(l.v===c.v){if(b!==c.v)B[key]=c.v;continue}if(l.v===b)todo.push([1,key,c]);else if(c.v===b||key[0]==='a'&&dcAt(l.v)>=dcAt(c.v))todo.push([0,key,l]);else/* changed on both phones: nothing is lost, the one from here stays as a file of its own */todo.push([1,key,c,key[0]==='d'?l.e:null])}
  else if(l){/* deleted on another phone: only when nothing was changed here since */if(c&&c.del&&b&&l.v===b)todo.push([2,key]);else todo.push([0,key,l])}
  else if(live){/* gone here: he deleted it, but only when this phone really had this version */if(b&&b===c.v&&!arcs.has(key.slice(2))&&!await IDB.get((key[0]==='d'?'pdf:':'arc:')+key.slice(2)))todo.push([3,key,c]);else if(key[0]==='d'||arcs.has(key.slice(2)))todo.push([1,key,c])}
  else if(b)delete B[key]}
 await keep();let i=0;for(const[w,key,x,mine]of todo){i++;if(todo.length>2||w<2)say((w===1?'Bringing back':'Saving')+' documents: '+i+' of '+todo.length);if(!dcOn()||!CL.user)break;
  if(w===0)await up(key,x);else if(w===1){if(mine){const d=await IDB.get('pdf:'+mine.id),n=uid(),name=mine.name+' (this phone)';if(d)await IDB.tx('kv','readwrite',q=>{q.put({...d,id:n,name},'pdf:'+n);q.put([{...mine,id:n,name},...list.filter(e=>e.id!==n)],'pdfdocs')})}await down(key,x)}
  else if(w===2){const id=key.slice(2);if(key[0]==='d'){const now=await pdfList();await IDB.set('pdfdocs',now.filter(q=>q.id!==id));await IDB.set('pdf:'+id,null);STD.docs=null;got++}delete B[key];await keep()}
  else{await index(o=>{o.m[key]={del:1,at:Date.now()}});await wipe(key,0,x.n);delete B[key];await keep()}}
 try{localStorage.setItem('az_dct',String(Date.now()))}catch(e){}if(got&&R.v==='studio'){STD.docs=null;render()}CL.msg=[got&&plu(got,'document')+' brought back',put&&plu(put,'document')+' saved',DC.big&&plu(DC.big,'big document')+' only on this phone'].filter(Boolean).join(' · ')||'Up to date';return got}
/* the line that offers it, in Files and in the cloud window */
const dcAsk=()=>{let no=0;try{no=localStorage.getItem('az_dcs')}catch(e){}return PREM.on&&CL.user&&no!=='0'&&!dcOn()&&(STD.docs||[]).length?`<div class="dcask"><b>Keep your documents safe too?</b><small>Your files are only on this phone now. Keep a private copy in your own cloud account, so they come back when the phone is lost or the app is deleted.</small><div><button class="btn btn-a" onclick="dcSet(1)">Yes, keep them safe</button><button class="btn" onclick="dcSet(0)">Not now</button></div></div>`:''};
{const s=document.createElement('style');s.textContent='.dcask{display:grid;gap:7px;border:1px solid #fcd34d;background:#fffbeb;border-radius:18px;padding:13px 14px;color:#14202e}.dcask small{font-size:12.5px;color:#57534e;line-height:1.45}.dcask>div{display:flex;gap:8px;flex-wrap:wrap}.dcask .btn-a{flex:1}';document.head.appendChild(s)}
