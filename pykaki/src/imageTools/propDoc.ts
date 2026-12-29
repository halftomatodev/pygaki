// @ts-nocheck
// [이미지 편집] ⑧ 서류 제작기의 그리기 엔진 (화면은 DocMaker.tsx, 처음 내용은 docDefaults.ts, 칸 목록은 docForm.ts).
// 화면(React)을 모른다. PropDoc.render(서류, d, fx, wm) → canvas, 저장은 꼭 PropDoc.toPNG로.
//
// 결과물이 진짜 증빙으로 쓰이지 않게 하는 장치. 끄는 옵션을 만들지 않는다:
//  - 번호 앞자리는 늘 0 (biz, card, appr, shop, tel)
//  - 구석 문양은 늘 하나 (그림이 비면 달)
//  - PNG 파일 정보에 "Fictional game prop" (toPNG)
//  - 바코드와 QR은 읽히지 않는 무늬, 처음 내용은 지어낸 상호·약 이름만
// "가상", "소품" 같은 글자는 그림에 찍지 않는다. 확인은 app/smoke.cjs "서류 제작기"
//
// 그리는 순서: build[서류]가 글자 자리와 크기를 계산 → 잉크 층(d.dot이면 1배로 그려 흑백으로 끊음) → 번짐·얼룩·흐림
//  → 종이, 워터마크, 약 사진, 잉크를 합치고 가장자리를 자름. 영수증과 전표는 반각 12 × 전각 24 격자라 글꼴이 바뀌어도 줄이 맞는다
const engine=(()=>{
const EMBLEMS=['달','별','눈','꽃','열쇠','집'];
function emblem(c,kind,x,y,q){c.save();c.translate(x,y);c.scale(q,q);c.strokeStyle=c.fillStyle='#333';c.lineWidth=.09;c.beginPath();c.arc(0,0,1,0,7);c.stroke();c.lineWidth=.04;c.beginPath();c.arc(0,0,.84,0,7);c.stroke();
  const star=(a,b,R)=>{c.beginPath();for(let i=0;i<10;i++){const t=-Math.PI/2+i*Math.PI/5,k=i%2?R*.42:R;c.lineTo(a+Math.cos(t)*k,b+Math.sin(t)*k)}c.fill()};
  if(kind==='별')star(0,.03,.62);else if(kind==='꽃'){for(let i=0;i<5;i++){const t=-Math.PI/2+i*Math.PI*.4;c.beginPath();c.arc(Math.cos(t)*.38,Math.sin(t)*.38,.22,0,7);c.fill()}c.globalCompositeOperation='destination-out';c.beginPath();c.arc(0,0,.15,0,7);c.fill()}
  else if(kind==='열쇠'){c.lineWidth=.14;c.beginPath();c.arc(-.3,0,.23,0,7);c.stroke();c.beginPath();c.moveTo(-.07,0);c.lineTo(.62,0);c.moveTo(.56,0);c.lineTo(.56,.28);c.moveTo(.32,0);c.lineTo(.32,.22);c.stroke()}
  else if(kind==='집'){c.beginPath();c.moveTo(-.62,-.02);c.lineTo(0,-.6);c.lineTo(.62,-.02);c.closePath();c.fill();c.fillRect(-.42,0,.84,.5);c.globalCompositeOperation='destination-out';c.fillRect(-.11,.14,.22,.36)}
  else if(kind==='눈'){c.lineWidth=.1;c.beginPath();c.moveTo(-.62,0);c.quadraticCurveTo(0,-.62,.62,0);c.quadraticCurveTo(0,.62,-.62,0);c.stroke();c.beginPath();c.arc(0,0,.17,0,7);c.fill()}
  else{c.beginPath();c.arc(-.08,0,.55,.75,5.53);c.quadraticCurveTo(-.2,0,.32,.375);c.fill();star(.36,0,.2)}c.restore()}
const FONTS={gulim:'"UserFont","GulimChe","굴림체","Malgun Gothic",monospace',
 dotum:'"DotumChe","돋움체","Malgun Gothic",monospace',
 batang:'"BatangChe","바탕체","Malgun Gothic",monospace',
 sans:'"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif'};
const BRANDFONT='"Arial Black","Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif';
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v, sstep=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const won=n=>Number(n||0).toLocaleString('en-US'), num=v=>Number(String(v??'').replace(/[^\d.-]/g,''))||0;
const imgs={},ready={};
function loadImg(src){if(!src)return null;if(imgs[src])return imgs[src];return imgs[src]=new Promise(r=>{const i=new Image();i.onload=()=>{ready[src]=i;r(i)};i.onerror=()=>r(null);i.src=src})}

/* ---------- 노이즈 ---------- */
function noise(w,h,cell,seed,oct=1){ // 값 노이즈, 1/4 해상도 격자로 만들어 보간
  const q=4,W=Math.ceil(w/q)+2,H=Math.ceil(h/q)+2,o=new Float32Array(W*H);let amp=1,tot=0;
  for(let k=0;k<oct;k++){const c=Math.max(1,cell/q/(1<<k)),gw=Math.ceil(W/c)+2,gh=Math.ceil(H/c)+2,r=rng(seed+k*977),g=new Float32Array(gw*gh);
    for(let i=0;i<g.length;i++)g[i]=r();
    for(let y=0;y<H;y++){const fy=y/c,iy=fy|0;let ty=fy-iy;ty=ty*ty*(3-2*ty);
      for(let x=0;x<W;x++){const fx=x/c,ix=fx|0;let tx=fx-ix;tx=tx*tx*(3-2*tx);const p=iy*gw+ix;
        const a=g[p]+(g[p+1]-g[p])*tx,b=g[p+gw]+(g[p+gw+1]-g[p+gw])*tx;o[y*W+x]+=amp*(a+(b-a)*ty)}}
    tot+=amp;amp*=.5}
  for(let i=0;i<o.length;i++)o[i]/=tot;
  return (x,y)=>{const fx=x/q,fy=y/q,ix=fx|0,iy=fy|0,tx=fx-ix,ty=fy-iy,p=iy*W+ix;const a=o[p]+(o[p+1]-o[p])*tx,b=o[p+W]+(o[p+W+1]-o[p+W])*tx;return a+(b-a)*ty}}
function box(src,w,h,rx,ry,pass=2){ // 분리형 박스 블러
  let a=src,b=new Float32Array(src.length);if(a===src)a=Float32Array.from(src);
  for(let p=0;p<pass;p++){
    if(rx>0){const n=2*rx+1;for(let y=0;y<h;y++){const o=y*w;let s=a[o]*rx;for(let i=0;i<=rx;i++)s+=a[o+Math.min(i,w-1)];
      for(let x=0;x<w;x++){b[o+x]=s/n;s+=a[o+Math.min(x+rx+1,w-1)]-a[o+Math.max(x-rx,0)]}}[a,b]=[b,a]}
    if(ry>0){const n=2*ry+1,s=new Float32Array(w);for(let x=0;x<w;x++){s[x]=a[x]*ry;for(let i=0;i<=ry;i++)s[x]+=a[Math.min(i,h-1)*w+x]}
      for(let y=0;y<h;y++){const o=y*w,ad=Math.min(y+ry+1,h-1)*w,su=Math.max(y-ry,0)*w;for(let x=0;x<w;x++){b[o+x]=s[x]/n;s[x]+=a[ad+x]-a[su+x]}}[a,b]=[b,a]}}
  return a}

/* ---------- 감열지 조판: 반각 12 × 전각 24 격자 ---------- */
const CW=12,CH=24;
const cw=c=>{const p=c.codePointAt(0);return p>=0x1100&&!(p>=0xff61&&p<=0xffdc)||'※◈◆■●○★☆→←'.includes(c)?2:1};
const sw=s=>{let n=0;for(const c of String(s))n+=cw(c);return n};
function wrapCells(s,max){const out=[];for(const ln of String(s).split('\n')){let cur='',n=0;for(const c of ln){const k=cw(c);if(n+k>max){out.push(cur);cur='';n=0}cur+=c;n+=k}out.push(cur)}return out}
const solid=img=>{const c=mk(64,64),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,64,64);const b=g.getImageData(0,0,64,64).data;let n=0;for(let i=3;i<b.length;i+=4)if(b[i]<40)n++;return n<=64*64*.03}; // 투명한 데가 없는 그림인지
// 감열지에 찍는 로고: 바탕이 투명한 그림은 모양 그대로 검게, 바탕이 있는 그림은 어두운 만큼 점으로
function thermal(img,w,h){const c=mk(w,h),g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(img,0,0,c.width,c.height);const D=g.getImageData(0,0,c.width,c.height),b=D.data;let n=0;for(let i=3;i<b.length;i+=4)if(b[i]<40)n++;if(n>c.width*c.height*.03)return img;
  const B=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];for(let y=0,i=0;y<c.height;y++)for(let x=0;x<c.width;x++,i+=4){const v=1-(b[i]*.3+b[i+1]*.59+b[i+2]*.11)/255;b[i+3]=v*1.25>(B[(y>>1)%4*4+(x>>1)%4]+1.5)/17?255:0;b[i]=b[i+1]=b[i+2]=0}g.putImageData(D,0,0);return c}
