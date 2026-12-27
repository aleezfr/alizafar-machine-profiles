/* ===== Taking writing off a page =====
   Inside the box everything goes; a stroke of the pen that reaches out of the box goes with it, as a whole.
   What the paper was printed with stays: ruled lines, table borders and dotted lines. Where the pen crossed such a line,
   that piece is drawn again from the clean part of the same line, so no spot of ink stays on it. */
const erCache=new Map();
/* lines that run across. a = ink (0/1), w x h, box x0..x1 / y0..y1. A line has for every column its middle y and is `t` thick */
function erLines(a,w,h,x0,x1,min,thin,part){const at=(x,y)=>y>=0&&y<h&&a[y*w+x],runs=[];
 for(let y=0;y<h;y++)for(let x=0,n=0,g=0;x<=w;x++){if(x<w&&(at(x,y)||at(x,y-1)||at(x,y+1))){n+=g+1;g=0}else if(n&&g<2&&x<w)g++;else{const e=x-g,s=e-n;if(n>=min&&(s<x0||e>x1||n>=(x1-x0)*part))runs.push([y,s,e]);n=0;g=0}}
 /* the middle of the ink in each column of a run, only where it is as thin as a line */
 const T=[];for(const[y,s,e]of runs){const c=new Map();for(let x=s;x<e;x++){let k=at(x,y)?y:at(x,y-1)?y-1:at(x,y+1)?y+1:-1;if(k<0)continue;let u=k,v=k;while(at(x,u-1)&&k-u<=thin)u--;while(at(x,v+1)&&v-k<=thin)v++;if(v-u<thin)c.set(x,[(u+v)/2,v-u+1])}
  if(c.size<(e-s)*.25)continue;const L=T.find(q=>{let n=0,k=0;for(const[x,v]of c){const z=q.c.get(x);if(z){n++;if(Math.abs(z[0]-v[0])<=1.5)k++}}return n?k>n*.6:q.b>=s-6&&q.a<=e+6&&Math.abs(q.y-y)<=2});
  if(L){for(const[x,v]of c)if(!L.c.has(x))L.c.set(x,v);L.a=Math.min(L.a,s);L.b=Math.max(L.b,e)}else T.push({a:s,b:e,y,c,p:1})}
 return erJoin(T.filter(L=>erFit(L)),at)}
const erMed=l=>{l=[...l].sort((a,b)=>a-b);return l[l.length>>1]};
/* pieces of one line with writing between them are one line */
function erJoin(T,at){T.sort((a,b)=>a.a-b.a);for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++){const A=T[i],B=T[j],gap=B.a-A.b;if(gap<-4||gap>A.b-A.a+B.b-B.a+200)continue;const NA=A.at.length,NB=B.at.length,sa=NA>60?(A.at[NA-1]-A.at[0])/(NA-1):0,sb=NB>60?(B.at[NB-1]-B.at[0])/(NB-1):sa,ya=A.at[NA-1]+(NA>60?sa:sb)*gap;if(Math.abs(ya-B.at[0])>Math.min(4,2+gap*.01))continue;
  let n=0,k=0;for(let x=A.b;x<B.a;x++){const y=Math.round(A.at[NA-1]+(B.at[0]-A.at[NA-1])*(x-A.b)/Math.max(1,gap));k++;let v=0;for(let e=-1;e<2&&!v;e++)for(let u=-2;u<3;u++)if(at(x+u,y+e)){v=1;break}n+=v}if(k&&n<k*.8)continue;
  const L={a:A.a,b:Math.max(A.b,B.b),y:A.y,p:1,c:new Map([...A.c,...B.c])};if(!erFit(L))continue;T.splice(j,1);T[i]=L;j=i}return T}
/* a printed line is straight, or bends very slowly: middle of each column from the columns around it */
function erFit(L){const k=[...L.c].sort((a,b)=>a[0]-b[0]);if(k.length<8)return false;const t=erMed(k.map(q=>q[1][1])),ok=k.filter(q=>q[1][1]<=t+1.5);L.t=t;L.at=new Float32Array(L.b-L.a);const knots=[];for(let s=L.a;s<L.b;s+=24){const l=ok.filter(q=>q[0]>=s-24&&q[0]<s+48).map(q=>q[1][0]);if(l.length>5)knots.push([s+12,erMed(l)])}if(!knots.length)return false;
 for(let x=L.a,i=0;x<L.b;x++){while(i<knots.length-1&&knots[i+1][0]<=x)i++;const p=knots[i],q=knots[Math.min(i+1,knots.length-1)],f=q[0]>p[0]?Math.max(0,Math.min(1,(x-p[0])/(q[0]-p[0]))):0;L.at[x-L.a]=p[1]+(q[1]-p[1])*f}
 const off=ok.filter(q=>Math.abs(q[1][0]-L.at[q[0]-L.a])>1.6).length;return off<ok.length*.2}
/* on a scan the dots of a line run into each other: does it get darker and lighter in equal steps? Gives the step, 1 = a plain line. v = brightness at every place, NaN = writing there */
function erStep(v,max,sure){const n=v.length,cor=(s,need)=>{let k=0,a=0,b=0,ab=0,aa=0,bb=0;const e=Math.floor(s),r=s-e;for(let i=0;i+e+1<n;i++){const f=v[i],g=r?v[i+e]*(1-r)+v[i+e+1]*r:v[i+e];if(f!==f||g!==g)continue;k++;a+=f;b+=g;ab+=f*g;aa+=f*f;bb+=g*g}if(k<need)return null;const q=(aa/k-a*a/k/k)*(bb/k-b*b/k/k);return q>9?(ab/k-a*b/k/k)/Math.sqrt(q):0};
 let sd=0,m=0,k=0;for(const f of v)if(f===f){m+=f;k++}if(k<18)return 1;m/=k;for(const f of v)if(f===f)sd+=(f-m)**2;if(Math.sqrt(sd/k)<7)return 1;
 /* a step fits when the brightness repeats after one, two, three ... steps; the smallest that fits is the step */
 const fit=(q,R)=>{let z=0,w=0;for(let r=1;r<=R;r++){const g=cor(q*r,10);if(g===null)break;z+=g;w++}return w>1?z/w:-1},c=[];for(let q=2.6;q<=max;q+=.08)c.push([q,fit(q,6)]);const top=Math.max(...c.map(o=>o[1]));if(!(top>(sure||.24)))return 1;
 const p=c.find((o,i)=>o[1]>=top*.8&&o[1]>=(c[i-1]||[0,-1])[1]&&o[1]>=(c[i+1]||[0,-1])[1]);if(!p)return 1;let best=p[0],bs=-9;for(let q=p[0]-.12;q<=p[0]+.12;q+=.01){const g=fit(q,12);if(g>bs){bs=g;best=q}}return best}
