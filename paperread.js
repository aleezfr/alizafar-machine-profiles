/* ===== Reports: reads papers on the phone itself (no internet, no AI) =====
   1) prFit   lays a blank paper over a filled page and says how well the printing agrees
   2) prWords reads the PRINTED words of a page
   3) prPlaces turns the printed labels into writing places
   4) prPen   lifts only the pen writing off a filled page, laid out for the blank paper */
const PR_W=880;
const prLoad=src=>rpLoadImg(src);
function prGray(img,W){const c=document.createElement('canvas');c.width=W;c.height=Math.round(img.height*W/img.width);const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);const d=x.getImageData(0,0,c.width,c.height).data,w=c.width,h=c.height;c.width=c.height=1;return{d,w,h}}
/* mean brightness around every pixel, so shadows and grey paper do not count as ink */
function prMean(g,w,h,r){const I=new Float64Array((w+1)*(h+1)),o=new Float32Array(w*h);for(let y=0;y<h;y++){let s=0;for(let x=0;x<w;x++){s+=g[y*w+x];I[(y+1)*(w+1)+x+1]=I[y*(w+1)+x+1]+s}}
 for(let y=0;y<h;y++){const e=Math.max(0,y-r)*(w+1),f=Math.min(h,y+r+1)*(w+1);for(let x=0;x<w;x++){const a=Math.max(0,x-r),b=Math.min(w,x+r+1);o[y*w+x]=(I[f+b]-I[e+b]-I[f+a]+I[e+a])/((b-a)*(f-e)/(w+1))}}return o}
/* is this pixel coloured pen (blue, red, green) and not black print? */
const prHue=(r,g,b)=>{const M=Math.max(r,g,b),m=Math.min(r,g,b);return M-m>26&&(M-m)/(M||1)>.16&&(r*.3+g*.59+b*.11)<205&&!(r>g&&g>b&&r-b<60)};
/* black and white map of the ink. what: '' everything, 'print' without coloured pen */
function prInk(img,W,what){const{d,w,h}=prGray(img,W),n=w*h,g=new Float32Array(n);for(let k=0,q=0;k<n;k++,q+=4)g[k]=d[q]*.3+d[q+1]*.59+d[q+2]*.11;const a=prMean(g,w,h,Math.round(W/40)),m=new Uint8Array(n),o=new Uint8Array(n);
 for(let k=0,q=0;k<n;k++,q+=4)m[k]=(g[k]<a[k]-26||g[k]<70)&&!(what==='print'&&prHue(d[q],d[q+1],d[q+2]))?1:0;
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const k=y*w+x;if(m[k]&&m[k-1]+m[k+1]+m[k-w]+m[k+w]+m[k-w-1]+m[k-w+1]+m[k+w-1]+m[k+w+1]>=2)o[k]=1}return{m:o,w,h}}
/* for every pixel the nearest ink pixel: distance and where */
function prNear(I,cap){const{m,w,h}=I,n=w*h,d=new Float32Array(n).fill(cap),at=new Int32Array(n).fill(-1);for(let k=0;k<n;k++)if(m[k]){d[k]=0;at[k]=k}
 const go=(k,x,y,j)=>{const a=at[j];if(a<0)return;const e=Math.hypot(a%w-x,(a/w|0)-y);if(e<d[k]){d[k]=e;at[k]=a}};
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*w+x;if(!d[k])continue;if(x)go(k,x,y,k-1);if(y){go(k,x,y,k-w);if(x)go(k,x,y,k-w-1);if(x<w-1)go(k,x,y,k-w+1)}}
 for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const k=y*w+x;if(!d[k])continue;if(x<w-1)go(k,x,y,k+1);if(y<h-1){go(k,x,y,k+w);if(x)go(k,x,y,k+w-1);if(x<w-1)go(k,x,y,k+w+1)}}
 return{d,at}}
function prPts(I,n,edge){const l=[],{m,w,h}=I;for(let k=0;k<w*h;k++)if(m[k]){const x=k%w,y=k/w|0;if(x>w*.02&&x<w*.98&&y>h*.02&&y<h*.98)l.push(k)}const st=Math.max(1,l.length/n),o=[];for(let a=0;a<l.length;a+=st){const k=l[a|0];o.push((k%w-w/2)/w,((k/w|0)-h/2)/w)}return o}
/* where a point of the blank lands on the filled page. Units: page widths from the page centre. M has 8 numbers (tilt, scale, perspective) */
const prMap=(M,x,y)=>{const z=1+M[6]*x+M[7]*y;let X=(M[0]*x+M[1]*y+M[2])/z,Y=(M[3]*x+M[4]*y+M[5])/z;if(M.g){const u=Math.max(0,Math.min(PR_GX-1.001,(x+.5)*PR_GX-.5)),v=Math.max(0,Math.min(PR_GY-1.001,(y/PR_AR+.5)*PR_GY-.5)),a=u|0,b=v|0,f=u-a,g=v-b,k=(b*PR_GX+a)*2,q=k+PR_GX*2,G=M.g;
 X+=(G[k]*(1-f)+G[k+2]*f)*(1-g)+(G[q]*(1-f)+G[q+2]*f)*g;Y+=(G[k+1]*(1-f)+G[k+3]*f)*(1-g)+(G[q+1]*(1-f)+G[q+3]*f)*g}return[X,Y]};
/* a paper is never perfectly flat in a scan: small local shifts on a grid, taken from the printing around each knot */
const PR_GX=9,PR_GY=13,PR_AR=1.42;
function prBend(P,N,w,h,M){const n=PR_GX*PR_GY,near=Array.from({length:n},()=>[]);M.g=new Float64Array(n*2);
 for(let i=0;i<P.length;i+=2){const cu=(P[i]+.5)*PR_GX-.5,cv=(P[i+1]/PR_AR+.5)*PR_GY-.5;for(let b=Math.max(0,Math.ceil(cv-.9));b<=Math.min(PR_GY-1,cv+.9);b++)for(let c=Math.max(0,Math.ceil(cu-.9));c<=Math.min(PR_GX-1,cu+.9);c++)near[b*PR_GX+c].push(i)}
 for(const R of[8,3]){const S=new Float64Array(n*3);
  near.forEach((l,j)=>{if(l.length<25)return;const st=Math.max(1,l.length/260),Q=[];for(let q=0;q<l.length;q+=st){const i=l[q|0],[X,Y]=prMap(M,P[i],P[i+1]);Q.push(X*w+w/2,Y*w+h/2)}
   const at=(dx,dy)=>{let s=0;for(let q=0;q<Q.length;q+=2){const u=Math.round(Q[q]+dx),v=Math.round(Q[q+1]+dy);s+=u>=0&&v>=0&&u<w&&v<h?Math.min(4,N.d[v*w+u]):4}return s/(Q.length/2)};
   const zero=at(0,0);let best=zero,bx=0,by=0;for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){const e=at(dx,dy)+Math.hypot(dx,dy)*.02;if(e<best){best=e;bx=dx;by=dy}}
   /* sure only when the printing really falls into place there */
   S[j*3]=bx/w;S[j*3+1]=by/w;S[j*3+2]=Math.max(0,1.6-best)*Math.min(1,l.length/120)});
  const G=new Float64Array(n*2);for(let j=0;j<n;j++){const c=j%PR_GX,b=j/PR_GX|0;let X=0,Y=0,W=.02;for(let q=-2;q<3;q++)for(let r=-2;r<3;r++){const e=c+r,f=b+q;if(e<0||f<0||e>=PR_GX||f>=PR_GY)continue;const o=(f*PR_GX+e)*3,t=S[o+2]*(q||r?.22/(q*q+r*r):1);X+=S[o]*t;Y+=S[o+1]*t;W+=t}G[j*2]=X/W;G[j*2+1]=Y/W}
  for(let j=0;j<n*2;j++)M.g[j]+=G[j]}return M}
function prCost(P,N,w,h,M,cap){let s=0,n=P.length/2;for(let i=0;i<P.length;i+=2){const z=1+M[6]*P[i]+M[7]*P[i+1],u=Math.round((M[0]*P[i]+M[1]*P[i+1]+M[2])/z*w+w/2),v=Math.round((M[3]*P[i]+M[4]*P[i+1]+M[5])/z*w+h/2);s+=u>=0&&v>=0&&u<w&&v<h?Math.min(cap,N.d[v*w+u]):cap}return s/n}
function prSolve(A,b){const n=b.length;for(let i=0;i<n;i++){let p=i;for(let r=i+1;r<n;r++)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;[A[i],A[p]]=[A[p],A[i]];[b[i],b[p]]=[b[p],b[i]];if(Math.abs(A[i][i])<1e-12)return null;for(let r=i+1;r<n;r++){const f=A[r][i]/A[i][i];for(let c=i;c<n;c++)A[r][c]-=f*A[i][c];b[r]-=f*b[i]}}
 for(let i=n-1;i>=0;i--){for(let c=i+1;c<n;c++)b[i]-=A[i][c]*b[c];b[i]/=A[i][i]}return b}
/* one step of pulling the blank's printing onto the nearest printing of the page */
function prPull(P,N,w,h,M,reach,free){const n=free,A=Array.from({length:n},()=>new Float64Array(n)),b=new Float64Array(n);let cnt=0;
 for(let i=0;i<P.length;i+=2){const x=P[i],y=P[i+1],z=1+M[6]*x+M[7]*y,X=(M[0]*x+M[1]*y+M[2])/z,Y=(M[3]*x+M[4]*y+M[5])/z,u=Math.round(X*w+w/2),v=Math.round(Y*w+h/2);if(u<0||v<0||u>=w||v>=h)continue;const k=v*w+u,a=N.at[k];if(a<0||N.d[k]>reach)continue;cnt++;
  const ex=(a%w-w/2)/w-X,ey=((a/w|0)-h/2)/w-Y,W=1/(1+Math.pow(N.d[k]/2,2)),jx=[x/z,y/z,1/z,0,0,0,-X*x/z,-X*y/z],jy=[0,0,0,x/z,y/z,1/z,-Y*x/z,-Y*y/z];
  for(let r=0;r<n;r++){b[r]+=W*(jx[r]*ex+jy[r]*ey);for(let c=0;c<n;c++)A[r][c]+=W*(jx[r]*jx[c]+jy[r]*jy[c])}}
 if(cnt<200)return null;for(let r=0;r<n;r++)A[r][r]+=r>5?1e-3*cnt:1e-9;const s=prSolve(A.map(r=>[...r]),[...b]);if(!s)return null;const O=[...M];s.forEach((q,r)=>O[r]+=q);return O}
