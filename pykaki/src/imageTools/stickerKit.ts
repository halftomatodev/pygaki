// [이미지 편집] ⑦ 스티커 제작기의 그리기 (화면은 StickerMaker.tsx, 스티커는 stickers/ 폴더에 하나씩).
// 좌표는 스티커 단위(가로 약 1000). 그리는 도중에는 모듈 변수 g(지금 캔버스)와 TF(고른 제목 글꼴)를 같이 쓰므로
// 그리기 안에 await를 넣으면 두 그림이 섞인다. 글꼴은 그리기 전에 loadFonts로 모두 불러온다

export type FontKey = 'H' | 'D' | 'J' | 'G' | 'N' | 'A' | 'P';
export type Txt = string | [string, string][];
export interface TextOpt { a?: number; m?: number; t?: number; gap?: number; st?: [string, number] }
export interface Fx { fade: number; peel: number; dirt: number; crease: number; torn: number; rot: number; seed: number }
export interface Sticker {
  id: string; // 보관함에 적히는 이름. 바꾸면 보관함의 예전 것이 안 열림
  cat: string;
  name: string;
  w: number;
  h: number;
  colors: Record<string, string>; // bg 바탕, k 글자, r 강조, s 보조
  shape?: () => Path2D; // 네모가 아닐 때의 겉모양 (좌표 단위). 없으면 네모
  tapes?: [number, number][]; // 테이프 자리 (좌표 단위). 없으면 네 모서리
  fields: [key: string, label: string, sample: string][]; // 전화번호 칸은 p, p2, p3
  fake?: Record<string, string>; // [가짜 번호]가 채울 꼴 (# = 아무 숫자). 없으면 견본 번호 꼴대로
  draw: (v: Record<string, string>, c: Record<string, string>) => void;
}
export interface Spec { id: string; v: Record<string, string>; c: Record<string, string>; font: string; edge: boolean; tape: string; fx: Fx }

export const sticker = (s: Sticker) => s;

const FONT: Record<FontKey, [string, number]> = {
  H: ['"Black Han Sans"', 400], D: ['"Do Hyeon"', 400], J: ['Jua', 400], G: ['"Gothic A1"', 800], N: ['Anton', 400], A: ['"Archivo Narrow"', 700], P: ['Poppins', 800],
};
const KEYS = Object.keys(FONT) as FontKey[];
const css = (f: FontKey, p: number) => `${FONT[f][1]} ${p}px ${FONT[f][0]},"Black Han Sans","Gothic A1",sans-serif`;

// 글꼴(public/sticker-fonts/<열쇠>.css, woff2를 품은 @font-face)은 이 도구를 처음 열 때만 읽는다
let sheets: Promise<unknown> | null = null;
const got = new Set<string>();
/** 이 글에 쓰이는 글꼴 조각을 불러온다. 새로 불러온 것이 있으면 true (다시 그려야 함) */
export async function loadFonts(text: string): Promise<boolean> {
  sheets ??= Promise.all(
    KEYS.map(
      (k) =>
        new Promise((ok) => {
          const l = document.createElement('link');
          l.rel = 'stylesheet';
          l.href = `./sticker-fonts/${k}.css`;
          l.onload = l.onerror = ok;
          document.head.append(l);
        }),
    ),
  );
  await sheets;
  const n = [...new Set(text + '0한')].filter((q) => !got.has(q)).join('');
  if (!n) return false;
  await Promise.allSettled(KEYS.map((f) => document.fonts.load(css(f, 40), n)));
  [...n].forEach((q) => got.add(q));
  return true;
}

/** 씨앗이 같으면 같은 차례의 0~1 */
export const rng = (s: number) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export let g: CanvasRenderingContext2D;
let TF = '';
export const K = '#15120e', Y = '#f6b41c', CR = '#f0cf8e', RD = '#d3122a', NV = '#1f2480', W = '#fbfbfa';
export const M = '010-0000-1234', M2 = '010-0000-5678', M3 = '010-0000-9012';