/* rows of small dots or dashes, all at the same distance */
function erDots(parts,w,h,tiny,lh){const D=parts.filter(q=>q.h<=tiny&&q.w<=tiny*2.2),used=new Set(),T=[];
 for(const q of D){if(used.has(q))continue;let l=D.filter(o=>!used.has(o)&&Math.abs(o.cy-q.cy)<=2+Math.abs(o.cx-q.cx)*.012);if(l.length<8)continue;
  /* the straight line through them */
  for(let r=0;r<2;r++){const n=l.length,mx=l.reduce((s,o)=>s+o.cx,0)/n,my=l.reduce((s,o)=>s+o.cy,0)/n,sx=l.reduce((s,o)=>s+(o.cx-mx)**2,0),b=sx?l.reduce((s,o)=>s+(o.cx-mx)*(o.cy-my),0)/sx:0;q.f=x=>my+(x-mx)*b;l=D.filter(o=>!used.has(o)&&Math.abs(o.cy-q.f(o.cx))<=1.8)}
  if(l.length<8)continue;l.sort((a,b)=>a.cx-b.cx);const gaps=l.slice(1).map((o,i)=>o.cx-l[i].cx),p0=erMed(gaps.filter(g=>g>1.5)),near=gaps.filter(g=>Math.abs(g-p0)<=Math.max(1.2,p0*.22));if(near.length<gaps.length*.45||p0>lh)continue;
  const p=near.reduce((s,g)=>s+g,0)/near.length,mw=erMed(l.map(o=>o.w)),mh=erMed(l.map(o=>o.h)),good=l.filter(o=>o.w<=mw*1.6+1&&o.h<=mh*1.6+1);if(good.length<7)continue;good.forEach(o=>used.add(o));
  const a=Math.max(0,Math.floor(good[0].x0-1)),b=Math.min(w,Math.ceil(good[good.length-1].x1+2)),L={a,b,t:mh,p,dots:good,f:q.f};T.push(L)}
 return T}
/* small printed squares (tick boxes), also with a tick over them: four straight sides and four corners. a = ink, sizes in pixels */
function erBoxes(a,w,h,min,max,big,ink,loose){const at=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&a[y*w+x],nr=(x,y,v)=>at(x,y)||(v?at(x-1,y)||at(x+1,y):at(x,y-1)||at(x,y+1)),out=[],R=[];
 for(let y=0;y<h;y++)for(let x=0,s=-1;x<=w;x++){if(x<w&&nr(x,y)){if(s<0)s=x}else if(s>=0){if(x-s>=min)R.push([y,s,x-1]);s=-1}}
 /* a side is there when nearly all of it is ink */
 const side=(x,y1,y2,all)=>{let n=0;for(let y=y1;y<=y2;y++)if(nr(x,y,1))n++;return n>=(y2-y1+1)*(loose&&!all?.82:.93)},open=(x,y1,y2)=>{let n=0;for(let y=y1;y<=y2;y++)if(at(x,y))n++;return n<(y2-y1+1)*.6};
 for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++){const[y1,a1,b1]=R[i],[y2,a2,b2]=R[j],H=y2-y1+1;if(H<min)continue;if(H>max)break;const s=Math.max(a1,a2),e=Math.min(b1,b2);if(e-s+1<min)continue;
  if(out.some(q=>Math.abs(q.y0-y1)<min*.5&&s<=q.x1&&e>=q.x0))continue;
  /* the run may be longer than the square, where a tick touches it */
  for(let x0=s;x0<=e-min+1&&x0<=s+max;x0++){if(!side(x0,y1,y2))continue;let hit=0;for(let x1=Math.min(e,x0+Math.min(max,Math.round(H*1.5)));x1>=x0+Math.max(min,Math.round(H*.67))-1;x1--)if(side(x1,y1,y2)){hit=x1;break}
   if(!hit)continue;const g=Math.max(2,Math.round(H*.2));if(!open(x0+g,y1+g,y2-g)&&!open(hit-g,y1+g,y2-g))continue;
   /* printed sides are thin, equally thick and straight; a letter that looks like a box is not */
   const thick=(n,f)=>{const v=[],c=[];for(let k=2;k<n-2;k++){let u=-9,z=-9;for(let e=-4;e<=4;e++)if(f(k,e)){if(u===-9)u=e;z=e}if(u>-9){v.push(z-u+1);c.push((u+z)/2)}}if(!v.length)return[99,0];const t=[...v].sort((a,b)=>a-b)[v.length>>1],l=c.filter((_,i)=>v[i]<=t+1),m=erMed(l);return[t,l.filter(q=>Math.abs(q-m)<=1).length/v.length]};
   const wd=hit-x0+1,S=[thick(wd,(k,e)=>at(x0+k,y1+e)),thick(wd,(k,e)=>at(x0+k,y2+e)),thick(H,(k,e)=>at(x0+e,y1+k)),thick(H,(k,e)=>at(hit+e,y1+k))],lo=Math.min(...S.map(q=>q[0]));
   /* four real corners: a D or an O has none */
   {const e=Math.max(1,Math.round(H*.05)),cr=(x,y)=>{for(let v=-e;v<=e;v++)for(let u=-e;u<=e;u++)if(at(x+u,y+v))return 1;return 0};if(cr(x0,y1)+cr(hit,y1)+cr(x0,y2)+cr(hit,y2)<4)continue}
   const sm=big&&H<big&&!loose;if(S.filter(q=>q[0]<=Math.max(lo+2,H*.13)&&q[1]>=.6).length<(sm?4:loose&&side(x0,y1,y2,1)&&side(hit,y1,y2,1)?2:3)||lo>H*(sm?.24:.16))continue;
   /* sides in the colour of a pen are writing */
   if(ink){const sd=(x,y,dx,dy,k)=>{let c=0;for(let u=0;u<k;u++)c+=ink(x+dx*u,y+dy*u);return c/k},v=[sd(x0,y1,1,0,wd),sd(x0,y2,1,0,wd),sd(x0,y1,0,1,H),sd(hit,y1,0,1,H)];if(v.filter(c=>c<=12).length<2)continue}out.push({x0,x1:hit,y0:y1,y1:y2});break}}
 return out}