const PR_C=new Map();
/* a short name for a picture: its size, its end and small samples from all over it */
const prKey=s=>{let k=s.length+'|'+s.slice(-24)+'|';for(let i=1;i<17;i++)k+=s.substr(s.length*i/17|0,3);return k};
async function prPrep(src,what){const k=what+prKey(src);if(PR_C.has(k))return PR_C.get(k);const img=await prLoad(src),L=[[220,10],[440,8],[PR_W,8]].map(([W,cap])=>{const I=prInk(img,W,what);return{W,cap,I,w:I.w,h:I.h,N:what?null:prNear(I,cap),P:what?prPts(I,W===220?1500:W===440?3000:7000):null}}),o={L,all:what?prPts(L[2].I,24000):null};PR_C.set(k,o);if(PR_C.size>10)PR_C.delete(PR_C.keys().next().value);return o}
/* blank paper on filled page: {M, cov: share of the blank's printing found on the page, low: the worst part of the page} */
async function prFit(blank,page){const B=await prPrep(blank,'print'),S=await prPrep(page,'');let M=null;
 for(let l=0;l<3;l++){const{cap,w,h,N}=S.L[l],P=B.L[l].P;if(P.length<400)return{cov:0,low:0,M:[1,0,0,0,1,0,0,0]};
  if(!M){let best=1e9;const Q=P.filter((_,i)=>(i>>1)%3===0);for(let r=-3;r<=3;r+=.75)for(const s of[.92,.95,.98,1,1.02,1.05,1.08]){const a=s*Math.cos(r*Math.PI/180),b=s*Math.sin(r*Math.PI/180);for(let x=-15;x<=15;x+=3)for(let y=-18;y<=18;y+=3){const T=[a,-b,x/w,b,a,y/w,0,0],c=prCost(Q,N,w,h,T,cap);if(c<best){best=c;M=T}}}}
  let c=prCost(P,N,w,h,M,cap);for(let it=0;it<25;it++){const T=prPull(P,N,w,h,M,it<8?cap-.5:cap*.6,l===2&&it>4?8:6);if(!T)break;const e=prCost(P,N,w,h,T,cap);if(e<c-1e-5){M=T;c=e}else if(it>8)break}}
 {const T=[...M];M=T;prBend(B.L[2].P,S.L[2].N,S.L[2].w,S.L[2].h,M)}
 const{w,h,N}=S.L[2],bh=B.L[2].h/B.L[2].w,by=Array.from({length:24},()=>[0,0]);let hit=0,fine=0;const P=B.all;
 for(let i=0;i<P.length;i+=2){const[X,Y]=prMap(M,P[i],P[i+1]),u=Math.round(X*w+w/2),v=Math.round(Y*w+h/2),ok=u>=0&&v>=0&&u<w&&v<h&&N.d[v*w+u]<=2.3;if(ok&&N.d[v*w+u]<=1.2)fine++;const q=by[Math.min(23,Math.max(0,Math.floor((P[i+1]/bh+.5)*24)))];q[1]++;if(ok){q[0]++;hit++}}
 const bands=by.filter(q=>q[1]>P.length/2*.012).map(q=>q[0]/q[1]);return{M,cov:hit/(P.length/2),low:Math.min(...bands),fine:fine/(P.length/2)}}
/* the filled page redrawn in the frame of the blank paper (ow x oh pixels) */
function prWarp(img,M,ow,oh){const W=Math.min(1700,Math.max(img.width,ow)),{d,w,h}=prGray(img,W),o=new Uint8ClampedArray(ow*oh*4).fill(255);
 for(let y=0;y<oh;y++)for(let x=0;x<ow;x++){const[X,Y]=prMap(M,(x+.5-ow/2)/ow,(y+.5-oh/2)/ow),u=X*w+w/2-.5,v=Y*w+h/2-.5,a=Math.floor(u),b=Math.floor(v);if(a<0||b<0||a>=w-1||b>=h-1)continue;const f=u-a,g=v-b,p=(b*w+a)*4,q=p+w*4,k=(y*ow+x)*4;for(let c=0;c<3;c++)o[k+c]=(d[p+c]*(1-f)+d[p+4+c]*f)*(1-g)+(d[q+c]*(1-f)+d[q+4+c]*f)*g}return o}
/* ---- the printed words of a page: Tesseract, kept inside the app, works without internet ---- */
let PR_OCR=null,PR_IDLE=0;const PR_WC=new Map();
function prOcr(){return PR_OCR=PR_OCR||(async()=>{if(!window.Tesseract)await new Promise((s,j)=>{const t=document.createElement('script');t.src='ocr/tesseract.min.js';t.onload=s;t.onerror=()=>j(new Error('The page reader could not load (internet needed the first time)'));document.head.appendChild(t)});
 const at=new URL('ocr/',location.href).href,w=await Tesseract.createWorker('eng',1,{workerPath:at+'worker.min.js',corePath:at+'core.wasm.js',langPath:at.slice(0,-1),gzip:true,cacheMethod:'none',workerBlobURL:false,errorHandler:e=>console.error(e)});await w.setParameters({tessedit_pageseg_mode:'11'});return w})().catch(e=>{PR_OCR=null;throw e})}
/* the reader takes memory: let it go when it was not used for a while */
function prRest(){clearTimeout(PR_IDLE);PR_IDLE=setTimeout(()=>{const p=PR_OCR;PR_OCR=null;if(p)p.then(w=>w.terminate()).catch(()=>{})},60000)}
/* the words of a page are read once and stay on this device, so the next month is quick; the newest 200 pages are kept */
let PR_KP=null;const prKeys=async()=>PR_KP=PR_KP||(await IDB.get('ocr:list').catch(()=>null))||[];
async function prKept(k){try{return(await prKeys()).includes(k)?await IDB.get('ocr:'+k):null}catch(e){return null}}
async function prKeep(k,o){try{const l=await prKeys();if(l.includes(k))return;await IDB.set('ocr:'+k,o);l.push(k);while(l.length>200){const old='ocr:'+l.shift();await IDB.tx('kv','readwrite',s=>s.delete(old))};await IDB.set('ocr:list',l)}catch(e){}}
/* colour: keep coloured print (the red headings of a clean paper); without it coloured ink counts as handwriting */
async function prWords(src,colour){const k=(colour?'c':'')+prKey(src);if(PR_WC.has(k)){const o=PR_WC.get(k);PR_WC.delete(k);PR_WC.set(k,o);return o}const kept=await prKept(k);if(kept){PR_WC.set(k,kept);return kept}const img=await prLoad(src),{d,w,h}=prGray(img,1700),c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),o=x.createImageData(w,h);
 for(let i=0;i<w*h*4;i+=4){const v=!colour&&prHue(d[i],d[i+1],d[i+2])?255:d[i]*.3+d[i+1]*.59+d[i+2]*.11;o.data[i]=o.data[i+1]=o.data[i+2]=v;o.data[i+3]=255}x.putImageData(o,0,0);
 clearTimeout(PR_IDLE);const t=await prOcr(),r=await t.recognize(c,{},{blocks:true,text:false});prRest();c.width=c.height=1;const out=[];(r.data.blocks||[]).forEach(b=>b.paragraphs.forEach(p=>p.lines.forEach(l=>{const g=l.words.filter(q=>/[A-Za-z0-9]/.test(q.text)).map(q=>({t:q.text,c:q.confidence,x:q.bbox.x0/w,y:q.bbox.y0/h,w:(q.bbox.x1-q.bbox.x0)/w,h:(q.bbox.y1-q.bbox.y0)/h}));if(g.length)out.push(g)})));
 PR_WC.set(k,out);if(PR_WC.size>120)PR_WC.delete(PR_WC.keys().next().value);prKeep(k,out);return out}
/* ---- writing lines of a form (dotted or solid), found by following them across the page ---- */
function prLines(I){const{m,w,h}=I,seen=new Uint8Array(w*h),out=[],reach=Math.round(w*.012);const thin=(x,y)=>{let t=1;while(t<6&&y-t>=0&&m[(y-t)*w+x])t++;let u=1;while(u<6&&y+u<h&&m[(y+u)*w+x])u++;return t+u-1<=4};
 for(let x0=0;x0<w;x0++)for(let y0=2;y0<h-2;y0++){if(!m[y0*w+x0]||seen[y0*w+x0]||!thin(x0,y0))continue;let x=x0,y=y0,n=1,sl=0;const xs=[y0*w+x0];
   while(true){let hit=-1;for(let dx=1;dx<=reach&&hit<0;dx++){if(x+dx>=w)break;const e=y+sl*dx;for(const dy of[0,1,-1]){const yy=Math.round(e)+dy;if(yy<0||yy>=h)continue;const k=yy*w+x+dx;if(m[k]&&thin(x+dx,yy)){hit=k;break}}}if(hit<0)break;const nx=hit%w,ny=hit/w|0;x=nx;y=ny;n++;xs.push(hit);if(x-x0>w*.05)sl=Math.max(-.05,Math.min(.05,(y-y0)/(x-x0)))}
   if(x-x0>w*.03&&n>(x-x0)*.22){let near=0;xs.forEach(k=>{for(let d=-3;d<4;d++){const j=k+d*w;if(j>=0&&j<w*h)seen[j]=1}for(const d of[-5,-6,-7,5,6,7]){const j=k+d*w;if(j>=0&&j<w*h)near+=m[j]}});if(near<xs.length*.9)out.push({x:x0/w,x1:x/w,y:y0/h,y1:y/h})}else seen[y0*w+x0]=1}
 /* pen crossings and weak print break a line: join its pieces */
 out.sort((a,b)=>a.x-b.x);for(let i=0;i<out.length;i++){const a=out[i];if(!a)continue;for(let j=i+1;j<out.length;j++){const b=out[j];if(!b||b.x<a.x1-.004)continue;if(b.x-a.x1>.1)break;const sl=(a.y1-a.y)/(a.x1-a.x),q=a.y1+(a.x1-a.x>.08?sl*(b.x-a.x1):0);if(Math.abs(q-b.y)<.0032){a.x1=b.x1;a.y1=b.y1;out[j]=null;j=i}}}
 return out.filter(l=>l&&l.x1-l.x>.1)}