// R 채운 네모, B 테두리, E 타원, Pg 다각형, star 별, T 글자, V 세로 글자, Arc 곡선 글자
export const R = (x: number, y: number, w: number, h: number, c: string) => {g.fillStyle=c;g.fillRect(x,y,w,h)};
export const B = (x: number, y: number, w: number, h: number, l: number, c: string) => {g.strokeStyle=c;g.lineWidth=l;g.strokeRect(x+l/2,y+l/2,w-l,h-l)};
export const E = (x: number, y: number, a: number, b: number, c: string) => {g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,0,0,7);g.fill()};
export const Pg = (p: number[][], c: string) => {g.fillStyle=c;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
export const star = (x: number, y: number, r: number, n: number, k: number, c: string) => Pg([...Array(n*2)].map((_,i)=>{const a=-Math.PI/2+i*Math.PI/n,q=i%2?r*k:r;return[x+q*Math.cos(a),y+q*Math.sin(a)]}),c);
// 글자를 상자(x,y,w,h)에 꽉 차게. s는 문자열 또는 [[문자열,색],...]. o: a 정렬, m 최대 늘임, t 제목, gap 벌림, st 외곽선
export const T = (x: number, y: number, w: number, h: number, s: Txt, f: FontKey, c: string, o: TextOpt = {}) => {
 if(o.t&&TF)f=TF as FontKey;
 const ch=(Array.isArray(s)?s:[[s,c] as [string,string]]).flatMap(([t,k])=>[...(t||'')].map(q=>[q,k||c]));
 while(ch.length&&ch[ch.length-1][0]===' ')ch.pop();
 if(!ch.length)return;
 g.font=css(f,200);g.textBaseline='alphabetic';g.textAlign='left';
 const ref=g.measureText('NAP'.includes(f)?'0':'한'),A=ref.actualBoundingBoxAscent,D=ref.actualBoundingBoxDescent;
 const ws=ch.map(q=>g.measureText(q[0]).width),W=ws.reduce((a,b)=>a+b,0),sy=h/(A+D),sx=Math.min(w/W,sy*(o.m||1.25));
 const n=ch.length-1,gap=n&&o.gap!==0?Math.min((w-W*sx)/n/sx,200*(o.gap??.45)):0,tot=(W+gap*n)*sx;
 let px=0;g.save();g.translate(x+(w-tot)*(o.a??.5),y+A*sy);g.scale(sx,sy);
 if(o.st){g.lineJoin='round';g.lineWidth=o.st[1]/sy;g.strokeStyle=o.st[0]}
 ch.forEach(([q,k],i)=>{if(o.st)g.strokeText(q,px,0);g.fillStyle=k;g.fillText(q,px,0);px+=ws[i]+gap});g.restore()};
export const V = (x: number, y: number, w: number, h: number, s: string, f: FontKey, c: string) => {const a=[...(s||'')].filter(q=>q!==' ');a.forEach((q,i)=>T(x,y+h*i/a.length+h*.02,w,h/a.length*.9,q,f,c,{m:1.6}))};
export const Arc = (cx: number, cy: number, r: number, s: string, f: FontKey, c: string, px: number, down?: any) => {const a=[...(s||'')];if(!a.length)return;g.font=css(f,px);g.textAlign='center';g.textBaseline='middle';g.fillStyle=c;
 const w=a.map(q=>g.measureText(q).width+px*.06),W=w.reduce((p,q)=>p+q,0),k=Math.min(1,r*2.5/W);let p=-W*k/2;
 a.forEach((q,i)=>{const t=(p+w[i]*k/2)/r;p+=w[i]*k;g.save();g.translate(cx,cy);g.rotate(down?-t:t);g.translate(0,down?r:-r);g.scale(k,1);g.fillText(q,0,0);g.restore()})};

export const FX: [keyof Fx, string][] = [['fade', '빛바램'], ['peel', '벗겨짐'], ['dirt', '때'], ['crease', '구김'], ['torn', '찢김']];
export const AGES: [string, number[]][] = [['새것', [0, 0, 0, 0, 0]], ['한 달', [18, 8, 16, 20, 0]], ['몇 년', [45, 32, 48, 55, 22]], ['뜯긴 것', [30, 62, 45, 70, 75]]];
export const fx0 = (): Fx => ({ fade: 0, peel: 0, dirt: 0, crease: 0, torn: 0, rot: 0, seed: 1 });

const age = (w: number, h: number, x: Fx) => {
 let r: () => number = () => 0; const q = () => r(), n = (k: number) => (q() - 0.5) * 2 * k;
 g.globalCompositeOperation='source-atop';
 if(x.fade){g.fillStyle=`rgba(236,230,216,${x.fade*.0062})`;g.fillRect(0,0,w,h);r=rng(x.seed+1);const a=g.createLinearGradient(w*q(),0,w*q(),h);a.addColorStop(0,`rgba(255,250,235,${x.fade*.003})`);a.addColorStop(1,'rgba(255,250,235,0)');g.fillStyle=a;g.fillRect(0,0,w,h)}
 if(x.peel){r=rng(x.seed+2);const ga=()=>(q()+q()+q()-1.5)/1.5,C=[...Array(3+Math.ceil(x.peel/9))].map(()=>[q()*w,q()*h,w*(.05+q()*.16)]);
  for(let i=0;i<x.peel*16;i++){const m=C[Math.floor(q()*C.length)],o=q()<.22,cx=o?q()*w:m[0]+ga()*m[2],cy=o?q()*h:m[1]+ga()*m[2]*.9,s=2+q()**2.6*(6+x.peel*.36),e=1+q()*1.9,l=n(9);g.fillStyle=`rgba(${231+l|0},${228+l|0},${221+l|0},${.82+q()*.18})`;g.beginPath();for(let a=0;a<10;a++){const t=a/10*6.283,d=s*(.45+q()*.75);g.lineTo(cx+Math.cos(t)*d,cy+Math.sin(t)*d*e)}g.fill()}
  g.lineCap='round';for(let i=0;i<x.peel*.7;i++){g.strokeStyle=`rgba(232,229,222,${.35+q()*.5})`;g.lineWidth=1+q()*3;const a=q()*w,b=q()*h;g.beginPath();g.moveTo(a,b);g.lineTo(a+n(26),b+q()*120);g.stroke()}}
 if(x.dirt){r=rng(x.seed+3);for(let i=0;i<12;i++){const cx=q()*w,cy=q()*h,s=100+q()*300,a=g.createRadialGradient(cx,cy,0,cx,cy,s);a.addColorStop(0,`rgba(62,50,38,${x.dirt*.0024*q()+x.dirt*.0008})`);a.addColorStop(1,'rgba(62,50,38,0)');g.fillStyle=a;g.fillRect(0,0,w,h)}
  for(let i=0;i<x.dirt*9;i++){g.fillStyle=`rgba(40,34,28,${.12+q()*.4})`;const s=q()**7*6+1;g.beginPath();g.ellipse(q()*w,q()*h,s,s*(1+q()),q()*3,0,7);g.fill()}
  for(const[a,b,c,d]of[[0,0,46,0],[w,0,w-46,0],[0,0,0,46],[0,h,0,h-46]]){const l=g.createLinearGradient(a,b,c,d);l.addColorStop(0,`rgba(48,40,32,${x.dirt*.005})`);l.addColorStop(1,'rgba(48,40,32,0)');g.fillStyle=l;g.fillRect(0,0,w,h)}
  for(let i=0;i<x.dirt/9;i++){const a=q()*w,b=q()*h*.6,l=g.createLinearGradient(0,b,0,h);l.addColorStop(0,`rgba(92,58,30,${x.dirt*.004})`);l.addColorStop(1,'rgba(92,58,30,0)');g.fillStyle=l;g.fillRect(a,b,4+q()*14,h-b)}}
 if(x.crease){r=rng(x.seed+4);const N=Math.ceil(x.crease/9);for(let i=0;i<N;i++){const cx=q()*w,cy=q()*h,a=q()*3.14,L=w*(.25+q()*.8),d=14+q()*36,o=x.crease*.0055;g.save();g.translate(cx,cy);g.rotate(a);for(const s of[-1,1]){const l=g.createLinearGradient(0,0,0,s*d);l.addColorStop(0,s<0?`rgba(255,255,255,${o})`:`rgba(0,0,0,${o*.7})`);l.addColorStop(1,'rgba(128,128,128,0)');g.fillStyle=l;g.beginPath();g.moveTo(-L/2,0);g.lineTo(L/2,0);g.lineTo(L*.1,s*d);g.lineTo(-L*.2,s*d);g.fill()}
   g.strokeStyle=`rgba(250,248,244,${o*1.4})`;g.lineWidth=2.5;g.beginPath();g.moveTo(-L/2,0);for(let j=1;j<=10;j++)g.lineTo(-L/2+L*j/10,n(4));g.stroke();g.restore()}}
 if(x.torn){r=rng(x.seed+5);const N=1+Math.floor(x.torn/22);for(let i=0;i<N;i++){const co=(Math.floor(q()*4)+i)%4,sx=co%2?w:0,sy=co>1?h:0,ux=co%2?-1:1,uy=co>1?-1:1,a=w*(.03+q()**1.5*x.torn*.006),b=h*(.04+q()**1.5*x.torn*.006),p: number[][] = [];for(let j=0;j<=22;j++){const k=j/22;p.push([sx+ux*(a*(1-k)+(j%22?n(13):0)),sy+uy*(b*k**(1.2)+(j%22?n(13):0))])}
   const pa=()=>{g.beginPath();g.moveTo(sx-ux*30,sy-uy*30);g.lineTo(p[0][0],sy-uy*30);p.forEach(k=>g.lineTo(k[0],k[1]));g.lineTo(sx-ux*30,p[p.length-1][1]);g.closePath()};
   g.globalCompositeOperation='source-atop';pa();g.lineJoin='round';g.strokeStyle='#f0eeea';g.lineWidth=26+q()*22;g.stroke();g.globalCompositeOperation='destination-out';g.fillStyle='#000';pa();g.fill()}
  for(let i=0;i<x.torn/3;i++){const s=Math.floor(q()*4),k=q(),d=4+q()*16;Pg((s<2?[[k*w-d*2,s*h],[k*w+n(8),s*h+(s?-d:d)],[k*w+d*2,s*h]]:[[(s-2)*w,k*h-d*2],[(s-2)*w+(s>2?-d:d),k*h],[(s-2)*w,k*h+d*2]]),'#000')}}
 g.globalCompositeOperation='source-over'};

const mk = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};
export const values = (p: Sticker, v: Record<string, string>) => Object.fromEntries(p.fields.map(([k, , s]) => [k, v[k] ?? s]));