/* the colour of a pen. Measured on scanned pages: print has 0 to 6, also a very dark blue pen has 20 and more */
const erSat=c=>c>13;
/* the tick box under a tap: only the square and what is written over it, not the word beside it */
function erSquare(img,fx,fy){try{const W=img.width,H=img.height,r=Math.round(W*.045),X=Math.round(fx*W)-r,Y=Math.round(fy*H)-r,s=2*r,c=document.createElement('canvas');c.width=c.height=s;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,s,s);x.drawImage(img,X,Y,s,s,0,0,s,s);const d=x.getImageData(0,0,s,s).data,a=new Uint8Array(s*s);for(let i=0;i<a.length;i++)a[i]=(d[i*4]*77+d[i*4+1]*151+d[i*4+2]*28)>>8<190?1:0;
 const l=erBoxes(a,s,s,Math.round(W*.0088),Math.round(W*.042),Math.round(W*.012),(x,y)=>erCol(d,(y*s+x)*4),1).map(q=>({q,g:(q.x1-q.x0)*.45}));let hit=l.filter(({q,g})=>r>=q.x0-g&&r<=q.x1+g&&r>=q.y0-g*1.6&&r<=q.y1+g);if(!hit.length&&l.length){/* a long tick: the box it goes through */
  let at=-1,bd=(W*.006)**2;for(let i=0;i<a.length;i++)if(a[i]){const e=(i%s-r)**2+((i/s|0)-r)**2;if(e<bd){bd=e;at=i}}if(at>=0){const seen=new Uint8Array(s*s),st=[at];seen[at]=1;while(st.length){const i=st.pop();for(const j of[i-1,i+1,i-s,i+s,i-s-1,i-s+1,i+s-1,i+s+1])if(j>=0&&j<a.length&&a[j]&&!seen[j]){seen[j]=1;st.push(j)}}
   hit=l.filter(({q})=>{const k=q.x1-q.x0;if(r<q.x0-k||r>q.x1+k*1.6||r<q.y0-k*1.6||r>q.y1+k*.6)return false;for(let y=q.y0;y<=q.y1;y++)for(let x=q.x0;x<=q.x1;x++)if(seen[y*s+x])return true;return false})}}
 if(!hit.length)return null;const far=({q})=>Math.hypot((q.x0+q.x1)/2-r,(q.y0+q.y1)/2-r);hit.sort((a,b)=>far(a)-far(b));const{q,g}=hit[0];return{x:(X+q.x0-g*.8)/W,y:(Y+q.y0-g)/H,w:(q.x1-q.x0+1+g*1.6)/W,h:(q.y1-q.y0+1+g*1.6)/H,sq:[(X+q.x0)/W,(Y+q.y0)/H,(X+q.x1)/W,(Y+q.y1)/H]}}catch(e){return null}}
/* a tick box of which the pen hid a part: thin straight black sides, and everywhere else on its four sides only ink that is being taken away.
   K = black print that stays, set = what is taken away */
function erHalf(K,set,w,h,min,max){const R=(w+1)*(h+1),hr=new Uint16Array(w*h),vr=new Uint16Array(w*h),hk=new Int32Array(R),vk=new Int32Array(R),k1=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&K[y*w+x],kh=(x,y)=>k1(x,y)||k1(x,y-1)||k1(x,y+1)?1:0,kv=(x,y)=>k1(x,y)||k1(x-1,y)||k1(x+1,y)?1:0,out=[];
 for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const i=y*w+x;hr[i]=kh(x,y)||set[i]?(x+1<w?hr[i+1]:0)+1:0;vr[i]=kv(x,y)||set[i]?(y+1<h?vr[i+w]:0)+1:0}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){hk[y*(w+1)+x+1]=hk[y*(w+1)+x]+kh(x,y);vk[(y+1)*(w+1)+x]=vk[y*(w+1)+x]+kv(x,y)}
 const H=(x,y,n)=>y<0||y>=h?0:hk[y*(w+1)+Math.min(w,x+n)]-hk[y*(w+1)+x],V=(x,y,n)=>x<0||x>=w?0:vk[Math.min(h,y+n)*(w+1)+x]-vk[y*(w+1)+x];
 for(let y=0;y+min<=h;y++)for(let x=0;x+min<=w;x++){const i=y*w+x;if(hr[i]<min||vr[i]<min)continue;const top=Math.min(max,vr[i]),wide=Math.min(max,hr[i]);
  for(let b=min;b<=top;b++){const j=(y+b-1)*w+x;if(hr[j]<min)continue;for(let a=Math.max(min,Math.round(b*.8));a<=Math.min(wide,hr[j],Math.round(b*1.25));a++){if(vr[i+a-1]<b)continue;
   const s=[H(x,y,a)/a,H(x,y+b-1,a)/a,V(x,y,b)/b,V(x+a-1,y,b)/b],full=s.filter(v=>v>.85).length,k=(s[0]+s[1])*a+(s[2]+s[3])*b;if(k<(a+b)*.9||full<1||s.filter(v=>v>.45).length<2)continue;
   /* thin: a little further in there is no print any more */
   const g=Math.max(4,Math.round(b*.25)),inn=[H(x+g,y+g,a-2*g)/(a-2*g),H(x+g,y+b-1-g,a-2*g)/(a-2*g),V(x+g,y+g,b-2*g)/(b-2*g),V(x+a-1-g,y+g,b-2*g)/(b-2*g)];if(inn.filter(v=>v>.5).length>1)continue;
   /* a side that runs on past the corner belongs to a larger square */
   let on=0;for(const[X,Y,u]of[[x+a+1,y,1],[x-4,y,1],[x+a+1,y+b-1,1],[x-4,y+b-1,1],[x,y+b+1,0],[x,y-4,0],[x+a-1,y+b+1,0],[x+a-1,y-4,0]])if(X>=0&&Y>=0&&(u?H(X,Y,3):V(X,Y,3))===3)on++;
   out.push({x0:x,y0:y,x1:x+a-1,y1:y+b-1,v:k/(a+b)/2-.12*on-.25*inn.reduce((p,q)=>p+q,0)/4,b})}}}
 const keep=[];out.sort((p,q)=>q.v-p.v||q.b-p.b).forEach(q=>{if(!keep.some(o=>o.x0<=q.x1&&o.x1>=q.x0&&o.y0<=q.y1&&o.y1>=q.y0))keep.push(q)});return keep}
/* connected ink */
function erParts(a,w,h){const id=new Int32Array(w*h).fill(-1),out=[],st=[];for(let i=0;i<w*h;i++){if(!a[i]||id[i]>=0)continue;const k=out.length,l=[];st.push(i);id[i]=k;let x0=w,x1=0,y0=h,y1=0;while(st.length){const j=st.pop(),x=j%w,y=j/w|0;l.push(j);if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;for(let v=-1;v<2;v++)for(let u=-1;u<2;u++){const X=x+u,Y=y+v,n=Y*w+X;if(X>=0&&Y>=0&&X<w&&Y<h&&a[n]&&id[n]<0){id[n]=k;st.push(n)}}}
  out.push({l,x0,x1,y0,y1,w:x1-x0+1,h:y1-y0+1,cx:(x0+x1)/2,cy:(y0+y1)/2})}return{id,out}}