/* small spelling mistakes of the reader are allowed */
function prNearly(a,b){a=a.toLowerCase().replace(/[^a-z]/g,'');if(a===b)return true;const n=a.length,m=b.length;if(m<5||Math.abs(n-m)>2)return false;let p=Array.from({length:m+1},(_,i)=>i);for(let i=1;i<=n;i++){const q=[i];for(let j=1;j<=m;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=q}return p[m]<=(m>8?3:m>6||m===6&&n===6?2:1)}
const PR_LAB=[['period',['period']],['date',['date']],['reg',['region','area']],['loc',['location','site']],['brand',['brand','manufacturer','make']],['model',['model']],['serial',['serial']],['mach',['machine','device','equipment']],['note',['works','description','diagnosis','remarks','remark','comments','notes','recommendation','recommendations']],['fault',['fault']],['name',['name']],['sign',['sign','signature']],['from',['from']],['to',['to']]];
/* the printed labels of a form become writing places. All numbers are parts of the page */
async function prPlaces(src,words){const img=await prLoad(src),W=1240,I=prInk(img,W,'print'),{m,w,h}=I,L=prLines(I),out=[],G=words||await prWords(src),ar=h/w;
 const lh=(()=>{const a=G.flat().filter(q=>q.c>85&&/^[A-Z][a-z]{3,}/.test(q.t)).map(q=>q.h).sort((p,q)=>p-q);return a.length?a[a.length>>1]:.011})();
 /* headings of the two signing sides */
 const all=G.map(g=>({t:g.map(q=>q.t).join(' '),x:g[0].x,y:g[0].y,r:Math.max(...g.map(q=>q.x+q.w)),b:Math.max(...g.map(q=>q.y+q.h)),g}));
 const cust=all.filter(l=>l.y>.45&&/customer|client|acceptance/i.test(l.t)).pop(),rep=all.filter(l=>l.y>.45&&l!==cust&&(/represent|technician|engineer|contractor/i.test(l.t)||cust&&/systems|company/i.test(l.t)&&Math.abs(l.y-cust.y)<.04)).pop();
 const mid=l=>(l.x+l.r)/2,top=Math.min(...[cust,rep].filter(Boolean).map(l=>l.y),1),cut=cust&&rep?(mid(cust)+mid(rep))/2:cust?(mid(cust)>.5?.5:1.01):-1,custLeft=cust&&(!rep||mid(cust)<mid(rep));
 const labs=[];all.forEach(l=>{for(let i=0;i<l.g.length;i++){const q=l.g[i],one=q.t.split(/[\/:]/)[0]||q.t,k=q.c>20&&PR_LAB.find(x=>x[1].some(v=>prNearly(one,v)));if(!k||i&&!/:$/.test(l.g[i-1].t)&&!(i===1&&/^[\W\d]*$/.test(l.g[0].t))&&!(k[0]==='from'))continue;
   if(k[0]==='name'&&/project|machine|device/i.test(l.t))continue;labs.push({k:k[0],x:q.x,y:q.y,h:q.h,r:k[0]==='to'?q.x+q.w:l.r,t:l.t});break}});
 const inkIn=(x0,y0,x1,y1)=>{let n=0;for(let y=Math.max(0,Math.round(y0*h));y<Math.min(h,y1*h);y++)for(let x=Math.max(0,Math.round(x0*w));x<Math.min(w,x1*w);x++)n+=m[y*w+x];return n};
 /* how far under its label the line sits, the same for every row of a block (a tilted page shifts them all alike) */
 const ly=q=>(q.y+q.y1)/2,off=new Map();for(const g of[labs.filter(l=>l.y<top),labs.filter(l=>l.y>top&&l.x<cut),labs.filter(l=>l.y>top&&l.x>=cut)]){const b=g.filter(l=>['date','reg','loc','brand','model','serial','mach','name','sign','from','to','period','fault'].includes(l.k)),near=l=>L.filter(q=>q.x>=l.x-.01&&q.x1>l.r+.05&&q.x<l.r+.32).map(q=>ly(q)-l.y-l.h/2).filter(d=>d>-lh*1.6&&d<lh*2.4);
  const D=b.flatMap(near);let best=null,bs=-1;D.forEach(d=>{const hit=b.filter(l=>near(l).some(e=>Math.abs(e-d)<lh*.5)),f=hit.sort((p,q)=>p.y-q.y)[0],skip=f&&L.some(q=>q.x>=f.x-.01&&q.x1>f.r+.05&&q.x<f.r+.32&&ly(q)<f.y+f.h/2+d-lh*.8&&ly(q)>f.y+f.h/2+d-lh*3),n=hit.length-Math.abs(d-lh*.9)/lh*.35-(skip?1.2:0);if(n>bs){bs=n;best=d}});b.forEach(l=>off.set(l,best))}
 const place=(l,many)=>{const cy=l.y+l.h/2,right=labs.filter(o=>o!==l&&o.x>l.r&&Math.abs(o.y-l.y)<lh).reduce((a,o)=>Math.min(a,o.x),1);let c=L.filter(q=>q.x>=l.x-.01&&q.x1>l.r+.05&&q.x<right-.03&&q.x<l.r+.32&&(many?q.x>l.x+.03:off.get(l)!=null&&Math.abs(ly(q)-cy-off.get(l))<lh*.75));
   if(c.length&&!many){const q=c.sort((a,b)=>Math.abs(ly(a)-cy-off.get(l))-Math.abs(ly(b)-cy-off.get(l)))[0],y=(q.y+q.y1)/2,up=L.filter(o=>o!==q&&(o.y+o.y1)/2<y-lh*.6&&o.x<q.x1&&o.x1>q.x).reduce((a,o)=>Math.max(a,(o.y+o.y1)/2),0),t=Math.max(y-lh*2.1,up+lh*.25);return{x:Math.max(q.x,l.r<q.x1-.05?Math.min(l.r+.004,q.x+1):q.x),y:t,w:q.x1-Math.max(q.x,l.r+.004),h:y-t+lh*.15}}
   if(c.length&&many){/* a block of lines: from the first to the last, around the label */const near=c.filter(q=>Math.abs((q.y+q.y1)/2-cy)<.13).sort((a,b)=>a.y-b.y);const other=labs.filter(o=>o!==l&&o.x<l.r&&o.k!=='note');const ab=other.filter(o=>o.y<l.y).reduce((a,o)=>Math.max(a,o.y+o.h+lh*.7),0),be=other.filter(o=>o.y>l.y).reduce((a,o)=>Math.min(a,o.y-lh*.3),top);const g0=near.filter(q=>ly(q)>ab&&ly(q)<be),mx=g0.map(q=>q.x).sort((p,q)=>p-q)[g0.length>>1],g=g0.filter(q=>Math.abs(q.x-mx)<.05);if(g.length>1){const y0=(g[0].y+g[0].y1)/2,y1=(g[g.length-1].y+g[g.length-1].y1)/2,gap=(y1-y0)/(g.length-1);return{x:Math.min(...g.map(q=>q.x)),y:y0-gap*.9,w:Math.max(...g.map(q=>q.x1))-Math.min(...g.map(q=>q.x)),h:y1-y0+gap,lines:g.length}}}
   /* no line: an empty box beside or under the label */
   for(const[x,y]of[[l.r+.03,cy],[l.r+.06,cy],[l.x+.08,l.y+l.h+lh*2],[l.x+.08,l.y+l.h+lh*3.2]]){const s=prBox(I,x,y);if(s&&s.w>.08&&s.h>lh*1.1&&s.h<.4&&!(s.w>.97))return s}
   return null};
 labs.forEach(l=>{const below=l.y>top,side=!below?'':cust&&((l.x<cut)===!!custLeft)?'c':rep?'r':'';if(side==='c')return;let k=l.k;if(k==='name'){if(side!=='r')return;k='rep'}if(k==='sign')k=side==='r'?'sig':'';if(!k||k==='to'||below&&!['date','rep','sig'].includes(k))return;if(k==='from'&&labs.some(o=>o.k==='period'))return;if(k==='period'&&labs.some(o=>o.k==='to'&&Math.abs(o.y-l.y)<lh))k='from';
   const two=k==='from'&&labs.find(o=>o.k==='to'&&Math.abs(o.y-l.y)<lh);if(two){const b=place(two);if(b)out.push({k:'to',label:'to',...b})}
   const b=place(l,k==='note');if(!b||b.w<.05)return;if(k==='sig'&&side){b.y-=lh*.2;b.h+=lh*1.3}if(k==='note'&&out.some(o=>o.k==='note'&&Math.abs(o.y-b.y)<.02))return;out.push({k:k==='fault'?'text':k,label:l.t.slice(0,40),...b,...(side?{side}:{})})});
 /* a heading with only a line under it */
 if(rep&&!out.some(o=>o.side==='r')){const q=L.filter(o=>o.y>rep.b&&o.y<rep.b+.12&&o.x<rep.r&&o.x1>rep.x).sort((a,b)=>a.y-b.y)[0];if(q)out.push({k:'sig',label:'Signature',x:q.x,y:Math.max(rep.b,q.y-lh*3.4),w:q.x1-q.x,h:Math.min(q.y-rep.b,lh*3.4),side:'r'})}
 /* the customer's side stays empty; my own old name and signature are taken off too */
 const end=Math.min(1,Math.max(top+.16,...out.filter(o=>o.side).map(o=>o.y+o.h+lh*3))),sx=o=>Math.min(...labs.filter(q=>q.y>top&&((q.x<cut)===(o===cust&&custLeft||o===rep&&!custLeft))).map(q=>q.x),o.x),hd=Math.min(...[cust,rep].filter(Boolean).map(l=>l.y));
 if(cust){const e=rep?(custLeft?sx(rep)-.004:1):1,a=custLeft?0:rep?sx(cust)-.01:cust.x-.03;out.push({k:'cust',label:'Customer side',x:a,y:hd,w:e-a,h:end-hd})}
 if(rep){const a=cust?(custLeft?sx(rep)-.004:0):0,e=cust&&!custLeft?sx(cust)-.01:1;out.push({k:'mine',label:'My side',x:a,y:hd,w:e-a,h:end-hd})}
 const rp=all.find(l=>l.y<.35&&/report/i.test(l.t)),first=Math.min(...labs.map(l=>l.y),.3),tl=all.filter(l=>l.y<first-.004&&l.y>.05&&l.x<.7&&(!rp||l.y>rp.y+lh*.5||l===rp)&&!l.g.some(q=>/ppm|emergency/i.test(q.t))).map(l=>({y:l.y,big:l.g.filter(q=>q.c>(/^\W*(supporting|devices|scanner)$/i.test(q.t)?35:70)&&/[A-Za-z]{3}|[A-Z]{2}\d/.test(q.t))})).filter(l=>l.big.length);
 const nm=tl.map(l=>l.big.map(q=>q.t).join(' ').replace(/^[^A-Za-z0-9]+/,'')).filter(t=>!/project|\bname\b|^(the )?systems?$/i.test(t)),own=nm.filter(t=>!/^(maintenance )?report$/i.test(t)),word=own.find(t=>/support|devices|scanner|detector|x-?ray|report|check ?list|form\b/i.test(t)),title=/^(supporting|devices)$/i.test(word||'')||/^support\w* dev/i.test(word||'')?'Supporting Devices':word||(rp?own[0]:own.find(t=>/^[A-Z]{2,}-?\d/.test(t)))||'Maintenance Report';
 return{flds:out,title:title.slice(0,80),gen:!!(cust&&rep),labels:labs.length,lh,lines:all.map(l=>({t:l.g.filter(q=>q.c>60).map(q=>q.t).join(' '),x:l.x,y:l.y,r:l.r,b:l.b})).filter(l=>l.t.replace(/[^A-Za-z]/g,'').length>1)}}
/* the empty box around a point, bounded by printed lines */
function prBox(I,fx,fy){const{m,w,h}=I,cx=Math.round(fx*w),cy=Math.round(fy*h),at=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&m[y*w+x];if(at(cx,cy))return null;const run=(dx,dy)=>{for(let t=1;t<(dx?w:h);t++){const x=cx+dx*t,y=cy+dy*t;if(x<0||y<0||x>=w||y>=h)return null;let n=0;for(let o=-6;o<=6;o++)if(dx?at(x,y+o)||at(x+dx,y+o):at(x+o,y)||at(x+o,y+dy))n++;if(n>=9)return dx?x:y}return null},l=run(-1,0),r=run(1,0),u=run(0,-1),d=run(0,1);return l==null||r==null||u==null||d==null?null:{x:(l+3)/w,y:(u+3)/h,w:(r-l-6)/w,h:(d-u-6)/h}}
/* ---- the pen writing of a filled page, laid out for the blank paper ----
   gives {img: clear picture with only the pen writing, list: one entry per stroke group, ink: pen colour, left: writing in black that was not taken} */
async function prPen(page,blank,M,ow,oh){const img=await prLoad(page),bl=blank&&await prLoad(blank);ow=ow||(bl?bl.width:1240);oh=oh||(bl?bl.height:Math.round(ow*img.height/img.width));const n=ow*oh,d=prWarp(img,M||[1,0,0,0,1,0,0,0],ow,oh),g=new Float32Array(n);for(let k=0,q=0;k<n;k++,q+=4)g[k]=d[q]*.3+d[q+1]*.59+d[q+2]*.11;const a=prMean(g,ow,oh,Math.round(ow/40)),seed=new Uint8Array(n),mask=new Uint8Array(n);let hue=0;
 for(let k=0,q=0;k<n;k++,q+=4)if(g[k]<a[k]-22&&prHue(d[q],d[q+1],d[q+2])){seed[k]=1;hue++}
 let near=null;if(bl){const I=prInk(bl,ow,'');near=prNear(I,9).d}
 /* writing that is not printed on the blank, whatever its colour */
 const extra=new Uint8Array(n);let left=0;if(near)for(let k=0;k<n;k++)if(near[k]>3.2&&g[k]<a[k]-60&&g[k]<140)extra[k]=1;
 const dark=hue<ow*.35;if(dark&&near)for(let k=0;k<n;k++)seed[k]=extra[k]?1:near[k]>1.4&&g[k]<a[k]-30?2:0;
 /* pale or tiny bits (a dash, a dot, a thin stroke) lose their colour in a photo: near the coloured writing, everything that is not printed on the blank is pen too */
 if(!dark&&near){const zone=new Uint8Array(n),zx=Math.round(ow*.022),zy=Math.round(ow*.009),row=new Uint8Array(n);for(let y=0;y<oh;y++)for(let x=0,l=-1e9;x<ow;x++){const k=y*ow+x;if(seed[k])l=x;if(x-l<=zx)row[k]=1}for(let y=0;y<oh;y++)for(let x=ow-1,l=1e9;x>=0;x--){const k=y*ow+x;if(seed[k])l=x;if(l-x<=zx)row[k]=1}
  for(let x=0;x<ow;x++){for(let y=0,l=-1e9;y<oh;y++){const k=y*ow+x;if(row[k])l=y;if(y-l<=zy)zone[k]=1}for(let y=oh-1,l=1e9;y>=0;y--){const k=y*ow+x;if(row[k])l=y;if(l-y<=zy)zone[k]=1}}
  for(let k=0;k<n;k++)if(zone[k]&&!seed[k]&&near[k]>1.7&&g[k]<a[k]-24)seed[k]=2}
 /* the soft edge of a stroke belongs to it */
 for(let y=1;y<oh-1;y++)for(let x=1;x<ow-1;x++){const k=y*ow+x;if(seed[k]){mask[k]=1;continue}if(g[k]<a[k]-(dark?14:9)&&(seed[k-1]||seed[k+1]||seed[k-ow]||seed[k+ow]||seed[k-ow-1]||seed[k-ow+1]||seed[k+ow-1]||seed[k+ow+1])&&(dark?!near||near[k]>1.2:!near||near[k]>1.2||Math.max(d[k*4],d[k*4+1],d[k*4+2])-Math.min(d[k*4],d[k*4+1],d[k*4+2])>14))mask[k]=1}
 const lab=new Int32Array(n),list=[],st=[],r=2;for(let k=0;k<n;k++){if(!mask[k]||lab[k])continue;const id=list.length+1;let x0=ow,x1=0,y0=oh,y1=0,c=0,s=0,cx=0,cy=0;st.push(k);lab[k]=id;while(st.length){const j=st.pop(),x=j%ow,y=j/ow|0;c++;s+=seed[j]===1?1:0;cx+=x;cy+=y;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;for(let v=-r;v<=r;v++)for(let u=-r;u<=r;u++){const X=x+u,Y=y+v;if(X<0||Y<0||X>=ow||Y>=oh)continue;const i=Y*ow+X;if(mask[i]&&!lab[i]){lab[i]=id;st.push(i)}}}
  const w=x1-x0+1,h=y1-y0+1,edge=x0<ow*.012||y0<oh*.008||x1>ow*.988||y1>oh*.992;list.push({id,x:x0/ow,y:y0/oh,w:w/ow,h:h/oh,cx:cx/c/ow,cy:cy/c/oh,n:s,ok:c>=ow*.007&&(!dark||s>=ow*.004)&&Math.max(w,h)>=ow*.0035&&!(edge&&(w>ow*.3||h>oh*.2||Math.min(w,h)<4))&&!(dark&&Math.min(w,h)<ow*.0025&&c<ow*.02)})}
 if(!dark&&near){const lx=new Uint8Array(n);for(let k=0;k<n;k++)if(extra[k]&&!lab[k]){let c=0;st.push(k);lx[k]=1;let x0=ow,x1=0,y0=oh,y1=0;while(st.length){const j=st.pop(),x=j%ow,y=j/ow|0;c++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;for(const i of[j-1,j+1,j-ow,j+ow])if(i>=0&&i<n&&extra[i]&&!lx[i]&&!lab[i]){lx[i]=1;st.push(i)}}if(c>ow*.05&&y1-y0>ow*.009&&x1-x0>ow*.006&&x0>ow*.05&&x1<ow*.95&&y0>oh*.1&&y1<oh*.95&&(y1-y0)<oh*.1)left++}}
 const cs=[[],[],[]];for(let k=0;k<n;k+=3)if(seed[k]===1&&g[k]<a[k]-60&&(dark||!near||near[k]>4))for(let c=0;c<3;c++)cs[c].push(d[k*4+c]);const med=l=>l.sort((p,q)=>p-q)[l.length>>1],ink=cs[0].length>20?'#'+cs.map(l=>Math.round(med(l)).toString(16).padStart(2,'0')).join(''):'';
 if(dark){const big=list.filter(q=>q.ok&&q.h>.006);list.forEach(q=>{if(!q.ok&&q.n>=ow*.004&&q.w<.03&&q.h<.01&&big.some(o=>q.x<o.x+o.w+.012&&q.x+q.w>o.x-.012&&q.cy>o.y-.002&&q.cy<o.y+o.h+.002))q.ok=true})}
 /* printing of the sample that lies a hair beside the printing of the blank: it stands on print and does not have the colour of his pen */
 if(!dark&&near){const sum=(test)=>{const t=[0,0,0,0];for(let k=0,q=0;k<n;k++,q+=4)if(test(k)){for(let c=0;c<3;c++)t[c]+=d[q+c]-g[k];t[3]+=a[k]-g[k]}return t},P=sum(k=>seed[k]===1&&near[k]>4),L=Math.hypot(P[0],P[1],P[2]),V=P[3]?L/P[3]:0;
  if(V>.12){/* print on a tinted cell: the tint is not pen colour */const bc=document.createElement('canvas');bc.width=ow;bc.height=oh;const bx=bc.getContext('2d');bx.fillStyle='#fff';bx.fillRect(0,0,ow,oh);bx.drawImage(bl,0,0,ow,oh);const bd=bx.getImageData(0,0,ow,oh).data;bc.width=bc.height=1;
   const S=list.map(()=>[0,0,0,0]);for(let k=0,q=0;k<n;k++,q+=4){const l=lab[k];if(!l)continue;const e=S[l-1];const bg=bd[q]*.3+bd[q+1]*.59+bd[q+2]*.11;e[0]++;if(near[k]<8.5||bg<235)e[1]++;const tint=bg>140?1:0;for(let c=0;c<3;c++)e[2]+=(d[q+c]-g[k]-tint*(bd[q+c]-bg))*P[c]/L;e[3]+=a[k]-g[k]}let gone=0;const bad=list.map((q,i)=>q.ok&&S[i][1]>S[i][0]*.8&&S[i][2]<S[i][3]*V*.5);gone=bad.filter(Boolean).length;
   /* a tick grown together with the printed box around it: only the points in his pen colour stay */
   if(gone){const pen=new Uint8Array(n),cnt=new Uint32Array(list.length);for(let y=2;y<oh-2;y++)for(let x=2;x<ow-2;x++){const k=y*ow+x,l=lab[k];if(!l||!bad[l-1])continue;let A=0,B=0;for(let v=-2;v<3;v++)for(let u=-2;u<3;u++){const j=k+v*ow+u;if(lab[j]!==l)continue;for(let c=0;c<3;c++)A+=(d[j*4+c]-g[j])*P[c]/L;B+=a[j]-g[j]}if(A>B*V*.62){pen[k]=1;cnt[l-1]++}}
    const keepT=list.map((q,i)=>cnt[i]>=Math.max(ow*.03,S[i][0]*.3));for(let k=0;k<n;k++){const l=lab[k];if(l&&bad[l-1]&&keepT[l-1]&&!pen[k])lab[k]=0}list.forEach((q,i)=>{if(bad[i]&&!keepT[i])q.ok=false})}if(gone)dlog('pen: '+gone+' bits of old printing left out')}}
 return{d,g,a,lab,list,ow,oh,ink,dark,left}}
/* put the kept strokes on the blank paper. keep(stroke) says yes, no, or gives a test for single points */
function prCompose(bl,T,keep){const{d,g,a,lab,list,ow,oh}=T,c=document.createElement('canvas');c.width=ow;c.height=oh;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,ow,oh);x.drawImage(bl,0,0,ow,oh);const o=x.getImageData(0,0,ow,oh),K=[0,...list.map(s=>s.ok?keep(s):false)];
 for(let k=0;k<ow*oh;k++){const s=lab[k]&&K[lab[k]];if(!s||typeof s==='function'&&!s((k%ow)/ow,(k/ow|0)/oh))continue;const q=k*4,w=Math.max(a[k],150);for(let i=0;i<3;i++)o.data[q+i]=Math.min(o.data[q+i],Math.min(255,d[q+i]*255/Math.max(w,g[k])))}
 x.putImageData(o,0,0);return c}