class Tape{
  constructor(d){this.d=d;this.cols=+d.cols||44;this.M=30;this.W=this.cols*CW+this.M*2;this.lh=+d.lh||28;this.y=34;this.ops=[];this.fam=FONTS[d.font]||FONTS.gulim}
  put(s,x,y,o={}){this.ops.push(c=>{const sx=o.w||1,sy=o.h||1;c.font=`${o.bold?'bold ':''}${CH}px ${this.fam}`;c.fillStyle=o.color||'#000';c.textBaseline='alphabetic';let cx=x;
    for(const ch of String(s)){const cell=cw(ch)*CW;if(ch!==' '){const m=c.measureText(ch).width||cell,k=m>cell+.5?cell/m:1;c.save();c.translate(cx+(cell-m*k)/2*sx,y+20*sy);c.scale(sx*k,sy);c.fillText(ch,0,0);if(o.heavy)c.fillText(ch,.7,0);c.restore()}cx+=cell*sx}})}
  text(s,o={}){const w=o.w||1,h=o.h||1;for(const ln of wrapCells(s,Math.floor(this.cols/w))){const L=sw(ln)*CW*w,full=this.cols*CW,x=this.M+(o.align==='c'?(full-L)/2:o.align==='r'?full-L:0);this.put(ln,x,this.y,o);this.y+=Math.max(this.lh,CH*h+4)}return this}
  lr(a,b,o={}){const w=o.w||1,bw=o.bw||w,h=Math.max(o.h||1,o.bh||1);const A=String(a??''),B=String(b??'');
    if(sw(A)*w+sw(B)*bw+1>this.cols){this.text(A,o);this.text(B,{...o,w:bw,align:'r'});return this}
    this.put(A,this.M,this.y+(h-(o.h||1))*CH/2,o);this.put(B,this.M+(this.cols-sw(B)*bw)*CW,this.y,{...o,w:bw,h:o.bh||o.h,heavy:o.bheavy??o.heavy});this.y+=Math.max(this.lh,CH*h+4);return this}
  cells(arr){for(const[s,end,o]of arr)this.put(s,this.M+(end-sw(s))*CW,this.y,o||{});this.y+=this.lh;return this}
  rule(c='-'){this.put(c.repeat(this.cols),this.M,this.y);this.y+=this.lh;return this}
  gap(n=12){this.y+=n;return this}
  barcode(v,h=64){const r=rng([...String(v)].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7)),w=this.cols*CW*.74,x0=this.M+(this.cols*CW-w)/2,y=this.y;
    this.ops.push(c=>{c.fillStyle='#000';let x=x0;while(x<x0+w){const b=2*(1+(r()*3|0));c.fillRect(x,y,b,h);x+=b+2*(1+(r()*2.4|0))}});this.y+=h+4;return this.text(v,{align:'c'})}
  qr(v,m=5){const n=25,r=rng([...'qr'+v].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7)),x0=this.M+Math.round((this.cols*CW-n*m)/2),y0=this.y,dots=[];
    const eye=(a,b)=>{for(const[s,t]of[[0,0],[n-7,0],[0,n-7]])if(a>=s-1&&a<=s+7&&b>=t-1&&b<=t+7){const k=Math.max(Math.abs(a-s-3),Math.abs(b-t-3));return k===3||k<2?1:0}return-1};
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){const k=eye(x,y),on=r()<.48;if(k<0?on:k)dots.push([x,y])}
    this.ops.push(c=>{c.fillStyle='#000';for(const[x,y]of dots)c.fillRect(x0+x*m,y0+y*m,m,m)});this.y+=n*m+8;return this}
  brand(name,style,size,img){const maxW=this.cols*CW,y=this.y;
    if(img){const k=Math.min(maxW*.8/img.width,size*1.5/img.height),w=img.width*k,h=img.height*k;const p=thermal(img,w,h);this.ops.push(c=>c.drawImage(p,Math.round(this.M+(maxW-w)/2),Math.round(y),w,h));this.y+=h+14;return this}
    if(!name)return this;const boxed=style==='invert'||style==='box';
    this.ops.push(c=>{let s=size;const f=()=>c.font=`${style==='italic'?'italic ':''}900 ${s}px ${BRANDFONT}`;f();let w=c.measureText(name).width;const lim=maxW*(boxed?.86:.96);if(w>lim){s*=lim/w;f();w=c.measureText(name).width}
      const cx=this.M+maxW/2,cy=y+size*.62;c.textAlign='center';c.textBaseline='middle';
      if(style==='invert'){c.fillRect(cx-w/2-22,y,w+44,size*1.24);c.globalCompositeOperation='destination-out';c.fillText(name,cx,cy);c.globalCompositeOperation='source-over'}
      else{c.fillStyle='#000';c.fillText(name,cx,cy);c.lineWidth=4;if(style==='box')c.strokeRect(cx-w/2-22,y+2,w+44,size*1.2);if(style==='line'){c.fillRect(cx-w/2,y+size*1.2,w,5)}}
      c.textAlign='left'});this.y+=size*1.24+16;return this}
  done(){this.H=this.y+46;return{W:this.W,H:this.H,mono:true,dot:this.d.dot,ink:c=>this.ops.forEach(f=>f(c))}}
}
const biz=v=>'000-00-'+String(v||'').replace(/\D/g,'').slice(0,5).padStart(5,'0');
const card=v=>'0000-00**-****-'+String(v||'').replace(/\D/g,'').slice(-4).padStart(4,'0');
const dg=v=>String(v||'').replace(/\D/g,''),appr=v=>'0000'+dg(v).slice(-4).padStart(4,'0'),shop=v=>'000'+dg(v).slice(-6).padStart(6,'0'),tel=v=>v?'000-'+String(v).replace(/^0\d{0,2}-/,''):'';
const custom=d=>d.emblem==='그리기'?d.emblemDraw:d.emblem==='이미지'?d.emblemImg:'';
function drawEmblem(c,d,x,y,q){const src=custom(d),im=src&&inkImg(src);if(!im||blank(im))return emblem(c,EMBLEMS.includes(d.emblem)?d.emblem:EMBLEMS[0],x,y,q);const R=d.emblemRing!==false,z=(R?1.3:2)*q,B=bounds(im),k=Math.min(z/B.w,z/B.h);if(R){c.save();c.strokeStyle='#333';c.lineWidth=q*.09;c.beginPath();c.arc(x,y,q,0,7);c.stroke();c.restore()}c.drawImage(im,B.x,B.y,B.w,B.h,x-B.w*k/2,y-B.h*k/2,B.w*k,B.h*k)}
function bounds(c){if(c.bb)return c.bb;const W=c.width,H=c.height,b=c.getContext('2d').getImageData(0,0,W,H).data;let x0=W,y0=H,x1=0,y1=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(b[(y*W+x)*4+3]>40){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}return c.bb={x:x0,y:y0,w:Math.max(1,x1-x0+1),h:Math.max(1,y1-y0+1)}}
function blank(c){if(c.isBlank!==undefined)return c.isBlank;const b=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<b.length;i+=4)if(b[i]>60)n++;return c.isBlank=n<c.width*c.height*.004}
const sum=it=>it.reduce((a,i)=>a+num(i.price)*num(i.qty)-num(i.disc),0);
const lines=s=>String(s||'').split('\n');