/* the new pixels of the area: {X,Y,w,h,d (rgb), set (which pixels change)} */
function erPatch(tc,W,H,bx,by,bw,bh,bg,pen,pt,sq,more){const lh=Math.max(8,Math.min(bh,W*.022)),px=Math.round(Math.max(60,lh*3,W*.12)),py=Math.round(Math.max(20,lh*1.6)*(1+(more||0)*2)),X=Math.max(0,Math.floor(bx)-px),Y=Math.max(0,Math.floor(by)-py),w=Math.min(W,Math.ceil(bx+bw)+px)-X,h=Math.min(H,Math.ceil(by+bh)+py)-Y,bg0=bg;if(w<2||h<2)return null;
 const s=tc.getImageData(X,Y,w,h).data,n=w*h,m=new Uint8Array(n),C=new Uint8Array(n),l=new Uint8Array(n),x0=Math.floor(bx)-X,x1=Math.ceil(bx+bw)-X,y0=Math.floor(by)-Y,y1=Math.ceil(by+bh)-Y,inb=i=>{const x=i%w,y=i/w|0;return x>=x0&&x<x1&&y>=y0&&y<y1};
 {const c=[];for(let i=0;i<n;i+=7)c.push((s[i*4]*77+s[i*4+1]*151+s[i*4+2]*28)>>8);const v=c.sort((a,b)=>a-b)[Math.floor(c.length*.8)];if(v>(bg[0]*77+bg[1]*151+bg[2]*28)/256+12){const q=[[],[],[]];for(let i=0;i<n;i+=7)if(Math.abs(((s[i*4]*77+s[i*4+1]*151+s[i*4+2]*28)>>8)-v)<4)for(let k=0;k<3;k++)q[k].push(s[i*4+k]);bg=q.map(erMed)}}
 const bl=(bg[0]*77+bg[1]*151+bg[2]*28)>>8,bc=Math.max(...bg)-Math.min(...bg);for(let i=0,j=0;i<n;i++,j+=4){const r=s[j],g=s[j+1],b=s[j+2];l[i]=(r*77+g*151+b*28)>>8;C[i]=Math.max(r,g,b)-Math.min(r,g,b);m[i]=l[i]<Math.min(205,bl-28)||C[i]>bc+38&&l[i]<bl-14?1:0}
 const isPen=i=>erSat(C[i]-bc)?1:0;
 /* ---- what is printed ---- */
 const thin=Math.max(5,Math.round(lh*.22)),turn=a=>{const o=new Uint8Array(n);for(let y=0;y<h;y++)for(let x=0;x<w;x++)o[x*h+y]=a[y*w+x];return o},hz=erLines(m,w,h,x0,x1,Math.max(60,lh*2.2),thin,.85),vt=erLines(turn(m),h,w,y0,y1,Math.max(28,lh*1.8),thin,.95),line=new Uint8Array(n);
 const T=[...hz.map(L=>({...L,i:(x,y)=>y*w+x,H:h})),...vt.map(L=>({...L,i:(x,y)=>x*w+y,H:w}))];
 const bxs=erBoxes(m,w,h,Math.round(W*.0088),Math.round(W*.042),Math.round(W*.012),(x,y)=>C[y*w+x]-bc);if(sq){const q={x0:Math.round(sq[0]*W)-X,y0:Math.round(sq[1]*H)-Y,x1:Math.round(sq[2]*W)-X,y1:Math.round(sq[3]*H)-Y};if(!bxs.some(b=>b.x0<q.x1&&b.x1>q.x0&&b.y0<q.y1&&b.y1>q.y0)){q.tap=1;bxs.push(q)}}
 for(const q of bxs){const side=(A,B,at,H,i)=>{const c=[];for(let x=A+2;x<B-1;x++){let u=-1,v=-1;for(let y=at-3;y<=at+3;y++)if(y>=0&&y<H&&m[i(x,y)]){if(u<0)u=y;v=y}if(u>=0)c.push([(u+v)/2,v-u+1])}if(!c.length)return;const t=c.map(q=>q[1]).sort((a,b)=>a-b)[c.length>>2],md=erMed(c.filter(q=>q[1]<=t+1).map(q=>q[0]));T.push({a:A,b:B+1,t,p:1,sq:q,at:new Float32Array(B+1-A).fill(md),i,H})},hi=(x,y)=>y*w+x,vi=(x,y)=>x*w+y;
  side(q.x0,q.x1,q.y0,h,hi);side(q.x0,q.x1,q.y1,h,hi);side(q.y0,q.y1,q.x0,w,vi);side(q.y0,q.y1,q.x1,w,vi);const f=T.filter(L=>L.sq===q),t=Math.min(...f.map(L=>L.t));f.forEach(L=>{if(L.t>t+1)L.t=t+1})}
 for(const L of T){if(L.sq)continue;const v=new Float32Array(L.b-L.a),th=[],cc=[];for(let x=L.a;x<L.b;x++){const c=Math.round(L.at[x-L.a]);cc.push(c>=0&&c<L.H?Math.max(C[L.i(x,c)],c>0?C[L.i(x,c-1)]:0,c<L.H-1?C[L.i(x,c+1)]:0):0)}const c0=[...cc].sort((a,b)=>a-b)[Math.floor(cc.length*.15)];for(let x=L.a;x<L.b;x++){const c=Math.round(L.at[x-L.a]),q=L.c.get(x),r=Math.ceil(L.t/2);let s=0,k=0,cm=0;for(let y=c-r;y<=c+r;y++)if(y>=0&&y<L.H){s+=l[L.i(x,y)];k++}
   let far=0;for(const e of[-1,1])for(let u=3;u<6;u++){const y=c+e*(r+u);if(y>=0&&y<L.H&&m[L.i(x,y)])far=1}v[x-L.a]=far||!k||q&&q[1]>L.t+3||cc[x-L.a]>c0+34?NaN:s/k;if(q&&!far&&q[1]<=L.t+3)th.push(q[1])}
  /* short bits between two strokes are mostly pen: only the longer clean pieces are measured */
  {const o=v.slice(),N=v.length,sg=[];let s=0;for(let k=0;k<=N;k++)if(k===N||o[k]!==o[k]){const e=k<N?2:0,a=s?2:0;for(let u=s;u<k;u++)if(k-s<12||u<s+a||u>=k-e)v[u]=NaN;if(k-s>=12)sg.push([s,k,o.slice(s,k).reduce((q,g)=>q+g,0)/(k-s)]);s=k+1}
   const hi=Math.max(...sg.map(q=>q[2]));sg.forEach(q=>{if(q[2]<hi-28)for(let u=q[0];u<q[1];u++)v[u]=NaN});if([...v].filter(g=>g===g).length<22)v.set(o)}
  const p=erStep(v,Math.round(W*.013),L.i(1,0)===1?0:.55);if(p>1){L.p=p;const n=v.length,w=Math.max(3,Math.round(p)),roll=f=>{const o=new Float32Array(n).fill(NaN);for(let k=0;k<n;k++){let s=0,c=0;for(let u=0;u<w;u++){const g=f(k-(w>>1)+u);if(g===g){s+=g;c++}}if(c>=w*.7)o[k]=s/c}return o},pc=(o,q)=>{const l=[...o].filter(g=>g===g).sort((a,b)=>a-b);return l[Math.floor((l.length-1)*q)]||0};
    const lm=roll(k=>k<0||k>=n?NaN:v[k]),cm=roll(k=>{if(k<0||k>=n)return NaN;const c=Math.round(L.at[k]),r=Math.ceil(L.t/2);let s=0,z=0;for(let y=c-r;y<=c+r;y++)if(y>=0&&y<L.H){s+=C[L.i(k+L.a,y)];z++}return z?s/z:NaN}),lo=pc(lm,.65),co=pc(cm,.3),sl=Math.max(9,(pc(lm,.9)-lo)*2.5),sc=Math.max(6,(co-pc(cm,.05))*2.5);L.pen=new Uint8Array(n);for(let k=0;k<n;k++)if(lm[k]<lo-sl||cm[k]>co+sc)for(let u=Math.max(0,k-(w>>1));u<=Math.min(n-1,k+(w>>1));u++)L.pen[u]=1;
    if(th.length>5)L.t=Math.max(L.t,th.sort((a,b)=>a-b)[Math.floor(th.length*.88)])}}
 /* the side of a box, made longer by a stroke that goes on from it, is no line of its own */
 for(let k=T.length-1;k>=0;k--){const L=T[k];if(!L.sq&&T.some(o=>o.sq&&o.i(1,0)===L.i(1,0)&&Math.abs(o.at[0]-L.at[Math.max(0,Math.min(L.at.length-1,((o.a+o.b)>>1)-L.a))])<=2.5&&Math.min(o.b,L.b)-Math.max(o.a,L.a)>(o.b-o.a)*.6&&L.b-L.a<(o.b-o.a)*3.2))T.splice(k,1)}
 if(pen){/* a printed line stands out from both sides of it, in black, on most of its way; the edge of a bar, a letter with the pen on it and the grain of a shade do not */
  const sup=L=>{let c=0;const r=Math.ceil(L.t/2)+3;for(let x=L.a;x<L.b;x++){const y=Math.round(L.at[x-L.a]);let b=-1;for(let e=-1;e<2;e++)if(y+e>=0&&y+e<L.H){const i=L.i(x,y+e);if(m[i]&&!isPen(i)&&(b<0||l[i]<b))b=l[i]}if(b<0)continue;if((y-r<0||l[L.i(x,y-r)]>b+20)&&(y+r>=L.H||l[L.i(x,y+r)]>b+20))c++}return c/(L.b-L.a)};
  for(const q of bxs)if(!q.tap&&T.filter(L=>L.sq===q&&sup(L)>=.5).length<2)q.no=1;for(let k=T.length-1;k>=0;k--){const L=T[k];if(L.sq?L.sq.no:sup(L)<(L.p>1?.2:.45))T.splice(k,1)}for(let k=bxs.length-1;k>=0;k--)if(bxs[k].no)bxs.splice(k,1)}
 /* colour of a line itself; ink of another colour on it is the pen */
 const band=(L,x,f,e)=>{const c=L.at[x-L.a],r=L.t/2+e;for(let y=Math.max(0,Math.round(c-r));y<=Math.min(L.H-1,Math.round(c+r));y++)f(L.i(x,y),y)};
 for(const L of T){const cl=[];for(let x=L.a;x<L.b;x++)band(L,x,i=>{if(m[i])cl.push(C[i])},-.5);L.col=cl.length?cl.sort((a,b)=>a-b)[Math.floor(cl.length*(L.p>1?.35:.5))]:0;for(let x=L.a;x<L.b;x++)band(L,x,i=>{if(m[i]&&C[i]<=L.col+(L.p>1?24:32))line[i]=1},.5)}
 const rest=new Uint8Array(n);for(let i=0;i<n;i++)rest[i]=m[i]&&!line[i]?1:0;const tiny=Math.max(3,Math.round(lh*.17));
 const bits=erParts(rest,w,h).out,small=bits.filter(q=>q.h<=tiny&&q.w<=tiny*2.2);for(const L of erDots(bits,w,h,tiny,lh)){L.i=(x,y)=>y*w+x;L.H=h;
  /* writing hides dots: the row goes on under it as far as there is ink, up to the next real dot or the edge */
  const ink=x=>{const y=Math.round(L.f(x));for(let v=-1;v<2;v++)for(let u=-1;u<2;u++){const X=Math.round(x)+u,Y=y+v;if(X>=0&&Y>=0&&X<w&&Y<h&&m[Y*w+X])return true}return false},dot=x=>small.some(q=>Math.abs(q.cx-x)<L.p*.4&&Math.abs(q.cy-L.f(q.cx))<2);
  for(const s of[-1,1]){let x=s<0?L.a+L.p/2:L.b-L.p/2,end=x,miss=0;while(miss<2){x+=s*L.p;if(x<0||x>=w){end=s<0?0:w-1;break}if(ink(x)){miss=0;if(dot(x))end=x}else miss++}if(s<0)L.a=Math.max(0,Math.min(L.a,Math.floor(end-L.p/2)));else L.b=Math.min(w,Math.max(L.b,Math.ceil(end+L.p/2)))}
  L.at=new Float32Array(L.b-L.a);for(let x=L.a;x<L.b;x++)L.at[x-L.a]=L.f(x);L.col=erMed(L.dots.map(q=>erMed(q.l.map(i=>C[i]))));L.dots=L.dots.filter(q=>erMed(q.l.map(i=>C[i]))<=L.col+32);L.dots.forEach(q=>q.l.forEach(i=>{line[i]=1;rest[i]=0}));T.push(L)}
 /* ---- where the pen is on a line ---- */
 for(const L of T){const bad=new Uint8Array(L.b-L.a);for(let x=L.a;x<L.b;x++){let k=0;band(L,x,i=>{if(rest[i]||L.p>1&&C[i]>L.col+34)k++},2);if(k)for(let u=Math.max(L.a,x-2);u<=Math.min(L.b-1,x+2);u++)bad[u-L.a]=1}if(L.pen)for(let k=0;k<bad.length;k++)if(L.pen[k])bad[k]=1;L.bad=bad;for(let x=L.a;x<L.b;x++)if(bad[x-L.a])band(L,x,i=>{if(m[i])rest[i]=1},.5)}
 /* a coloured pen was tapped: black ink is taken out of the strokes, so a tick does not take its box or the word beside it along */
 const black=new Uint8Array(n),near=new Uint8Array(n);if(pen){for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!rest[i]||isPen(i))continue;let p=0,k=0;for(let v=-1;v<2;v++)for(let u=-1;u<2;u++){const A=x+u,B=y+v,j=B*w+A;if(A>=0&&B>=0&&A<w&&B<h&&rest[j]){k++;p+=isPen(j)}}if(p<=k*.5)black[i]=1}
  /* a dark pen looks black in its middle: print is only what also runs on well away from the colour */
  const D=Math.max(3,Math.round(W/470)),tmp=new Uint8Array(n);for(let y=0;y<h;y++)for(let x=0,k=-99;x<w;x++){const i=y*w+x;if(rest[i]&&!black[i])k=x;if(x-k<=D)tmp[i]=1}for(let y=0;y<h;y++)for(let x=w-1,k=1e9;x>=0;x--){const i=y*w+x;if(rest[i]&&!black[i])k=x;if(k-x<=D)tmp[i]=1}
  for(let x=0;x<w;x++){for(let y=0,k=-99;y<h;y++){const i=y*w+x;if(tmp[i])k=y;if(y-k<=D)near[i]=1}for(let y=h-1,k=1e9;y>=0;y--){const i=y*w+x;if(tmp[i])k=y;if(k-y<=D)near[i]=1}}
  for(const q of erParts(black,w,h).out){const f=q.l.filter(i=>!near[i]).length;if(f<Math.max(5,q.l.length*.2))for(const i of q.l)black[i]=0}for(let i=0;i<n;i++)if(black[i])rest[i]=0}
 /* ---- which ink goes ---- */
 const{id,out}=erParts(rest,w,h),set=new Uint8Array(n),go0=new Uint8Array(out.length),cut=[],mid=q=>erMed(q.l.map(i=>C[i]));out.forEach((q,k)=>{let c=0;for(const i of q.l)if(inb(i))c++;q.in=c/q.l.length;let p=0;for(const i of q.l)p+=isPen(i);q.pen=p/q.l.length;q.print=pen&&c&&q.pen<.4;if(!q.print&&(q.in>=.5||pen&&q.in>.2&&q.pen>.5&&q.w<lh*.6&&q.h<lh*.6))go0[k]=1});
 if(pen&&sq&&!pt){const A=sq[0]*W-X,B=sq[1]*H-Y,E=sq[2]*W-X,F=sq[3]*H-Y,ink=k=>out[k].pen>=.3||out[k].l.length>6&&out[k].pen>=.2;out.forEach((q,k)=>{if(!go0[k]&&ink(k)&&q.l.some(i=>i%w>=A&&i%w<=E&&(i/w|0)>=B&&(i/w|0)<=F))go0[k]=1});
  for(let r=0;r<3;r++){const add=new Set();out.forEach((q,k)=>{if(go0[k])for(const i of q.l){const x=i%w,y=i/w|0;for(let v=-6;v<7;v++)for(let u=-6;u<7;u++){const M=x+u,N=y+v;if(M<0||N<0||M>=w||N>=h)continue;const j=id[N*w+M];if(j>=0&&!go0[j]&&ink(j))add.add(j)}}});if(!add.size)break;add.forEach(j=>go0[j]=1)}}
 /* a black tick that runs on into a printed word: only the stroke itself, row by row up from the box, as long as it is as thin as a stroke */
 if(sq&&!pen&&!pt){const A=Math.round(sq[0]*W)-X,B=Math.round(sq[1]*H)-Y,E=Math.round(sq[2]*W)-X,F=Math.round(sq[3]*H)-Y;out.forEach((q,k)=>{if(go0[k]||q.l.length<20||!q.l.some(i=>i%w>A+2&&i%w<E-2&&(i/w|0)>B+2&&(i/w|0)<F-2))return;const runs=y=>{const o=[];for(let x=q.x0,s=-1;x<=q.x1+1;x++){const v=x<w&&id[y*w+x]===k;if(v&&s<0)s=x;if(!v&&s>=0){o.push([s,x-1]);s=-1}}return o},wd=[];for(let y=B+3;y<F-2;y++)runs(y).forEach(v=>{if(v[1]>A+2&&v[0]<E-2)wd.push(v[1]-v[0]+1)});if(!wd.length)return;const sw=erMed(wd)*1.7+2,n0=out.length,l=[];
   for(let y=B;y<=q.y1;y++)runs(y).forEach(v=>{if(v[1]>=x0&&v[0]<x1)for(let x=v[0];x<=v[1];x++)l.push(y*w+x)});let last=runs(B).filter(v=>v[1]>=x0&&v[0]<x1);for(let y=B-1;y>=q.y0&&last.length;y--){last=runs(y).filter(v=>v[1]-v[0]+1<=sw&&last.some(o=>o[0]<=v[1]+1&&o[1]>=v[0]-1));last.forEach(v=>{for(let x=v[0];x<=v[1];x++)l.push(y*w+x)})}
   if(!l.length)return;l.forEach(i=>id[i]=n0);q.l=q.l.filter(i=>id[i]===k);out.push({...q,l,in:1});cut.push(n0)});}
 const go=new Uint8Array(out.length);go0.forEach((v,i)=>go[i]=v);cut.forEach(k=>go[k]=1);
 /* only the one stroke under the finger */
 if(pt){go.fill(0);let b=-1,bd=1e9;const px=pt[0]*W-X,py=pt[1]*H-Y;out.forEach((q,k)=>{if(q.pen<.4)return;for(const i of q.l){const e=(i%w-px)**2+((i/w|0)-py)**2;if(e<bd){bd=e;b=k}}});if(b>=0)go[b]=1}
 /* a long stroke that runs on above or below: look further */
 if((more||0)<2&&out.some((q,k)=>go[k]&&q.w<W*.12&&(q.y0===0&&Y>0||q.y1===h-1&&Y+h<H)))return erPatch(tc,W,H,bx,by,bw,bh,bg0,pen,pt,sq,(more||0)+1);
 /* a crumb beside a stroke that goes, and not beside other writing, belongs to it */
 const big=out.filter((q,k)=>!go[k]&&q.l.length>lh*lh*.05),gone=out.filter((_,k)=>go[k]),dist=(a,b)=>Math.max(0,Math.max(a.x0,b.x0)-Math.min(a.x1,b.x1))+Math.max(0,Math.max(a.y0,b.y0)-Math.min(a.y1,b.y1));
 out.forEach((q,k)=>{if(go[k]||q.l.length>lh*lh*.05)return;const d=Math.min(1e9,...gone.map(o=>dist(q,o)));if(q.print&&d>3)return;if(d<=lh*(mid(q)>bc+38?.8:.22)&&!big.some(o=>dist(q,o)<=d))go[k]=1});
 /* a letter that only touches the box is not cut */
 if(!pen)for(let y=Math.max(0,y0);y<Math.min(h,y1);y++)for(let x=Math.max(0,x0);x<Math.min(w,x1);x++){const i=y*w+x,k=id[i];if(k<0||go[k]||out[k].in>=.3)set[i]=1}
 const soft=Math.max(2,Math.round(W/800))+(pen?3:0);out.forEach((q,k)=>{if(go[k])for(const i of q.l){const x=i%w,y=i/w|0;for(let v=-soft;v<=soft;v++)for(let u=-soft;u<=soft;u++){const A=x+u,B=y+v,j=B*w+A;if(A>=0&&B>=0&&A<w&&B<h&&(id[j]<0||go[id[j]]))set[j]=1}}});
 /* print under a coloured pen stays, with its soft rim */
 out.forEach((q,k)=>{if(!go[k]&&(q.print||q.in<.3))for(const i of q.l){const x=i%w,y=i/w|0;for(let v=-2;v<3;v++)for(let u=-2;u<3;u++){const A=x+u,B=y+v,j=B*w+A;if(A>=0&&B>=0&&A<w&&B<h&&(id[j]<0||!go[id[j]]))set[j]=0}}});
 if(pen)for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(!black[y*w+x])continue;for(let v=-1;v<2;v++)for(let u=-1;u<2;u++){const A=x+u,B=y+v,j=B*w+A;if(A>=0&&B>=0&&A<w&&B<h&&!(id[j]>=0&&go[id[j]]))set[j]=0}}
 const d=new Uint8ClampedArray(n*3);for(let i=0,j=0;i<n;i++,j+=3){d[j]=bg[0];d[j+1]=bg[1];d[j+2]=bg[2]}
 /* a shaded bar under the writing keeps its shade */
 {const z=8,good=i=>!set[i]&&!line[i]&&l[i]>120&&C[i]<bc+16;for(let y=0;y<h;y++)for(let X0=0;X0<w;X0+=z){let any=0;for(let x=X0;x<Math.min(w,X0+z);x++)if(set[y*w+x]){any=1;break}if(!any)continue;
  const G=[];for(let u=1,L=0,R=0;u<w&&(L<30||R<30);u++)for(let Y=Math.max(0,y-1);Y<=Math.min(h-1,y+1);Y++){if(L<30&&X0-u>=0&&good(Y*w+X0-u)){G.push(Y*w+X0-u);L++}if(R<30&&X0+z+u<w&&good(Y*w+X0+z+u)){G.push(Y*w+X0+z+u);R++}}
  if(G.length<24)continue;const v=G.map(i=>l[i]).sort((a,b)=>a-b);if(bl-v[Math.floor(v.length*.65)]<8)continue;
  /* the grain of the shade: copied from beside the writing */
  for(let x=X0;x<Math.min(w,X0+z);x++){const i=y*w+x;if(!set[i])continue;let g=-1;for(let u=3;u<w&&g<0;u++)for(const X of[x-u,x+u])if(X>=0&&X<w&&good(y*w+X)){g=y*w+X;break}if(g<0)continue;d[i*3]=s[g*4];d[i*3+1]=s[g*4+1];d[i*3+2]=s[g*4+2]}}}
 /* tick boxes under the pen: the hidden part of their sides is drawn again, and what is left of the tick at them goes */
 if(pen){const K=new Uint8Array(n);let any=0;for(let i=0;i<n;i++){K[i]=m[i]&&!set[i]&&!isPen(i)?1:0;any|=set[i]}
  const tidy=(X0,X1,Y0,Y1,r)=>{for(let y=Math.max(0,Math.floor(Y0-r-4));y<=Math.min(h-1,Y1+r+4);y++)for(let x=Math.max(0,Math.floor(X0-r-4));x<=Math.min(w-1,X1+r+4);x++){const i=y*w+x,on=x>=X0-r&&x<=X1+r&&y>=Y0-r&&y<=Y1+r&&!(x>X0+r&&x<X1-r&&y>Y0+r&&y<Y1-r);if(on||set[i]||!near[i]||!(m[i]||l[i]<bl-12))continue;set[i]=1;d[i*3]=bg[0];d[i*3+1]=bg[1];d[i*3+2]=bg[2]}};
  if(any)for(const q of erHalf(K,set,w,h,Math.round(W*.0085),Math.round(W*.042))){
   /* seen as a whole box already: then that one is drawn; seen in another size: this one, from black print alone, is right */
   const twin=bxs.filter(o=>o.x0<=q.x1&&o.x1>=q.x0&&o.y0<=q.y1&&o.y1>=q.y0);if(twin.some(o=>!o.tap||['x0','x1','y0','y1'].every(e=>Math.abs(o[e]-q[e])<=2)))continue;
   /* not on a shaded bar: those are letters */
   {const g=[];for(let y=Math.max(0,q.y0-9);y<=Math.min(h-1,q.y1+9);y+=2)for(let x=Math.max(0,q.x0-9);x<=Math.min(w-1,q.x1+9);x+=2)if(!set[y*w+x]&&l[y*w+x]>120)g.push(l[y*w+x]);if(g.length>9&&g.filter(v=>v<bl-14&&v>bl-90).length>g.length*.3)continue}
   /* a corner of a table is no box */
   if(T.some(L=>{if(L.sq)return false;const h=L.i(1,0)===1,[a,b,c,e]=h?[q.x0,q.x1,q.y0,q.y1]:[q.y0,q.y1,q.x0,q.x1],v=L.at[Math.max(0,Math.min(L.at.length-1,((a+b)>>1)-L.a))];return Math.min(b,L.b)-Math.max(a,L.a)>(b-a)*.5&&L.b-L.a>(b-a)*1.6&&(Math.abs(v-c)<3||Math.abs(v-e)<3)}))continue;twin.forEach(o=>o.off=1);const at=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&K[y*w+x]&&l[y*w+x]<bl-95,mid=(len,f)=>{const c=[],t=[];for(let k=3;k<len-3;k++){let u=null,v=null;for(let e=-3;e<=3;e++)if(f(k,e)){if(u===null)u=e;v=e}if(u!==null){c.push((u+v)/2);t.push(v-u+1)}}return{c,t}},a=q.x1-q.x0+1,b=q.y1-q.y0+1,S=[mid(a,(k,e)=>at(q.x0+k,q.y0+e)),mid(a,(k,e)=>at(q.x0+k,q.y1+e)),mid(b,(k,e)=>at(q.x0+e,q.y0+k)),mid(b,(k,e)=>at(q.x1+e,q.y0+k))],
    best=S.filter((s,k)=>s.t.length>(k<2?a:b)*.5),th=Math.max(1.5,Math.min(b*.12,...(best.length?best:S).map(s=>s.t.length?erMed(s.t):9))),r=th/2,off=S.map((s,k)=>s.c.length>4?Math.max(-1.5,Math.min(1.5,erMed(s.c))):0),X0=q.x0+off[2],X1=q.x1+off[3],Y0=q.y0+off[0],Y1=q.y1+off[1],dk=[];
   const on=(x,y)=>x>=X0-r&&x<=X1+r&&y>=Y0-r&&y<=Y1+r&&(Math.min(Math.abs(x-X0),Math.abs(x-X1))<=r||Math.min(Math.abs(y-Y0),Math.abs(y-Y1))<=r);
   for(let y=q.y0-3;y<=q.y1+3;y++)for(let x=q.x0-3;x<=q.x1+3;x++)if(at(x,y)&&on(x,y))dk.push([l[y*w+x],y*w+x]);if(dk.length<8)continue;dk.sort((u,v)=>u[0]-v[0]);const c=dk[Math.floor(dk.length*.4)][1]*4;
   for(let y=Math.max(0,q.y0-4);y<=Math.min(h-1,q.y1+4);y++)for(let x=Math.max(0,q.x0-4);x<=Math.min(w-1,q.x1+4);x++){const i=y*w+x;if(on(x,y)){if(set[i]){d[i*3]=s[c];d[i*3+1]=s[c+1];d[i*3+2]=s[c+2]}}}tidy(X0,X1,Y0,Y1,r)}
  if(any)for(const q of bxs){if(q.off)continue;const f=T.filter(L=>L.sq===q);if(f.length<4)continue;const v=f.map(L=>L.at[0]);let hit=0;for(let y=q.y0;y<=q.y1&&!hit;y++)for(let x=q.x0;x<=q.x1;x++)if(set[y*w+x]){hit=1;break}if(hit)tidy(v[2],v[3],v[0],v[1],f[0].t/2+.5)}}
 /* ---- the lines again: the clean pieces as they are, the others copied from the nearest clean piece ---- */
 for(const L of T){if(L.sq&&L.sq.off)continue;const N=L.b-L.a,hs=L.p>1?Math.round(L.p*.75):0,full=new Uint8Array(N);for(let k=0;k<N;k++){let g=1;for(let u=Math.max(0,k-hs);u<=Math.min(N-1,k+hs)&&g;u++)if(L.bad[u])g=0;full[k]=g}const some=full.some(v=>v),ok=k=>k>=0&&k<N&&(some?full[k]:!L.bad[k]);let any=false;for(let k=0;k<N;k++)if(!L.bad[k]){any=true;break}
  for(let x=L.a;x<L.b;x++){let hit=false;band(L,x,i=>{if(set[i])hit=true},1.5);if(!hit)continue;const k=x-L.a;let z=k;if(L.bad[k]){z=-1;for(let r=1;r*L.p<N&&z<0;r++){const u=Math.round(k-r*L.p),v=Math.round(k+r*L.p);z=ok(u)?u:ok(v)?v:-1}}
   const c=L.at[k];band(L,x,(i,y)=>{if(!set[i])return;let g=null;if(z>=0){const y2=Math.round(y-Math.round(c)+Math.round(L.at[z]));if(y2>=0&&y2<L.H)g=L.i(z+L.a,y2)}else if(!any&&L.p===1&&Math.abs(y-c)<=L.t/2)g=-2;if(g===null)return;const j=i*3;if(g===-2){if(l[i]<bl-28)d[j]=d[j+1]=d[j+2]=60;return}if(L.p>1&&!m[g]&&l[g]>bl-20)return;const q=[s[g*4],s[g*4+1],s[g*4+2]];if((q[0]*77+q[1]*151+q[2]*28)>>8<(d[j]*77+d[j+1]*151+d[j+2]*28)>>8){d[j]=q[0];d[j+1]=q[1];d[j+2]=q[2]}},1.5)}}
 return{X,Y,w,h,d,set}}
