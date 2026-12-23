// 스티커 "무단투기 금지" (형식은 README.md)
import { sticker, R, E, T, g } from '../stickerKit';

export default sticker({
  id: 'nodump',
  cat: '알림',
  name: '무단투기 금지',
  w: 1000,
  h: 770,
  colors: { bg: '#cf1131', k: '#1b1b1c', r: '#cf1131' },
  fields: [
    ['n', '제목 1', '쓰레기 무단투기'],
    ['n2', '제목 2', '절대금지'],
    ['s', '설명 1', '이곳에 종량제봉투 사용없이 폐기물을 버리거나'],
    ['s2', '설명 2', '혼합배출할 때에는 관련 규정에 따라'],
    ['s3', '설명 3', '과태료 처분을 받습니다.'],
    ['b', '노란 띠', 'CCTV 녹화중'],
    ['e', '맨 아래', 'Authorized Personnel Only'],
  ],
  draw: (v, c) => {
 R(42,42,916,590,'#fff');const k=c.k;g.strokeStyle=c.r;g.lineWidth=20;E(228,132,17,17,k);R(208,154,42,64,k);R(208,214,17,56,k);R(233,214,17,56,k);R(170,160,46,14,k);E(166,230,32,34,k);R(156,180,20,28,k);
 g.beginPath();g.arc(200,196,112,0,7);g.moveTo(121,117);g.lineTo(279,275);g.stroke();T(350,82,570,92,v.n,'H',k,{t:1});T(350,196,570,122,v.n2,'H',c.r,{t:1});[v.s,v.s2,v.s3].forEach((q,i)=>T(86,352+i*58,828,40,q,'G',k,{a:0,gap:0,m:1}));if(v.b){g.fillStyle='#f2dc1c';g.beginPath();g.roundRect(250,534,500,78,26);g.fill();T(300,550,400,48,v.b,'H',c.r)}T(56,656,888,74,v.e,'G','#fff')},
});