const build={
receipt1(d){const t=new Tape(d),u=d.unit||'';
  if(d.slogan)t.text(d.slogan,{align:'c'});t.text(d.company);if(d.addr)t.text('매장:'+d.addr);t.text(`대표:${d.ceo} ${biz(d.biz)}`);if(d.hq)t.text('본사:'+d.hq);t.rule('=');
  if(d.notice){lines(d.notice).forEach(l=>l.trim()==='---'?t.rule('='):t.text(l,{align:'c'}));t.rule('=')}
  t.lr(`[POS ${d.pos}]`,d.date);t.rule('=');const C=t.cols;
  for(const i of d.items){const nm=wrapCells(i.name,C-22)[0];t.put(nm,t.M,t.y);t.cells([[won(num(i.price)),C-12],[String(i.qty),C-8],[won(num(i.price)*num(i.qty)-num(i.disc)),C]]);if(i.code)t.text(`[${i.code}]`)}
  const s=sum(d.items),net=Math.round(s/1.1);const r=(a,b)=>{t.put(a,t.M+(C-32)*CW,t.y);t.cells([[won(b)+u,C]])};
  t.gap(4);r('과세  합계',net);r('부  가  세',s-net);r('판매  합계',s);t.rule('=');t.lr(d.pay,won(s)+u);t.rule('-');
  if(d.cardName){t.lr(d.cardName,card(d.cardNo));t.lr('승인번호 '+appr(d.appr),'승인금액 '+won(s));t.rule('-')}
  if(d.tail)lines(d.tail).forEach(l=>t.text(l));t.gap(6);if(d.barcode)t.barcode(d.barcode);if(d.foot){t.rule('-');lines(d.foot).forEach(l=>t.text(l,{align:'c'}))}return t.done()},
slip(d){const t=new Tape(d),u=' '+(d.unit||'원'),B={w:2,heavy:1};
  t.gap(24);t.lr('상호: '+d.company,'대표자: '+d.ceo);t.lr('사업자번호: '+biz(d.biz),'TEL: '+tel(d.tel));t.text('주소: '+d.addr);
  t.gap(4);t.text(`${d.cardName} 매출표`,B);t.text('('+d.kind+')');t.gap(4);
  t.lr('CATID: '+d.cat,'일련번호: '+d.serial);t.text(card(d.cardNo),{w:1.7,heavy:1});t.text('거래일시: '+d.date);
  t.put('승인번호: ',t.M,t.y);t.put(appr(d.appr),t.M+10*CW,t.y,B);t.y+=t.lh;t.lr('가맹점번호: '+shop(d.shopNo),d.net);t.lr('매입사명: '+d.acq,`할부: [${d.inst}]`);
  const amt=(a,v,h)=>t.lr(a,won(v)+u,{bw:1.7,bheavy:1,h,bh:h});
  const tot=num(d.amount);if(d.tax==='free')amt('비과세금액:',tot);else{const n=Math.round(tot/1.1);t.lr('과세금액:',won(n)+u);t.lr('부 가 세:',won(tot-n)+u)}
  amt('총 합 계:',tot);lines(d.note).forEach(l=>t.text(l));t.lr('고유번호: '+d.uid,d.sign);t.text(`${d.foot} (${d.copy})`);t.gap(20);return t.done()},
receipt2(d,im){const t=new Tape(d),u=d.unit||'',C=t.cols;t.brand(d.brand,d.brandStyle,+d.brandSize||64,im.logo);
  if(d.call){t.text('호출번호 : '+d.call,{align:'c',w:2,h:2,heavy:1});t.gap(8)}
  t.text(`[${d.copy}]`);t.lr('매장 : '+d.store,'TEL : '+tel(d.tel));t.text(d.addr);t.lr('사업자번호 : '+biz(d.biz),'대표자 : '+d.ceo);t.gap(4);t.text(`[${d.kind}] ${d.date}  ${d.pos}`);t.rule('-');
  t.put('품  목  명',t.M,t.y);t.y+=t.lh;t.cells([['단  가',14],['수  량',24],['할  인',34],['금  액',C]]);t.rule('-');
  for(const i of d.items){t.text(i.name);t.cells([[won(num(i.price)),14],[String(i.qty),22],[won(num(i.disc)),32],[won(num(i.price)*num(i.qty)-num(i.disc)),C]])}
  t.rule('-');const s=sum(d.items),n=Math.round(s/1.1);t.lr('부가세 과세 물품가액',won(n)+u);t.lr('부      가      세',won(s-n)+u);if(d.taxnote)t.text('  '+d.taxnote);
  t.lr('합      계',won(s)+u,{h:2,bh:2,heavy:1});t.rule('-');t.lr(d.pay,won(s)+u);if(d.cardName){t.lr('카드번호 : '+card(d.cardNo),d.cardName);t.lr('승인번호 : '+appr(d.appr),'일시불')}t.rule('-');
  lines(d.foot).forEach(l=>t.text(l,{align:'c'}));if(d.barcode){t.gap(8);t.barcode(d.barcode)}return t.done()},
order(d,im){const t=new Tape(d),u=d.unit||'',C=t.cols;t.gap(10);if(im.logo)t.brand('','',+d.logoSize||64,im.logo);
  if(d.call){t.brand(d.call,'invert',+d.callSize||110);t.gap(8)}
  if(d.title)t.text(`[ ${d.title} ]`,{align:'c',w:1.5,h:2});t.gap(14);
  t.text('매장 : '+d.store);t.text('TEL : '+tel(d.tel));t.text('기기번호 : '+d.pos);t.text('영수번호 : '+d.no);t.gap(10);
  if(d.eat)lines(d.eat).forEach(l=>t.text(l&&`[ ${l} ]`));t.gap(6);t.rule('-');t.put('품목명',t.M,t.y);t.cells([['수량',C-12],['금액',C]]);t.rule('-');
  for(const i of d.items){const B={h:1.6,heavy:1},w=wrapCells(i.name,C-18),y=t.y;t.put(String(i.qty),t.M+(C-14)*CW,y,B);const p=won(num(i.price)*num(i.qty)-num(i.disc))+u;t.put(p,t.M+(C-sw(p))*CW,y,B);w.forEach(l=>{t.put(l,t.M,t.y,B);t.y+=44});
    if(i.opt)lines(i.opt).forEach(l=>t.text(l))}
  t.rule('-');t.gap(4);t.text('주문일자 : '+d.date);t.rule('-');if(d.foot)lines(d.foot).forEach(l=>t.text(l,{align:'c'}));if(d.qr){t.gap(16);t.qr(d.call+d.date)}return t.done()},
back(d,im){return backSide(d,im)},
med(d){return({table:medA,card:medB,app:medC}[d.layout]||medA)(d)}
};

/* ---------- 알약 ---------- */
const COLORS={ // 의약품 식별 검색의 색 계열
 '하양':{'하양':'#f4f2ec'},'빨강 계열':{'노랑':'#f0cf4a','주황':'#e88a3c','분홍':'#eea6b4','빨강':'#cf3d3a','갈색':'#8d5a3a'},
 '초록 계열':{'연두':'#a9cf5b','초록':'#3b9a57','청록':'#2f9c98'},'파랑 계열':{'파랑':'#3f7fd0','남색':'#2b3f7d'},'보라 계열':{'자주':'#94305f','보라':'#7d55b5'},
 '회색':{'회색':'#96979a'},'검정':{'검정':'#2a2a2c'},'투명':{'투명':'#e9e6da'}};
const hex=n=>{for(const f in COLORS)if(COLORS[f][n])return COLORS[f][n];return'#f4f2ec'};
const SHAPES=['원형','타원형','장방형','삼각형','사각형','마름모형','오각형','육각형','팔각형','기타'], OTHER=['하트','물방울','반달','땅콩','별','꽃'];
function rpoly(p,r){let s='';const n=p.length;for(let i=0;i<n;i++){const a=p[(i+n-1)%n],b=p[i],c=p[(i+1)%n],k=(u,v)=>{const L=Math.hypot(v[0]-u[0],v[1]-u[1]),q=Math.min(r/L,.5);return[u[0]+(v[0]-u[0])*q,u[1]+(v[1]-u[1])*q]},m=k(b,a),e=k(b,c);s+=`${i?'L':'M'}${m[0].toFixed(3)} ${m[1].toFixed(3)}Q${b[0].toFixed(3)} ${b[1].toFixed(3)} ${e[0].toFixed(3)} ${e[1].toFixed(3)}`}return s+'Z'}
const reg=(n,rot,r=1)=>Array.from({length:n},(_,i)=>{const a=rot+i*2*Math.PI/n;return[Math.cos(a)*r,Math.sin(a)*r]});
const ell=(a,b)=>`M${-a} 0A${a} ${b} 0 1 1 ${a} 0A${a} ${b} 0 1 1 ${-a} 0Z`;
function shapePath(sh,other,form){
  if(form==='경질캡슐')return'M-.72 -.36H.72A.36 .36 0 0 1 .72 .36H-.72A.36 .36 0 0 1 -.72 -.36Z';
  const U=-Math.PI/2;switch(sh){case'원형':return ell(.82,.82);case'타원형':return ell(1.05,.62);case'장방형':return'M-.68 -.4H.68A.4 .4 0 0 1 .68 .4H-.68A.4 .4 0 0 1 -.68 -.4Z';
  case'삼각형':return rpoly(reg(3,U,1.02).map(p=>[p[0],p[1]+.2]),.3);case'사각형':return rpoly([[-.72,-.72],[.72,-.72],[.72,.72],[-.72,.72]],.2);case'마름모형':return rpoly([[0,-.78],[1.08,0],[0,.78],[-1.08,0]],.24);
  case'오각형':return rpoly(reg(5,U,.94),.22);case'육각형':return rpoly(reg(6,0,.92),.18);case'팔각형':return rpoly(reg(8,Math.PI/8,.88),.14)}
  switch(other){case'하트':return'M0 .82C-.5 .45 -.95 .1 -.92 -.32C-.9 -.8 -.25 -.9 0 -.42C.25 -.9 .9 -.8 .92 -.32C.95 .1 .5 .45 0 .82Z';case'물방울':return'M0 -.98C.12 -.62 .7 -.1 .7 .28A.7 .66 0 0 1 -.7 .28C-.7 -.1 -.12 -.62 0 -.98Z';case'반달':return rpoly([[-.98,.36],[-.86,-.3],[-.4,-.62],[.4,-.62],[.86,-.3],[.98,.36]],.3);
  case'땅콩':return'M-1 0C-1 -.62 -.38 -.62 0 -.36C.38 -.62 1 -.62 1 0C1 .62 .38 .62 0 .36C-.38 .62 -1 .62 -1 0Z';case'별':return rpoly(Array.from({length:10},(_,i)=>{const a=U+i*Math.PI/5,r=i%2?.56:1;return[Math.cos(a)*r,Math.sin(a)*r]}),.16);
  default:return rpoly(Array.from({length:12},(_,i)=>{const a=U+i*Math.PI/6,r=i%2?.62:.95;return[Math.cos(a)*r,Math.sin(a)*r]}),.3)}}