function stuErase(x,tc,P,o,W,H){const bx=o.x*W,by=o.y*H,bw=o.w*W,bh=o.h*H,bgc=rpBg(tc,W,H,bx,by,bw,bh),q=/(\d+),(\d+),(\d+)/.exec(bgc),bg=q?[+q[1],+q[2],+q[3]]:[255,255,255];
 /* dark ground (white text on a coloured bar): no ruled lines to keep */
 if(bg[0]*.3+bg[1]*.59+bg[2]*.11<150){x.fillStyle=bgc;x.fillRect(bx,by,bw,bh);return}
 const key=[P.img.src.length,P.img.src.slice(-48),W,bx|0,by|0,bw|0,bh|0,o.pen?1:0,o.pt||''].join();let R=erCache.get(key);if(R===undefined){R=erPatch(tc,W,H,bx,by,bw,bh,bg,!!o.pen,o.pt,o.sq);if(erCache.size>200)erCache.clear();erCache.set(key,R)}if(!R)return;
 const im=x.getImageData(R.X,R.Y,R.w,R.h);for(let i=0,j=0,k=0;i<R.set.length;i++,j+=4,k+=3)if(R.set[i]){im.data[j]=R.d[k];im.data[j+1]=R.d[k+1];im.data[j+2]=R.d[k+2]}x.putImageData(im,R.X,R.Y)}