/* ===== the reader at work inside the app ===== */
const PR_V=2,PR_FITS=new Map(),PR_K={mach:'machine',brand:'brand',model:'model',serial:'serial',loc:'location',reg:'region',note:'remark'};
async function prFitC(blank,page){const k=prKey(blank)+'>'+prKey(page);if(!PR_FITS.has(k)){const f=await prFit(blank,page);PR_FITS.set(k,f);if(PR_FITS.size>600)PR_FITS.delete(PR_FITS.keys().next().value)}return PR_FITS.get(k)}
/* learn a blank paper: its printed labels tell where to write. Places he set himself are kept */
async function prReadPaper(t){const im=await rpImgs(t);if(!im)return 0;const mine=(t.flds||[]).filter(f=>!f.ai),out=[];let gen=false,title='';
 for(let i=0;i<Math.min(t.np||im.length,12);i++){const r=await prPlaces(im[i],await prWords(im[i],1));gen=gen||r.gen;title=title||r.title;if(!i)t.opt=prOpts(r);const pic=await prLoad(im[i]);/* the signature place ends before the words printed at its right */r.flds.filter(f=>f.k==='sig').forEach(f=>{const w=rpUsed(pic,f).filter(q=>q.h>.007&&q.x>f.x+f.w*.6).map(q=>q.x);if(w.length)f.w=Math.max(f.w*.5,Math.min(...w)-f.x-.008)});r.flds.forEach(f=>{if(!mine.some(o=>o.pg===i&&o.k===f.k&&Math.abs(o.y+o.h/2-f.y-f.h/2)<.02))out.push({id:'r'+i+f.k+out.filter(o=>o.pg===i&&o.k===f.k).length,ai:2,pg:i,fz:1,...f})});dlog('paper “'+t.name+'” page '+(i+1)+': '+r.flds.map(f=>f.k).join(' '))}
 const n=out.filter(f=>f.k!=='cust'&&f.k!=='mine').length;if(n+mine.length<3||!out.concat(mine).some(f=>STU_DATE.includes(f.k)))return 0;t.flds=mine.concat(out);t.rd=PR_V;t.ttl=title;t.gen=gen?1:0;t.mapped=true;delete t.rx;save();return n+mine.length}