const shade=(h,k)=>{const n=parseInt(h.slice(1),16);return'rgb('+[n>>16,n>>8&255,n&255].map(v=>Math.round(k>0?v+(255-v)*k:v*(1+k))).join()+')'};
function pill(c,x,y,r,p,side){
  const ph=(side==='back'&&p.photo2)||p.photo,im=ph&&ready[ph];if(im){const k=Math.min(2*r/im.width,2*r/im.height);c.drawImage(im,x-im.width*k/2,y-im.height*k/2,im.width*k,im.height*k);return}
  const etc={'점안액':eye,'가루약(포)':sachet,'시럽':bottle,'연고':tube};c.save();c.translate(x,y);c.scale(r,r);
  if(p.form==='기타'){(etc[p.formEtc]||eye)(c,hex(p.color),p);c.restore();return}
  const base=hex(p.color),path=new Path2D(shapePath(p.shape,p.other,p.form)),clear=p.color==='투명',cap=p.form==='경질캡슐',soft=p.form==='연질캡슐';
  c.save();c.shadowColor='rgba(0,0,0,.45)';c.shadowBlur=r*.16;c.shadowOffsetX=r*.04;c.shadowOffsetY=r*.09;c.fillStyle=base;c.globalAlpha=clear?.55:1;c.fill(path);c.restore();
  c.save();c.clip(path);
  if(cap){c.fillStyle=base;c.fillRect(-1.2,-1,1.25,2);c.fillStyle=hex(p.color2||p.color);c.fillRect(.05,-1,1.3,2);c.fillStyle='rgba(0,0,0,.22)';c.fillRect(.04,-1,.025,2)}
  let g=c.createRadialGradient(-.35,-.42,.05,0,0,1.25);g.addColorStop(0,'rgba(255,255,255,.5)');g.addColorStop(.45,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(0,0,0,.34)');c.fillStyle=g;c.fillRect(-1.3,-1.3,2.6,2.6);
  if(cap||soft){g=c.createLinearGradient(0,-.6,0,.6);g.addColorStop(0,'rgba(0,0,0,.12)');g.addColorStop(.3,'rgba(255,255,255,.65)');g.addColorStop(.42,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(0,0,0,.34)');c.fillStyle=g;c.fillRect(-1.3,-1.3,2.6,2.6)}
  else{c.strokeStyle='rgba(0,0,0,.2)';c.lineWidth=.12;c.stroke(path);c.strokeStyle='rgba(255,255,255,.35)';c.lineWidth=.05;c.stroke(path)}
  const dk=n=>['검정','남색','자주','보라','갈색','빨강'].includes(n),dark=dk(p.color);
  const groove=(x1,y1,x2,y2)=>{c.lineCap='round';c.lineWidth=.07;c.strokeStyle='rgba(0,0,0,.42)';c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();c.lineWidth=.03;c.strokeStyle='rgba(255,255,255,.75)';c.beginPath();c.moveTo(x1+.045,y1+.045);c.lineTo(x2+.045,y2+.045);c.stroke()};
  const front=side!=='back';if(front&&!cap&&!soft){if(p.score==='(+)형'||p.score==='(-)형')groove(0,-1.2,0,1.2);if(p.score==='(+)형')groove(-1.2,0,1.2,0);if(p.score==='기타'){groove(0,-1.2,0,-.34);groove(0,.34,0,1.2)}}
  const tx=String((front?p.front:p.back)||'');if(tx){const wide=cap||['타원형','장방형','마름모형'].includes(p.shape)||p.other==='땅콩',tri=p.shape==='삼각형'&&!cap,half=tri?.4:wide?.78:p.shape==='오각형'?.54:.62,plus=p.score==='(+)형'&&front&&!cap&&!soft,dy=plus?(wide?-.2:-.28):tri?.24:0;
    const parts=tx.includes('|')?tx.split('|').slice(0,2):[tx],draw=(s,cx,mw)=>{let f=plus?(wide?.26:.36):wide?.42:.5;const F=()=>c.font=`600 ${f*100}px Arial,"Noto Sans CJK KR",sans-serif`;F();const w=c.measureText(s).width/100;if(w>mw){f*=mw/w;F()}c.textAlign='center';c.textBaseline='middle';
      for(const[o,col]of cap||soft?[[0,(cap&&cx>0?dk(p.color2||p.color):cap&&cx===0?dk(p.color)&&dk(p.color2||p.color):dark)?'rgba(255,255,255,.88)':'rgba(20,20,20,.78)']]:[[.022,'rgba(255,255,255,.8)'],[-.012,dark?'rgba(0,0,0,.75)':'rgba(0,0,0,.45)']]){c.save();c.translate(cx+o,o+.02+dy);c.scale(.01,.01);c.fillStyle=col;c.fillText(s,0,0);c.restore()}};
    parts.length>1?(draw(parts[0],-half*.56,half*.86),draw(parts[1],half*.56,half*.86)):draw(tx,0,half*1.7)}
  c.restore();c.strokeStyle='rgba(0,0,0,.28)';c.lineWidth=.018;c.stroke(path);c.restore()}
const cyl=(c,x,y,w,h,col,r=.06)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill();const g=c.createLinearGradient(x,0,x+w,0);g.addColorStop(0,'rgba(0,0,0,.3)');g.addColorStop(.3,'rgba(255,255,255,.5)');g.addColorStop(.55,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(0,0,0,.35)');c.fillStyle=g;c.fill();c.strokeStyle='rgba(0,0,0,.35)';c.lineWidth=.015;c.stroke()};
const lab=(c,p,x,y,mw,f)=>{const s=p.front||'';if(!s)return;c.save();c.translate(x,y);c.scale(.01,.01);c.font=`700 ${f*100}px Arial,"Noto Sans CJK KR",sans-serif`;const w=c.measureText(s).width;if(w>mw*100)c.scale(mw*100/w,mw*100/w);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.fillText(s,0,0);c.restore()};
function eye(c,k,p){cyl(c,-.13,-1,.26,.3,'#f3f3f0');cyl(c,-.2,-.74,.4,.2,'#e6e6e2');cyl(c,-.4,-.55,.8,1.5,'#f4f3ee',.16);c.fillStyle=k==='#f4f2ec'?'#5b7fae':k;c.fillRect(-.4,-.05,.8,.6);lab(c,p,0,.25,.7,.24)}
function sachet(c,k,p){cyl(c,-.7,-.9,1.4,1.8,'#f1f0ea',.02);c.strokeStyle='rgba(0,0,0,.25)';c.lineWidth=.012;for(const y of[-.8,-.74,.74,.8]){c.beginPath();c.moveTo(-.7,y);c.lineTo(.7,y);c.stroke()}c.fillStyle=k==='#f4f2ec'?'#8a9aa8':k;c.fillRect(-.7,-.3,1.4,.55);lab(c,p,0,-.02,1.2,.28)}
function bottle(c,k,p){cyl(c,-.3,-1,.6,.32,'#efefec');cyl(c,-.55,-.66,1.1,1.62,'#8b5a2c',.14);c.fillStyle='#f3f1e8';c.fillRect(-.55,-.2,1.1,.8);c.fillStyle=k==='#f4f2ec'?'#5b7fae':k;c.fillRect(-.55,-.2,1.1,.32);lab(c,p,0,-.04,1,.2)}
function tube(c,k,p){c.beginPath();c.moveTo(-1,-.42);c.lineTo(.6,-.28);c.lineTo(.6,.28);c.lineTo(-1,.42);c.closePath();c.fillStyle='#f2f1ec';c.fill();c.strokeStyle='rgba(0,0,0,.3)';c.lineWidth=.015;c.stroke();c.fillStyle=k==='#f4f2ec'?'#5b7fae':k;c.fillRect(-.7,-.36,.95,.72);cyl(c,.6,-.24,.36,.48,'#fbfbf8');lab(c,p,-.22,0,.85,.24)}
const look=p=>p.look||(p.form==='기타'?`${p.color==='하양'?'':p.color+' 라벨의 '}${p.formEtc}`:p.form==='경질캡슐'?`${p.color}${p.color2&&p.color2!==p.color?'/'+p.color2:''} 경질캡슐`:`${p.color} ${p.shape==='기타'?p.other+' 모양':p.shape} ${p.form}`);

/* ---------- 복약안내 3양식 ---------- */
// 굵지 않은 글자는 테를 살짝 둘러 찍음: 굴림체는 획이 가늘어서 번짐·얼룩 단계에서 사라짐
function flow(d){const m=mk(4,4).getContext('2d'),fam=FONTS[d.font]||FONTS.gulim,ops=[],ph=[];const F=(z,b)=>`${b?'bold ':''}${z}px ${fam}`;
  const wrap=(s,z,w,b,max)=>{m.font=F(z,b);const o=[];for(const l of String(s||'').split('\n')){let cur='';for(const c of l){if(cur&&m.measureText(cur+c).width>w){o.push(cur);cur=c===' '?'':c}else cur+=c}if(cur)o.push(cur)}if(max&&o.length>max){o.length=max;o[max-1]=o[max-1].slice(0,-2)+'…'}return o};
  const T=(s,x,y,z,o={})=>ops.push(c=>{c.font=F(z,o.b);c.fillStyle=o.c||'#111';c.textAlign=o.a||'left';c.textBaseline='top';c.fillText(s,x,y);if(o.b)c.fillText(s,x+.6,y);else{c.strokeStyle=c.fillStyle;c.lineWidth=z*.025;c.strokeText(s,x,y)}c.textAlign='left'});
  const P=(s,x,y,z,w,o={})=>{const L=wrap(s,z,w,o.b,o.max);L.forEach((l,i)=>T(l,x,y+i*z*(o.k||1.28),z,o));return y+L.length*z*(o.k||1.28)};
  const R=(x,y,w,h,col,r=0)=>ops.push(c=>{c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()});
  const S=(x,y,w,h,col,lw,r=0)=>ops.push(c=>{c.strokeStyle=col;c.lineWidth=lw;c.beginPath();c.roundRect(x,y,w,h,r);c.stroke()});
  const tw=(s,z,b)=>{m.font=F(z,b);return m.measureText(s).width};return{ops,ph,wrap,T,P,R,S,tw}}
const finish=(f,W,H)=>({W,H,mono:false,ink:c=>f.ops.forEach(o=>o(c)),photo:c=>f.ph.forEach(o=>o(c))});
const infoLine=d=>[d.patient&&'성명: '+d.patient,d.date&&'조제일: '+d.date,d.pharmacy].filter(Boolean).join('   ');
const dose=p=>`1회 ${p.qty}·1일 ${p.times}회·${p.days}일분`; // 굴림체의 ·는 전각이라 빈칸을 두면 칸을 넘침
/* 주의 아이콘: 46×46 칸, 중심 (0,0) 기준 */
const SYM={
'주의':(L,O)=>{L([0,-14],[16,13],[-16,13],[0,-14]);L([0,-4],[0,4]);O(0,8.5,1.6,1)},
'졸음':(L,O,c)=>{c.textAlign='left';for(const[s,z,x,y]of[['Z',22,-14,6],['z',16,2,-3],['z',12,11,-11]]){c.font=`bold ${z}px Arial`;c.fillText(s,x,y)}},
'위장':(L,O,c)=>{c.beginPath();c.moveTo(-3,-16);c.bezierCurveTo(-3,-9,-5,-6,-10,0);c.bezierCurveTo(-18,12,-4,18,2,11);c.bezierCurveTo(5,8,10,8,13,12);c.moveTo(4,-16);c.bezierCurveTo(3,-9,6,-12,11,-9);c.bezierCurveTo(17,-5,15,3,13,5);c.stroke()},
'물':(L)=>{L([-9,-13],[-6,15],[6,15],[9,-13]);L([-8,-3],[8,-3])},
'카페인':(L,O)=>{L([-12,-6],[-9,13],[5,13],[8,-6],[-12,-6]);O(11,2,5);L([-5,-11],[-3,-16]);L([2,-11],[4,-16])},
'햇빛':(L,O)=>{O(0,0,7);for(let i=0;i<8;i++){const a=i*Math.PI/4;L([Math.cos(a)*11,Math.sin(a)*11],[Math.cos(a)*16,Math.sin(a)*16])}},
'술':(L)=>{L([-8,-14],[-6,2],[0,5],[6,2],[8,-14],[-8,-14]);L([0,5],[0,14]);L([-7,14],[7,14])},
'운전':(L,O)=>{O(0,0,14);O(0,0,4);L([-14,0],[-4,0]);L([4,0],[14,0]);L([0,4],[0,14])},
'눈':(L,O,c)=>{c.beginPath();c.moveTo(-15,8);c.quadraticCurveTo(0,-6,15,8);c.quadraticCurveTo(0,20,-15,8);c.stroke();O(0,8,4,1);c.beginPath();c.moveTo(0,-17);c.quadraticCurveTo(7,-8,0,-6);c.quadraticCurveTo(-7,-8,0,-17);c.fill()},
'식사':(L,O,c)=>{L([-13,0],[13,0]);c.beginPath();c.arc(0,0,12,0,Math.PI);c.stroke();L([-5,13],[5,13]);L([-5,-6],[-5,-13]);L([1,-6],[1,-15]);L([7,-6],[7,-13])},
'달':(L,O,c)=>{c.beginPath();c.arc(-1,0,14,.9,5.0);c.quadraticCurveTo(-7,3,7.7,11);c.fill()},
'눈송이':(L)=>{for(let i=0;i<3;i++){const a=i*Math.PI/3+Math.PI/2,x=Math.cos(a),y=Math.sin(a);L([-x*15,-y*15],[x*15,y*15]);for(const s of[-1,1])for(const d of[-.6,.6])L([x*s*9,y*s*9],[s*Math.cos(a+d)*14,s*Math.sin(a+d)*14])}},
'우유':(L)=>{L([-4,-16],[4,-16],[4,-9],[9,-3],[9,15],[-9,15],[-9,-3],[-4,-9],[-4,-16]);L([-9,3],[9,3])},
'흔들기':(L,O,c)=>{c.beginPath();c.roundRect(-6,-8,12,22,3);c.stroke();L([-3,-13],[3,-13]);L([-12,-6],[-15,0],[-12,6]);L([12,-6],[15,0],[12,6])},
'어린이':(L,O)=>{O(0,-9,6);L([0,-3],[0,6]);L([-10,-1],[0,2],[10,-1]);L([-7,16],[0,6],[7,16])},
'알약':(L,O,c)=>{c.save();c.rotate(-.7);c.beginPath();c.roundRect(-14,-6,28,12,6);c.stroke();L([0,-6],[0,6]);c.restore()},
'손':(L,O,c)=>{c.beginPath();c.moveTo(-9,15);c.lineTo(-12,1);c.quadraticCurveTo(-12,-3,-8,-1);c.lineTo(-7,3);for(const[x,y]of[[-5,-11],[0,-14],[5,-11],[10,-6]]){c.lineTo(x-1.8,y);c.quadraticCurveTo(x,y-4,x+1.8,y);c.lineTo(x+1.4,0)}c.lineTo(9,15);c.closePath();c.stroke()},
'시계':(L,O)=>{O(0,0,14);L([0,-9],[0,0],[7,4])}
};
const CAUTIONS={'졸음 주의':['졸음'],'위장장애 주의':['위장'],'충분한 물 섭취':['물'],'카페인 주의':['카페인'],'햇빛 노출 자제':['햇빛',1],'음주 금지':['술',1],'운전 주의':['운전'],'점안액':['눈'],'식후 복용':['식사'],'취침 전 복용':['달'],'냉장 보관':['눈송이'],'유제품 주의':['우유'],'흔들어서 사용':['흔들기'],'어린이 주의':['어린이'],'씹지 말 것':['알약',1],'외용제':['손'],'시간 지켜 복용':['시계']};
const caution=(id,d)=>{const m=(d.customs||[]).find(x=>x.id===id);if(m)return{name:m.name,kind:m.kind,sym:m.sym,ban:m.ban,txt:m.txt,img:m.img};const b=CAUTIONS[id];return{name:id,kind:'sym',sym:b?b[0]:'주의',ban:!!(b&&b[1])}};
const inked={};
function inkImg(src,max=256){ // 흰 배경을 투명하게
  const key=max+src;if(inked[key])return inked[key];const im=ready[src];if(!im)return null;const k=Math.min(1,max/Math.max(im.width,im.height)),c=mk(im.width*k,im.height*k),g=c.getContext('2d');g.drawImage(im,0,0,c.width,c.height);const D=g.getImageData(0,0,c.width,c.height),b=D.data;for(let i=0;i<b.length;i+=4)b[i+3]*=clamp((255-Math.min(b[i],b[i+1],b[i+2]))/50);g.putImageData(D,0,0);return inked[key]=c}
function drawIcon(c,q,x,y,s=46,o={}){if(q.kind==='none')return;const col=o.color||'#222';c.save();c.translate(x+s/2,y+s/2);c.scale(s/46,s/46);c.strokeStyle=c.fillStyle=col;c.lineWidth=o.lw||2.3;c.lineCap=c.lineJoin='round';c.textBaseline='middle';
  if(o.frame!==false){c.beginPath();c.roundRect(-22,-22,44,44,6);c.stroke()}
  const L=(...p)=>{c.beginPath();p.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.stroke()},O=(a,b,r,fl)=>{c.beginPath();c.arc(a,b,r,0,7);fl?c.fill():c.stroke()};
  if(q.kind==='img'){const im=q.img&&inkImg(q.img);if(im){const k=Math.min(37/im.width,37/im.height);c.drawImage(im,-im.width*k/2,-im.height*k/2,im.width*k,im.height*k)}}
  else if(q.kind==='txt'){let z=26;const t=q.txt||'?',F=()=>c.font=`bold ${z}px ${FONTS.sans}`;F();const w=c.measureText(t).width;if(w>36){z*=36/w;F()}c.textAlign='center';c.fillText(t,0,1)}
  else(SYM[q.sym]||SYM['주의'])(L,O,c);
  if(q.ban)L([-16,16],[16,-16]);c.restore()}

/* 칸 정의: 왼쪽→오른쪽 순서는 d.order[양식]으로 바뀜 */
const COLS={table:{name:['약품명',240],guide:['복약안내',372],caution:['주의사항',148],photo:['약품사진',134]},card:{photo:['약품사진',96],name:['약품명',190],guide:['복약안내',300],dose:['투약량/횟수/일수',150],caution:['주의사항',166]},app:{photo:['약품사진',116],name:['약품명',262],guide:['복약안내',210],caution:['주의사항',154],dose:['투약량/횟수/일수',150]}};
const orderOf=d=>{const def=Object.keys(COLS[d.layout]),o=((d.order||{})[d.layout]||[]).filter((k,i,a)=>def.includes(k)&&a.indexOf(k)===i);return[...o,...def.filter(k=>!o.includes(k))]};
const place=(d,x,gap)=>{const P={};for(const k of orderOf(d)){const w=COLS[d.layout][k][1];P[k]={x,w};x+=w+gap}return P};
const words=(f,s,z,w)=>{const o=[];let cur='';for(const t of String(s).split(' ')){const n=cur?cur+' '+t:t;if(cur&&f.tw(n,z)>w){o.push(...f.wrap(cur,z,w));cur=t}else cur=n}return[...o,...f.wrap(cur,z,w)]};
function cautions(f,p,d,x,y,w){ // 아이콘·글자 조합
  const Q=p.badges.map(b=>caution(b,d)),mode=(d.cm||{})[d.layout]||'both';
  if(mode==='text'){for(const q of Q)y=f.P(q.name,x,y,20,w,{k:1.35})}
  else{const n=2,cwid=w/n,z=15;for(let i=0;i<Q.length;i+=n){let low=y;Q.slice(i,i+n).forEach((q,j)=>{const cx=x+cwid*(j+.5),iy=y,has=q.kind!=='none';if(has)f.ops.push(c=>drawIcon(c,q,cx-23,iy));let b=y+(has?50:0);if(mode==='both'||!has)for(const l of words(f,q.name,z,cwid-3)){f.T(l,cx,b,z,{a:'center'});b+=z+1.5}low=Math.max(low,b)});y=low+7}}
  return p.caution?f.P(p.caution,x,y+(Q.length?3:0),mode==='text'?20:18,w,{k:1.33}):y}
function pics(f,p,x,y,w,framed){const two=p.photo?!!p.photo2:p.form!=='기타';f.ph.push(g=>{if(framed){g.fillStyle='#dcdcda';g.fillRect(x,y,w,92);g.strokeStyle='rgba(0,0,0,.12)';g.lineWidth=1.5;for(const gx of[x+w/3,x+w*2/3]){g.beginPath();g.moveTo(gx,y);g.lineTo(gx,y+92);g.stroke()}g.beginPath();g.moveTo(x,y+60);g.lineTo(x+w,y+60);g.stroke();
    if(two){pill(g,x+w*.26,y+44,26,p,'front');pill(g,x+w*.74,y+44,26,p,'back')}else pill(g,x+w/2,y+46,40,p,'front')}
  else if(two&&(p.photo||p.back)){pill(g,x+w/2,y+26,23,p,'front');pill(g,x+w/2,y+72,23,p,'back')}else pill(g,x+w/2,y+46,40,p,'front')})}
function medA(d){const f=flow(d),W=1000;let y=34;if(d.title){f.T(d.title,W/2,y,34,{b:1,a:'center'});y+=48}const il=infoLine(d);if(il){f.T(il,40,y,19);y+=34}
  f.R(36,y,W-72,2.5,'#111');y+=18;const C=place(d,38,14);
  for(const p of d.drugs){const D={
    name:({x,w})=>{let a=f.P(p.name+(p.klass?(f.tw(p.name+p.klass+'()',22,1)>w?'\n':'')+`(${p.klass})`:''),x,y,22,w,{b:1});if(p.ingr)a=f.P(p.ingr,x+2,a+3,17,w-4);a=f.P(look(p),x+2,a+4,18,w-4);return f.P(dose(p),x+2,a+4,18,w-4,{b:1})},
    guide:({x,w})=>{const b=p.cat?f.P(`【${p.cat}】`,x-4,y,22,w,{b:1}):y;return f.P(p.guide,x,b,21,w,{k:1.32})},
    caution:({x,w})=>cautions(f,p,d,x,y+2,w),photo:({x,w})=>{pics(f,p,x,y+2,w,true);return y+94}};
    y=Math.max(...Object.keys(C).map(k=>D[k](C[k])))+22}
  f.R(36,y,W-72,1.5,'#111');y+=14;if(d.foot)y=f.P(d.foot,40,y,18,W-80)+6;return finish(f,W,y+52)}
function medB(d){const f=flow(d),W=1000,G=d.accent||'#2f9a6c',ln='#9aa9a4';let y=26;if(d.title){f.T(d.title,30,y,30,{b:1,c:G});const il=infoLine(d);f.T(il,W-30,y+10,18,{a:'right'});y+=52}
  const C=place(d,18,15),O=orderOf(d),join=O.indexOf('dose')===O.indexOf('guide')+1;f.R(0,y,W,1.5,ln);
  for(const k of O){const{x,w}=C[k];if(k==='guide'&&join){const a=f.tw('복약안내',25,1),b=f.tw('(투약량/횟수/일수)',15),x0=x+(w+15+C.dose.w-a-b-6)/2;f.T('복약안내',x0,y+9,25,{b:1,c:G});f.T('(투약량/횟수/일수)',x0+a+6,y+17,15,{c:G})}else if(k==='dose'){if(!join)f.T(COLS.card.dose[0],x+w/2,y+15,16,{b:1,c:G,a:'center'})}else f.T(COLS.card[k][0],x+w/2,y+9,k==='photo'?23:25,{b:1,c:G,a:'center'})}
  y+=46;f.R(0,y,W,1.5,ln);
  for(const p of d.drugs){const y0=y+10,D={photo:({x,w})=>{pics(f,p,x,y0,w);return y0+94},
    name:({x,w})=>{let a=f.P(p.name,x,y0,23,w,{b:1});if(p.ingr)a=f.P(p.ingr,x,a+2,17,w);return f.P(look(p),x,a+2,18,w)},
    guide:({x,w})=>{const b=p.cat?f.P(`[${p.cat}]`,x,y0,21,w,{b:1}):y0;return f.P(p.guide,x,b+2,19,w)},
    dose:({x,w})=>f.P(p.useDoc?'의사 지시대로 사용':`${p.qty} / ${p.times}회 / ${p.days}일`,x,y0+1,19,w),caution:({x,w})=>cautions(f,p,d,x,y0,w)};
    y=Math.max(...O.map(k=>D[k](C[k])))+10;f.R(0,y,W,1.5,ln)}
  if(d.foot)y=f.P(d.foot,30,y+16,18,W-60);y+=34;f.S(16,y,W-32,112,G,3,14);f.R(18,y+1,W-36,6,G,4);
  const z=24,ck=(s,x,yy,on)=>{f.ops.push(c=>{c.strokeStyle='#222';c.lineWidth=2;c.beginPath();c.arc(x+10,yy+13,9,0,7);c.stroke();if(on){c.lineWidth=4;c.beginPath();c.moveTo(x+3,yy+12);c.lineTo(x+10,yy+20);c.lineTo(x+24,yy-4);c.stroke()}});f.T(s,x+28,yy,z)};
  f.T(`1일   ${d.bTimes||'   '}   회   ${d.bDays||'   '}   일분`,40,y+20,z);['식후30분','식전30분','식후즉시','식전즉시'].forEach((s,i)=>ck(s,392+i*150,y+20,d.when===s));['아침','점심','저녁','취침전'].forEach((s,i)=>ck(s,40+i*130,y+66,(d.slots||[]).includes(s)));f.T('표시대로 복용',590,y+66,z);
  y+=126;return finish(f,W,y+46)}
function medC(d){const f=flow(d),W=1000,C=place(d,26,14),O=orderOf(d);let y=30;if(d.title){f.T(d.title,34,y,32,{b:1});f.T(infoLine(d),W-34,y+12,18,{a:'right'});y+=56}
  const dx=C.dose.x;['투약량','횟수','일수'].forEach((s,i)=>f.T(s,dx+28+i*50,y,16,{a:'center'}));y+=26;f.R(24,y,W-48,1.6,'#777');
  const BC={'위장장애 주의':'#1f6fa3','졸음 주의':'#7a4b9a','음주 금지':'#b23b35','운전 주의':'#b23b35'},mode=(d.cm||{}).app||'both';
  for(const p of d.drugs){const y0=y+18,D={photo:({x,w})=>{f.ph.push(g=>pill(g,x+w/2,y0+48,48,p,'front'));return y0+98},
    name:({x,w})=>{let a=f.P(p.name,x,y0,26,w,{b:1,k:1.2});if(p.ingr)a=f.P(p.ingr,x,a+3,19,w);const im=p.form==='기타'?look(p):`[앞] ${p.color}${p.front?', '+p.front.replace('|','-'):''} [뒤] ${p.form==='경질캡슐'?p.color2||p.color:p.color}${p.back?', '+p.back.replace('|','-'):''}`;return f.P(im,x,a+3,19,w)},
    guide:({x,w})=>{let b=y0;if(p.cat)b=f.P(`[${p.cat}]`,x,b,20,w,{b:1,c:'#c2314b'})+2;return f.P(p.guide,x,b,19,w)},
    caution:({x,w})=>{let b=y0;for(const id of p.badges){const q=caution(id,d),ic=mode!=='text'&&q.kind!=='none',tx=mode!=='icon'||!ic,iw=ic?28:0;const L=tx?words(f,q.name,17,w-iw-14):[],tw=Math.max(0,...L.map(l=>f.tw(l,17,1))),h=Math.max(ic?32:0,L.length*20+8);f.R(x,b,Math.min(w,tw+iw+(tx?14:8)),h,BC[id]||(CAUTIONS[id]?'#66696c':'#3d6b63'),3);const iy=b+(h-25)/2;if(ic)f.ops.push(c=>drawIcon(c,q,x+4,iy,25,{frame:false,color:'#fff',lw:3.2}));L.forEach((l,i)=>f.T(l,x+iw+7,b+(h-L.length*20)/2+2+i*20,17,{b:1,c:'#fff'}));b+=h+6}return p.caution?f.P(p.caution,x,b+2,18,w):b},
    dose:({x})=>{[p.qty,p.times,p.days].forEach((s,i)=>f.T(s,x+28+i*50,y0+34,24,{a:'center'}));return y0+60}};
    y=Math.max(...O.map(k=>D[k](C[k])))+16;f.R(24,y,W-48,1.4,'#999')}
  y+=20;if(d.foot)y=f.P(d.foot,34,y,18,W-68)+10;return finish(f,W,y+52)}

/* ---------- 영수증 뒷면: 미리 인쇄된 두루마리. 한 벌(한 바퀴)을 짜고 되풀이해 찍은 뒤 아무 데서나 끊음 ---------- */
function backSide(d,im){const f=flow(d),W=+d.width||588,M=24,w=W-M*2,C=d.tone||'#55555b',ln=C;let y=30;
  {const z=+d.logoSize||44,nm=String(d.logoName||''),nz=z*.72,cut=im.logo&&inkImg(d.logo,700),iw=cut?z*cut.width/cut.height:0,gap=cut&&nm?z*.25:0,tw=nm?f.tw(nm,nz,1):0,k=Math.min(1,w/Math.max(1,iw+gap+tw)),x=(W-(iw+gap+tw)*k)/2;
    if(cut)f.ops.push((y=>c=>{c.imageSmoothingQuality='high';c.drawImage(cut,x,y,iw*k,z*k)})(y));if(nm)f.T(nm,x+(iw+gap)*k,y+(z-nz)*k/2,nz*k,{b:1,c:d.logoColor});if(cut||nm)y+=z*k+18}
  for(const p of d.phrases){const z=num(p.size)||24;for(const l of f.wrap(p.text,z,w,1)){f.T(l,W/2,y,z,{b:1,a:'center',c:p.color});y+=z*1.3}y+=10}
  y+=26;const head=(s,z,u)=>{if(!s)return;f.T(s,W/2,y,z,{b:1,a:'center',c:C});if(u){const q=f.tw(s,z,1);f.R((W-q)/2-4,y+z*1.2,q+8,1.6,C)}y+=z*1.2+16};
  head(d.title,31,1);
  for(const l of lines(d.clauses)){const m=l.match(/^(제\s*\d+\s*조)\s*(.*)$/),z=15,x=m?M+f.tw(m[1],z,1)+7:M;if(m)f.T(m[1],M,y,z,{b:1,c:C});y=f.P(m?m[2]:l,x,y,z,W-M-x,{c:C,k:1.32})+3}
  if(d.tableTitle||d.cards.length){y+=18;head(d.tableTitle,18);y-=6;
  const X=[M,M+w*.19,M+w*.77,M+w],row=(a,z0,b)=>{a.forEach((s,i)=>{const m=X[i+1]-X[i]-8;let z=z0;while(z>z0*.7&&f.tw(s,z,b)>m)z-=.5;f.T(f.wrap(s,z,m,b,1)[0]||'',i===1&&!b?X[i]+5:(X[i]+X[i+1])/2,y+4+(z0-z)/2,z,{b,c:C,a:i===1&&!b?'left':'center'})});y+=z0+7};
  const y0=y;row(['카 드 사','주        소','할부수수료율'],14,1);f.R(M,y,w,1,ln);y+=2;for(const r of d.cards)row([r.name,r.addr,r.rate],14);y+=3;f.S(M,y0,w,y-y0,ln,1.2);for(const x of X.slice(1,3))f.R(x,y0,1,y-y0,ln)}
  y+=8;if(d.note)y=f.P(d.note,M,y,14,w,{c:C,k:1.4});y+=28;
  head(d.reqTitle,22);
  if(d.reqTitle){const H=27,z=14,top=y,q=w/4,cell=(s,x,W2,yy)=>f.T(s,x+W2/2,yy+(H-z)/2,z,{c:C,a:'center'}),hl=yy=>f.R(M,yy,w,1,ln),vl=(x,a,b)=>f.R(x,a,1,b-a,ln);
    ['상품구매일','구매장소','구매품목','금액'].forEach((s,i)=>cell(s,M+q*i,q,y));hl(y+H);hl(y+H*2);for(const i of[1,2,3])vl(M+q*i,y,y+H*2);y+=H*2;
    cell('철회·항변 요청사유',M,q*1.35,y-1);f.T('(구체적으로 기재)',M+q*1.35/2,y+H-3,12,{c:C,a:'center'});vl(M+q*1.35,y,y+H*1.6);y+=H*1.6;hl(y);
    ['회원번호','회원성명','전화번호','철회·항변요청일'].forEach((s,i)=>cell(s,M+q*i,q,y));hl(y+H);f.T('(인)',M+q*2-8,y+H+8,12,{c:C,a:'right'});for(const i of[1,2,3])vl(M+q*i,y,y+H*2);y+=H*2;f.S(M,top,w,y-top,ln,1.4);y+=8}
  if(d.reqNote)y=f.P(d.reqNote,M,y,14,w,{c:C,k:1.4});y+=26;
  const P=y,L=+d.len||1300,s=(+d.start||0)/100*P;return{W,H:L,mono:false,hole:true,ink:c=>{for(let o=-s;o<L;o+=P){c.save();c.translate(0,o);f.ops.forEach(q=>q(c));c.restore()}}}}

/* ---------- 워터마크 · 종이 ---------- */
function watermark(L,wm,img,s){const c=mk(L.W*s,L.H*s);if(!wm.on||(!wm.text&&!img))return null;const g=c.getContext('2d');g.scale(s,s);let z=+wm.size;const A=wm.angle*Math.PI/180;g.font=`900 ${z}px ${BRANDFONT}`;let iw=img?z*1.25*img.width/img.height:0,tw=wm.text?g.measureText(wm.text).width:0,w=iw+(iw&&tw?z*.25:0)+tw;
  if(wm.tile!=='row'){const k=L.W*.94/(w*Math.abs(Math.cos(A))+z*Math.abs(Math.sin(A)));if(k<1){z*=k;iw*=k;tw*=k;w*=k;g.font=`900 ${z}px ${BRANDFONT}`}} // 한 줄에 하나면 종이 폭 안으로
  g.fillStyle=g.strokeStyle=wm.color||'#000';g.textBaseline='middle';g.lineWidth=Math.max(2,z*.035);const draw=()=>{if(img)g.drawImage(img,-w/2,-z*.62,iw,z*1.25);if(wm.text){const x=-w/2+w-tw;wm.style==='outline'?g.strokeText(wm.text,x,0):g.fillText(wm.text,x,0)}};
  const st=z+ +wm.gap;for(let y=+wm.offset,r=0;y<L.H+st;y+=st,r++){if(wm.tile==='row')for(let k=-3;k<=3;k++){g.save();g.translate(L.W/2+k*(w+z*.8)+(r%2?(w+z*.8)/2:0),y);g.rotate(A);draw();g.restore()}else{g.save();g.translate(L.W/2,y);g.rotate(A);draw();g.restore()}}return c}
function paper(W,H,s,fx){const c=mk(W*s,H*s),g=c.getContext('2d'),r=rng(fx.seed*7919+13);g.scale(s,s);g.fillStyle=fx.paper;g.fillRect(0,0,W,H);const k=fx.crease/100,dt=fx.dirt/100;
  if(k>0){const n=Math.round(2+k*9);for(let i=0;i<n;i++){const a=r()<.35?(r()-.5)*.12:r()*Math.PI,x=r()*W,y=r()*H,D=Math.hypot(W,H),wd=40+r()*140,al=k*(.05+r()*.13);g.save();g.translate(x,y);g.rotate(a);let q=g.createLinearGradient(0,0,0,wd);q.addColorStop(0,`rgba(30,30,40,${al*1.5})`);q.addColorStop(1,'rgba(30,30,40,0)');g.fillStyle=q;g.fillRect(-D,0,2*D,wd);q=g.createLinearGradient(0,0,0,-wd*.4);q.addColorStop(0,`rgba(255,255,255,${al*3})`);q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(-D,-wd*.4,2*D,wd*.4);g.restore()}}
  if(dt>0){for(let i=0;i<dt*9;i++){const x=r()*W,y=r()*H,R=40+r()*170,q=g.createRadialGradient(x,y,0,x,y,R),al=dt*(.04+r()*.12);q.addColorStop(0,`rgba(90,80,60,${al})`);q.addColorStop(1,'rgba(90,80,60,0)');g.fillStyle=q;g.fillRect(x-R,y-R,2*R,2*R)}
    for(let i=0,n=dt*W*H/2200;i<n;i++){g.fillStyle=`rgba(20,20,20,${.12+r()*.6})`;const z=.4+r()*r()*r()*2.6;g.beginPath();g.ellipse(r()*W,r()*H,z,z*(.5+r()*.8),r()*3,0,7);g.fill()}
    g.lineWidth=.7;for(let i=0;i<dt*8;i++){let x=r()*W,y=r()*H;g.strokeStyle=`rgba(30,30,30,${.1+r()*.3})`;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+(r()-.5)*50,y+(r()-.5)*50,x+(r()-.5)*70,y+(r()-.5)*70);g.stroke()}}
  return c}
function edgePath(g,W,H,kind,seed){const r=rng(seed+5),z=12,n=Math.round(W/z);g.beginPath();if(kind==='zig'){g.moveTo(0,8);for(let i=0;i<n;i++){g.lineTo((i+.5)*W/n,1);g.lineTo((i+1)*W/n,8)}g.lineTo(W,H-8);for(let i=n;i>0;i--){g.lineTo((i-.5)*W/n,H-1);g.lineTo((i-1)*W/n,H-8)}}
  else{let v=6;const j=()=>v=clamp(v+(r()-.5)*5,1,14);for(let x=0;x<=W;x+=5)g.lineTo(x,j());for(let y=0;y<=H;y+=9)g.lineTo(W-1-r()*1.6,y);for(let x=W;x>=0;x-=5)g.lineTo(x,H-j());for(let y=H;y>=0;y-=9)g.lineTo(1+r()*1.6,y)}g.closePath()}

/* ---------- 인쇄 효과 합성 ---------- */
async function render(doc,d,fx,wm){
  await loadImg(custom(d));const logo=await loadImg(d.logo),wimg=await loadImg(wm.img);
  if(document.fonts){try{if([...document.fonts].some(f=>/UserFont/.test(f.family)))await document.fonts.load('24px "UserFont"','가A')}catch(e){}}
  for(const q of d.customs||[])await loadImg(q.img);for(const p of d.drugs||[]){await loadImg(p.photo);await loadImg(p.photo2)}const L=build[doc](d,{logo});L.H+=Math.max(0,(+d.emblemSize||140)-100)/100*2*(L.mono?11:14);const s=+fx.scale||2,w=Math.round(L.W*s),h=Math.round(L.H*s),N=w*h;
  let ink=mk(w,h),g=ink.getContext('2d',{willReadFrequently:true});
  if(L.dot){const t=mk(L.W,L.H),q=t.getContext('2d',{willReadFrequently:true});L.ink(q);const im=q.getImageData(0,0,t.width,t.height),b=im.data;for(let i=3;i<b.length;i+=4)b[i]=b[i]>96?255:0;q.putImageData(im,0,0);g.imageSmoothingEnabled=s!==1;g.drawImage(t,0,0,w,h)}else{g.scale(s,s);L.ink(g)}
  {const q=(L.mono?11:14)*Math.max(.8,(+d.emblemSize||140)/100),m=(L.mono?30:36)+q,p=d.markPos||'l';g.setTransform(s,0,0,s,0,0);g.globalAlpha=1;if(L.hole){g.globalCompositeOperation='destination-out';g.beginPath();g.arc(p==='c'?L.W/2:p==='r'?L.W-m:m,L.H-15-q,q+7,0,7);g.fill();g.globalCompositeOperation='source-over'}drawEmblem(g,d,p==='c'?L.W/2:p==='r'?L.W-m:m,L.H-15-q,q);g.setTransform(1,0,0,1,0,0)}
  const I=g.getImageData(0,0,w,h).data,al=new Float32Array(N);for(let i=0;i<N;i++)al[i]=I[i*4+3]/255;
  const bl=fx.bleed/100,sm=fx.smudge/100,fd=fx.fade/100,hd=fx.streak/100,gr=fx.grain/100,ic=[1,3,5].map(k=>parseInt(fx.ink.slice(k,k+2),16));
  let rgb=null;const rb=bl>0?Math.max(1,Math.round((.5+bl*1.3)*s)):0;
  if(!L.mono){rgb=[0,1,2].map(k=>{const p=new Float32Array(N);for(let i=0;i<N;i++)p[i]=I[i*4+k]/255*al[i];return rb?box(p,w,h,rb,rb,1):p})}
  let a=rb?box(al,w,h,rb,rb,1):al;const base=L.mono?null:Float32Array.from(a);
  const e=noise(w,h,3.2*s,fx.seed+11,2),lo=noise(w,h,150*s,fx.seed+23,3),mi=noise(w,h,46*s,fx.seed+37,3);
  if(rb){const t=.5-.27*bl,k=.16+.1*bl;for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){const v=a[i];if(v>.01)a[i]=sstep(t-k,t+k,v+(e(x,y)-.5)*.62*bl)}}
  if(sm>0){const S=box(a,w,h,Math.round(5*s),Math.round(1.6*s),2);for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){const m=sstep(.66-.3*sm,.78-.24*sm,mi(x,y))*Math.min(1,.35+sm);if(m>0)a[i]=a[i]*(1-m*.72)+S[i]*m*.85}}
  if(fx.blur>0){const v=fx.blur/100*3.2*s,r=Math.floor(v);if(r)a=box(a,w,h,r,r,1);const fr=v-r;if(fr>.05){const b=box(a,w,h,r+1,r+1,1);for(let i=0;i<N;i++)a[i]+=(b[i]-a[i])*fr}}
  const pc=paper(L.W,L.H,s,fx),pg=pc.getContext('2d',{willReadFrequently:true}),im=pg.getImageData(0,0,w,h),o=im.data;
  const wt=[1,3,5].map(k=>parseInt((wm.color||'#000000').slice(k,k+2),16)),wc=watermark(L,wm,wimg&&(wm.imgColor||solid(wimg))?inkImg(wm.img,700):wimg,s),WM=wc&&wc.getContext('2d').getImageData(0,0,w,h).data,wo=wm.opacity/100;
  let PH=null;if(L.photo){const p=mk(w,h),q=p.getContext('2d');q.scale(s,s);L.photo(q);PH=q.getImageData(0,0,w,h).data}
  const col=new Float32Array(w),r=rng(fx.seed+3);{let v=0;for(let x=0;x<w;x++){if(x%Math.max(1,Math.round(s))===0)v=r()<.05*hd?r():r()*.18;col[x]=1-hd*v}}
  const bn=noise(4,h,30*s,fx.seed+71,2);let z=fx.seed*2654435761|1;const pm=d.photoMode||'color';
  for(let y=0,i=0;y<h;y++){const band=1-hd*.55*sstep(.55,.85,bn(1,y));for(let x=0;x<w;x++,i++){z^=z<<13;z^=z>>>17;z^=z<<5;const n=(z>>>0)/4294967296,j=i*4;let R=o[j],G=o[j+1],B=o[j+2];const pn=(n-.5)*gr*34;
    if(WM){const m=WM[j+3]/255*wo*(.72+.45*e(x,y));const q=wm.imgColor;R+=((q?WM[j]:wt[0])-R)*m;G+=((q?WM[j+1]:wt[1])-G)*m;B+=((q?WM[j+2]:wt[2])-B)*m}
    if(PH&&PH[j+3]){const m=PH[j+3]/255;let r1=PH[j],g1=PH[j+1],b1=PH[j+2];if(pm!=='color'){const Y=r1*.3+g1*.59+b1*.11,u=pm==='mono'?1:.45;r1+=(Y-r1)*u;g1+=(Y-g1)*u;b1+=(Y-b1)*u}const hf=(n-.5)*30*(fd+gr*.6),lf=fd*50*lo(x,y);R=R*(1-m)+clamp(r1+hf+lf,0,255)*m*R/255;G=G*(1-m)+clamp(g1+hf+lf,0,255)*m*G/255;B=B*(1-m)+clamp(b1+hf+lf,0,255)*m*B/255}
    let v=a[i];if(v>.003){let D=1-fd*(.22+.75*sstep(.3,.72,lo(x,y)));D*=1-fd*.5*sstep(.5,.85,e(x+3,y+7));D*=1-gr*.35*n;v=clamp(v*D*col[x]*band);let r2=ic[0],g2=ic[1],b2=ic[2];
      if(rgb&&base[i]>.02){const q=255/base[i];const cr=rgb[0][i]*q,cg=rgb[1][i]*q,cb=rgb[2][i]*q;if(Math.max(cr,cg,cb)>52){r2=cr;g2=cg;b2=cb}}
      R+=(r2-R)*v;G+=(g2-G)*v;B+=(b2-B)*v}
    o[j]=R+pn;o[j+1]=G+pn;o[j+2]=B+pn}}
  pg.putImageData(im,0,0);
  if(fx.edge!=='none'){pg.setTransform(s,0,0,s,0,0);pg.globalCompositeOperation='destination-in';pg.globalAlpha=1;pg.fillStyle='#000';edgePath(pg,L.W,L.H,fx.edge,fx.seed);pg.fill()}
  return pc}
/* PNG 파일 정보(tEXt)에만 남기는 설명. 화면에는 보이지 않음 */
async function toPNG(canvas){const b=new Uint8Array(await(await new Promise(k=>canvas.toBlob(k,'image/png'))).arrayBuffer()),body=new TextEncoder().encode('tEXtDescription\0Fictional game prop. Not a real receipt or medical document.'),n=body.length-4,o=new Uint8Array(12+n),v=new DataView(o.buffer);let c=-1;for(const x of body){c^=x;for(let i=0;i<8;i++)c=c>>>1^(c&1?0xEDB88320:0)}v.setUint32(0,n);o.set(body,4);v.setUint32(8+n,~c>>>0);return new Blob([b.slice(0,33),o,b.slice(33)],{type:'image/png'})}
return{render,toPNG,EMBLEMS,emblem,loadImg,drawIcon,caution,CAUTIONS,SYM,COLS,orderOf,pill,look,shapePath,COLORS,SHAPES,OTHER,hex,FONTS}})();

export type DocKind = 'receipt1' | 'slip' | 'receipt2' | 'order' | 'back' | 'med';
type Ctx = CanvasRenderingContext2D;
interface Engine {
  render(doc: DocKind, d: any, fx: any, wm: any): Promise<HTMLCanvasElement>;
  toPNG(c: HTMLCanvasElement): Promise<Blob>;
  EMBLEMS: string[];
  emblem(c: Ctx, kind: string, x: number, y: number, r: number): void;
  loadImg(src: string): Promise<HTMLImageElement | null> | null;
  drawIcon(c: Ctx, q: any, x: number, y: number, size?: number, o?: any): void;
  caution(id: string, d: any): any;
  CAUTIONS: Record<string, any[]>;
  SYM: Record<string, unknown>;
  COLS: Record<string, Record<string, [string, number]>>;
  orderOf(d: any): string[];
  pill(c: Ctx, x: number, y: number, r: number, p: any, side?: 'front' | 'back'): void;
  look(p: any): string;
  shapePath(shape: string, other?: string, form?: string): string;
  COLORS: Record<string, Record<string, string>>;
  SHAPES: string[];
  OTHER: string[];
  hex(name: string): string;
}
export const PropDoc = engine as unknown as Engine;