/* was a coloured pen tapped? Then the black print around it stays. b = a tick box: any colour in it counts */
const erPix=(img,x0,y0,w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(img,x0,y0,w,h,0,0,w,h);return x.getImageData(0,0,w,h).data},erCol=(d,i)=>Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2]),erLum=(d,i)=>d[i]*.3+d[i+1]*.59+d[i+2]*.11;
function erPen(img,fx,fy,b){try{const W=img.width,H=img.height;if(b){const w=Math.max(4,Math.round(b.w*W)),h=Math.max(4,Math.round(b.h*H)),d=erPix(img,Math.round(b.x*W),Math.round(b.y*H),w,h);let n=0;for(let i=0;i<d.length;i+=4)if(erCol(d,i)>18&&erLum(d,i)<200)n++;return n>12}
 const r=Math.round(W*.012),d=erPix(img,Math.round(fx*W)-r,Math.round(fy*H)-r,2*r,2*r),q=[];for(let i=0;i<d.length;i+=4)if(erLum(d,i)<175)q.push([((i/4)%(2*r)-r)**2+((i/4/(2*r)|0)-r)**2,erCol(d,i)]);const l=q.sort((a,b)=>a[0]-b[0]).slice(0,18);return l.length>5&&l.filter(v=>v[1]>14).length>l.length*.5}catch(e){return false}}