function prType(title,gen){if(gen)return['General',''];if(/body\s*scan/i.test(title))return['Body Scanner',''];if(/\brtt\b/i.test(title))return['RTT',''];if(/baggage|luggage|x-?\s?ray/i.test(title)&&!/weigh|scale|detector/i.test(title))return['Baggage Scanner',''];if(/support/i.test(title))return['Supporting Devices',''];return['Other',title.replace(/\b(maintenance|report|pm|ppm|form|monthly|preventive)\b/gi,' ').replace(/\s+/g,' ').trim().slice(0,40)]}
const prOpts=P=>P.lines.filter(l=>l.y>.1&&!l.t.includes(P.title)&&!P.flds.some(f=>(f.k==='cust'||f.k==='mine')&&l.y>f.y)&&!PR_LAB.some(q=>q[1].some(v=>prNearly(l.t.split(/[\s\/:]/)[0],v)))&&/[A-Za-z]{3}|[A-Z]{3}/.test(l.t)).map(l=>({t:l.t.replace(/^[^A-Za-z]+/,'').trim(),x:l.x,b:l.b}));
function prTicks(opts,list,ow){const out=[];list.forEach(s=>{const b=s.y+s.h;if(s.h>.05||s.w<.006)return;const o=opts.filter(l=>s.x<l.x+.012&&s.x>l.x-.06&&s.cx<l.x+.05&&Math.abs(b-l.b)<.0115).sort((p,q)=>Math.abs(b-p.b)-Math.abs(b-q.b))[0];if(o&&!out.includes(o.t))out.push(o.t)});return out}
const prKinds=l=>l.filter(t=>/[A-Za-z]{4}|\b[A-Z]{3,4}\b/.test(t)&&!/ppm|emergency|periodic|corrective|preventive/i.test(t));
/* the blank paper shows every word clearly: with it the name of the form and the ticked machine are read again */
async function prName(it,t,src,page){it.nm=t.id;if(!it.rdo||!t.ttl||it.pages.length>1)return false;const f=await prFitC(src,page);if(!prGood(f))return false;const im=await prLoad(src),T=await prPen(page,src,f.M,im.width,im.height),tk=prTicks(t.opt||[],T.list.filter(s=>s.ok),T.ow),k=prKinds(tk),[type,sub0]=prType(t.ttl,!!t.gen),was=stuSlot(it);if(tk.length)it.ticked=tk;it.title=it.form=t.ttl;if(it.cat!=='General'&&!t.gen){it.cat=type;it.sub=type==='Supporting Devices'?(k.length===1?k[0].slice(0,40):''):sub0}return stuSlot(it)!==was}
/* one filled page, read without AI: what kind of report, which boxes are ticked, where each thing is written. null = not a form it knows how to read */
async function prReadPage(src,tx){let W=await prWords(src),P=await prPlaces(src,W);const poor=()=>P.labels<3||!P.flds.some(f=>STU_DATE.includes(f.k));/* a form with its labels printed in colour */if(poor()){const C=await prWords(src,1),Q=await prPlaces(src,C);if(Q.labels>P.labels){W=C;P=Q}}if(poor())return /page\s*[2-9]\b|continued/i.test(W.map(g=>g.map(q=>q.t).join(' ')).join('\n'))?{own:1,new_report:false,type:'Other',devices:[],boxes:[],ticked:[]}:null;const pen=await prPen(src),list=pen.list.filter(s=>s.ok),ticked=[];
 /* a tick starts in the box just left of its words */
 ticked.push(...prTicks(prOpts(P),list,pen.ow));
 const [type,sub0]=prType(P.title,P.gen),dev=prKinds(ticked),sub=!P.gen&&type==='Supporting Devices'&&dev.length===1?dev[0].slice(0,40):sub0;
 /* typed values can be taken as text; handwriting stays a picture */
 const typed=f=>{const l=(tx||[]).filter(q=>{const x=q[0]+(q[3]||0)/2;return x>f.x&&x<f.x+f.w+.02&&q[1]>f.y-.002&&q[1]<f.y+f.h+.002});if(l.length)return l.sort((a,b)=>a[0]-b[0]).map(q=>q[4]).join(' ').replace(/^[\s:.]+|[\s.]+$/g,'');
  return W.flat().filter(q=>q.c>=88&&q.x+q.w/2>f.x&&q.x+q.w/2<f.x+f.w&&q.y+q.h/2>f.y&&q.y+q.h/2<f.y+f.h).map(q=>q.t).join(' ')};
 const dv={},boxes=[];let region='',remark='';P.flds.forEach(f=>{const k=PR_K[f.k]||f.k;if(!STU_KINDS.includes(k))return;const t=typed(f);if(k==='region')region=region||t;else if(k==='remark')remark=remark||t;else if(STU_DEV.includes(k)&&!P.gen)dv[k]=dv[k]||t;boxes.push({kind:k,d:0,text:t,box:[f.y,f.x,f.y+f.h,f.x+f.w].map(v=>Math.max(0,Math.min(1000,Math.round(v*1000))))})});
 return{own:1,new_report:true,type,title:P.title,form:P.title,sub,signs:P.gen?'both':'company',ticked,region,remark,devices:[dv],boxes}}
/* the page reader used everywhere. The Gemini key is not needed; when there is one it only adds names and serials as text, once, and never holds anything up */
async function prPageRead(set,i,im,src,note){const tx=((await IDB.get('rptx:'+set.id))||[])[i]||[],own=await prReadPage(src,tx).catch(e=>{dlog('own reader: '+(e&&e.message));return null});let ai=null;
 const ask=()=>Promise.race([rpGem(stuPageParts(set,i,im)),new Promise((_,j)=>setTimeout(()=>j(new Error('too slow')),25000))]);
 if(AIS.key&&!STU.aiOff&&(!own||own.new_report&&!own.devices[0].serial))try{ai=await ask()}catch(e){STU.aiOff=1;dlog('Gemini did not help: '+(e&&e.message))}
 if(!own){if(!ai||typeof ai!=='object'||!(Array.isArray(ai.devices)||Array.isArray(ai.boxes)))return null;if(!Array.isArray(ai.boxes))ai.boxes=[];return ai}
 dlog('page '+(i+1)+' '+own.form+(own.sub?' / '+own.sub:'')+' '+own.signs+' ticks '+own.ticked.length);
 if(!ai||typeof ai!=='object'||!Array.isArray(ai.devices))return own;const ab=(Array.isArray(ai.boxes)?ai.boxes:[]).filter(b=>b&&Array.isArray(b.box));own.boxes.forEach(b=>{const m=ab.find(q=>q.kind===b.kind&&Math.abs(q.box[0]+q.box[2]-b.box[0]-b.box[2])<70);if(m){b.text=b.text||stuStr(m.text);m.used=1}});
 return{...own,devices:ai.devices.length?ai.devices:own.devices,region:own.region||stuStr(ai.region),remark:own.remark||stuStr(ai.remark),sub:own.sub||(own.type==='Supporting Devices'?stuStr(ai.sub):''),boxes:own.boxes.concat(ab.filter(b=>!b.used&&!STU_DATE.includes(b.kind)))}}
/* pages of saved papers joined to one paper (a file may hold many blank papers) */
async function prSub(sel){const d=stuD(),one=sel[0].t;if(sel.length===one.np&&sel.every((s,n)=>s.t===one&&s.p===n))return one;const sig=sel.map(s=>s.t.id+':'+s.p).join(',');let t=d.tpls.find(x=>x.from===sig);if(t)return t;
 const part=[];for(const s of sel)part.push((await rpImgs(s.t))[s.p]);const im=await rpLoadImg(part[0]),at=Date.now(),wpt=one.wpt||595;t={id:uid(),name:one.name+' · p.'+sel.map(s=>s.p+1).join(','),from:sig,np:part.length,pw:im.width,ph:im.height,wpt,hpt:wpt*im.height/im.width,flds:[],fol:one.fol||'',src:{...(one.src||{}),at}};
 if(sel.every(s=>s.t.tx))t.tx=sel.map(s=>s.t.tx[s.p]||[]);await IDB.set('rpt:'+t.id,part);await IDB.set('rptv:'+t.id,String(at));RP.im[t.id]=part;d.tpls.push(t);save();return t}