/** 가로 px(스티커 몸통)로 저장할 때 PNG의 크기. 여백·기울기·테이프만큼 더 커짐 */
export function outSize(p: Sticker, s: Spec, px: number): [number, number] {
  const k = px / p.w, e = s.edge ? 14 : 0, m = s.tape ? 70 : 2;
  const r = (s.fx.rot * Math.PI) / 180, co = Math.abs(Math.cos(r)), si = Math.abs(Math.sin(r));
  const ow = p.w + 2 * e + 2 * m, oh = p.h + 2 * e + 2 * m;
  return [Math.ceil((ow * co + oh * si) * k), Math.ceil((ow * si + oh * co) * k)];
}

export function render(p: Sticker, s: Spec, px: number, out: HTMLCanvasElement = document.createElement('canvas')) {
  const k = px / p.w, c = { ...p.colors, ...s.c }, e = s.edge ? 14 : 0, x = s.fx, a = mk(px, p.h * k);
  g = a.getContext('2d')!;
  g.scale(k, k);
  TF = s.font;
  const shape = p.shape?.();
  if (shape) g.clip(shape);
  g.fillStyle = c.bg;
  g.fillRect(0, 0, p.w, p.h);
  p.draw(values(p, s.v), c);
  let b = a;
  if (e) {
    b = mk((p.w + 2 * e) * k, (p.h + 2 * e) * k);
    g = b.getContext('2d')!;
    g.fillStyle = g.strokeStyle = '#fbfaf7';
    if (shape) {
      g.save();
      g.scale(k, k);
      g.translate(e, e);
      g.lineWidth = 2 * e;
      g.lineJoin = 'round';
      g.fill(shape);
      g.stroke(shape);
      g.restore();
    } else g.fillRect(0, 0, b.width, b.height);
    g.drawImage(a, e * k, e * k);
    g.scale(k, k);
  }
  const w = p.w + 2 * e, h = p.h + 2 * e;
  age(w, h, x);
  [out.width, out.height] = outSize(p, s, px);
  g = out.getContext('2d')!;
  g.translate(out.width / 2, out.height / 2);
  g.rotate((x.rot * Math.PI) / 180);
  g.drawImage(b, -b.width / 2, -b.height / 2);
  if (s.tape) {
    g.scale(k, k);
    const q = rng(x.seed + 9);
    const spots = p.tapes?.map(([a, b]) => [a < p.w / 2 ? -1 : 1, b < p.h / 2 ? -1 : 1, a - p.w / 2, b - p.h / 2]);
    for (const [i, j, tx, ty] of spots ?? [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      if (!spots && shape && j < 0) continue; // 위 모서리가 빈 모양은 아래만 붙임
      g.save();
      g.translate(tx ?? i * (w / 2 - 14), ty ?? j * (h / 2 - 14));
      g.rotate(i * j * -0.785 + (q() - 0.5) * 0.5);
      const L = 78 + q() * 24, H = 30;
      g.beginPath();
      g.moveTo(-L, -H);
      for (let n = 0; n <= 6; n++) g.lineTo(L + (n % 2 ? -5 : 3), -H + (n * H) / 3);
      for (let n = 6; n >= 0; n--) g.lineTo(-L + (n % 2 ? 5 : -3), -H + (n * H) / 3);
      g.closePath();
      g.fillStyle = s.tape;
      g.fill();
      g.clip();
      g.globalAlpha = 0.16;
      for (let n = -L; n < L; n += 9) {
        g.fillStyle = q() > 0.5 ? '#fff' : '#000';
        g.fillRect(n, -H, 3, 2 * H);
      }
      g.restore();
    }
  }
  return out;
}

/** 읽히지 않는 가짜 QR (모서리 눈 셋 + 씨앗으로 뿌린 점, 정보 없음) */
export const QR = (x: number, y: number, s: number, c: string, seed = 5) => {
  const n = 25, u = s / n, q = rng(seed);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const eye = (i < 8 || i > 16) && j < 8 || i < 8 && j > 16;
    if (!eye && q() < 0.48) R(x + i * u, y + j * u, u + 0.4, u + 0.4, c);
  }
  for (const [a, b] of [[0, 0], [18, 0], [0, 18]]) {
    B(x + a * u, y + b * u, 7 * u, 7 * u, u, c);
    R(x + (a + 2) * u, y + (b + 2) * u, 3 * u, 3 * u, c);
  }
};
/** 금지 표시: 빨간 동그라미와 왼쪽 위 → 오른쪽 아래 사선 (r은 선 가운데까지) */
export const Ban = (x: number, y: number, r: number, l: number, c: string) => {
  const d = r * Math.SQRT1_2;
  g.strokeStyle = c;
  g.lineWidth = l;
  g.lineCap = 'butt';
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.moveTo(x - d, y - d);
  g.lineTo(x + d, y + d);
  g.stroke();
};

const digits = (s: string) => s.replace(/#/g, () => String((Math.random() * 10) | 0));
/** 쓰이지 않는 번호만: 010-0으로 시작하는 국번 */
export function fakeNumbers(p: Sticker): Record<string, string> {
  if (p.fake) return Object.fromEntries(Object.entries(p.fake).map(([k, s]) => [k, digits(s)]));
  return Object.fromEntries(
    p.fields
      .filter(([k]) => /^p\d?$/.test(k))
      .map(([k, , s]) => [k, digits(s.replace(/0000/, '0###').replace(/(^|\D)000(?=\D)/, (_, a) => a + '0##').replace(/\d{4}$/, '####'))]),
  );
}