/* the pen stroke under the finger, also a long one like a slash or a signature: its box and the point */
function erStroke(img,fx,fy){try{const W=img.width,H=img.height,R=Math.round(W*.3),X=Math.round(fx*W)-R,Y=Math.round(fy*H)-R,s=2*R,d=erPix(img,X,Y,s,s),r=Math.round(W*.007),ok=i=>erCol(d,i*4)>16&&erLum(d,i*4)<195;let at=-1,bd=1e9;for(let v=-r;v<=r;v++)for(let u=-r;u<=r;u++){const i=(R+v)*s+R+u;if(u*u+v*v<bd&&ok(i)){bd=u*u+v*v;at=i}}if(at<0)return null;
 const seen=new Uint8Array(s*s),st=[at];seen[at]=1;let n=0,x0=s,x1=0,y0=s,y1=0;while(st.length){const i=st.pop(),x=i%s,y=i/s|0;n++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;for(let v=-1;v<2;v++)for(let u=-1;u<2;u++){const A=x+u,B=y+v,j=B*s+A;if(A>=0&&B>=0&&A<s&&B<s&&!seen[j]&&ok(j)){seen[j]=1;st.push(j)}}}
 if(n<8)return null;return{x:(X+x0-1)/W,y:(Y+y0-1)/H,w:(x1-x0+3)/W,h:(y1-y0+3)/H,pt:[(X+at%s)/W,(Y+(at/s|0))/H]}}catch(e){return null}}
/* a tap where something was erased before. Pen that is still seen there: this tap takes it too. Nothing is gone right under the finger: it is a new tap (true).
   Otherwise null: the old writing comes back */
function erLeft(P,fx,fy){const c=document.createElement('canvas'),W=c.width=P.img.width,H=c.height=P.img.height;peDraw(c,P,false);const q=erStroke(c,fx,fy);let gone=0,ink=0;if(!q){const r=Math.round(W*.006),X=Math.round(fx*W)-r,Y=Math.round(fy*H)-r,a=erPix(P.img,X,Y,2*r,2*r),b=erPix(c,X,Y,2*r,2*r);for(let i=0;i<a.length;i+=4)if(erLum(a,i)<170){ink++;if(erLum(b,i)>erLum(a,i)+40)gone++}}c.width=c.height=1;return q||(ink>4&&gone<ink*.15?true:null)}