/* two papers that look nearly the same: judge only by the printing that differs. >0 = the page is a, <0 = b, 0 = cannot tell, null = the same paper twice */
async function prDiffer(a,b,page){const D=async(p,q)=>{const f=await prFitC(p,q),P=(await prPrep(p,'print')).all,N=(await prPrep(q,'')).L[2],o=[];for(let i=0;i<P.length;i+=2){const[X,Y]=prMap(f.M,P[i],P[i+1]),u=Math.round(X*N.w+N.w/2),v=Math.round(Y*N.w+N.h/2);if(!(u>=0&&v>=0&&u<N.w&&v<N.h)||N.N.d[v*N.w+u]>3)o.push(P[i],P[i+1])}return{o,n:P.length}};
 const A=await D(a,b),B=await D(b,a);if(A.o.length<A.n*.012&&B.o.length<B.n*.012)return null;const N=(await prPrep(page,'')).L[2],hit=async(p,o)=>{if(o.length<120)return null;const f=await prFitC(p,page);let n=0;for(let i=0;i<o.length;i+=2){const[X,Y]=prMap(f.M,o[i],o[i+1]),u=Math.round(X*N.w+N.w/2),v=Math.round(Y*N.w+N.h/2);if(u>=0&&v>=0&&u<N.w&&v<N.h&&N.N.d[v*N.w+u]<=2)n++}return n/(o.length/2)};
 const x=await hit(a,A.o),y=await hit(b,B.o);if(x!=null&&y!=null)return Math.abs(x-y)>.2?x-y:0;/* one paper has only extra printing: is it on the page? */const z=x!=null?x:y,s=z>.8?1:z<.55?-1:0;return x!=null?s:-s}
/* do the clearly printed words of the blank stand at the same places of the page? no = other words are printed there */
async function prSameWords(blank,page){const f=await prFitC(blank,page),clear=async(s,c)=>(await prWords(s,c)).flat().map(q=>({...q,w5:q.t.toLowerCase().replace(/[^a-z]/g,'')})).filter(q=>q.c>=84&&q.w5.length>3),A=await clear(blank,1),B=await clear(page),im=await prLoad(blank),pg=await prLoad(page),ha=im.height/im.width,hb=pg.height/pg.width;let yes=0,no=0;
 for(const q of A){const[X,Y]=prMap(f.M,q.x+q.w/2-.5,(q.y+q.h/2-.5)*ha),x=X+.5,y=Y/hb+.5,o=B.find(o=>Math.abs(o.y+o.h/2-y)<.0065&&x>o.x&&x<o.x+o.w);if(o)prNearly(o.w5,q.w5)||o.w5.includes(q.w5)||q.w5.includes(o.w5)?yes++:no++}return{yes,no}}
/* is something already written in this place of the paper? (a printed “/ /” or a dot is not writing) */
function prTaken(img,f){const l=rpUsed(img,f).filter(q=>q.h>f.h*.3&&q.w>.004);return l.reduce((a,q)=>a+Math.min(q.x+q.w,f.x+f.w)-Math.max(q.x,f.x),0)>f.w*(STU_DATE.includes(f.k)?.12:.06)}
/* a “blank” paper that is in fact a filled report: its date and at least two more places are written */
const PR_FULL=new Map(),PR_PL=new Map();
/* the places of a paper, looked for once. A paper made on the computer has no handwriting, so its colours are all print */
async function prPlacesC(c){const k=prKey(c.src);if(!PR_PL.has(k)){PR_PL.set(k,await prPlaces(c.src,await prWords(c.src,prDig(c))));if(PR_PL.size>60)PR_PL.delete(PR_PL.keys().next().value)}return PR_PL.get(k)}
const prDig=c=>!!((c.t.tx||[])[c.p]||[]).length;
async function prFilled(c){const src=c.src,k=prKey(src);if(!PR_FULL.has(k)){const im=await prLoad(src),F=(await prPlacesC(c)).flds.filter(f=>['mach','brand','serial','loc','reg','rep','sig',...STU_DATE].includes(f.k)),l=F.filter(f=>prTaken(im,f));PR_FULL.set(k,l.length>2&&l.some(f=>STU_DATE.includes(f.k))&&l.length>=F.length*.5)}return PR_FULL.get(k)}
/* a company paper made on the computer that only has an old date printed on it: nobody signed it, and the date is typed text, not a scan or handwriting */
async function prOldDate(c){if(!prDig(c)||!await prFilled(c))return false;const im=await prLoad(c.src),F=(await prPlacesC(c)).flds,T=c.t.tx[c.p];
 return !F.some(f=>f.k==='sig'&&prTaken(im,f))&&F.some(f=>STU_DATE.includes(f.k)&&T.some(q=>q[1]>f.y-f.h*.3&&q[1]<f.y+f.h*1.1&&q[0]+q[3]>f.x+.01&&q[0]<f.x+f.w-.01))}
/* takes the old printed date and period off; everything else on the paper stays. The paper as it was is kept, so it can be put back */
async function prWipe(c){const im=await prLoad(c.src),F=(await prPlacesC(c)).flds.filter(f=>STU_DATE.includes(f.k)&&f.y<.7),Z=[];F.forEach(f=>{const o=Z.find(q=>Math.abs(q.y-f.y)<f.h*.4);if(o){const r=Math.max(o.x+o.w,f.x+f.w);o.x=Math.min(o.x,f.x);o.w=r-o.x}else Z.push({...f})});
 const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;const x=cv.getContext('2d');x.drawImage(im,0,0);x.fillStyle='#fff';let n=0;for(const z of Z){const g=rpUsed(im,z);if(!g.length)continue;n+=g.length;const wipe=(a,b,e,d)=>x.fillRect(Math.floor(a*cv.width)-2,Math.floor(b*cv.height)-2,Math.ceil((e-a)*cv.width)+4,Math.ceil((d-b)*cv.height)+4);g.forEach(q=>wipe(q.x,q.y,q.x+q.w,q.y+q.h));/* small marks between the numbers, above the dotted line */const mid=g.map(q=>q.y+q.h).sort((a,b)=>a-b)[g.length>>1];wipe(Math.min(...g.map(q=>q.x)),Math.min(...g.map(q=>q.y)),Math.max(...g.map(q=>q.x+q.w)),mid)}
 if(!n)return 0;const out=cv.toDataURL('image/jpeg',.95);cv.width=cv.height=1;const d=stuD();for(const t of d.tpls){const L=await rpImgs(t);if(!L||!L.includes(c.src))continue;await IDB.set('rptO:'+t.id,L);const N=L.map(s=>s===c.src?out:s);await IDB.set('rpt:'+t.id,N);await IDB.set('rptv:'+t.id,String(Date.now()));RP.im[t.id]=N;t.wiped=1}
 STU_SMALL.clear();save();return n}
async function prUnwipe(id){const d=stuD(),t0=rpTpl(id);for(const t of d.tpls.filter(t=>t.wiped&&(t===t0||(t.from||'').includes(id)||(t0.from||'').includes(t.id)))){const L=await IDB.get('rptO:'+t.id);if(!L)continue;await IDB.set('rpt:'+t.id,L);await IDB.set('rptv:'+t.id,String(Date.now()));RP.im[t.id]=L;delete t.wiped}STU_SMALL.clear();save()}
/* every saved blank page; a page that is saved twice counts once, a page he took off is left out */
async function prPapers(twice){const d=stuD(),out=[],off=d.off||{};for(const t of d.tpls){if(t.from&&t.from.split(',').every(k=>rpTpl(k.split(':')[0])))continue;const im=await rpImgs(t);if(im)for(let p=0;p<Math.min(im.length,30);p++)if(im[p]&&!off[t.id+':'+p]&&(twice||!out.some(o=>o.src===im[p])))out.push({t,p,src:im[p]})}return out}
/* the paper one filled page was written on: {hit:{t,p,cov}} when sure, otherwise the likely ones.
   Papers used before are tried first; once one fits, only papers that look like it are compared too */
const prGood=f=>f.cov>=.85&&f.low>=.35;
async function prChoose(page,all){const okd=stuD().clean||{},full=all.filter(c=>PR_FULL.get(prKey(c.src))&&!okd[c.t.id+':'+c.p]),papers=all.filter(c=>!full.includes(c)),r=[],todo=[...papers].sort((a,b)=>(b.hits||0)-(a.hits||0));let top=null;
 while(todo.length){const c=todo.shift();if(top&&(await prFitC(top.src,c.src)).cov<.7&&(await prFitC(c.src,top.src)).cov<.7)continue;const f=await prFitC(c.src,page),q={c,t:c.t,p:c.p,src:c.src,cov:f.cov,low:f.low};r.push(q);if(prGood(f)&&f.cov>.92&&(!top||f.cov>top.cov))top=q;await new Promise(z=>setTimeout(z))}
 r.sort((a,b)=>b.cov-a.cov);const log=r.slice(0,4).map(c=>c.t.name.slice(0,24)+(c.t.np>1?' p'+(c.p+1):'')+' '+Math.round(c.cov*100)+'%').join(', ');let a=r[0];if(!a||!prGood(a)){for(const c of full){const f=await prFitC(c.src,page);if(prGood(f))return{cand:r,why:'filled',full:c,log:log+' “'+c.t.name.slice(0,24)+'” fits but is filled in'}}return{cand:r,why:'none',log}}
 for(const b of r.slice(1,6)){if(a.cov-b.cov>.12)break;const s=await prDiffer(a.src,b.src,page);if(s===0)return{cand:r,why:'close',log};if(s!==null&&s<0)a=b}if(!okd[a.t.id+':'+a.p]&&await prFilled(a))return prChoose(page,all);const w=await prSameWords(a.src,page);if(w.no>=2){for(const c of full)if(prGood(await prFitC(c.src,page))&&(await prSameWords(c.src,page)).no<2)return{cand:r,why:'filled',full:c,log:log+' “'+c.t.name.slice(0,24)+'” fits but is filled in'};return{cand:r,why:'none',log:log+' but other words: '+w.no+' of '+(w.no+w.yes)}}a.c.hits=(a.c.hits||0)+1;return{hit:a,cand:r,log}}
const prPlaced=t=>!!(t&&t.flds&&(t.flds.length>=3||t.flds.some(f=>STU_DATE.includes(f.k))));
/* learn where to write on a paper: the app's own reader first, Gemini only when that finds nothing */
async function prLearn(t,it,again){if(!t)return 0;if(!again&&prPlaced(t)&&(t.rd===PR_V||t.rx===PR_V))return t.flds.length;STU.msg='Reading the blank paper “'+t.name+'”…';stuMsg();let n=0;try{n=await prReadPaper(t)}catch(e){dlog('paper reader: '+(e&&e.message))}
 if(!n){t.rx=PR_V;if(!prPlaced(t)&&AIS.key)try{n=it?await stuMapForm(t,it):0;if(!n)await rpReadForm(t,true)}catch(e){dlog('paper by Gemini: '+(e&&e.message))}save()}return prPlaced(t)?t.flds.length:0}
/* papers were added since this report got its paper: only the new ones are compared; true = none of them fits the page, so its paper stays */
async function prStill(it,pg,fresh,was,t){if(!was)return false;const im=await rpImgs(t);if(!im)return false;for(let i=0;i<pg.length;i++){for(const c of fresh)if(c.src!==im[i]&&prGood(await prFitC(c.src,pg[i])))return false;await new Promise(z=>setTimeout(z))}return true}
/* gives every chosen report its blank paper and learns that paper; returns what must be asked */
async function prAssign(set,list){const d=stuD();d.use=d.use||{};d.autoUse=d.autoUse||{};d.sure=d.sure||{};stuAssign(set);const papers=await prPapers(),ask=[],pk=c=>c.t.id.slice(-5)+c.p+((c.t.src||{}).at||0)%1e6,now=(await prPapers(1)).map(pk),sig=now.join(),mark='2.'+sig.length+':'+[...sig].reduce((h,c)=>(h*31+c.charCodeAt(0))|0,7);d.seen=d.seen||{};let sims=await rpImgs(set);const fresh=[];
 for(const g of stuReqs(set).filter(g=>g.items.some(it=>list.includes(it)))){const miss=[];let why='',cand=[],paper=null,full1=null;const no=(it,w,c,t)=>{miss.push(it);if(!why){why=w;cand=c||[];paper=t||null}};
  for(const it of g.items.filter(x=>list.includes(x))){STU.msg='Finding the blank paper of '+(it.name||'report '+(set.items.indexOf(it)+1))+'…';stuMsg();
   if(it.ownAuto){delete it.own;delete it.ownAuto}const own=it.own&&rpTpl(it.own),id=stuPaper(d,g.key,g.old),hand=own||(id&&d.autoUse[g.key]==null?rpTpl(id):null),src=()=>it.pages.map(p=>sims&&sims[p]).filter(Boolean);let t=null;
   if(it.pages.some(p=>!sims||!sims[p])){await srcHeal(set);sims=await rpImgs(set)}const pg=src(),full=pg.length===it.pages.length;
   if(hand&&(d.sure[hand.id+'|'+(own?it.id:g.key)]||!full))t=hand;
   else if(it.fit&&(t=rpTpl(it.fit[0]))&&(!hand||hand===t)&&(it.fit[1]===mark||full&&await prStill(it,pg,papers.filter(c=>!(d.seen[it.fit[1]]||[]).includes(pk(c))),d.seen[it.fit[1]],t)))it.fit[1]=mark;
   else if(!full){no(it,'nopic');continue}
   else{t=null;const sel=[];let bad=null;for(const s of pg){const c=await prChoose(s,papers);dlog('paper for page '+(it.pages[pg.indexOf(s)]+1)+': '+(c.hit?'✓ ':'? ')+(c.log||'no papers saved'));if(!c.hit){bad=c;break}sel.push(c.hit)}
    if(bad){let w=bad.why;if(w==='filled'&&await prOldDate(bad.full))w='olddate';no(it,w,bad.cand);full1=full1||bad.full;continue}
    /* he chose a paper himself but the page fits another one: ask, do not decide */
    if(hand){const mine=sel.every(q=>q.t===hand||hand.from&&hand.from.split(',').includes(q.t.id+':'+q.p));let same=mine;if(!mine&&hand.np===pg.length){const im=await rpImgs(hand);same=!!im;for(let q=0;same&&q<pg.length;q++){const f=await prFitC(im[q],pg[q]);same=prGood(f)&&f.cov>=sel[q].cov-.02}if(same)t=hand}if(!same){no(it,'differs',sel);continue}}
    t=t||await prSub(sel);it.fit=[t.id,mark];if(it.nm!==t.id)fresh.push([it,t,pg[0]])}
   if(!own&&!hand&&(!stuPaper(d,g.key,g.old)||d.autoUse[g.key]===1)){d.use[g.key]=t.id;d.autoUse[g.key]=2}
   if(stuPaper(d,g.key,g.old)!==t.id&&it.own!==t.id){it.own=t.id;it.ownAuto=1}
   if(!await prLearn(t,it))no(it,'unread',[],t)}
  stuAssign(set);if(miss.length)ask.push({key:g.key,gen:g.gen,form:g.form,np:g.np,folder:g.folder,type:g.type,ids:miss.map(x=>x.id),why,cand,paper:paper&&paper.id,full:full1})}
 for(const[it,t,page]of fresh)try{const im=await rpImgs(t);if(!prPlaced(t)||!await prName(it,t,im[0],page))continue;const k=stuSlot(it);if(it.ownAuto){delete it.own;delete it.ownAuto}if(!stuPaper(d,k)){d.use[k]=t.id;d.autoUse[k]=2}else if(d.use[k]!==t.id&&it.own!==t.id){it.own=t.id;it.ownAuto=1}}catch(e){dlog('name: '+(e&&e.message))}
 delete d.seen[mark];d.seen[mark]=now;const old=Object.keys(d.seen);while(old.length>4)delete d.seen[old.shift()];stuAssign(set);save();return ask}
const PR_SAY={date:'Date',from:'Period from',to:'Period to',period:'Period',mach:'Machine',brand:'Brand',model:'Model',serial:'Serial no.',loc:'Location',reg:'Region',note:'Remark',rep:'Name',sig:'Signature'};
/* is the writing in this place only on the blank paper, not on the sample page? */
function prOnlyHere(img,f,T){const{g,a,ow,oh}=T,c=document.createElement('canvas');c.width=ow;c.height=oh;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,ow,oh);let all=0,both=0;
 for(const q of rpUsed(img,f)){const X=Math.max(1,Math.floor(q.x*ow)),Y=Math.max(1,Math.floor(q.y*oh)),w=Math.min(ow-1-X,Math.ceil(q.w*ow)),h=Math.min(oh-1-Y,Math.ceil(q.h*oh));if(w<1||h<1)continue;const d=x.getImageData(X,Y,w,h).data;
  for(let v=0;v<h;v++)for(let u=0;u<w;u++){const i=(v*w+u)*4;if(d[i]*.3+d[i+1]*.59+d[i+2]*.11>140)continue;all++;const k=(Y+v)*ow+X+u;if([k,k-1,k+1,k-ow,k+ow].some(j=>g[j]<a[j]-30))both++}}c.width=1;return all>0&&both<all*.6}
/* ---- the ticks of a new General report: the printed name of each machine is looked up on the paper ---- */
const PR_TYPE=/\b(ppm|pm|emergency|corrective|preventive|periodic|routine|breakdown|scheduled)\b/i;
const PR_KIND=[/explos|narcot|trace det|\betd\b/i,/gamma|radiat/i,/body\s*scan/i,/(expensive|precious)\s*metals?\s*(det|\/|xrf)|\bxrf\b/i,/(expensive|precious)\s*metals?\s*(scale|\/\s*gold scale)|gold scale/i,/portable\s*x/i,/video\s*scope|borescope|inspection camera/i,/\bwtmd\b|walk.?through/i,/\bhhmd\b|hand.?held\s*metal/i,/\bcash|currency|money count/i,/hydraulic|\blift\b/i,/weigh/i,/\bcctv\b/i];
/* the empty box that belongs to a printed label: the nearest one beside it on the same line */
function prBeside(B,q){const y=q.y+q.h/2,I=B.I,out=[],add=b=>{if(b.w<.006||b.w>.045||b.h>.03||b.y>y||b.y+b.h<y||b.x<q.x+q.w-.002&&b.x+b.w>q.x+.002)return;let n=0,a=0;const{m,w,h}=I;for(let v=Math.round((b.y+b.h*.25)*h);v<(b.y+b.h*.75)*h;v++)for(let u=Math.round((b.x+b.w*.25)*w);u<(b.x+b.w*.75)*w;u++){a++;n+=m[v*w+u]?1:0}if(a&&n>a*.06)return;out.push([b.x>q.x?b.x-q.x-q.w:q.x-b.x-b.w,b])};
 B.list.forEach(b=>{const d=b.x>q.x?b.x-q.x-q.w:q.x-b.x-b.w;if(d<.07)add(b)});for(let d=.006;d<.07;d+=.004)for(const x of[q.x+q.w+d,q.x-d])for(const u of[0,.004,-.004]){const b=x>0&&x<1&&prBox(I,x,y+u);if(b){add(b);break}}
 return(out.sort((a,b)=>a[0]-b[0])[0]||[])[1]||null}
async function prGenTicks(src,img,machs){const W=await prWords(src),B=prTickBoxes(src,img,img.width,img.height),L=[];
 W.forEach(l=>{let g=null;l.forEach(q=>{if(g&&q.x-g.x-g.w<.016){g.t+=' '+q.t;g.w=q.x+q.w-g.x;const y=Math.min(g.y,q.y);g.h=Math.max(g.y+g.h,q.y+q.h)-y;g.y=y}else L.push(g={t:q.t,x:q.x,y:q.y,w:q.w,h:q.h})})});
 const lab=L.map(q=>({q,n:nsn(q.t),b:null})).filter(o=>o.n.length>2);lab.forEach(o=>o.b=prBeside(B,o.q));const box=lab.filter(o=>o.b),ops=new Map(),left=[],name=m=>{const v=[...new Set([m.brand,m.model].filter(Boolean))].join(' ');return/\d/.test(v)?v:[stuLat(m.name||m.cat),v].filter(Boolean).join(' ')};
 machs.forEach(m=>{const k=nsn(m.model),part=k.length>3&&/\d/.test(k)?lab.filter(o=>o.n.includes(k)):[],same=part.filter(o=>o.n===k),ends=part.filter(o=>o.n.endsWith(k));let hit=same.length===1?same[0]:!same.length&&part.length===1&&ends.length===1?ends[0]:null;
  if(!hit&&!part.length){const t=[m.cat,m.name,m.machine].join(' '),ks=PR_KIND.filter(r=>r.test(t)),l=ks.length?box.filter(o=>ks.some(r=>r.test(o.q.t))):[];if(l.length===1)hit=l[0]}
  if(hit&&hit.b)ops.set(hit.n,hit);else left.push(name(m)+(part.length?' ('+part.map(o=>o.q.t).join(' or ')+'?)':''))});
 return{left:[...new Set(left)],ops:[...ops.values()].map(({n,b})=>{const r=img.width/img.height,w=Math.min(b.w,b.h/r)*1.15,h=w*r,x=b.x+b.w/2-w/2,y=b.y+b.h/2-h/2,p={s:.018,sx:1,tx:x,ty:y,ink:'#111111'};return{id:'g'+n,k:'chk',chk:true,text:'',bold:false,x,y,w,h,...p,m:{...p}}})}}
/* the lines where the kind of maintenance is ticked; the ticks there may be copied */
async function prTypeRows(src){return(await prWords(src)).flatMap(l=>l.filter(q=>PR_TYPE.test(q.t)).map(q=>q.y+q.h/2))}
/* the small empty boxes printed on a paper: the only places where a tick can stand */
const PR_BX=new Map();
function prTickBoxes(src,img,ow,oh){const k=prKey(src)+ow;if(PR_BX.has(k))return PR_BX.get(k);const I=prInk(img,ow,''),{m,w,h}=I,seen=new Uint8Array(w*h),out=[],st=[];
 for(let k0=0;k0<w*h;k0++){if(!m[k0]||seen[k0])continue;let x0=w,x1=0,y0=h,y1=0;const px=[];st.push(k0);seen[k0]=1;while(st.length){const j=st.pop(),x=j%w,y=j/w|0;if(px.length<4000)px.push(j);if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;for(const i of[j-1,j+1,j-w,j+w])if(i>=0&&i<w*h&&m[i]&&!seen[i]){seen[i]=1;st.push(i)}}
  const W=x1-x0+1,H=y1-y0+1;if(W<w*.0045||W>w*.03||W/H<.7||W/H>1.45)continue;/* ink on all four sides, nothing in the middle */const t=Math.max(1,Math.round(W*.2)),side=[new Set(),new Set(),new Set(),new Set()];let mid=0;px.forEach(j=>{const x=j%w-x0,y=(j/w|0)-y0;if(x<t)side[0].add(y);if(x>=W-t)side[1].add(y);if(y<t)side[2].add(x);if(y>=H-t)side[3].add(x);if(x>W*.3&&x<W*.7&&y>H*.3&&y<H*.7)mid++});
  if(side[0].size>H*.7&&side[1].size>H*.7&&side[2].size>W*.7&&side[3].size>W*.7&&mid<W*H*.02&&(W>w*.013||/* round letters have no corners */[[0,0],[1,0],[0,1],[1,1]].every(([u,v])=>px.some(j=>{const x=j%w-x0,y=(j/w|0)-y0;return(u?W-1-x:x)<2&&(v?H-1-y:y)<2&&(u?W-1-x:x)+(v?H-1-y:y)<2}))))out.push({x:x0/w,y:y0/h,w:W/w,h:H/h})}
 const o={list:out,I:prInk(img,1240,'print')};PR_BX.set(k,o);if(PR_BX.size>24)PR_BX.delete(PR_BX.keys().next().value);return o}
/* which pen strokes are ticks: they stand in or on a printed box. Numbers, words and circled counts are not */
function prTickOnly(B,T){const{lab,list,ow,oh}=T,yes=new Uint8Array(list.length+1),pts=list.map(()=>[]);
 for(let k=0;k<ow*oh;k+=3){const l=lab[k];if(l&&pts[l-1].length<400)pts[l-1].push(k)}
 const small=q=>q.ok&&q.w<=.085&&q.h<=.05&&q.w>=.005,claim=B.list.map(()=>[]);
 list.forEach((q,i)=>{if(!small(q))return;const P=pts[i];let hit=0;
  B.list.forEach((b,n)=>{if(!(q.x<b.x+b.w+.004&&q.x+q.w>b.x-.004&&q.y<b.y+b.h+.003&&q.y+q.h>b.y-.003))return;const c=P.filter(k=>{const x=(k%ow)/ow,y=(k/ow|0)/oh;return x>b.x-.003&&x<b.x+b.w+.003&&y>b.y-.003&&y<b.y+b.h+.003}).length;if(c){claim[n].push([c,q]);hit=1}});if(hit)return;
  for(let n=0;n<P.length;n+=Math.max(1,P.length/160|0)){const c=[0,-.0065,.0065].some(u=>{const c=prBox(B.I,(P[n]%ow)/ow+u,(P[n]/ow|0)/oh);return c&&c.w<.045&&c.h<.03});if(c){yes[q.id]=1;break}}});
 /* one box, one tick: the last figure of a number on the line above, that only hangs into the box, is not it */
 const held=new Set(claim.flat().map(o=>o[1])),number=q=>list.some(o=>o!==q&&o.ok&&!held.has(o)&&!yes[o.id]&&o.h>q.h*.5&&o.h<.03&&Math.max(o.x-q.x-q.w,q.x-o.x-o.w)<.012&&Math.min(o.y+o.h,q.y+q.h)-Math.max(o.y,q.y)>q.h*.4);
 claim.forEach(l=>l.sort((p,q)=>q[0]-p[0]).forEach(([c,q],k)=>{if(!k||!number(q))yes[q.id]=1}));
 /* a small box whose tick stands just right of it */
 B.list.forEach((b,n)=>{if(claim[n].length||b.w>=.013)return;const l=list.filter(q=>small(q)&&!yes[q.id]&&q.w>.012&&q.w<.05&&q.h>.003&&q.h<.02&&q.x>b.x&&q.x<b.x+b.w+.012&&q.cy>b.y-b.h*.9&&q.cy<b.y+b.h*1.4&&!number(q));if(l.length===1)yes[l[0].id]=1});
 /* a large box whose tick was made a little beside it */
 B.list.forEach((b,n)=>{if(claim[n].some(o=>o[1].w>.008)||b.w<.013)return;const l=list.filter(q=>small(q)&&!yes[q.id]&&q.w>.012&&q.w<.06&&q.h>.004&&q.h<.03&&q.x<b.x+b.w*1.6&&q.x+q.w>b.x&&q.y+q.h>b.y-b.h*1.1&&q.y<b.y+b.h);if(l.length===1)yes[l[0].id]=1});return yes}
/* one page of a new report: the clean blank paper with his own writing and ticks from the sample on it, without the old dates, the old signatures and the customer's side */
async function prFill(it,t,pg,blankSrc,blankImg,page,run,warn){const f=await prFitC(blankSrc,page);if(f.cov<.8){warn.push('the sample page is on a different paper, so your handwriting could not be copied');dlog('fill: page does not lie on “'+t.name+'” '+Math.round(f.cov*100)+'%');return null}
 const T=await prPen(page,blankSrc,f.M,blankImg.width,blankImg.height),{ow,oh,lab,list}=T,F=t.flds.filter(q=>q.pg===pg),Z=new Uint8Array(ow*oh),s=it.set||{},one=!stuMulti(it),typed=new Set(),gl=rpGlyphs(blankImg);
 F.forEach(q=>{const k=PR_K[q.k];let up=q.h*.35,rt=q.w*.03,on=0;if(STU_DATE.includes(q.k)){on=1;rt=Math.max(.02,Math.min(.24,...gl.filter(o=>o.x>q.x+q.w+.025&&o.y+o.h>q.y&&o.y<q.y+q.h).map(o=>o.x-q.x-q.w-.012)))}else if(q.k==='cust'||q.k==='mine')on=1,up=rt=0;else if(q.k==='sig'||q.k==='rep')on=1;
  else if(q.k==='note'){on=s.remark!=null||run.line?1:0;up=0}else if(q.k==='reg')on=s.region!=null;else if(q.k==='brand')on=one?s.brand!=null||s.model!=null:0;else if(k)on=one&&s[k]!=null;if(!on&&prTaken(blankImg,q)&&prOnlyHere(blankImg,q,T)){on=2;if(list.some(o=>o.ok&&o.cx>q.x-.01&&o.cx<q.x+q.w+.02&&o.cy>q.y-up&&o.cy<q.y+q.h*1.1))warn.push((PR_SAY[q.k]||'A place')+': the paper already has writing there, so your old writing was left out')}if(!on)return;if(on!==2)typed.add(q.id);
  const x0=Math.max(0,Math.round((q.x-.01)*ow)),x1=Math.min(ow,Math.round((q.x+q.w+rt)*ow)),y0=Math.max(0,Math.round((q.y-up)*oh)),y1=Math.min(oh,Math.round((q.y+q.h+q.h*.1)*oh));for(let y=y0;y<y1;y++)Z.fill(1,y*ow+x0,y*ow+x1)});
 const inn=new Uint32Array(list.length+1),all=new Uint32Array(list.length+1);for(let k=0;k<ow*oh;k++)if(lab[k]){all[lab[k]]++;if(Z[k])inn[lab[k]]++}let kept=0,cut=0;/* a new machine on the page of another one: only the ticks come along */const Y=it.like?prTickOnly(prTickBoxes(blankSrc,blankImg,ow,oh),T):null;if(Y&&it.gl){const rows=await prTypeRows(blankSrc);list.forEach(q=>{if(!rows.some(y=>Math.abs(q.cy-y)<.013))Y[q.id]=0})}/* a slash or a tail of the old date that hangs below its line or stands above it goes too */
 const c=prCompose(blankImg,T,q=>{if(Y&&!Y[q.id]){cut++;return false}const r=inn[q.id]/all[q.id];if(r>.45||r>.1&&(q.h<.05||r>.35&&q.h<.09&&q.w<.09)&&F.some(z=>typed.has(z.id)&&STU_DATE.includes(z.k)&&q.cx>z.x-.01&&q.cx<z.x+z.w+.24&&q.cy>z.y-z.h*.7&&q.cy<z.y+z.h*1.45)){cut++;return false}kept++;if(r<.12)return true;/* the old date grown together with a letter below it: what stands above the line of the date is date */const up=F.filter(z=>typed.has(z.id)&&STU_DATE.includes(z.k)&&q.y<z.y&&q.y+q.h>z.y+z.h&&q.x<z.x+z.w+.1&&q.x+q.w>z.x);return(x,y)=>!Z[Math.round(y*oh)*ow+Math.round(x*ow)]&&!up.some(z=>y<z.y+z.h)});
 if(T.left>2&&!Y)warn.push('some writing in another pen colour on the sample was not copied, please compare');if(!F.some(q=>STU_DATE.includes(q.k)))warn.push('no date place was found on this paper');
 dlog('fill “'+t.name+'” '+Math.round(f.cov*100)+'% · kept '+kept+' strokes, took off '+cut+(T.left?', other pen '+T.left:'')+' · typed: '+F.filter(q=>typed.has(q.id)&&q.k!=='cust'&&q.k!=='mine').map(q=>q.k).join(' '));
 const img=await rpLoadImg(c.toDataURL('image/jpeg',.92));c.width=c.height=1;return{img,typed,ink:T.ink}}
/* his own writing of the serial number, shown in lists when it was not read as text */
function prSerial(it){if(it.like||(stuDevs(it)[0]||{}).serial||stuMulti(it)||it.cat==='General')return'';const b=it.boxes.find(q=>q.kind==='serial');return b?`<span data-crop="${it.id}" style="display:block;height:24px;overflow:hidden"></span>`:''}
async function prCrops(){const set=stuSet(),im=set&&await rpImgs(set);for(const el of document.querySelectorAll('[data-crop]:empty')){const it=stuItem(el.dataset.crop),b=it&&it.boxes.find(q=>q.kind==='serial');if(!b||!im||!im[b.pg])continue;try{const p=await rpLoadImg(im[b.pg]),c=document.createElement('canvas'),big=el.dataset.tall,H=big?130:48,x=Math.max(0,b.x-(big?.03:.012)),y=Math.max(0,b.y-(big?.022:.004)),w=Math.min(1-x,big?.5:b.w+.03),h=big?.075:b.h+.008;c.height=H;c.width=Math.min(big?700:560,Math.round(H*w*p.width/(h*p.height)));c.getContext('2d').drawImage(p,x*p.width,y*p.height,w*p.width,h*p.height,0,0,c.width,H);if(el.isConnected&&!el.firstChild){const o=new Image();o.src=c.toDataURL('image/jpeg',.85);o.alt='Serial';o.style.cssText=big?'width:100%;height:auto;border-radius:8px;border:1px solid #e2e8f0':'height:24px;width:auto;max-width:100%';el.appendChild(o)}}catch(e){}}}
